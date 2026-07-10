# ⚽ PulseGuide — FIFA World Cup 2026 Smart Stadium Platform
## Challenge 4: Smart Stadiums & Tournament Operations

![PulseGuide Bento Dashboard](screenshots/dashboard.png)

> **The core innovation:** A **Predictive Crowd Digital Twin** that forecasts crowd congestion 15–20 minutes ahead and proactively pushes personalized, multilingual, accessibility-aware rerouting nudges — *actively shaping crowd flow* rather than just responding to it.

---

## 🚀 Instant Start

PulseGuide operates as a **single, portable, self-contained HTML5 application**. 
No backend setup, terminal commands, or API keys are required. All styling, charts, maps, and simulation logic run directly in the browser.

### How to Open:
1. Double-click the file: **[`index.html`](file:///c:/Users/aviji/OneDrive/Desktop/project/arcade%20promt/PulseGuide/index.html)**
2. Or drag it into any standard web browser (Chrome, Edge, Safari, Firefox).

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           PulseGuide Platform                               │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│   A. Fan App ("Matchday Companion")   │  B. Operator Dashboard ("Control")   │
│   ─ Perforated Ticket-Stub Journey    │  ─ Leaflet.js Interactive Map       │
│   ─ Pulsing Heartbeat Nudge Pin       │  ─ Seating Bowl Polar Radar Sweep   │
│   ─ Voice wave-bounce visualizer      │  ─ AI Operator Briefing Feed        │
│   ─ Multilingual chat (6 languages)   │  ─ Flatten-the-Curve Line Chart     │
│   ─ Eco-Tracker sustainability metrics│  ─ One-click SMS/PA Broadcasts      │
│                                       │  ─ Incident Triage dispatch draft   │
│                                                                             │
├─────────────────────────────────────────────────────────────────────────────┤
│                         Client-Side Web Runtime                             │
│   ─ Live Digital Twin Simulation Loop (10 zones, 3-sec ticks)               │
│   ─ Proactive crowd forecast engine (15-20 min projection)                  │
│   ─ Local hybrid AI mock responder (multilingual, triage, route generation) │
│   ─ Leaflet.js OpenStreetMap dark tile mapping + Heatmap overlays           │
│   ─ Chart.js line/bar data rendering                                        │
└─────────────────────────────────────────────────────────────────────────────┘
```

![PulseGuide Fan App Companion](screenshots/mobile_pwa.png)

---

## 📡 The Predictive Crowd Digital Twin Loop

This is the core differentiator of PulseGuide:

```
1. SENSE  →  Simulated scans, turnstiles, parking lot arrivals update 10 zones.
2. PREDICT →  Forecasting layer projects density 15-20 minutes forward.
3. TRANSLATE → AI converts raw forecasts into:
               (a) Operator situational warnings & recommendations
               (b) Multilingual fan nudges, customized for accessibility profiles.
4. NUDGE  →   Fan App displays push alerts BEFORE bottlenecks occur, mapping
               alternative routes with a pulsing countdown heartbeat ring.
5. FLATTEN →  When fans accept the nudges, traffic is rerouted.
               The "Flatten-the-Curve" chart logs the drop (Gate 4 peak: 91% → 60%).
```

---

## 🎮 Demo Scenarios (Hackathon Demo Script)

### Scenario 1: Halftime Rush at Gate 4
1. Click **"Halftime Rush"** in the Scenario Simulator.
2. Under Visualizer, select **"Map"** → See Gate 4 marker turn **red** (92% occupancy).
3. Select **"Radar"** → Watch the polar seating wedge pulse red under the circular sweep line.
4. Check the **AI Operator Briefing** feed → See recommended volunteer dispatches.
5. Switch to **Fan App** → Spanish/Arabic push alerts automatically pop up showing a map.
6. Click **"✓ Reroute Me"** → Watch the **Flatten-the-Curve** chart peak line drop.

### Scenario 2: Smart Journey & Perforated Ticket Stubs
1. Go to **Fan App** → Select **Journey** tab.
2. Choose **"♿ Wheelchair User"** profile → Click **"Plan My Journey"**.
3. View the **Boarding Pass Ticket-Stubs**: perforated tickets detail accessible loops.
4. Click **"✓ Complete Leg"** → See the ticket stub slide out and "tear off" completed.

### Scenario 3: Voice Assistant & Waveform
1. Go to **Fan App** → Select **Ask AI** tab.
2. Click the microphone button **🎤** → The **Listening Waveform** bounce bars animate.
3. PulseGuide automatically inputs *"Where is Gate 2?"* and responds in the selected language.

### Scenario 4: Incident Triage
1. In Command Center → Type incident: *"Fan collapsed near concession stall B"*
2. Click **Triage Incident** → AI classifies resource dispatch and estimated arrival.

---

## 🛠️ Tech Stack

- **Framework:** Pure HTML5, CSS3, JavaScript (ES6)
- **Maps:** Leaflet.js (Free OpenStreetMap Dark Carto Tiles) + Leaflet.heat overlay
- **Charts:** Chart.js (via CDN)
- **Typography:** Space Grotesk (Scoreboard Display), Noto Sans (Multilingual Body), IBM Plex Mono (Broadcast Clock)

---

## 🏆 GenAI Touchpoints

1. **Briefing Generator:** Auto-summarizes raw numbers into plain-language staff action steps.
2. **Nudge Dispatcher:** Personalized rerouting notifications translated into 6 languages.
3. **Smart Journey Routing:** Automatically adapts steps for wheelchair/stroller profiles.
4. **Multilingual Assistant:** Answering fan stadium inquiries in EN, ES, PT, FR, AR, ZH.
5. **Incident Triage Classifier:** Classifies emergency severity and drafts responder dispatches.
6. **PA/SMS Broadcaster:** Instantly drafts announcement copy for weather, transit, or lost children.
7. **Eco-Optimizer:** Framing public transport options as carbon saving badges.

---

## 📁 Project Structure

```
PulseGuide/
├── index.html         # Full self-contained client-side app (All HTML, CSS, JS, Mock LLM)
├── README.md          # Technical documentation & usage instructions
├── DEMO_SCRIPT.md     # 2-minute hackathon walkthrough script
└── IMPACT.md          # Scoring & evaluation criteria alignment
```
