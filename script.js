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
  let nextX = player.x + player.dir.x * activeSpeed;
  let nextY = player.y + player.dir.y * activeSpeed;

  if (player.dir.x !== 0) {
    nextY += (cy - nextY) * 0.35;
  } else if (player.dir.y !== 0) {
    nextX += (cx - nextX) * 0.35;
  }

  const aheadC = col + player.dir.x;
  const aheadR = row + player.dir.y;
  if (!isWalkable(aheadC, aheadR, false)) {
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

  if (nosTimer > 0 && Math.random() < 0.45) {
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
      nosTimer = Math.max(180, 450 - (heat - 1) * 45);
      ramCombo = 0;
      addScore(50, player.x, player.y - 8);
      addPopup('NOS BOOST!', player.x, player.y - 20, '#00f5d4');
      playTone(190, 0.35, 'sawtooth', 760, 0.12);
    }

    if ((lootCollected === 70 && !contraband.spawnedFirst) ||
      (lootCollected === 170 && !contraband.spawnedSecond)) {
      if (lootCollected === 70) contraband.spawnedFirst = true;
      else contraband.spawnedSecond = true;
      contraband.active = true;
      contraband.timer = 540;
      contraband.points = 300 * Math.min(heat, 5);
    }

    if (contraband.active && Math.hypot(player.x - contraband.x, player.y - contraband.y) < 12) {
      contraband.active = false;
      addScore(contraband.points, contraband.x, contraband.y - 8);
      playTone(440, 0.25, 'square', 1180, 0.11);
    }

    if (lootCollected >= totalLoot) {
      gameState = 'STAGE_CLEAR';
      stateTimer = 110;
      addPopup(`HEAT ${heat} CLEARED!`, canvas.width / 2, canvas.height / 2, '#00f5d4');
      playTone(330, 0.45, 'square', 990, 0.12);
    }
  }
}

// Highway Patrol AI & Movement
function getCruiserTarget(cruiser) {
  if (cruiser.wrecked) {
    return { c: 14, r: 14 };
  }
  if (!isChaseMode) {
    return cruiser.scatterTarget;
  }

  const pCol = Math.floor(player.x / TILE);
  const pRow = Math.floor(player.y / TILE);

  if (cruiser.id === 'interceptor') {
    return { c: pCol, r: pRow };
  }

  if (cruiser.id === 'ambusher') {
    return {
      c: pCol + player.dir.x * 4,
      r: pRow + player.dir.y * 4
    };
  }

  if (cruiser.id === 'flanker') {
    const leadC = pCol + player.dir.x * 2;
    const leadR = pRow + player.dir.y * 2;
    const red = cruisers[0];
    const rCol = Math.floor(red.x / TILE);
    const rRow = Math.floor(red.y / TILE);
    return {
      c: leadC + (leadC - rCol),
      r: leadR + (leadR - rRow)
    };
  }

  const dist = Math.hypot(pCol - Math.floor(cruiser.x / TILE), pRow - Math.floor(cruiser.y / TILE));
  if (dist > 6) {
    return { c: pCol, r: pRow };
  }
  return cruiser.scatterTarget;
}

function updateCruisers() {
  modeTimer++;
  const cyclePos = modeTimer % 1200;
  isChaseMode = cyclePos > 300;

  const baseSpeed = Math.min(2.05, 1.62 + (heat - 1) * 0.06);
  const elroyBoost = (totalLoot - lootCollected <= 20) ? 0.16 : 0;

  cruisers.forEach((cruiser) => {
    if (cruiser.inGarage) {
      if (cruiser.releaseDelay > 0) {
        cruiser.releaseDelay--;
        cruiser.y = 14.5 * TILE + Math.sin(cruiser.releaseDelay * 0.15) * 3;
        return;
      }
      const exitX = 14 * TILE;
      const exitY = 11.5 * TILE;
      cruiser.x += Math.sign(exitX - cruiser.x) * Math.min(1.4, Math.abs(exitX - cruiser.x));
      if (Math.abs(cruiser.x - exitX) < 1) {
        cruiser.x = exitX;
        cruiser.y -= 1.4;
        if (cruiser.y <= exitY) {
          cruiser.y = exitY;
          cruiser.inGarage = false;
          cruiser.dir = DIRS.LEFT;
        }
      }
      return;
    }

    if (cruiser.wrecked && Math.hypot(cruiser.x - 14 * TILE, cruiser.y - 14.5 * TILE) < 10) {
      cruiser.wrecked = false;
      cruiser.inGarage = true;
      cruiser.releaseDelay = 60;
      cruiser.x = 14 * TILE;
      cruiser.y = 14.5 * TILE;
      return;
    }

    const col = Math.floor(cruiser.x / TILE);
    const row = Math.floor(cruiser.y / TILE);
    const cx = tileCenterX(col);
    const cy = tileCenterY(row);

    const inTunnel = (row === 14 && (col <= 4 || col >= 23));
    let speed = baseSpeed;
    if (cruiser.id === 'interceptor') speed += elroyBoost;
    if (cruiser.wrecked) speed = 3.1;
    else if (nosTimer > 0) speed *= 0.62;
    else if (inTunnel) speed *= 0.55;

    if (Math.hypot(cruiser.x - cx, cruiser.y - cy) <= speed * 0.65) {
      const candidates = [DIRS.UP, DIRS.LEFT, DIRS.DOWN, DIRS.RIGHT].filter((d) => {
        if (isOpposite(d, cruiser.dir)) return false;
        return isWalkable(col + d.x, row + d.y, cruiser.wrecked);
      });

      if (candidates.length > 0) {
        let chosen = candidates[0];
        if (nosTimer > 0 && !cruiser.wrecked) {
          chosen = candidates[Math.floor(Math.random() * candidates.length)];
        } else {
          const target = getCruiserTarget(cruiser);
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
        if (chosen !== cruiser.dir) {
          cruiser.x = cx;
          cruiser.y = cy;
          cruiser.dir = chosen;
        }
      } else {
        const rev = [DIRS.UP, DIRS.DOWN, DIRS.LEFT, DIRS.RIGHT].find((d) =>
          isWalkable(col + d.x, row + d.y, cruiser.wrecked)
        );
        if (rev) cruiser.dir = rev;
      }
    }

    cruiser.x += cruiser.dir.x * speed;
    cruiser.y += cruiser.dir.y * speed;

    if (cruiser.x < -TILE / 2) cruiser.x = COLS * TILE + TILE / 2;
    else if (cruiser.x > COLS * TILE + TILE / 2) cruiser.x = -TILE / 2;

    if (!cruiser.wrecked && Math.hypot(player.x - cruiser.x, player.y - cruiser.y) < 11) {
      if (nosTimer > 0) {
        cruiser.wrecked = true;
        ramCombo++;
        const bonus = 200 * Math.pow(2, ramCombo - 1);
        addScore(bonus, cruiser.x, cruiser.y - 10);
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

// Fixed 60 Hz Simulation Step
let animTick = 0;

function update() {
  animTick++;

  floatingPopups.forEach((p) => {
    p.y -= 0.45;
    p.timer--;
  });
  floatingPopups = floatingPopups.filter((p) => p.timer > 0);

  skidMarks.forEach((s) => {
    s.alpha -= 0.008;
  });
  skidMarks = skidMarks.filter((s) => s.alpha > 0);

  if (gameState === 'READY') {
    stateTimer--;
    if (stateTimer <= 0) {
      gameState = 'PLAYING';
    }
    updateContinuousAudio();
    return;
  }

  if (gameState === 'STAGE_CLEAR') {
    stateTimer--;
    if (stateTimer <= 0) {
      startNextHeat();
    }
    updateContinuousAudio();
    return;
  }

  if (gameState === 'WRECKED') {
    stateTimer--;
    if (stateTimer <= 0) {
      if (carsLeft <= 0) {
        gameState = 'GAMEOVER';
        overlayTitle.textContent = 'BUSTED!';
        overlaySub.textContent = `FINAL SCORE: ${formatScore(score)} - TAP TO RETRY`;
        overlay.classList.remove('hidden');
      } else {
        resetPositions();
        gameState = 'READY';
        stateTimer = 85;
      }
    }
    updateContinuousAudio();
    return;
  }

  if (gameState !== 'PLAYING') {
    updateContinuousAudio();
    return;
  }

  if (nosTimer > 0) {
    nosTimer--;
  }

  if (contraband.active) {
    contraband.timer--;
    if (contraband.timer <= 0) {
      contraband.active = false;
    }
  }

  updatePlayer();
  if (gameState === 'PLAYING') {
    updateCruisers();
  }
  updateContinuousAudio();
}

// Rendering
function drawMap() {
  ctx.fillStyle = '#090c12';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const isOverpass = heat % 2 === 0;
  const blockFill = isOverpass ? '#1b2030' : '#182234';
  const curbStroke = isOverpass ? '#ffbe0b' : '#3a86ff';

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const cell = map[r][c];
      const x = c * TILE;
      const y = r * TILE;

      if (cell === '#') {
        ctx.fillStyle = blockFill;
        ctx.fillRect(x, y, TILE, TILE);
        ctx.strokeStyle = curbStroke;
        ctx.lineWidth = 1.5;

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
        ctx.fillStyle = '#ff006e';
        ctx.fillRect(x, y + 6, TILE, 4);
      } else if (cell === '.') {
        ctx.fillStyle = '#2ec4b6';
        ctx.fillRect(x + 6, y + 6, 4, 4);
      } else if (cell === 'o') {
        const pulse = Math.sin(animTick * 0.18) * 1.5;
        ctx.fillStyle = '#00f5d4';
        ctx.beginPath();
        ctx.arc(x + TILE / 2, y + TILE / 2, 4.5 + pulse * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x + 7, y + 4, 2, 3);
      }
    }
  }

  ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.font = 'bold 8px Courier New';
  ctx.textAlign = 'center';
  ctx.fillText('PRECINCT', 14 * TILE, 14.8 * TILE);
}

function drawContraband() {
  if (!contraband.active) return;
  const bob = Math.sin(animTick * 0.2) * 2;
  const x = contraband.x;
  const y = contraband.y + bob;

  ctx.fillStyle = '#ffbe0b';
  ctx.fillRect(x - 6, y - 5, 12, 10);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 6, y - 5, 12, 10);
  ctx.fillStyle = '#090c12';
  ctx.fillRect(x - 2, y - 7, 4, 2);
}

function drawMuscleCar() {
  if (gameState === 'WRECKED' && Math.floor(animTick / 4) % 2 === 0) return;

  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.dir.angle);

  // Quad Headlight Beams
  const beamGrad = ctx.createLinearGradient(8, 0, 34, 0);
  beamGrad.addColorStop(0, 'rgba(255, 243, 176, 0.38)');
  beamGrad.addColorStop(1, 'rgba(255, 243, 176, 0)');
  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(8, -4.5);
  ctx.lineTo(34, -12);
  ctx.lineTo(34, 12);
  ctx.lineTo(8, 4.5);
  ctx.closePath();
  ctx.fill();

  // Twin Cyan NOS Exhaust Flames
  if (nosTimer > 0) {
    const flameLen = 6 + (animTick % 4) * 2.5;
    ctx.fillStyle = '#00f5d4';
    ctx.beginPath();
    ctx.moveTo(-8.5, -3.5);
    ctx.lineTo(-8.5 - flameLen, -2);
    ctx.lineTo(-8.5, -0.8);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-8.5, 0.8);
    ctx.lineTo(-8.5 - flameLen, 2);
    ctx.lineTo(-8.5, 3.5);
    ctx.closePath();
    ctx.fill();
  }

  // Wide Tires Tucked Under Flared Arches
  ctx.fillStyle = '#05070a';
  ctx.fillRect(2, -6.5, 4, 13);
  ctx.fillRect(-6.5, -6.8, 4.5, 13.6);

  // Sculpted 1970s Widebody Muscle Coupe Silhouette (Facing +X)
  ctx.fillStyle = nosTimer > 0 ? '#ff9f1c' : '#ff7b00';
  ctx.strokeStyle = '#ffb703';
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.moveTo(8.5, -4.8);   // Front right corner
  ctx.lineTo(7, -5.6);     // Front fender flare
  ctx.lineTo(2, -5.6);
  ctx.lineTo(0, -4.8);     // Tapered door waist
  ctx.lineTo(-4.5, -6);    // Rear quarter hip kick-up
  ctx.lineTo(-8.5, -5.6);  // Rear tail corner
  ctx.lineTo(-8.5, 5.6);
  ctx.lineTo(-4.5, 6);
  ctx.lineTo(0, 4.8);
  ctx.lineTo(2, 5.6);
  ctx.lineTo(7, 5.6);
  ctx.lineTo(8.5, 4.8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Front Chrome Bumper & Recessed Split Grille with Quad Headlights
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(8, -4.6, 1, 9.2);
  ctx.fillStyle = '#0b0f17';
  ctx.fillRect(7, -4.4, 1.2, 8.8);
  ctx.fillStyle = '#fff3b0';
  ctx.fillRect(7.2, -4, 0.9, 1.1);
  ctx.fillRect(7.2, -2.5, 0.9, 1.1);
  ctx.fillRect(7.2, 1.4, 0.9, 1.1);
  ctx.fillRect(7.2, 2.9, 0.9, 1.1);

  // Satin-Black Hood & Dual Scoop Intakes
  ctx.fillStyle = '#141923';
  ctx.fillRect(2.2, -3.5, 4.6, 7);
  ctx.fillStyle = '#273244';
  ctx.fillRect(3, -2.5, 3.2, 1.6);
  ctx.fillRect(3, 0.9, 3.2, 1.6);
  ctx.fillStyle = '#ff0055';
  ctx.fillRect(5.6, -2.3, 0.6, 1.2);
  ctx.fillRect(5.6, 1.1, 0.6, 1.2);

  // Raked Windshield
  ctx.fillStyle = '#90e0ef';
  ctx.beginPath();
  ctx.moveTo(2.1, -4);
  ctx.lineTo(2.1, 4);
  ctx.lineTo(0.3, 3.4);
  ctx.lineTo(0.3, -3.4);
  ctx.closePath();
  ctx.fill();

  // Rear Window Louvers
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-5.6, -3.4, 2.4, 6.8);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-5.3, -3.2, 0.5, 6.4);
  ctx.fillRect(-4.4, -3.2, 0.5, 6.4);
  ctx.fillRect(-3.5, -3.2, 0.5, 6.4);

  // Decklid Wing Spoiler & Full-Width Red Taillights
  ctx.fillStyle = '#111827';
  ctx.fillRect(-7.7, -5.6, 1.1, 11.2);
  ctx.fillStyle = '#ff0055';
  ctx.fillRect(-8.4, -4.6, 0.8, 3.8);
  ctx.fillRect(-8.4, 0.8, 0.8, 3.8);

  ctx.restore();
}


function drawCruiser(cruiser) {
  ctx.save();
  ctx.translate(cruiser.x, cruiser.y);

  const vulnerable = nosTimer > 0 && !cruiser.wrecked;
  const flashingEnd = vulnerable && nosTimer < 110 && Math.floor(nosTimer / 8) % 2 === 0;

  if (cruiser.wrecked) {
    ctx.fillStyle = '#475569';
    ctx.fillRect(-7, -4.5, 14, 9);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-2, -2, 4, 4);
    ctx.restore();
    return;
  }

  ctx.rotate(cruiser.dir.angle);

  ctx.fillStyle = '#05070a';
  ctx.fillRect(-6, -6, 4, 12);
  ctx.fillRect(2, -6, 4, 12);

  ctx.fillStyle = vulnerable ? (flashingEnd ? '#ffffff' : '#2563eb') : cruiser.bodyColor;
  ctx.fillRect(-8, -5, 16, 10);

  ctx.fillStyle = vulnerable ? '#93c5fd' : cruiser.stripeColor;
  ctx.fillRect(-2, -4.5, 5, 9);

  if (!vulnerable) {
    const redOn = Math.floor(animTick / 6) % 2 === 0;
    ctx.fillStyle = redOn ? '#ff0055' : '#00bbf9';
    ctx.fillRect(-1, -4, 2.5, 4);
    ctx.fillStyle = redOn ? '#00bbf9' : '#ff0055';
    ctx.fillRect(-1, 0, 2.5, 4);
  }

  ctx.restore();
}

function draw() {
  drawMap();

  skidMarks.forEach((s) => {
    ctx.fillStyle = `rgba(30, 41, 59, ${s.alpha})`;
    ctx.fillRect(s.x - 2, s.y - 2, 4, 4);
  });

  drawContraband();
  drawMuscleCar();
  cruisers.forEach(drawCruiser);

  floatingPopups.forEach((p) => {
    ctx.fillStyle = p.color;
    ctx.font = 'bold 11px Courier New';
    ctx.textAlign = 'center';
    ctx.fillText(p.text, p.x, p.y);
  });

  if (gameState === 'READY') {
    const sectorLabel = heat % 2 === 0 ? 'HIGHWAY OVERPASS' : 'DOWNTOWN GRID';
    ctx.fillStyle = '#ffbe0b';
    ctx.font = 'bold 15px Courier New';
    ctx.textAlign = 'center';
    ctx.fillText(`HEAT ${heat} - ${sectorLabel}`, canvas.width / 2, 17.6 * TILE);
  } else if (gameState === 'STAGE_CLEAR') {
    ctx.fillStyle = '#00f5d4';
    ctx.font = 'bold 16px Courier New';
    ctx.textAlign = 'center';
    ctx.fillText('ALL LOOT SECURED!', canvas.width / 2, 17.6 * TILE);
  }
}

// 60 Hz Fixed-Timestep Loop with Single-Instance Guard
const FIXED_STEP_MS = 1000 / 60;
let lastFrameTime = performance.now();
let accumulator = 0;
let rafId = null;

function loop() {
  const now = performance.now();
  const delta = Math.min(now - lastFrameTime, 50);
  lastFrameTime = now;
  accumulator += delta;

  while (accumulator >= FIXED_STEP_MS) {
    update();
    accumulator -= FIXED_STEP_MS;
  }

  draw();
  rafId = requestAnimationFrame(loop);
}

buildMap();
updateHUD();
if (rafId !== null) cancelAnimationFrame(rafId);
lastFrameTime = performance.now();
rafId = requestAnimationFrame(loop);
