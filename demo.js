const demoAI = {
  active: false,
  steerTimer: 0,
  stuckFrames: 0,
  lastX: 0,
  lastY: 0,

  reset() {
    this.steerTimer = 0;
    this.stuckFrames = 0;
    this.lastX = typeof player !== 'undefined' ? player.x : 0;
    this.lastY = typeof player !== 'undefined' ? player.y : 0;
  },

  enable() {
    this.active = true;
    this.reset();
  },

  disable() {
    this.active = false;
  },

  canGo(col, row, dir) {
    if (!dir || (dir.x === 0 && dir.y === 0)) return false;
    const nc = col + dir.x;
    const nr = row + dir.y;
    if (typeof ROWS !== 'undefined' && (nr < 0 || nr >= ROWS)) return false;
    if (typeof COLS !== 'undefined' && (nc < 0 || nc >= COLS)) return false;
    return isWalkable(nc, nr, false, false) === true;
  },

  pickSafeDirection(col, row, currentDir) {
    const allDirs = [DIRS.UP, DIRS.DOWN, DIRS.LEFT, DIRS.RIGHT].filter(Boolean);

    // 1. Walkable directions that do not immediately reverse currentDir
    const nonReverse = allDirs.filter((dir) => {
      if (currentDir && isOpposite(currentDir, dir)) return false;
      return this.canGo(col, row, dir);
    });

    if (nonReverse.length > 0) {
      const straight = nonReverse.find(
        (d) => currentDir && d.x === currentDir.x && d.y === currentDir.y
      );
      // Keep going straight if open and timer hasn't expired, otherwise pick a valid turn
      if (straight && this.steerTimer > 0) {
        return straight;
      }
      const turns = nonReverse.filter((d) => d !== straight);
      if (turns.length > 0 && (!straight || Math.random() < 0.65)) {
        return turns[Math.floor(Math.random() * turns.length)];
      }
      return straight || nonReverse[0];
    }

    // 2. Dead end: only reverse if the opposite tile is walkable
    const reverseDirs = allDirs.filter((dir) => this.canGo(col, row, dir));
    if (reverseDirs.length > 0) {
      return reverseDirs[0];
    }

    return currentDir;
  },

  update() {
    if (!this.active || typeof player === 'undefined') return;

    const col = Math.floor(player.x / TILE);
    const row = Math.floor(player.y / TILE);
    const cx = tileCenterX(col);
    const cy = tileCenterY(row);
    const distToCenter = Math.hypot(player.x - cx, player.y - cy);
    const nearCenter = distToCenter <= 10.5;

    const moved = Math.hypot(player.x - this.lastX, player.y - this.lastY);
    if (moved < 0.25) {
      this.stuckFrames++;
    } else {
      this.stuckFrames = 0;
    }
    this.lastX = player.x;
    this.lastY = player.y;

    if (this.steerTimer > 0) {
      this.steerTimer--;
    }

    const blockedAhead = !this.canGo(col, row, player.dir);

    // Keep nextDir valid: if nextDir is no longer walkable from current tile, clear/re-pick
    if (player.nextDir && !this.canGo(col, row, player.nextDir) && !isOpposite(player.dir, player.nextDir)) {
      player.nextDir = player.dir;
    }

    if ((nearCenter && (blockedAhead || this.steerTimer === 0)) || this.stuckFrames > 20) {
      const chosen = this.pickSafeDirection(col, row, player.dir);
      if (chosen && this.canGo(col, row, chosen)) {
        player.nextDir = chosen;
        this.steerTimer = 12;
        this.stuckFrames = 0;
      }
    }
  }
};
