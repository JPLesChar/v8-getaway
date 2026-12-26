(() => {
  const LAPS_TOTAL = 8; // +3 laps added
  const PIT_DURATION = 1.4; // seconds to refuel
  const FUEL_DRAIN_PER_SEC = 2.2;
  const BOOST_DURATION = 0.85;
  const WARMUP_SPEED_MULT = 0.58;
  const WARMUP_SPACING = 0.085;
  const RACING_LANES = [-28, -10, 10, 28];
  const AI_DIFFICULTY = 0.98; // 0.92 = easier, 0.98 = balanced Heat 4, 1.04 = tougher

  const finalHeat = {
    active: false,
    phase: 'WARMUP', // 'WARMUP' | 'COUNTDOWN' | 'RACING' | 'PODIUM'
    elapsed: 0,
    lapsTotal: LAPS_TOTAL,
    racers: [],
    boosters: [],
    podium: [],
    celebrationPlayed: false,
    countdownValue: 3,
    countdownTimer: 0,
    statusMessage: 'WARM-UP LAP • PRACTICE STEERING & PACE'
  };


  function getTrackPoint(t, laneOffset = 0, canvas = { width: 960, height: 600 }) {
    const cx = canvas.width * 0.5;
    const cy = canvas.height * 0.52;

    // Account for outer barrier/curb (~49px) plus car/padding (~14px) so outer edge never clips
    const outerMargin = 63;
    const maxRx = Math.max(40, canvas.width * 0.5 - outerMargin);
    const maxRy = Math.max(40, canvas.height * 0.5 - outerMargin);

    const rx = maxRx + laneOffset;
    const ry = maxRy + laneOffset;

    // Smooth superellipse-inspired oval for crisp straights and banked corners
    const angle = t * Math.PI * 2 - Math.PI / 2;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const p = 2.8;
    const signX = cosA >= 0 ? 1 : -1;
    const signY = sinA >= 0 ? 1 : -1;

    const x = cx + signX * Math.pow(Math.abs(cosA), 2 / p) * rx;
    const y = cy + signY * Math.pow(Math.abs(sinA), 2 / p) * ry;

    // Tangent vector for car heading
    const eps = 0.002;
    const nextAngle = (t + eps) * Math.PI * 2 - Math.PI / 2;
    const nCos = Math.cos(nextAngle);
    const nSin = Math.sin(nextAngle);
    const nx = cx + (nCos >= 0 ? 1 : -1) * Math.pow(Math.abs(nCos), 2 / p) * rx;
    const ny = cy + (nSin >= 0 ? 1 : -1) * Math.pow(Math.abs(nSin), 2 / p) * ry;
    const heading = Math.atan2(ny - y, nx - x);

    return { x, y, heading };
  }

  function drawTrack(ctx, canvas) {
    ctx.save();

    const steps = 160;
    const traceOval = (offset = 0) => {
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const pt = getTrackPoint(i / steps, offset, canvas);
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.closePath();
    };

    // Spectator Grandstand in the middle of the right side of the infield
    const gsX = canvas.width * 0.68;
    const gsY = canvas.height / 2;
    ctx.save();
    ctx.translate(gsX, gsY);
    ctx.rotate(Math.PI / 2);

    const gsW = 148;
    const gsH = 44;

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.roundRect(-gsW / 2 + 4, -gsH / 2 + 4, gsW, gsH, 5);
    ctx.fill();

    // Concrete base / bleachers backing
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-gsW / 2, -gsH / 2, gsW, gsH, 4);
    ctx.fill();
    ctx.stroke();

    // Tiered seating rows (3 horizontal benches)
    const rows = [-12, -2, 8];
    const crowdColors = ['#ef4444', '#38bdf8', '#facc15', '#22c55e', '#f8fafc', '#a855f7'];
    const isRacing = typeof finalHeat !== 'undefined' && finalHeat.phase === 'RACING';
    const flashTick = Math.floor(performance.now() / 60);

    rows.forEach((ry, rowIdx) => {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-gsW / 2 + 8, ry, gsW - 16, 7);

      // Tiny spectator dots with subtle cheering bob
      const cheerPhase = Math.floor(performance.now() / 220);
      for (let sx = -gsW / 2 + 14; sx < gsW / 2 - 14; sx += 9) {
        const seed = Math.abs(Math.sin(sx * 12.9898 + rowIdx * 78.233));
        if (seed < 0.12) continue; // a few empty seats for realism
        const bob = ((cheerPhase + Math.floor(sx)) % 5 === 0) ? -1.5 : 0;
        const sy = ry + 3.5 + bob;

        ctx.fillStyle = crowdColors[Math.floor(seed * crowdColors.length)];
        ctx.beginPath();
        ctx.arc(sx, sy, 2.3, 0, Math.PI * 2);
        ctx.fill();

        if (isRacing) {
          const flashHash = Math.abs(Math.sin(sx * 31.7 + rowIdx * 17.3 + flashTick * 12.9898));
          if (flashHash > 0.985) {
            const alpha = Math.min(1, (flashHash - 0.9999) / 0.0001);
            ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
            ctx.beginPath();
            ctx.arc(sx, sy, 5.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    });

    // Overhead awning trim on the back edge (facing away from track)
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-gsW / 2, -gsH / 2, gsW, 6);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-gsW / 2, -gsH / 2 + 6, gsW, 2);

    ctx.restore();

    // Outer steel barrier & apron right near the screen edge
    traceOval(0);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 108;
    ctx.stroke();

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 102;
    ctx.stroke();

    // Main wide racing asphalt (spans -48 to +48)
    traceOval(0);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 96;
    ctx.stroke();

    // Red & white outer perimeter rumble curb (drawn ON TOP at +49)
    traceOval(49);
    ctx.setLineDash([16, 16]);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.lineDashOffset = 16;
    ctx.strokeStyle = '#f8fafc';
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;

    // Inner pit lane highlight
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      if (t < 0.7 || t > 0.88) continue;
      const pt = getTrackPoint(t, -42, canvas);
      if (i === 0 || t === 0.7) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 6;
    ctx.stroke();
    // Pit-lane gas station (infield side of the pit lane at t = 0.79)
    const gasPt = getTrackPoint(0.79, -66, canvas);
    ctx.save();
    ctx.translate(gasPt.x, gasPt.y);
    ctx.rotate(gasPt.heading);

    // Concrete apron & canopy shadow
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-36, -16, 72, 32);

    // Station canopy roof
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-34, -14, 68, 28);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    ctx.strokeRect(-34, -14, 68, 28);

    // Fuel pumps along the pit-lane edge (positive local Y faces the pit lane)
    [-20, 0, 20].forEach((px) => {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(px - 4, 8, 8, 6);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(px - 2, 9, 4, 3);
    });

    // "FUEL" sign facing upright
    ctx.rotate(-gasPt.heading);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FUEL', 0, -2);
    ctx.restore();

    // Boost pads
    for (const b of finalHeat.boosters) {
      if (b.cooldown > 0) continue;
      const pt = getTrackPoint(b.t, b.lane, canvas);
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.heading);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(-10, -5, 20, 10);
      ctx.restore();
    }

    ctx.restore();
  }

  // Start / Finish checkered line at t = 0
  const sfInner = getTrackPoint(0, -38, canvas);
  const sfOuter = getTrackPoint(0, 38, canvas);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(sfInner.x, sfInner.y);
  ctx.lineTo(sfOuter.x, sfOuter.y);
  ctx.stroke();


  function drawCountdownOverlay(ctx, canvas) {
    if (finalHeat.phase !== 'COUNTDOWN') return;

    const label = finalHeat.countdownValue > 0 ? String(finalHeat.countdownValue) : 'GO!';
    const color = finalHeat.countdownValue > 0 ? '#facc15' : '#22c55e';

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 72px system-ui, -apple-system, sans-serif';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.strokeText(label, canvas.width * 0.5, canvas.height * 0.45);
    ctx.fillStyle = color;
    ctx.fillText(label, canvas.width * 0.5, canvas.height * 0.45);
    ctx.restore();
  }

  function drawCars(ctx, canvas) {
    drawCountdownOverlay(ctx, canvas);
    const flashPhase = Math.floor(performance.now() / 110) % 2 === 0;

    for (const r of finalHeat.racers) {
      const pt = getTrackPoint(r.t, r.laneOffset, canvas);
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.heading);
      ctx.scale(1.2, 1.2); // Larger cars for the widened track (try 1.15 - 1.25)

      // Ground drop shadow so dark cars pop off the asphalt
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.beginPath();
      ctx.roundRect(-15, -8, 32, 19, 5);
      ctx.fill();

      // 4 Exposed racing tires
      ctx.fillStyle = '#090d16';
      ctx.fillRect(-12, -11, 7, 3);
      ctx.fillRect(6, -11, 7, 3);
      ctx.fillRect(-12, 8, 7, 3);
      ctx.fillRect(6, 8, 7, 3);

      if (r.isPolice) {
        // Ally Police Interceptor (Black & White + bright red/blue lightbar)
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(-16, -9.5, 32, 19, 4);
        ctx.fill();
        ctx.stroke();

        // Crisp white doors & hood center
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(-6, -8.5, 13, 17);

        // Tinted windshield
        ctx.fillStyle = '#0284c7';
        ctx.fillRect(5, -6.5, 5, 13);

        // Large alternating red/blue flashing roof lightbar
        ctx.fillStyle = flashPhase ? '#ff1e42' : '#3b82f6';
        ctx.fillRect(-2, -8, 4.5, 8);
        ctx.fillStyle = flashPhase ? '#3b82f6' : '#ff1e42';
        ctx.fillRect(-2, 0, 4.5, 8);
      } else if (r.isPlayer) {
        // Player V8 Supercar (Electric blue + bold twin white stripes + chrome supercharger)
        ctx.fillStyle = '#ffaa00';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-16, -9.5, 32, 19, 4.5);
        ctx.fill();
        ctx.stroke();

        // Bold twin white racing stripes
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-14, -4.5, 28, 3);
        ctx.fillRect(-14, 1.5, 28, 3);

        // Front & rear windshields
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(4, -6.5, 5.5, 13);
        ctx.fillRect(-11, -6, 4, 12);

        // Chrome V8 blower scoop on hood
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(10.5, -3, 4.5, 6);
      } else if (r.isVIP) {
        // Running VIP Gold Muscle Coupe
        ctx.fillStyle = '#4d4d4d';
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(-16, -9.5, 32, 19, 4.5);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#000000';
        ctx.fillRect(4, -6.5, 5.5, 13);

        // Gold VIP roof crown emblem
        ctx.fillStyle = '#000000';
        ctx.beginPath();
        ctx.arc(-3, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Rival Gangster Skull Cruisers (exact Heat 1-3 colors + visible roof skull)
        ctx.fillStyle = r.bodyColor || '#27121c';
        ctx.strokeStyle = r.accentColor || '#ff0055';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(-15, -9, 30, 18, 4);
        ctx.fill();
        ctx.stroke();

        // Windshield
        ctx.fillStyle = '#090d16';
        ctx.fillRect(4, -6, 5, 12);

        // Bold Skull Roof Emblem
        ctx.fillStyle = r.skullColor || '#f8fafc';
        ctx.beginPath();
        ctx.arc(-3, 0, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(-8, -2, 3, 4);
      }

      // Bright yellow headlights & red taillights on every car
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(14, -7.5, 2.5, 3.5);
      ctx.fillRect(14, 4, 2.5, 3.5);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-16, -7.5, 2, 3.5);
      ctx.fillRect(-16, 4, 2, 3.5);

      ctx.restore();
    }
  }

  function buildGridRoster() {
    const roster = [];

    roster.push({
      id: 'player',
      name: 'V8 PLAYER',
      isPlayer: true,
      isVIP: false,
      isPolice: false,
      color: '#38bdf8',
      baseSpeed: 0.0749
    });

    roster.push({
      id: 'vip',
      name: 'VIP',
      isPlayer: false,
      isVIP: true,
      isPolice: false,
      color: '#facc15',
      baseSpeed: 0.0999
    });

    // Exact 3 Rival Gangster Skull Cruisers from Heats 1-3
    const sourceGangsters =
      typeof gangsters !== 'undefined' && Array.isArray(gangsters) && gangsters.length > 0
        ? gangsters
        : [
          { id: 'reaper', name: 'REAPER', bodyColor: '#27121c', accentColor: '#ff0055', skullColor: '#f8fafc' },
          { id: 'viper', name: 'VIPER', bodyColor: '#17132b', accentColor: '#a855f7', skullColor: '#f8fafc' },
          { id: 'razor', name: 'RAZOR', bodyColor: '#1c1917', accentColor: '#f97316', skullColor: '#fef08a' }
        ];

    sourceGangsters.forEach((g, idx) => {
      roster.push({
        id: g.id || `racer_${idx}`,
        name: g.name || `CREW #${idx + 1}`,
        isPlayer: false,
        isVIP: false,
        isPolice: false,
        color: g.accentColor || '#f87171',
        bodyColor: g.bodyColor || '#27121c',
        accentColor: g.accentColor || '#ff0055',
        skullColor: g.skullColor || '#f8fafc',
        baseSpeed: 0.0745 + (idx % 3) * 0.0015
      });
    });

    // Incorporate the 2 Ally Police Cruisers from Heats 1-3
    const sourcePolice =
      typeof policeAllies !== 'undefined' && Array.isArray(policeAllies) && policeAllies.length > 0
        ? policeAllies
        : [{ id: 'pol-1' }, { id: 'pol-2' }];

    sourcePolice.forEach((p, idx) => {
      roster.push({
        id: p.id || `pol-${idx + 1}`,
        name: `POLICE #${idx + 1}`,
        isPlayer: false,
        isVIP: false,
        isPolice: true,
        color: '#38bdf8',
        baseSpeed: 0.0752 + idx * 0.001
      });
    });

    return roster;
  }

  function createBoosters() {
    return [
      { id: 'b1', t: 0.16, lane: -28, cooldown: 0 },
      { id: 'b2', t: 0.41, lane: 28, cooldown: 0 },
      { id: 'b3', t: 0.66, lane: -28, cooldown: 0 },
      { id: 'b4', t: 0.88, lane: 28, cooldown: 0 }
    ];
  }

  function start(customRoster) {
    if (typeof demoAI !== 'undefined' && demoAI && typeof demoAI.disable === 'function') {
      demoAI.disable();
    }

    const roster = Array.isArray(customRoster) && customRoster.length > 0
      ? customRoster
      : buildGridRoster();

    finalHeat.active = true;
    if (typeof document !== 'undefined') document.body.classList.add('final-heat-controls');
    initNascarAudio();
    finalHeat.phase = 'WARMUP';
    finalHeat.elapsed = 0;
    finalHeat.blackFlagUntil = 0;
    finalHeat.countdownValue = 3;
    finalHeat.countdownTimer = 0;
    finalHeat.podium = [];
    finalHeat.celebrationPlayed = false;
    finalHeat.statusMessage = 'WARM-UP LAP • PRACTICE STEERING & PACE';
    finalHeat.boosters = createBoosters();

    finalHeat.racers = roster.map((entry, i) => ({
      ...entry,
      t: (1 - i * WARMUP_SPACING + 1) % 1,
      lap: 0,
      laneOffset: (i % 3 - 1) * 18,
      targetLaneOffset: (i % 3 - 1) * 18,
      speed: entry.baseSpeed * WARMUP_SPEED_MULT,
      fuel: 100,
      hasPitted: false,
      inPit: false,
      pitTimer: 0,
      boostTimer: 0,
      finished: false,
      finishTime: null,
      progressScore: -i * WARMUP_SPACING
    }));
    finalHeat.racers.forEach((r, idx) => {
      if (r.isPaceLeader) {
        r.laneOffset = 0;
        r.targetLaneOffset = 0;
      } else {
        const startLane = RACING_LANES[idx % RACING_LANES.length];
        r.laneOffset = startLane;
        r.targetLaneOffset = startLane;
      }
      r.laneChangeTimer = 0.5 + (idx % 4) * 0.35;
    });

    // Pick one of the two existing police cars to lead way ahead during warmup
    const leadPolice = finalHeat.racers.find((r) => r.isPolice || r.role === 'police' || (r.name && r.name.toUpperCase().includes('POLICE')));
    if (leadPolice) {
      leadPolice.isPaceLeader = true;
      leadPolice.t = (leadPolice.t + 0.22) % 0.1; // way ahead of the grid during warmup
      leadPolice.laneOffset = 0;
      leadPolice.targetLaneOffset = 0;
    }
    function start() {
      // ... existing setup for track, boosters, and main racers ...
      // finalHeat.racers already has the player (V8) and AI racers pushed into it

      // Place a police pace car ahead of the pack for the warmup lap
      finalHeat.racers.push({
        name: 'PACE CAR',
        isPlayer: false,
        isPaceCar: true,
        isPolice: true,
        color: '#1e3a8a',
        t: 0.18, // ahead of the pack during warmup
        laneOffset: 0,
        targetLaneOffset: 0,
        baseSpeed: PLAYER_BASE_SPEED,
        speed: PLAYER_BASE_SPEED * WARMUP_SPEED_MULT,
        lap: 0,
        fuel: 100,
        hasPitted: true,
        inPit: false,
        pitTimer: 0,
        boostTimer: 0,
        finished: false
      });

      finalHeat.active = true;
      if (typeof document !== 'undefined') document.body.classList.add('final-heat-controls');
      finalHeat.phase = 'WARMUP';
      // ... remaining start() state initialization ...
    }

  }

  function playCue(freq, duration, type = 'triangle', endFreq = null, gain = 0.12) {
    if (typeof playTone === 'function') {
      playTone(freq, duration, type, endFreq || freq, gain);
      return;
    }
    if (typeof audioCtx !== 'undefined' && audioCtx && audioCtx.state === 'running') {
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }
      g.gain.setValueAtTime(gain, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(g);
      g.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.01);
    }
  }

  function playVictoryFanfare() {
    if (finalHeat.celebrationPlayed) return;
    finalHeat.celebrationPlayed = true;

    const notes = [
      { f: 523.25, d: 0.14, delay: 0 },
      { f: 659.25, d: 0.14, delay: 140 },
      { f: 783.99, d: 0.16, delay: 280 },
      { f: 1046.5, d: 0.36, delay: 440 }
    ];

    notes.forEach((n) => {
      setTimeout(() => playCue(n.f, n.d, 'triangle', n.f * 1.01, 0.14), n.delay);
    });
  }
  // --- TV-Broadcast NASCAR Audio Synthesizer ---
  const nascarAudio = {
    ctx: null,
    ready: false,
    masterGain: null,
    v8Osc1: null,
    v8Osc2: null,
    packOsc: null,
    engineFilter: null,
    engineGain: null,
    windFilter: null,
    windGain: null,
    lastFlybyTime: 0,
    lastWrenchTime: 0
  };

  function playCue(freq, duration, type = 'triangle', endFreq = null, gain = 0.12) {
    if (typeof playTone === 'function') {
      playTone(freq, duration, type, endFreq || freq, gain);
      return;
    }
    if (typeof audioCtx !== 'undefined' && audioCtx && audioCtx.state === 'running') {
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }
      g.gain.setValueAtTime(gain, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(g);
      g.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.01);
    }
  }

  function playVictoryFanfare() {
    if (finalHeat.celebrationPlayed) return;
    finalHeat.celebrationPlayed = true;

    const notes = [
      { f: 523.25, d: 0.14, delay: 0 },
      { f: 659.25, d: 0.14, delay: 140 },
      { f: 783.99, d: 0.16, delay: 280 },
      { f: 1046.5, d: 0.36, delay: 440 }
    ];

    notes.forEach((n) => {
      setTimeout(() => playCue(n.f, n.d, 'triangle', n.f * 1.01, 0.14), n.delay);
    });
  }

  function initNascarAudio() {
    if (typeof isMuted !== 'undefined' && isMuted) return;

    if (!nascarAudio.ctx) {
      if (typeof audioCtx !== 'undefined' && audioCtx) {
        nascarAudio.ctx = audioCtx;
      } else {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        nascarAudio.ctx = new AudioCtx();
      }
    }

    const ctx = nascarAudio.ctx;
    if (ctx.state === 'suspended') {
      ctx.resume();
    }
    if (nascarAudio.ready) return;


    // Aerodynamic draft & tire-on-asphalt wash
    const bufferSize = ctx.sampleRate * 1.5;
    const noiseBuf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.04 * white) / 1.04;
      lastOut = data[i];
      data[i] *= 2.8;
    }

    const windSrc = ctx.createBufferSource();
    windSrc.buffer = noiseBuf;
    windSrc.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 340;
    windFilter.Q.value = 0.5;

    const windGain = ctx.createGain();
    windGain.gain.value = 0.022;

    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(ctx.destination);
    windSrc.start();

    // Continuous V8 pack rumble (fades in after the 3-2-1 countdown)
    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.0001;

    // Gentle saturation curve so the pack rumbles without horror-synth overtones
    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(256);
    const k = 2;
    for (let i = 0; i < 256; i++) {
      const x = (i * 2) / 256 - 1;
      curve[i] = ((3 + k) * x * 20 * (Math.PI / 180)) / (Math.PI + k * Math.abs(x));
    }
    shaper.curve = curve;
    shaper.oversample = '2x';

    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 360;
    engineFilter.Q.value = 0.85;

    const v8Osc1 = ctx.createOscillator();
    v8Osc1.type = 'sawtooth';
    v8Osc1.frequency.value = 72;
    v8Osc1.detune.value = 0;

    const v8Osc2 = ctx.createOscillator();
    v8Osc2.type = 'triangle';
    v8Osc2.frequency.value = 72;
    v8Osc2.detune.value = 0;

    const packOsc = ctx.createOscillator();
    packOsc.type = 'sine';
    packOsc.frequency.value = 144;
    packOsc.detune.value = 0;

    const oscGain = ctx.createGain();
    oscGain.gain.value = 0.24;

    v8Osc1.connect(oscGain);
    v8Osc2.connect(oscGain);
    packOsc.connect(oscGain);
    oscGain.connect(shaper);
    shaper.connect(engineFilter);
    engineFilter.connect(masterGain);
    masterGain.connect(ctx.destination);

    v8Osc1.start();
    v8Osc2.start();
    packOsc.start();

    nascarAudio.masterGain = masterGain;
    nascarAudio.engineFilter = engineFilter;
    nascarAudio.v8Osc1 = v8Osc1;
    nascarAudio.v8Osc2 = v8Osc2;
    nascarAudio.packOsc = packOsc;
    nascarAudio.windFilter = windFilter;
    nascarAudio.windGain = windGain;
    nascarAudio.ready = true;
  }

  function triggerDopplerFlyby(relSpeed = 1) {
    if (!nascarAudio.ready || (typeof isMuted !== 'undefined' && isMuted)) return;
    const nowMs = performance.now();
    if (nowMs - nascarAudio.lastFlybyTime < 650) return;
    nascarAudio.lastFlybyTime = nowMs;

    const ctx = nascarAudio.ctx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    const startFreq = 190 + Math.min(65, relSpeed * 45);
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(startFreq * 0.68, now + 0.26);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(640, now);
    filter.frequency.exponentialRampToValueAtTime(210, now + 0.26);
    filter.Q.value = 0.7;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.30);
  }

  function triggerPitWrench() {
    if (!nascarAudio.ready || (typeof isMuted !== 'undefined' && isMuted)) return;
    const nowMs = performance.now();
    if (nowMs - nascarAudio.lastWrenchTime < 420) return;
    nascarAudio.lastWrenchTime = nowMs;

    const ctx = nascarAudio.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'square';
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.setValueAtTime(1320, now + 0.06);

    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  function updateNascarAudio() {
    if (
      !nascarAudio.ready ||
      !nascarAudio.ctx ||
      !nascarAudio.masterGain
    ) {
      return;
    }

    if (nascarAudio.ctx.state === 'suspended') {
      nascarAudio.ctx.resume().catch(() => { });
    }

    const now = nascarAudio.ctx.currentTime;
    const player = finalHeat.racers.find((r) => r.isPlayer);
    if (!player) return;

    const isRacing = Boolean(finalHeat.active && finalHeat.phase === 'RACING');
    const isWarmup = finalHeat.phase === 'WARMUP' || finalHeat.phase === 'COUNTDOWN';
    const controls = readPlayerControls();
    const revBlip = controls.throttle ? 0.28 : controls.brake ? -0.1 : 0;
    const speedRatio = Math.max(0.35, player.speed / Math.max(0.01, player.baseSpeed));

    if (isRacing && player.inPit) {
      triggerPitWrench();
    }

    let packProximity = 0;
    let avgPackSpeed = 0;
    let activeRivals = 0;
    for (const r of finalHeat.racers) {
      if (r.isPlayer || r.finished) continue;
      activeRivals++;
      avgPackSpeed += r.speed / Math.max(0.01, r.baseSpeed);
      let dtLap = Math.abs(r.t - player.t);
      if (dtLap > 0.5) dtLap = 1 - dtLap;
      if (dtLap < 0.12) {
        packProximity = Math.max(packProximity, 1 - dtLap / 0.12);
        if (isRacing && dtLap < 0.025 && Math.abs(r.speed - player.speed) > 0.003) {
          triggerDopplerFlyby(Math.abs(r.speed - player.speed) * 40);
        }
      }
    }

    const packRatio = activeRivals > 0 ? avgPackSpeed / activeRivals : speedRatio;
    const activeRatio = isRacing
      ? packRatio
      : isWarmup
        ? Math.max(0.45, speedRatio * 0.85 + revBlip)
        : 0.35;

    // Continuous V8 pack rumble (responsive during warmup/countdown, full roar in race)
    const packBaseHz =
      (isRacing ? 76 + activeRatio * 34 : 62 + activeRatio * 26) +
      Math.sin(finalHeat.elapsed * 2.4) * 3.5;
    const bgMasterVol = isRacing ? 0.16 + packProximity * 0.06 : 0.0001;
    nascarAudio.masterGain.gain.setTargetAtTime(bgMasterVol, now, 0.35);
    nascarAudio.v8Osc1.frequency.setTargetAtTime(packBaseHz, now, 0.07);
    nascarAudio.v8Osc2.frequency.setTargetAtTime(packBaseHz * 0.5, now, 0.07);
    nascarAudio.packOsc.frequency.setTargetAtTime(
      packBaseHz * 2.0,
      now,
      0.09
    );

    const cutoff = (isWarmup ? 240 : 220) + activeRatio * 160 + packProximity * 100;
    nascarAudio.engineFilter.frequency.setTargetAtTime(cutoff, now, 0.08);

    const windFreq = 260 + speedRatio * 220 + packProximity * 110;
    const windVol = (isRacing ? 0.012 : 0.006) + speedRatio * 0.01 + packProximity * 0.008;
    nascarAudio.windFilter.frequency.setTargetAtTime(windFreq, now, 0.08);
    nascarAudio.windGain.gain.setTargetAtTime(windVol, now, 0.08);
  }

  function readPlayerControls() {
    const keys = typeof window.__pressedKeys === 'object' && window.__pressedKeys
      ? window.__pressedKeys
      : {};

    const mob =
      (typeof window.__mobileControls === 'object' && window.__mobileControls) ||
      (typeof window.__touchControls === 'object' && window.__touchControls) ||
      {};

    const steerVal =
      typeof window.__wheelSteer === 'number'
        ? window.__wheelSteer
        : typeof mob.steer === 'number'
          ? mob.steer
          : 0;

    const left = !!(
      keys['ArrowLeft'] ||
      keys['KeyA'] ||
      mob.left ||
      window.__steerRight ||
      steerVal < -0.15
    );

    const right = !!(
      keys['ArrowRight'] ||
      keys['KeyD'] ||
      mob.right ||
      window.__steerLeft ||
      steerVal > 0.15
    );

    const throttle = !!(
      keys['ArrowUp'] ||
      keys['KeyW'] ||
      mob.throttle ||
      window.__throttleActive
    );

    const brake = !!(
      keys['ArrowDown'] ||
      keys['KeyS'] ||
      mob.brake ||
      window.__brakeActive
    );

    const pitRequest = !!(
      keys['KeyP'] ||
      keys['ShiftLeft'] ||
      keys['ShiftRight'] ||
      mob.pitRequest ||
      window.__pitRequest
    );

    return { left: right, right: left, throttle, brake, pitRequest };
  }


  // Expose lightweight key listener so player nudges work even if main game uses its own key map
  if (typeof window !== 'undefined') {
    window.__pressedKeys = window.__pressedKeys || {};
    window.addEventListener('keydown', (e) => {
      window.__pressedKeys[e.code] = true;
    });
    window.addEventListener('keyup', (e) => {
      window.__pressedKeys[e.code] = false;
    });
  }

  function startCountdown() {
    finalHeat.phase = 'COUNTDOWN';
    finalHeat.countdownValue = 3;
    finalHeat.countdownTimer = 0;
    finalHeat.statusMessage = 'GET READY... 3';
    playCue(440, 0.14, 'triangle', 440, 0.12);

    for (const r of finalHeat.racers) {
      r.lap = 0;
      r.fuel = 100;
    }
  }

  function launchRace() {
    initNascarAudio();
    if (nascarAudio.ctx && nascarAudio.ctx.state === 'suspended') {
      nascarAudio.ctx.resume().catch(() => { });
    }
    finalHeat.phase = 'RACING';
    finalHeat.launchTimer = 0;
    finalHeat.statusMessage = `GO! • LAP 1/${LAPS_TOTAL} • PIT STOP REQUIRED FOR FUEL`;
    playCue(880, 0.28, 'sawtooth', 1174.66, 0.16);

    for (const r of finalHeat.racers) {
      r.lap = 1;
      r.speed = Math.max(r.speed, r.baseSpeed * WARMUP_SPEED_MULT);
    }
  }
  function chooseBestRacingLane(r) {
    if (r.inPit) return -34;

    let slowBlocker = null;
    for (let j = 0; j < finalHeat.racers.length; j++) {
      const other = finalHeat.racers[j];
      if (other === r || other.finished || other.inPit) continue;
      const forwardDist = (other.t - r.t + 1) % 1;
      const laneGap = Math.abs(other.laneOffset - r.laneOffset);
      const outOfGas = other.fuel !== undefined && other.fuel <= 2;
      const crawling = other.speed < r.speed * 0.75 || outOfGas;
      if (forwardDist > 0.002 && forwardDist < 0.095 && laneGap < 13 && crawling) {
        slowBlocker = other;
        break;
      }
    }

    const baseLanes = Array.isArray(RACING_LANES) ? RACING_LANES : [-26, -10, 10, 26];
    const lanes = slowBlocker
      ? [...new Set([-31, -28, 28, 31, ...baseLanes])]
      : [...new Set([-31, 31, ...baseLanes])];

    let bestLane = r.targetLaneOffset !== undefined ? r.targetLaneOffset : r.laneOffset;
    let bestScore = -Infinity;

    for (let i = 0; i < lanes.length; i++) {
      const candidateLane = lanes[i];
      let clearAhead = 1.0;
      let sideBlocked = false;

      for (let j = 0; j < finalHeat.racers.length; j++) {
        const other = finalHeat.racers[j];
        if (other === r || other.finished || other.inPit) continue;

        const forwardDist = (other.t - r.t + 1) % 1;
        const backwardDist = (r.t - other.t + 1) % 1;
        const laneDiff = Math.abs(other.laneOffset - candidateLane);

        // Don't merge sideways into a car right beside us, unless swinging around a dead cruiser
        if (!slowBlocker && laneDiff < 9 && (forwardDist < 0.016 || backwardDist < 0.016)) {
          sideBlocked = true;
          break;
        }

        // Check traffic ahead in this lane; penalize slow/out-of-gas cruisers harder
        if (laneDiff < 10 && forwardDist < 0.085) {
          const otherCrawling = other.speed < r.speed * 0.75 || (other.fuel !== undefined && other.fuel <= 2);
          const laneClear = Math.min(clearAhead, forwardDist / 0.085);
          clearAhead = otherCrawling ? Math.min(laneClear - 0.65, clearAhead) : laneClear;
        }
      }

      if (sideBlocked) continue;

      const stayBonus = (!slowBlocker && Math.abs(candidateLane - r.laneOffset) < 4) ? 0.12 : 0;
      let outerPassBonus = 0;
      if (slowBlocker && Math.abs(candidateLane) >= 28) {
        const oppositeSide = Math.sign(candidateLane) !== Math.sign(slowBlocker.laneOffset || 0);
        outerPassBonus = oppositeSide ? 1.1 : 0.75;
      }

      const score = clearAhead + stayBonus + outerPassBonus;

      if (score > bestScore) {
        bestScore = score;
        bestLane = candidateLane;
      }
    }

    return bestLane;
  }

  function updateRacer(r, dt) {
    if (r.finished) return;

    if (r.isPaceLeader) {
      if (finalHeat.phase === 'WARMUP' || finalHeat.phase === 'COUNTDOWN') {
        r.targetLaneOffset = 0;
        r.laneOffset += (r.targetLaneOffset - r.laneOffset) * Math.min(1, dt * 2.0);
        const warmupSpeed = r.baseSpeed * 0.62;
        r.speed += (warmupSpeed - r.speed) * Math.min(1, dt * 6);
        r.t = (r.t + r.speed * dt) % 1;
        return;
      }

      // During RACING: stay out front early, then let faster cars reel it in and overtake
      if (r.lap < 1) {
        r.speed = Math.min(r.speed, r.baseSpeed * 0.96);
      } else {
        r.speed = Math.min(r.speed, r.baseSpeed * 0.88);
      }
    }

    if (finalHeat.phase === 'WARMUP' || finalHeat.phase === 'COUNTDOWN') {
      if (r.isPlayer) {
        const { left, right, throttle, brake } = readPlayerControls();
        if (left) r.targetLaneOffset = Math.max(-31, r.targetLaneOffset - 42 * dt);
        if (right) r.targetLaneOffset = Math.min(31, r.targetLaneOffset + 42 * dt);
        r.laneOffset += (r.targetLaneOffset - r.laneOffset) * Math.min(1, dt * 2.4);

        let warmupMult = WARMUP_SPEED_MULT;
        if (throttle) warmupMult += 0.12;
        if (brake) warmupMult -= 0.12;
        r.speed += (r.baseSpeed * warmupMult - r.speed) * Math.min(1, dt * 7.5);
      } else {
        r.laneOffset += (r.targetLaneOffset - r.laneOffset) * Math.min(1, dt * 2.0);
        r.speed += (r.baseSpeed * WARMUP_SPEED_MULT - r.speed) * Math.min(1, dt * 6);
      }

      const prevT = r.t;
      r.t += r.speed * dt;
      if (r.t >= 1) {
        r.t -= 1;
      }

      // Trigger 3-2-1 countdown on the final approach so GO! hits right at the start line
      if (
        finalHeat.phase === 'WARMUP' &&
        r.isPlayer &&
        prevT < 0.84 &&
        r.t >= 0.84
      ) {
        startCountdown();
      }
      return;
    }

    // <-- MOVE THE AI OVERTAKING BLOCK HERE (so it actually runs during RACING!)
    if (!r.isPlayer && finalHeat.phase === 'RACING') {
      r.laneChangeTimer = (r.laneChangeTimer || 0) - dt;
      let hasSlowBlocker = false;
      for (let j = 0; j < finalHeat.racers.length; j++) {
        const other = finalHeat.racers[j];
        if (other === r || other.finished || other.inPit) continue;
        const ahead = (other.t - r.t + 1) % 1;
        const laneGap = Math.abs(other.laneOffset - r.laneOffset);
        const crawling = other.speed < r.speed * 0.72 || (other.fuel !== undefined && other.fuel <= 2);
        if (ahead > 0.002 && ahead < 0.085 && laneGap < 13 && crawling) {
          hasSlowBlocker = true;
          break;
        }
      }
      if (hasSlowBlocker && r.laneChangeTimer > 0.1) {
        r.laneChangeTimer = 0.1;
      }
      if (r.laneChangeTimer <= 0) {
        r.targetLaneOffset = chooseBestRacingLane(r);
        r.laneChangeTimer = 1.6 + Math.random() * 1.2;
      }

      // Smooth, rate-limited lateral steering so AI arcs naturally instead of snapping
      const laneDelta = r.targetLaneOffset - r.laneOffset;
      const maxLateralStep = (r.isVIP ? 26 : 22) * dt;
      const easedStep = laneDelta * Math.min(1, dt * 1.1);
      if (Math.abs(easedStep) > maxLateralStep) {
        r.laneOffset += Math.sign(laneDelta) * maxLateralStep;
      } else {
        r.laneOffset += easedStep;
      }

      if (!r.isPlayer && !r.inPit) {
        if ((r.passSurgeCooldown || 0) > 0) r.passSurgeCooldown = Math.max(0, r.passSurgeCooldown - dt);
        if ((r.passSurgeTimer || 0) > 0) {
          r.passSurgeTimer = Math.max(0, r.passSurgeTimer - dt);
          const maxSurgeSpeed = (typeof MAX_SPEED !== "undefined" ? MAX_SPEED : r.baseSpeed * 1.18);
          r.speed = Math.min(maxSurgeSpeed, r.speed * 1.07);
        } else if ((r.passSurgeCooldown || 0) <= 0) {
          for (let j = 0; j < finalHeat.racers.length; j++) {
            const other = finalHeat.racers[j];
            if (other === r) continue;
            const rawDelta = (other.t - r.t + 1) % 1;
            const signedDelta = rawDelta > 0.5 ? rawDelta - 1 : rawDelta;
            const alongside = Math.abs(signedDelta) < 0.018 && Math.abs(other.laneOffset - r.laneOffset) < 13;
            if (alongside && Math.abs(r.targetLaneOffset - r.laneOffset) > 2) {
              r.passSurgeTimer = 0.55;
              r.passSurgeCooldown = 2.4;
              break;
            }
          }
        }
      }
      for (let i = 0; i < finalHeat.racers.length; i++) {
        const other = finalHeat.racers[i];
        if (other === r || other.finished || other.inPit) continue;
        const forwardDist = (other.t - r.t + 1) % 1;
        if (forwardDist > 0 && forwardDist < 0.014 && Math.abs(other.laneOffset - r.laneOffset) < 8) {
          const otherCrawling = (other.fuel !== undefined && other.fuel <= 2) || other.speed < r.speed * 0.72;
          const aiBypassBrake = !r.isPlayer && ((r.passSurgeTimer || 0) > 0 || otherCrawling);
          if (!aiBypassBrake) {
            r.speed = Math.min(r.speed, other.speed * 0.96);
          }
        }
      }
    }

    if (r.pitCooldown > 0) r.pitCooldown = Math.max(0, r.pitCooldown - dt);

    const inPitZone = r.t >= 0.72 && r.t <= 0.86;
    const playerSteeredToPit = r.isPlayer && inPitZone && r.laneOffset < -31;
    const wantsPit =
      (r.pitCooldown || 0) <= 0 &&
      inPitZone &&
      (
        (!r.isPlayer && r.lap >= 2 && r.fuel < 52) ||
        (r.isPlayer && (readPlayerControls().pitRequest || playerSteeredToPit) && r.fuel < 98)
      );

    if (wantsPit || r.inPit) {
      r.inPit = true;
      r.targetLaneOffset = -34; // inner pit lane
      r.laneOffset += (r.targetLaneOffset - r.laneOffset) * Math.min(1, dt * 3.0);
      r.speed = Math.max(0.04, r.speed - dt * 0.35);

      if (Math.abs(r.laneOffset - (-34)) < 6) {
        r.speed = 0.03;
        r.pitTimer += dt;
        r.fuel = Math.min(100, r.fuel + (100 / PIT_DURATION) * dt);

        const earlyExit = r.isPlayer && r.pitTimer > 0.35 && readPlayerControls().right;
        if (r.pitTimer >= PIT_DURATION || r.fuel >= 100 || earlyExit) {
          r.hasPitted = true;
          r.inPit = false;
          r.pitTimer = 0;
          r.pitCooldown = 4;
          if (!earlyExit) r.fuel = 100;
          r.targetLaneOffset = -6;
          if (r.isPlayer) {
            playCue(587.33, 0.14, 'sine', 880, 0.13);
            finalHeat.statusMessage = earlyExit
              ? 'SPLASH & GO • BACK ON TRACK!'
              : 'REFUELED • PUSH FOR THE CHECKERED FLAG!';
          }
        }
      }

    } else if (r.isPlayer) {
      // Crisp final-lap handling: hold your chosen line, match late-lap pace, and accelerate snappily
      const { left, right, throttle, brake } = readPlayerControls();
      const minLeftOffset = (r.t >= 0.72 && r.t <= 0.86 && (r.pitCooldown || 0) <= 0) ? -34 : -31;
      if (left) r.targetLaneOffset = Math.max(minLeftOffset, r.targetLaneOffset - 42 * dt);

      if (right) r.targetLaneOffset = Math.min(31, r.targetLaneOffset + 42 * dt);
      if (!left && !right) {
        // Gentle settle only when very close to the center groove so lines stay planted
        if (Math.abs(r.targetLaneOffset) < 6) {
          r.targetLaneOffset += (0 - r.targetLaneOffset) * Math.min(1, dt * 1.0);
        }
      }

      r.laneOffset += (r.targetLaneOffset - r.laneOffset) * Math.min(1, dt * 2.4);

      // Player slipstream drafting: tuck behind a car ahead for a speed surge
      let playerDrafting = false;
      for (const other of finalHeat.racers) {
        if (other === r || other.finished || other.inPit) continue;
        let ahead = other.t - r.t;
        if (ahead < 0) ahead += 1;
        if (ahead > 0.005 && ahead < 0.05 && Math.abs(other.laneOffset - r.laneOffset) < 16) {
          playerDrafting = true;
          break;
        }
      }

      let speedMult = 1.0;
      if (throttle) speedMult += 0.24;        // crisp full-throttle pull (up from 0.22)
      if (playerDrafting) speedMult += 0.14;  // rewarding slingshot pass (up from 0.12)
      if (brake) speedMult -= 0.18;
      if (r.lap === LAPS_TOTAL) speedMult += 0.08;
      if (r.boostTimer > 0) speedMult += 0.42;
      if (r.fuel <= 0) speedMult *= 0.65;

      const desiredSpeed = r.baseSpeed * speedMult;
      r.speed += (desiredSpeed - r.speed) * Math.min(1, dt * 3.2);

      // Aggressive AI: hunt boost pads, pass blocked lanes, draft, and push late
    } else {
      let slowBlockerAhead = false;
      for (const other of finalHeat.racers) {
        if (other === r || other.finished || other.inPit) continue;
        let ahead = other.t - r.t;
        if (ahead < 0) ahead += 1;
        const laneGap = Math.abs(other.laneOffset - r.laneOffset);
        const crawling = other.speed < r.speed * 0.72 || (other.fuel !== undefined && other.fuel <= 2);
        if (ahead > 0.002 && ahead < 0.085 && laneGap < 13 && crawling) {
          slowBlockerAhead = true;
          break;
        }
      }
      const THREE_LANES = slowBlockerAhead ? [-28, -10, 10, 28] : [-26, -9, 9, 26];

      // Pick a 3-lane line: bias toward an upcoming boost pad if one is close
      let desiredLane = THREE_LANES[Math.abs(r.name.length) % THREE_LANES.length];
      let bestPadDist = 0.22;

      for (const b of finalHeat.boosters) {
        if (b.cooldown > 0) continue;
        let ahead = b.t - r.t;
        if (ahead < 0) ahead += 1;
        if (ahead > 0.004 && ahead < bestPadDist) {
          bestPadDist = ahead;
          desiredLane = THREE_LANES.reduce((closest, lane) =>
            Math.abs(lane - b.lane) < Math.abs(closest - b.lane) ? lane : closest
          );
        }
      }

      // Check for traffic ahead and switch to a clear adjacent lane among [-22, 0, 22]
      let drafting = false;
      let blockedAhead = false;
      for (const other of finalHeat.racers) {
        if (other === r || other.finished || other.inPit) continue;
        let ahead = other.t - r.t;
        if (ahead < 0) ahead += 1;
        const laneGap = Math.abs(other.laneOffset - r.laneOffset);

        if (ahead > 0.005 && ahead < 0.05 && laneGap < 12) {
          drafting = true;
        }
        if (ahead > 0.002 && ahead < 0.045 && laneGap < 11) {
          blockedAhead = true;
        }
      }

      r.laneChangeTimer = (r.laneChangeTimer || 0) - dt;
      let hasSlowBlocker = false;
      for (let j = 0; j < finalHeat.racers.length; j++) {
        const other = finalHeat.racers[j];
        if (other === r || other.finished || other.inPit) continue;
        const ahead = (other.t - r.t + 1) % 1;
        const laneGap = Math.abs(other.laneOffset - r.laneOffset);
        const crawling = other.speed < r.speed * 0.72 || (other.fuel !== undefined && other.fuel <= 2);
        if (ahead > 0.002 && ahead < 0.085 && laneGap < 13 && crawling) {
          hasSlowBlocker = true;
          break;
        }
      }
      if (hasSlowBlocker && r.laneChangeTimer > 0.1) {
        r.laneChangeTimer = 0.1;
      }
      if (r.laneChangeTimer <= 0) {
        if (blockedAhead) {
          // Pick the clearest of the 3 lanes instead of staying stuck behind a blocker
          let bestLane = desiredLane;
          let bestScore = -Infinity;
          for (const lane of THREE_LANES) {
            let clearance = 1;
            for (const other of finalHeat.racers) {
              if (other === r || other.finished || other.inPit) continue;
              let ahead = other.t - r.t;
              if (ahead < 0) ahead += 1;
              if (ahead > -0.01 && ahead < 0.06 && Math.abs(other.laneOffset - lane) < 12) {
                clearance -= 0.6;
              }
            }
            const outerBonus = (typeof slowBlockerAhead !== "undefined" && slowBlockerAhead && Math.abs(lane) >= 26) ? 0.85 : 0;
            const score = clearance + outerBonus - Math.abs(lane - desiredLane) * 0.005;
            if (score > bestScore) {
              bestScore = score;
              bestLane = lane;
            }
          }
          r.targetLaneOffset = bestLane;
        } else {
          r.targetLaneOffset = desiredLane;
        }
        r.laneChangeTimer = 0.85 + Math.random() * 0.9;
      }

      // Keep AI locked within the 3-lane racing band
      const allowExtreme = ((r.passSurgeTimer || 0) > 0) || (typeof slowBlockerAhead !== "undefined" && slowBlockerAhead);
      const aiMaxLane = allowExtreme ? 28 : 26;
      r.targetLaneOffset = Math.max(-aiMaxLane, Math.min(aiMaxLane, r.targetLaneOffset));
      r.laneOffset += (r.targetLaneOffset - r.laneOffset) * Math.min(1, dt * 3.2);

      const leader = finalHeat.racers.reduce(
        (best, cur) => (cur.progressScore > best.progressScore ? cur : best),
        r
      );
      const behindLeader = Math.max(0, leader.progressScore - r.progressScore);
      const pushSurge = Math.sin(finalHeat.elapsed * 2.4 + r.name.length * 1.7) > 0.15 ? 0.06 : 0;

      let aiMult = (0.98 + pushSurge + Math.min(0.08, behindLeader * 0.20)) * AI_DIFFICULTY;
      if (drafting) aiMult += 0.06;
      if (r.lap === LAPS_TOTAL) aiMult += 0.05;
      if (r.boostTimer > 0) aiMult += 0.36;
      if (r.fuel <= 0) aiMult *= 0.48;
      if (r.lap === LAPS_TOTAL && !r.hasPitted && r.t > 0.88) {
        aiMult *= 0.65;
      }

      const desiredSpeed = r.baseSpeed * aiMult;
      r.speed += (desiredSpeed - r.speed) * Math.min(1, dt * 3.0);
    }


    if (r.boostTimer > 0) {
      r.boostTimer = Math.max(0, r.boostTimer - dt);
    }

    // Drain fuel
    const fuelRate = r.boostTimer > 0 ? FUEL_DRAIN_PER_SEC * 1.35 : FUEL_DRAIN_PER_SEC;
    r.fuel = Math.max(0, r.fuel - fuelRate * dt);

    // Booster pickup check
    for (const b of finalHeat.boosters) {
      if (b.cooldown > 0) continue;
      const distT = Math.abs(r.t - b.t);
      const distLane = Math.abs(r.laneOffset - b.lane);
      if (distT < 0.025 && distLane < 22) {
        r.boostTimer = BOOST_DURATION;
        b.cooldown = 3.0;
        if (r.isPlayer) {
          playCue(440, 0.12, 'sawtooth', 880, 0.11);
        }
      }
    }

    // Advance track progress & lap count
    const prevT = r.t;
    r.t += r.speed * dt;
    if (r.t >= 1) {
      r.t -= 1;
      if (prevT > 0.5) {
        if (r.lap >= LAPS_TOTAL) {
          r.finished = true;
          r.finishTime = finalHeat.elapsed;
        } else {
          r.lap += 1;
          if (r.isPlayer) {
            finalHeat.statusMessage =
              r.lap === LAPS_TOTAL
                ? (r.hasPitted ? 'FINAL LAP • ALL SET!' : 'FINAL LAP • PIT STOP STILL REQUIRED!')
                : `LAP ${r.lap}/${LAPS_TOTAL} • FUEL ${Math.round(r.fuel)}%`;
          }
        }
      }
    }

    r.progressScore = (r.lap - 1) + r.t + (r.finished ? 10 - (r.finishTime || 0) * 0.001 : 0);
  }

  function resolveCarCollisions(dt) {
    const racers = finalHeat.racers;
    const minLaneGap = 28;      // slightly wider side-by-side clearance (px)
    const minTrackGap = 0.048;  // slightly wider nose-to-tail gap
    const trackMinLane = -36;
    const trackMaxLane = 36;

    for (let pass = 0; pass < 6; pass++) {
      for (let i = 0; i < racers.length; i++) {
        for (let j = i + 1; j < racers.length; j++) {
          const a = racers[i];
          const b = racers[j];
          if ((a.finished && b.finished) || a.inPit || b.inPit) continue;

          let dT = a.t - b.t;
          if (dT > 0.5) dT -= 1;
          if (dT < -0.5) dT += 1;

          const dLane = a.laneOffset - b.laneOffset;

          if (Math.abs(dT) < minTrackGap && Math.abs(dLane) < minLaneGap) {
            const overlapT = minTrackGap - Math.abs(dT);
            const overlapLane = minLaneGap - Math.abs(dLane);

            if (overlapLane / minLaneGap < overlapT / minTrackGap) {
              const dir = dLane >= 0 ? 1 : -1;
              const push = overlapLane * 0.6;
              a.laneOffset += dir * push;
              b.laneOffset -= dir * push;

              // If one car hits the wall, push the other car the full remaining gap
              if (a.laneOffset > trackMaxLane) {
                b.laneOffset -= (a.laneOffset - trackMaxLane);
                a.laneOffset = trackMaxLane;
              } else if (a.laneOffset < trackMinLane) {
                b.laneOffset += (trackMinLane - a.laneOffset);
                a.laneOffset = trackMinLane;
              }
              if (b.laneOffset > trackMaxLane) {
                a.laneOffset -= (b.laneOffset - trackMaxLane);
                b.laneOffset = trackMaxLane;
              } else if (b.laneOffset < trackMinLane) {
                a.laneOffset += (trackMinLane - b.laneOffset);
                b.laneOffset = trackMinLane;
              }

              // Keep AI from snapping right back into the overlap
              if (!a.isPlayer) a.targetLaneOffset = a.laneOffset;
              if (!b.isPlayer) b.targetLaneOffset = b.laneOffset;
            } else {
              const dir = dT >= 0 ? 1 : -1;
              const push = overlapT * 0.6;
              a.t = (a.t + dir * push + 1) % 1;
              b.t = (b.t - dir * push + 1) % 1;

              if (dir > 0 && b.speed > a.speed) b.speed = a.speed * 0.92;
              if (dir < 0 && a.speed > b.speed) a.speed = b.speed * 0.92;
            }

            a.laneOffset = Math.max(trackMinLane, Math.min(trackMaxLane, a.laneOffset));
            b.laneOffset = Math.max(trackMinLane, Math.min(trackMaxLane, b.laneOffset));
          }
        }
      }
    }
  }

  function update(dt = 1 / 60) {
    function awardLiveFinalPoints(pts) {
      const amount = Math.floor(Number(pts) || 0);
      if (amount <= 0 || finalHeat.isDemoMode) return;
      if (typeof window.addGameScore === 'function') {
        window.syncHighScore = (val, force = false) => {
          const numeric = Math.max(0, Math.floor(Number(val) || 0));
          const next = force ? numeric : Math.max(highScore, numeric);
          if (next !== highScore) {
            highScore = next;
            localStorage.setItem('muscle_heist_high', highScore);
            if (highScoreEl) highScoreEl.textContent = formatScore(highScore);
          }
          return highScore;
        };
        window.addGameScore(amount);
      }
    }
    if (!finalHeat.active) return;

    const clampedDt = Math.min(dt, 0.05);
    finalHeat.elapsed += clampedDt;

    for (const b of finalHeat.boosters) {
      if (b.cooldown > 0) b.cooldown = Math.max(0, b.cooldown - clampedDt);
    }

    const paceLeader = Array.isArray(finalHeat.racers)

      ? finalHeat.racers.find((r) => r.isPaceLeader || r.isPolice)

      : null;

    const vipCar = Array.isArray(finalHeat.racers)

      ? finalHeat.racers.find((r) => r.isVIP)

      : null;

    if (vipCar && paceLeader && !vipCar.warmupPenaltyApplied && (((vipCar.t - paceLeader.t + 1.5) % 1) - 0.5) > 0.015 && (((vipCar.t - paceLeader.t + 1.5) % 1) - 0.5) < 0.25) {

      vipCar.warmupPenaltyApplied = true;
      finalHeat.blackFlagUntil = (finalHeat.elapsed || 0) + 6;

      vipCar.penaltyLaps = (vipCar.penaltyLaps || 0) + 1;

      vipCar.lap = (vipCar.lap || 1) - 1;

      finalHeat.statusMessage = 'VIP JUMPED WARM-UP - 1-LAP PENALTY';

    }

    if (finalHeat.phase === 'WARMUP') {
      for (const r of finalHeat.racers) {
        updateRacer(r, clampedDt);
      }
      resolveCarCollisions(clampedDt);
      updateNascarAudio();
      return;
    }

    if (finalHeat.phase === 'COUNTDOWN') {
      finalHeat.countdownTimer += clampedDt;
      const step = Math.floor(finalHeat.countdownTimer / 0.85);
      const nextVal = 3 - step;

      if (nextVal !== finalHeat.countdownValue) {
        finalHeat.countdownValue = nextVal;
        if (nextVal > 0) {
          finalHeat.statusMessage = `GET READY... ${nextVal}`;
          playCue(440 + (3 - nextVal) * 110, 0.14, 'triangle', 440 + (3 - nextVal) * 110, 0.12);
        } else {
          launchRace();
          return;
        }
      }
      for (const r of finalHeat.racers) {
        updateRacer(r, clampedDt);
      }
      updateNascarAudio();
      return;
    }

    if (finalHeat.phase === 'RACING') {
      for (const r of finalHeat.racers) {
        updateRacer(r, clampedDt);
      }

      resolveCarCollisions(clampedDt);
      const ranked = [...finalHeat.racers].sort((a, b) => b.progressScore - a.progressScore);
      const player = finalHeat.racers.find((r) => r.isPlayer);

      if (player && !player.finished && !finalHeat.isDemoMode) {
        if (player._lastScoredLap === undefined) {
          player._lastScoredLap = player.lap || 1;
        } else if (player.lap > player._lastScoredLap) {
          awardLiveFinalPoints(500);
          player._lastScoredLap = player.lap;
        }

        const playerRank = ranked.indexOf(player); // 0 = 1st, 1 = 2nd, etc.
        if (player._lastRank === undefined) {
          player._lastRank = playerRank;
        } else if (playerRank >= 0 && playerRank < player._lastRank) {
          const positionsGained = player._lastRank - playerRank;
          awardLiveFinalPoints(positionsGained * 250);
          player._lastRank = playerRank;
        } else if (playerRank > player._lastRank) {
          player._lastRank = playerRank;
        }

        player._scoreTickTimer = (player._scoreTickTimer || 0) + clampedDt;
        if (player._scoreTickTimer >= 1.0) {
          player._scoreTickTimer -= 1.0;
          if (playerRank === 0) awardLiveFinalPoints(180);
          else if (playerRank === 1) awardLiveFinalPoints(100);
          else if (playerRank === 2) awardLiveFinalPoints(45);
        }
      }

      const hasRacers = Array.isArray(finalHeat.racers) && finalHeat.racers.length > 0;
      const allDone = hasRacers && finalHeat.racers.every((r) => r.finished);

      if (hasRacers && ((player && player.finished) || allDone)) {
        finalHeat.podium = ranked.slice(0, 3);
        const playerEntry = ranked.find((r) => r && r.isPlayer);
        const playerRank = ranked.findIndex((r) => r && r.isPlayer);

        const placementBonus =
          playerRank === 0 ? 15000 :
            playerRank === 1 ? 10000 :
              playerRank === 2 ? 7500 :
                playerRank >= 0 ? Math.max(1000, 6000 - playerRank * 800) : 0;

        const fallbackScore =
          (playerEntry && (playerEntry.score ?? playerEntry.points)) ??
          (playerEntry
            ? placementBonus +
            Math.round((playerEntry.lap || 0) * 1200) +
            Math.round((playerEntry.fuel || 0) * 25)
            : 0);

        const globalScore =
          typeof window.getGameScore === 'function'
            ? Number(window.getGameScore())
            : NaN;

        // If a finish/placement bonus exists separately and isn't already in window.getGameScore(),
        // award it once here before reading the unified total.
        const baseScore = Number.isFinite(globalScore) ? globalScore : fallbackScore;

        finalHeat.finalRunScore = Math.max(0, Math.floor(Number(baseScore) || 0));
        finalHeat.pendingScore = finalHeat.finalRunScore;
        finalHeat.phaseTimer = playerRank >= 0 && playerRank < 3 ? 6.0 : 4.0;
        finalHeat.phase = 'PODIUM';
        playVictoryFanfare();
      }
    } else if (finalHeat.phase === 'PODIUM') {
      finalHeat.phaseTimer = Math.max(0, (finalHeat.phaseTimer || 0) - clampedDt);
      if (finalHeat.phaseTimer <= 0) {
        const qualifies =
          !finalHeat.isDemoMode &&
          typeof qualifiesForHighScore === 'function' &&
          qualifiesForHighScore(finalHeat.finalRunScore || 0);

        if (qualifies) {
          finalHeat.entryInitials = ['A', 'A', 'A'];
          finalHeat.entryIndex = 0;
          finalHeat.highScoreTimer = 15;
          finalHeat.phaseTimer = 25.0; // hard cap: auto-submit at 0
          finalHeat.phase = 'NAME_ENTRY';
        } else {
          finalHeat.phaseTimer = 5.0;
          finalHeat.phase = 'HIGH_SCORES';
        }
      }
    } else if (finalHeat.phase === 'NAME_ENTRY') {
      finalHeat.highScoreTimer = Math.max(0, (finalHeat.highScoreTimer || 0) - clampedDt);
      if (finalHeat.highScoreTimer <= 0) {
        finalHeat.highScores = loadHighScores(); // make sure the board is loaded
        finalHeat.phase = 'HIGH_SCORES';
        finalHeat.phaseTimer = 8;                // <-- Add this line!
      }

    } else if (finalHeat.phase === 'HIGH_SCORES') {
      if (typeof syncMobileInitialsOverlay === 'function') syncMobileInitialsOverlay();
      finalHeat.phaseTimer = Math.max(0, (finalHeat.phaseTimer || 0) - clampedDt);
      if (finalHeat.phaseTimer <= 0) {
        cleanup();
        finalHeat.phase = 'IDLE';
        if (typeof window.finishFinalHeatToDemo === 'function') {
          window.finishFinalHeatToDemo();
        }
      }
    }

    if (finalHeat.active) {
      updateNascarAudio();
    }
  }

  function drawHud(ctx, canvas) {
    const player = finalHeat.racers.find((r) => r.isPlayer);
    if (!player) return;

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.fillRect(16, 16, canvas.width - 32, 54);
    ctx.strokeStyle = '#334155';
    ctx.strokeRect(16, 16, canvas.width - 32, 54);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(
      `FINAL HEAT • LAP ${Math.min(player.lap, LAPS_TOTAL)}/${LAPS_TOTAL} • FUEL ${Math.round(player.fuel)}% • PIT ${player.hasPitted ? 'DONE' : 'NEEDED'}`,
      30,
      38
    );

    ctx.fillStyle = '#94a3b8';
    ctx.font = '12px sans-serif';
    const vipRacer = Array.isArray(finalHeat.racers) ? finalHeat.racers.find((r) => r.isVIP) : null;
    const showPenaltyHud = finalHeat.phase === 'RACING' && (finalHeat.elapsed || 0) <= (finalHeat.blackFlagUntil || 0);
    const vipHudTag = (showPenaltyHud && vipRacer && vipRacer.penaltyLaps > 0) ? '  |  VIP: PENALTY -' + vipRacer.penaltyLaps + 'L' : '';
    ctx.fillText(`${finalHeat.statusMessage}  |  A/D or ←/→: Lane • W/S or ↑/↓: Pace • P/Shift: Pit` + vipHudTag, 30, 58);
    ctx.restore();
  }

  function getActiveRaceFlag() {
    const racers = Array.isArray(finalHeat.racers) ? finalHeat.racers : [];
    const player = racers.find((r) => r.isPlayer);
    const vip = racers.find((r) => r.isVIP);
    const finishPhases = ['FINISHED', 'FINISH', 'PODIUM', 'RESULTS', 'GAME_OVER', 'NAME_ENTRY', 'HIGH_SCORES'];

    if (finishPhases.includes(finalHeat.phase) || (player && player.finished)) {
      return { name: 'CHECKERED', color: '#f8fafc', label: 'CHECKERED FLAG' };
    }
    if (finalHeat.phase !== 'RACING') {
      return { name: 'NONE', color: null, label: '' };
    }

    const totalLaps = (typeof LAPS_TOTAL !== 'undefined')
      ? LAPS_TOTAL
      : (finalHeat.totalLaps || 3);
    const leaderLap = racers.reduce((max, r) => Math.max(max, r.lap || 0), 0);

    if (leaderLap >= totalLaps) {
      return { name: 'WHITE', color: '#f8fafc', label: 'WHITE FLAG' };
    }
    if (vip && vip.penaltyLaps > 0 && (finalHeat.elapsed || 0) <= (finalHeat.blackFlagUntil || 0)) {
      return { name: 'BLACK', color: '#0f172a', label: 'BLACK FLAG - VIP' };
    }
    const hazard = racers.some((r) => {
      if (r.inPit || r.finished) return false;
      const lowFuel = r.fuel !== undefined && r.fuel <= 5;
      const slowSpeed = r.baseSpeed ? r.speed < r.baseSpeed * 0.65 : r.speed < 0.06;
      return lowFuel || slowSpeed;
    });
    if (hazard) {
      return { name: 'YELLOW', color: '#facc15', label: 'CAUTION' };
    }
    return { name: 'GREEN', color: '#22c55e', label: 'GREEN FLAG' };
  }

  function drawFlagmanStand(ctx, canvas, nowSec = performance.now() * 0.001, anchorOverride = null) {
    const flag = getActiveRaceFlag();
    const pt = anchorOverride || getTrackPoint(0, -48, canvas);
    ctx.save();
    ctx.translate(pt.x, pt.y);

    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    ctx.fillRect(-10, -8, 20, 16);
    ctx.strokeRect(-10, -8, 20, 16);

    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(0, -1, 4, 0, Math.PI * 2);
    ctx.fill();

    if (flag.name !== 'NONE') {
      // Static, upright flag on a clean pole — easy to read at a glance
      ctx.save();
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(0, -30);
      ctx.stroke();

      const fx = 1, fy = -30, fw = 24, fh = 15;
      if (flag.name === 'CHECKERED') {
        const cols = 4, rows = 3, cw = fw / cols, ch = fh / rows;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            ctx.fillStyle = (r + c) % 2 === 0 ? '#f8fafc' : '#0f172a';
            ctx.fillRect(fx + c * cw, fy + r * ch, cw, ch);
          }
        }
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1;
        ctx.strokeRect(fx, fy, fw, fh);
      } else {
        ctx.fillStyle = flag.color;
        ctx.fillRect(fx, fy, fw, fh);
        ctx.strokeStyle = flag.name === 'BLACK' ? '#f8fafc' : 'rgba(15,23,42,0.45)';
        ctx.lineWidth = 1.25;
        ctx.strokeRect(fx, fy, fw, fh);
      }
      ctx.restore();

      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = flag.name === 'BLACK' ? '#f8fafc' : flag.color;
      ctx.fillText(flag.label, 0, 20);
    }

    ctx.restore();
  }

  function drawPodium(ctx, canvas) {
    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.84)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const cx = canvas.width * 0.5;
    const cy = canvas.height * 0.52;

    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('4TH HEAT FINAL PODIUM', cx, cy - 135);

    const order = [
      { idx: 1, label: '2ND', height: 85, dx: -135, color: '#cbd5e1' },
      { idx: 0, label: '1ST', height: 120, dx: 0, color: '#facc15' },
      { idx: 2, label: '3RD', height: 65, dx: 135, color: '#fb923c' }
    ];

    order.forEach((slot) => {
      const entry = finalHeat.podium[slot.idx];
      if (!entry) return;
      const boxW = 115;
      const x = cx + slot.dx - boxW / 2;
      const y = cy + 65 - slot.height;

      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x, y, boxW, slot.height);
      ctx.strokeStyle = slot.color;
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, boxW, slot.height);

      ctx.fillStyle = slot.color;
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(slot.label, cx + slot.dx, y - 28);

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(entry.name, cx + slot.dx, y - 10);
    });

    ctx.restore();
  }
  function drawInnerOvalHUD(ctx, canvas) {
    if (!finalHeat || !Array.isArray(finalHeat.racers) || finalHeat.racers.length === 0) return;

    const cx = canvas.width * 0.5;
    const cy = canvas.height * 0.52;

    const sorted = finalHeat.racers
      .filter((r) => !r.isPaceCar)
      .slice()
      .sort((a, b) => {
        const aScore = (a.lap || 0) + (a.t || 0);
        const bScore = (b.lap || 0) + (b.t || 0);
        return bScore - aScore;
      });

    const player =
      finalHeat.racers.find((r) => r.isPlayer || r.id === 'player') ||
      sorted[0];

    ctx.save();
    ctx.textAlign = 'center';

    // Top 3 intermediate standings
    ctx.font = 'bold 12px Courier New';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('TOP 3', cx, cy - 36);

    const medals = ['#ffd166', '#e2e8f0', '#cd7f32'];
    sorted.slice(0, 3).forEach((r, idx) => {
      const isPlayer = r === player;
      const label = isPlayer ? 'YOU' : (r.name || r.id || `CAR ${idx + 1}`);
      const lapDisplay = Math.min(finalHeat.lapsTotal || 8, (r.lap || 0) + 1);
      ctx.font = isPlayer ? 'bold 13px Courier New' : '12px Courier New';
      ctx.fillStyle = isPlayer ? '#00f5d4' : medals[idx];
      ctx.fillText(`${idx + 1}. ${label}  L${lapDisplay}`, cx, cy - 18 + idx * 16);
    });

    // Fuel gauge (0–100)
    const fuel = Math.max(0, Math.min(100, typeof player?.fuel === 'number' ? player.fuel : 100));
    const pct = fuel / 100;
    const barW = 120;
    const barH = 10;
    const barX = cx - barW / 2;
    const barY = cy + 34;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fillRect(barX, barY, barW, barH);

    ctx.fillStyle = pct > 0.5 ? '#4ade80' : pct > 0.25 ? '#ffbe0b' : '#ef4444';
    ctx.fillRect(barX, barY, barW * pct, barH);

    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(barX, barY, barW, barH);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 10px Courier New';
    ctx.fillText(`FUEL ${Math.round(fuel)}%`, cx, barY + barH + 13);

    ctx.restore();
  }

  function drawHighScoreOverlay(ctx, canvas) {
    const w = canvas.width;
    const h = canvas.height;
    const board = Array.isArray(finalHeat.highScores) ? finalHeat.highScores : [];

    ctx.save();
    ctx.fillStyle = 'rgba(9, 13, 22, 0.86)';
    ctx.fillRect(0, 0, w, h);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 32px monospace';

    syncMobileInitialsOverlay();
    if (finalHeat.phase === 'NAME_ENTRY') {
      ctx.fillText('NEW HIGH SCORE!', w / 2, h * 0.22);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '20px monospace';
      ctx.fillText(`SCORE: ${finalHeat.finalRunScore ?? finalHeat.pendingScore ?? 0}`, w / 2, h * 0.30);

      const initials = Array.isArray(finalHeat.entryInitials)
        ? finalHeat.entryInitials
        : ['A', 'A', 'A'];
      const activeIdx = finalHeat.entryIndex || 0;

      for (let i = 0; i < 3; i++) {
        const x = w / 2 + (i - 1) * 70;
        const y = h * 0.48;
        ctx.strokeStyle = i === activeIdx ? '#facc15' : '#64748b';
        ctx.lineWidth = i === activeIdx ? 3 : 1.5;
        ctx.strokeRect(x - 24, y - 34, 48, 52);

        ctx.fillStyle = i === activeIdx ? '#facc15' : '#f8fafc';
        ctx.font = 'bold 34px monospace';
        ctx.fillText(initials[i] || 'A', x, y + 6);
      }

      ctx.fillStyle = '#94a3b8';
      ctx.font = '15px monospace';
      ctx.fillText('ARROWS / A-Z TO EDIT  •  ENTER TO SAVE', w / 2, h * 0.64);
    } else if (finalHeat.phase === 'HIGH_SCORES') {
      if (typeof syncMobileInitialsOverlay === 'function') syncMobileInitialsOverlay();
      ctx.fillText('HIGH SCORES', w / 2, h * 0.22);

      ctx.font = '22px monospace';
      board.slice(0, 5).forEach((entry, idx) => {
        const y = h * 0.34 + idx * 42;
        ctx.fillStyle = '#e2e8f0';
        ctx.textAlign = 'left';
        ctx.fillText(`${idx + 1}. ${entry.initials}`, w / 2 - 130, y);
        ctx.textAlign = 'right';
        ctx.fillText(`${entry.score}`, w / 2 + 130, y);
      });

      ctx.textAlign = 'center';
      ctx.fillStyle = '#94a3b8';
      ctx.font = '15px monospace';
      ctx.fillText('', w / 2, h * 0.72);
      //PRESS ENTER TO CONTINUE
    }

    ctx.restore();
  }
  function draw(ctx, canvas) {
    if (!finalHeat.active) return;

    ctx.save();
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    drawTrack(ctx, canvas);
    drawInnerOvalHUD(ctx, canvas);
    drawCars(ctx, canvas);
    drawFlagmanStand(ctx, canvas);
    drawHud(ctx, canvas);
    drawCountdownOverlay(ctx, canvas);

    const endFlagAnchor = { x: canvas.width * 0.5, y: canvas.height * 0.88 };
    if (finalHeat.phase === 'PODIUM') {
      drawPodium(ctx, canvas);
      drawFlagmanStand(ctx, canvas, performance.now() * 0.001, endFlagAnchor);
    } else if (finalHeat.phase === 'NAME_ENTRY' || finalHeat.phase === 'HIGH_SCORES') {
      drawHighScoreOverlay(ctx, canvas);
      drawFlagmanStand(ctx, canvas, performance.now() * 0.001, endFlagAnchor);
    }

    ctx.restore();
  }

  function cleanup() {
    if (typeof nascarAudio !== 'undefined' && nascarAudio.ready && nascarAudio.ctx && nascarAudio.masterGain) {
      nascarAudio.masterGain.gain.setTargetAtTime(0.0001, nascarAudio.ctx.currentTime, 0.05);
    }
    finalHeat.active = false;
    if (typeof document !== 'undefined') document.body.classList.remove('final-heat-controls');
    if (nascarAudio && nascarAudio.ctx && nascarAudio.masterGain) {
      nascarAudio.masterGain.gain.setTargetAtTime(0.0001, nascarAudio.ctx.currentTime, 0.05);
    }

    finalHeat.phase = 'WARMUP';
    finalHeat.racers = [];
    finalHeat.boosters = [];
    finalHeat.podium = [];
    finalHeat.podiumTimer = 0;
    finalHeat.celebrationPlayed = false;
    resetHighScoreFlowState();
  }

  window.finalHeat = {
    start,
    update,
    draw,
    cleanup,
    get state() {
      return finalHeat;
    }
  };

  const HIGH_SCORE_STORAGE_KEY = 'v8Getaway_highScores_v1';
  const MAX_HIGH_SCORES = 5;
  const DEFAULT_HIGH_SCORES = [
    { initials: 'V8R', score: 15000 },
    { initials: 'ACE', score: 10000 },
    { initials: 'NIT', score: 7500 },
    { initials: 'DRF', score: 5000 },
    { initials: 'COP', score: 2500 },
  ];

  function normalizeHighScores(list) {
    if (!Array.isArray(list)) return DEFAULT_HIGH_SCORES.slice();
    return list
      .filter((entry) => entry && typeof entry.score === 'number' && Number.isFinite(entry.score))
      .map((entry) => ({
        initials: String(entry.initials || 'AAA')
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, '')
          .slice(0, 3)
          .padEnd(3, 'A'),
        score: Math.max(0, Math.floor(entry.score)),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_HIGH_SCORES);
  }

  function loadHighScores() {
    let board;
    try {
      const raw = localStorage.getItem(HIGH_SCORE_STORAGE_KEY);
      board = raw ? normalizeHighScores(JSON.parse(raw)) : DEFAULT_HIGH_SCORES.slice();
    } catch {
      board = DEFAULT_HIGH_SCORES.slice();
    }
    if (board.length > 0 && typeof window.syncHighScore === 'function') {
      window.syncHighScore(board[0].score);
    }
    return board;
  }

  function saveHighScores(scores) {
    const normalized = normalizeHighScores(scores);
    try {
      localStorage.setItem(HIGH_SCORE_STORAGE_KEY, JSON.stringify(normalized));
    } catch { }
    if (normalized.length > 0 && typeof window.syncHighScore === 'function') {
      window.syncHighScore(normalized[0].score);
    }
    return normalized;
  }

  function qualifiesForHighScore(score) {
    if (typeof score !== 'number' || !Number.isFinite(score) || score <= 0) return false;
    const board = loadHighScores();
    if (board.length < MAX_HIGH_SCORES) return true;
    return score > board[board.length - 1].score;
  }

  const HIGH_SCORE_INITIAL_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

  function initHighScoreFlow(score) {
    const numericScore = Math.max(0, Math.floor(Number(score) || 0));
    const board = loadHighScores();
    finalHeat.finalRunScore = numericScore;
    finalHeat.highScores = board;
    finalHeat.entryInitials = ['A', 'A', 'A'];
    finalHeat.entryIndex = 0;
    finalHeat.highScoreTimer = 15;
    finalHeat.phase = qualifiesForHighScore(numericScore) ? 'NAME_ENTRY' : 'HIGH_SCORES';
  }

  // DevTools smoke helper (doesn't alter active race state unless called)
  window.testHighScore = function (fakeScore = 20000) {
    if (typeof finalHeat !== 'object' || !finalHeat) return null;

    finalHeat.active = true;
    if (typeof document !== 'undefined') document.body.classList.add('final-heat-controls');
    initHighScoreFlow(fakeScore);

    return {
      score: finalHeat.finalRunScore,
      phase: finalHeat.phase,
      board: finalHeat.highScores,
    };
  };

  function cycleInitialLetter(delta) {
    const idx = finalHeat.entryIndex || 0;
    const current = finalHeat.entryInitials?.[idx] || 'A';
    const pos = HIGH_SCORE_INITIAL_CHARS.indexOf(current);
    const nextPos = (pos + delta + HIGH_SCORE_INITIAL_CHARS.length) % HIGH_SCORE_INITIAL_CHARS.length;
    finalHeat.entryInitials[idx] = HIGH_SCORE_INITIAL_CHARS[nextPos];
    finalHeat.highScoreTimer = 15;
  }

  const MOBILE_INITIALS_CHARS = HIGH_SCORE_INITIAL_CHARS || 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let mobileInitialsEl = null;
  let mobileInitialsSubmitting = false;

  function ensureMobileInitialsOverlay() {
    if (mobileInitialsEl || typeof document === 'undefined') return mobileInitialsEl;

    if (!document.getElementById('v8-mobile-initials-style')) {
      const style = document.createElement('style');
      style.id = 'v8-mobile-initials-style';
      style.textContent = `
        #v8-mobile-initials[hidden] { display: none; }
        #v8-mobile-initials {
          position: fixed; inset: 0; z-index: 9999;
          display: grid; place-items: center; padding: 16px;
          background: rgba(5, 8, 15, 0.78);
          pointer-events: auto;
        }
        .v8-mi-card {
          width: min(360px, 100%);
          background: #121622; border: 2px solid #f59e0b; border-radius: 14px;
          padding: 20px; color: #f8fafc; font-family: monospace; text-align: center;
          touch-action: manipulation;
        }
        .v8-mi-title { font-size: 20px; font-weight: 800; color: #fbbf24; letter-spacing: 1px; }
        .v8-mi-score { margin-top: 6px; font-size: 14px; color: #cbd5e1; }
        .v8-mi-slots { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin: 16px 0; }
        .v8-mi-col { display: flex; flex-direction: column; gap: 6px; }
        .v8-mi-btn, .v8-mi-slot {
          min-height: 48px; border-radius: 8px; font-family: monospace; font-weight: 700;
          border: 1px solid rgba(255,255,255,0.22); background: #1e2538; color: #f8fafc;
          touch-action: manipulation;
        }
        .v8-mi-btn { font-size: 20px; }
        .v8-mi-slot { font-size: 30px; background: #29334d; border-color: #f59e0b; }
        .v8-mi-submit {
          width: 100%; min-height: 52px; border: 0; border-radius: 10px;
          background: #f59e0b; color: #0f172a; font-family: monospace;
          font-size: 18px; font-weight: 900; letter-spacing: 0.5px;
          touch-action: manipulation;
        }
      `;
      document.head.appendChild(style);
    }

    const wrap = document.createElement('div');
    wrap.id = 'v8-mobile-initials';
    wrap.hidden = true;
    wrap.innerHTML =
      '<div class="v8-mi-card" role="dialog" aria-label="Enter initials">' +
      '<div class="v8-mi-title">NEW HIGH SCORE!</div>' +
      '<div class="v8-mi-score" id="v8-mi-score">SCORE: 0</div>' +
      '<div class="v8-mi-slots">' +
      [0, 1, 2].map((i) =>
        '<div class="v8-mi-col" data-idx="' + i + '">' +
        '<button type="button" class="v8-mi-btn" data-dir="1" aria-label="Next character ' + (i + 1) + '">&#9650;</button>' +
        '<button type="button" class="v8-mi-slot" aria-label="Character ' + (i + 1) + '">A</button>' +
        '<button type="button" class="v8-mi-btn" data-dir="-1" aria-label="Previous character ' + (i + 1) + '">&#9660;</button>' +
        '</div>'
      ).join('') +
      '</div>' +
      '<button type="button" class="v8-mi-submit" id="v8-mi-submit">SAVE SCORE</button>' +
      '</div>';

    ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'click'].forEach((evt) => {
      wrap.addEventListener(evt, (e) => e.stopPropagation(), { passive: false });
    });

    wrap.querySelectorAll('.v8-mi-col').forEach((col) => {
      const idx = Number(col.dataset.idx);
      const step = (delta) => {
        if (!Array.isArray(finalHeat.entryInitials) || finalHeat.entryInitials.length < 3) {
          finalHeat.entryInitials = ['A', 'A', 'A'];
        }
        finalHeat.entryIndex = idx;
        const cur = finalHeat.entryInitials[idx] || 'A';
        const pos = Math.max(0, MOBILE_INITIALS_CHARS.indexOf(cur));
        const next = (pos + delta + MOBILE_INITIALS_CHARS.length) % MOBILE_INITIALS_CHARS.length;
        finalHeat.entryInitials[idx] = MOBILE_INITIALS_CHARS[next];
        finalHeat.highScoreTimer = 15;
        if (navigator.vibrate) { try { navigator.vibrate(10); } catch { } }
        syncMobileInitialsOverlay();
      };

      col.querySelectorAll('.v8-mi-btn').forEach((btn) => {
        btn.addEventListener('click', (e) => { e.preventDefault(); step(Number(btn.dataset.dir)); });
      });
      col.querySelector('.v8-mi-slot').addEventListener('click', (e) => { e.preventDefault(); step(1); });
    });

    wrap.querySelector('#v8-mi-submit').addEventListener('click', (e) => {
      e.preventDefault();
      if (mobileInitialsSubmitting || finalHeat.phase !== 'NAME_ENTRY') return;
      mobileInitialsSubmitting = true;
      try {
        if (!Array.isArray(finalHeat.entryInitials) || finalHeat.entryInitials.length < 3) {
          finalHeat.entryInitials = ['A', 'A', 'A'];
        }
        const initials = finalHeat.entryInitials.join('');
        const score = finalHeat.finalRunScore ?? finalHeat.pendingScore ?? window.getGameScore?.() ?? 0;
        commitHighScoreEntry();
        if (typeof submitHighScoreToFirebase === 'function') {
          submitHighScoreToFirebase(initials, score);
        }
        window.dispatchEvent(new CustomEvent('v8:highscores-updated', {
          detail: { highScores: finalHeat.highScores }
        }));
      } finally {
        mobileInitialsSubmitting = false;
        syncMobileInitialsOverlay();
      }
    });

    document.body.appendChild(wrap);
    mobileInitialsEl = wrap;
    return wrap;
  }

  function syncMobileInitialsOverlay() {
    const el = ensureMobileInitialsOverlay();
    if (!el) return;
    const show = Boolean(finalHeat && finalHeat.active && finalHeat.phase === 'NAME_ENTRY');
    el.hidden = !show;
    if (!show) return;

    const initials = Array.isArray(finalHeat.entryInitials) && finalHeat.entryInitials.length === 3
      ? finalHeat.entryInitials
      : ['A', 'A', 'A'];
    const activeIdx = Math.max(0, Math.min(2, finalHeat.entryIndex || 0));
    const score = finalHeat.finalRunScore ?? finalHeat.pendingScore ?? window.getGameScore?.() ?? 0;

    const scoreEl = el.querySelector('#v8-mi-score');
    if (scoreEl) scoreEl.textContent = 'SCORE: ' + score;

    el.querySelectorAll('.v8-mi-slot').forEach((slot, i) => {
      slot.textContent = initials[i] || 'A';
      slot.style.outline = i === activeIdx ? '2px solid #fef08a' : 'none';
    });
  }
  function commitHighScoreEntry() {
    const initials = (finalHeat.entryInitials || ['A', 'A', 'A']).join('');
    const nextBoard = loadHighScores().concat({
      initials,
      score: finalHeat.finalRunScore || 0,
    });
    finalHeat.highScores = saveHighScores(nextBoard);
    finalHeat.phase = 'HIGH_SCORES';
    finalHeat.highScoreTimer = 8;
    finalHeat.phaseTimer = 8; // <-- Add this line!
  }
  function resetHighScoreFlowState() {
    finalHeat.finalRunScore = 0;
    finalHeat.entryInitials = ['A', 'A', 'A'];
    finalHeat.entryIndex = 0;
    finalHeat.highScoreTimer = 0;
    finalHeat.highScoreHandled = false;
  }

  function finishHighScoreFlow() {
    finalHeat.highScoreTimer = 0;
    finalHeat.phaseTimer = 5.0;
    finalHeat.phase = 'HIGH_SCORES';
  }

  function handleHighScoreKeyDown(e) {
    if (!finalHeat.active) return false;

    syncMobileInitialsOverlay();
    if (finalHeat.phase === 'NAME_ENTRY') {
      if (!Array.isArray(finalHeat.entryInitials) || finalHeat.entryInitials.length < 3) {
        finalHeat.entryInitials = ['A', 'A', 'A'];
      }
      const key = e.key;
      if (/^[a-z0-9]$/i.test(key)) {
        e.preventDefault();
        const idx = Math.max(0, Math.min(2, finalHeat.entryIndex || 0));
        finalHeat.entryInitials[idx] = key.toUpperCase();
        finalHeat.entryIndex = Math.min(2, idx + 1);
        finalHeat.highScoreTimer = 15;
        return true;
      }

      if (key === 'ArrowDown' || key === 's' || key === 'S') {
        e.preventDefault();
        cycleInitialLetter(-1);
        return true;
      }
      if (key === 'ArrowLeft' || key === 'a' || key === 'A' || key === 'Backspace') {
        e.preventDefault();
        finalHeat.entryIndex = Math.max(0, (finalHeat.entryIndex || 0) - 1);
        finalHeat.highScoreTimer = 15;
        return true;
      }
      if (key === 'ArrowRight' || key === 'd' || key === 'D') {
        e.preventDefault();
        finalHeat.entryIndex = Math.min(2, (finalHeat.entryIndex || 0) + 1);
        finalHeat.highScoreTimer = 15;
        return true;
      }
      if (key === 'Enter') {
        e.preventDefault();

        const initials = finalHeat.entryInitials.join('');
        const score = finalHeat.finalRunScore ?? finalHeat.pendingScore ?? window.getGameScore?.() ?? 0;

        // 1. Commit locally as usual
        commitHighScoreEntry();

        // 2. Safely try sending to Firebase (no crash if it's offline/blocked!)
        if (typeof window.submitHighScoreToFirebase === 'function') {
          window.submitHighScoreToFirebase(initials, score);
        } else {
          console.warn("submitHighScoreToFirebase is not defined. High score saved locally only.");
        }

        return true;
      }
    } // Closes: if (finalHeat.phase === 'NAME_ENTRY')
  } // Closes: function handleHighScoreKeyDown(e)

  function loadGlobalHighScoresFromFirebase() {
    if (typeof firebase === 'undefined' || !firebase.database) return;

    firebase.database().ref('leaderboard')
      .orderByChild('score')
      .limitToLast(5)
      .once('value')
      .then((snapshot) => {
        const entries = [];
        snapshot.forEach((child) => {
          const val = child.val();
          if (val && typeof val.score === 'number') {
            entries.push({ initials: val.initials || 'AAA', score: val.score });
          }
        });

        if (entries.length > 0) {
          entries.sort((a, b) => b.score - a.score);
          const synced = normalizeHighScores(entries);
          finalHeat.highScores = synced;
          try {
            localStorage.setItem(HIGH_SCORE_STORAGE_KEY, JSON.stringify(synced));
            localStorage.setItem('muscle_heist_high', String(synced[0]?.score ?? 0));
          } catch { }
          if (typeof window.syncHighScore === 'function') {
            window.syncHighScore(synced[0]?.score ?? 0, true);
          }
          window.dispatchEvent(new CustomEvent('v8:highscores-updated', {
            detail: { highScores: finalHeat.highScores }
          }));

        }
      })
      .catch((err) => console.warn('Could not load global high scores:', err));
  }

  loadGlobalHighScoresFromFirebase();

  window.addEventListener('keydown', (e) => {
    handleHighScoreKeyDown(e);
  });
})();



