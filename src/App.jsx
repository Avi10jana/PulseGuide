import { useState, useEffect, useRef, useCallback } from 'react'

// ─── API helpers ───────────────────────────────────────────
const API_BASE = 'http://localhost:3001/api'

async function apiFetch(path, options = {}) {
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return await res.json()
  } catch (e) {
    console.error(`API error [${path}]:`, e)
    throw e
  }
}

const api = {
  getState: () => apiFetch('/state'),
  setScenario: (s) => apiFetch('/scenario', { method: 'POST', body: JSON.stringify({ scenario: s }) }),
  chat: (message, language) => apiFetch('/chat', { method: 'POST', body: JSON.stringify({ message, language }) }),
  journey: (data) => apiFetch('/journey', { method: 'POST', body: JSON.stringify(data) }),
  incident: (description) => apiFetch('/incident', { method: 'POST', body: JSON.stringify({ description }) }),
  announcement: (topic, language) => apiFetch('/announcement', { method: 'POST', body: JSON.stringify({ topic, language }) }),
  acceptNudge: () => apiFetch('/nudge/accept', { method: 'POST', body: JSON.stringify({}) }),
}

// ─── Colour helpers ────────────────────────────────────────
function densityColor(d) {
  if (d >= 0.85) return '#ef4444'
  if (d >= 0.70) return '#f97316'
  if (d >= 0.50) return '#f59e0b'
  return '#10b981'
}

// ─────────────────────────────────────────────────────────────
//  STADIUM HEATMAP
// ─────────────────────────────────────────────────────────────
function StadiumHeatmap({ zones, zoneConfig, showPredicted }) {
  const [tooltip, setTooltip] = useState(null)
  const svgRef = useRef(null)

  const COORDS = {
    'gate-1':      { x: 290, y: 55,  r: 34, label: 'G1 North' },
    'gate-2':      { x: 515, y: 230, r: 34, label: 'G2 East' },
    'gate-3':      { x: 290, y: 405, r: 34, label: 'G3 South' },
    'gate-4':      { x: 65,  y: 230, r: 34, label: 'G4 West' },
    'concourse-a': { x: 175, y: 155, r: 40, label: 'CA' },
    'concourse-b': { x: 405, y: 155, r: 40, label: 'CB' },
    'concourse-c': { x: 405, y: 305, r: 40, label: 'CC' },
    'concourse-d': { x: 175, y: 305, r: 40, label: 'CD' },
    'transit-hub': { x: 290, y: 490, r: 36, label: 'Transit' },
    'parking-lot': { x: 110, y: 490, r: 30, label: 'Parking' },
  }

  const EDGES = [
    ['gate-1','concourse-a'],['gate-1','concourse-b'],
    ['gate-2','concourse-b'],['gate-2','concourse-c'],
    ['gate-3','concourse-c'],['gate-3','concourse-d'],
    ['gate-4','concourse-a'],['gate-4','concourse-d'],
    ['concourse-a','concourse-b'],['concourse-b','concourse-c'],
    ['concourse-c','concourse-d'],['concourse-d','concourse-a'],
    ['transit-hub','gate-1'],['transit-hub','gate-3'],
    ['parking-lot','gate-4'],['parking-lot','gate-3'],
  ]

  return (
    <div style={{ position: 'relative' }}>
      <svg ref={svgRef} viewBox="0 0 580 540" style={{ width: '100%', height: 'auto' }}>
        {/* Pitch */}
        <ellipse cx="290" cy="230" rx="155" ry="105"
          fill="rgba(16,185,129,0.07)" stroke="rgba(16,185,129,0.15)" strokeWidth="1" />
        <ellipse cx="290" cy="230" rx="95" ry="60"
          fill="none" stroke="rgba(16,185,129,0.08)" strokeWidth="1" strokeDasharray="4 4" />
        <text x="290" y="235" textAnchor="middle"
          fill="rgba(16,185,129,0.25)" fontSize="11" fontFamily="Inter">PITCH</text>

        {/* Edges */}
        {EDGES.map(([a, b]) => {
          const ca = COORDS[a]; const cb = COORDS[b]
          if (!ca || !cb) return null
          return <line key={`${a}-${b}`}
            x1={ca.x} y1={ca.y} x2={cb.x} y2={cb.y}
            stroke="rgba(255,255,255,0.06)" strokeWidth="1.5" strokeDasharray="4 4" />
        })}

        {/* Zone nodes */}
        {Object.entries(COORDS).map(([id, coord]) => {
          const z = zones[id]
          if (!z) return null
          const density = showPredicted ? z.predictedOccupancy : z.currentOccupancy
          const color = densityColor(density)
          const pct = Math.round(density * 100)
          const isCritical = density >= 0.85

          return (
            <g key={id} style={{ cursor: 'pointer' }}
              onMouseEnter={() => setTooltip({ id, coord, z, name: zoneConfig[id]?.name || id })}
              onMouseLeave={() => setTooltip(null)}
            >
              {/* Glow */}
              <circle cx={coord.x} cy={coord.y} r={coord.r + 8}
                fill={color} opacity={density > 0.7 ? 0.10 : 0.04} />
              {/* Body */}
              <circle cx={coord.x} cy={coord.y} r={coord.r}
                fill={color} fillOpacity={0.15 + density * 0.35}
                stroke={color} strokeWidth={isCritical ? 2.5 : 1.5} strokeOpacity={0.85} />
              {/* Label */}
              <text x={coord.x} y={coord.y - 5} textAnchor="middle"
                fill={color} fontSize="9" fontWeight="700" fontFamily="Inter">{coord.label}</text>
              <text x={coord.x} y={coord.y + 8} textAnchor="middle"
                fill={color} fontSize="11" fontWeight="800" fontFamily="Inter">{pct}%</text>
              {/* Critical ring */}
              {isCritical && (
                <circle cx={coord.x} cy={coord.y} r={coord.r + 14}
                  fill="none" stroke="#ef4444" strokeWidth="1.5" strokeOpacity="0.35"
                  strokeDasharray="6 3" />
              )}
            </g>
          )
        })}

        {/* Legend */}
        <g transform="translate(300,518)">
          {[['#10b981','<50%'],['#f59e0b','50-70%'],['#f97316','70-85%'],['#ef4444','>85%']].map(([c, l], i) => (
            <g key={i} transform={`translate(${i * 68}, 0)`}>
              <circle cx="6" cy="6" r="5" fill={c} fillOpacity="0.6" />
              <text x="15" y="10" fill="rgba(255,255,255,0.4)" fontSize="9" fontFamily="Inter">{l}</text>
            </g>
          ))}
        </g>
      </svg>

      {/* Tooltip */}
      {tooltip && (
        <div style={{
          position:'absolute',
          left: `${(tooltip.coord.x / 580) * 100}%`,
          top:  `${(tooltip.coord.y / 540) * 100}%`,
          transform: tooltip.coord.x > 300 ? 'translate(-108%,-50%)' : 'translate(8%,-50%)',
          background:'rgba(5,11,20,0.97)',
          border:'1px solid rgba(99,179,237,0.3)',
          borderRadius:12,
          padding:'12px 16px',
          fontSize:12,
          pointerEvents:'none',
          zIndex:999,
          minWidth:190,
          boxShadow:'0 8px 32px rgba(0,0,0,0.5)',
        }}>
          <div style={{fontWeight:700,marginBottom:6,fontSize:13}}>{tooltip.name}</div>
          <div style={{display:'flex',justifyContent:'space-between',marginBottom:3}}>
            <span style={{color:'var(--text-muted)'}}>Current</span>
            <span style={{color:densityColor(tooltip.z.currentOccupancy),fontWeight:700}}>
              {Math.round(tooltip.z.currentOccupancy*100)}%
            </span>
          </div>
          <div style={{height:5,background:'rgba(255,255,255,0.06)',borderRadius:3,marginBottom:8}}>
            <div style={{height:'100%',borderRadius:3,width:`${tooltip.z.currentOccupancy*100}%`,background:densityColor(tooltip.z.currentOccupancy)}} />
          </div>
          <div style={{display:'flex',justifyContent:'space-between',marginBottom:3}}>
            <span style={{color:'var(--text-muted)'}}>Predicted 20 min</span>
            <span style={{color:densityColor(tooltip.z.predictedOccupancy),fontWeight:700}}>
              {Math.round(tooltip.z.predictedOccupancy*100)}%
            </span>
          </div>
          <div style={{height:5,background:'rgba(255,255,255,0.06)',borderRadius:3,marginBottom:8}}>
            <div style={{height:'100%',borderRadius:3,width:`${tooltip.z.predictedOccupancy*100}%`,background:densityColor(tooltip.z.predictedOccupancy),opacity:0.7}} />
          </div>
          <div style={{display:'flex',justifyContent:'space-between',fontSize:11,color:'var(--text-muted)'}}>
            <span>Scan rate: <b style={{color:'var(--text-primary)'}}>{tooltip.z.scanRate}/min</b></span>
            <span>Wait: <b style={{color:'var(--text-primary)'}}>{tooltip.z.waitTime}s</b></span>
          </div>
        </div>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
//  DENSITY BAR CHART
// ─────────────────────────────────────────────────────────────
function DensityChart({ zones }) {
  const canvasRef = useRef(null)
  const chartRef = useRef(null)

  useEffect(() => {
    if (!canvasRef.current || !window.Chart) return
    if (chartRef.current) { chartRef.current.destroy(); chartRef.current = null }

    const labels = Object.keys(zones).map(id =>
      id.replace('concourse-','C-').replace('gate-','G').replace('transit-hub','Transit').replace('parking-lot','Park'))
    const cur  = Object.values(zones).map(z => Math.round(z.currentOccupancy * 100))
    const pred = Object.values(zones).map(z => Math.round(z.predictedOccupancy * 100))

    chartRef.current = new window.Chart(canvasRef.current, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          { label:'Current %',       data:cur,  backgroundColor:cur.map((_,i)  => densityColor(Object.values(zones)[i].currentOccupancy)+'99'),   borderColor:cur.map((_,i) =>densityColor(Object.values(zones)[i].currentOccupancy)), borderWidth:1.5, borderRadius:4 },
          { label:'Predicted 20min', data:pred, backgroundColor:pred.map((_,i) => densityColor(Object.values(zones)[i].predictedOccupancy)+'44'), borderColor:pred.map((_,i)=>densityColor(Object.values(zones)[i].predictedOccupancy)),borderWidth:1.5, borderRadius:4 },
        ]
      },
      options:{
        responsive:true, maintainAspectRatio:false, animation:{duration:400},
        plugins:{
          legend:{labels:{color:'#94a3b8',font:{size:11,family:'Inter'},boxWidth:12}},
          tooltip:{backgroundColor:'rgba(5,11,20,0.95)',borderColor:'rgba(255,255,255,0.1)',borderWidth:1,titleColor:'#f0f6ff',bodyColor:'#94a3b8'},
        },
        scales:{
          y:{min:0,max:100,ticks:{color:'#64748b',font:{size:10},callback:v=>v+'%'},grid:{color:'rgba(255,255,255,0.04)'}},
          x:{ticks:{color:'#64748b',font:{size:10}},grid:{color:'transparent'}},
        }
      }
    })
    return () => { if(chartRef.current){ chartRef.current.destroy(); chartRef.current=null } }
  }, [zones])

  return <canvas ref={canvasRef} />
}

// ─────────────────────────────────────────────────────────────
//  FLATTEN-THE-CURVE CHART
// ─────────────────────────────────────────────────────────────
function FlattenCurveChart({ nudgesAccepted, gate4Density }) {
  const canvasRef = useRef(null)
  const chartRef  = useRef(null)
  const histRef   = useRef({ before:[], after:[] })

  useEffect(()=>{
    if(!canvasRef.current || !window.Chart) return
    const MAX = 20
    histRef.current.before.push(Math.min(100, Math.round((gate4Density + 0.10) * 100)))
    histRef.current.after.push(Math.round(gate4Density * 100))
    if(histRef.current.before.length > MAX){ histRef.current.before.shift(); histRef.current.after.shift() }
    const labels = histRef.current.before.map((_,i)=>`T${i+1}`)

    if(!chartRef.current){
      chartRef.current = new window.Chart(canvasRef.current,{
        type:'line',
        data:{
          labels,
          datasets:[
            {label:'Without AI Rerouting',data:[...histRef.current.before],borderColor:'#ef4444',backgroundColor:'rgba(239,68,68,0.06)',fill:true,tension:0.4,borderWidth:2,pointRadius:0},
            {label:'With AI Rerouting',    data:[...histRef.current.after], borderColor:'#10b981',backgroundColor:'rgba(16,185,129,0.06)',fill:true,tension:0.4,borderWidth:2,pointRadius:0},
          ]
        },
        options:{
          responsive:true,maintainAspectRatio:false,animation:{duration:400},
          plugins:{
            legend:{labels:{color:'#94a3b8',font:{size:11,family:'Inter'},boxWidth:12}},
            tooltip:{backgroundColor:'rgba(5,11,20,0.95)',borderColor:'rgba(255,255,255,0.1)',borderWidth:1,titleColor:'#f0f6ff',bodyColor:'#94a3b8'},
          },
          scales:{
            y:{min:20,max:100,ticks:{color:'#64748b',font:{size:10},callback:v=>v+'%'},grid:{color:'rgba(255,255,255,0.04)'}},
            x:{ticks:{color:'#64748b',font:{size:9},maxTicksLimit:6},grid:{color:'transparent'}},
          }
        }
      })
    } else {
      chartRef.current.data.labels = labels
      chartRef.current.data.datasets[0].data = [...histRef.current.before]
      chartRef.current.data.datasets[1].data = [...histRef.current.after]
      chartRef.current.update('none')
    }
  },[gate4Density, nudgesAccepted])

  useEffect(()=>()=>{ if(chartRef.current){chartRef.current.destroy();chartRef.current=null} },[])

  return <canvas ref={canvasRef} />
}

// ─────────────────────────────────────────────────────────────
//  SCENARIO SELECTOR
// ─────────────────────────────────────────────────────────────
function ScenarioPanel({ current, onChange }) {
  const SCENARIOS = [
    { id:'pre-match',    icon:'⏱️', label:'Pre-Match',      desc:'45 min before kickoff' },
    { id:'halftime-rush',icon:'🔴', label:'Halftime Rush',  desc:'Gate 4 bottleneck DEMO' },
    { id:'post-match',   icon:'🌊', label:'Full-Time Surge',desc:'Mass exit simulation' },
    { id:'after-nudge',  icon:'✅', label:'After Rerouting',desc:'Flattened curve state' },
    { id:'normal',       icon:'🟢', label:'Normal Ops',     desc:'Baseline operations' },
  ]
  return (
    <div className="glass-card" style={{marginBottom:20}}>
      <div className="card-header">
        <div className="card-title"><span className="icon">🎮</span>Scenario Simulator — Demo Control Panel</div>
        <span className="badge badge-info">HACKATHON DEMO</span>
      </div>
      <div className="card-body">
        <p style={{fontSize:12,color:'var(--text-muted)',marginBottom:14}}>
          Trigger matchday scenarios to demonstrate the Predictive Crowd Digital Twin loop. <strong style={{color:'var(--accent-gold)'}}>Start with "Halftime Rush"</strong> to see the predict → nudge → flatten-curve effect.
        </p>
        <div className="scenario-grid">
          {SCENARIOS.map(s=>(
            <button key={s.id} className={`scenario-btn ${current===s.id?'active':''}`} onClick={()=>onChange(s.id)}>
              <div className="scenario-btn-icon">{s.icon}</div>
              <div className="scenario-btn-label">{s.label}</div>
              <div className="scenario-btn-desc">{s.desc}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
//  COMMAND CENTER
// ─────────────────────────────────────────────────────────────
function CommandCenter({ state }) {
  const [showPred,   setShowPred]   = useState(false)
  const [incident,   setIncident]   = useState('')
  const [triage,     setTriage]     = useState(null)
  const [triageLoad, setTriageLoad] = useState(false)
  const [annTopic,   setAnnTopic]   = useState('crowd')
  const [annLang,    setAnnLang]    = useState('en')
  const [annText,    setAnnText]    = useState('')
  const [annLoad,    setAnnLoad]    = useState(false)

  const zones     = state?.zones || {}
  const zoneCfg   = state?.stadiumConfig?.zones || {}
  const briefings = state?.briefingHistory || []
  const nudgeAcc  = state?.nudgesAccepted || 0
  const gate4     = zones['gate-4']?.currentOccupancy || 0.4

  const LANGS = { en:'🇺🇸 EN', es:'🇪🇸 ES', pt:'🇧🇷 PT', fr:'🇫🇷 FR', ar:'🇸🇦 AR', zh:'🇨🇳 ZH' }

  const doTriage = async () => {
    if(!incident.trim()) return
    setTriageLoad(true)
    try { const r = await api.incident(incident); setTriage(r.result) }
    catch(e){ console.error(e) }
    finally { setTriageLoad(false) }
  }

  const doAnn = async () => {
    setAnnLoad(true)
    try { const r = await api.announcement(annTopic, annLang); setAnnText(r.announcement) }
    catch(e){ console.error(e) }
    finally { setAnnLoad(false) }
  }

  const avgOcc = Object.values(zones).length
    ? Object.values(zones).reduce((s,z)=>s+z.currentOccupancy,0)/Object.values(zones).length
    : 0

  const KPIS = [
    { label:'Avg Occupancy',    val:`${Math.round(avgOcc*100)}%`,           icon:'🏟️', col:'var(--accent-cyan)' },
    { label:'Critical Zones',   val:Object.values(zones).filter(z=>z.status==='critical').length, icon:'🔴', col:'var(--accent-red)' },
    { label:'Nudges Dispatched',val:state?.totalFansNudged||0,               icon:'📤', col:'var(--accent-primary)' },
    { label:'Nudges Accepted',  val:nudgeAcc,                                icon:'✅', col:'var(--accent-secondary)' },
  ]

  return (
    <div>
      {/* KPIs */}
      <div className="grid-4" style={{marginBottom:20}}>
        {KPIS.map((k,i)=>(
          <div key={i} className="glass-card stat-card">
            <div className="stat-card-header">
              <span className="stat-label">{k.label}</span>
              <span style={{fontSize:20}}>{k.icon}</span>
            </div>
            <div className="stat-value" style={{color:k.col}}>{k.val}</div>
          </div>
        ))}
      </div>

      {/* Main grid */}
      <div className="dashboard-layout">
        {/* Left column */}
        <div style={{display:'flex',flexDirection:'column',gap:16}}>
          {/* Heatmap */}
          <div className="glass-card">
            <div className="card-header">
              <div className="card-title"><span className="icon">📡</span>Live Digital Twin Heatmap</div>
              <div style={{display:'flex',gap:10,alignItems:'center'}}>
                <div className="live-badge"><div className="live-dot"/>LIVE</div>
                <button className={`btn btn-sm ${showPred?'btn-primary':'btn-ghost'}`}
                  onClick={()=>setShowPred(p=>!p)}>
                  {showPred?'🔮 Predicted':'⚡ Current'}
                </button>
              </div>
            </div>
            <div className="card-body">
              {showPred&&(
                <div style={{marginBottom:10,padding:'8px 12px',background:'rgba(139,92,246,0.1)',border:'1px solid rgba(139,92,246,0.25)',borderRadius:8,fontSize:12,color:'#a78bfa'}}>
                  🔮 Showing <strong>20-minute predicted</strong> crowd density — proactive view
                </div>
              )}
              <StadiumHeatmap zones={zones} zoneConfig={zoneCfg} showPredicted={showPred}/>
            </div>
          </div>

          {/* Flatten the curve */}
          <div className="glass-card">
            <div className="card-header">
              <div className="card-title"><span className="icon">📉</span>Flatten-the-Curve: Gate 4</div>
              <div className="highlight-chip">AI Nudging Active</div>
            </div>
            <div className="card-body">
              <p style={{fontSize:12,color:'var(--text-muted)',marginBottom:10}}>
                🔴 Projected without rerouting &nbsp;|&nbsp; 🟢 Actual after <strong>{nudgeAcc}</strong> fans rerouted
              </p>
              <div style={{height:190}}>
                <FlattenCurveChart nudgesAccepted={nudgeAcc} gate4Density={gate4}/>
              </div>
            </div>
          </div>

          {/* Bar chart */}
          <div className="glass-card">
            <div className="card-header">
              <div className="card-title"><span className="icon">📊</span>All Zones — Current vs Predicted</div>
            </div>
            <div className="card-body">
              <div style={{height:190}}>
                <DensityChart zones={zones}/>
              </div>
            </div>
          </div>
        </div>

        {/* Right column */}
        <div style={{display:'flex',flexDirection:'column',gap:16}}>
          {/* AI Briefings */}
          <div className="glass-card">
            <div className="card-header">
              <div className="card-title"><span className="icon">🤖</span>AI Operator Briefings</div>
              <div className="live-badge"><div className="live-dot"/>AUTO</div>
            </div>
            <div className="card-body scroll-y max-h-400">
              {briefings.length===0
                ? <div className="empty-state"><span className="empty-state-icon">📋</span>Waiting for data...</div>
                : briefings.map(b=>(
                  <div key={b.id} className={`briefing-item ${b.severity}`}>
                    <div className="briefing-title">{b.title}</div>
                    <div className="briefing-summary">{b.summary}</div>
                    {b.actions?.length>0&&(
                      <div className="briefing-actions">
                        {b.actions.slice(0,3).map((a,i)=>(
                          <div key={i} className="briefing-action-item">{a}</div>
                        ))}
                      </div>
                    )}
                    <div className="briefing-time">{new Date(b.timestamp).toLocaleTimeString()}</div>
                  </div>
                ))
              }
            </div>
          </div>

          {/* Announcements */}
          <div className="glass-card">
            <div className="card-header">
              <div className="card-title"><span className="icon">📢</span>PA / SMS Announcements</div>
            </div>
            <div className="card-body">
              <div className="ann-tabs">
                {[['crowd','🚶 Crowd'],['weather','🌧️ Weather'],['transit','🚌 Transit'],['accessibility','♿ Access']].map(([k,l])=>(
                  <button key={k} className={`ann-tab ${annTopic===k?'active':''}`} onClick={()=>setAnnTopic(k)}>{l}</button>
                ))}
              </div>
              <div style={{marginBottom:10}}>
                <div className="form-label">Language</div>
                <div className="lang-selector">
                  {Object.entries(LANGS).map(([code,label])=>(
                    <button key={code} className={`lang-btn ${annLang===code?'active':''}`} onClick={()=>setAnnLang(code)}>{label}</button>
                  ))}
                </div>
              </div>
              <button className="btn btn-primary w-full mb-3" onClick={doAnn} disabled={annLoad}>
                {annLoad?'⏳ Generating...':'✨ Generate AI Announcement'}
              </button>
              {annText&&<div className="ann-output">{annText}</div>}
            </div>
          </div>

          {/* Incident Triage */}
          <div className="glass-card">
            <div className="card-header">
              <div className="card-title"><span className="icon">🚨</span>Incident Triage AI</div>
            </div>
            <div className="card-body">
              <textarea className="triage-input"
                placeholder="Describe the incident in plain text… e.g. 'Fan collapsed near Gate 2 food stall, not responding'"
                value={incident} onChange={e=>setIncident(e.target.value)} rows={3}/>
              <button className="btn btn-danger w-full mt-2" onClick={doTriage}
                disabled={triageLoad||!incident.trim()}>
                {triageLoad?'🔍 Analysing...':'🔍 Triage Incident'}
              </button>
              {triage&&(
                <div className="triage-result mt-3">
                  <div className="triage-result-header">
                    <div className="triage-severity">{triage.severityEmoji} {triage.typeLabel}</div>
                    <span className={`badge badge-${triage.severity==='high'||triage.severity==='critical'?'critical':triage.severity==='medium'?'busy':'normal'}`}>
                      {triage.severity.toUpperCase()}
                    </span>
                  </div>
                  <p style={{fontSize:12,color:'var(--text-secondary)',lineHeight:1.5}}>{triage.aiAnalysis}</p>
                  <div className="triage-resources mt-2">
                    <div className="triage-resource-title">Nearest Resources</div>
                    {triage.resources.map((r,i)=>(
                      <div key={i} className="triage-resource-item"><span>🎯</span><span>{r}</span></div>
                    ))}
                  </div>
                  <div className="dispatch-box">{triage.dispatchMessage}</div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
//  FAN PWA SIMULATOR
// ─────────────────────────────────────────────────────────────
function FanPWA({ state }) {
  const [tab,         setTab]         = useState('chat')
  const [lang,        setLang]        = useState('en')
  const [messages,    setMessages]    = useState([
    { role:'ai', text:'👋 Welcome to PulseGuide! Your AI stadium companion for FIFA World Cup 2026. Ask me anything about navigation, food, transit or accessibility.' }
  ])
  const [input,       setInput]       = useState('')
  const [typing,      setTyping]      = useState(false)
  const [journeyForm, setJourneyForm] = useState({ startPoint:'', seatSection:'', mobilityProfile:'standard' })
  const [journey,     setJourney]     = useState(null)
  const [journeyLoad, setJourneyLoad] = useState(false)
  const [nudges,      setNudges]      = useState([])
  const [ecoMode,     setEcoMode]     = useState('transit')
  const bottomRef = useRef(null)

  const LANGS = [
    {code:'en',flag:'🇺🇸',name:'EN'},{code:'es',flag:'🇪🇸',name:'ES'},
    {code:'pt',flag:'🇧🇷',name:'PT'},{code:'fr',flag:'🇫🇷',name:'FR'},
    {code:'ar',flag:'🇸🇦',name:'AR'},{code:'zh',flag:'🇨🇳',name:'ZH'},
  ]

  useEffect(()=>{
    if(!state?.activeNudges) return
    setNudges(state.activeNudges.filter(n=>n.language===lang).slice(0,2))
  },[state?.activeNudges, lang])

  useEffect(()=>{ bottomRef.current?.scrollIntoView({behavior:'smooth'}) },[messages,typing])

  const send = async () => {
    if(!input.trim()) return
    const msg = input.trim()
    setInput('')
    setMessages(m=>[...m,{role:'user',text:msg}])
    setTyping(true)
    try {
      const r = await api.chat(msg, lang)
      setTimeout(()=>{ setTyping(false); setMessages(m=>[...m,{role:'ai',text:r.response}]) }, 700+Math.random()*500)
    } catch {
      setTyping(false)
      setMessages(m=>[...m,{role:'ai',text:'Connection error — please try again.'}])
    }
  }

  const planJourney = async () => {
    setJourneyLoad(true)
    try { const r = await api.journey({...journeyForm,language:lang}); setJourney(r.plan) }
    catch(e){ console.error(e) }
    finally { setJourneyLoad(false) }
  }

  const acceptNudge = async (id) => {
    setNudges(n=>n.filter(x=>x.id!==id))
    try { await api.acceptNudge() } catch {}
  }

  const ECO = {
    transit:  {score:92,carbon:1.8, badge:'🥇 Eco Champion',      color:'var(--accent-secondary)', tip:'🌟 You\'re in the top 12% of eco-friendly fans! Transit saved 7.8 kg CO₂ vs driving solo.'},
    carpool:  {score:74,carbon:4.2, badge:'🥈 Green Traveller',   color:'var(--accent-cyan)',      tip:'💡 Add 1 more passenger to cut your carbon in half. Carpool Zone C (Lot D) is closest!'},
    drive:    {score:38,carbon:9.6, badge:'🌿 Room to Improve',   color:'var(--accent-gold)',      tip:'💡 Switch to NJ Transit and save 7.8 kg CO₂ tonight. Trains run every 15 min to Penn Station.'},
  }
  const eco = ECO[ecoMode]

  const QUICK = {
    en:['🥙 Halal food?','🚂 Next train?','♿ Wheelchair access?','🚪 Where is Gate 2?'],
    es:['🥙 ¿Comida halal?','🚂 ¿Próximo tren?','♿ ¿Acceso silla ruedas?','🚪 ¿Dónde está Gate 2?'],
    pt:['🥙 Comida halal?','🚂 Próximo trem?','♿ Acesso cadeira de rodas?','🚪 Onde fica Gate 2?'],
    fr:['🥙 Nourriture halal?','🚂 Prochain train?','♿ Accès fauteuil roulant?','🚪 Où est Gate 2?'],
    ar:['🥙 طعام حلال؟','🚂 القطار القادم؟','♿ الوصول للكراسي المتحركة؟','🚪 أين البوابة 2؟'],
    zh:['🥙 清真食品？','🚂 下一班火车？','♿ 轮椅通道？','🚪 2号门在哪里？'],
  }

  return (
    <div>
      <h2 className="section-title">📱 Fan Companion App</h2>
      <p className="section-subtitle">Simulated Fan PWA — multilingual AI assistant, smart journey planner, proactive nudges & eco tracker</p>

      <div className="pwa-device-frame">
        <div className="pwa-device-notch"/>
        <div className="pwa-status-bar">
          <span>9:41</span><span>PulseGuide ⚽</span><span>📶🔋</span>
        </div>
        <div className="pwa-header">
          <div className="pwa-app-title">⚽ PulseGuide</div>
          <div className="pwa-subtitle">MetLife Stadium · FIFA WC 2026</div>
          <div style={{marginTop:8}}>
            <div className="lang-selector">
              {LANGS.map(l=>(
                <button key={l.code} className={`lang-btn ${lang===l.code?'active':''}`}
                  onClick={()=>setLang(l.code)} style={{fontSize:10}}>{l.flag} {l.name}</button>
              ))}
            </div>
          </div>
        </div>

        {/* Push nudges */}
        {nudges.length>0&&(
          <div style={{padding:'8px 12px 0'}}>
            {nudges.map(n=>(
              <div key={n.id} className="push-notification">
                <div className="push-notification-title">⚡ Smart Route Update</div>
                <div className="push-notification-msg">{n.message}</div>
                <div className="push-notification-actions">
                  <button className="btn btn-success btn-sm" style={{fontSize:11,padding:'5px 10px'}} onClick={()=>acceptNudge(n.id)}>✓ Reroute Me</button>
                  <button className="btn btn-ghost btn-sm"   style={{fontSize:11,padding:'5px 10px'}} onClick={()=>acceptNudge(n.id)}>Dismiss</button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="pwa-tabs">
          {[['chat','💬 Ask AI'],['journey','🗺️ Journey'],['eco','🌱 Eco']].map(([t,l])=>(
            <button key={t} className={`pwa-tab ${tab===t?'active':''}`} onClick={()=>setTab(t)}>{l}</button>
          ))}
        </div>

        {/* ── CHAT ── */}
        {tab==='chat'&&(
          <>
            <div className="pwa-content scroll-y" style={{maxHeight:330}}>
              <div className="chat-messages">
                {messages.map((m,i)=>(
                  <div key={i} className={`chat-msg ${m.role}`}>{m.text}</div>
                ))}
                {typing&&(
                  <div className="chat-msg typing">
                    <div className="typing-dots">
                      <div className="typing-dot"/><div className="typing-dot"/><div className="typing-dot"/>
                    </div>
                  </div>
                )}
                <div ref={bottomRef}/>
              </div>
            </div>
            {/* Quick prompts */}
            <div style={{padding:'6px 14px',display:'flex',gap:5,flexWrap:'wrap'}}>
              {(QUICK[lang]||QUICK.en).map((q,i)=>(
                <button key={i}
                  style={{padding:'4px 9px',background:'rgba(59,130,246,0.1)',border:'1px solid rgba(59,130,246,0.2)',borderRadius:12,fontSize:10,color:'var(--accent-primary)',cursor:'pointer',fontFamily:'inherit'}}
                  onClick={()=>setInput(q.replace(/^[^\w¿¡\u0600-\u06FF\u4e00-\u9fff]+/,'').trim()||q)}
                >{q}</button>
              ))}
            </div>
            <div className="chat-input-row">
              <input type="text" className="chat-input"
                placeholder={lang==='es'?'¿En qué puedo ayudarte?':lang==='ar'?'كيف يمكنني مساعدتك؟':lang==='zh'?'有什么需要帮助的？':'Ask me anything…'}
                value={input} onChange={e=>setInput(e.target.value)}
                onKeyDown={e=>{if(e.key==='Enter')send()}}/>
              <button className="chat-send-btn" onClick={send} aria-label="Send">➤</button>
            </div>
          </>
        )}

        {/* ── JOURNEY ── */}
        {tab==='journey'&&(
          <div className="pwa-content scroll-y" style={{maxHeight:490}}>
            {!journey?(
              <div style={{display:'flex',flexDirection:'column',gap:10}}>
                <div style={{fontSize:13,fontWeight:700,marginBottom:4}}>🗺️ Smart Journey Planner</div>
                <div className="form-group">
                  <div className="form-label">Starting Point</div>
                  <select className="form-select" style={{fontSize:12}} value={journeyForm.startPoint}
                    onChange={e=>setJourneyForm(d=>({...d,startPoint:e.target.value}))}>
                    <option value="">Select starting point…</option>
                    <option value="transit">Transit Hub (Train / Bus)</option>
                    <option value="parking-a">Parking Lot A</option>
                    <option value="parking-b">Parking Lot B</option>
                    <option value="hotel">Hotel Shuttle Drop-off</option>
                    <option value="rideshare">Rideshare Drop-off</option>
                  </select>
                </div>
                <div className="form-group">
                  <div className="form-label">Your Seat Section</div>
                  <input className="form-input" style={{fontSize:12}} placeholder="e.g. 314, 102, C7"
                    value={journeyForm.seatSection} onChange={e=>setJourneyForm(d=>({...d,seatSection:e.target.value}))}/>
                </div>
                <div className="form-group">
                  <div className="form-label">Mobility Profile</div>
                  <select className="form-select" style={{fontSize:12}} value={journeyForm.mobilityProfile}
                    onChange={e=>setJourneyForm(d=>({...d,mobilityProfile:e.target.value}))}>
                    <option value="standard">Standard (Walking)</option>
                    <option value="wheelchair">♿ Wheelchair User</option>
                    <option value="elderly">👴 Elderly / Limited Mobility</option>
                    <option value="stroller">🍼 Parent with Stroller</option>
                  </select>
                </div>
                <button className="btn btn-primary w-full" onClick={planJourney}
                  disabled={journeyLoad||!journeyForm.startPoint}>
                  {journeyLoad?'⏳ Planning…':'🗺️ Plan My Journey'}
                </button>
              </div>
            ):(
              <div>
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:12}}>
                  <div>
                    <div style={{fontSize:13,fontWeight:700}}>Your Route</div>
                    <div style={{fontSize:11,color:'var(--accent-cyan)'}}>Est. {journey.totalTime}</div>
                  </div>
                  <button className="btn btn-ghost btn-sm" onClick={()=>setJourney(null)}>← Back</button>
                </div>
                {journey.accessibilityNotes&&(
                  <div style={{padding:'8px 12px',background:'rgba(139,92,246,0.1)',border:'1px solid rgba(139,92,246,0.25)',borderRadius:8,fontSize:11,color:'#a78bfa',marginBottom:12}}>
                    ♿ {journey.accessibilityNotes}
                  </div>
                )}
                {journey.steps.map((step,i)=>(
                  <div key={i} className="journey-step">
                    <div className="step-icon-wrap">{step.icon}</div>
                    <div className="step-content">
                      <div className="step-location">{step.location}</div>
                      <div className="step-desc">{step.description}</div>
                      {step.tip&&<div className="step-tip">{step.tip}</div>}
                      <div className="step-meta"><span>⏱ {step.time}</span><span>📏 {step.distance}</span></div>
                    </div>
                  </div>
                ))}
                <div className="eco-card mt-3">
                  <div style={{fontSize:11,color:'var(--accent-secondary)',marginBottom:4}}>🌱 {journey.greenTip}</div>
                  <div style={{fontSize:12,color:'var(--text-muted)'}}>Carbon: <strong style={{color:'var(--text-primary)'}}>{journey.carbonScore} kg CO₂</strong></div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── ECO ── */}
        {tab==='eco'&&(
          <div className="pwa-content scroll-y" style={{maxHeight:490}}>
            <div style={{fontSize:13,fontWeight:700,marginBottom:12}}>🌱 Sustainability Tracker</div>
            <div className="eco-card mb-3">
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:8}}>
                <div>
                  <div style={{fontSize:11,color:'var(--text-muted)',marginBottom:4}}>Your Eco Score</div>
                  <div className="eco-score">{eco.score}</div>
                  <div style={{fontSize:11,marginTop:4}}>{eco.badge}</div>
                </div>
                <div style={{textAlign:'right'}}>
                  <div style={{fontSize:11,color:'var(--text-muted)'}}>Carbon footprint</div>
                  <div style={{fontSize:22,fontWeight:700,color:eco.color}}>{eco.carbon} kg</div>
                  <div style={{fontSize:10,color:'var(--text-muted)'}}>CO₂ today</div>
                </div>
              </div>
              <div className="eco-bar"><div className="eco-bar-fill" style={{width:`${eco.score}%`}}/></div>
            </div>
            <div style={{marginBottom:12}}>
              <div className="form-label">Your Transport Mode</div>
              <div style={{display:'flex',gap:6,flexWrap:'wrap'}}>
                {[['transit','🚂 Transit'],['carpool','🚗 Carpool'],['drive','🚙 Solo Drive']].map(([k,l])=>(
                  <button key={k} className={`lang-btn ${ecoMode===k?'active':''}`} onClick={()=>setEcoMode(k)} style={{fontSize:11}}>{l}</button>
                ))}
              </div>
            </div>
            <div style={{background:'rgba(255,255,255,0.03)',borderRadius:10,padding:12,fontSize:12,marginBottom:12}}>
              <div style={{fontWeight:600,marginBottom:6}}>🤖 AI Suggestion</div>
              <div style={{color:'var(--text-secondary)',lineHeight:1.6}}>{eco.tip}</div>
            </div>
            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8}}>
              {[['♻️','Waste diverted','68%'],['☀️','Solar energy','42%'],['🚌','Fans on transit','54 k'],['🌱','CO₂ offset today','12.4 t']].map(([ic,lb,v],i)=>(
                <div key={i} style={{padding:'10px 12px',background:'rgba(16,185,129,0.06)',border:'1px solid rgba(16,185,129,0.15)',borderRadius:10,textAlign:'center'}}>
                  <div style={{fontSize:18}}>{ic}</div>
                  <div style={{fontSize:14,fontWeight:700,color:'var(--accent-secondary)',marginTop:4}}>{v}</div>
                  <div style={{fontSize:10,color:'var(--text-muted)'}}>{lb}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
//  ZONE STATUS VIEW
// ─────────────────────────────────────────────────────────────
function ZonesView({ state }) {
  const zones  = state?.zones   || {}
  const zoneCfg= state?.stadiumConfig?.zones || {}

  return (
    <div>
      <h2 className="section-title">🗂️ Zone Status Overview</h2>
      <p className="section-subtitle">All stadium zones with current & 20-minute predicted density</p>
      <div className="grid-2">
        <div className="glass-card">
          <div className="card-header"><div className="card-title"><span className="icon">📋</span>Zone Status</div></div>
          <div className="card-body scroll-y max-h-400">
            {Object.entries(zones).map(([id,z])=>{
              const cfg = zoneCfg[id]; if(!cfg) return null
              const pct  = Math.round(z.currentOccupancy*100)
              const pred = Math.round(z.predictedOccupancy*100)
              const col  = pct>=85?'red':pct>=70?'orange':pct>=50?'yellow':'green'
              return (
                <div key={id} style={{marginBottom:14,paddingBottom:14,borderBottom:'1px solid rgba(255,255,255,0.04)'}}>
                  <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:6}}>
                    <div>
                      <div style={{fontSize:12,fontWeight:600}}>{cfg.name}</div>
                      <div style={{fontSize:10,color:'var(--text-muted)'}}>Scan rate: {z.scanRate}/min</div>
                    </div>
                    <div style={{textAlign:'right'}}>
                      <div style={{fontSize:14,fontWeight:700,color:densityColor(z.currentOccupancy)}}>{pct}%</div>
                      <div style={{fontSize:10,color:'var(--text-muted)'}}>→ {pred}% in 20 min</div>
                    </div>
                  </div>
                  <div className="progress-bar">
                    <div className={`progress-fill ${col}`} style={{width:`${pct}%`}}/>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
        <div className="glass-card">
          <div className="card-header"><div className="card-title"><span className="icon">📊</span>Density Chart</div></div>
          <div className="card-body"><div style={{height:380}}><DensityChart zones={zones}/></div></div>
        </div>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
//  FAN DASHBOARD (Nudges overview)
// ─────────────────────────────────────────────────────────────
function FanDashboard({ state }) {
  return (
    <div style={{display:'grid',gridTemplateColumns:'1fr 390px',gap:24,alignItems:'start'}}>
      <div>
        <h2 className="section-title">Fan Experience Intelligence</h2>
        <p className="section-subtitle">The fan-side of the Predictive Digital Twin loop — personalized nudges, journey planning & multilingual AI</p>

        <div className="glass-card" style={{marginBottom:16}}>
          <div className="card-header">
            <div className="card-title"><span className="icon">📤</span>Active Proactive Nudges</div>
            <span className="badge badge-info">{state?.totalFansNudged||0} sent</span>
          </div>
          <div className="card-body scroll-y max-h-300">
            {(state?.activeNudges||[]).slice(0,6).length===0
              ? <div className="empty-state"><span className="empty-state-icon">💤</span>No active nudges — trigger <strong>Halftime Rush</strong> to see rerouting in action</div>
              : (state.activeNudges||[]).slice(0,6).map(n=>(
                <div key={n.id} style={{padding:'10px 12px',background:'rgba(245,158,11,0.06)',border:'1px solid rgba(245,158,11,0.15)',borderRadius:10,marginBottom:8,fontSize:12}}>
                  <div style={{display:'flex',justifyContent:'space-between',marginBottom:4}}>
                    <span className="badge badge-busy" style={{fontSize:10}}>{n.language?.toUpperCase()}</span>
                    <span style={{fontSize:10,color:'var(--text-muted)'}}>{new Date(n.timestamp).toLocaleTimeString()}</span>
                  </div>
                  <div style={{color:'var(--text-secondary)',lineHeight:1.5}}>{n.message}</div>
                  <div style={{marginTop:6,fontSize:11,color:'var(--accent-cyan)'}}>
                    Route: {n.fromZone} → {n.toZone} | Save ~{n.timeSaved} min
                  </div>
                </div>
              ))
            }
          </div>
        </div>

        <div className="glass-card">
          <div className="card-header"><div className="card-title"><span className="icon">📉</span>Rerouting Impact</div></div>
          <div className="card-body">
            <div className="grid-3">
              {[
                {label:'Nudges Sent',    val:state?.totalFansNudged||0,   col:'var(--accent-primary)'},
                {label:'Accepted',       val:state?.nudgesAccepted||0,    col:'var(--accent-secondary)'},
                {label:'Accept Rate',    val:state?.totalFansNudged
                  ? `${Math.round((state.nudgesAccepted/state.totalFansNudged)*100)}%`:'0%', col:'var(--accent-gold)'},
              ].map((s,i)=>(
                <div key={i} className="glass-card stat-card" style={{padding:'14px 16px'}}>
                  <div className="stat-label">{s.label}</div>
                  <div className="stat-value" style={{fontSize:22,color:s.col}}>{s.val}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div style={{position:'sticky',top:80}}>
        <FanPWA state={state}/>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
//  ROOT APP
// ─────────────────────────────────────────────────────────────
export default function App() {
  const [view,          setView]          = useState('dashboard')
  const [state,         setState]         = useState(null)
  const [connected,     setConnected]     = useState(false)
  const [retrying,      setRetrying]      = useState(false)

  const poll = useCallback(async () => {
    try {
      const data = await api.getState()
      setState(data)
      setConnected(true)
    } catch {
      setConnected(false)
    }
  }, [])

  useEffect(() => {
    poll()
    const id = setInterval(poll, 3000)
    return () => clearInterval(id)
  }, [poll])

  const switchScenario = async (s) => {
    try { await api.setScenario(s); await poll() } catch {}
  }

  const totalFans = state
    ? Math.round(Object.values(state.zones).reduce((acc,z)=>acc+z.currentOccupancy,0)
        / Math.max(Object.values(state.zones).length,1) * 80000)
    : 0

  // ── Loading splash ──────────────────────────────────────────
  if (!state && !connected) return (
    <div style={{
      display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',
      height:'100vh',gap:16,
    }}>
      <div style={{fontSize:48}}>⚽</div>
      <div style={{
        fontFamily:'Space Grotesk',fontSize:28,fontWeight:800,
        background:'linear-gradient(135deg,#3b82f6,#06b6d4)',
        WebkitBackgroundClip:'text',WebkitTextFillColor:'transparent',
      }}>PulseGuide</div>
      <div style={{fontSize:13,color:'var(--text-muted)'}}>
        {retrying ? 'Retrying connection…' : 'Connecting to stadium systems…'}
      </div>
      <div style={{
        background:'rgba(59,130,246,0.1)',border:'1px solid rgba(59,130,246,0.3)',
        borderRadius:12,padding:'12px 20px',fontFamily:'monospace',fontSize:13,
        color:'var(--accent-primary)',marginTop:8,
      }}>
        Make sure <strong>npm run dev</strong> is running
      </div>
      <button className="btn btn-primary" style={{marginTop:8}} onClick={async()=>{
        setRetrying(true); await poll(); setRetrying(false)
      }}>
        {retrying?'Retrying…':'Retry Connection'}
      </button>
    </div>
  )

  const NAV = [
    {id:'dashboard',icon:'📡',label:'Command Center'},
    {id:'fan',      icon:'📱',label:'Fan App'},
    {id:'zones',    icon:'🗂️',label:'Zone Status'},
  ]

  return (
    <div className="app-layout">
      {/* ── Sidebar ─────────────────────────────────────── */}
      <aside className="sidebar" role="navigation" aria-label="Main navigation">
        <div className="sidebar-logo">
          <div className="logo-text">⚽ PulseGuide</div>
          <div className="logo-sub">FIFA WC 2026</div>
        </div>
        <nav className="sidebar-nav">
          <div className="nav-section-label">Views</div>
          {NAV.map(n=>(
            <button key={n.id} className={`nav-item ${view===n.id?'active':''}`}
              onClick={()=>setView(n.id)} aria-label={n.label}>
              <span className="nav-icon">{n.icon}</span>
              <span>{n.label}</span>
            </button>
          ))}

          <div className="nav-section-label">Scenarios</div>
          {[
            {id:'pre-match',    icon:'⏱️', label:'Pre-Match'},
            {id:'halftime-rush',icon:'🔴', label:'Halftime Rush'},
            {id:'post-match',   icon:'🌊', label:'Full-Time'},
            {id:'after-nudge',  icon:'✅', label:'After Rerouting'},
            {id:'normal',       icon:'🟢', label:'Normal'},
          ].map(s=>(
            <button key={s.id}
              className={`nav-item ${state?.scenario===s.id?'active':''}`}
              onClick={()=>switchScenario(s.id)}
              style={{fontSize:12}}
              aria-label={`Switch to ${s.label}`}>
              <span className="nav-icon">{s.icon}</span>
              <span>{s.label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="live-badge">
            <div className={`live-dot`} style={{background:connected?'var(--accent-secondary)':'var(--accent-red)'}}/>
            {connected?'Live':'Offline'}
          </div>
        </div>
      </aside>

      {/* ── Main ─────────────────────────────────────────── */}
      <main className="main-content">
        <header className="top-header">
          <div className="header-left">
            <div className="header-title" style={{display:'flex',alignItems:'center',gap:8}}>
              <span style={{fontSize:20}}>⚽</span>
              {view==='dashboard'&&'Operator Command Center'}
              {view==='fan'      &&'Fan Experience App'}
              {view==='zones'    &&'Zone Status Overview'}
            </div>
            <div className="header-subtitle">
              MetLife Stadium · {state?.scenarioLabel||'Normal'} · {new Date().toLocaleTimeString()}
            </div>
          </div>
          <div className="header-right">
            <div className="header-stat">
              <div className="header-stat-val">{totalFans.toLocaleString()}</div>
              <div className="header-stat-label">Total Fans</div>
            </div>
            <div className="header-stat">
              <div className="header-stat-val" style={{color:'var(--accent-red)'}}>
                {Object.values(state?.zones||{}).filter(z=>z.status==='critical').length}
              </div>
              <div className="header-stat-label">Critical Zones</div>
            </div>
            <div className="status-pill">
              <div className="live-dot" style={{background:connected?undefined:'var(--accent-red)'}}/>
              {connected?'LIVE':'OFFLINE'}
            </div>
          </div>
        </header>

        <div className="page-content">
          {view==='dashboard'&&(
            <>
              <ScenarioPanel current={state?.scenario} onChange={switchScenario}/>
              <CommandCenter state={state}/>
            </>
          )}
          {view==='fan'    && <FanDashboard state={state}/>}
          {view==='zones'  && <ZonesView   state={state}/>}
        </div>
      </main>
    </div>
  )
}
