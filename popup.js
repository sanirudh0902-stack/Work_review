// popup.js — Work Summary Calculator Popup

function todayKey() {
  return new Date().toISOString().split('T')[0];
}

function formatDuration(seconds) {
  if (!seconds || seconds < 60) return seconds + 's';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function formatTime(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function getCategoryIcon(category) {
  switch (category) {
    case 'Work': return '💼';
    case 'Productivity Tools': return '🛠️';
    case 'Browsing': return '🌐';
    case 'System': return '🖥️';
    default: return '📌';
  }
}

function getCategoryClass(category) {
  switch (category) {
    case 'Work': return 'cat-work';
    case 'Productivity Tools': return 'cat-productivity';
    case 'System': return 'cat-system';
    default: return 'cat-browsing';
  }
}

// Live timer
let timerInterval = null;
let sessionStart = null;

function startLiveTimer(startISO) {
  sessionStart = new Date(startISO);
  clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    const elapsed = Math.floor((Date.now() - sessionStart) / 1000);
    const m = Math.floor(elapsed / 60);
    const s = elapsed % 60;
    const el = document.getElementById('live-timer');
    if (el) el.textContent = `${m}:${s.toString().padStart(2, '0')}`;
  }, 1000);
}

// Update live session display
function updateLiveSession() {
  chrome.runtime.sendMessage({ type: 'GET_CURRENT_SESSION' }, response => {
    if (chrome.runtime.lastError) return;
    const session = response && response.session;
    const section = document.getElementById('live-section');

    if (session) {
      document.getElementById('live-task').textContent = session.taskName || session.title || 'Unknown';
      document.getElementById('live-meta').textContent = `${session.appName} · ${session.category}`;
      startLiveTimer(session.startTime);
    } else {
      document.getElementById('live-task').textContent = 'No active session';
      document.getElementById('live-meta').textContent = 'Switch to a tab to start tracking';
      clearInterval(timerInterval);
      const el = document.getElementById('live-timer');
      if (el) el.textContent = '0:00';
    }
  });
}

// Load and display today's activities
function loadTodayActivities() {
  const dateKey = todayKey();
  const keys = ['activities_' + dateKey, 'system_activities_' + dateKey];

  chrome.storage.local.get(keys, result => {
    const activities = result['activities_' + dateKey] || [];
    const sysActivities = result['system_activities_' + dateKey] || [];
    const all = [...activities, ...sysActivities].sort((a, b) =>
      new Date(b.startTime) - new Date(a.startTime)
    );

    const totalDuration = all.reduce((s, a) => s + (a.duration || 0), 0);
    const productiveTime = all
      .filter(a => a.category === 'Work' || a.category === 'Productivity Tools')
      .reduce((s, a) => s + (a.duration || 0), 0);
    const score = totalDuration > 0 ? Math.round((productiveTime / totalDuration) * 100) : 0;

    // Update stats
    document.getElementById('stat-tasks').textContent = all.length;
    document.getElementById('stat-time').textContent = formatDuration(totalDuration);
    document.getElementById('stat-score').textContent = score + '%';
    document.getElementById('prod-score-text').textContent = score + '%';
    document.getElementById('prod-bar').style.width = score + '%';
    document.getElementById('activity-count').textContent = all.length + ' today';

    // Activity list
    const listEl = document.getElementById('activity-list');
    if (all.length === 0) {
      listEl.innerHTML = '<div class="empty">No activity recorded yet today</div>';
      return;
    }

    listEl.innerHTML = all.slice(0, 15).map(a => `
      <div class="activity-item">
        <div class="activity-icon ${getCategoryClass(a.category)}">${getCategoryIcon(a.category)}</div>
        <div class="activity-info">
          <div class="activity-name" title="${a.taskName || ''}">${a.taskName || a.appName || 'Unknown'}</div>
          <div class="activity-app">${a.appName || ''} · ${formatTime(a.startTime)}</div>
        </div>
        <div class="activity-time">${formatDuration(a.duration)}</div>
      </div>
    `).join('');
  });
}

// Update clock
function updateClock() {
  const now = new Date();
  const dateEl = document.getElementById('today-date');
  const timeEl = document.getElementById('current-time');
  if (dateEl) dateEl.textContent = now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  if (timeEl) timeEl.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

// Add system activity
function addSystemActivity() {
  const name = document.getElementById('sys-task-name').value.trim();
  const mins = parseInt(document.getElementById('sys-duration').value) || 0;
  if (!name) { alert('Please enter a task name.'); return; }
  if (mins <= 0) { alert('Please enter a valid duration in minutes.'); return; }

  chrome.runtime.sendMessage({
    type: 'ADD_SYSTEM_ACTIVITY',
    taskName: name,
    appName: 'Desktop',
    startTime: new Date(Date.now() - mins * 60000).toISOString(),
    endTime: new Date().toISOString(),
    duration: mins * 60
  }, () => {
    document.getElementById('sys-task-name').value = '';
    document.getElementById('sys-duration').value = '';
    loadTodayActivities();
  });
}

// Export helpers
function exportCSV() {
  const dateKey = todayKey();
  chrome.storage.local.get(['activities_' + dateKey, 'system_activities_' + dateKey], result => {
    const all = [
      ...(result['activities_' + dateKey] || []),
      ...(result['system_activities_' + dateKey] || [])
    ];
    if (all.length === 0) { alert('No activity data to export today.'); return; }

    const headers = ['Date', 'Task Name', 'App/Site', 'Category', 'Start Time', 'End Time', 'Duration (s)', 'URL'];
    const rows = all.map(a => [
      a.date, `"${(a.taskName || '').replace(/"/g, '""')}"`,
      `"${(a.appName || '').replace(/"/g, '""')}"`,
      a.category,
      a.startTime, a.endTime || '',
      a.duration || 0,
      `"${(a.url || '').replace(/"/g, '""')}"`
    ]);
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    downloadFile(`work-summary-${dateKey}.csv`, csv, 'text/csv');
  });
}

function exportJSON() {
  const dateKey = todayKey();
  chrome.storage.local.get(['activities_' + dateKey, 'system_activities_' + dateKey, 'summary_' + dateKey], result => {
    const data = {
      date: dateKey,
      activities: [...(result['activities_' + dateKey] || []), ...(result['system_activities_' + dateKey] || [])],
      summary: result['summary_' + dateKey] || null,
      exportedAt: new Date().toISOString()
    };
    downloadFile(`work-summary-${dateKey}.json`, JSON.stringify(data, null, 2), 'application/json');
  });
}

function downloadFile(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

// Init
document.addEventListener('DOMContentLoaded', () => {
  updateClock();
  setInterval(updateClock, 1000);
  updateLiveSession();
  setInterval(updateLiveSession, 5000);
  loadTodayActivities();
  setInterval(loadTodayActivities, 15000);

  document.getElementById('btn-open-dashboard').addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('dashboard.html') });
    window.close();
  });

  document.getElementById('btn-add-sys').addEventListener('click', addSystemActivity);
  document.getElementById('sys-task-name').addEventListener('keydown', e => {
    if (e.key === 'Enter') addSystemActivity();
  });

  document.getElementById('btn-export-csv').addEventListener('click', exportCSV);
  document.getElementById('btn-export-json').addEventListener('click', exportJSON);
});
