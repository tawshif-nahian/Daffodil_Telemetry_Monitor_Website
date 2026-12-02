# DIU Energy Telemetry Monitor

A clean, real-time electricity monitoring website built for **Daffodil International University (DIU)** to display live hardware sensor telemetry—**Voltage (V)**, **Current (A)**, **Active Power (kW)**, **Cumulative Generation (kWh)**, **Power Factor (PF)**, **Frequency (Hz)**, and **Temperature (°C)**—from two campus monitoring devices.

Today, it runs **out of the box with zero database or MQTT setup** using simulated live 3-second data. When your university hardware and Supabase keys arrive, you just fill in `.env` and run the SQL + Python bridge!

---

## Project Structure (Every File Explained in 1 Line)

```text
DIU_Energy_Telemetry_Monitor/
├── .gitignore                              # Keeps secret .env keys, node_modules, and venv out of Git
├── README.md                               # This guide explaining how the project works and how to run it
├── docs/
│   ├── PROJECT_RULES.md                    # Plain-English software quality & security rules for the project
│   └── GLOSSARY.md                         # Plain-English definitions for every electrical & IoT term
├── backend/
│   ├── README.md                           # Explains how Supabase SQL + Python MQTT Bridge fit together
│   ├── database/
│   │   └── 01_diu_telemetry_schema.sql     # Creates diu_devices & diu_device_telemetry tables in Supabase
│   └── mqtt-bridge/
│       ├── .env.example                    # Template for MQTT broker credentials + Supabase keys
│       ├── requirements.txt                # Python packages needed for MQTT listening & Supabase inserts
│       ├── mqtt_config.py                  # Loads and validates MQTT + Supabase settings from .env
│       ├── supabase_writer.py              # Inserts a parsed device JSON packet into Supabase PostgreSQL
│       └── bridge_listener.py              # Listens to Device 1 & Device 2 MQTT topics and calls writer
└── frontend/
    ├── .env.example                        # Template for VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
    ├── .gitignore                          # Frontend-specific Git ignore rules
    ├── eslint.config.js                    # Code quality & style rules for JavaScript/React
    ├── index.html                          # Entry HTML loading Manrope, Inter, and IBM Plex Mono fonts
    ├── package.json                        # Frontend packages (React, Vite, Tailwind, Recharts, Supabase)
    ├── tailwind.config.js                  # Design token mappings pointing to CSS variables in index.css
    ├── vite.config.js                      # Fast frontend build & dev server configuration
    └── src/
        ├── index.css                       # Master Design System: all colors & fonts live here (no hex elsewhere)
        ├── main.jsx                        # Mounts the React app inside the browser page
        ├── App.jsx                         # Top-level app shell rendering LandingPage
        ├── config/
        │   └── env.js                      # Reads Supabase URL/key and tells UI whether live DB is enabled
        ├── data/
        │   ├── device1FallbackData.js      # Simulated specs & 20-point history for Device 1 (DIU-DEV-01)
        │   └── device2FallbackData.js      # Simulated specs & 20-point history for Device 2 (DIU-DEV-02)
        ├── services/
        │   ├── supabaseClient.js           # Creates Supabase client safely (returns null if no .env keys yet)
        │   └── diuTelemetryService.js      # Fetches initial rows & subscribes to Supabase Realtime updates
        ├── hooks/
        │   └── useDiuTelemetry.js          # Holds live state for both devices (simulates updates when offline)
        ├── components/
        │   ├── Header.jsx                  # Top navigation bar showing frequency & connection status badge
        │   ├── FleetSummaryBanner.jsx      # 4 campus KPI summary cards combining Device 1 & Device 2
        │   ├── DeviceTelemetryCard.jsx     # Card showing Voltage, Amps, kW, kWh, PF, Hz & Temp for one device
        │   ├── LiveWaveformChart.jsx       # Interactive Recharts graph switching devices & Voltage/Amps/kW
        │   └── Footer.jsx                  # Clean footer showing university & pipeline architecture info
        └── pages/
            └── LandingPage.jsx             # Single landing page combining banner, 2 device cards & waveform
```

---

## How to Run the Frontend Right Now (Without Database or MQTT)

1. Open PowerShell inside `frontend/`:
   ```powershell
   cd C:\Prototype_Project\DIU_Energy_Telemetry_Monitor\frontend
   npm install
   npm run dev
   ```
2. Open the local URL shown in your terminal (for example `http://localhost:5173`).
3. You will see the **Simulated Preview Mode (DB Not Connected)** badge at the top, and Device 1 & Device 2 numbers will gently update every 3 seconds so you can test the cards and live chart right away.

---

## How to Connect Your Real Database & MQTT Server Later

1. **Supabase Tables:** Copy [01_diu_telemetry_schema.sql](backend/database/01_diu_telemetry_schema.sql) into your Supabase SQL Editor and click **Run**.
2. **Frontend Keys:** Copy `frontend/.env.example` to `frontend/.env`, paste `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, and restart `npm run dev`.
3. **MQTT Bridge Keys:** Copy `backend/mqtt-bridge/.env.example` to `backend/mqtt-bridge/.env`, fill in your university MQTT host, port, username, password, topic paths, and Supabase service key, then run:
   ```powershell
   cd backend/mqtt-bridge
   pip install -r requirements.txt
   python bridge_listener.py
   ```
