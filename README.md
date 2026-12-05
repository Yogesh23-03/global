# Blood & Platelet Exchange Network

Intelligence layer above licensed blood banks: forecast demand, detect units that
expire unused, recommend swap/give/take-back with a fair ledger, let hospitals find
and request blood, dispatch human transfer agents on demand. AI proposes (with
tool-grounded numbers), solvers validate, **humans approve every transfer**.
The platform charges for software and delivery, **never for blood**.

## Stack (hard rules respected)

- Frontend: Next.js (App Router) + React, **JavaScript only** (`.js/.jsx`, `jsconfig.json`
  path aliases). Tailwind, Framer Motion, lucide-react, sonner toasts, Recharts,
  react-leaflet (dynamic, ssr:false), @react-three/fiber + drei + three (lazy, ssr:false),
  cmdk-style palette (custom), react-hook-form + zod, next-themes.
  shadcn-style components live in `frontend/components/ui.jsx` (JS, no TS).
- Backend: Python + FastAPI + Uvicorn, SQLite via SQLAlchemy, pandas forecasting,
  pydantic, pytest, httpx, official `groq` SDK. No auth: role switcher.
- `npm run dev` at repo root (concurrently) starts FastAPI on :8000 and Next.js on :3000.
  Next.js rewrites `/api/*` → FastAPI. DB seeds on first start; `POST /api/reset` reseeds.
- Live updates: SSE `GET /api/stream` bumps a version on every mutation; the frontend
  refreshes on each event (15s poll fallback). Open two browser windows to demo it.

## Quick start

```bash
pip install -r backend/requirements.txt   # needs fastapi uvicorn sqlalchemy pandas pydantic pytest httpx groq python-multipart
npm install                               # root: concurrently (for `npm run dev`)
cd frontend && npm install && cd ..
npm run dev        # API :8000, web :3000
# Windows alternative: double-click dev.bat
# NOTE: local env here is Python 3.12.5 (spec says 3.11 — all deps support 3.12).
```

AI: copy `.env.example` → `.env`. Default `AI_MODE=mock` works offline (visible
“offline AI” badge). Set `GROQ_API_KEY` + model IDs for live mode.
Valid model IDs change — check https://console.groq.com/docs/models before the demo
(known-good families: `llama-3.3-70b-versatile`, `llama-3.1-8-instant`,
`whisper-large-v3` for STT).

## Tests

```bash
python -m pytest backend/tests/test_logic.py -v
# covers: demo waste 2→0, ledger credit + overdue detection,
# wrong-OTP rejection concept, no-agent fallback, allocation under scarcity
# (emergency served first, per-line reasoning)
# NOTE: platelets use a 36h arrival floor (policy target 48h) so the hard-coded
# demo move (2-day units, ~2h travel, ~46h remaining) is allowed.
python backend/tests/test_logic.py   # pytest-free runner, same checks
```

## 4–5 minute demo script

Use Demo Mode (one “Next” per step); it can auto-run steps 3–5:
1. **Problem** — Map: Bank A red/amber tiles (4u, 2d left, demand 1/day).
2. **OFF waste=2** — Impact → Run simulation.
3. **Approve swap** — Bank Dashboard → Approve top rec (waste 2→0, ledger +2 Bank A).
   Human + AI badges shown.
4. **Ledger** — A +2 creditor, B −2; claim/settle; request agent, watch arc.
5. **Hospital** — voice availability query (spoken answer), send 2× O+ via agent,
   Bank accepts, agent QR → transit → hospital confirms via OTP (try wrong OTP → rejected).
6. **AI allocation + language** — AI Assistant: run allocation (emergency first),
   approve; switch language to Hindi/Kannada, play briefing aloud.
7. **Hospital return** — St Mary’s 2 unused units → agent → bank.
8. **Impact** — big counter OFF vs ON, assumptions labeled synthetic, revenue panel
   (Rs 5,000/site/mo, Rs 400 fee, Rs 225 cost; pilot 25 → growth 125 sites).

## Screenshot checklist

- [ ] Network map with arcs + expiry tiles + freshness chip
- [ ] Bank recommendation card with explanation + human Approve
- [ ] Hospital ranked list + OTP confirm (and a wrong-OTP error toast)
- [ ] Agent task with countdown ring + mock QR modal
- [ ] Ledger balance matrix + overdue flag
- [ ] Coordinator KPIs + AI Agents page with kill switch
- [ ] Impact OFF vs ON counter
- [ ] Demo Mode stepper + chat widget with tool-call trace

## Assumptions (demo, not production)

- No auth (role switcher); single SQLite file; no migrations.
- Synthetic data, calibrated to published discard rates; seeded RNG (`demo`/`random`).
- Simulated 30s decline/timeout auto-offer, simulated trips in straight lines, mock QR,
  4-digit OTP in-app, fee/agent-cost constants.
- AI autonomy: “suggest only” + “auto-draft”; auto-approval/execution NOT implemented
  (needs regulatory review). AI numbers always come from tool results.
- Safety-critical text is pre-translated static templates, never live LLM translation.
  Kannada/Telugu LLM quality must be tested pre-demo; falls back to English + notice.
- Voice: live STT via browser Web Speech API + speechSynthesis TTS; server
  `/ai/transcribe|/speak` are mock notes until Groq STT/TTS models are configured.
- Cut order if time is short: 3D view, Negotiator, agent/ledger polish. Never cut:
  before/after counter, hard-coded demo, Demo Mode, chatbot, mock AI.
