# P.I.N.G — Probing Intake & Network Guide

A 100% offline-ready web tool with two main modules:
- **Intake Form (`index.html`)** — 5-slide wizard for New Issue Intake and 3-slide Existing Ticket Follow-Up with live Internal Worknote and Customer Note generation.
- **Knowledge Base (`PING_KB.html`)** — Minimal landing page, searchable troubleshooting playbooks, checklists, and copyable CLI reference blocks.

## Project Structure

```text
ping-intake-guide/
├── index.html      # Main P.I.N.G Intake Form
├── PING_KB.html    # Knowledge Base & Playbooks
├── styles.css      # Shared styling (light/dark theme, responsive layout)
├── app.js          # Intake Form logic & validation
├── kb.js           # Knowledge Base search, filters & playbooks
└── README.md
```

## Usage (Offline or GitHub Pages)

1. Keep all files in the **same folder** (root directory).
2. Double-click `index.html` to run locally offline, or enable **GitHub Pages** (`main` branch, `/ (root)`) for public hosting.

> **Disclaimer:** This tool is under development, intended for personal use only, and not for official company use.
