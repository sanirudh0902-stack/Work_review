// dashboard.js — Work Summary Calculator Dashboard

// ─── State ────────────────────────────────────────────────────────────────────
let selectedDate = todayKey();
let currentPage = 'overview';
let calendarDate = new Date();
let allActivities = [];

// ─── Helpers ─────────────────────────────────────────────────────────────────
function todayKey() {
  return new Date().toISOString().split('T')[0];
}

function formatDuration(seconds) {
  if (!seconds || seconds < 0) return '0s';
  if (seconds < 60) return seconds + 's';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function formatTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatDateLabel(dateKey) {
  const d = new Date(dateKey + 'T12:00:00');
  const today = todayKey();
  if (dateKey === today) return 'Today, ' + d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
  if (dateKey === yesterday.toISOString().split('T')[0]) return 'Yesterday, ' + d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}

function badgeClass(cat) {
  switch (cat) {
    case 'Work': return 'badge-work';
    case 'Productivity Tools': return 'badge-prod';
    case 'System': return 'badge-system';
    default: return 'badge-browse';
  }
}

function catIcon(cat) {
  switch (cat) {
    case 'Work': return '💼';
    case 'Productivity Tools': return '🛠️';
    case 'System': return '🖥️';
    default: return '🌐';
  }
}

function catColor(cat) {
  switch (cat) {
    case 'Work': return '#60a5fa';
    case 'Productivity Tools': return '#34d399';
    case 'System': return '#fbbf24';
    default: return '#a78bfa';
  }
}

// ─── Load Data ────────────────────────────────────────────────────────────────
function loadData(dateKey) {
  return new Promise(resolve => {
    const keys = ['activities_' + dateKey, 'system_activities_' + dateKey];
    chrome.storage.local.get(keys, result => {
      const a = result['activities_' + dateKey] || [];
      const b = result['system_activities_' + dateKey] || [];
      resolve([...a, ...b].sort((x, y) => new Date(x.startTime) - new Date(y.startTime)));
    });
  });
}

function getDatesWithData() {
  return new Promise(resolve => {
    chrome.storage.local.get(null, all => {
      const dates = new Set();
      Object.keys(all).forEach(k => {
        if ((k.startsWith('activities_') || k.startsWith('system_activities_')) && all[k].length > 0) {
          const d = k.replace('activities_', '').replace('system_activities_', '');
          if (/^\d{4}-\d{2}-\d{2}$/.test(d)) dates.add(d);
        }
      });
      resolve([...dates]);
    });
  });
}

// ─── Calendar ─────────────────────────────────────────────────────────────────
function renderCalendar(datesWithData) {
  const grid = document.getElementById('cal-grid');
  const title = document.getElementById('cal-month-title');
  const year = calendarDate.getFullYear();
  const month = calendarDate.getMonth();
  const today = todayKey();

  title.textContent = new Date(year, month, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const dayNames = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
  let html = dayNames.map(d => `<div class="cal-day-name">${d}</div>`).join('');

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prevDays = new Date(year, month, 0).getDate();

  // Prev month padding
  for (let i = firstDay - 1; i >= 0; i--) {
    const d = prevDays - i;
    const key = `${year}-${String(month).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    html += `<div class="cal-day other-month" data-date="${key}">${d}</div>`;
  }

  // Current month
  for (let d = 1; d <= daysInMonth; d++) {
    const key = `${year}-${String(month + 1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const isToday = key === today;
    const isSelected = key === selectedDate;
    const hasData = datesWithData.includes(key);
    const classes = [
      'cal-day',
      isToday ? 'today' : '',
      isSelected ? 'selected' : '',
      hasData ? 'has-data' : ''
    ].filter(Boolean).join(' ');
    html += `<div class="${classes}" data-date="${key}">${d}</div>`;
  }

  // Next month padding
  const total = firstDay + daysInMonth;
  const nextDays = 42 - total;
  for (let d = 1; d <= nextDays; d++) {
    const key = `${year}-${String(month + 2 > 12 ? 1 : month + 2).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    html += `<div class="cal-day other-month" data-date="${key}">${d}</div>`;
  }

  grid.innerHTML = html;

  grid.querySelectorAll('.cal-day').forEach(el => {
    el.addEventListener('click', () => {
      const date = el.getAttribute('data-date');
      if (date) selectDate(date);
    });
  });
}

function selectDate(dateKey) {
  selectedDate = dateKey;
  getDatesWithData().then(dates => renderCalendar(dates));
  refreshCurrentPage();
}

// ─── Page Navigation ──────────────────────────────────────────────────────────
function navigateTo(page) {
  currentPage = page;
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById('page-' + page).classList.add('active');
  document.querySelector(`[data-page="${page}"]`).classList.add('active');
  refreshCurrentPage();
}

function refreshCurrentPage() {
  loadData(selectedDate).then(data => {
    allActivities = data;
    switch (currentPage) {
      case 'overview': renderOverview(data); break;
      case 'activities': renderActivities(data); break;
      case 'sites': renderSites(data); break;
      case 'apps': renderApps(data); break;
      case 'summary': renderSummary(data); break;
    }
  });
}

// ─── Overview Page ────────────────────────────────────────────────────────────
function renderOverview(data) {
  document.getElementById('ov-title').textContent = formatDateLabel(selectedDate);
  document.getElementById('ov-date').textContent = selectedDate === todayKey()
    ? 'Real-time activity tracking is active'
    : `${data.length} activities recorded`;

  const total = data.reduce((s, a) => s + (a.duration || 0), 0);
  const prodTime = data.filter(a => a.category === 'Work' || a.category === 'Productivity Tools')
    .reduce((s, a) => s + (a.duration || 0), 0);
  const score = total > 0 ? Math.round((prodTime / total) * 100) : 0;

  document.getElementById('ov-total-tasks').textContent = data.length;
  document.getElementById('ov-total-time').textContent = formatDuration(total);
  document.getElementById('ov-prod-time').textContent = formatDuration(prodTime);
  document.getElementById('ov-score').textContent = score + '%';

  // Category breakdown
  const catMap = {};
  data.forEach(a => {
    const c = a.category || 'Browsing';
    if (!catMap[c]) catMap[c] = 0;
    catMap[c] += a.duration || 0;
  });

  const cats = ['Work', 'Productivity Tools', 'Browsing', 'System'];
  document.getElementById('ov-categories').innerHTML = cats.map(cat => {
    const t = catMap[cat] || 0;
    const pct = total > 0 ? Math.round((t / total) * 100) : 0;
    return `
      <div class="cat-card">
        <div class="cat-icon">${catIcon(cat)}</div>
        <div class="cat-info">
          <div class="cat-name">${cat}</div>
          <div class="cat-value" style="color:${catColor(cat)}">${formatDuration(t)}</div>
          <div class="cat-bar-wrap"><div class="cat-bar" style="width:${pct}%;background:${catColor(cat)}"></div></div>
        </div>
        <div style="font-size:16px;font-weight:700;color:${catColor(cat)}">${pct}%</div>
      </div>
    `;
  }).join('');

  // Top sites
  const siteMap = {};
  data.forEach(a => {
    const k = a.domain || a.appName || 'Unknown';
    if (!siteMap[k]) siteMap[k] = { duration: 0, appName: a.appName || k, category: a.category };
    siteMap[k].duration += a.duration || 0;
  });
  const sorted = Object.entries(siteMap).sort((a, b) => b[1].duration - a[1].duration).slice(0, 8);
  const maxDur = sorted[0] ? sorted[0][1].duration : 1;

  document.getElementById('ov-top-sites').innerHTML = sorted.length === 0
    ? '<div class="empty-state"><div class="icon">🌐</div><p>No site data for this day.</p></div>'
    : sorted.map(([site, info]) => `
      <div class="prog-row">
        <div class="prog-label" title="${site}">${info.appName || site}</div>
        <div class="prog-bar-wrap"><div class="prog-bar" style="width:${Math.round((info.duration/maxDur)*100)}%"></div></div>
        <div class="prog-value">${formatDuration(info.duration)}</div>
      </div>
    `).join('');
}

// ─── Activities Page ──────────────────────────────────────────────────────────
function renderActivities(data) {
  document.getElementById('act-date').textContent = formatDateLabel(selectedDate);
  document.getElementById('act-count').textContent = data.length + ' entries';

  const tbody = document.getElementById('act-tbody');
  if (data.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state"><div class="icon">📋</div><p>No activities recorded for this day.</p></div></td></tr>`;
    return;
  }

  tbody.innerHTML = [...data].reverse().map(a => `
    <tr>
      <td class="td-task" title="${a.taskName || ''}">${truncate(a.taskName || 'Unknown', 40)}</td>
      <td class="td-app">${a.appName || '—'}</td>
      <td><span class="badge ${badgeClass(a.category)}">${a.category || 'Browsing'}</span></td>
      <td class="td-time">${formatTime(a.startTime)}</td>
      <td class="td-time">${formatTime(a.endTime)}</td>
      <td class="td-time">${formatDuration(a.duration)}</td>
      <td>
        <button class="icon-btn" onclick="openEditModal('${a.id}', '${selectedDate}')">✏️</button>
      </td>
    </tr>
  `).join('');
}

function truncate(str, max) {
  return str.length > max ? str.substring(0, max) + '…' : str;
}

// ─── Sites Page ───────────────────────────────────────────────────────────────
function renderSites(data) {
  const siteMap = {};
  data.forEach(a => {
    const k = a.domain || a.appName || 'Unknown';
    if (!siteMap[k]) siteMap[k] = { count: 0, duration: 0, appName: a.appName || k, category: a.category };
    siteMap[k].count++;
    siteMap[k].duration += a.duration || 0;
  });

  const sorted = Object.entries(siteMap).sort((a, b) => b[1].duration - a[1].duration);
  const total = sorted.reduce((s, [, v]) => s + v.duration, 0) || 1;

  document.getElementById('sites-body').innerHTML = sorted.length === 0
    ? '<div class="empty-state"><div class="icon">🌐</div><p>No site data.</p></div>'
    : `<table><thead><tr><th>Website / App</th><th>Category</th><th>Visits</th><th>Time</th><th>Share</th></tr></thead><tbody>
      ${sorted.map(([site, info]) => `
        <tr>
          <td><strong>${info.appName || site}</strong><br><span style="color:var(--faint);font-size:11px">${site}</span></td>
          <td><span class="badge ${badgeClass(info.category)}">${info.category}</span></td>
          <td>${info.count}</td>
          <td>${formatDuration(info.duration)}</td>
          <td>
            <div style="display:flex;align-items:center;gap:6px">
              <div style="flex:1;height:6px;background:var(--surface2);border-radius:3px">
                <div style="width:${Math.round((info.duration/total)*100)}%;height:6px;border-radius:3px;background:${catColor(info.category)}"></div>
              </div>
              <span style="font-size:11px;color:var(--muted)">${Math.round((info.duration/total)*100)}%</span>
            </div>
          </td>
        </tr>
      `).join('')}
    </tbody></table>`;
}

// ─── Apps Page ────────────────────────────────────────────────────────────────
function renderApps(data) {
  const appMap = {};
  data.forEach(a => {
    const k = a.appName || 'Unknown';
    if (!appMap[k]) appMap[k] = { count: 0, duration: 0, category: a.category };
    appMap[k].count++;
    appMap[k].duration += a.duration || 0;
  });

  const sorted = Object.entries(appMap).sort((a, b) => b[1].duration - a[1].duration);
  const total = sorted.reduce((s, [, v]) => s + v.duration, 0) || 1;

  document.getElementById('apps-body').innerHTML = sorted.length === 0
    ? '<div class="empty-state"><div class="icon">🖥️</div><p>No app data.</p></div>'
    : `<table><thead><tr><th>Application</th><th>Category</th><th>Sessions</th><th>Total Time</th><th>Share</th></tr></thead><tbody>
      ${sorted.map(([app, info]) => `
        <tr>
          <td><strong>${app}</strong></td>
          <td><span class="badge ${badgeClass(info.category)}">${info.category}</span></td>
          <td>${info.count}</td>
          <td>${formatDuration(info.duration)}</td>
          <td>
            <div style="display:flex;align-items:center;gap:6px">
              <div style="flex:1;height:6px;background:var(--surface2);border-radius:3px">
                <div style="width:${Math.round((info.duration/total)*100)}%;height:6px;border-radius:3px;background:${catColor(info.category)}"></div>
              </div>
              <span style="font-size:11px;color:var(--muted)">${Math.round((info.duration/total)*100)}%</span>
            </div>
          </td>
        </tr>
      `).join('')}
    </tbody></table>`;
}

// ─── Summary Page ─────────────────────────────────────────────────────────────
function renderSummary(data) {
  document.getElementById('sum-date').textContent = formatDateLabel(selectedDate);

  if (data.length === 0) {
    document.getElementById('summary-content').innerHTML = `
      <div class="empty-state"><div class="icon">📄</div><p>No data available for ${selectedDate}.</p></div>`;
    return;
  }

  const total = data.reduce((s, a) => s + (a.duration || 0), 0);
  const prodTime = data.filter(a => a.category === 'Work' || a.category === 'Productivity Tools')
    .reduce((s, a) => s + (a.duration || 0), 0);
  const score = total > 0 ? Math.round((prodTime / total) * 100) : 0;

  const catMap = {};
  const taskMap = {};
  const appMap = {};
  data.forEach(a => {
    const c = a.category || 'Browsing';
    catMap[c] = (catMap[c] || 0) + (a.duration || 0);
    const tk = a.taskName || 'Unknown';
    if (!taskMap[tk]) taskMap[tk] = { count: 0, duration: 0, app: a.appName };
    taskMap[tk].count++;
    taskMap[tk].duration += a.duration || 0;
    const ak = a.appName || 'Unknown';
    if (!appMap[ak]) appMap[ak] = { count: 0, duration: 0 };
    appMap[ak].count++;
    appMap[ak].duration += a.duration || 0;
  });

  const first = data[0];
  const last = data[data.length - 1];
  const topTasks = Object.entries(taskMap).sort((a, b) => b[1].duration - a[1].duration).slice(0, 5);
  const topApps = Object.entries(appMap).sort((a, b) => b[1].duration - a[1].duration).slice(0, 5);

  document.getElementById('summary-content').innerHTML = `
    <div class="summary-card">
      <h3>📊 Day Overview — ${selectedDate}</h3>
      <div class="summary-row"><span class="summary-key">Total Activities</span><span class="summary-val">${data.length}</span></div>
      <div class="summary-row"><span class="summary-key">Unique Tasks</span><span class="summary-val">${Object.keys(taskMap).length}</span></div>
      <div class="summary-row"><span class="summary-key">Total Active Time</span><span class="summary-val">${formatDuration(total)}</span></div>
      <div class="summary-row"><span class="summary-key">Productive Time</span><span class="summary-val" style="color:var(--green)">${formatDuration(prodTime)}</span></div>
      <div class="summary-row"><span class="summary-key">Productivity Score</span><span class="summary-val" style="color:var(--yellow)">${score}%</span></div>
      <div class="summary-row"><span class="summary-key">First Activity</span><span class="summary-val">${formatTime(first.startTime)}</span></div>
      <div class="summary-row"><span class="summary-key">Last Activity</span><span class="summary-val">${formatTime(last.endTime || last.startTime)}</span></div>
    </div>

    <div class="summary-card">
      <h3>🗂️ Category Breakdown</h3>
      ${['Work','Productivity Tools','Browsing','System'].map(cat => `
        <div class="summary-row">
          <span class="summary-key">${catIcon(cat)} ${cat}</span>
          <span class="summary-val" style="color:${catColor(cat)}">${formatDuration(catMap[cat] || 0)} (${total > 0 ? Math.round(((catMap[cat]||0)/total)*100) : 0}%)</span>
        </div>
      `).join('')}
    </div>

    <div class="summary-card">
      <h3>✅ Top Tasks</h3>
      ${topTasks.map(([task, info]) => `
        <div class="summary-row">
          <span class="summary-key" title="${task}">${truncate(task, 35)} <span style="color:var(--faint)">(×${info.count})</span></span>
          <span class="summary-val">${formatDuration(info.duration)}</span>
        </div>
      `).join('')}
    </div>

    <div class="summary-card">
      <h3>🖥️ Top Applications</h3>
      ${topApps.map(([app, info]) => `
        <div class="summary-row">
          <span class="summary-key">${app} <span style="color:var(--faint)">(${info.count} sessions)</span></span>
          <span class="summary-val">${formatDuration(info.duration)}</span>
        </div>
      `).join('')}
    </div>
  `;
}

// ─── Edit Modal ───────────────────────────────────────────────────────────────
function openEditModal(id, dateKey) {
  const activity = allActivities.find(a => a.id === id);
  if (!activity) return;

  document.getElementById('edit-id').value = id;
  document.getElementById('edit-date').value = dateKey;
  document.getElementById('edit-task').value = activity.taskName || '';
  document.getElementById('edit-app').value = activity.appName || '';
  document.getElementById('edit-category').value = activity.category || 'Browsing';
  document.getElementById('edit-duration').value = Math.round((activity.duration || 0) / 60);
  document.getElementById('edit-modal').classList.add('open');
}

document.getElementById('edit-cancel').addEventListener('click', () => {
  document.getElementById('edit-modal').classList.remove('open');
});

document.getElementById('edit-save').addEventListener('click', () => {
  const id = document.getElementById('edit-id').value;
  const dateKey = document.getElementById('edit-date').value;
  const durationMins = parseInt(document.getElementById('edit-duration').value) || 0;

  chrome.runtime.sendMessage({
    type: 'EDIT_ACTIVITY',
    date: dateKey,
    activityId: id,
    updates: {
      taskName: document.getElementById('edit-task').value.trim(),
      appName: document.getElementById('edit-app').value.trim(),
      category: document.getElementById('edit-category').value,
      duration: durationMins * 60
    }
  }, () => {
    document.getElementById('edit-modal').classList.remove('open');
    refreshCurrentPage();
  });
});

document.getElementById('edit-delete').addEventListener('click', () => {
  if (!confirm('Delete this activity entry?')) return;
  const id = document.getElementById('edit-id').value;
  const dateKey = document.getElementById('edit-date').value;
  chrome.runtime.sendMessage({ type: 'DELETE_ACTIVITY', date: dateKey, activityId: id }, () => {
    document.getElementById('edit-modal').classList.remove('open');
    refreshCurrentPage();
  });
});

// ─── Add Activity ─────────────────────────────────────────────────────────────
document.getElementById('af-submit').addEventListener('click', () => {
  const name = document.getElementById('af-task').value.trim();
  const app = document.getElementById('af-app').value.trim() || 'Desktop';
  const cat = document.getElementById('af-category').value;
  const mins = parseInt(document.getElementById('af-duration').value) || 0;
  if (!name || mins <= 0) { alert('Please fill in task name and duration.'); return; }

  chrome.runtime.sendMessage({
    type: 'ADD_SYSTEM_ACTIVITY',
    taskName: name, appName: app, category: cat,
    startTime: new Date(Date.now() - mins * 60000).toISOString(),
    endTime: new Date().toISOString(),
    duration: mins * 60
  }, () => {
    document.getElementById('af-task').value = '';
    document.getElementById('af-app').value = '';
    document.getElementById('af-duration').value = '';
    refreshCurrentPage();
  });
});

// ─── Export ───────────────────────────────────────────────────────────────────
function exportAllCSV() {
  loadData(selectedDate).then(data => {
    if (data.length === 0) { alert('No data to export for this date.'); return; }
    const headers = ['Date','Task Name','App/Site','Category','Start Time','End Time','Duration (s)','URL'];
    const rows = data.map(a => [
      a.date,
      `"${(a.taskName||'').replace(/"/g,'""')}"`,
      `"${(a.appName||'').replace(/"/g,'""')}"`,
      a.category, a.startTime, a.endTime||'', a.duration||0,
      `"${(a.url||'').replace(/"/g,'""')}"`
    ]);
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    downloadFile(`work-summary-${selectedDate}.csv`, csv, 'text/csv');
  });
}

function exportAllJSON() {
  loadData(selectedDate).then(data => {
    chrome.storage.local.get(['summary_' + selectedDate], r => {
      const obj = { date: selectedDate, activities: data, summary: r['summary_' + selectedDate] || null, exportedAt: new Date().toISOString() };
      downloadFile(`work-summary-${selectedDate}.json`, JSON.stringify(obj, null, 2), 'application/json');
    });
  });
}

function downloadFile(name, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}

// ─── Events ───────────────────────────────────────────────────────────────────
document.querySelectorAll('.nav-item').forEach(el => {
  el.addEventListener('click', () => navigateTo(el.getAttribute('data-page')));
});

document.getElementById('cal-prev').addEventListener('click', () => {
  calendarDate.setMonth(calendarDate.getMonth() - 1);
  getDatesWithData().then(dates => renderCalendar(dates));
});

document.getElementById('cal-next').addEventListener('click', () => {
  calendarDate.setMonth(calendarDate.getMonth() + 1);
  getDatesWithData().then(dates => renderCalendar(dates));
});

document.getElementById('ov-export-csv').addEventListener('click', exportAllCSV);
document.getElementById('ov-export-json').addEventListener('click', exportAllJSON);

document.getElementById('ov-generate-summary').addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'GENERATE_SUMMARY', date: selectedDate }, () => {
    refreshCurrentPage();
  });
});

// Close modal on overlay click
document.getElementById('edit-modal').addEventListener('click', e => {
  if (e.target === e.currentTarget) e.currentTarget.classList.remove('open');
});

// ─── Init ─────────────────────────────────────────────────────────────────────
getDatesWithData().then(dates => renderCalendar(dates));
refreshCurrentPage();

// Auto-refresh every 30s on today's data
setInterval(() => {
  if (selectedDate === todayKey()) {
    getDatesWithData().then(dates => renderCalendar(dates));
    refreshCurrentPage();
  }
}, 30000);
