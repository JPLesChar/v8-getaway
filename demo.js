const demoAI = {
  active: false,
  chosenDir: null,
  steerTimer: 0,
  stuckFrames: 0,
  nosCooldown: 0,
  lastX: null,
  lastY: null,

  reset() {
    this.chosenDir = null;
    this.steerTimer = 0;
    this.stuckFrames = 0;
    this.nosCooldown = 0;
    this.lastX = typeof player !== 'undefined' && player ? player.x : null;
    this.lastY = typeof player !== 'undefined' && player ? player.y : null;
  },

  enable() {
    this.active = true;
    this.reset();
  },

  disable() {
    this.active = false;
    this.reset();
  },

  getCardinalDirs() {
    const dirs = [];
    if (typeof DIRS !== 'undefined') {
      if (DIRS.UP) dirs.push(DIRS.UP);
      if (DIRS.DOWN) dirs.push(DIRS.DOWN);
      if (DIRS.LEFT) dirs.push(DIRS.LEFT);
      if (DIRS.RIGHT) dirs.push(DIRS.RIGHT);
    }
    return dirs;
  },

  isBlockedAhead(dir) {
    if (!dir || (dir.x === 0 && dir.y === 0)) return true;
    if (typeof player === 'undefined' || !player || typeof TILE === 'undefined' || typeof isWalkable !== 'function') {
      return false;
    }
    const col = Math.floor(player.x / TILE);
    const row = Math.floor(player.y / TILE);
    return !isWalkable(col + dir.x, row + dir.y, false, false);
  },

  pickSafeDirection() {
    const cardinalDirs = this.getCardinalDirs();
    if (cardinalDirs.length === 0) return { x: 0, y: 0 };

    let candidates = cardinalDirs.filter((d) => !this.isBlockedAhead(d));
    if (candidates.length === 0) {
      return DIRS && DIRS.NONE ? DIRS.NONE : { x: 0, y: 0 };
    }

    // Avoid immediate 180-degree reversals when other open paths exist
    if (player.dir && typeof isOpposite === 'function') {
      const nonReverse = candidates.filter((d) => !isOpposite(d, player.dir));
      if (nonReverse.length > 0) {
        candidates = nonReverse;
      }
    }

    // Optional threat evasion if gangsters exist
    if (typeof gangsters !== 'undefined' && typeof TILE !== 'undefined') {
      let threat = null;
      let bestDist = Infinity;

      for (const g of gangsters) {
        if (!g || g.inHideout || g.wrecked) continue;
        const d = Math.hypot(g.x - player.x, g.y - player.y);
        if (d < bestDist) {
          bestDist = d;
          threat = g;
        }
      }

      if (threat && bestDist < TILE * 5) {
        let bestChoice = candidates[0];
        let furthestAfterMove = -Infinity;
        const col = Math.floor(player.x / TILE);
        const row = Math.floor(player.y / TILE);

        for (const d of candidates) {
          const nextX = typeof tileCenterX === 'function' ? tileCenterX(col + d.x) : (col + d.x + 0.5) * TILE;
          const nextY = typeof tileCenterY === 'function' ? tileCenterY(row + d.y) : (row + d.y + 0.5) * TILE;
          const distAfter = Math.hypot(threat.x - nextX, threat.y - nextY);
          if (distAfter > furthestAfterMove) {
            furthestAfterMove = distAfter;
            bestChoice = d;
          }
        }
        return bestChoice;
      }
    }

    return candidates[Math.floor(Math.random() * candidates.length)];
  },

  update() {
    if (!this.active || typeof player === 'undefined' || !player) return;

    if (this.lastX !== null && this.lastY !== null) {
      const movedDist = Math.hypot(player.x - this.lastX, player.y - this.lastY);
      this.stuckFrames = movedDist < 0.25 ? this.stuckFrames + 1 : 0;
    }
    this.lastX = player.x;
    this.lastY = player.y;

    if (this.nosCooldown > 0) this.nosCooldown--;
    this.steerTimer--;

    const currentDirBlocked = this.isBlockedAhead(player.dir);

    if (!this.chosenDir || this.steerTimer <= 0 || currentDirBlocked || this.stuckFrames >= 8) {
      this.chosenDir = this.pickSafeDirection();
      this.steerTimer = 18 + Math.floor(Math.random() * 24);
      this.stuckFrames = 0;

      if (
        !currentDirBlocked &&
        this.nosCooldown === 0 &&
        typeof nosTimer !== 'undefined' &&
        nosTimer <= 0 &&
        Math.random() < 0.25
      ) {
        nosTimer = 45;
        this.nosCooldown = 180;
      }
    }

    if (this.chosenDir) {
      player.nextDir = this.chosenDir;
    }
  }
};
