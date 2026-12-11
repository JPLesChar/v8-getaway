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

// Grid Constants (28 cols x 31 rows @ 16px = 448 x 496)
const TILE = 16;
const COLS = 28;
const ROWS = 31;

// Tile Legend:
// '#' = City Block / Highway Overpass Barrier
// '.' = Stolen Cash Stack
// 'o' = NOS Canister
// ' ' = Open Road / Tunnel
// '=' = Precinct Garage Gate
const MAPS = {
  downtown: [
    "############################",
    "#............##............#",
    "#.####.#####.##.#####.####.#",
    "#o####.#####.##.#####.####o#",
    "#.####.#####.##.#####.####.#",
    "#..........................#",
    "#.####.##.########.##.####.#",
    "#.####.##.########.##.####.#",
    "#......##....##....##......#",
    "######.##### ## #####.######",
    "     #.##### ## #####.#     ",
    "     #.##          ##.#     ",
    "     #.## ###==### ##.#     ",
    "######.## #      # ##.######",
    "      .   #      #   .      ",
    "######.## #      # ##.######",
    "     #.## ######## ##.#     ",
    "     #.##          ##.#     ",
    "     #.## ######## ##.#     ",
    "######.## ######## ##.######",
    "#............##............#",
    "#.####.#####.##.#####.####.#",
    "#.####.#####.##.#####.####.#",
    "#o..##.......  .......##..o#",
    "###.##.##.########.##.##.###",
    "###.##.##.########.##.##.###",
    "#......##....##....##......#",
    "#.##########.##.##########.#",
    "#.##########.##.##########.#",
    "#..........................#",
    "############################"
  ],
  overpass: [
    "############################",
    "#.....##............##.....#",
    "#.###.##.##########.##.###.#",
    "#o###....####  ####....###o#",
    "#.###.####..####..####.###.#",
    "#......##....##....##......#",
    "####..####.######.####..####",
    "####..####.######.####..####",
    "#.....##............##.....#",
    "######.##### ## #####.######",
    "     #.##### ## #####.#     ",
    "     #.##          ##.#     ",
    "     #.## ###==### ##.#     ",
    "######.## #      # ##.######",
    "      .   #      #   .      ",
    "######.## #      # ##.######",
    "     #.## ######## ##.#     ",
    "     #.##          ##.#     ",
    "     #.## ######## ##.#     ",
    "######.## ######## ##.######",
    "#............##............#",
    "#.######.##########.######.#",
    "#.######.##########.######.#",
    "#o...##......  ......##...o#",
    "##.#.##.############.##.#.##",
    "##.#.##.############.##.#.##",
    "#....##......##......##....#",
    "#.##########.##.##########.#",
    "#.##########.##.##########.#",
    "#..........................#",
    "############################"
  ]
};

function getActiveTemplate() {
  return heat % 2 === 0 ? MAPS.overpass : MAPS.downtown;
}

// Web Audio Retro Synthesizer (SFX + Continuous Engine Rumble + Proximity Siren)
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
  btnMute.textContent = isMuted ? 'SOUND: OFF' : 'SOUND: ON';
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
  const engineOsc = ctx.createOscillator();
  const engineFilter = ctx.createBiquadFilter();
  const engineGain = ctx.createGain();

  engineOsc.type = 'sawtooth';
  engineOsc.frequency.value = 42;

  engineFilter.type = 'lowpass';
  engineFilter.frequency.value = 135;

  engineGain.gain.value = 0.0001;

  engineOsc.connect(engineFilter);
  engineFilter.connect(engineGain);
  engineGain.connect(ctx.destination);
  engineOsc.start();

  const sirenOsc = ctx.createOscillator();
  const sirenGain = ctx.createGain();

  sirenOsc.type = 'triangle';
  sirenOsc.frequency.value = 620;
  sirenGain.gain.value = 0.0001;

  sirenOsc.connect(sirenGain);
  sirenGain.connect(ctx.destination);
  sirenOsc.start();

  noiseBuffer = createNoiseBuffer(ctx);

  synth.engineOsc = engineOsc;
  synth.engineFilter = engineFilter;
  synth.engineGain = engineGain;
  synth.sirenOsc = sirenOsc;
  synth.sirenGain = sirenGain;
  synth.ready = true;
}

function silenceContinuousLoops() {
  if (!synth.ready || !audioCtx) return;
  const now = audioCtx.currentTime;
  synth.engineGain.gain.setTargetAtTime(0.0001, now, 0.05);
  synth.sirenGain.gain.setTargetAtTime(0.0001, now, 0.05);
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

btnMute.addEventListener('click', (e) => {
  e.stopPropagation();
  toggleMute();
});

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
  const peak = Math.min(0.05, 0.025 * intensity);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(peak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.12);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(audioCtx.destination);

  src.start(now);
  src.stop(now + 0.13);
}

function updateContinuousAudio() {
  if (!synth.ready || !audioCtx || isMuted || audioCtx.state !== 'running') return;
  if (gameState !== 'PLAYING') {
    silenceContinuousLoops();
    return;
  }

  const now = audioCtx.currentTime;

  const basePitch = 40 + (heat - 1) * 2.5 + (nosTimer > 0 ? 18 : 6);
  const rumblePulse = Math.sin(animTick * 0.45) * 2.2;
  synth.engineOsc.frequency.setTargetAtTime(Math.max(32, basePitch + rumblePulse), now, 0.04);
  synth.engineFilter.frequency.setTargetAtTime(nosTimer > 0 ? 195 : 135, now, 0.05);
  synth.engineGain.gain.setTargetAtTime(nosTimer > 0 ? 0.028 : 0.018, now, 0.06);

  let closestDistTiles = Infinity;
  for (let i = 0; i < cruisers.length; i++) {
    const c = cruisers[i];
    if (c.inGarage || c.wrecked) continue;
    const dist = Math.hypot(player.x - c.x, player.y - c.y) / TILE;
    if (dist < closestDistTiles) {
      closestDistTiles = dist;
    }
  }

  const maxSirenRange = 9;
  if (closestDistTiles < maxSirenRange) {
    const proximity = Math.max(0, Math.min(1, 1 - (closestDistTiles - 1.5) / (maxSirenRange - 1.5)));
    const wailRate = nosTimer > 0 ? 0.07 : 0.11;
    synth.sirenPhase += wailRate;
    const wailFreq = 610 + Math.sin(synth.sirenPhase) * 165;
    const targetSirenGain = proximity * (nosTimer > 0 ? 0.016 : 0.032);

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
let gameState = 'START'; // START, READY, PLAYING, STAGE_CLEAR, WRECKED, GAMEOVER
let stateTimer = 0;
let score = 0;
let highScore = parseInt(localStorage.getItem('muscle_heist_high'), 10) || 0;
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

// Bonus Contraband Drop
let contraband = {
  active: false,
  x: 14 * TILE,
  y: 17.5 * TILE,
  timer: 0,
  spawnedFirst: false,
  spawnedSecond: false,
  points: 300
};

// Player Muscle Car (1970s Widebody Coupe)
const player = {
  x: 14 * TILE,
  y: 23.5 * TILE,
  dir: DIRS.LEFT,
  nextDir: DIRS.LEFT,
  speed: 1.85,
  flameTick: 0
};

// 4 Highway Patrol Units
function createPatrolUnits() {
  return [
    {
      id: 'interceptor',
      name: 'INTERCEPTOR',
      bodyColor: '#d90429',
      stripeColor: '#ffffff',
      scatterTarget: { c: 25, r: 1 },
      x: 14 * TILE,
      y: 11.5 * TILE,
      dir: DIRS.LEFT,
      inGarage: false,
      releaseDelay: 0,
      wrecked: false
    },
    {
      id: 'ambusher',
      name: 'AMBUSHER',
      bodyColor: '#1d4ed8',
      stripeColor: '#ffbe0b',
      scatterTarget: { c: 2, r: 1 },
      x: 14 * TILE,
      y: 14.5 * TILE,
      dir: DIRS.UP,
      inGarage: true,
      releaseDelay: 120,
      wrecked: false
    },
    {
      id: 'flanker',
      name: 'FLANKER',
      bodyColor: '#1f242d',
      stripeColor: '#cbd5e1',
      scatterTarget: { c: 26, r: 29 },
      x: 12.5 * TILE,
      y: 14.5 * TILE,
      dir: DIRS.UP,
      inGarage: true,
      releaseDelay: 270,
      wrecked: false
    },
    {
      id: 'sheriff',
      name: 'COUNTY',
      bodyColor: '#15803d',
      stripeColor: '#fef08a',
      scatterTarget: { c: 1, r: 29 },
      x: 15.5 * TILE,
      y: 14.5 * TILE,
      dir: DIRS.UP,
      inGarage: true,
      releaseDelay: 420,
      wrecked: false
    }
  ];
}

let cruisers = createPatrolUnits();

function formatScore(num) {
  return num.toString().padStart(5, '0');
}

function updateHUD() {
  scoreEl.textContent = formatScore(score);
  highScoreEl.textContent = formatScore(highScore);
  heatEl.textContent = heat;
  carsEl.textContent = Math.max(0, carsLeft);
}

function addScore(pts, popupX = null, popupY = null) {
  score += pts;
  if (score > highScore) {
    highScore = score;
    localStorage.setItem('muscle_heist_high', highScore);
  }
  if (!extraCarAwarded && score >= 10000) {
    extraCarAwarded = true;
    carsLeft++;
    addPopup('1UP!', player.x, player.y - 12, '#00f5d4');
    playTone(523, 0.12, 'square', 1046);
  }
  if (popupX !== null && popupY !== null) {
    addPopup(`+${pts}`, popupX, popupY, '#ffbe0b');
  }
  updateHUD();
}

function addPopup(text, x, y, color = '#ffffff') {
  floatingPopups.push({ text, x, y, color, timer: 50 });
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
  player.x = 14 * TILE;
  player.y = 23.5 * TILE;
  player.dir = DIRS.LEFT;
  player.nextDir = DIRS.LEFT;
  player.speed = Math.min(2.2, 1.82 + (heat - 1) * 0.05);

  cruisers = createPatrolUnits();
  nosTimer = 0;
  ramCombo = 0;
  modeTimer = 0;
  isChaseMode = false;
  skidMarks = [];
}

function startNewGame() {
  initAudio();
  score = 0;
  heat = 1;
  carsLeft = 3;
  extraCarAwarded = false;
  contraband.active = false;
  contraband.spawnedFirst = false;
  contraband.spawnedSecond = false;
  buildMap();
  resetPositions();
  updateHUD();
  overlay.classList.add('hidden');
  gameState = 'READY';
  stateTimer = 90;
  playTone(220, 0.18, 'sawtooth', 440);
}

function startNextHeat() {
  heat++;
  contraband.active = false;
  contraband.spawnedFirst = false;
  contraband.spawnedSecond = false;
  buildMap();
  resetPositions();
  updateHUD();
  gameState = 'READY';
  stateTimer = 90;
  playTone(330, 0.22, 'square', 660);
}

// Tile & Navigation Helpers
function getTile(c, r) {
  if (r < 0 || r >= ROWS) return '#';
  if (r === 14 && (c < 0 || c >= COLS)) return ' ';
  if (c < 0 || c >= COLS) return '#';
  return map[r][c];
}

function isWalkable(c, r, allowGarageGate = false) {
  const t = getTile(c, r);
  if (t === '#') return false;
  if (t === '=' && !allowGarageGate) return false;
  return true;
}

function tileCenterX(c) {
  return (c + 0.5) * TILE;
}

function tileCenterY(r) {
  return (r + 0.5) * TILE;
}

function isOpposite(d1, d2) {
  return d1.x !== 0 && d1.x === -d2.x || d1.y !== 0 && d1.y === -d2.y;
}

function steerPlayer(dir) {
  initAudio();
  if (gameState === 'START' || gameState === 'GAMEOVER') {
    startNewGame();
    return;
  }
  player.nextDir = dir;
}

// Input Listeners (Keyboard, Touch Buttons, Swipe)
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyM' || e.code === 'KeyS') {
    toggleMute();
    return;
  }
  if (e.code === 'Space') {
    if (gameState === 'START' || gameState === 'GAMEOVER') {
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

overlay.addEventListener('click', () => {
  if (gameState === 'START' || gameState === 'GAMEOVER') {
    startNewGame();
  }
});

function bindTouchBtn(id, dir) {
  const btn = document.getElementById(id);
  if (!btn) return;
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    initAudio();
    steerPlayer(dir);
  });
}

bindTouchBtn('btn-up', DIRS.UP);
bindTouchBtn('btn-down', DIRS.DOWN);
bindTouchBtn('btn-left', DIRS.LEFT);
bindTouchBtn('btn-right', DIRS.RIGHT);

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
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
  if (Math.abs(dx) > Math.abs(dy)) {
    steerPlayer(dx > 0 ? DIRS.RIGHT : DIRS.LEFT);
  } else {
    steerPlayer(dy > 0 ? DIRS.DOWN : DIRS.UP);
  }
}, { passive: true });

// Player Movement & Pickup Logic
function updatePlayer() {
  const col = Math.floor(player.x / TILE);
  const row = Math.floor(player.y / TILE);
  const cx = tileCenterX(col);
  const cy = tileCenterY(row);

  if (isOpposite(player.dir, player.nextDir)) {
    player.dir = player.nextDir;
    skidMarks.push({ x: player.x, y: player.y, alpha: 0.55 });
    playTireScreech(1.1);
  }

  const distToCenter = Math.hypot(player.x - cx, player.y - cy);
  if (player.nextDir !== player.dir && distToCenter <= 3.5) {
    const targetC = col + player.nextDir.x;
    const targetR = row + player.nextDir.y;
    if (isWalkable(targetC, targetR, false)) {
      player.x = cx;
      player.y = cy;
      player.dir = player.nextDir;
      skidMarks.push({ x: cx, y: cy, alpha: 0.45 });
      playTireScreech(0.85);
    }
  }

  const activeSpeed = nosTimer > 0 ? player.speed * 1.16 : player.speed;
  let
