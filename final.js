(() => {
  const LAPS_TOTAL = 3;
  const PIT_DURATION = 1.4; // seconds to refuel
  const FUEL_DRAIN_PER_SEC = 7.5;
  const BOOST_DURATION = 0.85;

  const finalHeat = {
    active: false,
    phase: 'RACING', // 'RACING' | 'PODIUM'
    elapsed: 0,
    lapsTotal: LAPS_TOTAL,
    racers: [],
    boosters: [],
    podium: [],
    celebrationPlayed: false,
    statusMessage: 'LAPS 1/3 • PIT STOP REQUIRED FOR FUEL'
  };

  function getTrackPoint(t, laneOffset = 0, canvas = { width: 960, height: 600 }) {
    const cx = canvas.width * 0.5;
    const cy = canvas.height * 0.51;
    // Extend outer edge as close to canvas bounds as safely possible (leaving room for outer barrier + HUD)
    const rx = Math.max(220, canvas.width * 0.5 - 56) + laneOffset;
    const ry = Math.max(140, canvas.height * 0.5 - 58) + laneOffset;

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

    // Outer steel barrier & apron right near the screen edge
    traceOval(0);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 98;
    ctx.stroke();

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 90;
    ctx.stroke();

    // Red & white outer perimeter rumble curb
    traceOval(41);
    ctx.setLineDash([16, 16]);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.lineDashOffset = 16;
    ctx.strokeStyle = '#f8fafc';
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;

    // Main wide racing asphalt
    traceOval(0);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 78;
    ctx.stroke();

    // Subtle multi-lane dashed dividers
    [-14, 14].forEach((laneOff) => {
      traceOval(laneOff);
      ctx.setLineDash([12, 18]);
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.25)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });
    ctx.setLineDash([]);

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

    // Start / Finish checkered line at t = 0
    const sfInner = getTrackPoint(0, -38, canvas);
    const sfOuter = getTrackPoint(0, 38, canvas);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(sfInner.x, sfInner.y);
    ctx.lineTo(sfOuter.x, sfOuter.y);
    ctx.stroke();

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

  function drawCars(ctx, canvas) {
    const flashPhase = Math.floor(performance.now() / 110) % 2 === 0;

    for (const r of finalHeat.racers) {
      const pt = getTrackPoint(r.t, r.laneOffset, canvas);
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.heading);

      if (r.isPolice) {
        // Ally Police Cruiser (matches Heat 1-3 black-and-white interceptor + flashing sirens)
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(-12, -7.5, 24, 15, 3);
        ctx.fill();
        ctx.stroke();

        // White police doors & hood stripe
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(-4, -6.5, 9, 13);

        // Windshield
        ctx.fillStyle = '#0284c7';
        ctx.fillRect(3, -5, 4, 10);

        // Alternating red/blue flashing lightbar
        ctx.fillStyle = flashPhase ? '#ef4444' : '#3b82f6';
        ctx.fillRect(-2, -6, 3, 6);
        ctx.fillStyle = flashPhase ? '#3b82f6' : '#ef4444';
        ctx.fillRect(-2, 0, 3, 6);
      } else if (r.isPlayer) {
        // Player V8 Interceptor (matches Heat 1-3 V8 coupe with twin racing stripes & blower)
        ctx.fillStyle = '#0284c7';
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(-12, -7.5, 24, 15, 3.5);
        ctx.fill();
        ctx.stroke();

        // Twin white racing stripes
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(-10, -3.2, 20, 2);
        ctx.fillRect(-10, 1.2, 20, 2);

        // Windshield & rear window
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(3, -5, 4.5, 10);
        ctx.fillRect(-8.5, -4.5, 3, 9);

        // Supercharger intake on hood
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(7.5, -2.2, 3.5, 4.4);
      } else if (r.isVIP) {
        // Running VIP Gold Muscle Coupe
        ctx.fillStyle = '#eab308';
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(-12, -7.5, 24, 15, 3.5);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#1e293b';
        ctx.fillRect(3, -5, 4.5, 10);

        // Gold VIP roof crest
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.arc(-2, 0, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Rival Gangster Skull Cruisers (exact Heat 1-3 colors & skull emblem)
        ctx.fillStyle = r.bodyColor || r.color || '#27121c';
        ctx.strokeStyle = r.accentColor || '#ff0055';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(-11, -7, 22, 14, 3);
        ctx.fill();
        ctx.stroke();

        // Tinted windshield
        ctx.fillStyle = '#090d16';
        ctx.fillRect(3, -4.8, 3.8, 9.6);

        // Roof Skull Emblem
        ctx.fillStyle = r.skullColor || '#f8fafc';
        ctx.beginPath();
        ctx.arc(-2.5, 0, 2.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(-5.5, -1.3, 2, 2.6);
      }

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
      baseSpeed: 0.1030
    });

    roster.push({
      id: 'vip',
      name: 'RUNNING VIP',
      isPlayer: false,
      isVIP: true,
      isPolice: false,
      color: '#facc15',
      baseSpeed: 0.1080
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
        baseSpeed: 0.1035 + (idx % 3) * 0.0015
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
        baseSpeed: 0.1045 + idx * 0.001
      });
    });

    return roster;
  }


  function createBoosters() {
    return [
      { id: 'b1', t: 0.16, lane: -18, cooldown: 0 },
      { id: 'b2', t: 0.41, lane: 18, cooldown: 0 },
      { id: 'b3', t: 0.66, lane: -18, cooldown: 0 },
      { id: 'b4', t: 0.88, lane: 18, cooldown: 0 }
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
    initNascarAudio();
    finalHeat.phase = 'RACING';
    finalHeat.elapsed = 0;
    finalHeat.podium = [];
    finalHeat.celebrationPlayed = false;
    finalHeat.statusMessage = 'SEMI-AUTOPILOT ACTIVE • HIT PIT LANE BEFORE FINAL FLAG';
    finalHeat.boosters = createBoosters();

    finalHeat.racers = roster.map((entry, i) => ({
      ...entry,
      t: (1 - i * 0.035 + 1) % 1,
      lap: i === 0 ? 1 : 0,
      laneOffset: (i % 3 - 1) * 18,
      targetLaneOffset: (i % 3 - 1) * 18,
      speed: entry.baseSpeed,
      fuel: 100,
      hasPitted: false,
      inPit: false,
      pitTimer: 0,
      boostTimer: 0,
      finished: false,
      finishTime: null,
      progressScore: -i * 0.035
    }));
  }

  function cleanup() {
    if (nascarAudio.ready && nascarAudio.ctx && nascarAudio.masterGain) {
      nascarAudio.masterGain.gain.setTargetAtTime(0.0001, nascarAudio.ctx.currentTime, 0.05);
    }
    finalHeat.active = false;
    finalHeat.phase = 'RACING';
    finalHeat.racers = [];
    finalHeat.podium = [];
    finalHeat.celebrationPlayed = false;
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

    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.0001;
    masterGain.connect(ctx.destination);

    // Dual V8 cylinder banks + background pack drone
    const v8Osc1 = ctx.createOscillator();
    const v8Osc2 = ctx.createOscillator();
    const packOsc = ctx.createOscillator();
    v8Osc1.type = 'sawtooth';
    v8Osc2.type = 'triangle';
    packOsc.type = 'sawtooth';

    v8Osc1.frequency.value = 78;
    v8Osc2.frequency.value = 117;
    packOsc.frequency.value = 92;

    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 340;
    engineFilter.Q.value = 2.4;

    const engineGain = ctx.createGain();
    engineGain.gain.value = 0.16;

    v8Osc1.connect(engineFilter);
    v8Osc2.connect(engineFilter);
    packOsc.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(masterGain);

    v8Osc1.start();
    v8Osc2.start();
    packOsc.start();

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
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 620;
    windFilter.Q.value = 1.2;

    const windGain = ctx.createGain();
    windGain.gain.value = 0.06;

    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(masterGain);
    windSrc.start();

    nascarAudio.masterGain = masterGain;
    nascarAudio.v8Osc1 = v8Osc1;
    nascarAudio.v8Osc2 = v8Osc2;
    nascarAudio.packOsc = packOsc;
    nascarAudio.engineFilter = engineFilter;
    nascarAudio.engineGain = engineGain;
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

    osc.type = 'sawtooth';
    const startFreq = 260 + Math.min(90, relSpeed * 60);
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(startFreq * 0.46, now + 0.48);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(950, now);
    filter.frequency.exponentialRampToValueAtTime(320, now + 0.48);
    filter.Q.value = 2.0;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.52);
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
    if (!nascarAudio.ready || !nascarAudio.ctx) return;
    const ctx = nascarAudio.ctx;
    const now = ctx.currentTime;
    const muted = typeof isMuted !== 'undefined' && isMuted;

    if (!finalHeat.active || muted) {
      nascarAudio.masterGain.gain.setTargetAtTime(0.0001, now, 0.15);
      return;
    }

    const player = finalHeat.racers.find((r) => r.isPlayer);
    if (!player) return;

    const isRacing = finalHeat.phase === 'RACING';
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
    // Continuous ambient pack drone in background (keeps rolling during podium cooldown too)
    const packBaseHz = (isRacing ? 76 + packRatio * 34 : 64) + Math.sin(finalHeat.elapsed * 2.4) * 3.5;
    const bgMasterVol = isRacing ? 0.42 + packProximity * 0.16 : 0.22;

    nascarAudio.masterGain.gain.setTargetAtTime(bgMasterVol, now, 0.12);
    nascarAudio.v8Osc1.frequency.setTargetAtTime(packBaseHz, now, 0.08);
    nascarAudio.v8Osc2.frequency.setTargetAtTime(packBaseHz * 1.498, now, 0.08);
    nascarAudio.packOsc.frequency.setTargetAtTime(
      packBaseHz * 1.18 + Math.cos(finalHeat.elapsed * 3.7) * 5.5,
      now,
      0.1
    );

    const cutoff = 260 + packRatio * 180 + packProximity * 160;
    nascarAudio.engineFilter.frequency.setTargetAtTime(cutoff, now, 0.08);

    const windFreq = 480 + speedRatio * 380 + packProximity * 240;
    const windVol = (isRacing ? 0.035 : 0.015) + speedRatio * 0.035 + packProximity * 0.04;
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
      window.__steerLeft ||
      steerVal < -0.15
    );

    const right = !!(
      keys['ArrowRight'] ||
      keys['KeyD'] ||
      mob.right ||
      window.__steerRight ||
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

    return { left, right, throttle, brake, pitRequest };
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

  function updateRacer(r, dt) {
    if (r.finished) return;

    const inPitZone = r.t >= 0.72 && r.t <= 0.86;
    const wantsPit =
      !r.hasPitted &&
      inPitZone &&
      (r.fuel < 45 || (r.isPlayer && readPlayerControls().pitRequest));

    if (wantsPit || r.inPit) {
      r.inPit = true;
      r.targetLaneOffset = -34; // inner pit lane
      r.laneOffset += (r.targetLaneOffset - r.laneOffset) * Math.min(1, dt * 8);
      r.speed = Math.max(0.04, r.speed - dt * 0.35);

      if (Math.abs(r.laneOffset - (-34)) < 6) {
        r.speed = 0.03;
        r.pitTimer += dt;
        r.fuel = Math.min(100, r.fuel + (100 / PIT_DURATION) * dt);
        if (r.pitTimer >= PIT_DURATION) {
          r.hasPitted = true;
          r.inPit = false;
          r.pitTimer = 0;
          r.fuel = 100;
          r.targetLaneOffset = 0;
          if (r.isPlayer) {
            playCue(587.33, 0.14, 'sine', 880, 0.13);
            finalHeat.statusMessage = 'REFUELED • PUSH FOR THE CHECKERED FLAG!';
          }
        }
      }
    } else if (r.isPlayer) {
      // Crisp final-lap handling: hold your chosen line, match late-lap pace, and accelerate snappily
      const { left, right, throttle, brake } = readPlayerControls();
      if (left) r.targetLaneOffset = Math.max(-23, r.targetLaneOffset - 64 * dt);
      if (right) r.targetLaneOffset = Math.min(23, r.targetLaneOffset + 64 * dt);
      if (!left && !right) {
        // Gentle settle only when very close to the center groove so lines stay planted
        if (Math.abs(r.targetLaneOffset) < 6) {
          r.targetLaneOffset += (0 - r.targetLaneOffset) * Math.min(1, dt * 1.0);
        }
      }

      r.laneOffset += (r.targetLaneOffset - r.laneOffset) * Math.min(1, dt * 10.5);

      let speedMult = 1.0;
      if (throttle) speedMult += 0.16;
      if (brake) speedMult -= 0.18;
      if (r.lap === LAPS_TOTAL) speedMult += 0.06;
      if (r.boostTimer > 0) speedMult += 0.38;
      if (r.fuel <= 0) speedMult *= 0.65;

      const desiredSpeed = r.baseSpeed * speedMult;
      r.speed += (desiredSpeed - r.speed) * Math.min(1, dt * 7.5);
    } else {

      // Aggressive AI: hunt boost pads, pass blocked lanes, draft, and push late
      let desiredLane = Math.sin(finalHeat.elapsed * 1.9 + r.name.length) * 16;
      let bestPadDist = 0.22;

      for (const b of finalHeat.boosters) {
        if (b.cooldown > 0) continue;
        let ahead = b.t - r.t;
        if (ahead < 0) ahead += 1;
        if (ahead > 0.004 && ahead < bestPadDist) {
          bestPadDist = ahead;
          desiredLane = b.lane;
        }
      }

      // Check for traffic ahead: draft at medium range, dart around to pass up close
      let drafting = false;
      for (const other of finalHeat.racers) {
        if (other === r || other.finished || other.inPit) continue;
        let ahead = other.t - r.t;
        if (ahead < 0) ahead += 1;
        const laneGap = Math.abs(other.laneOffset - r.laneOffset);

        if (ahead > 0.005 && ahead < 0.045 && laneGap < 15) {
          drafting = true;
          if (ahead < 0.026 && other.speed <= r.speed * 1.02) {
            // Pick open inside or outside passing lane
            desiredLane = r.laneOffset >= 0 ? -20 : 20;
          }
        }
      }

      r.targetLaneOffset = Math.max(-23, Math.min(23, desiredLane));
      r.laneOffset += (r.targetLaneOffset - r.laneOffset) * Math.min(1, dt * 10.0);

      // Competitive pace: push-to-pass surges + slipstream + final-lap charge
      const leader = finalHeat.racers.reduce(
        (best, cur) => (cur.progressScore > best.progressScore ? cur : best),
        r
      );
      const behindLeader = Math.max(0, leader.progressScore - r.progressScore);
      const pushSurge = Math.sin(finalHeat.elapsed * 2.4 + r.name.length * 1.7) > 0.15 ? 0.08 : 0;

      let aiMult = 1.0 + pushSurge + Math.min(0.10, behindLeader * 0.25);
      if (drafting) aiMult += 0.06;
      if (r.lap === LAPS_TOTAL) aiMult += 0.06;
      if (r.boostTimer > 0) aiMult += 0.38;
      if (r.fuel <= 0) aiMult *= 0.48;
      if (r.lap === LAPS_TOTAL && !r.hasPitted && r.t > 0.88) {
        aiMult *= 0.65;
      }

      const desiredSpeed = r.baseSpeed * aiMult;
      r.speed += (desiredSpeed - r.speed) * Math.min(1, dt * 6.5);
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
    const MIN_DT = 0.017;   // longitudinal car length in track progress (t)
    const MIN_LANE = 15;    // lateral car width in laneOffset pixels

    for (let i = 0; i < racers.length; i++) {
      const a = racers[i];
      if (a.finished || a.inPit) continue;

      for (let j = i + 1; j < racers.length; j++) {
        const b = racers[j];
        if (b.finished || b.inPit) continue;

        // Shortest signed distance from a to b around the oval (-0.5 to +0.5)
        let diffT = b.t - a.t;
        if (diffT > 0.5) diffT -= 1;
        if (diffT < -0.5) diffT += 1;

        const absT = Math.abs(diffT);
        const diffLane = b.laneOffset - a.laneOffset;
        const absLane = Math.abs(diffLane);

        if (absT < MIN_DT && absLane < MIN_LANE) {
          const overlapT = MIN_DT - absT;
          const overlapLane = MIN_LANE - absLane;

          // Determine whether contact is mostly side-to-side or nose-to-tail
          if (overlapLane / MIN_LANE < overlapT / MIN_DT) {
            // Side-by-side rub: push cars apart laterally
            const pushDir = diffLane >= 0 ? 1 : -1;
            const push = overlapLane * 0.55;
            a.laneOffset = Math.max(-24, Math.min(24, a.laneOffset - pushDir * push));
            b.laneOffset = Math.max(-24, Math.min(24, b.laneOffset + pushDir * push));
            a.targetLaneOffset = a.laneOffset;
            b.targetLaneOffset = b.laneOffset;
          } else {
            // Nose-to-tail bump: separate along track & transfer momentum
            const lead = diffT >= 0 ? b : a;
            const trail = diffT >= 0 ? a : b;
            const sep = overlapT * 0.55;

            lead.t = (lead.t + sep) % 1;
            trail.t = (trail.t - sep + 1) % 1;

            if (trail.speed > lead.speed) {
              const avg = (lead.speed + trail.speed) * 0.5;
              lead.speed = Math.max(lead.speed, avg * 1.03); // bump-draft push
              trail.speed = Math.min(trail.speed, avg * 0.96);
            }
          }

          if (a.isPlayer || b.isPlayer) {
            playCue(150, 0.06, 'sawtooth', 90, 0.08);
          }
        }
      }
    }
  }
  function resolveCarCollisions(dt) {
    const racers = finalHeat.racers;
    const MIN_DT = 0.017;   // longitudinal car length in track progress (t)
    const MIN_LANE = 15;    // lateral car width in laneOffset pixels

    for (let i = 0; i < racers.length; i++) {
      const a = racers[i];
      if (a.finished || a.inPit) continue;

      for (let j = i + 1; j < racers.length; j++) {
        const b = racers[j];
        if (b.finished || b.inPit) continue;

        // Shortest signed distance from a to b around the oval (-0.5 to +0.5)
        let diffT = b.t - a.t;
        if (diffT > 0.5) diffT -= 1;
        if (diffT < -0.5) diffT += 1;

        const absT = Math.abs(diffT);
        const diffLane = b.laneOffset - a.laneOffset;
        const absLane = Math.abs(diffLane);

        if (absT < MIN_DT && absLane < MIN_LANE) {
          const overlapT = MIN_DT - absT;
          const overlapLane = MIN_LANE - absLane;

          // Determine whether contact is mostly side-to-side or nose-to-tail
          if (overlapLane / MIN_LANE < overlapT / MIN_DT) {
            // Side-by-side rub: push cars apart laterally
            const pushDir = diffLane >= 0 ? 1 : -1;
            const push = overlapLane * 0.55;
            a.laneOffset = Math.max(-24, Math.min(24, a.laneOffset - pushDir * push));
            b.laneOffset = Math.max(-24, Math.min(24, b.laneOffset + pushDir * push));
            a.targetLaneOffset = a.laneOffset;
            b.targetLaneOffset = b.laneOffset;
          } else {
            // Nose-to-tail bump: separate along track & transfer momentum
            const lead = diffT >= 0 ? b : a;
            const trail = diffT >= 0 ? a : b;
            const sep = overlapT * 0.55;

            lead.t = (lead.t + sep) % 1;
            trail.t = (trail.t - sep + 1) % 1;

            if (trail.speed > lead.speed) {
              const avg = (lead.speed + trail.speed) * 0.5;
              lead.speed = Math.max(lead.speed, avg * 1.03); // bump-draft push
              trail.speed = Math.min(trail.speed, avg * 0.96);
            }
          }

          if (a.isPlayer || b.isPlayer) {
            playCue(150, 0.06, 'sawtooth', 90, 0.08);
          }
        }
      }
    }
  }


  function update(dt = 1 / 60) {
    if (!finalHeat.active) return;

    const clampedDt = Math.min(dt, 0.05);
    finalHeat.elapsed += clampedDt;

    for (const b of finalHeat.boosters) {
      if (b.cooldown > 0) b.cooldown = Math.max(0, b.cooldown - clampedDt);
    }

    if (finalHeat.phase === 'RACING') {
      for (const r of finalHeat.racers) {
        updateRacer(r, clampedDt);
      }

      resolveCarCollisions(clampedDt);
      const ranked = [...finalHeat.racers].sort((a, b) => b.progressScore - a.progressScore);
      const player = finalHeat.racers.find((r) => r.isPlayer);
      const allDone = finalHeat.racers.every((r) => r.finished);

      if ((player && player.finished) || allDone) {
        finalHeat.podium = ranked.slice(0, 3);
        finalHeat.phase = 'PODIUM';
        finalHeat.podiumTimer = 6.0;
        playVictoryFanfare();
      }
    } else if (finalHeat.phase === 'PODIUM') {
      finalHeat.podiumTimer = Math.max(0, (finalHeat.podiumTimer || 0) - clampedDt);
      if (finalHeat.podiumTimer <= 0) {
        cleanup();
        finalHeat.phase = 'IDLE';
        if (typeof window.finishFinalHeatToDemo === 'function') {
          window.finishFinalHeatToDemo();
        }
        return;
      }
    }


    if (finalHeat.active) {
      updateNascarAudio();
    }
  }

  function drawTrack(ctx, canvas) {
    ctx.save();

    // Outer apron & asphalt oval
    ctx.beginPath();
    const steps = 120;
    for (let i = 0; i <= steps; i++) {
      const pt = getTrackPoint(i / steps, 0, canvas);
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.closePath();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 74;
    ctx.stroke();

    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 64;
    ctx.stroke();

    // Inner pit lane highlight
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      if (t < 0.7 || t > 0.88) continue;
      const pt = getTrackPoint(t, -34, canvas);
      if (i === 0 || t === 0.7) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 6;
    ctx.stroke();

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

  function drawCars(ctx, canvas) {
    for (const r of finalHeat.racers) {
      const pt = getTrackPoint(r.t, r.laneOffset, canvas);
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.heading);

      // Car body
      ctx.fillStyle = r.color;
      ctx.strokeStyle = r.isPlayer ? '#ffffff' : '#0f172a';
      ctx.lineWidth = r.isPlayer ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.roundRect(-14, -8, 28, 16, 4);
      ctx.fill();
      ctx.stroke();

      // VIP crown/badge indicator
      if (r.isVIP) {
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(0, 0, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();

      // Name tag above car
      ctx.save();
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = r.isPlayer ? '#38bdf8' : r.isVIP ? '#facc15' : '#e2e8f0';
      ctx.fillText(
        `${r.name}${r.hasPitted ? ' [PIT✓]' : ''}`,
        pt.x,
        pt.y - 14
      );
      ctx.restore();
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
    ctx.fillText(
      `${finalHeat.statusMessage}  |  A/D or ←/→: Lane • W/S or ↑/↓: Pace • P/Shift: Pit`,
      30,
      58
    );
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

  function draw(ctx, canvas) {
    if (!finalHeat.active) return;

    ctx.save();
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    drawTrack(ctx, canvas);
    drawCars(ctx, canvas);
    drawHud(ctx, canvas);

    if (finalHeat.phase === 'PODIUM') {
      drawPodium(ctx, canvas);
    }

    ctx.restore();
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
})();
