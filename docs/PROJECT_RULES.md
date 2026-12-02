# DIU Energy Telemetry Monitor — Project Rules

## Clarity & Teaching
- Keep code and documentation in plain English. Define every new electrical or software term in `docs/GLOSSARY.md`.
- Keep one job per file and aim to keep every source file under ~200 lines.
- Start every source file with a short 3-line comment: **What it does**, **Who uses it**, **What it talks to**.

## Architecture & Separation
- Keep `frontend/` and `backend/` strictly separate.
- Frontend screens must follow **Page -> Hook -> Service -> Supabase**. Only `frontend/src/services/` may import `supabaseClient.js`.
- Keep all color hex values exclusively inside `frontend/src/index.css` (zero hex codes in `.js` / `.jsx` components).

## Security
- Never hardcode or commit `.env` files, Supabase keys, or MQTT passwords. Always use `.env.example` templates and read secrets from `.env`.
- Backend writes to Supabase use the `SUPABASE_SERVICE_ROLE_KEY` inside `backend/mqtt-bridge/.env`; the public website only uses the read-only `VITE_SUPABASE_ANON_KEY` with Row-Level Security (RLS).
