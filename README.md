# BigQuery Release Notes Explorer

A modern, high-performance web application designed to fetch, parse, search, and share release notes for Google Cloud BigQuery. Built using a sleek glassmorphic dark-mode dashboard.

## Features

- **Granular Change Parsing**: Fetches the official Google Cloud BigQuery Atom feed and dissects multi-item daily posts into individually categorized release cards (e.g., Features, Announcements, Bug Fixes, Deprecations).
- **Interactive X (Twitter) Composer**: Easily share updates with a pre-configured post wizard featuring smart-truncation (ensuring it stays within 280 characters), reference links, and relevant tags.
- **Dynamic Search & Filtering**: Instant fuzzy text query searching alongside category toggles displaying dynamic counts (e.g., `Feature (15)`).
- **Quick Anchor Link Copying**: Copy direct URL anchors linking back to specific release notes on the Google Cloud reference page, complete with a clean toast notification.
- **Smart Caching & Syncing**: Server-side caching (10-minute expiry) to prevent feed rate limits, paired with an animated manual refresh system.

## Tech Stack

- **Backend**: Python 3.12, Flask, XML ElementTree Parser
- **Frontend**: Vanilla HTML5, CSS3 Custom Properties (CSS variables), Vanilla ES6 JavaScript
- **Design Style**: Glassmorphic dark mode, neon theme indicators, responsive grid layouts

---

## File Structure

```
bq-releases-notes/
├── app.py                  # Python Flask server & RSS parser
├── templates/
│   └── index.html          # Plain HTML structure & semantic layout
├── static/
│   ├── css/
│   │   └── style.css       # Custom styling (glassmorphism, variables, animations)
│   └── js/
│       └── app.js          # Main client-side state controller & Tweet helper
├── .gitignore              # Ignores venv, caches, and system files
└── README.md               # Project documentation (this file)
```

---

## Getting Started

### Prerequisites

- Python 3.12+ installed on your system.

### Installation & Launch

1. **Navigate to the project directory**:
   ```bash
   cd bq-releases-notes
   ```

2. **Set up a virtual environment & install dependencies**:
   ```bash
   python3 -m venv venv
   source venv/bin/activate
   pip install --upgrade pip
   pip install Flask requests
   ```

3. **Start the Flask development server**:
   ```bash
   python app.py
   ```

4. **Open your browser and navigate to**:
   [http://127.0.0.1:5005](http://127.0.0.1:5005)
   *(Port `5005` is configured to avoid macOS AirPlay Receiver port conflicts on `5000`)*.
