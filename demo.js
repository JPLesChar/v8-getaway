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
    return Boolean(isWalkable(col + dir.x, row + dir.y, false, false));
  },

  pickSafeDirection(col, row, currentDir) {
    const allDirs = [DIRS.UP, DIRS.DOWN, DIRS.LEFT, DIRS.RIGHT].filter(Boolean);

    // 1. Prefer walkable directions that are not reversing currentDir
    const forwardOrSide = allDirs.filter((dir) => {
      if (currentDir && isOpposite(currentDir, dir)) return false;
      return this.canGo(col, row, dir);
    });

    if (forwardOrSide.length > 0) {
      // Slightly favor continuing straight when unobstructed so it drives smoothly
      const straight = forwardOrSide.find(
        (d) => currentDir && d.x === currentDir.x && d.y === currentDir.y
      );
      if (straight && Math.random() < 0.55) {
        return straight;
      }
      return forwardOrSide[Math.floor(Math.random() * forwardOrSide.length)];
    }

    // 2. Dead end: allow reversing if that tile is walkable
    const reverseOnly = allDirs.filter((dir) => this.canGo(col, row, dir));
    if (reverseOnly.length > 0) {
      return reverseOnly[0];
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
    const nearCenter = distToCenter <= 9.0;

    const moved = Math.hypot(player.x - this.lastX, player.y - this.lastY);
    if (moved < 0.2) {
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

    // Only pick a new direction when near a tile center (or stuck for > 25 frames)
    if ((nearCenter && (blockedAhead || this.steerTimer === 0)) || this.stuckFrames > 25) {
      const chosen = this.pickSafeDirection(col, row, player.dir);
      if (chosen && this.canGo(col, row, chosen)) {
        player.nextDir = chosen;
        this.steerTimer = 14;
        this.stuckFrames = 0;
      }
    }
  }
};
