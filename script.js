// Tile Legend (Strictly 13 chars per row, single-lane roads = zero double loot rows):
// '#' = City Block / Overpass Barrier
// '.' = Stolen Cash Stack
// 'o' = NOS Canister
// 'b' = Police Radio Beacon
// ' ' = Open Road / Tunnel
// '=' = Gangster Hideout Gate (row 4, col 6)
// 'P' = Police Precinct Gate (row 10, col 6)
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// HUD & Overlay Elements
const cabinet = document.getElementById('cabinet');
const scoreEl = document.getElementById('score');
const highScoreEl = document.getElementById('high-score');
const heatEl = document.getElementById('heat');
const carsEl = document.getElementById('cars');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlaySub = document.getElementById('overlay-sub');
const btnMute = document.getElementById('btn-mute');

// Grid Constants (13 cols x 15 rows @ 34px = 442 x 510)
const TILE = 34;
const COLS = 13;
const ROWS = 15;
const MAPS = {
  downtown: [
    "#############",
    "# ....#.... #",
    "#.o.#.#.#.o.#",
    "#...........#",
    "###.# = #.###",
    "  ..#   #..  ",
    "###.# # #.###",
    "#...........#",
    "#.###.#.###.#",
    "#b....#....b#",
    "###.##P##.###",
    "#...........#",
    "#.o.##.##.o.#",
    "#...........#",
    "#############"
  ],
  overpass: [
    "#############",
    "# ....#.... #",
    "#.o.##.##.o.#",
    "#...........#",
    "###.# = #.###",
    "  ..#   #..  ",
    "###.# # #.###",
    "#.....#.....#",
    "#.##.....##.#",
    "#b.........b#",
    "###.##P##.###",
    "#...........#",
    "#.o.#.#.#.o.#",
    "#...........#",
    "#############"
  ],
  speedway: [
    "#############",
    "# ..........#",
    "#.#########.#",
    "#...........#",
    "#.##.# = #..#",
    "  ...#   #.. ",
    "#.##.# # #..#",
    "#...........#",
    "#.##.....##.#",
    "#b.........b#",
    "#.#.##P##.#.#",
    "#...........#",
    "#.#########.#",
    "#o.........o#",
    "#############"
  ]
};

function getActiveTemplate() {
  const sector = heat % 3;
  if (sector === 1) return MAPS.downtown;
  if (sector === 2) return MAPS.overpass;
  return MAPS.speedway;
}

// Web Audio Retro Synthesizer
let audioCtx = null;
let isMuted = localStorage.getItem('muscle_heist_muted') === 'true';
let noiseBuffer = null;

const synth = {
  ready: false,
  engineOsc: null,
  engineFilter: null,
  engineGain: null,
  sirenOsc: null,
  sirenGain: null,
  sirenPhase: 0,
  lastScreechTime: 0
};

function updateMuteUI() {
  if (btnMute) {
    btnMute.textContent = isMuted ? 'SOUND: OFF' : 'SOUND: ON';
  }
}
updateMuteUI();

function createNoiseBuffer(ctx) {
  const length = ctx.sampleRate * 0.35;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

function setupContinuousLoops(ctx) {
  // Primary big-block cylinder pulse (dry sawtooth)
  const engineOsc = ctx.createOscillator();
  // Extra sub-bass body (deep triangle)
  const subOsc = ctx.createOscillator();

  const engineFilter = ctx.createBiquadFilter();
  const engineGain = ctx.createGain();

  engineOsc.type = 'triangle';
  engineOsc.frequency.value = 34;

  subOsc.type = 'triangle';
  subOsc.frequency.value = 34;

  engineFilter.type = 'lowpass';
  engineFilter.frequency.value = 110;
  engineFilter.Q.value = 0.5;

  engineGain.gain.value = 0.0001;

  engineOsc.connect(engineFilter);
  subOsc.connect(engineFilter);
  engineFilter.connect(engineGain);
  engineGain.connect(ctx.destination);

  engineOsc.start();
  subOsc.start();

  const sirenOsc = ctx.createOscillator();
  const sirenGain = ctx.createGain();

  sirenOsc.type = 'triangle';
  sirenOsc.frequency.value = 620;
  sirenGain.gain.value = 0.0001;

  sirenOsc.connect(sirenGain);
  sirenGain.connect(ctx.destination);
  sirenOsc.start();

  noiseBuffer = createNoiseBuffer(ctx);

  // Dry carburetor / intake air aspiration loop
  const intakeSrc = ctx.createBufferSource();
  intakeSrc.buffer = noiseBuffer;
  intakeSrc.loop = true;

  const intakeFilter = ctx.createBiquadFilter();
  intakeFilter.type = 'bandpass';
  intakeFilter.frequency.value = 1850;
  intakeFilter.Q.value = 8.5;

  const intakeGain = ctx.createGain();
  intakeGain.gain.value = 0.0001;

  intakeSrc.connect(intakeFilter);
  intakeFilter.connect(intakeGain);
  intakeGain.connect(ctx.destination);
  intakeSrc.start();

  synth.engineOsc = engineOsc;
  synth.subOsc = subOsc;
  synth.engineFilter = engineFilter;
  synth.engineGain = engineGain;
  synth.sirenOsc = sirenOsc;
  synth.sirenGain = sirenGain;
  synth.intakeFilter = intakeFilter;
  synth.intakeGain = intakeGain;

  // Dual exhaust pipe rasp (dry low-mid noise)
  const exhaustSrc = ctx.createBufferSource();
  exhaustSrc.buffer = noiseBuffer;
  exhaustSrc.loop = true;

  const exhaustFilter = ctx.createBiquadFilter();
  exhaustFilter.type = 'bandpass';
  exhaustFilter.frequency.value = 340;
  exhaustFilter.Q.value = 2.8;

  const exhaustGain = ctx.createGain();
  exhaustGain.gain.value = 0.0001;

  exhaustSrc.connect(exhaustFilter);
  exhaustFilter.connect(exhaustGain);
  exhaustGain.connect(ctx.destination);
  exhaustSrc.start();

  synth.exhaustFilter = exhaustFilter;
  synth.exhaustGain = exhaustGain;
  synth.wasBoosting = false;
  synth.exhaustFilter = exhaustFilter;
  synth.exhaustGain = exhaustGain;
  synth.wasBoosting = false;
  synth.rpmLoad = 0;
  synth.ready = true;
}

function silenceContinuousLoops() {
  if (!synth.ready || !audioCtx) return;
  const now = audioCtx.currentTime;
  synth.engineGain.gain.setTargetAtTime(0.0001, now, 0.05);
  synth.sirenGain.gain.setTargetAtTime(0.0001, now, 0.05);
  if (synth.intakeGain) {
    synth.intakeGain.gain.setTargetAtTime(0.0001, now, 0.05);
    if (synth.exhaustGain) {
      synth.exhaustGain.gain.setTargetAtTime(0.0001, now, 0.05);
    }
  }
}

function initAudio() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    audioCtx = new AudioContextClass();
  }
  if (!synth.ready && audioCtx) {
    setupContinuousLoops(audioCtx);
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
}

function toggleMute() {
  isMuted = !isMuted;
  localStorage.setItem('muscle_heist_muted', isMuted);
  updateMuteUI();
  if (isMuted) {
    silenceContinuousLoops();
  } else {
    initAudio();
    playTone(520, 0.08, 'square', 780);
  }
}

if (btnMute) {
  btnMute.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleMute();
  });
}

function playTone(freq, duration, type = 'square', slideTo = null, volume = 0.09) {
  if (isMuted || !audioCtx) return;
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) {
    osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
  }
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + duration);
}

function playRefuelSound() {
  if (isMuted || !audioCtx) return;
  playTone(392, 0.08, 'square', 523, 0.1);
  setTimeout(() => {
    if (!isMuted && audioCtx) {
      playTone(523, 0.14, 'square', 784, 0.11);
    }
  }, 85);
}

function playTireScreech(intensity = 1) {
  if (isMuted || !audioCtx || !noiseBuffer) return;
  const nowMs = performance.now();
  if (nowMs - synth.lastScreechTime < 140) return;
  synth.lastScreechTime = nowMs;

  const now = audioCtx.currentTime;
  const src = audioCtx.createBufferSource();
  src.buffer = noiseBuffer;

  const filter = audioCtx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1550, now);
  filter.frequency.exponentialRampToValueAtTime(1180, now + 0.11);
  filter.Q.value = 6.5;

  const gain = audioCtx.createGain();
  const peak = Math.min(0.045, 0.016 * intensity);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(peak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.12);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(audioCtx.destination);

  src.start(now);
  src.stop(now + 0.13);
}
function playExhaustPop() {
  if (isMuted || !audioCtx || !noiseBuffer) return;
  const now = audioCtx.currentTime;
  const src = audioCtx.createBufferSource();
  src.buffer = noiseBuffer;

  const filter = audioCtx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(380, now);
  filter.frequency.exponentialRampToValueAtTime(100, now + 0.09);

  const gain = audioCtx.createGain();
  gain.gain.setValueAtTime(0.11, now);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.095);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(audioCtx.destination);

  src.start(now);
  src.stop(now + 0.1);
}

function updateContinuousAudio() {
  if (!synth.ready || !audioCtx) return;
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  if (audioCtx.state !== 'running') return;

  const now = audioCtx.currentTime;
  const isDemoActive = typeof demoAI !== 'undefined' && demoAI.active;
  const canDemoDrive =
    isDemoActive &&
    gameState !== 'STAGE_CLEAR' &&
    gameState !== 'WRECKED' &&
    gameState !== 'GAMEOVER';

  const isFinalHeatRacing =
    gameState === 'FINAL_HEAT' &&
    window.finalHeat &&
    window.finalHeat.state &&
    window.finalHeat.state.active &&
    window.finalHeat.state.phase === 'RACING';

  if (isMuted || (gameState !== 'PLAYING' && !isFinalHeatRacing)) {
    synth.rpmLoad = 0;
    synth.wasBoosting = false;
    if (synth.engineGain) {
      synth.engineGain.gain.setTargetAtTime(0.0001, now, 0.04);
    }
    if (synth.sirenGain) {
      synth.sirenGain.gain.setTargetAtTime(0.0001, now, 0.04);
    }
    if (synth.intakeGain) {
      synth.intakeGain.gain.setTargetAtTime(0.0001, now, 0.04);
    }
    if (synth.exhaustGain) {
      synth.exhaustGain.gain.setTargetAtTime(0.0001, now, 0.04);
    }
    return;
  }

  let targetLoad = 0.0;
  if (isFinalHeatRacing) {
    // Map Heat 4 speed & boost from idle (~950 RPM) up to 6,000 RPM (100 Hz V8 firing rate)
    const fhState = window.finalHeat.state;
    const fhPlayer = fhState.racers && fhState.racers.find((r) => r.isPlayer);
    const speedRatio = fhPlayer
      ? Math.max(0, Math.min(1.6, fhPlayer.speed / Math.max(0.01, fhPlayer.baseSpeed)))
      : 1.0;
    const boostBonus = fhPlayer && fhPlayer.boostTimer > 0 ? 0.65 : 0;
    const pitPenalty = fhPlayer && fhPlayer.inPit ? 0.25 : 1.0;
    // load = 4.85 -> 32 + 4.85 * 14 = 100 Hz (6,000 RPM V8 fundamental)
    targetLoad = Math.min(4.85, (speedRatio * 3.15 + boostBonus) * pitPenalty);
  } else {
    const isMoving = player && player.dir && (player.dir.x !== 0 || player.dir.y !== 0);
    const isAutopilotActive = Boolean(window.V8AutopilotBooster && typeof window.V8AutopilotBooster.isActive === "function" && window.V8AutopilotBooster.isActive());
    // ~5,000 RPM V8 target when fast autopilot is active (6,000 RPM = 4.85 load)
    targetLoad = isAutopilotActive ? 4.0 : (nosTimer > 0 ? 1.45 : (isMoving ? 1.0 : 0.0));
  }

  const spoolRate = targetLoad > synth.rpmLoad ? 0.075 : 0.05;
  synth.rpmLoad = synth.rpmLoad + (targetLoad - synth.rpmLoad) * spoolRate;
  const load = synth.rpmLoad;

  // Smooth big-block pitch sweep: 32 Hz idle -> 46 Hz cruise -> 100 Hz (6,000 RPM in Heat 4)
  const basePitch = 32 + load * 14;

  // Slow, gentle big-block camshaft wobble (fades smoothly as RPM climbs)
  const camPhase = animTick * 0.14;
  const lopeScale = Math.max(0.25, 1.0 - load * 0.45);
  const camLope = (Math.sin(camPhase) + 0.5 * Math.sin(camPhase * 2)) * (2.1 * lopeScale);
  const targetFreq = Math.max(26, basePitch + camLope);

  synth.engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.03);
  if (synth.subOsc) {
    synth.subOsc.frequency.setTargetAtTime(targetFreq, now, 0.03);
  }

  // Open low-pass filter up to 340 Hz at 6,000 RPM so upper V8 harmonics cut through
  const targetCutoff = Math.min(340, 105 + load * 48);
  synth.engineFilter.frequency.setTargetAtTime(targetCutoff, now, 0.035);

  // Boost hero V8 presence in Heat 4 so it sits clearly on top of the NASCAR pack bed
  const idleFactor = Math.max(0, 1 - load * 1.4);
  const lopePump = idleFactor * Math.max(0, Math.sin(camPhase)) * 0.018;
  const targetGain = isFinalHeatRacing
    ? 0.22 + Math.min(0.10, load * 0.02)
    : 0.12 + Math.min(0.05, load * 0.025) + lopePump;
  synth.engineGain.gain.setTargetAtTime(targetGain, now, 0.035);

  // Sweep air intake & turbo whistle up to 6,000 RPM
  if (synth.intakeFilter && synth.intakeGain) {
    const clampedLoad = Math.min(4.85, Math.max(0, load));
    const intakeFreq = Math.min(4800, 1550 + clampedLoad * 750);
    const intakeVol = 0.0035 + Math.min(0.028, Math.pow(clampedLoad, 1.2) * 0.0045);
    synth.intakeFilter.frequency.setTargetAtTime(intakeFreq, now, 0.04);
    synth.intakeGain.gain.setTargetAtTime(intakeVol, now, 0.04);
  }

  // Sweep dual exhaust pipe rasp up to 6,000 RPM
  if (synth.exhaustFilter && synth.exhaustGain) {
    const exhaustFreq = Math.min(950, 260 + load * 140);
    const idleChug = idleFactor * Math.max(0, Math.sin(camPhase)) * 0.035;
    const exhaustVol = isFinalHeatRacing
      ? 0.14 + Math.min(0.14, load * 0.03)
      : 0.055 + Math.min(0.11, load * 0.055) + idleChug;

    synth.exhaustFilter.frequency.setTargetAtTime(exhaustFreq, now, 0.035);
    synth.exhaustGain.gain.setTargetAtTime(exhaustVol, now, 0.035);
  }

  // Trigger dry double-pop when NOS boost or autopilot ends
  const isBoostAudioActive = nosTimer > 0 || Boolean(window.V8AutopilotBooster && typeof window.V8AutopilotBooster.isActive === "function" && window.V8AutopilotBooster.isActive());
  if (synth.wasBoosting && !isBoostAudioActive) {
    playExhaustPop();
    setTimeout(playExhaustPop, 95);
  }
  synth.wasBoosting = isBoostAudioActive;

  if (isFinalHeatRacing) {
    if (synth.sirenGain) {
      synth.sirenGain.gain.setTargetAtTime(0.0001, now, 0.05);
    }
    return;
  }

  let closestDistTiles = Infinity;
  for (let i = 0; i < gangsters.length; i++) {
    const g = gangsters[i];
    if (g.inHideout || g.wrecked) continue;
    const dist = Math.hypot(player.x - g.x, player.y - g.y) / TILE;
    if (dist < closestDistTiles) {
      closestDistTiles = dist;
    }
  }

  const maxSirenRange = 5.5;
  if (closestDistTiles < maxSirenRange) {
    const proximity = Math.max(0, Math.min(1, 1 - (closestDistTiles - 1.2) / (maxSirenRange - 1.2)));
    const wailRate = nosTimer > 0 ? 0.07 : 0.1;
    synth.sirenPhase += wailRate;
    const wailFreq = 610 + Math.sin(synth.sirenPhase) * 165;
    const targetSirenGain = proximity * (nosTimer > 0 ? 0.015 : 0.03);

    synth.sirenOsc.frequency.setTargetAtTime(wailFreq, now, 0.03);
    synth.sirenGain.gain.setTargetAtTime(Math.max(0.0001, targetSirenGain), now, 0.05);
  } else {
    synth.sirenGain.gain.setTargetAtTime(0.0001, now, 0.08);
  }
}

// Directions
const DIRS = {
  NONE: { x: 0, y: 0, angle: 0 },
  UP: { x: 0, y: -1, angle: -Math.PI / 2 },
  DOWN: { x: 0, y: 1, angle: Math.PI / 2 },
  LEFT: { x: -1, y: 0, angle: Math.PI },
  RIGHT: { x: 1, y: 0, angle: 0 }
};

// Game State
let gameState = 'START';
let stateTimer = 0;
let score = 0;
let highScore = parseInt(localStorage.getItem('muscle_heist_high'), 10) || 0;
window.addEventListener('v8:highscores-updated', (e) => {
  const topScore = e.detail?.highScores?.[0]?.score || 0;
  if (topScore > highScore) {
    highScore = topScore;
    localStorage.setItem('muscle_heist_high', highScore);
    if (highScoreEl) highScoreEl.textContent = formatScore(highScore);
  }
});

let heat = 1;
let carsLeft = 3;
let extraCarAwarded = false;

let map = [];
let totalLoot = 0;
let lootCollected = 0;
let nosTimer = 0;
let ramCombo = 0;
let modeTimer = 0;
let isChaseMode = false;
let floatingPopups = [];
let skidMarks = [];

// Bonus Drop Pool (VIP civilian, 1UP car, or Cash)
const bonusItem = {
  active: false,
  kind: 'civilian',
  x: 6.5 * TILE,
  y: 7.5 * TILE,
  timer: 0,
  spawnCount: 0
};

// Two Gas Stations at the top corners (1.5, 1.5) and (11.5, 1.5)
const gasStations = [
  { id: 'gas-nw', x: 1.5 * TILE, y: 1.5 * TILE, active: true },
  { id: 'gas-ne', x: 11.5 * TILE, y: 1.5 * TILE, active: true }
];

// Hero Muscle Coupe (starts on open bottom avenue row 13, col 6)
const player = {
  x: 6.5 * TILE,
  y: 13.5 * TILE,
  dir: DIRS.LEFT,
  nextDir: DIRS.LEFT,
  speed: 1.75
};

// 3 Rival Gangster Skull Cruisers
function createGangsters() {
  return [
    {
      id: 'reaper',
      name: 'REAPER',
      bodyColor: '#27121c',
      accentColor: '#ff0055',
      skullColor: '#f8fafc',
      scatterTarget: { c: 11, r: 1 },
      x: 6.5 * TILE,
      y: 3.5 * TILE,
      dir: DIRS.LEFT,
      inHideout: false,
      releaseDelay: 0,
      wrecked: false
    },
    {
      id: 'viper',
      name: 'VIPER',
      bodyColor: '#17132b',
      accentColor: '#a855f7',
      skullColor: '#f8fafc',
      scatterTarget: { c: 1, r: 1 },
      x: 6.5 * TILE,
      y: 5.5 * TILE,
      dir: DIRS.UP,
      inHideout: true,
      releaseDelay: 180,
      wrecked: false
    },
    {
      id: 'razor',
      name: 'RAZOR',
      bodyColor: '#1c1917',
      accentColor: '#f97316',
      skullColor: '#fef08a',
      scatterTarget: { c: 1, r: 13 },
      x: 5.5 * TILE,
      y: 5.5 * TILE,
      dir: DIRS.UP,
      inHideout: true,
      releaseDelay: 380,
      wrecked: false
    }
  ];
}

// Ally Police Cruisers released from Precinct Gate ('P' at row 10, col 6)
function createPoliceAllies() {
  return [
    {
      id: 'pol-1',
      x: 6.5 * TILE,
      y: 10.5 * TILE,
      dir: DIRS.LEFT,
      state: 'STANDBY',
      patrolTimer: 0
    },
    {
      id: 'pol-2',
      x: 6.5 * TILE,
      y: 10.5 * TILE,
      dir: DIRS.RIGHT,
      state: 'STANDBY',
      patrolTimer: 0
    }
  ];
}

let gangsters = createGangsters();
let policeAllies = createPoliceAllies();

function formatScore(num) {
  return num.toString().padStart(5, '0');
}

function updateHUD() {
  if (scoreEl) scoreEl.textContent = formatScore(score);
  if (highScoreEl) highScoreEl.textContent = formatScore(highScore);
  if (heatEl) heatEl.textContent = heat;
  if (carsEl) carsEl.textContent = Math.max(0, carsLeft);
}

function addExtraCar(sourceX = player.x, sourceY = player.y - 16) {
  if (carsLeft < 5) {
    carsLeft++;
    addPopup('1UP CAR!', sourceX, sourceY, '#00f5d4');
    playTone(523, 0.14, 'square', 1046, 0.12);
  } else {
    score += 1000;
    addPopup('+1000 MAX CAR', sourceX, sourceY, '#ffbe0b');
  }
  updateHUD();
}

function addScore(pts, popupX = null, popupY = null, color = '#ffbe0b') {
  score += pts;
  if (score > highScore) {
    highScore = score;
    localStorage.setItem('muscle_heist_high', highScore);
  }
  if (!extraCarAwarded && score >= 8000) {
    extraCarAwarded = true;
    addExtraCar(player.x, player.y - 18);
  }
  if (popupX !== null && popupY !== null) {
    addPopup(`+${pts}`, popupX, popupY, color);
  }
  updateHUD();
}

window.getGameScore = () => score;
window.addGameScore = (pts) => addScore(pts);

function addPopup(text, x, y, color = '#ffffff') {
  floatingPopups.push({ text, x, y, color, timer: 55 });
}

function buildMap() {
  const template = getActiveTemplate();
  map = [];
  totalLoot = 0;
  lootCollected = 0;
  for (let r = 0; r < ROWS; r++) {
    const row = template[r].split('');
    for (let c = 0; c < COLS; c++) {
      if (row[c] === '.' || row[c] === 'o') {
        totalLoot++;
      }
    }
    map.push(row);
  }
}

function resetPositions() {
  player.x = 6.5 * TILE;
  player.y = 13.5 * TILE;
  player.dir = DIRS.LEFT;
  window.V8AutopilotBooster?.reset?.();
  player.nextDir = DIRS.LEFT;
  player.speed = Math.min(2.15, 1.75 + (heat - 1) * 0.04);

  gangsters = createGangsters();
  policeAllies = createPoliceAllies();
  nosTimer = 0;
  ramCombo = 0;
  modeTimer = 0;
  isChaseMode = false;
  skidMarks = [];

  gasStations.forEach((gs) => {
    gs.active = true;
  });
}

function spawnBonusDrop() {
  const openTiles = [];
  for (let r = 1; r < ROWS - 1; r++) {
    for (let c = 1; c < COLS - 1; c++) {
      // Skip Gang Den (rows 4-6) and Precinct (rows 10-11)
      const inCentralZone = (r >= 4 && r <= 6 && c >= 4 && c <= 8) ||
        (r >= 10 && r <= 11 && c >= 4 && c <= 8);
      if (inCentralZone) continue;

      if (isWalkable(c, r, false, false)) {
        openTiles.push({ c, r });
      }
    }
  }

  if (openTiles.length > 0) {
    const pick = openTiles[Math.floor(Math.random() * openTiles.length)];
    bonusItem.x = tileCenterX(pick.c);
    bonusItem.y = tileCenterY(pick.r);
  } else {
    bonusItem.x = 6.5 * TILE;
    bonusItem.y = 7.5 * TILE;
  }

  bonusItem.spawnCount++;
  bonusItem.active = true;
  bonusItem.timer = 1200; // 20 seconds on screen

  if (bonusItem.spawnCount === 1 || bonusItem.spawnCount % 2 === 1) {
    bonusItem.kind = 'civilian';
  } else if (carsLeft < 4) {
    bonusItem.kind = 'extraLife';
  } else {
    bonusItem.kind = 'cash';
  }
}

function startNewGame() {
  if (typeof demoAI !== 'undefined' && demoAI && typeof demoAI.disable === 'function') {
    demoAI.disable();
  }
  if (typeof initAudio === 'function') {
    initAudio();
  }
  score = 0;
  heat = 1;
  carsLeft = 3;
  extraCarAwarded = false;
  if (typeof bonusItem !== 'undefined' && bonusItem) {
    bonusItem.active = false;
    bonusItem.spawnCount = 0;
  }
  if (typeof buildMap === 'function') buildMap();
  if (typeof resetPositions === 'function') resetPositions();
  if (typeof updateHUD === 'function') updateHUD();
  if (typeof overlay !== 'undefined' && overlay) overlay.classList.add('hidden');
  gameState = 'READY';
  stateTimer = 80;
  if (typeof playTone === 'function') {
    playTone(220, 0.18, 'sawtooth', 440);
  }
}

function startNextHeat() {
  window.finishFinalHeatToDemo = function () {
    if (window.finalHeat && typeof window.finalHeat.cleanup === 'function') {
      window.finalHeat.cleanup();
    }
    heat = 1;
    buildMap();
    resetPositions();
    updateHUD();
    gameState = 'START';
    if (typeof demoAI !== 'undefined' && demoAI) {
      if (typeof demoAI.enable === 'function') {
        demoAI.enable();
      } else {
        demoAI.active = true;
      }
    }
    if (typeof updateContinuousAudio === 'function') {
      updateContinuousAudio();
    }
    if (overlayTitle) overlayTitle.textContent = 'FINAL HEAT COMPLETE!';
    if (overlaySub) overlaySub.textContent = 'PRESS SPACE OR TAP TO PLAY AGAIN';
    if (overlay) overlay.classList.remove('hidden');
  };

  heat++;

  if (heat >= 4 && window.finalHeat && typeof window.finalHeat.start === 'function') {
    gameState = 'FINAL_HEAT';
    window.V8AutopilotBooster?.reset?.();
    window.finalHeat.start();
    if (typeof updateContinuousAudio === 'function') {
      updateContinuousAudio();
    }
    playTone(330, 0.22, 'square', 660);
    return;
  }

  bonusItem.active = false;
  bonusItem.spawnCount = 0;
  buildMap();
  resetPositions();
  updateHUD();
  gameState = 'READY';
  stateTimer = 80;
  playTone(330, 0.22, 'square', 660);
}

// Tile & Navigation Helpers
function getTile(c, r) {
  if (r < 0 || r >= ROWS) return '#';
  if (r === 5 && (c < 0 || c >= COLS)) return ' ';
  if (c < 0 || c >= COLS) return '#';
  return map[r][c];
}

function isWalkable(c, r, allowGangGate = false, allowPoliceGate = false) {
  const t = getTile(c, r);
  if (t === '#') return false;
  if (t === '=' && !allowGangGate) return false;
  if (t === 'P' && !allowPoliceGate) return false;
  return true;
}

function tileCenterX(c) {
  return (c + 0.5) * TILE;
}

function tileCenterY(r) {
  return (r + 0.5) * TILE;
}

function isOpposite(d1, d2) {
  return (d1.x !== 0 && d1.x === -d2.x) || (d1.y !== 0 && d1.y === -d2.y);
}
function isDemoActive() {
  return typeof demoAI !== 'undefined' && demoAI && Boolean(demoAI.active);
}

function stopDemoAI() {
  if (typeof demoAI !== 'undefined' && demoAI) {
    if (typeof demoAI.disable === 'function') {
      demoAI.disable();
    }
    demoAI.active = false;
  }
}

function steerPlayer(dir) {
  initAudio();
  if (isDemoActive()) return;
  if (gameState === 'START' || gameState === 'GAMEOVER') {
    startNewGame();
    return;
  }
  if (window.V8AutopilotBooster?.isActive?.()) return;
  player.nextDir = dir;
}

// Input Listeners (Keyboard, Touch Buttons, Swipe)
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyM') {
    toggleMute();
    return;
  }

  if (e.code === 'Space') {
    if (document.activeElement && document.activeElement.tagName === 'BUTTON') {
      document.activeElement.blur();
    }
    const inDemo = typeof demoAI !== 'undefined' && demoAI.active;
    if (gameState === 'START' || gameState === 'GAMEOVER' || inDemo) {
      e.preventDefault();
      startNewGame();
    }
    return;
  }

  if (e.code === 'ArrowUp' || e.code === 'KeyW') {
    e.preventDefault();
    steerPlayer(DIRS.UP);
  } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
    e.preventDefault();
    steerPlayer(DIRS.DOWN);
  } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
    e.preventDefault();
    steerPlayer(DIRS.LEFT);
  } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
    e.preventDefault();
    steerPlayer(DIRS.RIGHT);
  }
});

if (overlay) {
  overlay.addEventListener('click', () => {
    const inDemo = typeof demoAI !== 'undefined' && demoAI.active;
    if (gameState === 'START' || gameState === 'GAMEOVER' || inDemo) {
      startNewGame();
    }
  });
}
window.__mobileControls = window.__mobileControls || {
  left: false,
  right: false,
  throttle: false,
  brake: false,
  pitRequest: false,
  steer: 0
};

function setMobileDirState(dir, pressed) {
  const mob = window.__mobileControls;
  if (dir === DIRS.LEFT) {
    mob.left = pressed;
    mob.steer = pressed ? -1 : (mob.right ? 1 : 0);
  } else if (dir === DIRS.RIGHT) {
    mob.right = pressed;
    mob.steer = pressed ? 1 : (mob.left ? -1 : 0);
  } else if (dir === DIRS.UP) {
    mob.throttle = pressed;
  } else if (dir === DIRS.DOWN) {
    mob.brake = pressed;
  }
}

function bindTouchBtn(id, dir) {
  const btn = document.getElementById(id);
  if (!btn) return;
  btn.addEventListener('contextmenu', (e) => {
    e.preventDefault();
  });
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    initAudio();
    setMobileDirState(dir, true);
    steerPlayer(dir);
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((evtName) => {
    btn.addEventListener(evtName, () => {
      setMobileDirState(dir, false);
    });
  });
}

function canStartFromInput() {
  const inDemo = typeof demoAI !== 'undefined' && demoAI && Boolean(demoAI.active);
  return gameState === 'START' || gameState === 'GAMEOVER' || inDemo;
}

let lastStartTap = 0;

window.addEventListener('pointerdown', (e) => {
  if (e.target && e.target.closest && e.target.closest('button')) {
    return;
  }
  if (!canStartFromInput()) return;

  const now = performance.now();
  if (now - lastStartTap < 250) return;
  lastStartTap = now;

  initAudio();
  requestAnimationFrame(() => {
    startNewGame();
  });
});


if (heatEl && heatEl.parentElement) {
  heatEl.parentElement.addEventListener('click', () => {
    if (gameState === 'PLAYING' || gameState === 'READY') {
      startNextHeat();
    }
  });
}

bindTouchBtn('btn-up', DIRS.UP);
bindTouchBtn('btn-down', DIRS.DOWN);
bindTouchBtn('btn-left', DIRS.LEFT);
bindTouchBtn('btn-right', DIRS.RIGHT);

[document.querySelector('.cabinet'), canvas, document.getElementById('btn-mute')].forEach((el) => {
  if (!el) return;
  el.addEventListener('contextmenu', (e) => {
    e.preventDefault();
  });
});

let touchStartX = 0;
let touchStartY = 0;
canvas.addEventListener('touchstart', (e) => {
  if (e.touches.length > 0) {
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }
}, { passive: true });

canvas.addEventListener('touchend', (e) => {
  if (e.changedTouches.length === 0) return;
  const dx = e.changedTouches[0].clientX - touchStartX;
  const dy = e.changedTouches[0].clientY - touchStartY;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 16) return;
  if (Math.abs(dx) > Math.abs(dy)) {
    steerPlayer(dx > 0 ? DIRS.RIGHT : DIRS.LEFT);
  } else {
    steerPlayer(dy > 0 ? DIRS.DOWN : DIRS.UP);
  }
}, { passive: true });

// Player Movement & Pickup Logic (Wide 11px snap window for 34px mobile tiles)
function updatePlayer() {
  if (typeof demoAI !== 'undefined' && demoAI.active) {
    demoAI.update();
  }

  const col = Math.floor(player.x / TILE);
  const row = Math.floor(player.y / TILE);
  const cx = tileCenterX(col);
  const cy = tileCenterY(row);

  if (isOpposite(player.dir, player.nextDir)) {
    player.dir = player.nextDir;
    skidMarks.push({ x: player.x, y: player.y, alpha: 0.55 });
    playTireScreech(1.0);
  }

  const distToCenter = Math.hypot(player.x - cx, player.y - cy);
  if (player.nextDir !== player.dir && distToCenter <= 11.0) {
    const targetC = col + player.nextDir.x;
    const targetR = row + player.nextDir.y;
    if (isWalkable(targetC, targetR, false, false)) {
      player.x = cx;
      player.y = cy;
      player.dir = player.nextDir;
      skidMarks.push({ x: cx, y: cy, alpha: 0.45 });
      playTireScreech(0.8);
    }
  }

  const activeSpeed = nosTimer > 0 ? player.speed * 1.2 : player.speed;
  let nextX = player.x + player.dir.x * activeSpeed;
  let nextY = player.y + player.dir.y * activeSpeed;

  if (player.dir.x !== 0) {
    nextY += (cy - nextY) * 0.35;
  } else if (player.dir.y !== 0) {
    nextX += (cx - nextX) * 0.35;
  }

  const aheadC = col + player.dir.x;
  const aheadR = row + player.dir.y;
  if (!isWalkable(aheadC, aheadR, false, false)) {
    if (player.dir.x > 0 && nextX > cx) nextX = cx;
    if (player.dir.x < 0 && nextX < cx) nextX = cx;
    if (player.dir.y > 0 && nextY > cy) nextY = cy;
    if (player.dir.y < 0 && nextY < cy) nextY = cy;
  }

  player.x = nextX;
  player.y = nextY;

  if (player.x < -TILE / 2) {
    player.x = COLS * TILE + TILE / 2;
  } else if (player.x > COLS * TILE + TILE / 2) {
    player.x = -TILE / 2;
  }

  if (nosTimer > 0 && Math.random() < 0.4) {
    skidMarks.push({ x: player.x, y: player.y, alpha: 0.35 });
  }

  const curC = Math.floor(player.x / TILE);
  const curR = Math.floor(player.y / TILE);
  if (curR >= 0 && curR < ROWS && curC >= 0 && curC < COLS) {
    const cell = map[curR][curC];
    if (cell === '.') {
      map[curR][curC] = ' ';
      lootCollected++;
      addScore(10);
      playTone(620 + (lootCollected % 4) * 55, 0.035, 'square', 820, 0.05);
    } else if (cell === 'o') {
      map[curR][curC] = ' ';
      lootCollected++;
      nosTimer = Math.max(320, 600 - (heat - 1) * 35);
      ramCombo = 0;
      addScore(50, player.x, player.y - 12);
      addPopup('NOS BOOST!', player.x, player.y - 28, '#00f5d4');
      playTone(190, 0.35, 'sawtooth', 760, 0.12);
    } else if (cell === 'b') {
      map[curR][curC] = ' ';
      addScore(150, player.x, player.y - 12, '#38bdf8');
      dispatchPoliceBackup(2);
    }
  }

  const progress = lootCollected / Math.max(1, totalLoot);
  if (!bonusItem.active && (
    (progress >= 0.15 && bonusItem.spawnCount === 0) ||
    (progress >= 0.45 && bonusItem.spawnCount === 1) ||
    (progress >= 0.75 && bonusItem.spawnCount === 2)
  )) {
    spawnBonusDrop();
  }

  if (bonusItem.active && Math.hypot(player.x - bonusItem.x, player.y - bonusItem.y) < 20) {
    const kind = bonusItem.kind;
    bonusItem.active = false;
    if (kind === 'civilian') {
      addScore(500, bonusItem.x, bonusItem.y - 12, '#4ade80');
      addPopup('VIP SAVED!', bonusItem.x, bonusItem.y - 28, '#4ade80');
      playTone(480, 0.2, 'square', 960, 0.11);
    } else if (kind === 'extraLife') {
      addExtraCar(bonusItem.x, bonusItem.y - 16);
    } else {
      addScore(300 * Math.min(heat, 5), bonusItem.x, bonusItem.y - 12, '#ffbe0b');
      playTone(440, 0.25, 'square', 1180, 0.11);
    }
  }

  if (lootCollected >= totalLoot) {
    gameState = 'STAGE_CLEAR';
    stateTimer = 100;
    addPopup(`HEAT ${heat} CLEARED!`, canvas.width / 2, canvas.height / 2, '#00f5d4');
    playTone(330, 0.45, 'square', 990, 0.12);
  }
} // <-- actual closing brace of updatePlayer

function dispatchPoliceBackup(count = 1) {
  let dispatched = 0;
  for (const cop of policeAllies) {
    if (dispatched >= count) break;
    if (cop.state === 'STANDBY') {
      cop.state = 'EXITING';
      cop.patrolTimer = 720; // ~12s at 60 FPS
      dispatched++;
    }
  }

  if (typeof addPopup === 'function' && typeof player !== 'undefined') {
    addPopup(`BACKUP +${dispatched || count}`, player.x, player.y - 28, '#38bdf8');
  }
  if (typeof playTone === 'function') {
    playTone(520, 0.14, 'triangle', 780, 0.08);
  }
}

if (bonusItem.active && Math.hypot(player.x - bonusItem.x, player.y - bonusItem.y) < 20) {
  const kind = bonusItem.kind;
  bonusItem.active = false;
  if (kind === 'civilian') {
    addScore(500, bonusItem.x, bonusItem.y - 12, '#4ade80');
    addPopup('VIP SAVED!', bonusItem.x, bonusItem.y - 28, '#4ade80');
    playTone(480, 0.2, 'square', 960, 0.11);
  } else if (kind === 'extraLife') {
    addExtraCar(bonusItem.x, bonusItem.y - 16);
  } else {
    addScore(300 * Math.min(heat, 5), bonusItem.x, bonusItem.y - 12, '#ffbe0b');
    playTone(440, 0.25, 'square', 1180, 0.11);
  }
}

if (lootCollected >= totalLoot) {
  gameState = 'STAGE_CLEAR';
  stateTimer = 100;
  addPopup(`HEAT ${heat} CLEARED!`, canvas.width / 2, canvas.height / 2, '#00f5d4');
  playTone(330, 0.45, 'square', 990, 0.12);
}

// One-per-heat Gas Station Refuel Check
function updateGasStations() {
  for (let i = 0; i < gasStations.length; i++) {
    const gs = gasStations[i];
    if (gs.active && Math.hypot(player.x - gs.x, player.y - gs.y) < 20) {
      gs.active = false;
      playRefuelSound();
      addExtraCar(gs.x, gs.y - 14);
    }
  }
}

// Gangster AI Targeting & Movement
function getGangsterTarget(gangster) {
  if (gangster.wrecked) {
    return { c: 6, r: 5 };
  }
  if (!isChaseMode) {
    return gangster.scatterTarget;
  }

  const pCol = Math.floor(player.x / TILE);
  const pRow = Math.floor(player.y / TILE);

  if (gangster.id === 'reaper') {
    return { c: pCol, r: pRow };
  }
  if (gangster.id === 'viper') {
    return { c: pCol + player.dir.x * 2, r: pRow + player.dir.y * 2 };
  }

  const dist = Math.hypot(pCol - Math.floor(gangster.x / TILE), pRow - Math.floor(gangster.y / TILE));
  return dist > 3 ? { c: pCol, r: pRow } : gangster.scatterTarget;
}

function updateGangsters() {
  modeTimer++;
  const cyclePos = modeTimer % 1200;
  isChaseMode = cyclePos > 420;

  const baseSpeed = Math.min(1.55, 1.15 + (heat - 1) * 0.045);

  gangsters.forEach((gangster) => {
    if (gangster.inHideout) {
      if (gangster.releaseDelay > 0) {
        gangster.releaseDelay--;
        gangster.y = 5.5 * TILE + Math.sin(gangster.releaseDelay * 0.15) * 3;
        return;
      }
      const exitX = 6.5 * TILE;
      const exitY = 3.5 * TILE;
      gangster.x += Math.sign(exitX - gangster.x) * Math.min(1.2, Math.abs(exitX - gangster.x));
      if (Math.abs(gangster.x - exitX) < 1) {
        gangster.x = exitX;
        gangster.y -= 1.2;
        if (gangster.y <= exitY) {
          gangster.y = exitY;
          gangster.inHideout = false;
          gangster.dir = DIRS.LEFT;
        }
      }
      return;
    }

    if (gangster.wrecked && Math.hypot(gangster.x - 6.5 * TILE, gangster.y - 5.5 * TILE) < 14) {
      gangster.wrecked = false;
      gangster.inHideout = true;
      gangster.releaseDelay = 90;
      gangster.x = 6.5 * TILE;
      gangster.y = 5.5 * TILE;
      return;
    }

    const col = Math.floor(gangster.x / TILE);
    const row = Math.floor(gangster.y / TILE);
    const cx = tileCenterX(col);
    const cy = tileCenterY(row);

    const inTunnel = (row === 5 && (col <= 1 || col >= 11));
    let speed = baseSpeed;
    if (gangster.wrecked) speed = 2.4;
    else if (nosTimer > 0) speed *= 0.6;
    else if (inTunnel) speed *= 0.55;

    if (Math.hypot(gangster.x - cx, gangster.y - cy) <= speed * 0.7) {
      const candidates = [DIRS.UP, DIRS.LEFT, DIRS.DOWN, DIRS.RIGHT].filter((d) => {
        if (isOpposite(d, gangster.dir)) return false;
        return isWalkable(col + d.x, row + d.y, gangster.wrecked, false);
      });

      if (candidates.length > 0) {
        let chosen = candidates[0];
        if (nosTimer > 0 && !gangster.wrecked) {
          chosen = candidates[Math.floor(Math.random() * candidates.length)];
        } else {
          const target = getGangsterTarget(gangster);
          let bestDist = Infinity;
          candidates.forEach((d) => {
            const nc = col + d.x;
            const nr = row + d.y;
            const dist = Math.hypot(target.c - nc, target.r - nr);
            if (dist < bestDist) {
              bestDist = dist;
              chosen = d;
            }
          });
        }
        if (chosen !== gangster.dir) {
          gangster.x = cx;
          gangster.y = cy;
          gangster.dir = chosen;
        }
      } else {
        const rev = [DIRS.UP, DIRS.DOWN, DIRS.LEFT, DIRS.RIGHT].find((d) =>
          isWalkable(col + d.x, row + d.y, gangster.wrecked, false)
        );
        if (rev) gangster.dir = rev;
      }
    }

    gangster.x += gangster.dir.x * speed;
    gangster.y += gangster.dir.y * speed;

    if (gangster.x < -TILE / 2) gangster.x = COLS * TILE + TILE / 2;
    else if (gangster.x > COLS * TILE + TILE / 2) gangster.x = -TILE / 2;

    if (!gangster.wrecked && Math.hypot(player.x - gangster.x, player.y - gangster.y) < 20) {
      if (nosTimer > 0) {
        gangster.wrecked = true;
        ramCombo++;
        const bonus = 200 * Math.pow(2, ramCombo - 1);
        addScore(bonus, gangster.x, gangster.y - 14, '#00f5d4');
        if (ramCombo >= 2) {
          dispatchPoliceBackup(1);
        }
        playTone(140, 0.28, 'sawtooth', 520, 0.14);
      } else {
        gameState = 'WRECKED';
        stateTimer = 95;
        carsLeft--;
        updateHUD();
        silenceContinuousLoops();
        playTone(220, 0.55, 'sawtooth', 55, 0.14);
      }
    }
  });
}

// Ally Police Cruisers Hunt Active Gangsters
function updatePoliceAllies() {
  policeAllies.forEach((cop) => {
    if (cop.state === 'STANDBY') return;

    if (cop.state === 'EXITING') {
      const exitX = 6.5 * TILE;
      const exitY = 9.5 * TILE;
      cop.x += Math.sign(exitX - cop.x) * Math.min(1.4, Math.abs(exitX - cop.x));
      if (Math.abs(cop.x - exitX) < 1) {
        cop.x = exitX;
        cop.y -= 1.4;
        if (cop.y <= exitY) {
          cop.y = exitY;
          cop.state = 'ACTIVE';
          cop.dir = DIRS.LEFT;
        }
      }
      return;
    }

    if (cop.state === 'ACTIVE') {
      cop.patrolTimer--;
      if (cop.patrolTimer <= 0) {
        cop.state = 'RETURNING';
      }
    }

    if (cop.state === 'RETURNING') {
      const homeX = 6.5 * TILE;
      const homeY = 10.5 * TILE;
      if (Math.hypot(cop.x - homeX, cop.y - homeY) < 16) {
        cop.x = homeX;
        cop.y = homeY;
        cop.state = 'STANDBY';
        return;
      }
    }

    let targetGang = null;
    let bestGangDist = Infinity;
    for (let i = 0; i < gangsters.length; i++) {
      const g = gangsters[i];
      if (g.inHideout || g.wrecked) continue;
      const d = Math.hypot(g.x - cop.x, g.y - cop.y);
      if (d < bestGangDist) {
        bestGangDist = d;
        targetGang = g;
      }
    }

    const goal = cop.state === 'RETURNING' || !targetGang
      ? { c: 6, r: 10 }
      : { c: Math.floor(targetGang.x / TILE), r: Math.floor(targetGang.y / TILE) };

    const col = Math.floor(cop.x / TILE);
    const row = Math.floor(cop.y / TILE);
    const cx = tileCenterX(col);
    const cy = tileCenterY(row);
    const speed = cop.state === 'RETURNING' ? 1.85 : 1.5;

    if (Math.hypot(cop.x - cx, cop.y - cy) <= speed * 0.7) {
      const allowGate = cop.state === 'RETURNING';
      const candidates = [DIRS.UP, DIRS.LEFT, DIRS.DOWN, DIRS.RIGHT].filter((d) => {
        if (isOpposite(d, cop.dir)) return false;
        return isWalkable(col + d.x, row + d.y, false, allowGate);
      });

      if (candidates.length > 0) {
        let chosen = candidates[0];
        let bestDist = Infinity;
        candidates.forEach((d) => {
          const nc = col + d.x;
          const nr = row + d.y;
          const dist = Math.hypot(goal.c - nc, goal.r - nr);
          if (dist < bestDist) {
            bestDist = dist;
            chosen = d;
          }
        });
        if (chosen !== cop.dir) {
          cop.x = cx;
          cop.y = cy;
          cop.dir = chosen;
        }
      }
    }

    cop.x += cop.dir.x * speed;
    cop.y += cop.dir.y * speed;

    if (cop.x < -TILE / 2) cop.x = COLS * TILE + TILE / 2;
    else if (cop.x > COLS * TILE + TILE / 2) cop.x = -TILE / 2;

    if (cop.state === 'ACTIVE' && targetGang && Math.hypot(cop.x - targetGang.x, cop.y - targetGang.y) < 20) {
      targetGang.wrecked = true;
      addScore(250, targetGang.x, targetGang.y - 14, '#38bdf8');
      addPopup('COP TAKEDOWN!', targetGang.x, targetGang.y - 28, '#38bdf8');
      playTone(180, 0.22, 'square', 640, 0.12);
    }
  });
}

// Fixed 60 Hz Simulation Step
let animTick = 0;

function update() {
  animTick++;

  floatingPopups.forEach((p) => {
    p.y -= 0.5;
    p.timer--;
  });
  floatingPopups = floatingPopups.filter((p) => p.timer > 0);

  skidMarks.forEach((s) => {
    s.alpha -= 0.007;
  });
  skidMarks = skidMarks.filter((s) => s.alpha > 0);

  if (gameState === 'STAGE_CLEAR') {
    stateTimer--;
    if (stateTimer <= 0) {
      startNextHeat();
    }
    updateContinuousAudio();
    return;
  }

  if (gameState === 'READY') {
    stateTimer--;
    if (stateTimer <= 0) {
      gameState = 'PLAYING';
    }
    updateContinuousAudio();
    return;
  }

  if (gameState === 'FINAL_HEAT' && window.finalHeat && window.finalHeat.state.active) {
    window.finalHeat.update(1 / 60);
    if (typeof updateContinuousAudio === 'function') {
      updateContinuousAudio();
    }
    return;
  }

  if (gameState === 'WRECKED') {
    stateTimer--;
    if (stateTimer <= 0) {
      if (carsLeft <= 0) {
        gameState = 'GAMEOVER';
        if (overlayTitle) overlayTitle.textContent = 'BUSTED!';
        if (overlaySub) overlaySub.textContent = `FINAL SCORE: ${formatScore(score)} - TAP TO RETRY`;
        if (overlay) overlay.classList.remove('hidden');
      } else {
        resetPositions();
        gameState = 'READY';
        stateTimer = 80;
      }
    }
    updateContinuousAudio();
    return;
  }

  if (gameState !== 'PLAYING') {
    if (gameState === 'START' && typeof demoAI !== 'undefined' && demoAI.active) {
      updatePlayer();
    }
    updateContinuousAudio();
    return;
  }

  if (nosTimer > 0) {
    nosTimer--;
  }

  if (bonusItem.active) {
    bonusItem.timer--;
    if (bonusItem.timer <= 0) {
      bonusItem.active = false;
    }
  }

  updatePlayer();
  updateGasStations();
  if (gameState === 'PLAYING') {
    updateGangsters();
    updatePoliceAllies();
  }
  updateContinuousAudio();
}

// Rendering
function drawMap() {
  ctx.fillStyle = '#090c12';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const sector = heat % 3;
  const blockFill = sector === 0 ? '#1e1b24' : (sector === 2 ? '#1b2030' : '#182234');
  const curbStroke = sector === 0 ? '#ef4444' : (sector === 2 ? '#ffbe0b' : '#3a86ff');

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const cell = map[r][c];
      const x = c * TILE;
      const y = r * TILE;

      if (cell === '#') {
        ctx.fillStyle = blockFill;
        ctx.fillRect(x, y, TILE, TILE);
        ctx.strokeStyle = curbStroke;
        ctx.lineWidth = 2;

        if (getTile(c, r - 1) !== '#') {
          ctx.beginPath(); ctx.moveTo(x, y + 1); ctx.lineTo(x + TILE, y + 1); ctx.stroke();
        }
        if (getTile(c, r + 1) !== '#') {
          ctx.beginPath(); ctx.moveTo(x, y + TILE - 1); ctx.lineTo(x + TILE, y + TILE - 1); ctx.stroke();
        }
        if (getTile(c - 1, r) !== '#') {
          ctx.beginPath(); ctx.moveTo(x + 1, y); ctx.lineTo(x + 1, y + TILE); ctx.stroke();
        }
        if (getTile(c + 1, r) !== '#') {
          ctx.beginPath(); ctx.moveTo(x + TILE - 1, y); ctx.lineTo(x + TILE - 1, y + TILE); ctx.stroke();
        }
      } else if (cell === '=') {
        ctx.fillStyle = '#ff0055';
        ctx.fillRect(x, y + 14, TILE, 6);
      } else if (cell === 'P') {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(x, y + 14, TILE, 6);
      } else if (cell === '.') {
        ctx.fillStyle = '#2ec4b6';
        ctx.fillRect(x + 13, y + 13, 8, 8);
      } else if (cell === 'o') {
        const pulse = Math.sin(animTick * 0.18) * 2;
        ctx.fillStyle = '#00f5d4';
        ctx.beginPath();
        ctx.arc(x + TILE / 2, y + TILE / 2, 9 + pulse * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x + 15, y + 10, 4, 5);
      } else if (cell === 'b') {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(x + 8, y + 8, 18, 18);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(x + 11, y + 11, 5, 5);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x + 18, y + 11, 5, 5);
      }
    }
  }

  ctx.fillStyle = 'rgba(148, 163, 184, 0.32)';
  ctx.font = 'bold 9px Courier New';
  ctx.textAlign = 'center';
  ctx.fillText('GANG DEN', 6.5 * TILE, 5.8 * TILE);
  ctx.fillText('PRECINCT', 6.5 * TILE, 10.8 * TILE);
}

function drawGasStations() {
  gasStations.forEach((gs) => {
    ctx.save();
    ctx.translate(gs.x, gs.y);

    ctx.fillStyle = gs.active ? 'rgba(255, 190, 11, 0.25)' : 'rgba(100, 116, 139, 0.14)';
    ctx.strokeStyle = gs.active ? '#ffbe0b' : '#475569';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-15, -15, 30, 30, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = gs.active ? '#ffbe0b' : '#64748b';
    ctx.font = 'bold 10px Courier New';
    ctx.textAlign = 'center';
    ctx.fillText(gs.active ? 'GAS' : 'USED', 0, 4);

    ctx.restore();
  });
}

function drawBonusDrop() {
  if (!bonusItem.active) return;
  const bob = Math.sin(animTick * 0.2) * 3;
  const x = bonusItem.x;
  const y = bonusItem.y + bob;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1.35, 1.35);

  if (bonusItem.kind === 'civilian') {
    const ringRadius = 11 + Math.sin(animTick * 0.2) * 2.5;
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.65)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, ringRadius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.arc(0, -5, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-3.5, -1, 7, 8);
    const wave = Math.sin(animTick * 0.35) * 3.5;
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-3.5, 0);
    ctx.lineTo(-9, -4 + wave);
    ctx.moveTo(3.5, 0);
    ctx.lineTo(9, -4 - wave);
    ctx.stroke();
  } else if (bonusItem.kind === 'extraLife') {
    ctx.fillStyle = '#00f5d4';
    ctx.fillRect(-10, -6, 20, 12);
    ctx.fillStyle = '#090c12';
    ctx.font = 'bold 9px Courier New';
    ctx.textAlign = 'center';
    ctx.fillText('1UP', 0, 3);
  } else {
    ctx.fillStyle = '#ffbe0b';
    ctx.fillRect(-10, -7, 20, 14);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(-10, -7, 20, 14);
    ctx.fillStyle = '#090c12';
    ctx.fillRect(-3, -10, 6, 3);
  }

  ctx.restore();
}

function drawMuscleCar() {
  if (gameState === 'WRECKED' && Math.floor(animTick / 4) % 2 === 0) return;

  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.dir.angle);
  ctx.scale(1.48, 1.48);

  const beamGrad = ctx.createLinearGradient(11, 0, 44, 0);
  beamGrad.addColorStop(0, 'rgba(255, 243, 176, 0.42)');
  beamGrad.addColorStop(1, 'rgba(255, 243, 176, 0)');
  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(11, -6);
  ctx.lineTo(44, -15);
  ctx.lineTo(44, 15);
  ctx.lineTo(11, 6);
  ctx.closePath();
  ctx.fill();

  if (nosTimer > 0) {
    const flameLen = 8 + (animTick % 4) * 3.5;
    ctx.fillStyle = '#00f5d4';
    ctx.beginPath();
    ctx.moveTo(-11, -4.5);
    ctx.lineTo(-11 - flameLen, -2.5);
    ctx.lineTo(-11, -1);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-11, 1);
    ctx.lineTo(-11 - flameLen, 2.5);
    ctx.lineTo(-11, 4.5);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = '#05070a';
  ctx.fillRect(3, -8.5, 5.5, 17);
  ctx.fillRect(-8.5, -9, 6, 18);

  ctx.fillStyle = nosTimer > 0 ? '#ff9f1c' : '#ff7b00';
  ctx.strokeStyle = '#ffb703';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(11.5, -6.5);
  ctx.lineTo(9.5, -7.5);
  ctx.lineTo(2.5, -7.5);
  ctx.lineTo(0, -6.5);
  ctx.lineTo(-6, -8);
  ctx.lineTo(-11.5, -7.5);
  ctx.lineTo(-11.5, 7.5);
  ctx.lineTo(-6, 8);
  ctx.lineTo(0, 6.5);
  ctx.lineTo(2.5, 7.5);
  ctx.lineTo(9.5, 7.5);
  ctx.lineTo(11.5, 6.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(10.8, -6.2, 1.4, 12.4);
  ctx.fillStyle = '#0b0f17';
  ctx.fillRect(9.5, -5.8, 1.5, 11.6);
  ctx.fillStyle = '#fff3b0';
  ctx.fillRect(9.8, -5.3, 1.2, 1.5);
  ctx.fillRect(9.8, -3.2, 1.2, 1.5);
  ctx.fillRect(9.8, 1.7, 1.2, 1.5);
  ctx.fillRect(9.8, 3.8, 1.2, 1.5);

  ctx.fillStyle = '#141923';
  ctx.fillRect(3, -4.8, 6.2, 9.6);
  ctx.fillStyle = '#273244';
  ctx.fillRect(4, -3.4, 4.2, 2.2);
  ctx.fillRect(4, 1.2, 4.2, 2.2);
  ctx.fillStyle = '#ff0055';
  ctx.fillRect(7.4, -3.1, 0.8, 1.6);
  ctx.fillRect(7.4, 1.5, 0.8, 1.6);

  ctx.fillStyle = '#90e0ef';
  ctx.beginPath();
  ctx.moveTo(2.8, -5.4);
  ctx.lineTo(2.8, 5.4);
  ctx.lineTo(0.4, 4.5);
  ctx.lineTo(0.4, -4.5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-7.5, -4.6, 3.2, 9.2);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-7.1, -4.3, 0.7, 8.6);
  ctx.fillRect(-5.9, -4.3, 0.7, 8.6);
  ctx.fillRect(-4.7, -4.3, 0.7, 8.6);

  ctx.fillStyle = '#111827';
  ctx.fillRect(-10.3, -7.5, 1.5, 15);
  ctx.fillStyle = '#ff0055';
  ctx.fillRect(-11.3, -6.2, 1.1, 5.2);
  ctx.fillRect(-11.3, 1.0, 1.1, 5.2);

  ctx.restore();
}

function drawGangsterCar(gangster) {
  ctx.save();
  ctx.translate(gangster.x, gangster.y);
  ctx.scale(1.44, 1.44);

  const vulnerable = nosTimer > 0 && !gangster.wrecked;
  const flashingEnd = vulnerable && nosTimer < 140 && Math.floor(nosTimer / 8) % 2 === 0;

  if (gangster.wrecked) {
    ctx.fillStyle = '#475569';
    ctx.fillRect(-9, -6, 18, 12);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-3, -3, 6, 6);
    ctx.restore();
    return;
  }

  ctx.rotate(gangster.dir.angle);

  ctx.fillStyle = '#05070a';
  ctx.fillRect(-8, -8, 5.5, 16);
  ctx.fillRect(3, -8, 5.5, 16);

  ctx.fillStyle = vulnerable ? (flashingEnd ? '#ffffff' : '#2563eb') : gangster.bodyColor;
  ctx.strokeStyle = vulnerable ? '#93c5fd' : gangster.accentColor;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.roundRect(-11, -7, 22, 14, 3);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = vulnerable ? '#bfdbfe' : gangster.skullColor;
  ctx.beginPath();
  ctx.arc(1, 0, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-1, 2.5, 4, 2.2);

  ctx.fillStyle = '#090c12';
  ctx.fillRect(1.5, -2.2, 1.4, 1.6);
  ctx.fillRect(1.5, 0.6, 1.4, 1.6);

  if (!vulnerable) {
    ctx.fillStyle = gangster.accentColor;
    ctx.fillRect(9.5, -4.5, 1.5, 9);
  }

  ctx.restore();
}

function drawPoliceAlly(cop) {
  if (cop.state === 'STANDBY') return;

  ctx.save();
  ctx.translate(cop.x, cop.y);
  ctx.rotate(cop.dir.angle);
  ctx.scale(1.44, 1.44);

  ctx.fillStyle = '#05070a';
  ctx.fillRect(-8, -8, 5.5, 16);
  ctx.fillRect(3, -8, 5.5, 16);

  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.roundRect(-10.5, -6.8, 21, 13.6, 2.5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-10.5, -6.8, 6.5, 13.6);
  ctx.fillRect(4.5, -6.8, 6, 13.6);

  const flash = Math.floor(animTick / 5) % 2 === 0;
  ctx.fillStyle = flash ? '#ef4444' : '#38bdf8';
  ctx.fillRect(-2, -5.5, 4, 5);
  ctx.fillStyle = flash ? '#38bdf8' : '#ef4444';
  ctx.fillRect(-2, 0.5, 4, 5);

  ctx.restore();
}

function draw() {
  const fh = window.finalHeat;
  const fhPhase = fh && fh.state ? fh.state.phase : null;
  const inHighScoreFlow =
    fhPhase === 'NAME_ENTRY' ||
    fhPhase === 'HIGH_SCORES' ||
    fhPhase === 'PODIUM';

  if (fh && fh.state && fh.state.active && (gameState === 'FINAL_HEAT' || inHighScoreFlow)) {
    fh.draw(ctx, canvas);
    return;
  }

  drawMap();

  skidMarks.forEach((s) => {
    ctx.fillStyle = `rgba(30, 41, 59, ${s.alpha})`;
    ctx.fillRect(s.x - 4, s.y - 4, 8, 8);
  });

  drawBonusDrop();
  drawGasStations();
  drawMuscleCar();
  gangsters.forEach(drawGangsterCar);
  policeAllies.forEach(drawPoliceAlly);

  floatingPopups.forEach((p) => {
    ctx.fillStyle = p.color;
    ctx.font = 'bold 14px Courier New';
    ctx.textAlign = 'center';
    ctx.fillText(p.text, p.x, p.y);
  });

  if (gameState === 'READY') {
    const sector = heat % 3;
    const sectorLabel = sector === 0
      ? 'STOCK CAR SPEEDWAY'
      : (sector === 2 ? 'HIGHWAY OVERPASS' : 'DOWNTOWN GRID');
    ctx.fillStyle = '#ffbe0b';
    ctx.font = 'bold 18px Courier New';
    ctx.textAlign = 'center';
    ctx.fillText(`HEAT ${heat} - ${sectorLabel}`, canvas.width / 2, 7.5 * TILE);
  }
}

// 60 Hz Fixed-Timestep Loop with Safe Guard
const FIXED_STEP_MS = 1000 / 60;
let lastFrameTime = performance.now();
let accumulator = 0;
let rafId = null;

function loop() {
  try {
    const now = performance.now();
    const delta = Math.min(now - lastFrameTime, 50);
    lastFrameTime = now;
    accumulator += delta;

    while (accumulator >= FIXED_STEP_MS) {
      update();
      accumulator -= FIXED_STEP_MS;
    }

    draw();
  } catch (err) {
    console.error('V8 Getaway loop error:', err);
  }
  rafId = requestAnimationFrame(loop);
}

function startDemoOnLoad() {
  if (typeof demoAI === 'undefined' || !demoAI) return;
  if (typeof demoAI.enable === 'function') {
    demoAI.enable();
  } else {
    demoAI.active = true;
    if (typeof demoAI.reset === 'function') {
      demoAI.reset();
    }
  }
}

buildMap();
updateHUD();
startDemoOnLoad();
if (rafId !== null) cancelAnimationFrame(rafId);
lastFrameTime = performance.now();
  if (window.V8AutopilotBooster && typeof window.V8AutopilotBooster.draw === "function") { window.V8AutopilotBooster.draw(ctx); }
rafId = requestAnimationFrame(loop);
