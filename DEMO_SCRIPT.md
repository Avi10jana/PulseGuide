# PulseGuide — 2-Minute Demo Script & Storyboard

## Setup (Before Demo)
- `npm install && npm run dev` running in two terminals
- Browser at http://localhost:5173
- Scenario set to **"Pre-Match"**

---

## Scene 1: The Problem — Halftime Rush (0:00 – 0:25)
> **"It's halftime at the FIFA World Cup. 80,000 fans are rushing to Gate 4 for concessions."**

**Action:** Click **"Halftime Rush"** in the Scenario Simulator.

**Show:**
- SVG heatmap — Gate 4 and Concourse D **pulse red** (91% capacity)
- AI Operator Briefing auto-generates: *"Gate 4 concourse will reach 90% capacity in ~12 minutes..."*
- Toggle to **"Predicted"** view — the 20-minute forecast makes the coming crisis even more visible
- Bar chart confirms: Gate 4 is the only zone spiking while others remain manageable

> **"Traditional systems respond after a jam. PulseGuide forecasts it 15-20 minutes ahead."**

---

## Scene 2: The AI Rerouting Nudge (0:25 – 0:55)
> **"PulseGuide automatically dispatches personalized, multilingual nudges to fans on their planned route."**

**Action:** Switch to **Fan App** view.

**Show:**
- Yellow push notification appears on the mobile device frame in **Spanish**: *"⚠️ ¡Atención! Gate 4 está congestionada. Te recomendamos usar Gate 2 — ahorrarás aproximadamente 14 minutos."*
- Change fan language to **Arabic** — nudge instantly displays in Arabic script
- Click **"✓ Reroute Me"** on the fan device

**Show:**
- Nudge disappears, "Accepted" counter increments in the KPI row
- Switch back to **Dashboard** — **Flatten-the-Curve chart** shows the green line (with nudging) dropping below the red line (without nudging)

> **"Each accepted reroute measurably reduces projected peak density — this is the loop closing."**

---

## Scene 3: Accessibility Journey (0:55 – 1:15)
> **"Every fan's route is personalized to their needs."**

**Action:** Fan App → Journey tab → Select **"♿ Wheelchair User"** → Seat 314 → Transit start.

**Show:**
- Route generates with elevator waypoints, no steps, accessible lane instructions
- Purple accessibility note at top: *"All routes via elevator and ramped access. No steps."*
- Eco card at bottom shows carbon footprint and green tip

> **"One system. Personalized for every fan — from mobility needs to language preferences."**

---

## Scene 4: Organizer Superpower (1:15 – 1:50)
> **"On the operator side, staff get real-time intelligence — not radio chaos."**

**Action:** Back to Dashboard → Incident Triage.

**Type:** *"Fan has collapsed near Gate 2 food stall, appears unresponsive"*

**Show:**
- AI instantly outputs: **🔴 Medical Emergency — HIGH severity**
- Resources: *Medical Team – Section 4, Nearest AED (Gate 2 Corridor)*
- Pre-drafted dispatch message ready to send
- Response time: **2-4 min**

**Action:** Announcement Console → Select **"Crowd"** + **Arabic** → Generate.

**Show:**
- Full Arabic-language PA announcement generated in 1 click

> **"One click. Six languages. Any announcement. Any incident. Any time."**

---

## Scene 5: The Curve is Flattened (1:50 – 2:10)
> **"After the AI rerouting, the predicted crisis never materialized."**

**Action:** Click **"After Rerouting"** scenario.

**Show:**
- Heatmap — all zones now green and yellow, Gate 4 at 62% (was 91%)
- Flatten-the-Curve chart shows the divergence visually
- AI Briefing updates: *"✅ All Clear — AI nudging successfully redistributed crowd flow"*

> **"This is PulseGuide — from prediction to prevention. Actively shaping the stadium experience."**

---

## Backup Talking Points
- **No API key needed** — prototype runs fully offline with rich mock AI
- **Real scaling path:** Plug in real turnstile MQTT streams, transit GTFS API, CCTV people-counting
- **WCAG 2.1 AA ready:** Semantic HTML, aria-labels, high-contrast colors, large tap targets
- **Built for 2026:** 16 venues across USA, Canada, Mexico — architecture is venue-agnostic via config
