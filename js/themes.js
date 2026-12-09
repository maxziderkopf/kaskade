/* KASKADE – Designs: Farben, Spielfeld, Blockstile, Hintergrund, Klang.
   Jedes Design ist nur ein Datensatz; Bild, Ton und Oberfläche lesen ihn. */
(function (root) {
  'use strict';
  const K = root.K;

  // ---------- Farb-Helfer ----------
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  function shade(h, a) {
    const c = hex(h).map((v) => Math.round(a >= 0 ? v + (255 - v) * a : v * (1 + a)));
    return `rgb(${c[0]},${c[1]},${c[2]})`;
  }
  const rgba = (h, a) => { const c = hex(h); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };
  function mix(a, b, t) {
    const x = hex(a), y = hex(b);
    return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
  }
  function rr(g, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }
  Object.assign(K, { hex, shade, rgba, mix, rr });

  // Farbsicher (nach Okabe & Ito) – für Farbenblinde gut unterscheidbar
  K.SAFE_COLORS = { I: '#56b4e9', J: '#0072b2', L: '#e69f00', O: '#f0e442', S: '#009e73', T: '#cc79a7', Z: '#d55e00' };

  K.THEMES = {
    nacht: {
      bg: '#071114', name: 'Nacht', desc: 'Steine fallen in ein dunkles Becken', font: "800 15px 'Outfit'", dark: true, blocks: 'glanz', scene: 'kaskade', music: 'modern', sfx: 'modern',
      colors: { I: '#ff5d8f', J: '#4f8dff', L: '#ff8c42', O: '#ffc53d', S: '#45d6a0', T: '#9d7bff', Z: '#33c9e6', G: '#56676c' },
      board: { bg: ['rgba(8,20,24,0.92)', 'rgba(5,13,16,0.96)'], grid: 'rgba(255,255,255,0.035)', frame: 'rgba(255,255,255,0.09)', frameW: 1, radius: 0.42, beam: '255,255,255', flash: '255,255,255', dim: '4,10,12', danger: 'rgba(255,92,110,0.6)' },
      glow: ['#33c9e6', '#45d6a0', '#9d7bff', '#4f8dff', '#ff5d8f', '#ff8c42', '#ffc53d'],
    },
    hell: {
      bg: '#f3efe7', name: 'Hell', desc: 'Weiß, freundlich, Wolken', font: "800 15px 'Outfit'", dark: false, blocks: 'flach', scene: 'wolken', music: 'ambient', sfx: 'modern',
      colors: { I: '#f04e7c', J: '#3b78ee', L: '#f57d2a', O: '#f2b111', S: '#27b67e', T: '#8a5cf0', Z: '#14a9c9', G: '#b3bcc0' },
      board: { bg: ['rgba(255,255,255,0.94)', 'rgba(247,249,251,0.97)'], grid: 'rgba(30,50,60,0.06)', frame: 'rgba(30,50,60,0.13)', frameW: 1, radius: 0.42, beam: '40,70,90', flash: '255,255,255', dim: '20,30,40', danger: 'rgba(230,60,80,0.6)' },
      glow: ['#14a9c9', '#27b67e', '#8a5cf0', '#3b78ee', '#f04e7c', '#f57d2a', '#f2b111'],
    },
    retro: {
      bg: '#07071f', name: 'Retro', desc: '8-Bit wie früher am Automaten', font: "400 11px 'Press Start 2P'", dark: true, blocks: 'pixel', scene: 'pixel', music: 'chip', sfx: 'chip',
      colors: { I: '#3cbcfc', J: '#2c5cf8', L: '#fc7c18', O: '#f8d038', S: '#38c838', T: '#c838d8', Z: '#f83838', G: '#787878' },
      board: { bg: ['rgba(0,0,0,0.92)', 'rgba(0,0,0,0.95)'], grid: 'rgba(255,255,255,0.05)', frame: '#f8f8f8', frameW: 3, radius: 0, beam: '255,255,255', flash: '255,255,255', dim: '0,0,0', danger: '#f83838' },
      glow: ['#3cbcfc', '#38c838', '#c838d8', '#f8d038', '#f83838', '#fc7c18'],
    },
    burg: {
      bg: '#0b0d16', name: 'Mittelalter', desc: 'Burg bei Nacht, Fackeln, Stein', font: "700 14px 'Cinzel'", dark: true, blocks: 'stein', scene: 'burg', music: 'laute', sfx: 'holz',
      colors: { I: '#b8323a', J: '#2f5ca8', L: '#c4702a', O: '#d2a636', S: '#3d8a4a', T: '#7a4c9c', Z: '#2c8a86', G: '#6b645a' },
      board: { bg: ['rgba(30,25,20,0.95)', 'rgba(18,15,12,0.97)'], grid: 'rgba(255,225,170,0.045)', frame: '#9a7440', frameW: 3, inner: 'rgba(255,220,150,0.22)', radius: 0.12, beam: '255,200,120', flash: '255,226,170', dim: '18,12,6', danger: 'rgba(230,80,50,0.75)' },
      glow: ['#e0a040', '#d2a636', '#c4702a', '#b8323a'],
    },
    neon: {
      bg: '#07020f', name: 'Neon', desc: 'Leuchtende Linien, Synthwave', font: "800 13px 'Orbitron'", dark: true, blocks: 'neon', scene: 'raster', music: 'synth', sfx: 'modern',
      colors: { I: '#ff3ea5', J: '#4d8dff', L: '#ff8a1f', O: '#ffe23d', S: '#2dff9a', T: '#b84dff', Z: '#22e5ff', G: '#4a4a66' },
      board: { bg: ['rgba(10,4,24,0.9)', 'rgba(5,2,14,0.95)'], grid: 'rgba(120,200,255,0.07)', frame: '#22e5ff', frameW: 1.5, radius: 0.25, glow: true, beam: '34,229,255', flash: '255,255,255', dim: '5,2,14', danger: '#ff3e6c' },
      glow: ['#22e5ff', '#ff3ea5', '#b84dff', '#2dff9a', '#ffe23d'],
    },
    weltall: {
      bg: '#03040c', name: 'Weltall', desc: 'Sterne, Nebel, Ringplanet', font: "800 15px 'Exo 2'", dark: true, blocks: 'glas', scene: 'sterne', music: 'ambient', sfx: 'modern',
      colors: { I: '#ff6fa8', J: '#5c8dff', L: '#ff9d5c', O: '#ffd86b', S: '#5ce0b0', T: '#a98bff', Z: '#5cd6ff', G: '#4c5570' },
      board: { bg: ['rgba(6,8,22,0.88)', 'rgba(3,4,12,0.94)'], grid: 'rgba(160,180,255,0.05)', frame: 'rgba(160,180,255,0.18)', frameW: 1, radius: 0.42, beam: '160,190,255', flash: '220,230,255', dim: '3,4,12', danger: 'rgba(255,92,110,0.6)' },
      glow: ['#5cd6ff', '#a98bff', '#ff6fa8', '#5ce0b0'],
    },
  };
  K.THEME_IDS = Object.keys(K.THEMES);
  K.THEME_AUTO = { name: 'Automatisch', desc: 'Hell am Tag, Nacht im Dunkelmodus', font: "800 15px 'Outfit'" };
  K.BLOCK_STYLES = { glanz: 'Glanz', flach: 'Flach', pixel: 'Pixel', stein: 'Stein', neon: 'Neon', glas: 'Glas' };

  // aktives Design inkl. Spieler-Einstellungen (Blockstil, Farbenblind)
  K.systemDark = () => !(root.matchMedia && root.matchMedia('(prefers-color-scheme: light)').matches);
  K.activeTheme = function (s) {
    let id = s.theme in K.THEMES ? s.theme : 'nacht';
    if (s.theme === 'auto') id = K.systemDark() ? 'nacht' : 'hell';
    const base = K.THEMES[id];
    const T = { ...base, id };
    if (s.blockStyle && s.blockStyle !== 'auto' && s.blockStyle in K.BLOCK_STYLES) T.blocks = s.blockStyle;
    if (s.colorSafe) T.colors = { ...base.colors, ...K.SAFE_COLORS };
    return T;
  };

  // Zufall mit Startwert (für Stein-Muster usw.)
  function seeded(str) {
    let s = 0;
    for (const ch of str) s = (s * 31 + ch.charCodeAt(0)) >>> 0;
    s = s || 1;
    return () => ((s = (s * 16807) % 2147483647) / 2147483647);
  }
  K.seeded = seeded;

  // ---------- Blockstile: ein Block als kleines Bild, px = Größe in Gerätepixeln ----------
  K.makeBlock = function (style, color, px, kind, dark) {
    const c = document.createElement('canvas');
    c.width = c.height = px;
    const g = c.getContext('2d');
    const sq = style === 'pixel';
    const ins = sq ? 0 : Math.max(1, px * 0.05), w = px - 2 * ins;
    const r = style === 'stein' ? px * 0.08 : style === 'neon' ? px * 0.16 : px * 0.2;

    if (kind === 'ghost') {
      const lw = Math.max(1, px * (sq ? 0.1 : 0.07));
      if (sq) {
        g.fillStyle = rgba(color, 0.16);
        g.fillRect(0, 0, px, px);
        g.strokeStyle = rgba(color, 0.75);
        g.lineWidth = lw;
        g.setLineDash([Math.max(2, px * 0.16), Math.max(2, px * 0.12)]);
        g.strokeRect(lw / 2, lw / 2, px - lw, px - lw);
        return c;
      }
      rr(g, ins + lw / 2, ins + lw / 2, w - lw, w - lw, r);
      g.fillStyle = rgba(color, dark ? 0.13 : 0.16);
      g.fill();
      g.lineWidth = lw;
      g.strokeStyle = rgba(color, dark ? 0.62 : 0.75);
      g.stroke();
      return c;
    }

    if (style === 'pixel') {
      const u = Math.max(1, Math.round(px / 8));
      g.fillStyle = shade(color, -0.62);
      g.fillRect(0, 0, px, px);
      g.fillStyle = color;
      g.fillRect(u, u, px - 2 * u, px - 2 * u);
      g.fillStyle = shade(color, 0.5);
      g.fillRect(u, u, px - 2 * u, u);
      g.fillRect(u, u, u, px - 2 * u);
      g.fillStyle = shade(color, -0.35);
      g.fillRect(u, px - 2 * u, px - 2 * u, u);
      g.fillRect(px - 2 * u, u, u, px - 2 * u);
      g.fillStyle = '#ffffff';
      g.fillRect(2 * u, 2 * u, u, u);
      return c;
    }

    if (style === 'flach') {
      rr(g, ins, ins, w, w, r);
      g.fillStyle = color;
      g.fill();
      g.save();
      rr(g, ins, ins, w, w, r);
      g.clip();
      g.fillStyle = 'rgba(255,255,255,0.16)';
      g.fillRect(ins, ins, w, w * 0.42);
      g.fillStyle = 'rgba(0,0,0,0.12)';
      g.fillRect(ins, px - ins - w * 0.14, w, w * 0.14);
      g.restore();
      return c;
    }

    if (style === 'neon') {
      const pad = px * 0.15, lw = Math.max(1, px * 0.075);
      rr(g, pad, pad, px - 2 * pad, px - 2 * pad, r);
      g.fillStyle = rgba(color, 0.16);
      g.fill();
      g.shadowColor = color;
      g.shadowBlur = px * 0.32;
      g.lineWidth = lw;
      g.strokeStyle = color;
      g.stroke();
      g.stroke();
      g.shadowBlur = 0;
      g.lineWidth = Math.max(1, lw * 0.4);
      g.strokeStyle = 'rgba(255,255,255,0.75)';
      g.stroke();
      return c;
    }

    if (style === 'glas') {
      rr(g, ins, ins, w, w, r);
      const gr = g.createLinearGradient(0, 0, px, px);
      gr.addColorStop(0, rgba(color, 0.75));
      gr.addColorStop(1, rgba(color, 0.38));
      g.fillStyle = gr;
      g.fill();
      g.save();
      rr(g, ins, ins, w, w, r);
      g.clip();
      g.fillStyle = 'rgba(255,255,255,0.28)';
      g.beginPath();
      g.moveTo(ins, ins);
      g.lineTo(ins + w * 0.75, ins);
      g.lineTo(ins, ins + w * 0.75);
      g.closePath();
      g.fill();
      g.restore();
      rr(g, ins + 0.5, ins + 0.5, w - 1, w - 1, r);
      g.lineWidth = Math.max(1, px * 0.05);
      g.strokeStyle = rgba('#ffffff', 0.55);
      g.stroke();
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(ins + w * 0.26, ins + w * 0.24, Math.max(0.8, px * 0.05), 0, Math.PI * 2);
      g.fill();
      return c;
    }

    if (style === 'stein') {
      const base = mix(color, '#7a7268', 0.3);
      rr(g, ins, ins, w, w, r);
      const gr = g.createLinearGradient(0, ins, 0, px - ins);
      gr.addColorStop(0, shade(base, 0.12));
      gr.addColorStop(1, shade(base, -0.22));
      g.fillStyle = gr;
      g.fill();
      g.save();
      rr(g, ins, ins, w, w, r);
      g.clip();
      const rnd = seeded(color + px);
      for (let i = 0; i < px * 1.6; i++) {
        const lt = rnd() < 0.5;
        g.fillStyle = lt ? 'rgba(255,240,220,0.13)' : 'rgba(0,0,0,0.16)';
        const s = Math.max(1, px * (0.03 + rnd() * 0.05));
        g.fillRect(ins + rnd() * w, ins + rnd() * w, s, s);
      }
      // Riss
      g.strokeStyle = 'rgba(0,0,0,0.28)';
      g.lineWidth = Math.max(1, px * 0.025);
      g.beginPath();
      let x = ins + w * (0.25 + rnd() * 0.5), y = ins;
      g.moveTo(x, y);
      for (let k = 0; k < 3; k++) { x += (rnd() - 0.5) * w * 0.3; y += w * (0.12 + rnd() * 0.12); g.lineTo(x, y); }
      g.stroke();
      // gemeißelte Kanten
      const e = Math.max(1, px * 0.09);
      g.fillStyle = 'rgba(255,235,200,0.22)';
      g.fillRect(ins, ins, w, e);
      g.fillRect(ins, ins, e, w);
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.fillRect(ins, px - ins - e, w, e);
      g.fillRect(px - ins - e, ins, e, w);
      g.restore();
      return c;
    }

    // glanz (Standard)
    const body = g.createLinearGradient(0, ins, 0, px - ins);
    body.addColorStop(0, shade(color, 0.2));
    body.addColorStop(0.5, color);
    body.addColorStop(1, shade(color, -0.2));
    rr(g, ins, ins, w, w, r);
    g.fillStyle = body;
    g.fill();
    g.save();
    rr(g, ins, ins, w, w, r);
    g.clip();
    const top = g.createLinearGradient(0, ins, 0, ins + w * 0.5);
    top.addColorStop(0, 'rgba(255,255,255,0.34)');
    top.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = top;
    g.fillRect(ins, ins, w, w * 0.5);
    const bot = g.createLinearGradient(0, px - ins - w * 0.3, 0, px - ins);
    bot.addColorStop(0, 'rgba(0,0,0,0)');
    bot.addColorStop(1, 'rgba(0,0,0,0.22)');
    g.fillStyle = bot;
    g.fillRect(ins, px - ins - w * 0.3, w, w * 0.3);
    g.restore();
    const lw = Math.max(1, px * 0.035);
    rr(g, ins + lw / 2, ins + lw / 2, w - lw, w - lw, r * 0.9);
    g.lineWidth = lw;
    g.strokeStyle = 'rgba(255,255,255,0.16)';
    g.stroke();
    return c;
  };

  // kleines Vorschaubild eines Designs: die echte Szene im Kleinen, davor ein Mini-Feld
  K.drawThemePreview = function (cv, T, split, s0) {
    const W = cv.clientWidth || 160, H = cv.clientHeight || 100;
    K.Scene.thumb(cv, T, W, H);
    const g = cv.getContext('2d');
    const dpr = cv.width / W;
    if (split) { // Automatisch: links Nacht, rechts Hell
      const o = document.createElement('canvas');
      K.Scene.thumb(o, K.activeTheme({ ...s0, theme: 'nacht' }), W, H);
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.beginPath(); g.moveTo(0, 0); g.lineTo(cv.width * 0.62, 0); g.lineTo(cv.width * 0.38, cv.height); g.lineTo(0, cv.height); g.closePath();
      g.clip();
      g.drawImage(o, 0, 0);
      g.restore();
      T = K.activeTheme({ ...s0, theme: 'nacht' });
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const s = Math.max(5, Math.round(H / 9)), bx = 8, bw = s * 5 + 6, bh = s * 3 + 6, by = H - bh - 7;
    K.rr(g, bx, by, bw, bh, s * T.board.radius);
    g.fillStyle = T.board.bg[1];
    g.fill();
    g.lineWidth = Math.min(2, T.board.frameW);
    g.strokeStyle = T.board.frame;
    g.stroke();
    const px = Math.round(s * dpr);
    g.imageSmoothingEnabled = T.blocks !== 'pixel';
    const blk = (t, cells) => {
      const sp = K.makeBlock(T.blocks, T.colors[t], px, null, T.dark);
      for (const [x, y] of cells) g.drawImage(sp, bx + 3 + x * s, by + 3 + y * s, s, s);
    };
    blk('J', [[0, 1], [0, 2], [1, 2], [2, 2]]);
    blk('O', [[3, 1], [4, 1], [3, 2], [4, 2]]);
    blk('T', [[1, 0], [2, 0], [3, 0], [2, 1]]);
  };
})(window);
