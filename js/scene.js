/* KASKADE – bewegte Hintergründe, eine Szene je Design, auf einer eigenen Leinwand hinter allem.
   Jede Szene: setup (Zufallswerte), bg (stehendes Bild, nur einmal gemalt), draw (bewegte Teile, ~30 Bilder/s).
   Retro wird absichtlich klein gemalt und grob vergrößert: so entstehen echte große Pixel. */
(function (root) {
  'use strict';
  const K = root.K;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const layer = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const flick = (t, p) => 0.55 + 0.22 * Math.sin(t * 7.3 + p) + 0.14 * Math.sin(t * 13.1 + p * 2.1) + 0.09 * Math.sin(t * 23.7 + p * 3.7);
  const pick = (rnd, arr) => arr[Math.floor(rnd() * arr.length)];

  function vgrad(g, y0, y1, stops) {
    const gr = g.createLinearGradient(0, y0, 0, y1);
    for (const [o, c] of stops) gr.addColorStop(o, c);
    return gr;
  }
  function glow(g, x, y, r, color, a) {
    if (r <= 0) return;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, K.rgba(color, a));
    gr.addColorStop(1, K.rgba(color, 0));
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // ein ganzes Teil als kleines Bild (Blockstil des Designs)
  function pieceSprite(st, type, cell, style) {
    style = style || st.T.blocks;
    const px = Math.max(2, Math.round(cell * st.scale));
    const key = type + '|' + px + '|' + style;
    if (st.cache[key]) return st.cache[key];
    const cells = K.CELLS[type][0];
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (const [x, y] of cells) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const c = layer((x1 - x0 + 1) * px, (y1 - y0 + 1) * px);
    const b = K.makeBlock(style, st.T.colors[type], px, null, st.T.dark);
    const g = c.getContext('2d');
    for (const [x, y] of cells) g.drawImage(b, (x - x0) * px, (y - y0) * px);
    c.w = c.width / st.scale;
    c.h = c.height / st.scale;
    return (st.cache[key] = c);
  }
  function drawPiece(g, sp, x, y, rot, a) {
    g.save();
    g.globalAlpha = a;
    g.translate(x, y);
    g.rotate(rot);
    g.drawImage(sp, -sp.w / 2, -sp.h / 2, sp.w, sp.h);
    g.restore();
  }
  function wrap(p, W, H, m) {
    if (p.x < -m) p.x += W + 2 * m; else if (p.x > W + m) p.x -= W + 2 * m;
    if (p.y < -m) p.y += H + 2 * m; else if (p.y > H + m) p.y -= H + 2 * m;
  }
  // Sternschnuppe: selten, kurz, schräg nach unten
  function shootingStar(g, st, t, dt, rate, color, maxY) {
    if (!st.shoot && dt > 0 && st.rnd() < dt * rate) {
      st.shoot = { x: st.W * (0.1 + st.rnd() * 0.8), y: maxY * st.rnd() * 0.6, t0: t, dir: st.rnd() < 0.5 ? -1 : 1 };
    }
    const s = st.shoot;
    if (!s) return;
    const k = (t - s.t0) / 0.9;
    if (k >= 1 || k < 0) { st.shoot = null; return; }
    const len = Math.min(st.W, st.H) * 0.22, x = s.x + s.dir * k * len * 2, y = s.y + k * len;
    const gr = g.createLinearGradient(x, y, x - s.dir * len * 0.7, y - len * 0.35);
    gr.addColorStop(0, K.rgba(color, 0.9 * (1 - k)));
    gr.addColorStop(1, K.rgba(color, 0));
    g.strokeStyle = gr;
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x - s.dir * len * 0.7, y - len * 0.35);
    g.stroke();
  }

  const SCENES = {};

  // ---------- Nacht: glänzende Steine fallen in ein dunkles Becken ----------
  SCENES.kaskade = {
    setup(st) {
      const { W, H, rnd } = st;
      st.k = clamp(Math.min(W, H) / 800, 0.6, 1.4);
      st.water = H * 0.86;
      const n = Math.round(clamp((W * H) / 42000, 10, 28));
      st.pieces = [];
      for (let i = 0; i < n; i++) {
        const z = rnd() < 0.45 ? 0 : rnd() < 0.64 ? 1 : 2;
        st.pieces.push({ type: pick(rnd, K.TYPES), z, x: rnd() * W, y: rnd() * (st.water + 120) - 120, cell: [11, 17, 26][z] * st.k, a: [0.22, 0.34, 0.52][z], v: [12, 22, 38][z] * st.k, rot: rnd() * TAU, vr: (rnd() - 0.5) * 0.35 });
      }
      st.pieces.sort((a, b) => a.z - b.z);
      st.ripples = [];
      st.motes = Array.from({ length: 34 }, () => ({ x: rnd() * W, y: rnd() * H, r: 0.6 + rnd() * 1.4, v: 4 + rnd() * 10, p: rnd() * TAU }));
      st.waves = Array.from({ length: 14 }, () => ({ x: rnd() * W, y: st.water + 6 + rnd() * (H - st.water - 8), w: 30 + rnd() * 90, p: rnd() * TAU }));
    },
    bg(g, st) {
      const { W, H } = st, wy = st.water, M = Math.max(W, H);
      g.fillStyle = vgrad(g, 0, H, [[0, '#0f252b'], [0.55, '#071114'], [1, '#03080a']]);
      g.fillRect(0, 0, W, H);
      glow(g, W * 0.5, -H * 0.05, M * 0.6, '#33c9e6', 0.16);
      glow(g, W * 1.02, H * 1.02, M * 0.5, '#ff7d66', 0.1);
      // Lichtstrahlen von oben
      for (let i = 0; i < 4; i++) {
        const x = W * (0.08 + i * 0.27), w = W * 0.06;
        g.fillStyle = vgrad(g, 0, wy, [[0, 'rgba(160,235,245,0.07)'], [1, 'rgba(160,235,245,0)']]);
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x + w, 0);
        g.lineTo(x + w * 2.4 + W * 0.1, wy);
        g.lineTo(x + W * 0.1, wy);
        g.closePath();
        g.fill();
      }
      // Wasser
      g.fillStyle = vgrad(g, wy, H, [[0, 'rgba(51,201,230,0.12)'], [1, 'rgba(0,0,0,0.4)']]);
      g.fillRect(0, wy, W, H - wy);
      g.fillStyle = 'rgba(160,235,245,0.25)';
      g.fillRect(0, wy, W, 1);
    },
    draw(g, st, t, dt) {
      const { W, H } = st, wy = st.water, M = Math.max(W, H);
      // Polarlicht, langsam wandernd
      g.globalCompositeOperation = 'lighter';
      glow(g, W * (0.3 + 0.18 * Math.sin(t * 0.07)), H * (0.2 + 0.05 * Math.sin(t * 0.11)), M * 0.42, '#45d6a0', 0.07);
      glow(g, W * (0.72 + 0.15 * Math.sin(t * 0.05 + 2)), H * (0.28 + 0.06 * Math.cos(t * 0.09)), M * 0.38, '#9d7bff', 0.07);
      g.globalCompositeOperation = 'source-over';
      // Schwebeteilchen
      g.fillStyle = '#c8f5fa';
      for (const m of st.motes) {
        m.y -= m.v * dt;
        if (m.y < -5) { m.y = wy; m.x = st.rnd() * W; }
        g.globalAlpha = 0.25 + 0.25 * Math.sin(t * 1.3 + m.p);
        g.beginPath();
        g.arc(m.x + Math.sin(t * 0.4 + m.p) * 6, m.y, m.r, 0, TAU);
        g.fill();
      }
      // fallende Steine: verschwinden im Wasser und lassen Ringe zurück
      for (const p of st.pieces) {
        p.y += p.v * dt;
        p.rot += p.vr * dt;
        const sp = pieceSprite(st, p.type, p.cell);
        const end = wy + sp.h * 0.3;
        if (p.y > end) {
          st.ripples.push({ x: p.x, y: wy + 4 + st.rnd() * (H - wy) * 0.35, t0: t, s: p.cell / 20 });
          Object.assign(p, { type: pick(st.rnd, K.TYPES), x: st.rnd() * W, y: -sp.h * 1.5 - st.rnd() * 120 });
          continue;
        }
        const fade = clamp((end - p.y) / (sp.h * 0.9), 0, 1);
        drawPiece(g, sp, p.x, p.y, p.rot, p.a * fade);
      }
      // Wellen und Ringe
      g.globalAlpha = 1;
      g.lineWidth = 1;
      for (const w of st.waves) {
        const x = w.x + Math.sin(t * 0.35 + w.p) * 30;
        g.strokeStyle = `rgba(160,235,245,${0.07 + 0.05 * Math.sin(t * 0.8 + w.p)})`;
        g.beginPath();
        g.moveTo(x, w.y);
        g.lineTo(x + w.w, w.y);
        g.stroke();
      }
      st.ripples = st.ripples.filter((r) => t - r.t0 < 2.4 && t >= r.t0);
      for (const r of st.ripples) {
        const k = (t - r.t0) / 2.4, rad = (6 + 60 * k) * r.s * st.k;
        g.strokeStyle = `rgba(170,240,250,${0.4 * (1 - k)})`;
        g.beginPath();
        g.ellipse(r.x, r.y, rad, rad * 0.2, 0, 0, TAU);
        g.stroke();
      }
    },
  };

  // ---------- Hell: Himmel mit Sonne, Wolken, Vögeln und schwebenden Teilen ----------
  SCENES.wolken = {
    setup(st) {
      const { W, H, rnd } = st;
      st.k = clamp(Math.min(W, H) / 800, 0.6, 1.4);
      st.clouds = Array.from({ length: 8 }, (_, i) => {
        const z = i / 7;
        return { z, x: rnd() * W * 1.3 - W * 0.15, y: H * (0.03 + rnd() * 0.55), s: (0.5 + z * 0.9) * st.k, v: (4 + z * 12) * st.k, sp: this.cloud(st, rnd) };
      });
      st.pieces = Array.from({ length: Math.round(clamp((W * H) / 90000, 5, 12)) }, () => ({
        type: pick(rnd, K.TYPES), x: rnd() * W, y: rnd() * H, cell: (10 + rnd() * 10) * st.k, a: 0.28 + rnd() * 0.2,
        v: (6 + rnd() * 10) * st.k, rot: rnd() * TAU, vr: (rnd() - 0.5) * 0.3, p: rnd() * TAU,
      }));
      st.birds = Array.from({ length: 3 }, () => ({ x: rnd() * W, y: H * (0.12 + rnd() * 0.25), v: (14 + rnd() * 10) * st.k, p: rnd() * TAU, s: (5 + rnd() * 3) * st.k }));
    },
    cloud(st, rnd) {
      const w = 220, h = 90, c = layer(w * st.scale, h * st.scale), g = c.getContext('2d');
      g.scale(st.scale, st.scale);
      const puffs = [];
      for (let i = 0; i < 6; i++) puffs.push([35 + rnd() * 150, 50 + rnd() * 8 - (i % 2) * 14, 20 + rnd() * 18]);
      const base = () => { g.beginPath(); g.ellipse(110, 62, 88, 16, 0, 0, TAU); g.fill(); };
      g.fillStyle = 'rgba(150,185,210,0.35)';
      g.save(); g.translate(0, 5); base(); for (const [x, y, r] of puffs) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } g.restore();
      g.fillStyle = '#ffffff';
      base();
      for (const [x, y, r] of puffs) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
      c.w = w;
      c.h = h;
      return c;
    },
    hills(g, st, y, amp, col, seed) {
      const { W, H } = st;
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(0, H);
      for (let x = 0; x <= W + 8; x += 8) g.lineTo(x, y - amp * st.k * (Math.sin(x / 180 + seed) * 0.6 + Math.sin(x / 67 + seed * 2) * 0.4));
      g.lineTo(W, H);
      g.closePath();
      g.fill();
    },
    bg(g, st) {
      const { W, H } = st, m = Math.min(W, H);
      g.fillStyle = vgrad(g, 0, H, [[0, '#b9dff3'], [0.55, '#e4f2f8'], [1, '#fbf5ea']]);
      g.fillRect(0, 0, W, H);
      glow(g, W * 0.82, H * 0.14, m * 0.6, '#ffd27a', 0.6);
      g.fillStyle = '#fff8e2';
      g.beginPath();
      g.arc(W * 0.82, H * 0.14, m * 0.055, 0, TAU);
      g.fill();
      this.hills(g, st, H * 0.8, 26, '#d2eadf', 1);
      this.hills(g, st, H * 0.88, 18, '#bcdecb', 2);
    },
    draw(g, st, t, dt) {
      const { W, H } = st;
      const cloud = (c) => {
        c.x += c.v * dt;
        const w = c.sp.w * c.s;
        if (c.x > W + 10) c.x = -w - 10;
        g.globalAlpha = 0.6 + c.z * 0.4;
        g.drawImage(c.sp, c.x, c.y, w, c.sp.h * c.s);
      };
      for (const c of st.clouds) if (c.z <= 0.5) cloud(c);
      for (const p of st.pieces) {
        p.y += p.v * dt;
        p.rot += p.vr * dt;
        const sp = pieceSprite(st, p.type, p.cell);
        if (p.y > H + sp.h) { p.y = -sp.h; p.x = st.rnd() * W; p.type = pick(st.rnd, K.TYPES); }
        drawPiece(g, sp, p.x + Math.sin(t * 0.5 + p.p) * 14, p.y, p.rot + Math.sin(t * 0.7 + p.p) * 0.15, p.a);
      }
      for (const c of st.clouds) if (c.z > 0.5) cloud(c);
      g.globalAlpha = 1;
      g.strokeStyle = 'rgba(60,85,100,0.6)';
      g.lineWidth = 1.6;
      g.lineCap = 'round';
      for (const b of st.birds) {
        b.x += b.v * dt;
        if (b.x > W + 20) { b.x = -20; b.y = H * (0.1 + st.rnd() * 0.3); }
        const f = Math.sin(t * 7 + b.p) * b.s * 0.55, y = b.y + Math.sin(t * 0.8 + b.p) * 6;
        g.beginPath();
        g.moveTo(b.x - b.s, y - f);
        g.quadraticCurveTo(b.x - b.s * 0.4, y - b.s * 0.15, b.x, y);
        g.quadraticCurveTo(b.x + b.s * 0.4, y - b.s * 0.15, b.x + b.s, y - f);
        g.stroke();
      }
    },
  };

  // ---------- Retro: Pixel-Stadt bei Nacht, Teile fallen ruckweise wie im Spiel ----------
  const BS = 6; // Blockgröße in groben Pixeln
  SCENES.pixel = {
    pixel: true,
    setup(st) {
      const { W, H, rnd } = st;
      st.hz = Math.round(H * 0.72);
      st.stars = Array.from({ length: Math.round((W * H) / 260) }, () => ({ x: Math.floor(rnd() * W), y: Math.floor(rnd() * st.hz * 0.92), b: rnd(), p: rnd() * TAU, s: 1 + rnd() * 3 }));
      st.houses = [];
      st.wins = [];
      let x = -2;
      while (x < W) {
        const w = 8 + Math.floor(rnd() * 14), h = Math.floor(H * (0.1 + rnd() * 0.2)), top = H - h;
        st.houses.push({ x, w, top, ant: rnd() < 0.3 });
        for (let wy = top + 3; wy < H - 3; wy += 4) for (let wx = x + 2; wx < x + w - 3; wx += 3) if (rnd() < 0.85) st.wins.push({ x: wx, y: wy, on: rnd() < 0.35 });
        x += w + Math.floor(rnd() * 3);
      }
      st.pieces = Array.from({ length: Math.max(3, Math.round(W / 55)) }, () => this.piece(st, Math.floor(rnd() * st.hz)));
      st.step = 0;
      st.flip = 0;
      st.shoot = null;
    },
    piece(st, y) {
      const r = st.rnd;
      return { type: pick(r, K.TYPES), x: Math.floor(r() * (st.W - BS * 3)), y: y - (y % BS), rot: Math.floor(r() * 4) };
    },
    ridge(g, st, base, amp, col, f, s) {
      const tri = (v) => Math.abs((((v % 2) + 2) % 2) - 1);
      g.fillStyle = col;
      for (let x = 0; x < st.W; x++) {
        const h = Math.round(amp * (0.6 * tri(x * f * 0.5 + s) + 0.4 * tri(x * f * 1.3 + s * 3)));
        g.fillRect(x, base - h, 1, st.H - base + h);
      }
    },
    bg(g, st) {
      const { W, H } = st, hz = st.hz;
      const bands = ['#07071f', '#0b0b2e', '#131040', '#1d1450', '#2b1a5e', '#3e2168'];
      const bh = Math.ceil(hz / bands.length);
      bands.forEach((c, i) => {
        const y0 = i * bh;
        g.fillStyle = c;
        g.fillRect(0, y0, W, bh + 1);
        if (i) { // Übergang gerastert wie früher
          g.fillStyle = bands[i - 1];
          for (let x = 0; x < W; x += 2) { g.fillRect(x, y0, 1, 1); g.fillRect(x + 1, y0 + 2, 1, 1); }
        }
      });
      for (const s of st.stars) { g.fillStyle = s.b > 0.85 ? '#ffffff' : s.b > 0.5 ? '#8c9cf0' : '#46468a'; g.fillRect(s.x, s.y, 1, 1); }
      // Mond
      const mr = Math.max(4, Math.round(H * 0.07)), mx = Math.round(W * 0.8), my = Math.round(H * 0.17);
      for (let y = -mr; y <= mr; y++) for (let x = -mr; x <= mr; x++) {
        const d = x * x + y * y;
        if (d <= mr * mr) { g.fillStyle = d > (mr - 1) * (mr - 1) ? '#c8bf98' : '#f8f0c8'; g.fillRect(mx + x, my + y, 1, 1); }
      }
      g.fillStyle = '#d6cca4';
      g.fillRect(mx - Math.round(mr * 0.45), my - Math.round(mr * 0.25), 2, 2);
      g.fillRect(mx + Math.round(mr * 0.25), my + Math.round(mr * 0.3), 3, 2);
      g.fillRect(mx - Math.round(mr * 0.1), my + Math.round(mr * 0.55), 1, 1);
      this.ridge(g, st, hz - Math.round(H * 0.1), Math.round(H * 0.11), '#2a1f4a', 0.05, 1);
      this.ridge(g, st, hz - Math.round(H * 0.02), Math.round(H * 0.07), '#1d1638', 0.09, 2);
      g.fillStyle = '#120e26';
      g.fillRect(0, hz, W, H - hz);
      // Häuser vorn: eigene Ebene, damit die Teile dahinter fallen
      st.front = layer(W, H);
      const f = st.front.getContext('2d');
      for (const h of st.houses) {
        f.fillStyle = '#0d0a1e';
        f.fillRect(h.x, h.top, h.w, H - h.top);
        f.fillStyle = '#231c42';
        f.fillRect(h.x, h.top, h.w, 1);
        if (h.ant) { f.fillStyle = '#0d0a1e'; f.fillRect(h.x + 3, h.top - 4, 1, 4); }
      }
    },
    draw(g, st, t, dt) {
      const { W, H } = st;
      g.imageSmoothingEnabled = false;
      for (let i = 0; i < st.stars.length; i += 6) {
        const s = st.stars[i];
        if (Math.sin(t * s.s + s.p) > 0.75) { g.fillStyle = '#ffffff'; g.fillRect(s.x, s.y, 1, 1); }
      }
      // Sternschnuppe aus Pixeln
      if (!st.shoot && dt > 0 && st.rnd() < dt * 0.12) st.shoot = { x: Math.floor(W * (0.2 + st.rnd() * 0.7)), y: Math.floor(st.hz * 0.1 + st.rnd() * st.hz * 0.3), t0: t };
      if (st.shoot) {
        const k = Math.floor((t - st.shoot.t0) * 40);
        if (k > 40 || k < 0) st.shoot = null;
        else for (let j = 0; j < 6; j++) { g.fillStyle = j ? '#8c9cf0' : '#ffffff'; g.fillRect(st.shoot.x - k + j, st.shoot.y + Math.floor((k - j) / 2), 1, 1); }
      }
      // Teile fallen Schritt für Schritt
      if (dt > 0) {
        st.step -= dt;
        if (st.step <= 0) {
          st.step += 0.3;
          for (const p of st.pieces) { p.y += BS; if (p.y > H) Object.assign(p, this.piece(st, -BS * 3)); }
        }
      }
      for (const p of st.pieces) {
        const key = 'pb' + p.type;
        const b = st.cache[key] || (st.cache[key] = K.makeBlock(st.T.blocks, st.T.colors[p.type], BS, null, true));
        for (const [cx, cy] of K.CELLS[p.type][p.rot]) g.drawImage(b, p.x + cx * BS, p.y + cy * BS);
      }
      st.blit(g, st.front);
      // Fenster gehen an und aus
      if (dt > 0) {
        st.flip -= dt;
        if (st.flip <= 0) { st.flip = 0.2 + st.rnd() * 0.5; const w = st.wins[Math.floor(st.rnd() * st.wins.length)]; if (w) w.on = !w.on; }
      }
      for (const w of st.wins) { g.fillStyle = w.on ? '#f8d038' : '#1c1638'; g.fillRect(w.x, w.y, 2, 2); }
      for (const h of st.houses) if (h.ant && Math.sin(t * 3 + h.x) > 0.2) { g.fillStyle = '#f83838'; g.fillRect(h.x + 3, h.top - 5, 1, 1); }
    },
  };

  // ---------- Mittelalter: Burg bei Nacht mit Fackeln, Fahnen, Fledermäusen ----------
  const CASTLE = {
    walls: [[-260, 0, 520, 120]],
    towers: [[-300, 0, 64, 190, 74], [236, 0, 64, 190, 74], [-160, 0, 54, 250, 66], [106, 0, 54, 250, 66]], // x, y, b, h, Dach
    keep: [-62, 0, 124, 300],
    top: [-22, 300, 44, 50, 72],
    wins: [[-274, 128, 12, 20], [262, 128, 12, 20], [-139, 176, 12, 22], [127, 176, 12, 22], [-38, 214, 12, 22], [26, 214, 12, 22], [-6, 312, 12, 18], [-206, 56, 9, 15], [197, 56, 9, 15], [-6, 150, 12, 22]],
    gate: [-30, 0, 60, 76],
  };
  SCENES.burg = {
    setup(st) {
      const { W, H, rnd } = st;
      st.cs = Math.min(W * 0.92, H * 1.05) / 700;
      st.cx = W * 0.5;
      st.base = H * 0.82;
      st.stars = Array.from({ length: Math.round((W * H) / 8000) }, () => ({ x: rnd() * W, y: rnd() * H * 0.68, r: 0.4 + rnd() * 0.9, p: rnd() * TAU }));
      const k = Math.max(0.75, st.cs);
      st.torches = [{ x: W * (W > 600 ? 0.05 : 0.09), y: H * 0.6, k }, { x: W * (W > 600 ? 0.95 : 0.91), y: H * 0.6, k }];
      st.embers = [];
      st.clouds = Array.from({ length: 4 }, () => ({ x: rnd() * W, y: H * (0.06 + rnd() * 0.26), w: (160 + rnd() * 240) * st.cs, v: 3 + rnd() * 5 }));
      st.bats = Array.from({ length: 2 }, () => ({ p: rnd() * TAU, s: 0.7 + rnd() * 0.5 }));
      st.mist = Array.from({ length: 4 }, () => ({ x: rnd() * W, y: st.base + rnd() * H * 0.1, r: (220 + rnd() * 220) * st.cs, v: 4 + rnd() * 6 }));
      const C = st.T.colors;
      st.flags = [[-268, 264, C.I], [268, 264, C.J], [-133, 316, C.O], [133, 316, C.I], [0, 422, C.O]].map(([x, y, c], i) => ({ x, y, c, p: i * 1.7 }));
    },
    // Burg-Koordinaten: x um die Mitte, y nach oben ab dem Boden
    P(st, x, y) { return [st.cx + x * st.cs, st.base - y * st.cs]; },
    castle(g, st) {
      const s = st.cs;
      const rect = (x, y, w, h) => { const [px, py] = this.P(st, x, y + h); g.fillRect(px, py, w * s, h * s); };
      const merlons = (x0, x1, y) => { for (let x = x0; x < x1 - 4; x += 20) rect(x, y, 11, 14); };
      const roof = (x, y, w, h) => {
        const [a, b] = this.P(st, x - 8, y), [c] = this.P(st, x + w + 8, y), [d, e] = this.P(st, x + w / 2, y + h);
        g.beginPath(); g.moveTo(a, b); g.lineTo(c, b); g.lineTo(d, e); g.closePath(); g.fill();
      };
      g.fillStyle = '#0b0e1b';
      for (const [x, y, w, h] of CASTLE.walls) { rect(x, y, w, h); merlons(x, x + w, h); }
      for (const [x, y, w, h, r] of CASTLE.towers) { rect(x, y, w, h); roof(x, h, w, r); }
      const [kx, ky, kw, kh] = CASTLE.keep;
      rect(kx, ky, kw, kh);
      merlons(kx, kx + kw, kh);
      const [tx, ty, tw, th, tr] = CASTLE.top;
      rect(tx, ty, tw, th);
      roof(tx, ty + th, tw, tr);
      // Tor
      const [gx, , gw, gh] = CASTLE.gate;
      const [px, py] = this.P(st, gx, gh - gw / 2);
      g.fillStyle = '#05060c';
      g.fillRect(px, py, gw * s, (gh - gw / 2) * s);
      g.beginPath(); g.arc(px + (gw * s) / 2, py, (gw * s) / 2, Math.PI, TAU); g.fill();
      g.fillStyle = 'rgba(255,170,80,0.16)';
      g.fillRect(px + 4 * s, py, (gw - 8) * s, (gh - gw / 2) * s);
      // Fenster (dunkel; das Licht kommt in draw)
      g.fillStyle = '#2a1a0c';
      for (const [x, y, w, h] of CASTLE.wins) {
        const [a, b] = this.P(st, x, y + h - w / 2);
        g.fillRect(a, b, w * s, (h - w / 2) * s);
        g.beginPath(); g.arc(a + (w * s) / 2, b, (w * s) / 2, Math.PI, TAU); g.fill();
      }
    },
    bg(g, st) {
      const { W, H } = st;
      g.fillStyle = vgrad(g, 0, H, [[0, '#0a1124'], [0.45, '#18234a'], [0.74, '#3a3352'], [1, '#0b0b12']]);
      g.fillRect(0, 0, W, H);
      g.fillStyle = '#ece8ff';
      for (const s of st.stars) { g.globalAlpha = 0.3 + 0.45 * Math.abs(Math.sin(s.p)); g.beginPath(); g.arc(s.x, s.y, s.r, 0, TAU); g.fill(); }
      g.globalAlpha = 1;
      const mr = Math.min(W, H) * 0.065, mx = W * 0.8, my = H * 0.17;
      glow(g, mx, my, mr * 5, '#fff2c8', 0.22);
      g.fillStyle = '#f4ecd4';
      g.beginPath(); g.arc(mx, my, mr, 0, TAU); g.fill();
      g.fillStyle = 'rgba(150,140,110,0.2)';
      for (const [a, b, r] of [[-0.3, -0.2, 0.22], [0.25, 0.15, 0.3], [-0.05, 0.48, 0.14]]) { g.beginPath(); g.arc(mx + a * mr, my + b * mr, r * mr, 0, TAU); g.fill(); }
      g.fillStyle = '#151c35';
      g.beginPath(); g.moveTo(0, H);
      for (let x = 0; x <= W + 10; x += 10) g.lineTo(x, H * 0.75 - Math.sin(x / 220 + 1) * H * 0.03 - Math.sin(x / 90) * H * 0.01);
      g.lineTo(W, H); g.fill();
      this.castle(g, st);
      g.fillStyle = '#06070d';
      g.beginPath(); g.moveTo(0, H);
      for (let x = 0; x <= W + 10; x += 10) g.lineTo(x, st.base + H * 0.015 + Math.sin(x / 260 + 2) * H * 0.02);
      g.lineTo(W, H); g.fill();
    },
    flame(g, x, y, h, t, p) {
      for (const [col, sh, sw] of [['rgba(225,85,20,0.85)', 1, 0.5], ['rgba(255,165,50,0.92)', 0.72, 0.36], ['rgba(255,240,180,0.96)', 0.42, 0.22]]) {
        const hh = h * sh, ww = h * sw, sway = Math.sin(t * 9 + p) * ww * 0.25;
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(x - ww / 2, y);
        g.quadraticCurveTo(x - ww / 2, y - hh * 0.55, x + sway, y - hh);
        g.quadraticCurveTo(x + ww / 2, y - hh * 0.55, x + ww / 2, y);
        g.quadraticCurveTo(x, y + ww * 0.3, x - ww / 2, y);
        g.fill();
      }
    },
    draw(g, st, t, dt) {
      const { W, H } = st, s = st.cs;
      // Wolken ziehen vor dem Mond vorbei
      g.fillStyle = 'rgba(18,24,44,0.7)';
      for (const c of st.clouds) {
        c.x += c.v * dt;
        if (c.x - c.w > W) c.x = -c.w;
        for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(c.x + (i - 1.5) * c.w * 0.22, c.y + (i % 2) * 4, c.w * 0.2, c.w * 0.035, 0, 0, TAU); g.fill(); }
      }
      // Fledermäuse
      g.fillStyle = '#05060c';
      for (const b of st.bats) {
        const x = st.cx + Math.sin(t * 0.23 + b.p) * W * 0.32, y = H * 0.36 + Math.sin(t * 0.61 + b.p * 2) * H * 0.08;
        const w = 9 * s * b.s * 1.4, f = Math.sin(t * 16 + b.p) * w * 0.5;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x - w * 0.5, y - f - w * 0.2, x - w, y - f);
        g.quadraticCurveTo(x - w * 0.6, y + w * 0.1, x, y + w * 0.15);
        g.quadraticCurveTo(x + w * 0.6, y + w * 0.1, x + w, y - f);
        g.quadraticCurveTo(x + w * 0.5, y - f - w * 0.2, x, y);
        g.fill();
      }
      // Licht in den Fenstern flackert
      g.globalCompositeOperation = 'lighter';
      CASTLE.wins.forEach(([x, y, w, h], i) => {
        const [a, b] = this.P(st, x + w / 2, y + h / 2), f = flick(t * 0.6, i * 1.9);
        glow(g, a, b, (w + 10) * s * 1.4, '#ffa548', 0.35 * f);
        g.fillStyle = `rgba(255,190,100,${0.55 * f})`;
        const [c, d] = this.P(st, x, y + h - w / 2);
        g.fillRect(c, d, w * s, (h - w / 2) * s);
      });
      g.globalCompositeOperation = 'source-over';
      // Fahnen
      for (const fl of st.flags) {
        const [x, y] = this.P(st, fl.x, fl.y), pole = 30 * s, L = 34 * s, fh = 15 * s, n = 8;
        g.strokeStyle = '#0b0e1b';
        g.lineWidth = Math.max(1, 2 * s);
        g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - pole); g.stroke();
        g.fillStyle = fl.c;
        g.beginPath();
        for (let i = 0; i <= n; i++) g.lineTo(x + (L * i) / n, y - pole + Math.sin(t * 3 + i * 0.7 + fl.p) * 3 * s * (i / n));
        for (let i = n; i >= 0; i--) g.lineTo(x + (L * i) / n, y - pole + fh + Math.sin(t * 3 + i * 0.7 + fl.p) * 3 * s * (i / n));
        g.closePath();
        g.fill();
      }
      // Nebel am Boden
      for (const m of st.mist) {
        m.x += m.v * dt;
        if (m.x - m.r > W) m.x = -m.r;
        g.save();
        g.translate(m.x, m.y);
        g.scale(1, 0.22);
        glow(g, 0, 0, m.r, '#c8d0ff', 0.07);
        g.restore();
      }
      // Fackeln
      for (const tc of st.torches) {
        const k = tc.k, f = flick(t, tc.x);
        glow(g, tc.x, tc.y - 18 * k, 170 * k * (0.85 + f * 0.3), '#ff9a3c', 0.14 + 0.08 * f);
        g.fillStyle = '#1c130b';
        g.fillRect(tc.x - 3 * k, tc.y, 6 * k, 44 * k);
        g.fillStyle = '#3a2814';
        g.fillRect(tc.x - 8 * k, tc.y - 4 * k, 16 * k, 9 * k);
        this.flame(g, tc.x, tc.y - 3 * k, 36 * k * (0.85 + 0.25 * f), t, tc.x);
        if (dt > 0 && st.rnd() < dt * 10) st.embers.push({ x: tc.x + (st.rnd() - 0.5) * 8 * k, y: tc.y - 22 * k, vx: (st.rnd() - 0.5) * 16, vy: -30 - st.rnd() * 45, life: 0, max: 1.1 + st.rnd() * 1.6, p: st.rnd() * TAU });
      }
      g.fillStyle = '#ffb050';
      st.embers = st.embers.filter((e) => e.life < e.max);
      for (const e of st.embers) {
        e.life += dt;
        e.x += (e.vx + Math.sin(t * 3 + e.p) * 10) * dt;
        e.y += e.vy * dt;
        g.globalAlpha = 1 - e.life / e.max;
        g.fillRect(e.x, e.y, 2, 2);
      }
      g.globalAlpha = 1;
    },
  };

  // ---------- Neon: Synthwave-Sonne, Berge mit Leuchtkanten, laufendes Raster ----------
  SCENES.raster = {
    setup(st) {
      const { W, H, rnd } = st;
      st.hz = H * 0.62;
      st.k = clamp(Math.min(W, H) / 800, 0.6, 1.4);
      st.stars = Array.from({ length: Math.round((W * H) / 5000) }, () => ({ x: rnd() * W, y: rnd() * st.hz * 0.85, r: 0.6 + rnd() * 1.2, p: rnd() * TAU }));
      st.pieces = Array.from({ length: 4 }, () => ({ type: pick(rnd, K.TYPES), x: rnd() * W, y: rnd() * st.hz * 0.6, cell: (15 + rnd() * 10) * st.k, rot: rnd() * TAU, vr: (rnd() - 0.5) * 0.25, vx: (rnd() - 0.5) * 12, vy: (rnd() - 0.5) * 6 }));
      st.shoot = null;
    },
    mount(g, st, amp, fill, edge, seed, ea) {
      const { W } = st, hz = st.hz, r = K.seeded('m' + seed + Math.round(W));
      const pts = [];
      for (let x = -20; x <= W + 60; x += 30 + r() * 40) {
        const mid = Math.abs(x - W / 2) / (W / 2);
        pts.push([x, hz - amp * (0.25 + r() * 0.75) * Math.min(1, mid * 1.6 + 0.06)]);
      }
      g.beginPath();
      g.moveTo(-20, hz);
      for (const [x, y] of pts) g.lineTo(x, y);
      g.lineTo(W + 60, hz);
      g.closePath();
      g.fillStyle = fill;
      g.fill();
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.strokeStyle = K.rgba(edge, ea);
      g.lineWidth = 1.5;
      g.stroke();
    },
    bg(g, st) {
      const { W, H } = st, hz = st.hz;
      g.fillStyle = vgrad(g, 0, hz, [[0, '#06010f'], [0.5, '#1c0634'], [0.85, '#4a0c58'], [1, '#7a1460']]);
      g.fillRect(0, 0, W, hz);
      g.fillStyle = '#ffffff';
      for (const s of st.stars) { g.globalAlpha = 0.25 + 0.5 * Math.abs(Math.sin(s.p)); g.fillRect(s.x, s.y, s.r, s.r); }
      g.globalAlpha = 1;
      const R = Math.min(W, H) * 0.2, sx = W * 0.5, sy = hz - R * 0.42;
      glow(g, sx, sy, R * 2.4, '#ff3ea5', 0.35);
      const sun = layer(R * 2 * st.scale, R * 2 * st.scale), sg = sun.getContext('2d');
      sg.scale(st.scale, st.scale);
      sg.fillStyle = vgrad(sg, 0, R * 2, [[0, '#ffe23d'], [0.55, '#ff8a3d'], [1, '#ff2f9a']]);
      sg.beginPath(); sg.arc(R, R, R, 0, TAU); sg.fill();
      sg.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 7; i++) sg.fillRect(0, R * (1.02 + i * 0.13), R * 2, R * (0.025 + i * 0.013));
      g.drawImage(sun, sx - R, sy - R, R * 2, R * 2);
      this.mount(g, st, H * 0.16, '#250a3a', '#b84dff', 1, 0.6);
      this.mount(g, st, H * 0.09, '#12041f', '#22e5ff', 2, 0.85);
      g.fillStyle = vgrad(g, hz, H, [[0, '#16031f'], [1, '#07020f']]);
      g.fillRect(0, hz, W, H - hz);
    },
    draw(g, st, t, dt) {
      const { W, H } = st, hz = st.hz, vx = W / 2, n = 16, f = (t * 0.45) % 1;
      // Raster läuft auf dich zu
      g.beginPath();
      for (let i = -16; i <= 16; i++) { g.moveTo(vx + i * W * 0.012, hz); g.lineTo(vx + i * W * 0.15, H + 2); }
      for (let i = 0; i < n; i++) { const y = hz + (H - hz) / (n + 1 - (i + f)); g.moveTo(0, y); g.lineTo(W, y); }
      g.strokeStyle = 'rgba(255,62,165,0.2)';
      g.lineWidth = 4;
      g.stroke();
      g.strokeStyle = 'rgba(255,110,200,0.8)';
      g.lineWidth = 1.2;
      g.stroke();
      g.fillStyle = vgrad(g, hz, hz + (H - hz) * 0.4, [[0, 'rgba(22,3,31,1)'], [1, 'rgba(22,3,31,0)']]);
      g.fillRect(0, hz, W, (H - hz) * 0.4);
      g.fillStyle = 'rgba(255,62,165,0.8)';
      g.fillRect(0, hz - 1, W, 2);
      // schwebende Leuchtteile
      for (const p of st.pieces) {
        p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
        const sp = pieceSprite(st, p.type, p.cell);
        if (p.y > hz * 0.75) p.vy = -Math.abs(p.vy);
        if (p.y < sp.h) p.vy = Math.abs(p.vy);
        wrap(p, W, H, sp.w);
        drawPiece(g, sp, p.x, p.y, p.rot, 0.6);
      }
      shootingStar(g, st, t, dt, 0.15, '#ffffff', hz);
    },
  };

  // ---------- Weltall: Nebel, Sterne in drei Tiefen, Ringplanet, schwebende Glasteile ----------
  SCENES.sterne = {
    setup(st) {
      const { W, H, rnd } = st;
      st.k = clamp(Math.min(W, H) / 800, 0.6, 1.4);
      st.layers = [0.25, 0.6, 1].map((z) => ({
        z, v: 2 + z * 9,
        stars: Array.from({ length: Math.round((W * H) / (z === 1 ? 24000 : 11000)) }, () => ({ x: rnd() * W, y: rnd() * H, r: 0.5 + z * 1.2 * rnd() + 0.3, p: rnd() * TAU })),
      }));
      st.pieces = Array.from({ length: Math.round(clamp((W * H) / 140000, 4, 8)) }, () => ({ type: pick(rnd, K.TYPES), x: rnd() * W, y: rnd() * H, cell: (12 + rnd() * 12) * st.k, a: 0.55 + rnd() * 0.3, vx: (rnd() - 0.5) * 12, vy: (rnd() - 0.5) * 12, rot: rnd() * TAU, vr: (rnd() - 0.5) * 0.4 }));
      st.shoot = null;
    },
    planet(g, st) {
      const { W, H } = st, R = Math.min(W, H) * 0.15, x = W * 0.84, y = H * 0.76;
      glow(g, x, y, R * 1.9, '#ff9d5c', 0.12);
      const ring = (a0, a1) => {
        g.save();
        g.translate(x, y);
        g.rotate(-0.38);
        for (const [r, w, a] of [[2.05, 0.16, 0.5], [1.7, 0.1, 0.35], [2.35, 0.06, 0.3]]) {
          g.beginPath();
          g.ellipse(0, 0, R * r, R * r * 0.24, 0, a0, a1);
          g.strokeStyle = `rgba(255,214,170,${a})`;
          g.lineWidth = R * w;
          g.stroke();
        }
        g.restore();
      };
      ring(Math.PI, TAU);
      const body = g.createRadialGradient(x - R * 0.4, y - R * 0.45, R * 0.1, x, y, R);
      body.addColorStop(0, '#ffc08a');
      body.addColorStop(0.5, '#d0607a');
      body.addColorStop(1, '#3a1438');
      g.fillStyle = body;
      g.beginPath(); g.arc(x, y, R, 0, TAU); g.fill();
      g.save();
      g.beginPath(); g.arc(x, y, R, 0, TAU); g.clip();
      g.fillStyle = '#fff';
      for (const [o, h, a] of [[-0.62, 0.05, 0.06], [-0.38, 0.11, 0.05], [-0.12, 0.04, 0.08], [0.08, 0.14, 0.04], [0.36, 0.06, 0.07], [0.58, 0.09, 0.04]]) {
        g.globalAlpha = a;
        g.fillRect(x - R, y + o * R, R * 2, h * R);
      }
      g.restore();
      ring(0, Math.PI);
    },
    bg(g, st) {
      const { W, H } = st, M = Math.max(W, H), r = K.seeded('neb' + Math.round(W) + 'x' + Math.round(H));
      g.fillStyle = vgrad(g, 0, H, [[0, '#03040c'], [0.6, '#090a20'], [1, '#110b26']]);
      g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = 'lighter';
      const cols = ['#5c3aa8', '#2a5ac8', '#c84a8a', '#2ab0c8', '#7a3ac8'];
      for (let i = 0; i < 9; i++) glow(g, r() * W, r() * H * 0.85, M * (0.15 + r() * 0.3), cols[i % cols.length], 0.07 + r() * 0.08);
      for (let i = 0; i < (W * H) / 700; i++) { // Milchstraße
        const u = r(), v = (r() + r() + r()) / 3 - 0.5;
        g.fillStyle = `rgba(220,225,255,${0.08 + r() * 0.3})`;
        g.fillRect(u * W, H * 0.12 + u * H * 0.5 + v * H * 0.35, 1, 1);
      }
      g.globalCompositeOperation = 'source-over';
      this.planet(g, st);
      const mr = Math.min(W, H) * 0.025, mx = W * 0.14, my = H * 0.26;
      g.fillStyle = vgrad(g, my - mr, my + mr, [[0, '#a8d4ff'], [1, '#2a4a8a']]);
      g.beginPath(); g.arc(mx, my, mr, 0, TAU); g.fill();
    },
    draw(g, st, t, dt) {
      const { W, H } = st;
      for (const L of st.layers) {
        g.fillStyle = L.z === 1 ? '#ffffff' : '#c8d0ff';
        for (const s of L.stars) {
          s.x -= L.v * dt;
          if (s.x < -2) { s.x = W + 2; s.y = st.rnd() * H; }
          g.globalAlpha = L.z === 1 ? 0.55 + 0.45 * Math.sin(t * 2 + s.p) : 0.35 + L.z * 0.4;
          g.fillRect(s.x, s.y, s.r, s.r);
        }
      }
      g.globalAlpha = 1;
      for (const p of st.pieces) {
        p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
        const sp = pieceSprite(st, p.type, p.cell);
        wrap(p, W, H, sp.w);
        drawPiece(g, sp, p.x, p.y, p.rot, p.a);
      }
      shootingStar(g, st, t, dt, 0.18, '#e8ecff', H);
    },
  };

  // ---------- Steuerung ----------
  function build(cv, T, cssW, cssH, dpr) {
    const sc = SCENES[T.scene] || SCENES.kaskade;
    let W = cssW, H = cssH, scale = dpr;
    if (sc.pixel) {
      const ps = clamp(Math.round(Math.min(cssW, cssH) / 150), 2, 6);
      W = Math.ceil(cssW / ps);
      H = Math.ceil(cssH / ps);
      scale = 1;
    }
    cv.width = Math.round(W * scale);
    cv.height = Math.round(H * scale);
    const st = { W, H, scale, T, sc, rnd: K.seeded(T.scene + Math.round(W) + 'x' + Math.round(H)), cache: {} };
    st.blit = (g, c) => { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(c, 0, 0); g.restore(); };
    sc.setup(st);
    st.back = layer(cv.width, cv.height);
    const gb = st.back.getContext('2d');
    gb.setTransform(scale, 0, 0, scale, 0, 0);
    sc.bg(gb, st);
    if (st.front && st.front.width !== cv.width) { // Vordergrund in Leinwandgröße bringen
      const f = layer(cv.width, cv.height);
      f.getContext('2d').drawImage(st.front, 0, 0, cv.width, cv.height);
      st.front = f;
    }
    return st;
  }
  function frame(g, st, t, dt) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    g.imageSmoothingEnabled = true;
    g.drawImage(st.back, 0, 0);
    g.setTransform(st.scale, 0, 0, st.scale, 0, 0);
    st.sc.draw(g, st, t, dt);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }

  K.Scene = {
    cv: null, st: null, motion: 'on', key: '', lastDraw: 0, dirty: true, w: 0, h: 0,
    init(cv) {
      this.cv = cv;
      this.g = cv.getContext('2d');
    },
    // Design oder Bewegung geändert
    set(T, motion) {
      const key = T.scene + '|' + T.blocks + '|' + T.colors.I + T.colors.T;
      const changed = key !== this.key;
      this.T = T;
      this.key = key;
      this.motion = motion;
      this.cv.style.display = motion === 'off' ? 'none' : '';
      this.cv.classList.toggle('px', !!(SCENES[T.scene] || {}).pixel);
      if (changed) this.st = null;
      this.dirty = true;
      this.resize();
    },
    resize() {
      if (!this.cv || this.motion === 'off') return;
      const W = Math.max(1, innerWidth), H = Math.max(1, innerHeight);
      if (this.st && W === this.w && H === this.h) return;
      this.w = W;
      this.h = H;
      this.st = build(this.cv, this.T, W, H, Math.min(root.devicePixelRatio || 1, 1.5));
      this.dirty = true;
    },
    draw(now) {
      if (!this.st || this.motion === 'off') return;
      if (this.motion === 'still' && !this.dirty) return;
      if (!this.dirty && now - this.lastDraw < 32) return; // etwa 30 Bilder pro Sekunde reichen
      const dt = this.lastDraw && this.motion === 'on' && !this.dirty ? clamp((now - this.lastDraw) / 1000, 0, 0.1) : 0;
      this.lastDraw = now;
      this.dirty = false;
      frame(this.g, this.st, this.motion === 'on' ? now / 1000 : 12.3, dt);
    },
    // Standbild der Szene für die Auswahlkarten
    thumb(cv, T, w, h) {
      const W = w || cv.clientWidth || 160, H = h || cv.clientHeight || 100, dpr = Math.min(root.devicePixelRatio || 1, 2);
      const o = layer(1, 1), st = build(o, T, W, H, dpr);
      frame(o.getContext('2d'), st, 12.3, 0);
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      const g = cv.getContext('2d');
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.imageSmoothingEnabled = !st.sc.pixel;
      g.drawImage(o, 0, 0, cv.width, cv.height);
      g.imageSmoothingEnabled = true;
    },
  };
})(window);
