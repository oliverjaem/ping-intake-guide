# > PING — Probing Intake & Network Guide

A **100% offline**, zero-dependency troubleshooting intake form and live note generator designed for NOC, telco, and service assurance workflows.

---

## Features

- **100% Offline & Lightweight:** Built with pure HTML, CSS, and JavaScript—no internet connection, servers, or external CDNs required.
- **Two Built-In Workflows:**
  - **New Issue Intake (5 Slides):** Caller & Authorization → Service & Probing → Layer 1 & Diagnostics → Access & Authorization Actions → Resolution & Next Steps.
  - **Existing Ticket Follow-Up (3 Slides):** Caller & Ticket # → Tests & Bad/Good Call Samples → Status & Next Steps.
- **Smart Probing & Quick Search:** Search by product, sub-type, or symptom (Internet, Voice, DNS, Legacy DS1/DS3, Managed Services) to load tailored probing questions and clickable answer chips.
- **Layer 1 & Per-Equipment Diagnostics:** Select multiple onsite devices (e.g., Adtran 908, AMN NID, Cisco ME 3400, or custom equipment) with independent Power, Cabling, Remote Reachability, and interactive **LED Status Lights**.
- **Live Dual Note Preview:** Auto-generates both an **Internal Worknote** (yellow) and a polite, jargon-free **Customer Note** (green), omitting blank or hidden fields automatically.
- **One-Click Copy & Export:** Copy either note to your clipboard or click **Finish ✓** to save a `.txt` summary (`{TicketNumber}_new.txt` or `{TicketNumber}_update.txt`).
- **Light / Dark Mode:** Toggle themes anytime from the top header bar.


---

## How to Use

### Option 1: Open Offline (Local)
1. Download or clone the entire repository folder so **`index.html`**, **`styles.css`**, and **`app.js`** stay in the same folder.
2. Double-click **`index.html`** to open it in any modern browser (Chrome, Edge, Firefox, Safari).
3. Choose **New Issue Intake →** or **Existing Ticket Follow-Up →** from the landing screen.

### Option 2: Live Link (GitHub Pages)
If GitHub Pages is enabled in **Settings → Pages**, you can share the hosted URL directly—and it will still work offline once the folder is downloaded.

---

## Files in This Repository

```text
ping/
├── index.html   # Main app markup and layout
├── styles.css   # Themes, light/dark mode, animations, and responsive styling
├── app.js       # Wizard navigation, probing logic, LEDs, and note generation
└── README.md    # Project overview and usage instructions
```

---

## Roadmap

- Sub-type–specific probing questions (e.g., BGP vs. MPLS vs. DIA).
- Companion offline **Knowledge Base (`PING_KB.html`)** deep-linked directly from Slide 5 recommendations.

---

## Disclaimer

This tool is under active development, intended for personal use and testing only, and is not for official company use.
