// background.js — Work Summary Calculator Service Worker

const EXCLUDED_DOMAINS = [
  'instagram.com', 'www.instagram.com',
  'web.whatsapp.com'
];

const PRODUCTIVITY_DOMAINS = {
  'docs.google.com': 'Google Docs',
  'sheets.google.com': 'Google Sheets',
  'slides.google.com': 'Google Slides',
  'drive.google.com': 'Google Drive',
  'mail.google.com': 'Gmail',
  'calendar.google.com': 'Google Calendar',
  'meet.google.com': 'Google Meet',
  'notion.so': 'Notion',
  'trello.com': 'Trello',
  'asana.com': 'Asana',
  'slack.com': 'Slack',
  'github.com': 'GitHub',
  'gitlab.com': 'GitLab',
  'figma.com': 'Figma',
  'jira.atlassian.com': 'Jira',
  'confluence.atlassian.com': 'Confluence',
  'linear.app': 'Linear',
  'clickup.com': 'ClickUp',
  'monday.com': 'Monday.com',
  'zoom.us': 'Zoom',
  'teams.microsoft.com': 'Microsoft Teams',
  'outlook.live.com': 'Outlook',
  'office.com': 'Microsoft Office',
  'onedrive.live.com': 'OneDrive',
  'dropbox.com': 'Dropbox',
  'airtable.com': 'Airtable',
  'miro.com': 'Miro',
  'canva.com': 'Canva',
  'loom.com': 'Loom',
  'hubspot.com': 'HubSpot',
  'salesforce.com': 'Salesforce',
  'stackoverflow.com': 'Stack Overflow',
  'codepen.io': 'CodePen',
  'codesandbox.io': 'CodeSandbox',
  'replit.com': 'Replit',
  'vercel.app': 'Vercel',
  'netlify.app': 'Netlify'
};

const WORK_KEYWORDS = [
  'dashboard', 'analytics', 'report', 'project', 'task', 'ticket',
  'sprint', 'backlog', 'kanban', 'pipeline', 'crm', 'erp', 'api',
  'docs', 'documentation', 'wiki', 'confluence', 'meeting', 'standup',
  'review', 'pull request', 'commit', 'deploy', 'staging', 'production',
  'database', 'query', 'server', 'admin', 'portal', 'workspace', 'invoice'
];

let currentSession = null;
let activeTabId = null;
let isIdle = false;
let systemActivities = [];

// ─── Helpers ────────────────────────────────────────────────────────────────

function getDomainFromUrl(url) {
  try {
    const u = new URL(url);
    return u.hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}

function isExcluded(url) {
  if (!url) return true;
  if (url.startsWith('chrome://') || url.startsWith('chrome-extension://') ||
      url.startsWith('about:') || url.startsWith('edge://')) return true;
  const domain = getDomainFromUrl(url);
  if (!domain) return true;
  return EXCLUDED_DOMAINS.some(ex => domain === ex || domain.endsWith('.' + ex));
}

function classifyActivity(domain, title, url) {
  if (!domain) return 'Browsing';
  const cleanDomain = domain.replace(/^www\./, '');

  if (PRODUCTIVITY_DOMAINS[cleanDomain]) return 'Productivity Tools';

  const titleLower = (title || '').toLowerCase();
  const urlLower = (url || '').toLowerCase();
  const hasWorkKeyword = WORK_KEYWORDS.some(kw =>
    titleLower.includes(kw) || urlLower.includes(kw)
  );
  if (hasWorkKeyword) return 'Work';

  return 'Browsing';
}

function getAppName(domain, title, url) {
  const clean = (domain || '').replace(/^www\./, '');
  if (PRODUCTIVITY_DOMAINS[clean]) return PRODUCTIVITY_DOMAINS[clean];
  // Infer from title for Google sub-apps
  if (clean === 'docs.google.com') {
    if (url && url.includes('/spreadsheets/')) return 'Google Sheets';
    if (url && url.includes('/presentation/')) return 'Google Slides';
    return 'Google Docs';
  }
  return clean || 'Unknown';
}

function inferTaskName(title, domain, url) {
  if (!title) return getAppName(domain, title, url);
  // Strip common suffixes
  const cleaned = title
    .replace(/ [-–|] Google (Docs|Sheets|Slides|Drive|Mail|Calendar)$/, '')
    .replace(/ [-–|] Notion$/, '')
    .replace(/ [-–|] Trello$/, '')
    .replace(/ [-–|] Slack$/, '')
    .replace(/ [-–|] GitHub$/, '')
    .replace(/ [-–|] Figma$/, '')
    .replace(/ [-–|] Microsoft Teams$/, '')
    .replace(/ [-–|] Outlook$/, '')
    .trim();
  return cleaned.length > 60 ? cleaned.substring(0, 60) + '...' : cleaned;
}

function todayKey() {
  return new Date().toISOString().split('T')[0];
}

function nowISO() {
  return new Date().toISOString();
}

// ─── Session Management ──────────────────────────────────────────────────────

function startSession(tab) {
  if (!tab || !tab.url || isExcluded(tab.url)) return;

  const domain = getDomainFromUrl(tab.url);
  const appName = getAppName(domain, tab.title, tab.url);
  const category = classifyActivity(domain, tab.title, tab.url);
  const taskName = inferTaskName(tab.title, domain, tab.url);

  currentSession = {
    id: Date.now().toString(),
    taskName,
    appName,
    domain,
    url: tab.url,
    title: tab.title || '',
    category,
    startTime: nowISO(),
    endTime: null,
    duration: 0,
    date: todayKey(),
    tabId: tab.id
  };
}

async function endSession() {
  if (!currentSession) return;

  currentSession.endTime = nowISO();
  const start = new Date(currentSession.startTime);
  const end = new Date(currentSession.endTime);
  currentSession.duration = Math.round((end - start) / 1000);

  if (currentSession.duration < 2) {
    currentSession = null;
    return;
  }

  await saveActivity(currentSession);
  currentSession = null;
}

// ─── Storage ─────────────────────────────────────────────────────────────────

async function saveActivity(activity) {
  return new Promise(resolve => {
    const dateKey = 'activities_' + activity.date;
    chrome.storage.local.get([dateKey], result => {
      const list = result[dateKey] || [];
      list.push({ ...activity });
      chrome.storage.local.set({ [dateKey]: list }, resolve);
    });
  });
}

async function generateDailySummary(dateKey) {
  return new Promise(resolve => {
    const storageKey = 'activities_' + dateKey;
    chrome.storage.local.get([storageKey, 'system_activities_' + dateKey], result => {
      const activities = result[storageKey] || [];
      const sysActs = result['system_activities_' + dateKey] || [];
      const all = [...activities, ...sysActs];

      if (all.length === 0) { resolve(null); return; }

      const totalDuration = all.reduce((s, a) => s + (a.duration || 0), 0);
      const taskMap = {};
      const siteMap = {};
      const appMap = {};
      const categoryMap = { Work: 0, 'Productivity Tools': 0, Browsing: 0, System: 0 };

      all.forEach(a => {
        // Task aggregation
        const tk = a.taskName || 'Unknown';
        if (!taskMap[tk]) taskMap[tk] = { count: 0, duration: 0, category: a.category, appName: a.appName };
        taskMap[tk].count++;
        taskMap[tk].duration += a.duration || 0;

        // Site aggregation
        const sk = a.domain || a.appName || 'Unknown';
        if (!siteMap[sk]) siteMap[sk] = { count: 0, duration: 0, appName: a.appName || sk, category: a.category };
        siteMap[sk].count++;
        siteMap[sk].duration += a.duration || 0;

        // App aggregation
        const ak = a.appName || 'Unknown';
        if (!appMap[ak]) appMap[ak] = { count: 0, duration: 0, category: a.category };
        appMap[ak].count++;
        appMap[ak].duration += a.duration || 0;

        // Category
        const cat = a.category || 'Browsing';
        categoryMap[cat] = (categoryMap[cat] || 0) + (a.duration || 0);
      });

      const productiveTime = (categoryMap['Work'] || 0) + (categoryMap['Productivity Tools'] || 0);
      const productivityScore = totalDuration > 0 ? Math.round((productiveTime / totalDuration) * 100) : 0;

      const summary = {
        date: dateKey,
        totalTasks: all.length,
        uniqueTasks: Object.keys(taskMap).length,
        totalDuration,
        productiveTime,
        productivityScore,
        categoryBreakdown: categoryMap,
        taskBreakdown: taskMap,
        siteBreakdown: siteMap,
        appBreakdown: appMap,
        firstActivity: all.reduce((a, b) =>
          new Date(a.startTime) < new Date(b.startTime) ? a : b
        ).startTime,
        lastActivity: all.reduce((a, b) =>
          new Date(a.endTime || a.startTime) > new Date(b.endTime || b.startTime) ? a : b
        ).endTime || all[all.length - 1].startTime,
        generatedAt: nowISO()
      };

      chrome.storage.local.set({ ['summary_' + dateKey]: summary }, () => resolve(summary));
    });
  });
}

// ─── Tab Event Listeners ──────────────────────────────────────────────────────

chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  if (isIdle) return;
  await endSession();
  activeTabId = tabId;
  try {
    const tab = await chrome.tabs.get(tabId);
    startSession(tab);
  } catch {}
});

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.status !== 'complete') return;
  if (tabId !== activeTabId) return;
  if (isIdle) return;
  await endSession();
  startSession(tab);
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
  if (tabId === activeTabId) {
    await endSession();
    activeTabId = null;
  }
});

// ─── Idle Detection ───────────────────────────────────────────────────────────

chrome.idle.setDetectionInterval(60);

chrome.idle.onStateChanged.addListener(async (state) => {
  if (state === 'idle' || state === 'locked') {
    isIdle = true;
    await endSession();
  } else if (state === 'active') {
    isIdle = false;
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab) startSession(tab);
    } catch {}
  }
});

// ─── Alarms ───────────────────────────────────────────────────────────────────

chrome.alarms.create('periodicSave', { periodInMinutes: 1 });
chrome.alarms.create('endOfDay', { when: getEndOfDayTimestamp(), periodInMinutes: 1440 });
chrome.alarms.create('heartbeat', { periodInMinutes: 0.5 });

function getEndOfDayTimestamp() {
  const now = new Date();
  const eod = new Date(now);
  eod.setHours(23, 55, 0, 0);
  if (eod <= now) eod.setDate(eod.getDate() + 1);
  return eod.getTime();
}

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'periodicSave') {
    // Extend current session duration without ending it
    if (currentSession) {
      const partial = { ...currentSession };
      partial.endTime = nowISO();
      const start = new Date(partial.startTime);
      const end = new Date(partial.endTime);
      partial.duration = Math.round((end - start) / 1000);
      if (partial.duration >= 2) await saveActivity(partial);
      // Restart session fresh from now
      currentSession.startTime = nowISO();
    }
    // Save any pending system activities
    await flushSystemActivities();
  }

  if (alarm.name === 'endOfDay') {
    await endSession();
    const summary = await generateDailySummary(todayKey());
    if (summary) {
      chrome.notifications.create({
        type: 'basic',
        iconUrl: 'icons/icon48.png',
        title: 'Work Summary Ready',
        message: `Today: ${summary.uniqueTasks} tasks, ${formatDuration(summary.totalDuration)} active, ${summary.productivityScore}% productive.`
      });
    }
  }

  if (alarm.name === 'heartbeat') {
    // Keep service worker alive
  }
});

// ─── System Activity Tracking (via content script messages) ─────────────────

async function flushSystemActivities() {
  if (systemActivities.length === 0) return;
  const dateKey = todayKey();
  const storageKey = 'system_activities_' + dateKey;
  return new Promise(resolve => {
    chrome.storage.local.get([storageKey], result => {
      const existing = result[storageKey] || [];
      const merged = [...existing, ...systemActivities];
      systemActivities = [];
      chrome.storage.local.set({ [storageKey]: merged }, resolve);
    });
  });
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'USER_ACTION') {
    // Page interaction logged from content script
    sendResponse({ ok: true });
  }

  if (message.type === 'GET_CURRENT_SESSION') {
    sendResponse({ session: currentSession });
  }

  if (message.type === 'GET_SUMMARY') {
    generateDailySummary(message.date || todayKey()).then(summary => {
      sendResponse({ summary });
    });
    return true;
  }

  if (message.type === 'ADD_SYSTEM_ACTIVITY') {
    const act = {
      id: Date.now().toString(),
      taskName: message.taskName || 'System Task',
      appName: message.appName || 'Desktop',
      domain: null,
      url: null,
      title: message.taskName || '',
      category: 'System',
      startTime: message.startTime || nowISO(),
      endTime: message.endTime || nowISO(),
      duration: message.duration || 0,
      date: todayKey()
    };
    systemActivities.push(act);
    sendResponse({ ok: true });
  }

  if (message.type === 'EDIT_ACTIVITY') {
    editActivity(message.date, message.activityId, message.updates).then(ok => {
      sendResponse({ ok });
    });
    return true;
  }

  if (message.type === 'DELETE_ACTIVITY') {
    deleteActivity(message.date, message.activityId).then(ok => {
      sendResponse({ ok });
    });
    return true;
  }

  if (message.type === 'GENERATE_SUMMARY') {
    generateDailySummary(message.date || todayKey()).then(summary => {
      sendResponse({ summary });
    });
    return true;
  }
});

async function editActivity(dateKey, activityId, updates) {
  const storageKey = 'activities_' + dateKey;
  return new Promise(resolve => {
    chrome.storage.local.get([storageKey], result => {
      const list = result[storageKey] || [];
      const idx = list.findIndex(a => a.id === activityId);
      if (idx >= 0) {
        list[idx] = { ...list[idx], ...updates, edited: true };
        chrome.storage.local.set({ [storageKey]: list }, () => resolve(true));
      } else resolve(false);
    });
  });
}

async function deleteActivity(dateKey, activityId) {
  const storageKey = 'activities_' + dateKey;
  return new Promise(resolve => {
    chrome.storage.local.get([storageKey], result => {
      const list = (result[storageKey] || []).filter(a => a.id !== activityId);
      chrome.storage.local.set({ [storageKey]: list }, () => resolve(true));
    });
  });
}

// ─── Utilities ────────────────────────────────────────────────────────────────

function formatDuration(seconds) {
  if (!seconds) return '0m';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

// Initialize on install
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.set({ installed: true, version: '1.0.0' });
});
