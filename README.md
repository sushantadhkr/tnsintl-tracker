# TNSI Compass — live demo

**A placement-desk operating console for [The Next Step International](https://www.tnsintl.com).**

This repository is the **serverless, public demo** of TNSI Compass. The full prototype uses an
Electron desktop agent plus an Express/SQLite API; this version keeps the console and replaces the
API with a small in-browser mock, so the whole product can be previewed from GitHub Pages with no
server, no database and no sign-up.

> **Live demo:** https://sushantadhkr.github.io/tnsintl-tracker/
>
> **Demo password:** `demo1234` — pick any account from the list below.

---

## What you can try

- **Five roles** — Super Admin, Manager, Resume Manager, Quality Assurance and Job search Data
  analyst. Navigation, landing pages, team editing, policies and document deletion follow the role.
- **Overview** — who is on the clock, applications filed today, interviews booked, leads waiting,
  SLA performance and job-board activity across the desk.
- **Clients & applications** — 14 fictional job seekers, packages, target markets, weekly pace,
  per-client SLA, application ledger and an add-client flow.
- **Client documents** — a PDF/DOCX vault attached to each client: upload by drag-and-drop, search,
  filter, preview, download and delete. Files live in IndexedDB, not on a server.
- **Desk chat** — five seeded channels (general, placement desk, resume studio, QA review, job intel)
  with unread counts, a member rail and messages shared across demo accounts in this browser.
- **Job search** — 36 bundled roles across Canada, Australia, the UK, Germany, UAE and Nepal, plus
  optional live free feeds (Remotive, Arbeitnow, Jobicy). Filter by market, work mode, seniority,
  type, visa support and saved roles; match a role to a client and queue it into *My desk*.
- **Team** — consultant roster, live status, applications, leads and interview counts; open a
  consultant to see their activity record.
- **Live desk** — job-board visits, application events and policy blocks.
- **My desk** — check-in/check-out with a live shift timer, breaks and **net worked time**, header
  quick actions, role-aware pipeline (own clients or the whole desk), client CV previews, recent
  shift history and the device's activity feed. Shortcuts jump to Job search and Documents.
- **Desk browser** — the embedded, policy-enforced browser used to file applications from the desk.
  In the web preview it becomes a working **policy simulator**: paste a URL and see whether the
  current block list would stop it.
- **Application filing** — file from the header, from My desk or straight from a queued lead; the
  client book, pipeline pace and the local agent history update together.
- **Client CVs** — every client record carries a fictional CV with an ATS score, skills, experience,
  certifications and links, previewable from *Clients* or *My desk*.
- **Reports** — a daily operating report with per-consultant breakdowns; the last 14 days are
  available from the date picker.
- **Browsing policy** — a **block list** plus desk hours. Everything opens by default; a domain on
  the list, including its subdomains, is stopped before the page loads. There is no second list and no
  enforcement-mode switch.
- **Devices** — registered desktop installations; revoke/restore works in the demo.
- **Audit log** — create a client or change a policy and the action appears here.

Everything you create is written to **`localStorage` and IndexedDB in your browser** and survives a
refresh. It never leaves your device. **Reset demo data** in the sidebar restores the seeded snapshot,
chat, saved roles and the five sample documents, then signs you out.

## Demo accounts

| Account | Role | Lands on | See |
|---|---|---|---|
| `aashika@tnsintl.com` | Super Admin | Overview | Everything, including policy, devices and audit |
| `suman@tnsintl.com` | Manager | Overview | Overview, team, clients, live desk, reports, audit |
| `prakriti@tnsintl.com` | Manager | Overview | Same as Suman, with her own desk pipeline |
| `sabina@tnsintl.com` | Resume Manager | My desk | Clients, documents (upload/delete), CV review, chat |
| `bibek@tnsintl.com` | Resume Manager | My desk | Same as Sabina |
| `rojina@tnsintl.com` | Quality Assurance | My desk | Overview, live desk, audit, documents (upload), chat |
| `anish@tnsintl.com` | Quality Assurance | My desk | Same as Rojina |
| `nabin@tnsintl.com` | Job search Data analyst | My desk | Job search, clients, documents, reports, chat |

All accounts use the password **`demo1234`**. The static demo enforces the same role model in the
browser: a specialist cannot open Team, Browsing policy, Devices or an audit view they do not own.
Use **Quick switch** on the sign-in screen to change roles.

## How the serverless demo works

```
GitHub Pages (static files)
├── React console build          the same UI as the real prototype
├── public/demo-data.json        a snapshot exported from the seeded API
├── public/jobs-demo.json        36 fictional roles across six markets
├── src/demo.ts                  fetch() → in-browser API → localStorage
├── src/chat.ts                  seeded channels + localStorage (tnsi.chat.v1)
├── src/docvault.ts              PDF/DOCX Blobs → IndexedDB
└── src/jobs.ts                  demo jobs + optional Remotive/Arbeitnow/Jobicy feeds
```

- Vite is built with `VITE_DEMO=1`; that flag installs the adapter before React mounts.
- Every `/api/*` request is intercepted and answered from a snapshot seeded into localStorage.
- On first load the snapshot is shifted to the visitor's current day, so the desk always looks live.
- The demo reseeds automatically on a new calendar day; edits are local to that browser.
- GETs (overview, clients, applications, reports, live, policies, devices, audit) read the snapshot.
- POST/PATCH/DELETE calls (add client, file an application, add a policy, revoke a device) update the
  same in-browser store and the visible counts, then persist.
- Chat messages are shared by every demo account in this browser; client documents stay in
  IndexedDB; saved job roles use `tnsi.jobs.saved.v1`.
- **Job search** always loads the bundled demo feed. *Refresh live* tries the free Remotive,
  Arbeitnow and Jobicy APIs directly from the browser. Those feeds do not send CORS headers for every
  host, so they may show *Feed unavailable* on a static deploy; the demo feed and all filters keep
  working. No key or backend is required.
- Server-sent events (the live stream in the full product) are skipped in demo mode.

No API keys, no backend, no analytics. The static host only serves HTML, JS, CSS and the JSON snapshot.

## Install it as an app

The demo is a **PWA**, so it can be installed without an app store:

- **Chrome / Edge (desktop):** open the live URL, then use the install icon in the address bar or
  **Install demo app** in the sidebar. It opens in its own window and works offline after the first load.
- **Android:** Chrome menu → **Add to Home screen**.
- **iPhone / iPad:** Safari → Share → **Add to Home Screen**.

This gives you the console as an installable app. Native installers for macOS, Windows and Linux are
built from this repository — see [Desktop app (Electron)](#desktop-app-electron).

## Run locally

```bash
npm install
npm run dev          # http://localhost:5173, demo adapter on
npm run build:demo   # static build under /tnsintl-tracker/
npx tsc --noEmit     # typecheck
```

`npm run dev` now sets `VITE_DEMO=1`; without it the UI has no API to talk to. For the API-backed
console, start your API separately and run `npx vite` (no `VITE_DEMO`).

To build for a different base path, set `VITE_BASE`:

```bash
VITE_DEMO=1 VITE_BASE=/ npx vite build
```

## Desktop app (Electron)

The console also ships as a native desktop app. `electron/main.js` serves the bundled `dist/` folder
over a private `app://bundle/` protocol, so the demo adapter, `localStorage`, relative assets and
`fetch()` work exactly as they do on the web. The window is sandboxed (`nodeIntegration` off,
`contextIsolation` on, `sandbox` on) and external links open in the system browser.

The desktop build is also the **placement agent**. It adds a *My desk* workspace and an embedded
*Desk browser* on top of the same console:

- **Check-in / check-out** — one shift per day with a live timer, late-arrival detection against the
  desk schedule, per-shift breaks (auto-ended on clock-out) and a per-device event log.
- **Header quick actions** — take or end a break from anywhere; starting one covers the desk with a
  full-screen timer, jump straight to *File application*, and open a notifications panel derived from
  the local agent events and the desk queue. Read state is kept per user on this device.
- **Pipeline and applications** — assigned clients, weekly pace against quota, leads waiting with SLA
  countdowns and one-tap filing. Applications land in the client book and in the local agent history.
- **Client CVs and shift history** — preview each assigned client's CV without leaving My desk and see
  the last shifts with in/out times, net hours and break time.
- **Embedded desk browser** — a native `WebContentsView` running in its own session. Navigations
  (main frame, redirect, popup) are matched against the block list before they leave the machine;
  requests to blocked domains and their subdomains are refused at any depth. Every other host and
  the assets needed to render it load normally.
- **Tabbed browsing** — open several job boards at once with the tab strip or a new-tab page,
  switch tabs, and close them with the tab's ×. `⌘T` / `Ctrl+T` opens a tab, `⌘W` / `Ctrl+W` closes
  the active one, and `Ctrl+Tab` cycles. Popups and `target=_blank` links open in a new tab.
- **Activity capture** — session start/stop, breaks, job-board navigations, filed applications and
  blocked attempts are recorded with timestamps. Downloads are disabled. No keystrokes, screenshots,
  page contents or passwords are captured.
- **Device registration** — the app writes a device id, hostname, platform and app version on first
  run. Revoking the device in *Devices* stops new check-ins on that machine.
- **Local-only storage** — everything lives in `agent-store.json` under Electron's `userData`
  folder. There is no server, no account sync and no telemetry; the renderer talks to the main
  process through a narrow `contextBridge` API (`window.agent`).

The web demo keeps working without the agent: *My desk* falls back to `localStorage` for check-ins,
and *Desk browser* becomes a policy simulator that evaluates any URL against the live block list.

```bash
npm install
npm run electron:dev      # Vite dev server + Electron window (hot reload)
npm run electron:start    # production build, then open the app
npm run electron:build    # installers for the current OS in release/
```

`electron-builder.yml` defines what is produced:

| Platform | Artifacts |
|---|---|
| macOS | `.dmg` + `.zip`, Apple Silicon and Intel |
| Windows | NSIS installer `.exe` + `.zip` |
| Linux | `.AppImage` + `.deb` *(temporarily paused while the Linux smoke test is fixed)* |

### Automated desktop builds

`.github/workflows/desktop.yml` builds every platform on GitHub:

- **push to `main`** — macOS and Windows installers are uploaded as downloadable artifacts on the run
  (Actions → *Build desktop apps*).
- **push a `v*` tag** — the same installers are attached to a GitHub Release.
- **manual** — run *Build desktop apps* from the Actions tab.

```bash
git tag v1.3.1
git push origin v1.3.1
```

The builds are **unsigned**: macOS shows a Gatekeeper warning (right-click → **Open** the first time)
and Windows may show a SmartScreen prompt. Proper signing would need Apple/Windows certificates
stored as repository secrets; the builds themselves need no secrets.

### Local release builds

When Actions minutes are unavailable, build on a Mac and keep each version under
`release/<version>/`:

```bash
CSC_IDENTITY_AUTO_DISCOVERY=false npm run build:desktop
CSC_IDENTITY_AUTO_DISCOVERY=false npx electron-builder --mac --arm64 --x64 --publish never
CSC_IDENTITY_AUTO_DISCOVERY=false npx electron-builder --win --x64 --publish never
```

Ship the version bump on `main`; no tag or release branch is required. `release/` is git-ignored,
so installers stay local and can be shared directly.

## Deploy

The workflow at `.github/workflows/deploy.yml` runs on every push to `main`:

1. `npm ci`
2. `npm run build:demo` (`VITE_DEMO=1`, `VITE_BASE=/tnsintl-tracker/`)
3. upload `dist/` as a Pages artifact
4. deploy with `actions/deploy-pages`

In **Settings → Pages**, set **Source** to **GitHub Actions**. No secrets are required.

## Repository map

| Path | Purpose |
|---|---|
| `src/` | React 19 + TypeScript console, rebranded for TNSI |
| `src/demo.ts` | Static API, date shifting, localStorage persistence, install helpers |
| `src/roles.ts` | Five-role model, capability matrix, landing pages and legacy-role mapping |
| `src/chat.ts` | Seeded desk channels, unread counts, message persistence |
| `src/jobs.ts` | Job types, demo feed loader, free-feed fetchers, filters and match score |
| `src/docvault.ts` | IndexedDB PDF/DOCX vault, seed files, download and reset helpers |
| `src/pages/Chat.tsx` | Three-column desk chat |
| `src/pages/JobSearch.tsx` | Job feed, filters, saved roles and queue-to-client flow |
| `src/pages/ClientDocuments.tsx` | Document vault table, upload modal, preview and delete |
| `public/demo-data.json` | Seeded snapshot: 14 clients, 8 staff, 5 devices, ~300 applications |
| `public/jobs-demo.json` | 36 fictional roles used by Job search |
| `public/manifest.webmanifest` + `public/sw.js` | PWA install and offline shell |
| `electron/main.js` | Electron main process: window, `app://` bundle server, menus, agent IPC |
| `electron/store.js` | Local agent store: device identity, shifts, events, policy (`userData/agent-store.json`) |
| `electron/policy.js` | Block-list URL matcher: exact host or subdomain, everything else allowed |
| `electron/desk-browser.js` | Embedded `WebContentsView` with per-request policy enforcement |
| `electron/preload.js` | `contextBridge` API exposed to the renderer as `window.agent` |
| `src/agent.ts` | Typed agent client + `localStorage` fallback for the web demo |
| `src/pages/MyDesk.tsx` + `src/pages/DeskBrowser.tsx` | Check-in workspace, pipeline, CV previews and embedded browser shell |
| `src/HeaderActions.tsx` | Header break toggle, application shortcut and notifications panel |
| `src/BreakOverlay.tsx` + `src/fullscreen.ts` | Full-screen break timer, animation and fullscreen helpers |
| `src/ApplicationModal.tsx` | File an application into the client book from anywhere |
| `src/CvModal.tsx` | Shared read-only CV preview for Clients and My desk |
| `electron-builder.yml` + `build/icon.png` | Desktop packaging targets and app icon |
| `.github/workflows/deploy.yml` | GitHub Pages build and deploy |
| `.github/workflows/desktop.yml` | macOS / Windows / Linux installer builds and release upload |

## Data, privacy and disclaimer

- **All client and employee records in this demo are fictional.** Names, emails, employers and
  activity are generated seed data. They do not represent real TNSI clients or staff.
- The demo stores data only in your browser's localStorage and IndexedDB. Clearing site data resets it.
- This is an independent product prototype prepared for The Next Step International. It is not an
  official TNSI production system and is not affiliated with or endorsed by the company.
- Company facts used in the copy (Kathmandu headquarters, markets, contact details, package names)
  come from TNSI's public website, [tnsintl.com](https://www.tnsintl.com).
- The full prototype records only work-session and browsing-policy activity; it does not capture
  keystrokes, screenshots, passwords or page contents. The desktop app writes those events to a local
  file on the machine; the web demo records check-ins in `localStorage` and captures nothing else.

## License

MIT — see [LICENSE](LICENSE).