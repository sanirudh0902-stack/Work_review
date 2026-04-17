// content.js — Work Summary Calculator Content Script
// Excluded from Instagram and WhatsApp via manifest

(function () {
  'use strict';

  // Don't run on excluded domains (belt-and-suspenders)
  const excluded = ['instagram.com', 'web.whatsapp.com'];
  const host = location.hostname.replace(/^www\./, '');
  if (excluded.some(d => host === d || host.endsWith('.' + d))) return;

  let actionCount = 0;
  let lastAction = Date.now();
  let pageStartTime = Date.now();
  let scrollDepth = 0;
  let clickCount = 0;
  let keyCount = 0;
  let focused = true;

  // Track page visibility
  document.addEventListener('visibilitychange', () => {
    focused = !document.hidden;
    if (!document.hidden) {
      pageStartTime = Date.now();
    }
  });

  // Track user interactions
  document.addEventListener('click', () => {
    clickCount++;
    actionCount++;
    lastAction = Date.now();
  }, { passive: true });

  document.addEventListener('keydown', () => {
    keyCount++;
    actionCount++;
    lastAction = Date.now();
  }, { passive: true });

  document.addEventListener('scroll', () => {
    const newDepth = Math.round((window.scrollY / (document.body.scrollHeight - window.innerHeight)) * 100) || 0;
    if (newDepth > scrollDepth) scrollDepth = newDepth;
    lastAction = Date.now();
  }, { passive: true });

  // Report actions periodically
  setInterval(() => {
    if (actionCount > 0 && focused) {
      try {
        chrome.runtime.sendMessage({
          type: 'USER_ACTION',
          url: location.href,
          title: document.title,
          actions: actionCount,
          clicks: clickCount,
          keys: keyCount,
          scrollDepth,
          timeOnPage: Math.round((Date.now() - pageStartTime) / 1000)
        });
        actionCount = 0;
        clickCount = 0;
        keyCount = 0;
      } catch {}
    }
  }, 30000);

  // Detect Google Workspace document type and report
  function detectSpecialContext() {
    const title = document.title;
    const url = location.href;
    let specialApp = null;

    if (url.includes('docs.google.com/spreadsheets')) specialApp = 'Google Sheets';
    else if (url.includes('docs.google.com/document')) specialApp = 'Google Docs';
    else if (url.includes('docs.google.com/presentation')) specialApp = 'Google Slides';
    else if (url.includes('docs.google.com/forms')) specialApp = 'Google Forms';

    if (specialApp) {
      try {
        chrome.runtime.sendMessage({ type: 'SPECIAL_CONTEXT', app: specialApp, title, url });
      } catch {}
    }
  }

  if (document.readyState === 'complete') detectSpecialContext();
  else window.addEventListener('load', detectSpecialContext);

})();
