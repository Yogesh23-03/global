# Blood & Platelet Exchange Network

An intelligence and coordination layer above licensed blood banks: it forecasts demand, detects units at risk of expiring unused, recommends **Swap / Give / Take-Back** moves backed by a fair **unit ledger**, lets hospitals search and request compatible blood, and dispatches **human transfer agents** with QR, temperature, and OTP chain-of-custody checks.

> **Prototype & Compliance Notice:**
> - **A human approves every transfer** — AI proposes, deterministic solvers validate.
> - **Blood is never sold** — the platform models software subscriptions and delivery fees only.
> - **Platelets (20–24°C, agitated) are NEVER refrigerated**; red cells travel at **2–6°C**.
> - **No donor or cross-hospital patient data** is exposed to the wrong party.
> - All **TTI screening results, temperatures, OTPs, manifests, SBTC intimations, and payments** in this prototype are **SIMULATED**.

---

## Tech Stack

- **Frontend:** Next.js 14 (App Router, **JavaScript only** `.js`/`.jsx`, `jsconfig.json` path aliases `@/*`), Tailwind CSS, Framer Motion, `lucide-react`, `sonner` toasts, Recharts, `react-leaflet` (dynamic `ssr:false`), `@react-three/fiber` + `@react-three/drei` + `three` (lazy `ssr:false`), `next-themes`.
- **Backend:** Python, FastAPI, Uvicorn, SQLite via SQLAlchemy (`backend/app.db`), `pandas` forecasting, `pydantic`, `pytest`, `httpx`, official `groq` SDK.
- **AI Layer:** Groq API (`openai/gpt-oss-120b` / `openai/gpt-oss-20b` or Llama models) with deterministic server-side tool orchestration and offline template fallback (`AI_MODE=mock`).
- **Live Sync:** Server-Sent Events (`GET /api/stream`) bump a version counter on every mutation so all open browser tabs refresh automatically (with 15s polling fallback).

---

## Project File Structure

```text
.
├── .env                                # Local environment config (AI_MODE, GROQ_*, etc.)
├── .env.example                        # Template environment variables
├── .gitignore
├── Makefile                            # Convenience targets
├── dev.bat                             # Windows one-click dev launcher
├── package.json                        # Root scripts (dev, test, test:chat, demo:record, demo:narrate)
├── README.md
│
├── backend/
│   ├── __init__.py
│   ├── app.py                          # FastAPI routes, SSE /api/stream, /api/ai/*, manifests, SBTC, audit
│   ├── ai_service.py                   # Grounded chatbot pipeline (intent -> tools -> LLM -> number verify)
│   ├── knowledge.md                    # Static glossary, screen guide, cold-chain & safety rules
│   ├── logic.py                        # Pure FEFO simulation, pandas forecast, propose, allocate, rank, assign
│   ├── seed.py                         # Deterministic 'demo' and 'random' Bengaluru seed data
│   ├── store.py                        # SQLAlchemy models & SQLite helpers (app.db)
│   ├── requirements.txt                # Python dependencies
│   ├── app.db                          # Local SQLite database (auto-seeded on startup)
│   └── tests/
│       ├── __init__.py
│       └── test_logic.py               # Unit tests (waste 2->0, ledger, OTP/fallback, scarcity, 12h stale, temp)
│
├── frontend/
│   ├── jsconfig.json                   # @/* path alias config
│   ├── next.config.mjs                 # Next.js config + /api/* proxy rewrite to FastAPI :8000
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   ├── app/
│   │   ├── globals.css                 # Living Blood Network theme tokens, glass surfaces, stale-stripe, animations
│   │   ├── layout.jsx                  # Root layout, Sora/Inter/Noto Sans fonts, ThemeProvider, Toaster
│   │   └── page.jsx                    # Global shell, role switcher (9 roles), Floating Glass Dock, Ctrl+K palette
│   └── components/
│       ├── api.js                      # Typed-free JS API client + Web Speech API STT/TTS helpers
│       ├── i18n.js                     # Pre-translated safety strings (7 languages)
│       ├── leafletIcon.js              # Custom Leaflet marker helpers
│       ├── ui.jsx                      # Design system primitives (GlassPanel, BloodDropMascot, PulseDivider, etc.)
│       ├── AmbientLayer.jsx            # Parallax floating medical props + background ECG line
│       ├── ChatWidget.jsx              # Floating pulsing chatbot orb + SSE side panel + voice input
│       ├── HeroScene3D.jsx             # Lazy R3F 3D rotating blood bag + orbiting cells (2D fallback)
│       ├── InventoryVault3D.jsx        # 3D/2D refrigerated unit shelf with TTI & agitator/cold-chain detail
│       ├── SelfExplainingUX.jsx        # ScreenHeader, FlowRibbon, NeedsAttention, GuidedTour, LandingSpotlight
│       ├── TransferJourney.jsx         # Animated Bank -> Agent -> Hospital progress, temp gauge & OTP status
│       └── views/
│           ├── MapView.jsx             # Redesigned Network Map (desaturated tiles, hex markers, bezier arcs, HUD)
│           ├── Network3D.jsx           # Lazy 3D city plane with banks, hospitals, agents & curved transfer flows
│           ├── BankView.jsx            # Bank dashboard, 12h stale banner, recommendations, Vault, TTI, Manifests
│           ├── HospitalView.jsx        # Blood search, smart bank ranking, emergency/routine requests, OTP, returns
│           ├── AgentView.jsx           # Shift toggle, task accept/decline, QR modal, SIMULATED temp log, fail flow
│           ├── LedgerView.jsx          # Unit credit/debt ledger, overdue detection, claim & settle
│           ├── CoordView.jsx           # Coordinator KPIs, stuck task reassign, AI kill switches, SBTC & audit
│           ├── ImpactView.jsx          # Before/After (OFF vs ON) waste simulator & revenue model calculator
│           ├── AIAssistant.jsx         # Full-page SSE AI console, voice input, tool chips, debug drawer
│           ├── DemoView.jsx            # Interactive step-by-step walkthrough
│           └── WatchDemosView.jsx      # Role & Master demo video player, chapters, subtitles & live narration
│
├── scripts/
│   └── test-chat.mjs                   # 40-question automated chatbot harness (mock & live modes)
│
├── demo-videos/
│   ├── record.mjs                      # Playwright 1920x1080 video recorder with fake cursor & click ripples
│   ├── narrate.mjs                     # Generates .srt subtitles & muxes MP4s via ffmpeg
│   └── scripts/
│       ├── master.json                 # Timed steps & narration for 8–10 min end-to-end master demo
│       └── roles.json                  # Timed steps & narration for all individual roles
│
├── public/demos/                       # Generated .srt subtitles (and .mp4/.webm videos when recorded)
│   └── *.srt
└── docs/demo-videos/                   # Mirror of generated demo videos & .srt subtitles
    └── *.srt
```

---

## How Each Subsystem Works

### 1. Data Model & Seeding (`backend/store.py`, `backend/seed.py`)
- **Tables:** `sites`, `users`, `units`, `requests`, `transfers`, `agents`, `tasks`, `ledger`, `manifests`, `temperature_logs`, `notifications`, `ai_actions`, `audit_log`, `meta`.
- **Unit Traceability:** Every unit carries `id`, `origin_site_id`, `site_id`, `component`, `abo_rh`, `expires_at`, `status` (`available`, `reserved`, `transferred`, `quarantined`, `discarded`), `needs_fresh`, `tti_cleared`, and `tti_report_ref` (`TTI-SIM-*`).
- **Demo Scenario (`demo`):** 6 Bengaluru blood banks (`bank-a` to `bank-f`), 2 hospitals (`hosp-1`, `hosp-2`), 3 human agents + 1 partner courier. `bank-a` holds 4 O+ platelets with 2 days left against 1/day demand (2 units would expire unused without intervention); `bank-b` has 2/day demand; `bank-f` is seeded 15 hours stale to demonstrate the 12-hour stale-data guard.

### 2. Forecasting, FEFO Optimization & 12h Stale-Data Guard (`backend/logic.py`)
- **FEFO Simulation (`simulate`):** Sorts eligible units by `expires_at` ascending (oldest usable first) and simulates daily consumption to identify units that would expire unused.
- **Demand Forecasting (`forecast`):** Uses a `pandas` 7-day rolling mean over synthetic 14-day history with weekend dip and dengue-season bump.
- **12-Hour Stale-Data Guard (`STALE_HOURS=12`, configurable):** Sites whose `now - last_updated > 12h` are excluded from `propose()` swap/give recommendations and display `"Stock update required to unlock swaps"` until refreshed (`POST /api/sites/{sid}/refresh`).
- **Smart Redistribution (`propose`):** Checks component match, arrival shelf-life floor (`36h` for platelets so 2-day demo units can travel ~2h across town; policy target `48h`), source safety stock, and destination consumption capacity, then proposes **Swap** or **Give** with plain-language explanations.
- **Scarcity Allocation (`allocate`):** Prioritizes `emergency` > `needs_fresh` (neonatal) > `routine` with per-line deterministic reasoning.

### 3. Fair Unit Ledger (`backend/app.py`, `LedgerView.jsx`)
- Every **Give** creates a unit credit (`creditor` -> `debtor`, component-specific, never money) with a 30-day repayment window (`due_by`).
- Overdue entries are flagged automatically (`status="overdue"`). Banks can claim credits or settle balances from the Ledger screen.

### 4. Hospital Search, Ranking & Returns (`HospitalView.jsx`, `backend/app.py`)
- **Smart Ranking (`rank_banks`):** Filters compatible ABO/Rh units that meet arrival shelf-life requirements, flags stale sites, and sorts by availability, distance, and expiry (`oldest-first` unless `needs_fresh` is checked).
- **Request Lifecycle:** `pending` -> `approved` -> `agent assigned` -> `picked_up` -> `in_transit` -> `delivered` -> `closed` (confirmed via 4-digit SIMULATED OTP; wrong OTP returns HTTP 400).
- **Hospital Returns:** `POST /api/transfers/hospital-return` dispatches an agent to return unused, still-valid units subject to cold-chain and receiving-site quality checks.

### 5. Transfer Agents & Cold-Chain Checks (`AgentView.jsx`, `backend/app.py`)
- **Nearest-Agent Assignment (`assign_agent`):** Picks the closest `on_shift` human agent whose `pickup_eta + leg_time <= 6h`; falls back to partner courier (`courier-1`) or phone/self-collection fallback.
- **Chain of Custody:** Agent toggles shift, accepts/declines task, scans Mock QR at pickup (`POST /api/tasks/{tid}/qr-confirm`), logs transport temperature (`POST /api/tasks/{tid}/temperature`), and hands over with OTP.
- **Temperature Guardrail:** Platelets must stay **20–24°C**; red cells **2–6°C**. Any out-of-range reading sets `temp_ok=0` and automatically quarantines the affected units (`status="quarantined"`). Failed deliveries (`POST /api/tasks/{tid}/fail`) also quarantine/flag units and notify the coordinator.

### 6. Compliance Manifest, SBTC Intimation & Audit Trail (`BankView.jsx`, `CoordView.jsx`)
- **Transfer Compliance Manifest:** `POST /api/transfers/{tid}/manifest` generates a `MAN-SIM-*` record; `GET /api/transfers/{tid}/manifest/print` renders a print/PDF-ready HTML document with unit IDs, SIMULATED TTI refs, required/actual temperature logs, agent details, and handover status, explicitly stating that generating a manifest does **not** submit anything to SBTC.
- **SBTC Intimation Record:** `POST /api/transfers/{tid}/sbtc` records status, submission date, reference number, and acknowledgement (`SIMULATED`).
- **Full Audit Trail:** `GET /api/transfers/{tid}/audit` aggregates requester, approver, agent, QR, temperature logs, OTP confirmation, manifest, SBTC record, and timestamped `audit_log` events.

### 7. Grounded AI Chatbot Pipeline (`backend/ai_service.py`, `AIAssistant.jsx`, `ChatWidget.jsx`)
1. **Intent Classification:** Regex rules first (`clinical`, `injection`, `out_of_scope`, `availability`, `request_status`, `risk_why`, `swap_explain`, `ledger`, `forecast`, `transport_temp`, `agent_howto`, `allocation`, `briefing`, `feature_help`, `fee_info`, `greeting`), with fast-model backup (`GROQ_FAST_MODEL`) when live.
2. **Server-Side Tool Execution:** Backend runs matching tools (`search_availability`, `rank_banks`, `get_forecast`, `simulate_waste`, `propose_swap`, `get_ledger`, `run_allocation`, `watchdog`, `knowledge_lookup`) — the LLM never fetches or invents data.
3. **LLM Phrasing (`gpt-oss` compatible):** Injects role, site, language, page, entity, and scenario; sends `reasoning_effort` (`low`/`medium`/`high`) + `reasoning_format: "hidden"`, generous `max_tokens` (`3000`, retry `8000` + `low`), and HTTP 400 fallback without extra params.
4. **Number & Fact Verification (`verify_reply`):** Verifies every number, unit ID, and site name in the LLM reply exists in tool results; on mismatch, falls back to a deterministic data-grounded template.
5. **Streaming & Debug:** SSE (`GET /api/ai/chat/stream`) streams tool chips (`"Checking 6 banks..."`), tokens, and `"Open this in the app"` navigation links. Debug drawer logs intent, tools, raw tool JSON, model, tokens, latency, retries, and errors to `ai_actions`.

### 8. Design System, 3D Scenes & Self-Explaining UX (`ui.jsx`, `MapView.jsx`, `page.jsx`)
- **Living Blood Network Theme:** Deep ink navy/crimson/teal dark mode and warm porcelain light mode, `Sora` headings + `Inter` + `Noto Sans`, `.glass-readable` WCAG AA panels, persistent `ColourLegend`, and `FX: High/Med/Low` auto-detected for weak devices / `prefers-reduced-motion`.
- **Signature Primitives (`ui.jsx`):** `GlassPanel`, `MagneticButton`, `OdometerNumber`, `FreshnessChip`, `AIBadge`, `HumanBadge`, `PulseDivider`, `BloodDropMascot`, `FloatingProps`, `ExpandableGlassDrawer`, `OTPInput`, `StatusChip` (colour + icon + word).
- **Network Map (`MapView.jsx`):** Desaturated Leaflet tiles, glass hexagon bank markers, curved bezier transfer arcs with moving dots, floating expiry alert tiles, top-left freshness cluster, `BloodDropMascot` + `PulseDivider`, and spring legend drawer.
- **3D Scenes (lazy, `ssr:false`, `dpr={[1, 1.5]}`, hidden-tab pause, 2D fallback):** `HeroScene3D`, `InventoryVault3D`, `Network3D`, plus `AmbientLayer` and `TransferJourney`.
- **Self-Explaining UX:** Role-filtered **Floating Glass Dock**, `Ctrl+K` / `⌘K` command bar, `ScreenHeader` (`"What am I looking at?"` + `FlowRibbon`), `NeedsAttention` cards, hover glossary, `GuidedTour`, and 9 role homes.

### 9. Demo Videos & Narration (`demo-videos/`, `WatchDemosView.jsx`)
- `demo-videos/record.mjs`: Drives the app via Playwright at `1920x1080` with deterministic seed, fake cursor, and click ripples.
- `demo-videos/narrate.mjs`: Generates `.srt` subtitles from `demo-videos/scripts/roles.json` and `master.json` and muxes MP4s via `ffmpeg`.
- `WatchDemosView.jsx`: In-app **Videos** view with video player, subtitle toggle, chapter links, and a **Live Narrated Walkthrough** using browser `speechSynthesis` so demos work even without recorded video files.

---

## Quick Start & Commands

```bash
# 1. Backend setup
pip install -r backend/requirements.txt

# 2. Frontend & root setup
npm install
npm --prefix frontend install

# 3. Environment
cp .env.example .env
# Default AI_MODE=mock works offline. Set GROQ_API_KEY + model IDs for live mode.
# Optional: STALE_HOURS=12 (default 12)

# 4. Run both FastAPI (:8000) and Next.js (:3000)
npm run dev
# Windows alternative: double-click dev.bat
```

### Tests & Verification

```bash
# Backend unit tests (5/5 passing)
python -m pytest backend/tests/test_logic.py -v

# Chatbot 40-question test harness (40/40 = 100% passing in mock mode)
npm run test:chat
# Live mode (requires GROQ_API_KEY in .env):
npm run test:chat:live

# Frontend production build (compiled with 0 errors)
npm --prefix frontend run build
```

### Demo Video Recording

```bash
# Install Playwright Chromium & ffmpeg
npx playwright install chromium
# Windows: winget install Gyan.FFmpeg

# Start app (npm run dev), then record & generate subtitles/MP4s:
npm run demo:record                     # all roles + master
npm run demo:record -- --role=hospital  # single role
npm run demo:narrate                    # writes .srt files & muxes MP4s
```

Outputs are written to `public/demos/` and `docs/demo-videos/`. To customize narration, edit `narration` / `subtitle` fields in `demo-videos/scripts/roles.json` or `demo-videos/scripts/master.json` and re-run `npm run demo:narrate`.

---

## Known Limits & Assumptions

- **Prototype Scope:** Role switcher without authentication; single SQLite database (`backend/app.db`) without migrations.
- **Simulated Data:** All TTI results, temperatures, OTPs, manifests, SBTC intimations, and payments are **SIMULATED**. Generating a Transfer Compliance Manifest does **not** submit a notification to SBTC.
- **AI Mode:** `.env` defaults to `AI_MODE=mock` when `GROQ_API_KEY` is unset; mock mode exercises the full server-side tool pipeline with `"AI offline - showing basic answer"`.
- **Safety Text:** Pre-translated static templates in `frontend/components/i18n.js` are used for safety-critical text across 7 languages.

---

## Screenshot Checklist

- [ ] Landing Spotlight (`HeroScene3D` + 6 animated feature cards)
- [ ] Network Map (desaturated tiles, hex bank markers, bezier arcs, `BloodDropMascot`, `PulseDivider`)
- [ ] Bank Dashboard (12h stale-data banner, Inventory Vault, human Approve, Manifest PDF)
- [ ] Hospital Portal (ranked banks, request tracker, 4-digit OTP + wrong-OTP shake)
- [ ] Agent Tasks (countdown ring, `TransferJourney`, Mock QR modal, SIMULATED temperature check)
- [ ] Ledger (unit credit/debt matrix, overdue flag, claim & settle)
- [ ] Coordinator Pulse (KPIs, AI Agents kill switch, SBTC intimation record, full transfer audit)
- [ ] Impact Simulator (Before/After OFF vs ON counter + revenue model)
- [ ] AI Assistant (SSE tool chips, `"Open this in the app"` links, debug drawer)
- [ ] Watch Demos view (video player, subtitles, Live Narrated Walkthrough)
