// World geometry, physics constants, 8 original clubs (7v7 = 56 named athletes), 4 formations & 3 stadium atmospheres.

export const WORLD = {
  width: 1280,
  height: 800,
  pitchLeft: 132,
  pitchRight: 1148,
  pitchTop: 118,
  pitchBottom: 682,
  pitchWidth: 1016,
  pitchHeight: 564,
  centerX: 640,
  centerY: 400,
  centerCircleR: 80,
  penaltyDepth: 158,
  penaltyHalfH: 158,
  goalAreaDepth: 56,
  goalAreaHalfH: 90,
  penaltySpotDist: 112,
  penaltyArcR: 74,
  cornerArcR: 20,
  goalHalfH: 66,
  goalDepth: 52,
  goalCrossbarZ: 52,
  postRadius: 4.5,
  stripes: 12,
};

export const PHYSICS = {
  fixedDt: 1 / 60,
  ballRadius: 9.2,
  ballGravity: 475,
  ballGroundDrag: 0.985,
  ballAirDrag: 0.996,
  ballBounce: 0.62,
  ballSpinDecay: 0.987,
  magnusStrength: 0.0032,
  playerRadius: 16.5,
  keeperRadius: 18.0,
  baseSpeed: 196,
  sprintMult: 1.44,
  dribbleSpeedMult: 0.87,
  playerAccel: 14.5,
  playerFriction: 9.2,
  staminaDrainSprint: 28,
  staminaDrainPress: 15,
  staminaDrainTackle: 16,
  staminaRegenWalk: 12,
  staminaRegenIdle: 21,
  passSpeedMin: 395,
  passSpeedMax: 620,
  lobSpeed: 495,
  lobLiftZ: 225,
  shotSpeedMin: 470,
  shotSpeedMax: 845,
  shotLiftMin: 62,
  shotLiftMax: 252,
  shotChargeSec: 0.9,
  tackleDuration: 0.34,
  tackleCooldown: 0.86,
  tackleSpeed: 380,
  controlDist: 25,
  controlMaxZ: 24,
};

export const MATCH_MODES = {
  arcade: { id: 'arcade', label: '90s Arcade', halfDuration: 45, cupRounds: 1 },
  pro: { id: 'pro', label: '3:00 Pro', halfDuration: 90, cupRounds: 1 },
  cup: { id: 'cup', label: 'Apex Cup', halfDuration: 45, cupRounds: 3 },
  penalties: { id: 'penalties', label: 'Penalties', halfDuration: 0, cupRounds: 1 },
};

export const CUP_STAGE_NAMES = ['QUARTER-FINAL', 'SEMI-FINAL', 'APEX CUP FINAL'];

export const ATMOSPHERES = {
  night: {
    id: 'night',
    label: 'Night Lights',
    skyTop: '#040914',
    skyMid: '#0b1a36',
    skyHor: '#192f54',
    haze: 'rgba(255, 224, 150, 0.14)',
    turfA: '#1d7a38',
    turfB: '#2ea04e',
    apronA: '#17542b',
    apronB: '#0c2c18',
    beamColor: '255, 246, 206',
    beamAlpha: 0.34,
    rain: false,
  },
  sunset: {
    id: 'sunset',
    label: 'Golden Dusk',
    skyTop: '#16112b',
    skyMid: '#4c2648',
    skyHor: '#c96b3b',
    haze: 'rgba(255, 186, 102, 0.24)',
    turfA: '#237b36',
    turfB: '#359d4a',
    apronA: '#1d5428',
    apronB: '#122e19',
    beamColor: '255, 222, 168',
    beamAlpha: 0.28,
    rain: false,
  },
  rain: {
    id: 'rain',
    label: 'Storm Night',
    skyTop: '#030811',
    skyMid: '#0b1c2c',
    skyHor: '#1a364c',
    haze: 'rgba(186, 230, 253, 0.14)',
    turfA: '#176632',
    turfB: '#238644',
    apronA: '#124224',
    apronB: '#081f12',
    beamColor: '219, 242, 255',
    beamAlpha: 0.32,
    rain: true,
  },
};

export const DIFFICULTIES = {
  club: { id: 'club', label: 'Club', aiReaction: 0.44, aiSpeedMult: 0.78, aiPassAcc: 0.72, aiShotPower: 0.74, keeperReact: 0.62, keeperSpeed: 0.78, pressFreq: 0.34 },
  pro: { id: 'pro', label: 'Pro', aiReaction: 0.66, aiSpeedMult: 0.89, aiPassAcc: 0.85, aiShotPower: 0.86, keeperReact: 0.82, keeperSpeed: 0.94, pressFreq: 0.56 },
  elite: { id: 'elite', label: 'Elite', aiReaction: 0.88, aiSpeedMult: 0.99, aiPassAcc: 0.94, aiShotPower: 0.97, keeperReact: 0.94, keeperSpeed: 1.04, pressFreq: 0.8 },
};

export const MENTALITIES = {
  defensive: { id: 'defensive', code: 'DEF', label: 'Defensive', pushShift: -0.09, pressRange: 135, staminaSave: 0.78 },
  balanced: { id: 'balanced', code: 'BAL', label: 'Balanced', pushShift: 0.0, pressRange: 185, staminaSave: 1.0 },
  press: { id: 'press', code: 'PRS', label: 'High Press', pushShift: 0.11, pressRange: 255, staminaSave: 1.24 },
};

// Authentic 7v7 tactical formations (1 GK + 6 outfield attacking LEFT -> RIGHT)
export const FORMATIONS = {
  control: {
    id: 'control',
    name: '2-3-1 Control',
    roles: ['GK', 'LB', 'RB', 'LM', 'CM', 'RM', 'ST'],
    anchors: [
      { x: 0.042, y: 0.50 },
      { x: 0.22, y: 0.27 },
      { x: 0.22, y: 0.73 },
      { x: 0.43, y: 0.19 },
      { x: 0.39, y: 0.50 },
      { x: 0.43, y: 0.81 },
      { x: 0.63, y: 0.50 },
    ],
  },
  diamond: {
    id: 'diamond',
    name: '3-1-2 Diamond',
    roles: ['GK', 'LB', 'CB', 'RB', 'CM', 'LS', 'RS'],
    anchors: [
      { x: 0.042, y: 0.50 },
      { x: 0.23, y: 0.20 },
      { x: 0.19, y: 0.50 },
      { x: 0.23, y: 0.80 },
      { x: 0.42, y: 0.50 },
      { x: 0.61, y: 0.33 },
      { x: 0.61, y: 0.67 },
    ],
  },
  blitz: {
    id: 'blitz',
    name: '2-2-2 Blitz',
    roles: ['GK', 'LB', 'RB', 'LM', 'RM', 'LS', 'RS'],
    anchors: [
      { x: 0.042, y: 0.50 },
      { x: 0.22, y: 0.30 },
      { x: 0.22, y: 0.70 },
      { x: 0.42, y: 0.26 },
      { x: 0.42, y: 0.74 },
      { x: 0.62, y: 0.34 },
      { x: 0.62, y: 0.66 },
    ],
  },
  counter: {
    id: 'counter',
    name: '3-2-1 Counter',
    roles: ['GK', 'LB', 'CB', 'RB', 'LM', 'RM', 'ST'],
    anchors: [
      { x: 0.042, y: 0.50 },
      { x: 0.24, y: 0.21 },
      { x: 0.18, y: 0.50 },
      { x: 0.24, y: 0.79 },
      { x: 0.44, y: 0.32 },
      { x: 0.44, y: 0.68 },
      { x: 0.65, y: 0.50 },
    ],
  },
};

function makeRoster(entries) {
  return entries.map(([num, name, skin, hair, style = 'short']) => ({ num, name, skin, hair, style }));
}

export const CLUBS = [
  {
    id: 'solaris', name: 'SOLARIS FC', code: 'SOL', style: 'Possession & flair', ovr: 89,
    primary: '#dc2626', secondary: '#fbbf24', shorts: '#ffffff', socks: '#dc2626', pattern: 'band',
    keeper: '#06b6d4', keeperTrim: '#cffafe', pace: 1.02, shot: 1.04, stamina: 1.0,
    roster: makeRoster([
      [1, 'L. NAVARRO', '#e8be9e', '#261a14', 'short'],
      [3, 'T. CORTEZ', '#c98e6b', '#181414', 'fade'],
      [4, 'D. MENDEZ', '#f1ccb0', '#473022', 'swept'],
      [6, 'A. IBARRA', '#d7a17d', '#1c1512', 'short'],
      [8, 'R. SOLER', '#dfb190', '#211815', 'headband'],
      [11, 'K. DUARTE', '#8c563c', '#121010', 'afro'],
      [9, 'M. VELA', '#e4b795', '#1d1613', 'swept'],
    ]),
  },
  {
    id: 'fjord', name: 'FJORD UNITED', code: 'FJD', style: 'Compact counter-press', ovr: 87,
    primary: '#1d4ed8', secondary: '#f8fafc', shorts: '#0f172a', socks: '#1d4ed8', pattern: 'sash',
    keeper: '#f97316', keeperTrim: '#ffedd5', pace: 1.0, shot: 1.01, stamina: 1.04,
    roster: makeRoster([
      [1, 'E. LIND', '#f5d5be', '#b89457', 'swept'],
      [2, 'O. HALVORS', '#f1ceb6', '#5a432d', 'short'],
      [5, 'S. BERGEN', '#eac2a5', '#2f241c', 'fade'],
      [4, 'J. HOLM', '#f3d2bb', '#9c7842', 'short'],
      [6, 'M. DAHL', '#f4d3bc', '#8d6e43', 'swept'],
      [7, 'N. KROG', '#d8a482', '#1c1816', 'headband'],
      [10, 'H. SOLBERG', '#f3d0b8', '#c5a15e', 'swept'],
    ]),
  },
  {
    id: 'verdant', name: 'VERDANT ATH', code: 'VRD', style: 'High-tempo wing play', ovr: 86,
    primary: '#f8fafc', secondary: '#059669', shorts: '#064e3b', socks: '#059669', pattern: 'stripes',
    keeper: '#eab308', keeperTrim: '#fef9c3', pace: 1.04, shot: 0.99, stamina: 1.05,
    roster: makeRoster([
      [1, 'C. BRADY', '#f0cbb0', '#683b27', 'short'],
      [3, 'A. KEANE', '#e6bc9e', '#2a201b', 'fade'],
      [5, 'I. MENSAH', '#74452e', '#111010', 'afro'],
      [6, 'L. BYRNE', '#f2cfb7', '#4e3524', 'short'],
      [8, 'J. REID', '#d59d7a', '#1b1614', 'swept'],
      [14, 'P. VALE', '#f2ceb5', '#4a3525', 'short'],
      [9, 'F. DOYLE', '#ecc3a4', '#7c4728', 'headband'],
    ]),
  },
  {
    id: 'obsidian', name: 'OBSIDIAN CITY', code: 'OBS', style: 'Explosive direct shot', ovr: 88,
    primary: '#1e293b', secondary: '#fb923c', shorts: '#0f172a', socks: '#fb923c', pattern: 'chevron',
    keeper: '#10b981', keeperTrim: '#d1fae5', pace: 1.02, shot: 1.05, stamina: 0.98,
    roster: makeRoster([
      [1, 'V. KOVAC', '#e8c1a4', '#241e1a', 'short'],
      [3, 'B. DIALLO', '#6b3e28', '#100f0f', 'afro'],
      [4, 'M. PETROV', '#f0cbb2', '#332920', 'fade'],
      [6, 'A. NOVAK', '#f1ceb6', '#3d3126', 'short'],
      [10, 'Y. SATO', '#edd0b4', '#151416', 'swept'],
      [17, 'G. COSTA', '#c88c66', '#1a1412', 'headband'],
      [9, 'Z. DRAGOV', '#e9c0a0', '#2a211b', 'fade'],
    ]),
  },
  {
    id: 'aurelia', name: 'AURELIA SC', code: 'AUR', style: 'Technical tiki-taka', ovr: 87,
    primary: '#facc15', secondary: '#0f172a', shorts: '#0f172a', socks: '#facc15', pattern: 'halves',
    keeper: '#7c3aed', keeperTrim: '#ede9fe', pace: 1.01, shot: 1.02, stamina: 1.02,
    roster: makeRoster([
      [1, 'R. FERRARI', '#e9c0a2', '#231914', 'swept'],
      [2, 'P. CONTI', '#dfb394', '#1b1411', 'short'],
      [5, 'F. ROSSI', '#ecc5a8', '#3e2d20', 'fade'],
      [8, 'M. BIANCHI', '#e3b899', '#251c16', 'swept'],
      [10, 'G. MORETTI', '#f0cbb0', '#2b1f18', 'headband'],
      [11, 'S. ALVES', '#a86e4c', '#121010', 'afro'],
      [9, 'L. ROMANO', '#e5ba9a', '#1d1511', 'short'],
    ]),
  },
  {
    id: 'kuroshio', name: 'KUROSHIO FC', code: 'KUR', style: 'Relentless high press', ovr: 86,
    primary: '#0284c7', secondary: '#fde047', shorts: '#082f49', socks: '#0284c7', pattern: 'hoops',
    keeper: '#e11d48', keeperTrim: '#ffe4e6', pace: 1.04, shot: 0.99, stamina: 1.06,
    roster: makeRoster([
      [1, 'K. TANAKA', '#efd2b7', '#131316', 'short'],
      [2, 'R. MORI', '#e9c9ac', '#161619', 'fade'],
      [4, 'H. ITO', '#f1d4ba', '#141417', 'short'],
      [6, 'S. KATO', '#e6c4a5', '#151518', 'headband'],
      [8, 'T. NAKAMURA', '#edd0b4', '#17171a', 'swept'],
      [11, 'D. FUJITA', '#ebd0b3', '#131315', 'swept'],
      [9, 'K. HAYASHI', '#efd2b8', '#141418', 'fade'],
    ]),
  },
  {
    id: 'valencia_n', name: 'GARUDA RAYA', code: 'GRD', style: 'Electric counter pace', ovr: 85,
    primary: '#9f1239', secondary: '#ffffff', shorts: '#ffffff', socks: '#9f1239', pattern: 'stripes',
    keeper: '#0d9488', keeperTrim: '#ccfbf1', pace: 1.05, shot: 1.0, stamina: 1.03,
    roster: makeRoster([
      [1, 'N. PRATAMA', '#d09b77', '#141212', 'short'],
      [2, 'A. WIJAYA', '#c68e6a', '#131111', 'fade'],
      [5, 'R. SANTOSO', '#d7a480', '#161414', 'short'],
      [6, 'D. KUSUMA', '#c28a66', '#121010', 'headband'],
      [8, 'M. HAKIM', '#cf9975', '#141212', 'swept'],
      [7, 'B. PUTRA', '#bc8460', '#111010', 'fade'],
      [9, 'F. MAULANA', '#cd9672', '#131111', 'swept'],
    ]),
  },
  {
    id: 'valkyrie', name: 'ALPEN WANDER', code: 'ALP', style: 'Iron defensive shape', ovr: 86,
    primary: '#4c1d95', secondary: '#f472b6', shorts: '#1e1b4b', socks: '#4c1d95', pattern: 'sash',
    keeper: '#84cc16', keeperTrim: '#ecfccb', pace: 0.99, shot: 1.02, stamina: 1.03,
    roster: makeRoster([
      [1, 'L. WEBER', '#f3d2bb', '#5c442e', 'short'],
      [3, 'M. KELLER', '#efcbb3', '#3b2b1e', 'fade'],
      [4, 'S. BRAUN', '#f4d4be', '#7b5c3b', 'short'],
      [6, 'N. HAAS', '#e7bfa3', '#28201a', 'swept'],
      [8, 'T. VOGEL', '#f2d0b9', '#9c7d4b', 'short'],
      [11, 'K. ADLER', '#d7a17e', '#1a1513', 'headband'],
      [9, 'F. RICHTER', '#f1ceb6', '#4d3927', 'swept'],
    ]),
  },
];

export const SPONSORS = [
  { text: 'STADIUM APEX', bg: '#0c182c', fg: '#fbbf24' },
  { text: 'VELOCITA SPORT', bg: '#991b1b', fg: '#ffffff' },
  { text: 'KRONOS TIMING', bg: '#0f2544', fg: '#f8fafc' },
  { text: 'SOLAREX ENERGY', bg: '#b45309', fg: '#fef3c7' },
  { text: 'MERIDIAN AIR', bg: '#0c4a6e', fg: '#e0f2fe' },
  { text: 'PITCHCRAFT PRO', bg: '#14532d', fg: '#dcfce7' },
];

export function getClubById(id) {
  return CLUBS.find((c) => c.id === id) ?? CLUBS[0];
}

export function getAtmosphereById(id) {
  return ATMOSPHERES[id] ?? ATMOSPHERES.night;
}
