# BloodConnect — Smart Blood Donation & Emergency Response Platform

![MERN](https://img.shields.io/badge/Stack-MERN%20%2B%20TypeScript-indigo) ![Tests](https://img.shields.io/badge/Tests-14%2F14%20Passing-emerald) ![Build](https://img.shields.io/badge/Build-Server%20%26%20Client%20Clean-blue) ![Theme](https://img.shields.io/badge/UI-Light%20%26%20Dark%20Mode-0f172a)

[Repository](https://github.com/Akshay-M-Gupta/BloodConnect-) · [Issues](https://github.com/Akshay-M-Gupta/BloodConnect-/issues) · [Developer](https://github.com/Akshay-M-Gupta) · [Portfolio Design Reference](https://portfolioakshaygupta.netlify.app/)

BloodConnect is a full-stack TypeScript MERN platform for coordinating urgent blood requests with nearby eligible donors using progressive radius expansion, permission-first location sharing, multi-unit commitment tracking, blood bank inventory visibility, and an emergency simulation lab.

Designed with a clean **Light & Dark Theme** SaaS aesthetic (`Plus Jakarta Sans` + `Inter` + `JetBrains Mono`, Indigo/Emerald/Slate tokens, sticky blurred navigation, top scroll progress bar, and zero-horizontal-overflow responsive cards).

> **Free & Zero-Config Local Run:** Anyone can clone and run BloodConnect locally without setting up a paid database. When `MONGODB_URI` is left blank, the Express API automatically starts an embedded `mongodb-memory-server` instance and seeds realistic multi-role data.

---

## Step-by-Step Sequential Walkthrough & Live Outputs

Every screenshot below was captured directly from the live running application (`http://localhost:5000`) after the final build with zero console or layout errors.

### Step 1 — Live Overview & Progressive Radius Radar (Light Mode) (`/`)

The default Light theme opens with an ambient gradient hero, live status badge, real-time system metrics (`Active Emergencies: 2`, `Verified Facilities: 3`, `Available Donors: 16/17`), and the interactive **Progressive Radius Radar** (`2.5 km → 5 km → 10 km → 15 km → 20 km`).

![BloodConnect Overview Light Mode](docs/screenshots/01-overview.png)

---

### Step 2 — Instant Dark Mode Toggle (`/`)

Clicking the Moon/Sun theme toggle in the navbar smoothly transitions the entire interface to midnight-navy Dark Mode (`#090d16` canvas, `#111827` surface cards, crisp contrast, persisted in `localStorage`).

![BloodConnect Overview Dark Mode](docs/screenshots/02-overview-dark.png)

---

### Step 3 — Patient / Requester Emergency Portal (`/portal` — `PATIENT`)

Patients or family coordinators submit verified requisition details (hospital, blood group, component, units, urgency, traffic multiplier, and medical requisition reference) and track committed donors (`Rohan Desai` `NOTIFIED`, `Siddharth Parmar` `TRAVELLING`), distances, ETAs, and live radius stage.

![Patient Emergency Request and Donor Coordination Tracker](docs/screenshots/03-patient-portal.png)

---

### Step 4 — Donor Control Panel & Permission-First Alerts (`/portal` — `DONOR`)

Donors manage emergency availability, preferred hours (`0–23` or `24/7`), temporary pause windows (`2h / 8h / 24h`), explicit single-share location consent (zero background tracking), community donor circles, and live emergency responses (`Accept`, `Decline`, `Preparing`, `Travelling`, `Arrived`, `Cancel` with automatic replacement dispatch).

![Donor Control Panel and Live Emergency Match Requests](docs/screenshots/04-donor-portal.png)

---

### Step 5 — Hospital Verification & Coordination Portal (`/portal` — `HOSPITAL`)

Verified hospital coordinators review pending medical requisitions (`BC-2026-1042` — `O- RARE`), launch progressive donor matching, expand radius rings, escalate to blood banks, and verify completed donations (`Verify Donation Complete`), with instant `EN / हिं / ગુ` multilingual switching.

![Hospital Document Verification and Donor Coordination](docs/screenshots/05-hospital-portal.png)

---

### Step 6 — Verified Blood Bank & Hospital Inventory (`/inventory` — `BLOOD_BANK`)

Users filter live stock across verified hospitals and regional blood banks by blood group and component (`WHOLE_BLOOD`, `PRBC`, `PLATELETS`, `PLASMA`). Verified facility officers get **Live Edit Mode Enabled** (`-` / `+` stock controls) with updated timestamps and audit trails.

![Verified Blood Bank Inventory with Live Edit Mode](docs/screenshots/06-blood-bank-inventory.png)

---

### Step 7 — State Nodal Admin Console (`/portal` — `ADMIN`)

Administrators monitor platform-wide demand vs. donor supply per blood group, location consent rate (`94%`), approve or reject pending facilities (`Sterling Care Trauma & Surgical Center`), resolve fraud/duplicate reports, manage user access, and inspect security audit logs.

![Administrator Analytics and Facility Verification Console](docs/screenshots/07-admin-console.png)

---

### Step 8 — Emergency Response Simulation Lab (`/simulation`)

The built-in deterministic Monte Carlo evaluation harness lets anyone stress-test progressive radius matching against conventional broadcast alerts. Executing **Urban Critical Multi-Unit (PRBC)** (`40` requests, `180` donors, `2` units/request, `1.25x` traffic) yields **92.5% matching success** (`37/40`), **67s avg donor response**, **8.63 km avg travel distance**, **96.5% delivery**, and **-90% alert fatigue reduction** (`202` targeted alerts vs. `2010` broadcast alerts).

![Emergency Response Simulation Lab Results](docs/screenshots/08-simulation-lab.png)

---

## Architecture & Core Capabilities

- **Progressive Radius Matching (`2.5 -> 5 -> 10 -> 15 -> 20 -> 30 km`):** Targets closest compatible donors first, expanding only when additional units are needed and escalating to verified blood banks if supply is exhausted.
- **Clinical Compatibility & Eligibility Engine:** Supports ABO/Rh compatibility for `WHOLE_BLOOD`, `PRBC`, `PLATELETS`, and reverse-ABO `PLASMA`, plus donor age (`18–65`), weight (`>= 50 kg`), and inter-donation cooldown rules (`90` days male / `120` days female).
- **Security & Privacy Enforcement:**
  - Server-side redaction (`sanitizeBloodRequestForUser`) hides patient names, requisition notes, and donor GPS from unauthenticated or unprivileged callers on both `GET /api/requests` and `GET /api/requests/:id`.
  - Unverified (`PENDING` / `REJECTED`) facilities are blocked from verifying requests, completing matches, or editing stock.
  - Strict match state-machine transitions prevent invalid jumps or updates on closed (`CANCELLED` / `FULFILLED`) requests.
  - Collision-checked cryptographic `requestCode` generation prevents duplicate request code errors under concurrent submissions.

```mermaid
flowchart TD
    A["Open BloodConnect"] --> B{"Select Role or Register"}
    B -->|Patient| C["Submit Emergency Blood Request"]
    C --> D["Verified Hospital Approves Requisition"]
    D --> E["Progressive Radius Matching (2.5 -> 30 km)"]
    B -->|Donor| F["Manage Availability & Location Consent"]
    F --> E
    E --> G["Live ETA Tracking & Auto-Replacement"]
    E -->|Insufficient Donors| H["Escalate to Verified Blood Banks"]
```

## Technology Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, Lucide React, React Router |
| Backend | Node.js, Express 5, TypeScript, `tsx` |
| Database | MongoDB, Mongoose (`mongodb-memory-server` auto-fallback locally) |
| Testing | Vitest |
| Deployment | Netlify Functions (`serverless-http`), `netlify.toml` |

## Workspace Structure

```text
BloodConnect-/
├── client/              # React + Vite + Tailwind v4 frontend (Light & Dark themes)
├── server/              # Express 5 API, Mongoose models, matching engine, Vitest suite
├── netlify/functions/   # Serverless Express wrapper for Netlify
├── docs/screenshots/    # Verified sequential live application screenshots
├── netlify.toml         # Netlify build, /api/* redirects, and SPA fallback
├── .env.example         # Safe environment variable template
└── package.json         # Root npm workspace scripts
```

## Quick Start (Free Local Setup)

**Prerequisites:** Node.js `22.12+` and `npm`.

```bash
git clone https://github.com/Akshay-M-Gupta/BloodConnect-.git
cd BloodConnect-
npm install
cp .env.example .env
npm run dev
```

- Frontend (Vite dev): `http://localhost:5173`
- Backend API & built client: `http://localhost:5000` (health check: `http://localhost:5000/api/health`)

### Available Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start both Express API (`5000`) and Vite client (`5173`) |
| `npm run build` | Type-check and build both `server` and `client` |
| `npm test` | Run the Vitest test suite |
| `npm start` | Start the compiled production server (`server/dist/index.js`) |

### Demo Accounts (Seeded Automatically)

Visit `/login` for one-click role switching, or sign in with password `BloodConnect@2026`:

| Role | Email |
| --- | --- |
| Patient / Requester | `patient@bloodconnect.org` |
| Blood Donor (`O+`) | `donor@bloodconnect.org` |
| Verified Hospital | `svp@bloodconnect.org` |
| Verified Blood Bank | `prathama@bloodconnect.org` |
| System Admin | `admin@bloodconnect.org` |

## Verified Test & Build Results

- **`npm test`:** `3` test files (`matching.test.ts`, `netlify.test.ts`, `flows.test.ts`) — **`14/14` tests passing**
- **`npm run build`:** `server` (`tsc`) and `client` (`tsc -b && vite build`) compile cleanly with zero errors

## Netlify Deployment

The repository includes `netlify.toml` and `netlify/functions/api.mts`:

- **Build command:** `npm run build`
- **Publish directory:** `client/dist`
- **Functions directory:** `netlify/functions`
- **Required Netlify environment variables:**
  - `MONGODB_URI` — MongoDB connection string (for example, a free MongoDB Atlas M0 cluster)
  - `AUTH_SECRET` — strong random secret for HMAC session cookies

## Medical & Privacy Notice

BloodConnect assists with emergency donor discovery and coordination. Actual medical eligibility screening, blood grouping, and cross-matching remain the responsibility of qualified healthcare professionals and licensed blood banks.
