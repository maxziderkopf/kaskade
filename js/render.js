/* KASKADE – Darstellung (Canvas). Liest den Spielzustand nur, ändert ihn nie. */
(function (root) {
  'use strict';
  const K = root.K;
  const { COLS, VISIBLE, HIDDEN, ROWS } = K;
  const TOP = 1.15; // sichtbarer Streifen über dem Feld (Teile tauchen dort auf)

  const VAL = [null, 'I', 'J', 'L', 'O', 'S', 'T', 'Z', 'G'];
  const { rgba, rr } = K;

  const easeOut = (t) => 1 - Math.pow(1 - Math.min(Math.max(t, 0), 1), 3);

  class Renderer {
    constructor(board, hold, next) {
      this.cv = board;
      this.g = board.getContext('2d');
      this.hold = hold;
      this.gh = hold.getContext('2d');
      this.next = next;
      this.gn = next.getContext('2d');
      this.game = null;
      this.cell = 24;
      this.mini = 12;
      this.dpr = 1;
      this.sprites = {};
      this.opts = { ghost: true, grid: true, anim: true, shake: true };
      this.T = K.activeTheme({ theme: 'nacht' });
      this.reset();
    }

    setTheme(T) {
      this.T = T;
      this.sprites = {};
    }

    reset() {
      this.flashes = [];   // eingerastete Teile kurz aufhellen
      this.bars = [];      // entfernte Reihen
      this.collapse = null;
      this.trails = [];
      this.parts = [];
      this.shake = 0;
      this.shakeT = 0;
      this.overT = 0;
      this.last = 0;
    }

    attach(game) {
      this.game = game;
      this.reset();
    }

    // Maße setzen (CSS-Pixel). Gibt Breite/Höhe der Brett-Leinwand zurück.
    resize(cell, mini) {
      this.dpr = Math.min(window.devicePixelRatio || 1, 3);
      this.cell = cell;
      this.mini = mini;
      this.pad = Math.max(4, Math.round(cell * 0.2));
      const w = COLS * cell + this.pad * 2;
      const h = Math.round((VISIBLE + TOP) * cell + this.pad * 2);
      this.size(this.cv, w, h);
      this.size(this.hold, Math.round(mini * 4.6), Math.round(mini * 3.2));
      this.size(this.next, Math.round(mini * 4.6), Math.round(mini * 3 * 5 + mini * 0.4));
      this.sprites = {};
      this.ox = this.pad;
      this.oy = this.pad + TOP * cell;
      return { w, h };
    }
    size(c, w, h) {
      c.style.width = w + 'px';
      c.style.height = h + 'px';
      c.width = Math.round(w * this.dpr);
      c.height = Math.round(h * this.dpr);
      c._w = w;
      c._h = h;
    }
    sprite(key, size, kind) {
      const id = key + '|' + size + '|' + (kind || '');
      let s = this.sprites[id];
      if (!s) s = this.sprites[id] = K.makeBlock(this.T.blocks, this.T.colors[key], Math.max(2, Math.round(size * this.dpr)), kind, this.T.dark);
      return s;
    }

    // Ereignisse aus dem Spiel in Effekte übersetzen
    onEvents(evs, now) {
      if (!this.opts.anim) {
        for (const e of evs) if (e.t === 'over') this.overT = now;
        return;
      }
      for (let i = 0; i < evs.length; i++) {
        const e = evs[i];
        if (e.t === 'lock') {
          const rowsEv = evs.slice(i + 1).find((x) => x.t === 'rows' || x.t === 'lock');
          let cells = e.cells;
          if (rowsEv && rowsEv.t === 'rows') {
            const cl = rowsEv.rows;
            cells = cells.filter(([, y]) => !cl.includes(y)).map(([x, y]) => [x, y + cl.filter((r) => r > y).length]);
          }
          this.flashes.push({ cells, type: e.type, t0: now });
          if (e.hard && this.opts.shake) { this.shake = Math.min(4, 1.5 + this.cell * 0.08); this.shakeT = now; }
        } else if (e.t === 'hard' && e.dist > 0) {
          this.trails.push({ ...e, t0: now });
        } else if (e.t === 'rows') {
          const offs = new Array(ROWS).fill(0);
          // neue Reihe y kam von alter Reihe y - (Anzahl entfernter Reihen darunter bzw. darauf)
          for (let y = 0; y < ROWS; y++) {
            let old = y, k = 0;
            // rückwärts rechnen: wie viele entfernte Reihen liegen unter der alten Position?
            for (let o = ROWS - 1, nr = ROWS - 1; o >= 0; o--) {
              if (e.rows.includes(o)) continue;
              if (nr === y) { old = o; break; }
              nr--;
            }
            k = y - old;
            offs[y] = k;
          }
          this.collapse = { offs, t0: now };
          e.rows.forEach((y, j) => {
            this.bars.push({ y, data: e.data[j], t0: now });
            for (let n = 0; n < 7; n++) {
              const x = Math.random() * COLS;
              const v = e.data[j][Math.min(COLS - 1, Math.floor(x))];
              this.parts.push({
                x, y: y + 0.5, vx: (Math.random() - 0.5) * 6, vy: -Math.random() * 7 - 2,
                life: 0, max: 0.45 + Math.random() * 0.35, color: this.T.colors[VAL[v] || 'G'], s: 0.12 + Math.random() * 0.14,
              });
            }
          });
        } else if (e.t === 'over') {
          this.overT = now;
        } else if (e.t === 'reset' || e.t === 'undo') {
          this.collapse = null;
          this.bars = [];
          this.flashes = [];
        }
      }
    }

    // ---------- Zeichnen ----------
    draw(now) {
      const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 0;
      this.last = now;
      const g = this.g, game = this.game, c = this.cell, dpr = this.dpr, B = this.T.board;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, this.cv._w, this.cv._h);
      if (!game) return;

      let sy = 0;
      if (this.shake) {
        const k = (now - this.shakeT) / 140;
        if (k >= 1) this.shake = 0;
        else sy = this.shake * Math.sin(k * Math.PI) * (1 - k);
      }
      g.translate(0, sy);

      const ox = this.ox, oy = this.oy, W = COLS * c, H = VISIBLE * c;
      const px = (x) => ox + x * c;
      const py = (y) => oy + (y - HIDDEN) * c;

      // Feld
      const fr = this.pad * 0.75, R = c * B.radius;
      rr(g, ox - fr, oy - fr, W + fr * 2, H + fr * 2, R);
      const bg = g.createLinearGradient(0, oy, 0, oy + H);
      bg.addColorStop(0, B.bg[0]);
      bg.addColorStop(1, B.bg[1]);
      g.fillStyle = bg;
      g.fill();
      const danger = game.status === 'playing' && game.stackHeight() > VISIBLE - 3;
      g.lineWidth = B.frameW;
      g.strokeStyle = danger ? B.danger : B.frame;
      if (B.glow) { g.shadowColor = g.strokeStyle; g.shadowBlur = c * 0.5; }
      g.stroke();
      g.shadowBlur = 0;
      if (B.inner) {
        rr(g, ox - fr + B.frameW * 1.6, oy - fr + B.frameW * 1.6, W + fr * 2 - B.frameW * 3.2, H + fr * 2 - B.frameW * 3.2, Math.max(0, R - B.frameW));
        g.lineWidth = 1;
        g.strokeStyle = B.inner;
        g.stroke();
      }

      if (this.opts.grid) {
        g.beginPath();
        for (let x = 1; x < COLS; x++) { g.moveTo(px(x) + 0.5, oy); g.lineTo(px(x) + 0.5, oy + H); }
        for (let y = 1; y < VISIBLE; y++) { g.moveTo(ox, oy + y * c + 0.5); g.lineTo(ox + W, oy + y * c + 0.5); }
        g.strokeStyle = B.grid;
        g.lineWidth = 1;
        g.stroke();
      }

      const p = game.piece;
      const ghostY = p ? game.ghostY() : 0;
      // Spaltenführung unter dem aktiven Teil
      if (p && game.status === 'playing') {
        const top = {};
        for (const [cx, cy] of K.CELLS[p.type][p.rot]) top[p.x + cx] = Math.min(top[p.x + cx] ?? 9, cy);
        const beam = g.createLinearGradient(0, oy, 0, py(ghostY + 2));
        beam.addColorStop(0, `rgba(${B.beam},0)`);
        beam.addColorStop(1, `rgba(${B.beam},0.05)`);
        g.fillStyle = beam;
        for (const x in top) {
          const h = py(ghostY + top[x]) - oy;
          if (h > 0) g.fillRect(px(+x), oy, c, h);
        }
      }

      // Stapel (mit Nachrutsch-Animation)
      g.save();
      rr(g, ox - fr, 0, W + fr * 2, oy + H + fr - 0, R);
      g.clip();
      let col = this.collapse, ck = 1;
      if (col) {
        ck = easeOut((now - col.t0 - 90) / 150);
        if (now - col.t0 > 260) this.collapse = col = null;
      }
      const overK = this.overT ? Math.min(1, (now - this.overT) / 700) : 0;
      for (let y = 0; y < ROWS; y++) {
        const row = game.board[y];
        const vy = col && col.offs[y] ? y - col.offs[y] * (1 - ck) : y;
        if (vy < HIDDEN - TOP - 1) continue;
        const gray = overK && ROWS - 1 - y < overK * (VISIBLE + 2);
        for (let x = 0; x < COLS; x++) {
          const v = row[x];
          if (!v) continue;
          g.drawImage(this.sprite(gray ? 'G' : VAL[v], c), px(x), py(vy), c, c);
        }
      }

      // entfernte Reihen: aufblitzen und zur Mitte schrumpfen
      this.bars = this.bars.filter((b) => now - b.t0 < 230);
      for (const b of this.bars) {
        const k = (now - b.t0) / 230;
        const sx = 1 - easeOut(k);
        const cx = ox + W / 2;
        for (let x = 0; x < COLS; x++) {
          const v = b.data[x];
          const bx = cx + (px(x) - cx) * sx;
          g.globalAlpha = 1 - k * 0.6;
          g.drawImage(this.sprite(VAL[v] || 'G', c), bx, py(b.y), c * Math.max(sx, 0.05), c);
        }
        g.globalAlpha = Math.max(0, 0.85 - k * 1.1);
        g.fillStyle = `rgb(${B.flash})`;
        rr(g, cx - (W / 2) * sx, py(b.y) + c * 0.08, W * sx, c * 0.84, c * Math.min(0.2, B.radius));
        g.fill();
        g.globalAlpha = 1;
      }

      if (p && game.status === 'playing') {
        // Geisterteil
        if (this.opts.ghost && ghostY !== p.y) {
          const gs = this.sprite(p.type, c, 'ghost');
          for (const [cx, cy] of K.CELLS[p.type][p.rot]) g.drawImage(gs, px(p.x + cx), py(ghostY + cy), c, c);
        }
        // aktives Teil, dunkelt kurz vor dem Einrasten leicht ab
        const lp = game.lockProgress();
        const sp = this.sprite(p.type, c);
        for (const [cx, cy] of K.CELLS[p.type][p.rot]) {
          const yy = p.y + cy;
          if (yy < HIDDEN - TOP) continue;
          g.drawImage(sp, px(p.x + cx), py(yy), c, c);
        }
        if (lp > 0.02) {
          g.fillStyle = `rgba(${B.dim},${0.32 * lp})`;
          for (const [cx, cy] of K.CELLS[p.type][p.rot]) {
            rr(g, px(p.x + cx) + c * 0.05, py(p.y + cy) + c * 0.05, c * 0.9, c * 0.9, c * Math.min(0.2, B.radius));
            g.fill();
          }
        }
      }

      // Spur beim Hard Drop
      this.trails = this.trails.filter((t) => now - t.t0 < 200);
      for (const t of this.trails) {
        const k = (now - t.t0) / 200;
        const cells = K.CELLS[t.type][t.rot];
        const cols = {};
        for (const [cx, cy] of cells) cols[cx] = Math.min(cols[cx] ?? 9, cy);
        for (const cx in cols) {
          const x = px(t.x + +cx), top = py(t.y0 + cols[cx]), bot = py(t.y1 + cols[cx]);
          if (bot <= top) continue;
          const gr = g.createLinearGradient(0, top, 0, bot);
          gr.addColorStop(0, rgba(this.T.colors[t.type], 0));
          gr.addColorStop(1, rgba(this.T.colors[t.type], 0.28 * (1 - k)));
          g.fillStyle = gr;
          g.fillRect(x + c * 0.12, top, c * 0.76, bot - top);
        }
      }

      // Einrasten: kurzes Aufhellen
      this.flashes = this.flashes.filter((f) => now - f.t0 < 160);
      for (const f of this.flashes) {
        const k = (now - f.t0) / 160;
        g.fillStyle = `rgba(${B.flash},${0.42 * (1 - k)})`;
        for (const [x, y] of f.cells) {
          rr(g, px(x) + c * 0.05, py(y) + c * 0.05, c * 0.9, c * 0.9, c * Math.min(0.2, B.radius));
          g.fill();
        }
      }
      g.restore();

      // Funken
      if (this.parts.length) {
        for (const q of this.parts) {
          q.life += dt;
          q.vy += 18 * dt;
          q.x += q.vx * dt;
          q.y += q.vy * dt;
        }
        this.parts = this.parts.filter((q) => q.life < q.max);
        for (const q of this.parts) {
          g.globalAlpha = 1 - q.life / q.max;
          g.fillStyle = q.color;
          const s = q.s * c;
          rr(g, px(q.x) - s / 2, py(q.y) - s / 2, s, s, B.radius ? s * 0.3 : 0);
          g.fill();
        }
        g.globalAlpha = 1;
      }

      this.drawSide(now);
    }

    drawMini(g, type, cx, cy, m, alpha) {
      const cells = K.CELLS[type][0];
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      for (const [x, y] of cells) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      const w = (x1 - x0 + 1) * m, h = (y1 - y0 + 1) * m;
      const sp = this.sprite(type, m);
      g.globalAlpha = alpha;
      for (const [x, y] of cells) g.drawImage(sp, cx - w / 2 + (x - x0) * m, cy - h / 2 + (y - y0) * m, m, m);
      g.globalAlpha = 1;
    }

    drawSide() {
      const game = this.game, m = this.mini, dpr = this.dpr;
      const gh = this.gh, gn = this.gn;
      gh.setTransform(dpr, 0, 0, dpr, 0, 0);
      gh.clearRect(0, 0, this.hold._w, this.hold._h);
      gn.setTransform(dpr, 0, 0, dpr, 0, 0);
      gn.clearRect(0, 0, this.next._w, this.next._h);
      if (!game) return;
      if (game.hold) this.drawMini(gh, game.hold, this.hold._w / 2, this.hold._h / 2, m, game.holdUsed ? 0.3 : 1);
      const slot = m * 3;
      for (let i = 0; i < 5; i++) {
        const t = game.queue[i];
        if (!t) continue;
        const s = i === 0 ? m : m * 0.86;
        this.drawMini(gn, t, this.next._w / 2, m * 0.2 + slot * i + slot / 2, s, i === 0 ? 1 : 0.82);
      }
    }
  }

  K.Renderer = Renderer;
})(window);
