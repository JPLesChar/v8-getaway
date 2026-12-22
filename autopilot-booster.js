(() => {
  const MAX_BOOSTERS = 2;
  const AUTOPILOT_DURATION = 3.5;
  const SPAWN_INTERVAL_MIN = 8;
  const SPAWN_INTERVAL_MAX = 15;

  const state = {
    boosters: [],
    spawnTimer: 6,
    autopilotTimer: 0,
    lastFrameMs: null
  };

  function randBetween(min, max) {
    return min + Math.random() * (max - min);
  }

  function isMazeHeatActive() {
    if (typeof gameState !== 'undefined' && gameState !== 'PLAYING') return false;
    if (typeof heat !== 'undefined' && heat >= 4) return false;
    if (typeof finalHeat !== 'undefined' && finalHeat && finalHeat.active) return false;
    return true;
  }

  function getGrid() {
    if (typeof grid !== 'undefined' && Array.isArray(grid)) return grid;
    if (typeof map !== 'undefined' && Array.isArray(map)) return map;
    if (typeof maze !== 'undefined' && Array.isArray(maze)) return maze;
    return null;
  }

  function getTileSize() {
    return typeof TILE === 'number' && TILE > 0 ? TILE : 24;
  }

  function isWall(cell) {
    return cell === 1 || cell === '#' || cell === 'W';
  }

  function isSmallDot(cell) {
    // Only small dots; explicitly exclude power pellets (e.g., 3, 'o', 'O', 'P')
    return cell === 2 || cell === '.';
  }

  function spawnBooster(g, pRow, pCol) {
    if (state.boosters.length >= MAX_BOOSTERS) return;
    const candidates = [];
    for (let r = 0; r < g.length; r++) {
      for (let c = 0; c < g[r].length; c++) {
        if (isWall(g[r][c])) continue;
        const occupied = state.boosters.some((b) => b.r === r && b.c === c);
        if (!occupied && Math.hypot(r - pRow, c - pCol) >= 4) {
          candidates.push({ r, c });
        }
      }
    }
    if (!candidates.length) return;
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    state.boosters.push({ r: pick.r, c: pick.c, ttl: 14, pulse: 0 });
  }

  function chooseDir(g, r, c) {
    if (typeof DIRS === 'undefined') return null;
    const options = [
      { dr: -1, dc: 0, dir: DIRS.UP },
      { dr: 1, dc: 0, dir: DIRS.DOWN },
      { dr: 0, dc: -1, dir: DIRS.LEFT },
      { dr: 0, dc: 1, dir: DIRS.RIGHT }
    ];

    const dots = [];
    for (let rr = 0; rr < g.length; rr++) {
      for (let cc = 0; cc < g[rr].length; cc++) {
        if (isSmallDot(g[rr][cc])) dots.push({ r: rr, c: cc });
      }
    }
    if (!dots.length) return null;

    const ghostTiles = (typeof ghosts !== 'undefined' && Array.isArray(ghosts) ? ghosts : [])
      .filter((gh) => !gh.inHideout && !gh.wrecked)
      .map((gh) => ({
        r: Math.floor((gh.y ?? 0) / getTileSize()),
        c: Math.floor((gh.x ?? 0) / getTileSize())
      }));

    let best = null;
    let bestScore = Infinity;

    for (const opt of options) {
      const nr = r + opt.dr;
      const nc = c + opt.dc;
      if (nr < 0 || nc < 0 || nr >= g.length || nc >= g[0].length) continue;
      if (isWall(g[nr][nc])) continue;

      let minGhost = Infinity;
      for (const gt of ghostTiles) {
        const d = Math.abs(gt.r - nr) + Math.abs(gt.c - nc);
        if (d < minGhost) minGhost = d;
      }

      let hazard = 0;
      if (minGhost <= 1) hazard = 500;
      else if (minGhost === 2) hazard = 60;

      let nearestDot = Infinity;
      for (const dtTile of dots) {
        const d = Math.abs(dtTile.r - nr) + Math.abs(dtTile.c - nc);
        if (d < nearestDot) nearestDot = d;
      }

      const score = nearestDot + hazard;
      if (score < bestScore) {
        bestScore = score;
        best = opt.dir;
      }
    }

    return best;
  }

  function update(dt) {
    if (!isMazeHeatActive()) {
      state.autopilotTimer = 0;
      return;
    }
    if (typeof player === 'undefined' || !player) return;

    const tile = getTileSize();
    const pRow = Math.floor(player.y / tile);
    const pCol = Math.floor(player.x / tile);
    const g = getGrid();

    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0 && g) {
      spawnBooster(g, pRow, pCol);
      state.spawnTimer = randBetween(SPAWN_INTERVAL_MIN, SPAWN_INTERVAL_MAX);
    }

    for (let i = state.boosters.length - 1; i >= 0; i--) {
      const b = state.boosters[i];
      b.ttl -= dt;
      b.pulse += dt * 6;
      if (b.ttl <= 0) {
        state.boosters.splice(i, 1);
        continue;
      }
      if (b.r === pRow && b.c === pCol) {
        state.boosters.splice(i, 1);
        state.autopilotTimer = AUTOPILOT_DURATION;
      }
    }

    if (state.autopilotTimer > 0) {
      state.autopilotTimer = Math.max(0, state.autopilotTimer - dt);
      if (g) {
        const chosen = chooseDir(g, pRow, pCol);
        if (chosen) {
          player.nextDir = chosen;
          if (!player.dir || (player.dir.x === 0 && player.dir.y === 0)) {
            player.dir = chosen;
          }
        }
      }
    }
  }

  function draw(c) {
    if (!c || !isMazeHeatActive()) return;
    const tile = getTileSize();

    for (const b of state.boosters) {
      const cx = (b.c + 0.5) * tile;
      const cy = (b.r + 0.5) * tile;
      const rad = tile * (0.34 + Math.sin(b.pulse) * 0.06);

      c.save();
      c.beginPath();
      c.arc(cx, cy, rad, 0, Math.PI * 2);
      c.fillStyle = '#38bdf8';
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = '#facc15';
      c.stroke();

      c.fillStyle = '#0f172a';
      c.font = `bold ${Math.max(9, Math.floor(tile * 0.42))}px monospace`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('A', cx, cy + 0.5);
      c.restore();
    }

    if (state.autopilotTimer > 0) {
      c.save();
      c.fillStyle = '#38bdf8';
      c.font = 'bold 14px monospace';
      c.fillText(`AUTOPILOT (DOTS ONLY): ${state.autopilotTimer.toFixed(1)}s`, 16, 26);
      c.restore();
    }
  }

  // Self-ticking fallback if script.js does not manually invoke hooks yet
  function tick(nowMs) {
    if (state.lastFrameMs !== null) {
      const dt = Math.min(0.05, Math.max(0, (nowMs - state.lastFrameMs) / 1000));
      update(dt);
    }
    state.lastFrameMs = nowMs;
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  window.V8AutopilotBooster = {
    update,
    draw,
    isActive: () => state.autopilotTimer > 0,
    getState: () => state
  };
})();