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
    if (typeof ROWS === 'undefined' || typeof COLS === 'undefined') return false;

    const nr = row + dir.y;
    if (nr < 0 || nr >= ROWS) return false;

    let nc = col + dir.x;
    if (nc < 0) nc = COLS - 1;
    else if (nc >= COLS) nc = 0;

    return isWalkable(nc, nr, false, false) === true;
  },

  pickSafeDirection(col, row, currentDir, forceAny = false) {
    const allDirs = [DIRS.UP, DIRS.DOWN, DIRS.LEFT, DIRS.RIGHT].filter(Boolean);
    const walkableDirs = allDirs.filter((dir) => this.canGo(col, row, dir));
    if (walkableDirs.length === 0) return currentDir;

    if (forceAny) {
      const nonCurrent = walkableDirs.filter(
        (d) => !currentDir || d.x !== currentDir.x || d.y !== currentDir.y
      );
      const pool = nonCurrent.length > 0 ? nonCurrent : walkableDirs;
      return pool[Math.floor(Math.random() * pool.length)];
    }

    const nonReverse = walkableDirs.filter(
      (dir) => !currentDir || !isOpposite(currentDir, dir)
    );

    if (nonReverse.length > 0) {
      const straight = nonReverse.find(
        (d) => currentDir && d.x === currentDir.x && d.y === currentDir.y
      );
      if (straight && this.steerTimer > 0) {
        return straight;
      }
      const turns = nonReverse.filter((d) => d !== straight);
      if (turns.length > 0 && (!straight || Math.random() < 0.65)) {
        return turns[Math.floor(Math.random() * turns.length)];
      }
      return straight || nonReverse[0];
    }

    return walkableDirs[0];
  },

  update() {
    if (!this.active || typeof player === 'undefined') return;

    const col = Math.floor(player.x / TILE);
    const row = Math.floor(player.y / TILE);
    const cx = tileCenterX(col);
    const cy = tileCenterY(row);
    const nearCenter = Math.hypot(player.x - cx, player.y - cy) <= 10.5;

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

    if (player.nextDir && !this.canGo(col, row, player.nextDir) && !isOpposite(player.dir, player.nextDir)) {
      player.nextDir = player.dir;
    }

    if (this.stuckFrames > 20) {
      const escaped = this.pickSafeDirection(col, row, player.dir, true);
      if (escaped && this.canGo(col, row, escaped)) {
        player.nextDir = escaped;
        if (isOpposite(player.dir, escaped)) {
          player.dir = escaped;
        }
        this.steerTimer = 14;
        this.stuckFrames = 0;
      }
      return;
    }

    if (nearCenter && (blockedAhead || this.steerTimer === 0)) {
      const chosen = this.pickSafeDirection(col, row, player.dir, false);
      if (chosen && this.canGo(col, row, chosen)) {
        player.nextDir = chosen;
        this.steerTimer = 12;
      }
    }
  }
};
