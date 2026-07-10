import express from 'express';
import cors from 'cors';

const app = express();
app.use(cors());
app.use(express.json());

// ─────────────────────────────────────────────────────────────
//  STADIUM CONFIGURATION (80,000-seat MetLife-style stadium)
// ─────────────────────────────────────────────────────────────
const STADIUM_CONFIG = {
  name: 'MetLife Stadium',
  capacity: 80000,
  zones: {
    'gate-1': { id: 'gate-1', name: 'Gate 1 – North Entry', type: 'gate', capacity: 8000, connectedTo: ['concourse-a', 'concourse-b'], coords: { x: 300, y: 60 } },
    'gate-2': { id: 'gate-2', name: 'Gate 2 – East Entry', type: 'gate', capacity: 8000, connectedTo: ['concourse-b', 'concourse-c'], coords: { x: 560, y: 240 } },
    'gate-3': { id: 'gate-3', name: 'Gate 3 – South Entry', type: 'gate', capacity: 8000, connectedTo: ['concourse-c', 'concourse-d'], coords: { x: 300, y: 420 } },
    'gate-4': { id: 'gate-4', name: 'Gate 4 – West Entry', type: 'gate', capacity: 8000, connectedTo: ['concourse-a', 'concourse-d'], coords: { x: 40, y: 240 } },
    'concourse-a': { id: 'concourse-a', name: 'Concourse A – NW Loop', type: 'concourse', capacity: 12000, connectedTo: ['gate-1', 'gate-4', 'field'], coords: { x: 180, y: 160 } },
    'concourse-b': { id: 'concourse-b', name: 'Concourse B – NE Loop', type: 'concourse', capacity: 12000, connectedTo: ['gate-1', 'gate-2', 'field'], coords: { x: 420, y: 160 } },
    'concourse-c': { id: 'concourse-c', name: 'Concourse C – SE Loop', type: 'concourse', capacity: 12000, connectedTo: ['gate-2', 'gate-3', 'field'], coords: { x: 420, y: 320 } },
    'concourse-d': { id: 'concourse-d', name: 'Concourse D – SW Loop', type: 'concourse', capacity: 12000, connectedTo: ['gate-3', 'gate-4', 'field'], coords: { x: 180, y: 320 } },
    'transit-hub': { id: 'transit-hub', name: 'Transit Hub – Bus/Rail', type: 'transit', capacity: 5000, connectedTo: ['gate-1', 'gate-2', 'gate-3', 'gate-4'], coords: { x: 300, y: 520 } },
    'parking-lot': { id: 'parking-lot', name: 'Parking Lots A–D', type: 'parking', capacity: 10000, connectedTo: ['gate-2', 'gate-3', 'gate-4'], coords: { x: 100, y: 520 } },
  }
};

// ─────────────────────────────────────────────────────────────
//  SIMULATION STATE
// ─────────────────────────────────────────────────────────────
let simulationState = {
  scenario: 'pre-match',
  tickCount: 0,
  zones: {},
  briefingHistory: [],
  activeNudges: [],
  nudgesAccepted: 0,
  totalFansNudged: 0,
};

// Initialize zone states
Object.keys(STADIUM_CONFIG.zones).forEach(id => {
  simulationState.zones[id] = {
    id,
    currentOccupancy: 0,
    predictedOccupancy: 0,
    scanRate: 0, // scans per second
    waitTime: 0,
    status: 'normal', // normal | busy | critical
  };
});

// ─────────────────────────────────────────────────────────────
//  SCENARIO DEFINITIONS (density % per zone)
// ─────────────────────────────────────────────────────────────
const SCENARIOS = {
  'pre-match': {
    label: 'Pre-Match (45 min before kickoff)',
    densities: {
      'gate-1': 0.45, 'gate-2': 0.50, 'gate-3': 0.40, 'gate-4': 0.60,
      'concourse-a': 0.35, 'concourse-b': 0.40, 'concourse-c': 0.30, 'concourse-d': 0.50,
      'transit-hub': 0.55, 'parking-lot': 0.65
    },
    scanRates: {
      'gate-1': 12, 'gate-2': 15, 'gate-3': 10, 'gate-4': 18,
      'concourse-a': 8, 'concourse-b': 10, 'concourse-c': 7, 'concourse-d': 12,
      'transit-hub': 20, 'parking-lot': 25
    }
  },
  'halftime-rush': {
    label: 'Halftime Rush (Gate 4 Bottleneck Scenario)',
    densities: {
      'gate-1': 0.55, 'gate-2': 0.45, 'gate-3': 0.50, 'gate-4': 0.91,
      'concourse-a': 0.75, 'concourse-b': 0.55, 'concourse-c': 0.60, 'concourse-d': 0.88,
      'transit-hub': 0.70, 'parking-lot': 0.45
    },
    scanRates: {
      'gate-1': 8, 'gate-2': 5, 'gate-3': 6, 'gate-4': 28,
      'concourse-a': 20, 'concourse-b': 10, 'concourse-c': 12, 'concourse-d': 25,
      'transit-hub': 30, 'parking-lot': 12
    }
  },
  'post-match': {
    label: 'Full-Time Surge (Mass Exit)',
    densities: {
      'gate-1': 0.82, 'gate-2': 0.78, 'gate-3': 0.85, 'gate-4': 0.95,
      'concourse-a': 0.90, 'concourse-b': 0.85, 'concourse-c': 0.88, 'concourse-d': 0.93,
      'transit-hub': 0.95, 'parking-lot': 0.88
    },
    scanRates: {
      'gate-1': 25, 'gate-2': 22, 'gate-3': 28, 'gate-4': 35,
      'concourse-a': 30, 'concourse-b': 28, 'concourse-c': 32, 'concourse-d': 38,
      'transit-hub': 45, 'parking-lot': 40
    }
  },
  'after-nudge': {
    label: 'After AI Rerouting (Flattened Curve)',
    densities: {
      'gate-1': 0.72, 'gate-2': 0.68, 'gate-3': 0.65, 'gate-4': 0.62,
      'concourse-a': 0.58, 'concourse-b': 0.60, 'concourse-c': 0.55, 'concourse-d': 0.60,
      'transit-hub': 0.70, 'parking-lot': 0.45
    },
    scanRates: {
      'gate-1': 18, 'gate-2': 16, 'gate-3': 15, 'gate-4': 16,
      'concourse-a': 15, 'concourse-b': 14, 'concourse-c': 12, 'concourse-d': 14,
      'transit-hub': 30, 'parking-lot': 12
    }
  },
  'normal': {
    label: 'Normal Operations',
    densities: {
      'gate-1': 0.30, 'gate-2': 0.25, 'gate-3': 0.20, 'gate-4': 0.35,
      'concourse-a': 0.25, 'concourse-b': 0.20, 'concourse-c': 0.18, 'concourse-d': 0.28,
      'transit-hub': 0.30, 'parking-lot': 0.40
    },
    scanRates: {
      'gate-1': 5, 'gate-2': 4, 'gate-3': 3, 'gate-4': 6,
      'concourse-a': 4, 'concourse-b': 3, 'concourse-c': 3, 'concourse-d': 5,
      'transit-hub': 8, 'parking-lot': 10
    }
  }
};

// ─────────────────────────────────────────────────────────────
//  CROWD PREDICTION ENGINE
// ─────────────────────────────────────────────────────────────
function predictDensity(zoneId, currentDensity, scanRate, scenario) {
  // Simple time-series projection: use scan-rate trend + scenario context
  const zone = STADIUM_CONFIG.zones[zoneId];
  const type = zone.type;

  // Base projection: linear extrapolation + type-based decay
  let growthFactor = 0;
  if (type === 'gate') {
    // Gates fill fast during rushes, then decay as flow moves inward
    growthFactor = scanRate > 20 ? 0.12 : scanRate > 10 ? 0.05 : -0.03;
  } else if (type === 'concourse') {
    // Concourses receive from gates with 5-min lag
    growthFactor = currentDensity > 0.7 ? 0.08 : currentDensity > 0.5 ? 0.03 : -0.01;
  } else if (type === 'transit') {
    growthFactor = scenario === 'post-match' ? 0.15 : 0.02;
  } else {
    growthFactor = -0.02;
  }

  // Noise for realism
  const noise = (Math.random() - 0.5) * 0.04;
  const predicted = Math.max(0, Math.min(1, currentDensity + growthFactor + noise));
  return parseFloat(predicted.toFixed(3));
}

// ─────────────────────────────────────────────────────────────
//  MOCK GenAI MODULE
//  (Generates rich, realistic LLM-style outputs from structured state)
// ─────────────────────────────────────────────────────────────

// Language translations for key phrases
const MULTILINGUAL = {
  nudge: {
    en: (zone, altGate, timeSaved) =>
      `⚠️ Heads up! ${zone} is getting crowded (${Math.round(simulationState.zones[zone]?.currentOccupancy * 100 || 0)}% full). Our AI recommends using ${altGate} instead — you'll save approximately ${timeSaved} minutes. Tap to update your route.`,
    es: (zone, altGate, timeSaved) =>
      `⚠️ ¡Atención! ${zone} está congestionada. Te recomendamos usar ${altGate} — ahorrarás aproximadamente ${timeSaved} minutos. Toca para actualizar tu ruta.`,
    pt: (zone, altGate, timeSaved) =>
      `⚠️ Atenção! ${zone} está ficando cheio. Recomendamos usar ${altGate} — você economizará cerca de ${timeSaved} minutos. Toque para atualizar sua rota.`,
    fr: (zone, altGate, timeSaved) =>
      `⚠️ Attention! ${zone} est très fréquenté. Nous recommandons d'utiliser ${altGate} — vous économiserez environ ${timeSaved} minutes. Appuyez pour mettre à jour votre itinéraire.`,
    ar: (zone, altGate, timeSaved) =>
      `⚠️ تحذير! ${zone} مزدحم. ننصح باستخدام ${altGate} — ستوفر حوالي ${timeSaved} دقيقة. اضغط لتحديث مسارك.`,
    zh: (zone, altGate, timeSaved) =>
      `⚠️ 注意！${zone} 正在变得拥挤。我们建议使用 ${altGate}，您将节省约 ${timeSaved} 分钟。点击更新路线。`,
  }
};

function generateOperatorBriefing(zones, scenario) {
  const criticalZones = Object.values(zones)
    .filter(z => z.currentOccupancy > 0.80)
    .sort((a, b) => b.predictedOccupancy - a.predictedOccupancy);

  const busyZones = Object.values(zones)
    .filter(z => z.currentOccupancy > 0.55 && z.currentOccupancy <= 0.80);

  const timestamp = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

  if (criticalZones.length === 0 && busyZones.length === 0) {
    return {
      severity: 'normal',
      title: '✅ All Clear — Normal Operations',
      summary: `[${timestamp}] Stadium operations running smoothly. All zones within comfortable capacity limits. No immediate interventions required. Continue standard volunteer rotations.`,
      actions: [
        'Maintain standard volunteer positions',
        'Monitor transit hub for any incoming surge',
        'Ensure concession restocking is on schedule'
      ],
      affectedZones: []
    };
  }

  const primary = criticalZones[0] || busyZones[0];
  const zoneName = STADIUM_CONFIG.zones[primary.id]?.name || primary.id;
  const pct = Math.round(primary.currentOccupancy * 100);
  const predPct = Math.round(primary.predictedOccupancy * 100);
  const timeToCapacity = predPct >= 90
    ? `~${Math.round((1 - primary.predictedOccupancy) * 8 + 3)} min`
    : 'within 20 min';

  const actions = [];
  if (primary.id.startsWith('gate')) {
    const gateNum = primary.id.split('-')[1];
    actions.push(
      `Open overflow queue lane B at ${zoneName}`,
      `Dispatch 2 additional volunteers to ${zoneName} for crowd control`,
      `Activate PA announcement: redirect fans to adjacent gates`,
      `Alert transit hub to hold next 2 departure buses for 5 min`
    );
  } else if (primary.id.startsWith('concourse')) {
    actions.push(
      `Deploy 3 volunteers to ${zoneName} for flow management`,
      `Open secondary concourse access points`,
      `Notify concession staff to accelerate service`,
      `Display digital signage directing fans to less busy concourses`
    );
  } else {
    actions.push(
      `Increase transit frequency`,
      `Coordinate with parking marshals for faster vehicle flow`,
      `Activate overflow holding area`
    );
  }

  const severity = pct >= 88 ? 'critical' : pct >= 65 ? 'warning' : 'moderate';
  const icon = severity === 'critical' ? '🔴' : severity === 'warning' ? '🟠' : '🟡';

  return {
    severity,
    title: `${icon} ${severity === 'critical' ? 'CRITICAL' : 'WARNING'}: ${zoneName} Approaching Capacity`,
    summary: `[${timestamp}] ${zoneName} is currently at ${pct}% capacity (${Math.round(primary.currentOccupancy * STADIUM_CONFIG.zones[primary.id]?.capacity || 0).toLocaleString()} / ${(STADIUM_CONFIG.zones[primary.id]?.capacity || 0).toLocaleString()} occupants). AI predicts this zone will reach ${predPct}% in the next 15-20 minutes based on current scan rates and ${scenario === 'halftime-rush' ? 'halftime concession patterns' : 'current flow trends'}. ${criticalZones.length > 1 ? `${criticalZones.length - 1} additional zones also flagged.` : ''} Immediate action recommended to prevent bottleneck formation.`,
    actions,
    affectedZones: [...criticalZones, ...busyZones].map(z => z.id)
  };
}

function generateFanNudge(criticalZoneId, language = 'en') {
  const zone = STADIUM_CONFIG.zones[criticalZoneId];
  if (!zone) return null;

  // Find alternative gate
  const alternativeGates = Object.values(STADIUM_CONFIG.zones)
    .filter(z => z.type === 'gate' && z.id !== criticalZoneId && simulationState.zones[z.id]?.currentOccupancy < 0.65)
    .sort((a, b) => (simulationState.zones[a.id]?.currentOccupancy || 0) - (simulationState.zones[b.id]?.currentOccupancy || 0));

  const altGate = alternativeGates[0];
  if (!altGate) return null;

  const timeSaved = Math.floor(Math.random() * 8 + 8); // 8-16 minutes
  const nudgeFn = MULTILINGUAL.nudge[language] || MULTILINGUAL.nudge.en;
  const altGateName = altGate.name.split('–')[0].trim();
  const zoneName = zone.name.split('–')[0].trim();

  return {
    id: `nudge-${Date.now()}`,
    timestamp: new Date().toISOString(),
    fromZone: criticalZoneId,
    toZone: altGate.id,
    message: nudgeFn(zoneName, altGateName, timeSaved),
    altGateName,
    timeSaved,
    language
  };
}

function classifyIncident(text) {
  const lowerText = text.toLowerCase();

  let severity = 'low';
  let type = 'general';
  let resources = [];
  let responseTime = '10-15 min';

  if (/medical|injury|hurt|fall|chest|breath|collapse|blood|unconscious|pain|ambulance|faint|diz/i.test(lowerText)) {
    severity = 'high';
    type = 'medical';
    resources = ['Medical Team – Section 4', 'Nearest AED (Gate 2 Corridor)', 'Security backup'];
    responseTime = '2-4 min';
  } else if (/fight|assault|weapon|threat|aggress|security|violence|drunk|hostile/i.test(lowerText)) {
    severity = 'high';
    type = 'security';
    resources = ['Security Unit Alpha', 'Police Liaison Officer', 'Medical standby'];
    responseTime = '3-5 min';
  } else if (/fire|smoke|evacuate|explosion|bomb|gas|alarm/i.test(lowerText)) {
    severity = 'critical';
    type = 'evacuation';
    resources = ['Fire Safety Team', 'All Security Units', 'Medical Teams', 'PA System Override'];
    responseTime = 'IMMEDIATE';
  } else if (/miss|lost|child|kid|wheelchair|access|stuck|elevator|disabled/i.test(lowerText)) {
    severity = 'medium';
    type = 'accessibility';
    resources = ['Accessibility Support Volunteer', 'Nearest Information Desk'];
    responseTime = '5-8 min';
  } else if (/crowd|congestion|overflow|block|queue|wait|slow|jam/i.test(lowerText)) {
    severity = 'medium';
    type = 'crowd-control';
    resources = ['Crowd Management Volunteer Team', 'Digital Signage Control'];
    responseTime = '5-10 min';
  } else {
    severity = 'low';
    type = 'general';
    resources = ['Nearest Volunteer', 'Information Desk'];
    responseTime = '10-15 min';
  }

  const severityEmoji = { critical: '🚨', high: '🔴', medium: '🟠', low: '🟡' }[severity];
  const typeLabel = { medical: 'Medical Emergency', security: 'Security Incident', evacuation: 'Emergency Evacuation', 'crowd-control': 'Crowd Management', accessibility: 'Accessibility Assistance', general: 'General Inquiry' }[type];

  const dispatchMsg = `DISPATCH — ${typeLabel.toUpperCase()} | Severity: ${severity.toUpperCase()} | ${new Date().toLocaleTimeString()} | ${resources[0]} to respond. Estimated response: ${responseTime}. Incident details: "${text.slice(0, 100)}"`;

  return {
    severity,
    severityEmoji,
    type,
    typeLabel,
    resources,
    responseTime,
    dispatchMessage: dispatchMsg,
    summary: `${severityEmoji} **${typeLabel}** classified as ${severity.toUpperCase()} severity. Nearest available resources: ${resources.join(', ')}. Estimated response time: ${responseTime}.`,
    aiAnalysis: `Based on incident description, this appears to be a ${typeLabel.toLowerCase()} requiring ${severity} priority response. ${severity === 'high' || severity === 'critical' ? 'All adjacent staff should be alerted immediately.' : 'Standard protocol applies.'} ${resources.length > 1 ? `Primary: ${resources[0]}. Secondary: ${resources[1]}.` : ''}`
  };
}

function generateMultilingualAnnouncement(topic, language = 'en') {
  const announcements = {
    crowd: {
      en: '📢 Attention all guests: Gate 4 is currently experiencing high volume. Please proceed to Gates 1 or 2 for faster entry. Thank you for your patience.',
      es: '📢 Atención todos los visitantes: La Puerta 4 está experimentando alto volumen. Por favor diríganse a las Puertas 1 o 2 para una entrada más rápida. Gracias por su paciencia.',
      pt: '📢 Atenção a todos os visitantes: O Portão 4 está com alto volume. Por favor, dirija-se aos Portões 1 ou 2 para entrada mais rápida. Obrigado pela compreensão.',
      fr: '📢 Attention à tous nos invités: La Porte 4 est actuellement très fréquentée. Veuillez vous diriger vers les Portes 1 ou 2 pour une entrée plus rapide. Merci de votre patience.',
      ar: '📢 انتباه جميع الضيوف: البوابة 4 تشهد حركة مرور عالية حالياً. يرجى التوجه إلى البوابتين 1 أو 2 للدخول بشكل أسرع. شكراً لتفهمكم.',
      zh: '📢 各位来宾请注意：4号门目前人流量较大。请前往1号或2号门快速入场。感谢您的配合。',
    },
    weather: {
      en: '🌧️ Weather alert: Light rain expected in the next 30 minutes. Rain ponchos are available at all concession stands. Covered waiting areas are located near Gates 1 and 3.',
      es: '🌧️ Alerta meteorológica: Se espera lluvia ligera en los próximos 30 minutos. Impermeables disponibles en todos los puestos de comida. Áreas cubiertas cerca de las Puertas 1 y 3.',
      pt: '🌧️ Alerta de clima: Chuva leve esperada nos próximos 30 minutos. Capas de chuva disponíveis em todas as bancas. Áreas cobertas perto dos Portões 1 e 3.',
      fr: '🌧️ Alerte météo: Pluie légère attendue dans 30 minutes. Des ponchos disponibles à tous les stands. Zones couvertes près des Portes 1 et 3.',
      ar: '🌧️ تحذير جوي: من المتوقع سقوط أمطار خفيفة خلال 30 دقيقة. معاطف المطر متاحة في جميع أكشاك الطعام. مناطق مغطاة بالقرب من البوابتين 1 و3.',
      zh: '🌧️ 天气预警：未来30分钟内预计有小雨。雨衣在所有小卖部有售。1号和3号门附近设有遮雨区域。',
    },
    transit: {
      en: '🚌 Transit update: Next shuttle buses depart in 8 minutes from Transit Hub South. Train service to Manhattan resumes in 12 minutes at Track 3. Plan your departure early.',
      es: '🚌 Actualización de transporte: Los próximos autobuses salen en 8 minutos del Hub de Tránsito Sur. El servicio de tren a Manhattan reanuda en 12 minutos en la Vía 3.',
      pt: '🚌 Atualização de transporte: Próximos ônibus partem em 8 minutos do Hub de Trânsito Sul. Serviço de trem para Manhattan retoma em 12 minutos na Plataforma 3.',
      fr: '🚌 Info transport: Prochains bus navettes dans 8 min depuis le Hub Transit Sud. Train vers Manhattan reprend dans 12 min Voie 3.',
      ar: '🚌 تحديث المواصلات: تغادر الحافلات المكوكية التالية خلال 8 دقائق من محور العبور الجنوبي. تستأنف خدمة القطار إلى مانهاتن خلال 12 دقيقة على المسار 3.',
      zh: '🚌 交通更新：下一班穿梭巴士将在8分钟后从南部交通枢纽出发。前往曼哈顿的火车将在12分钟后在3号站台恢复服务。',
    },
    accessibility: {
      en: '♿ Accessibility notice: Dedicated wheelchair lanes are now open at Gates 1 and 3. Mobility assistance carts operate every 10 minutes from the Transit Hub. Please approach any staff member wearing an orange vest for immediate assistance.',
      es: '♿ Aviso de accesibilidad: Carriles para sillas de ruedas abiertos en las Puertas 1 y 3. Asistencia de movilidad cada 10 minutos desde el Hub de Tránsito. Acérquese a cualquier personal con chaleco naranja.',
      pt: '♿ Aviso de acessibilidade: Faixas para cadeiras de rodas abertas nos Portões 1 e 3. Assistência de mobilidade a cada 10 minutos do Hub de Trânsito. Aproxime-se de qualquer funcionário com colete laranja.',
      fr: '♿ Avis accessibilité: Voies réservées fauteuils roulants ouvertes Portes 1 et 3. Chariots d\'assistance toutes les 10 min depuis le Hub Transit.',
      ar: '♿ إشعار إمكانية الوصول: مسارات الكراسي المتحركة مفتوحة الآن عند البوابتين 1 و3. خدمة مساعدة التنقل كل 10 دقائق من محور العبور.',
      zh: '♿ 无障碍公告：1号和3号门的轮椅专用通道现已开放。交通枢纽每10分钟提供一次行动辅助服务。',
    }
  };

  const ann = announcements[topic] || announcements.crowd;
  return ann[language] || ann.en;
}

const FAN_AI_RESPONSES = {
  en: {
    navigation: [
      'To reach your seat in Section 314, head through Gate 2 (NE Entry), take the escalator to Level 3, then follow the blue signage eastbound. Estimated walk time: 6 minutes.',
      'The nearest restrooms are located at Gate 1 Corridor, Level 2 — approximately 90 meters from your current position. There\'s also a family-friendly restroom at Concourse A.',
      'Gate 4 is currently at 91% capacity. I recommend entering through Gate 2 instead — it\'s operating at 45% capacity right now and will save you 14 minutes.',
    ],
    food: [
      'Halal-certified food options are available at Stands 7, 12, and 19 on Concourse B and D. Look for the green "H" certification sticker. Stand 12 also offers vegetarian options.',
      'Current wait times: Concourse B food stalls — 8 min, Concourse A — 4 min, Concourse C — 12 min. I\'d recommend heading to Concourse A for the shortest wait right now.',
      'Gluten-free options are available at all premium concession stands on Levels 2 and 3. Just let staff know your dietary need and they\'ll guide you to safe options.',
    ],
    transit: [
      'The next NJ Transit train to Penn Station departs in 11 minutes from Track 4 at Meadowlands Station. After the match, trains run every 15 minutes. I recommend departing 10 minutes before full-time to avoid the surge.',
      'Shuttle bus Route 2 (direct to Newark Airport) departs from the South Transit Hub every 20 minutes. Next departure: 18 minutes. Estimated travel time: 35 minutes.',
      'Uber/Lyft pickup zones are marked in blue at Lots C and D, approximately 500m east of Gate 3. Expected wait time is currently 12-18 minutes.',
    ],
    accessibility: [
      'Wheelchair accessible seating in your section (Section 314) is available in rows 1-4 with companion seating. Accessible restrooms are at Levels 1 and 3. A mobility cart can take you directly to your seats — speak to any staff in an orange vest.',
      'All four gates have dedicated accessible entry lanes with no steps. Gate 1 has the widest corridors. Elevators are located in all four corner concourses. Accessible parking is in Lot A, spaces 1-200.',
      'If you need hearing assistance, sound loops are installed in the premium seating areas (Level 3, rows 1-20). Tactile path markers guide from all gate entrances. ASL interpreters are stationed at the main information booth near Gate 2.',
    ],
    general: [
      'I\'m PulseGuide — your AI stadium assistant for FIFA World Cup 2026 at MetLife Stadium! I can help with navigation, food & drinks, transit, accessibility, real-time gate wait times, and more. What would you like to know?',
      'MetLife Stadium has a capacity of 80,000 for this World Cup match. Kickoff is at 20:00 local time. Gates open 3 hours before kickoff. Live score and stats are on the big screens and the FIFA+ app.',
      'Lost & Found is located at the main information booth near Gate 2, Level 1. Stadium medical stations are at all four gate areas. For any emergency, approach the nearest staff member (orange vest) or dial the stadium hotline.',
    ]
  },
  es: {
    navigation: [
      'Para llegar a su asiento en la Sección 314, pase por la Puerta 2 (Entrada NE), tome la escalera mecánica al Nivel 3, luego siga la señalización azul hacia el este. Tiempo estimado: 6 minutos.',
      'Los baños más cercanos están en el Corredor de la Puerta 1, Nivel 2 — aproximadamente 90 metros de su posición actual.',
      'La Puerta 4 está al 91% de capacidad. Le recomiendo entrar por la Puerta 2 — está al 45% de capacidad y le ahorrará 14 minutos.',
    ],
    food: [
      'Las opciones de comida halal están disponibles en los Puestos 7, 12 y 19 en los Concursos B y D.',
      'Tiempos de espera actuales: Concurso B — 8 min, Concurso A — 4 min, Concurso C — 12 min.',
      'Las opciones sin gluten están disponibles en todos los puestos de concesión premium en los Niveles 2 y 3.',
    ],
    transit: [
      'El próximo tren de NJ Transit a Penn Station sale en 11 minutos del Andén 4 en la Estación Meadowlands.',
      'El autobús lanzadera Ruta 2 (directo al Aeropuerto Newark) sale del Hub de Tránsito Sur cada 20 minutos.',
      'Las zonas de recogida de Uber/Lyft están marcadas en azul en los Lotes C y D, aproximadamente 500m al este de la Puerta 3.',
    ],
    food: [
      'Opciones de comida halal en los Puestos 7, 12 y 19 en Concurso B y D. Busca el sticker verde "H".',
      'Tiempos actuales de espera: Concurso B — 8 min, Concurso A — 4 min, Concurso C — 12 min. Recomiendo Concurso A.',
      'Opciones sin gluten disponibles en todos los puestos premium de los Niveles 2 y 3.',
    ],
    accessibility: [
      'Los asientos accesibles para sillas de ruedas en su sección están en las filas 1-4. Los baños accesibles están en los Niveles 1 y 3. Un carrito de movilidad puede llevarle directamente a sus asientos.',
      'Las cuatro puertas tienen carriles de entrada accesibles sin escalones. La Puerta 1 tiene los pasillos más anchos. Los ascensores están en los cuatro concursos de esquina.',
      'Si necesita asistencia auditiva, hay bucles de sonido instalados en las áreas de asientos premium (Nivel 3, filas 1-20).',
    ],
    general: [
      '¡Soy PulseGuide — su asistente de estadio de IA para la Copa Mundial FIFA 2026 en el MetLife Stadium! ¿En qué puedo ayudarle?',
      'El MetLife Stadium tiene una capacidad de 80,000 personas para este partido. El comienzo es a las 20:00 hora local.',
      'El departamento de Objetos Perdidos está en el stand de información principal cerca de la Puerta 2, Nivel 1.',
    ]
  }
};

function getFanAIResponse(message, language = 'en') {
  const lowerMsg = message.toLowerCase();
  const lang = language === 'es' ? 'es' : 'en';
  const responses = FAN_AI_RESPONSES[lang] || FAN_AI_RESPONSES.en;

  let category = 'general';
  if (/gate|door|entry|exit|seat|section|row|level|floor|escalator|elevator|restroom|bathroom|toilet|where|how to get|wayfind|navigate|direction/i.test(lowerMsg)) category = 'navigation';
  else if (/food|drink|eat|halal|vegetarian|vegan|gluten|kosher|concession|stand|menu|beer|water|snack|meal/i.test(lowerMsg)) category = 'food';
  else if (/bus|train|shuttle|uber|lyft|taxi|transport|parking|car|subway|rail|transit|depart|arrive/i.test(lowerMsg)) category = 'transit';
  else if (/wheelchair|accessible|disability|mobility|stroller|elderly|hearing|visual|blind|deaf|assist/i.test(lowerMsg)) category = 'accessibility';

  const categoryResponses = responses[category] || responses.general;
  return categoryResponses[Math.floor(Math.random() * categoryResponses.length)];
}

// Smart Journey Planner
function generateJourneyPlan(startPoint, seatSection, mobilityProfile, language = 'en') {
  const profiles = {
    standard: { speed: 'normal', notes: '' },
    wheelchair: { speed: 'slow', notes: 'All routes via elevator and ramped access. No steps.' },
    elderly: { speed: 'slow', notes: 'Rest areas highlighted. Handrail-equipped routes prioritized.' },
    stroller: { speed: 'medium', notes: 'Wide-corridor routes selected. Stroller parking available near section.' },
  };

  const profile = profiles[mobilityProfile] || profiles.standard;
  const isAccessible = mobilityProfile === 'wheelchair' || mobilityProfile === 'elderly';
  const currentGateDensity = simulationState.zones['gate-4']?.currentOccupancy || 0.4;
  const recommendedGate = currentGateDensity > 0.7 ? 'Gate 2 (NE Entry)' : 'Gate 4 (W Entry)';

  const steps = [
    {
      step: 1,
      icon: '🚌',
      location: startPoint || 'Transit Hub / Parking',
      description: isAccessible
        ? 'Take the accessible transit shuttle (wheelchair lift equipped) from Transit Hub South. Accessible drop-off is at Gate 1.'
        : `Board NJ Transit at Meadowlands Station → disembark at stadium. OR take shuttle from Transit Hub South.`,
      time: '8-12 min',
      distance: '0.8 km',
    },
    {
      step: 2,
      icon: isAccessible ? '♿' : '🚶',
      location: `${recommendedGate}`,
      description: isAccessible
        ? `Enter via the dedicated accessible lane at ${recommendedGate}. Lanes are step-free with tactile path indicators. Current wait: ~3 min.`
        : `Enter through ${recommendedGate} — currently at ${Math.round(currentGateDensity < 0.7 ? 45 : 35)}% capacity. Estimated wait: ${currentGateDensity > 0.7 ? '4' : '2'} min.`,
      time: '3-5 min',
      distance: '200 m',
      tip: currentGateDensity > 0.7 ? '⚠️ Gate 4 is busy — Gate 2 recommended' : '✅ Gate is clear',
    },
    {
      step: 3,
      icon: isAccessible ? '🛗' : '🏃',
      location: isAccessible ? 'Elevator – Corner B' : 'Escalator – Section B',
      description: isAccessible
        ? 'Take the elevator at Corner B to your level. Elevators are at all four concourse corners. Level access confirmed.'
        : `Take the escalator or stairs to Level ${Math.floor(parseInt(seatSection) / 100) || 3}. Follow the color-coded wayfinding signage.`,
      time: '2-4 min',
      distance: '150 m',
    },
    {
      step: 4,
      icon: '🍟',
      location: `Concourse ${['A', 'B', 'C', 'D'][Math.floor(Math.random() * 4)]}`,
      description: 'Optional: grab food and drinks here. Current wait time: ~6 min. Halal, gluten-free, and vegetarian options available.',
      time: '5-15 min (optional)',
      distance: '50 m',
      tip: '🟢 Concourse A has shortest queues now',
    },
    {
      step: 5,
      icon: '🏟️',
      location: `Section ${seatSection || '314'}`,
      description: `Your seat is in Section ${seatSection || '314'}. Follow the numbered aisle markers. ${isAccessible ? 'Companion seating available in rows 1-4.' : 'Enjoy the match!'}`,
      time: '2 min',
      distance: '80 m',
    }
  ];

  return {
    totalTime: isAccessible ? '20-36 min' : '15-30 min',
    recommendedGate,
    mobilityProfile,
    accessibilityNotes: profile.notes,
    steps,
    carbonScore: startPoint?.toLowerCase().includes('transit') ? 2.1 : 8.4,
    greenTip: 'Taking public transit today saves ~6.3 kg CO₂ vs driving alone. 🌱'
  };
}

// ─────────────────────────────────────────────────────────────
//  SIMULATION TICK — updates state every 3 seconds
// ─────────────────────────────────────────────────────────────
function simulationTick() {
  const scenario = simulationState.scenario;
  const scenarioData = SCENARIOS[scenario] || SCENARIOS['normal'];

  simulationState.tickCount++;

  // Update zone occupancies with realistic drift
  Object.keys(STADIUM_CONFIG.zones).forEach(id => {
    const target = scenarioData.densities[id] || 0.3;
    const current = simulationState.zones[id].currentOccupancy;
    // Smooth drift toward scenario target (simulates real flow)
    const noise = (Math.random() - 0.5) * 0.03;
    const drift = (target - current) * 0.08;
    const newOccupancy = Math.max(0, Math.min(1, current + drift + noise));
    const scanRate = (scenarioData.scanRates[id] || 5) + (Math.random() - 0.5) * 4;

    simulationState.zones[id].currentOccupancy = parseFloat(newOccupancy.toFixed(3));
    simulationState.zones[id].scanRate = Math.max(0, Math.round(scanRate));
    simulationState.zones[id].predictedOccupancy = predictDensity(id, newOccupancy, scanRate, scenario);
    simulationState.zones[id].waitTime = Math.round(scanRate * 1.2);
    simulationState.zones[id].status =
      newOccupancy >= 0.85 ? 'critical' :
      newOccupancy >= 0.65 ? 'busy' : 'normal';
  });

  // Generate briefing every 5 ticks
  if (simulationState.tickCount % 5 === 0) {
    const briefing = generateOperatorBriefing(simulationState.zones, scenario);
    simulationState.briefingHistory.unshift({
      ...briefing,
      timestamp: new Date().toISOString(),
      id: `briefing-${Date.now()}`
    });
    if (simulationState.briefingHistory.length > 10) {
      simulationState.briefingHistory.pop();
    }
  }

  // Generate nudges for critical zones every 8 ticks
  if (simulationState.tickCount % 8 === 0) {
    const criticalZones = Object.values(simulationState.zones)
      .filter(z => STADIUM_CONFIG.zones[z.id]?.type === 'gate' && z.predictedOccupancy > 0.78);

    criticalZones.forEach(zone => {
      const langs = ['en', 'es', 'pt', 'fr'];
      langs.forEach(lang => {
        const nudge = generateFanNudge(zone.id, lang);
        if (nudge) {
          simulationState.activeNudges.unshift(nudge);
          simulationState.totalFansNudged++;
        }
      });
    });

    if (simulationState.activeNudges.length > 20) {
      simulationState.activeNudges = simulationState.activeNudges.slice(0, 20);
    }
  }
}

// Start simulation loop (every 3 seconds)
setInterval(simulationTick, 3000);

// ─────────────────────────────────────────────────────────────
//  API ROUTES
// ─────────────────────────────────────────────────────────────

// GET: Full simulation state
app.get('/api/state', (req, res) => {
  res.json({
    ...simulationState,
    stadiumConfig: STADIUM_CONFIG,
    scenarioLabel: SCENARIOS[simulationState.scenario]?.label || 'Normal',
    availableScenarios: Object.keys(SCENARIOS).map(k => ({ id: k, label: SCENARIOS[k].label })),
    timestamp: new Date().toISOString()
  });
});

// POST: Change scenario
app.post('/api/scenario', (req, res) => {
  const { scenario } = req.body;
  if (SCENARIOS[scenario]) {
    simulationState.scenario = scenario;
    simulationState.nudgesAccepted = 0;
    simulationState.totalFansNudged = 0;
    simulationState.activeNudges = [];
    // Force a tick immediately
    simulationTick();
    res.json({ success: true, scenario, label: SCENARIOS[scenario].label });
  } else {
    res.status(400).json({ error: 'Unknown scenario' });
  }
});

// POST: Accept nudge (simulate fan accepting reroute)
app.post('/api/nudge/accept', (req, res) => {
  simulationState.nudgesAccepted++;
  // Simulate crowd reduction effect on the critical zone
  const critZone = Object.values(simulationState.zones).find(z =>
    STADIUM_CONFIG.zones[z.id]?.type === 'gate' && z.currentOccupancy > 0.80
  );
  if (critZone) {
    simulationState.zones[critZone.id].currentOccupancy = Math.max(0,
      simulationState.zones[critZone.id].currentOccupancy - 0.04
    );
    simulationState.zones[critZone.id].predictedOccupancy = Math.max(0,
      simulationState.zones[critZone.id].predictedOccupancy - 0.06
    );
  }
  res.json({ success: true, accepted: simulationState.nudgesAccepted });
});

// POST: Fan chatbot
app.post('/api/chat', (req, res) => {
  const { message, language = 'en' } = req.body;
  if (!message) return res.status(400).json({ error: 'Message required' });
  const response = getFanAIResponse(message, language);
  res.json({ response, language, timestamp: new Date().toISOString() });
});

// POST: Journey planner
app.post('/api/journey', (req, res) => {
  const { startPoint, seatSection, mobilityProfile, language = 'en' } = req.body;
  const plan = generateJourneyPlan(startPoint, seatSection, mobilityProfile, language);
  res.json({ plan, timestamp: new Date().toISOString() });
});

// POST: Incident triage
app.post('/api/incident', (req, res) => {
  const { description } = req.body;
  if (!description) return res.status(400).json({ error: 'Description required' });
  const result = classifyIncident(description);
  res.json({ result, timestamp: new Date().toISOString() });
});

// POST: Generate PA announcement
app.post('/api/announcement', (req, res) => {
  const { topic = 'crowd', language = 'en' } = req.body;
  const announcement = generateMultilingualAnnouncement(topic, language);
  res.json({ announcement, topic, language, timestamp: new Date().toISOString() });
});

// GET: Stadium config
app.get('/api/stadium', (req, res) => {
  res.json(STADIUM_CONFIG);
});

// Start server
const PORT = 3001;
app.listen(PORT, () => {
  console.log(`\n🏟️  PulseGuide Backend running at http://localhost:${PORT}`);
  console.log(`📡  Simulation engine active — updating every 3 seconds`);
  console.log(`🤖  GenAI services ready (Mock LLM module active)\n`);
  // Initial tick
  simulationTick();
});
