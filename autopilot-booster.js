(() => {
  const MAX_BOOSTERS = 2;
  const AUTOPILOT_DURATION = 3.5;
  const SPAWN_INTERVAL_MIN = 8;
  const SPAWN_INTERVAL_MAX = 15;

  const state = {
    boosters: [],
    spawnTimer: 2,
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

  function getMapGrid() {
    if (typeof map !== 'undefined' && Array.isArray(map)) return map;
    if (typeof grid !== 'undefined' && Array.isArray(grid)) return grid;
    if (typeof maze !== 'undefined' && Array.isArray(maze)) return maze;
    return null;
  }

  function getTileSize() {
    return (typeof TILE === 'number' && TILE > 0) ? TILE : 34;
  }

  function isWall(cell) {
    return cell === 1 || cell === '#' || cell === 'W';
  }

  function isSmallDot(cell) {
    return cell === 2 || cell === '.';
  }

  function spawnBooster(g, pRow, pCol) {
    if (state.boosters.length >= MAX_BOOSTERS) return;
    const candidates = [];
    for (let r = 0; r < g.length; r++) {
      const row = g[r];
      if (!Array.isArray(row) && typeof row !== 'string') continue;
      for (let c = 0; c < row.length; c++) {
        const cell = row[c];
        if (isWall(cell)) continue;
        const occupied = state.boosters.some((b) => b.r === r && b.c === c);
        if (!occupied && Math.hypot(r - pRow, c - pCol) >= 3) {
          candidates.push({ r, c });
        }
      }
    }
    if (!candidates.length) return;
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    state.boosters.push({ r: pick.r, c: pick.c, ttl: 20, pulse: 0 });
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
      const row = g[rr];
      if (!row) continue;
      for (let cc = 0; cc < row.length; cc++) {
        if (isSmallDot(row[cc])) dots.push({ r: rr, c: cc });
      }
    }
    if (!dots.length) return null;

    const ghostTiles = (typeof ghosts !== 'undefined' && Array.isArray(ghosts) ? ghosts : [])
      .filter((gh) => gh && !gh.inHideout && !gh.wrecked)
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

      const hazard = minGhost <= 1 ? 500 : (minGhost === 2 ? 60 : 0);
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
    const g = getMapGrid();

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

  function tick(nowMs) {
    if (state.lastFrameMs !== null) {
      const dt = Math.min(0.05, Math.max(0, (nowMs - state.lastFrameMs) / 1000));
      const step = (window.V8AutopilotBooster && typeof window.V8AutopilotBooster.update === 'function')
        ? window.V8AutopilotBooster.update
        : update;
      step(dt);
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
// V8_AUTOPILOT_LOCK_PATCH: stabilize per-tile steering, pickup radius, gangster avoidance & unstuck recovery
(() => {
  const api = window.V8AutopilotBooster;
  if (!api || typeof api.update !== "function") return;

  const origUpdate = api.update.bind(api);
  let lastTileKey = "";
  let lockedDir = null;
  let lastX = null;
  let lastY = null;
  let stuckFrames = 0;
  let unstuckCooldown = 0;

  function isWalkableTile(r, c) {
    if (typeof map === "undefined" || !Array.isArray(map)) return true;
    if (r < 0 || c < 0 || r >= map.length || !Array.isArray(map[r]) || c >= map[r].length) {
      return false;
    }
    const cell = map[r][c];
    return cell !== 1 && cell !== "#" && cell !== "W";
  }

  function getActiveGangsters() {
    if (typeof gangsters === "undefined" || !Array.isArray(gangsters)) return [];
    return gangsters.filter(g => g && !g.inHideout && !g.wrecked);
  }

  function scoreDirection(dir, r, c, tile, cur, threats, preferredDir) {
    const nr = r + (dir.y || 0);
    const nc = c + (dir.x || 0);
    if (!isWalkableTile(nr, nc)) return -Infinity;

    const pts = [
      { x: (nc + 0.5) * tile, y: (nr + 0.5) * tile, weight: 1.0 },
      { x: (nc + (dir.x || 0) + 0.5) * tile, y: (nr + (dir.y || 0) + 0.5) * tile, weight: 0.65 }
    ];

    let minDanger = Infinity;
    let sumDanger = 0;

    for (const g of threats) {
      for (const p of pts) {
        const dTiles = Math.hypot(p.x - g.x, p.y - g.y) / tile;
        const weighted = dTiles / p.weight;
        if (weighted < minDanger) minDanger = weighted;
        if (dTiles < 5.0) {
          sumDanger += (5.0 - dTiles) * p.weight;
        }
      }
    }

    let score = (Number.isFinite(minDanger) ? minDanger * 10 : 100) - sumDanger * 4;
    if (preferredDir && dir.x === preferredDir.x && dir.y === preferredDir.y) {
      score += 1.25;
    } else if (cur && dir.x === cur.x && dir.y === cur.y) {
      score += 0.5;
    }
    return score;
  }

  function pickEscapeDir(r, c, tile, cur, threats, allowReverse) {
    if (typeof DIRS === "undefined") return null;
    const revX = -(cur.x || 0);
    const revY = -(cur.y || 0);
    const allDirs = [DIRS.UP, DIRS.DOWN, DIRS.LEFT, DIRS.RIGHT].filter(Boolean);
    const walkable = allDirs.filter(d => isWalkableTile(r + (d.y || 0), c + (d.x || 0)));
    if (!walkable.length) return null;

    const filtered = allowReverse
      ? walkable
      : walkable.filter(d => !((cur.x || cur.y) && d.x === revX && d.y === revY));
    const pool = filtered.length ? filtered : walkable;

    let bestDir = pool[0];
    let bestScore = -Infinity;
    for (const d of pool) {
      const s = scoreDirection(d, r, c, tile, cur, threats, null);
      if (s > bestScore) {
        bestScore = s;
        bestDir = d;
      }
    }
    return bestDir;
  }

  function pickAvoidanceDir(r, c, tile, cur, cand) {
    if (typeof DIRS === "undefined") return cand;
    if (typeof nosTimer === "number" && nosTimer > 0) return cand;

    const threats = getActiveGangsters();
    if (!threats.length) return cand;

    const px = (c + 0.5) * tile;
    const py = (r + 0.5) * tile;
    let nearestTiles = Infinity;
    for (const g of threats) {
      const d = Math.hypot(px - g.x, py - g.y) / tile;
      if (d < nearestTiles) nearestTiles = d;
    }

    const hazardRadiusTiles = 4.25;
    if (nearestTiles > hazardRadiusTiles) return cand;

    const escaped = pickEscapeDir(r, c, tile, cur, threats, false);
    return escaped || cand;
  }

  api.update = function patchedUpdate(dt, ...rest) {
    const st = api.getState?.();
    const tile = typeof TILE === "number" ? TILE : 34;

    if (st && Array.isArray(st.boosters) && typeof player !== "undefined") {
      const px = player.x / tile;
      const py = player.y / tile;
      const kept = [];
      let picked = 0;
      for (const b of st.boosters) {
        const dist = Math.hypot(px - (b.c + 0.5), py - (b.r + 0.5));
        if (dist <= 0.72) {
          picked++;
        } else {
          kept.push(b);
        }
      }
      if (picked > 0) {
        st.boosters = kept;
        st.autopilotTimer = Math.max(st.autopilotTimer || 0, 3.5);
      }
    }

    const res = origUpdate(dt, ...rest);

    if (st && st.autopilotTimer > 0 && typeof player !== "undefined" && typeof DIRS !== "undefined") {
      if (unstuckCooldown > 0) unstuckCooldown--;

      if (lastX !== null && lastY !== null) {
        const moved = Math.hypot(player.x - lastX, player.y - lastY);
        stuckFrames = moved < 0.6 ? stuckFrames + 1 : 0;
      }
      lastX = player.x;
      lastY = player.y;

      const r = Math.floor(player.y / tile);
      const c = Math.floor(player.x / tile);
      const key = `${r},${c}`;
      const cur = player.dir || DIRS.NONE;
      const revX = -(cur.x || 0);
      const revY = -(cur.y || 0);

      if (stuckFrames >= 8 && unstuckCooldown === 0) {
        const threats = getActiveGangsters();
        const escapeDir = pickEscapeDir(r, c, tile, cur, threats, true);
        if (escapeDir) {
          lockedDir = escapeDir;
          player.nextDir = escapeDir;
          if (cur.x === 0 && cur.y === 0) {
            player.dir = escapeDir;
          }
          lastTileKey = key;
          stuckFrames = 0;
          unstuckCooldown = 12;
        }
      } else if (key !== lastTileKey || !lockedDir) {
        lastTileKey = key;
        let cand = player.nextDir && (player.nextDir.x || player.nextDir.y) ? player.nextDir : cur;
        if (cand.x === revX && cand.y === revY && (cur.x || cur.y)) {
          const perp = [DIRS.UP, DIRS.DOWN, DIRS.LEFT, DIRS.RIGHT].find(
            d => d && !(d.x === revX && d.y === revY) && !(d.x === cur.x && d.y === cur.y)
          );
          cand = perp || cur;
        }
        lockedDir = pickAvoidanceDir(r, c, tile, cur, cand);
      }

      if (lockedDir) {
        player.nextDir = lockedDir;
      }
    } else {
      lastTileKey = "";
      lockedDir = null;
      lastX = null;
      lastY = null;
      stuckFrames = 0;
      unstuckCooldown = 0;
    }

    return res;
  };
})();
