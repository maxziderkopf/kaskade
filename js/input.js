/* KASKADE – Steuerung: Tastatur (mit DAS/ARR), Controller, Wischgesten und Bildschirmtasten.
   Welche Taste was macht, steht in den Einstellungen (keys / padKeys, siehe keys.js).
   Jede Eingabe wird sofort im Ereignis-Handler ausgeführt, nicht erst im nächsten Bild. */
(function (root) {
  'use strict';
  const K = root.K;

  class Input {
    // h: Handler-Objekt des Spiels, S(): aktuelle Einstellungen
    constructor(h, S) {
      this.h = h;
      this.S = S;
      this.held = { left: false, right: false };
      this.dir = 0;
      this.dasAt = 0;
      this.nextRep = null;
      this.soft = new Set();
      this.padPrev = new Set();
      this.padHeld = new Map();
      this.padSeen = false;
      this.pad = null;          // erkannter Controller { id, brand }
      this.onPadCapture = null; // Belegen: nächster Knopf geht hierhin
      this.onPadNav = null;     // Menüs mit dem Controller bedienen
      window.addEventListener('keydown', (e) => this.keydown(e));
      window.addEventListener('keyup', (e) => this.keyup(e));
      window.addEventListener('blur', () => this.releaseAll());
    }

    actionOf(e) {
      if (K.FIXED_KEYS.includes(e.code)) return 'pause';
      return K.actionFor(this.S().keys, e.code);
    }

    keydown(e) {
      if (e.ctrlKey && e.code !== 'ControlLeft' && e.code !== 'ControlRight') return; // Browser-Kürzel nicht stören
      const a = this.actionOf(e);
      if (!a) return;
      if (!this.h.active() && a !== 'pause') return;
      e.preventDefault();
      if (e.repeat) return; // Wiederholung macht DAS/ARR selbst
      this.press(a, 'key');
    }

    keyup(e) {
      const a = this.actionOf(e);
      if (a) this.release(a, 'key');
    }

    press(a, src) {
      const now = performance.now();
      switch (a) {
        case 'left': this.held.left = true; this.startDir(-1, now, true); break;
        case 'right': this.held.right = true; this.startDir(1, now, true); break;
        case 'soft': this.soft.add(src); this.h.soft(true); break;
        case 'cw': this.h.rotate(1); break;
        case 'ccw': this.h.rotate(-1); break;
        case '180': this.h.rotate(2); break;
        case 'hard': this.h.hard(); break;
        case 'hold': this.h.hold(); break;
        case 'pause': this.h.pause(); break;
        case 'restart': this.h.restart(); break;
        case 'undo': this.h.undo(); break;
      }
    }

    release(a, src) {
      const now = performance.now();
      if (a === 'left') {
        this.held.left = false;
        if (this.dir === -1) { this.dir = 0; if (this.held.right) this.startDir(1, now, false); }
      } else if (a === 'right') {
        this.held.right = false;
        if (this.dir === 1) { this.dir = 0; if (this.held.left) this.startDir(-1, now, false); }
      } else if (a === 'soft') {
        this.soft.delete(src);
        if (!this.soft.size) this.h.soft(false);
      }
    }

    startDir(dir, now, first) {
      this.dir = dir;
      this.dasAt = now + this.S().das;
      this.nextRep = null;
      if (first) this.h.shift(dir, 1);
    }

    // jedes Bild: gehaltene Richtung wiederholen (auch mehrere Schritte zwischen zwei Bildern)
    update(now) {
      if (!this.dir || now < this.dasAt) return;
      const arr = this.S().arr;
      if (arr <= 0) {
        this.h.shift(this.dir, 20);
        return;
      }
      if (this.nextRep === null) this.nextRep = this.dasAt;
      let n = 0;
      while (this.nextRep <= now && n < 20) { n++; this.nextRep += arr; }
      if (n) this.h.shift(this.dir, n);
    }

    releaseAll() {
      this.held.left = this.held.right = false;
      this.dir = 0;
      this.padHeld.clear();
      if (this.soft.size) { this.soft.clear(); this.h.soft(false); }
    }

    // ---------- Controller (jedes Bild abfragen) ----------
    pollPad() {
      let list = [];
      try { list = navigator.getGamepads ? navigator.getGamepads() : []; } catch (_) { return; }
      const down = new Set();
      let gp = null;
      for (const p of list) {
        if (!p || !p.connected) continue;
        if (!gp) gp = p;
        p.buttons.forEach((b, i) => { if (b.pressed || b.value > 0.5) down.add('b' + i); });
        for (let i = 0; i < Math.min(4, p.axes.length); i++) {
          const v = p.axes[i] || 0;
          // Schwelle mit Puffer: erst ab 0,6 an, erst unter 0,35 wieder aus (kein Flattern)
          const lo = this.padPrev.has('a' + i + '-') ? -0.35 : -0.6, hi = this.padPrev.has('a' + i + '+') ? 0.35 : 0.6;
          if (v < lo) down.add('a' + i + '-');
          if (v > hi) down.add('a' + i + '+');
        }
      }
      this.pad = gp ? { id: gp.id, brand: K.padBrand(gp.id) } : null;
      if (!gp) { this.padSeen = false; this.padPrev = down; return; }
      const prev = this.padPrev;
      this.padPrev = down;
      // gerade erst aufgetaucht: Ruhelage merken, nichts auslösen
      if (!this.padSeen) { this.padSeen = true; return; }
      const pressed = [...down].filter((c) => !prev.has(c));
      const released = [...prev].filter((c) => !down.has(c));
      for (const c of released) {
        const a = this.padHeld.get(c);
        if (a) { this.padHeld.delete(c); this.release(a, 'pad'); }
      }
      if (!pressed.length) return;
      if (this.onPadCapture) { this.onPadCapture(pressed[0]); return; }
      const binds = this.S().padKeys;
      for (const c of pressed) {
        const a = K.actionFor(binds, c);
        if (this.h.active()) {
          if (a) { this.padHeld.set(c, a); this.press(a, 'pad'); }
        } else if (this.onPadNav) this.onPadNav(c, a);
      }
    }

    // ---------- Bildschirmtasten ----------
    bindPad(pad) {
      for (const b of pad.querySelectorAll('[data-act]')) {
        const a = b.dataset.act;
        const down = (e) => {
          e.preventDefault();
          K.Audio && K.Audio.unlock();
          if (!this.h.active()) return;
          try { b.setPointerCapture(e.pointerId); } catch (_) { /* egal */ }
          b.classList.add('down');
          this.h.haptic(6);
          this.press(a, 'btn');
        };
        const up = (e) => {
          e.preventDefault();
          b.classList.remove('down');
          this.release(a, 'btn');
          if (a === 'left' || a === 'right') this.held[a] = false;
        };
        b.addEventListener('pointerdown', down);
        b.addEventListener('pointerup', up);
        b.addEventListener('pointercancel', up);
        b.addEventListener('lostpointercapture', up);
        b.addEventListener('contextmenu', (e) => e.preventDefault());
      }
    }

    // ---------- Wischgesten ----------
    bindTouch(el, cellSize) {
      let t = null;
      const S = this.S;
      const h = this.h;
      const now = () => performance.now();
      const clearLP = () => { if (t && t.lp) { clearTimeout(t.lp); t.lp = 0; h.ring(null); } };

      el.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse') return;
        K.Audio && K.Audio.unlock();
        if (!h.active() || t) return;
        e.preventDefault();
        try { el.setPointerCapture(e.pointerId); } catch (_) { /* egal */ }
        t = { id: e.pointerId, x0: e.clientX, y0: e.clientY, ax: e.clientX, ay: e.clientY, t0: now(), moved: false, axis: null, done: false, samples: [[now(), e.clientX, e.clientY]] };
        const s = S();
        if (s.longPress) {
          h.ring(e.clientX, e.clientY, s.longPressMs);
          t.lp = setTimeout(() => {
            if (t && !t.moved) { t.done = true; h.hard(); h.haptic(18); }
            h.ring(null);
          }, s.longPressMs);
        }
      }, { passive: false });

      el.addEventListener('pointermove', (e) => {
        if (!t || e.pointerId !== t.id) return;
        e.preventDefault();
        const s = S();
        const step = cellSize() * (1.05 / s.swipeSense);
        const tdx = e.clientX - t.x0, tdy = e.clientY - t.y0;
        t.samples.push([now(), e.clientX, e.clientY]);
        if (t.samples.length > 8) t.samples.shift();
        if (!t.moved && Math.hypot(tdx, tdy) > 9) { t.moved = true; clearLP(); }
        if (t.done) return;
        if (!t.axis && Math.hypot(tdx, tdy) > 11) {
          t.axis = Math.abs(tdx) >= Math.abs(tdy) ? 'h' : tdy > 0 ? 'v' : 'up';
          t.ax = t.x0; t.ay = t.y0;
        }
        if (t.axis === 'h') {
          const n = Math.trunc((e.clientX - t.ax) / step);
          if (n) { h.shift(Math.sign(n), Math.abs(n)); t.ax += n * step; }
        } else if (t.axis === 'v') {
          const n = Math.trunc((e.clientY - t.ay) / (step * 0.85));
          if (n > 0) { h.drop(n); t.ay += n * step * 0.85; }
        } else if (t.axis === 'up' && tdy < -step * 1.8) {
          t.done = true;
          h.hold();
        }
      }, { passive: false });

      const end = (e, cancelled) => {
        if (!t || e.pointerId !== t.id) return;
        e.preventDefault();
        clearLP();
        const g = t;
        t = null;
        if (g.done || cancelled) return;
        const s = S();
        const dur = now() - g.t0;
        if (!g.moved && dur < 320) {
          let dir = 1;
          if (s.tapMode === 'sides') {
            const r = el.getBoundingClientRect();
            dir = g.x0 < r.left + r.width / 2 ? -1 : 1;
          }
          h.rotate(dir);
          return;
        }
        // schnelles Wischen nach unten = Hard Drop, nach oben = Halten
        const last = g.samples[g.samples.length - 1];
        let first = last;
        for (const sm of g.samples) if (last[0] - sm[0] <= 110) { first = sm; break; }
        const dtv = Math.max(1, last[0] - first[0]);
        const vy = (last[2] - first[2]) / dtv, vx = (last[1] - first[1]) / dtv;
        if (s.flick && vy > 0.9 && vy > Math.abs(vx) * 1.6 && e.clientY - g.y0 > 30) h.hard();
        else if (g.axis === 'up' && vy < -0.8) h.hold();
      };
      el.addEventListener('pointerup', (e) => end(e, false), { passive: false });
      el.addEventListener('pointercancel', (e) => end(e, true));
      el.addEventListener('contextmenu', (e) => e.preventDefault());
    }
  }

  K.Input = Input;
})(window);
