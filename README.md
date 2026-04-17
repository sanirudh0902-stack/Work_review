# Work Summary Calculator — Chrome Extension

A full-featured Chrome Extension that automatically tracks, logs, and summarizes all your daily work activity.

---

## Features

- **Automatic tracking** of all Chrome activity: sites visited, time spent, tab switches
- **Excluded domains**: Instagram (all) and WhatsApp Web are never tracked
- **Smart classification**: Work, Productivity Tools, Browsing, System
- **Productivity scoring**: daily score based on work vs browsing time
- **Interactive calendar**: click any date to view that day's full report
- **Manual task logging**: add desktop tasks (Excel, Word, etc.) with custom durations
- **Edit & delete**: modify any logged activity from the dashboard
- **Export**: CSV and JSON export for any selected day
- **End-of-day summary**: automatic notification with daily stats
- **Idle detection**: pauses tracking when you're away

## Tracked Productivity Apps

Google Docs, Sheets, Slides, Drive, Gmail, Calendar, Meet, Notion, Trello, Asana, Slack, GitHub, GitLab, Figma, Jira, Linear, ClickUp, Monday, Zoom, Teams, Outlook, Dropbox, Airtable, Miro, Canva, Loom, HubSpot, Salesforce, and more.

---

## Installation

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable **Developer Mode** (toggle in top-right corner)
3. Click **"Load unpacked"**
4. Select the **"Work Summary Calculator"** folder
5. The extension icon will appear in your toolbar

---

## Usage

### Popup (click the toolbar icon)
- View the **live session** being tracked right now
- See today's stats: tasks, active time, productivity score
- **Log system tasks** (Excel, Word, desktop apps) manually
- Quick export to CSV or JSON
- Open the full **Dashboard**

### Dashboard
- **Overview**: stat cards, category breakdown, top sites
- **Activity Log**: full table of all tasks; edit or delete any entry
- **Site Breakdown**: time & visits per website
- **App Usage**: breakdown by application
- **Day Summary**: structured daily report
- **Calendar**: click any date to switch to that day's data

---

## Files

```
Work Summary Calculator/
├── manifest.json       # Extension config (Manifest V3)
├── background.js       # Service worker — continuous tracking
├── content.js          # Page-level interaction tracking
├── popup.html          # Toolbar popup UI
├── popup.js            # Popup logic
├── dashboard.html      # Full dashboard UI
├── dashboard.js        # Dashboard logic
├── icons/
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
└── README.md
```

---

## Privacy

- **Instagram** and **WhatsApp Web** are completely excluded from all tracking
- Only metadata is captured (site name, time, tab title) — no page content
- All data is stored locally in Chrome storage — never sent anywhere
- You can export or delete your data at any time

---

## Tips

- Use **"Log System Task"** in the popup or dashboard to record desktop work (Excel, Word, Outlook desktop, etc.)
- Click the calendar to review any past day
- The productivity score = (Work + Productivity Tools time) ÷ Total time × 100
- Export CSVs regularly to keep a backup of your activity logs
