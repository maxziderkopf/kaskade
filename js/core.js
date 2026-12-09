/* KASKADE – Spiellogik.
   Kein DOM, keine Zeitquelle: alles läuft über Methodenaufrufe und update(dt).
   Was passiert, steht danach in game.drain() als Ereignisliste (für Ton, Bild, Oberfläche). */
(function (root) {
  'use strict';
  const K = root.K;
  const { COLS, ROWS, HIDDEN } = K;

  const emptyRow = () => new Array(COLS).fill(0);
  const emptyBoard = () => Array.from({ length: ROWS }, emptyRow);
  const clone = (o) => JSON.parse(JSON.stringify(o));

  // Felder, die serialize() speichert (für Rückgängig und Wiederherstellen)
  const STATE_KEYS = ['mode', 'startLevel', 'lockDelay', 'gravityOverride', 'softInterval', 'rngState',
    'board', 'bag', 'queue', 'hold', 'holdUsed', 'piece', 'score', 'lines', 'level', 'pieces',
    'combo', 'b2b', 'maxCombo', 'maxB2b', 'tspins', 'quads', 'pcs', 'time', 'status',
    'lowestY', 'lockResets', 'lockTimer', 'lastRot', 'lastKick', 'gravAcc', 'softDrop'];

  class Game {
    constructor(opts = {}) {
      this.mode = opts.mode || 'classic';
      this.cfg = K.MODES[this.mode];
      this.startLevel = opts.startLevel || 1;
      this.lockDelay = opts.lockDelay ?? 500;
      this.maxResets = 15;
      this.gravityOverride = opts.gravity ?? null; // ms pro Reihe; null = nach Level
      this.softInterval = opts.softInterval ?? 40;  // ms pro Reihe beim schnellen Fallen
      this.rngState = (opts.seed ?? Math.floor(Math.random() * 4294967296)) >>> 0;

      this.board = emptyBoard();
      this.bag = [];
      this.queue = [];
      this.hold = null;
      this.holdUsed = false;
      this.piece = null;

      this.score = 0;
      this.lines = 0;
      this.level = this.startLevel;
      this.pieces = 0;
      this.combo = -1;
      this.b2b = -1;
      this.maxCombo = 0;
      this.maxB2b = 0;
      this.tspins = 0;
      this.quads = 0;
      this.pcs = 0;
      this.time = 0;
      this.status = 'playing'; // playing | over | won

      this.lowestY = 0;
      this.lockResets = 0;
      this.lockTimer = 0;
      this.lastRot = false;
      this.lastKick = 0;
      this.gravAcc = 0;
      this.softDrop = false;

      this.events = [];
      this.history = [];
    }

    start() {
      this.fillQueue();
      this.spawnNext();
      return this;
    }

    // ---------- Zufall (7er-Beutel, mit Startwert reproduzierbar) ----------
    rand() {
      let t = (this.rngState = (this.rngState + 0x6d2b79f5) >>> 0);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    fillQueue() {
      while (this.queue.length < 7) {
        if (!this.bag.length) {
          const b = K.TYPES.slice();
          for (let i = b.length - 1; i > 0; i--) {
            const j = Math.floor(this.rand() * (i + 1));
            [b[i], b[j]] = [b[j], b[i]];
          }
          this.bag = b;
        }
        this.queue.push(this.bag.shift());
      }
    }

    // ---------- Abfragen ----------
    fits(type, rot, x, y) {
      for (const [cx, cy] of K.CELLS[type][rot]) {
        const bx = x + cx, by = y + cy;
        if (bx < 0 || bx >= COLS || by < 0 || by >= ROWS) return false;
        if (this.board[by][bx]) return false;
      }
      return true;
    }
    cellsOf(p = this.piece) {
      return p ? K.CELLS[p.type][p.rot].map(([cx, cy]) => [p.x + cx, p.y + cy]) : [];
    }
    onGround() {
      const p = this.piece;
      return !!p && !this.fits(p.type, p.rot, p.x, p.y + 1);
    }
    ghostY() {
      const p = this.piece;
      if (!p) return 0;
      let y = p.y;
      while (this.fits(p.type, p.rot, p.x, y + 1)) y++;
      return y;
    }
    gravityInterval() {
      return this.gravityOverride ?? K.gravityMs(this.level);
    }
    interval() {
      const g = this.gravityInterval();
      return this.softDrop ? Math.min(g, this.softInterval) : g;
    }
    lockProgress() {
      return this.onGround() ? Math.min(1, this.lockTimer / this.lockDelay) : 0;
    }
    stackHeight() {
      for (let y = 0; y < ROWS; y++) if (this.board[y].some((v) => v)) return ROWS - y;
      return 0;
    }

    emit(e) {
      if (this.events.length < 200) this.events.push(e);
    }
    drain() {
      const e = this.events;
      this.events = [];
      return e;
    }

    // ---------- Aktionen des Spielers ----------
    shift(dir, n = 1) {
      const p = this.piece;
      if (!p || this.status !== 'playing') return 0;
      let moved = 0;
      while (moved < n && this.fits(p.type, p.rot, p.x + dir, p.y)) {
        p.x += dir;
        moved++;
      }
      if (moved) {
        this.lastRot = false;
        this.emit({ t: 'move', dir, n: moved });
        this.afterMove();
      }
      return moved;
    }

    rotate(dir) {
      const p = this.piece;
      if (!p || this.status !== 'playing') return false;
      if (p.type === 'O') return false;
      const from = p.rot, to = (from + dir + 4) % 4;
      const key = from + '>' + to;
      const table = dir === 2 ? K.KICKS_180 : p.type === 'I' ? K.KICKS_I : K.KICKS;
      const kicks = table[key];
      for (let i = 0; i < kicks.length; i++) {
        const nx = p.x + kicks[i][0], ny = p.y - kicks[i][1];
        if (this.fits(p.type, to, nx, ny)) {
          p.x = nx;
          p.y = ny;
          p.rot = to;
          this.lastRot = true;
          this.lastKick = i;
          this.emit({ t: 'rotate', dir, kick: i });
          this.afterMove();
          return true;
        }
      }
      return false;
    }

    setSoftDrop(on) {
      on = !!on;
      if (on === this.softDrop) return;
      this.softDrop = on;
      // sofort eine Reihe, damit der Druck spürbar ist
      if (on && this.status === 'playing') {
        this.dropBy(1);
        this.gravAcc = 0;
      }
    }

    // Für Touch: um n Reihen nach unten ziehen (je Reihe 1 Punkt)
    dropBy(n) {
      const p = this.piece;
      if (!p || this.status !== 'playing') return 0;
      let moved = 0;
      while (moved < n && this.fits(p.type, p.rot, p.x, p.y + 1)) {
        p.y++;
        moved++;
      }
      if (moved) {
        this.score += moved * K.SCORE.soft;
        this.lastRot = false;
        this.emit({ t: 'soft', n: moved });
        this.afterMove();
      }
      return moved;
    }

    hardDrop() {
      const p = this.piece;
      if (!p || this.status !== 'playing') return false;
      const y0 = p.y;
      const y1 = this.ghostY();
      const dist = y1 - y0;
      p.y = y1;
      if (dist > 0) this.lastRot = false;
      this.score += dist * K.SCORE.hard;
      this.emit({ t: 'hard', type: p.type, rot: p.rot, x: p.x, y0, y1, dist });
      this.lock(true);
      return true;
    }

    holdPiece() {
      if (!this.piece || this.holdUsed || this.status !== 'playing') return false;
      const cur = this.piece.type;
      const held = this.hold;
      this.hold = cur;
      this.holdUsed = true;
      this.emit({ t: 'hold', type: cur });
      if (held == null) this.spawnNext(true);
      else this.spawn(held, true);
      return true;
    }

    undo() {
      if (!this.cfg.undo || this.history.length < 2) return false;
      this.history.pop();
      this.load(this.history[this.history.length - 1]);
      this.emit({ t: 'undo' });
      return true;
    }

    // ---------- Zeit ----------
    update(dt) {
      if (this.status !== 'playing') return;
      this.time += dt;
      if (this.cfg.timeLimit && this.time >= this.cfg.timeLimit) {
        this.time = this.cfg.timeLimit;
        this.finish('time');
        return;
      }
      const p = this.piece;
      if (!p) return;
      const iv = this.interval();
      if (iv < K.NEVER) {
        this.gravAcc += dt;
        while (this.gravAcc >= iv) {
          if (this.fits(p.type, p.rot, p.x, p.y + 1)) {
            p.y++;
            this.gravAcc -= iv;
            this.lastRot = false;
            if (this.softDrop) this.score += K.SCORE.soft;
            if (p.y > this.lowestY) {
              this.lowestY = p.y;
              this.lockResets = 0;
              this.lockTimer = 0;
            }
          } else {
            this.gravAcc = 0;
            break;
          }
        }
      }
      if (this.onGround()) {
        this.lockTimer += dt;
        if (this.lockTimer >= this.lockDelay) this.lock(false);
      }
    }

    // ---------- intern ----------
    afterMove() {
      const p = this.piece;
      if (p.y > this.lowestY) {
        this.lowestY = p.y;
        this.lockResets = 0;
        this.lockTimer = 0;
      } else if ((this.lockTimer > 0 || this.onGround()) && this.lockResets < this.maxResets) {
        this.lockResets++;
        this.lockTimer = 0;
      }
    }

    spawnNext(fromHold = false) {
      const t = this.queue.shift();
      this.fillQueue();
      this.spawn(t, fromHold);
    }

    spawn(type, fromHold = false) {
      const p = { type, rot: 0, x: K.SPAWN_X[type], y: K.SPAWN_Y };
      this.piece = p;
      this.lockTimer = 0;
      this.lockResets = 0;
      this.lastRot = false;
      this.lastKick = 0;
      this.gravAcc = 0;
      if (!this.fits(type, 0, p.x, p.y)) {
        this.topOut('blockout');
        return;
      }
      if (this.fits(type, 0, p.x, p.y + 1)) p.y++;
      this.lowestY = p.y;
      this.emit({ t: 'spawn', type, fromHold });
      if (this.cfg.undo) {
        this.history.push(this.serialize());
        if (this.history.length > 120) this.history.shift();
      }
    }

    detectTSpin() {
      const p = this.piece;
      if (p.type !== 'T' || !this.lastRot) return null;
      const occ = (x, y) => x < 0 || x >= COLS || y < 0 || y >= ROWS || this.board[y][x] !== 0;
      const c = [occ(p.x, p.y), occ(p.x + 2, p.y), occ(p.x + 2, p.y + 2), occ(p.x, p.y + 2)]; // OL, OR, UR, UL
      if (c.filter(Boolean).length < 3) return null;
      const front = [[0, 1], [1, 2], [2, 3], [3, 0]][p.rot];
      if (c[front[0]] && c[front[1]]) return 'full';
      return this.lastKick === 4 ? 'full' : 'mini';
    }

    lock(hard) {
      const p = this.piece;
      const cells = this.cellsOf(p);
      const tspin = this.detectTSpin();
      const typeVal = K.TYPES.indexOf(p.type) + 1;
      for (const [x, y] of cells) this.board[y][x] = typeVal;
      const lockOut = cells.every(([, y]) => y < HIDDEN);
      this.pieces++;
      this.piece = null;
      this.emit({ t: 'lock', type: p.type, cells, hard: !!hard });

      // volle Reihen
      const full = [];
      for (let y = 0; y < ROWS; y++) if (this.board[y].every((v) => v)) full.push(y);
      const n = full.length;
      if (n) {
        const rowsData = full.map((y) => this.board[y].slice());
        this.board = this.board.filter((_, y) => !full.includes(y));
        while (this.board.length < ROWS) this.board.unshift(emptyRow());
        this.lines += n;
        this.emit({ t: 'rows', rows: full, data: rowsData });
      }
      this.score_(n, tspin);

      if (lockOut && !n) {
        this.topOut('lockout');
        return;
      }
      if (this.cfg.levelUp) {
        const lv = this.startLevel + Math.floor(this.lines / 10);
        if (lv > this.level) {
          this.level = lv;
          this.emit({ t: 'level', level: lv });
        }
      }
      if (this.cfg.lineGoal && this.lines >= this.cfg.lineGoal) {
        this.finish('goal');
        return;
      }
      this.holdUsed = false;
      this.spawnNext();
    }

    score_(n, tspin) {
      const S = K.SCORE, lv = this.level;
      let base, label = '';
      if (tspin === 'full') {
        base = S.tspin[n];
        label = 'T-SPIN' + (n ? ' ' + K.LINE_NAMES[n] : '');
      } else if (tspin === 'mini') {
        base = S.mini[Math.min(n, 2)];
        label = 'MINI T-SPIN' + (n ? ' ' + K.LINE_NAMES[n] : '');
      } else {
        base = S.lines[n];
        label = K.LINE_NAMES[n];
      }
      if (tspin) this.tspins++;
      let b2b = false;
      if (n) {
        const hard = n === 4 || !!tspin;
        if (hard) {
          this.b2b++;
          if (this.b2b > 0) {
            base *= S.b2b;
            b2b = true;
          }
          this.maxB2b = Math.max(this.maxB2b, this.b2b);
        } else {
          this.b2b = -1;
        }
        if (n === 4) this.quads++;
        this.combo++;
        this.maxCombo = Math.max(this.maxCombo, this.combo);
      } else {
        this.combo = -1;
      }
      let points = Math.floor(base * lv);
      const comboBonus = n && this.combo > 0 ? S.combo * this.combo * lv : 0;
      points += comboBonus;
      let pc = false;
      if (n && this.board.every((r) => r.every((v) => !v))) {
        pc = true;
        this.pcs++;
        points += (n === 4 && b2b ? S.pcB2BQuad : S.pc[n]) * lv;
      }
      this.score += points;
      if (n || tspin) {
        this.emit({
          t: 'clear', n, tspin, label, points, b2b, b2bCount: this.b2b,
          combo: n ? this.combo : -1, pc,
        });
      }
    }

    topOut(reason) {
      if (this.cfg.endless) {
        // Practice: Feld leeren und weiterspielen
        this.board = emptyBoard();
        this.combo = -1;
        this.b2b = -1;
        this.holdUsed = false;
        this.emit({ t: 'reset' });
        this.spawnNext();
        return;
      }
      this.piece = null;
      this.status = 'over';
      this.emit({ t: 'over', reason });
    }

    finish(reason) {
      this.status = 'won';
      this.piece = null;
      this.emit({ t: 'finish', reason });
    }

    // ---------- Speichern / Laden ----------
    serialize() {
      const o = {};
      for (const k of STATE_KEYS) o[k] = this[k];
      return clone(o);
    }
    load(s) {
      for (const k of STATE_KEYS) if (k in s) this[k] = clone(s[k]);
      this.cfg = K.MODES[this.mode];
    }
    static restore(s, history) {
      const g = new Game({ mode: s.mode });
      g.load(s);
      if (history) g.history = history.slice();
      return g;
    }
  }

  K.Game = Game;
})(typeof window !== 'undefined' ? window : globalThis);
