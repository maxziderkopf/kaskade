/* KASKADE – Oberfläche: Bildschirme, Anzeigen, Einstellungen, Rekorde, Layout. */
(function (root) {
  'use strict';
  const K = root.K;
  const $ = (id) => document.getElementById(id);
  const S = () => K.Store.settings;

  const fmtInt = (n) => Math.round(n).toLocaleString('de-DE');
  function fmtTime(ms, cs) {
    const t = Math.max(0, ms), m = Math.floor(t / 60000), s = Math.floor(t / 1000) % 60;
    const base = m + ':' + String(s).padStart(2, '0');
    return cs ? base + ',' + String(Math.floor(t / 10) % 100).padStart(2, '0') : base;
  }
  function fmtDur(ms) {
    const min = Math.round(ms / 60000);
    if (min < 1) return Math.round(ms / 1000) + ' s';
    if (min < 60) return min + ' min';
    return Math.floor(min / 60) + ' h ' + (min % 60) + ' min';
  }
  const fmtDate = (ts) => new Date(ts).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' });
  const pps = (r) => (r.time > 0 ? (r.pieces / (r.time / 1000)) : 0).toFixed(2).replace('.', ',');
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  // Hauptwert eines Ergebnisses je Modus
  function mainOf(mode, r) {
    if (!r) return '–';
    if (mode === 'sprint') return fmtTime(r.time, true);
    if (mode === 'practice') return fmtInt(r.lines) + ' Reihen';
    return fmtInt(r.score);
  }

  const SETTINGS = [
    { title: 'Aussehen', items: [
      { k: 'theme', type: 'themes', label: 'Design' },
      { k: 'blockStyle', type: 'seg', wide: true, label: 'Blockform', options: [['auto', 'Passend'], ['glanz', 'Glanz'], ['flach', 'Flach'], ['pixel', 'Pixel'], ['stein', 'Stein'], ['neon', 'Neon'], ['glas', 'Glas']], note: '„Passend“ nimmt die Form, die zum Design gehört.' },
      { k: 'bgMotion', type: 'seg', label: 'Hintergrund', options: [['on', 'Bewegt'], ['still', 'Still'], ['off', 'Aus']] },
      { k: 'colorSafe', type: 'toggle', label: 'Farben für Farbenblinde', note: 'Sieben Farben, die sich auch bei Rot-Grün-Schwäche gut unterscheiden.' },
      { k: 'ghost', type: 'toggle', label: 'Geisterteil (zeigt den Landeplatz)' },
      { k: 'grid', type: 'toggle', label: 'Raster im Feld' },
      { k: 'anim', type: 'toggle', label: 'Animationen' },
      { k: 'shake', type: 'toggle', label: 'Leichtes Wackeln beim Hard Drop' },
    ] },
    { title: 'Steuerung', items: [
      { type: 'action', label: 'Tasten und Controller belegen', id: 'keys', note: 'Jede Aktion frei auf Tastatur oder Controller legen.' },
      { k: 'das', type: 'range', label: 'Verzögerung beim Halten (DAS)', min: 50, max: 300, step: 5, fmt: (v) => v + ' ms', note: 'So lange hältst du ← oder →, bis das Teil von allein weiterläuft.' },
      { k: 'arr', type: 'range', label: 'Wiederholtempo (ARR)', min: 0, max: 100, step: 1, fmt: (v) => (v === 0 ? 'sofort' : v + ' ms'), note: 'Abstand zwischen den Schritten danach. 0 = sofort bis zur Wand.' },
      { k: 'sdf', type: 'range', label: 'Schnell fallen', min: 5, max: 60, step: 1, fmt: (v) => (v >= 60 ? 'sofort' : v + ' Reihen/s') },
      { k: 'pad', type: 'seg', label: 'Tasten am Bildschirm', options: [['auto', 'Auto'], ['on', 'An'], ['off', 'Aus']] },
      { k: 'tapMode', type: 'seg', label: 'Tippen dreht', options: [['cw', 'Immer rechts'], ['sides', 'Je nach Seite']] },
      { k: 'longPress', type: 'toggle', label: 'Lang drücken = Hard Drop' },
      { k: 'flick', type: 'toggle', label: 'Schnell nach unten wischen = Hard Drop' },
      { k: 'swipeSense', type: 'range', label: 'Wisch-Empfindlichkeit', min: 0.6, max: 1.8, step: 0.05, fmt: (v) => Math.round(v * 100) + ' %' },
      { k: 'haptics', type: 'toggle', label: 'Vibration (Android)' },
    ] },
    { title: 'Ton', items: [
      { k: 'soundStyle', type: 'seg', wide: true, label: 'Klangwelt', options: [['auto', 'Passend'], ['modern', 'Modern'], ['chip', '8-Bit'], ['laute', 'Mittelalter'], ['synth', 'Synthwave'], ['ambient', 'Ruhig']], note: 'Musik und Klänge. „Passend“ wechselt mit dem Design.' },
      { k: 'volume', type: 'range', label: 'Lautstärke', min: 0, max: 1, step: 0.05, fmt: (v) => Math.round(v * 100) + ' %' },
      { k: 'music', type: 'toggle', label: 'Hintergrundmusik' },
      { k: 'musicVol', type: 'range', label: 'Musik-Lautstärke', min: 0, max: 1, step: 0.05, fmt: (v) => Math.round(v * 100) + ' %' },
      { k: 'sfx.move', type: 'toggle', label: 'Bewegen' },
      { k: 'sfx.rotate', type: 'toggle', label: 'Drehen und Halten' },
      { k: 'sfx.lock', type: 'toggle', label: 'Ablegen' },
      { k: 'sfx.clear', type: 'toggle', label: 'Reihe entfernt' },
      { k: 'sfx.multi', type: 'toggle', label: 'Mehrere Reihen und T-Spins' },
      { k: 'sfx.level', type: 'toggle', label: 'Levelaufstieg, Countdown, Ziel' },
      { k: 'sfx.over', type: 'toggle', label: 'Game Over' },
    ] },
    { title: 'Daten', items: [
      { type: 'action', label: 'Alle Rekorde und Statistiken löschen', id: 'reset' },
      { type: 'action', label: 'Einstellungen zurücksetzen', id: 'defaults' },
    ] },
  ];

  const getPath = (o, p) => p.split('.').reduce((a, k) => a[k], o);
  function setPath(o, p, v) { const ks = p.split('.'); const last = ks.pop(); ks.reduce((a, k) => a[k], o)[last] = v; }

  const UI = {
    cache: {},
    back: 'menu',
    statMode: 'classic',
    touch: false,

    init(app) {
      this.app = app;
      this.touch = matchMedia('(pointer: coarse)').matches;
      this.buildMenu();
      this.buildSettings();
      for (const b of document.querySelectorAll('[data-go]')) b.addEventListener('click', () => this.open(b.dataset.go));
      for (const b of document.querySelectorAll('[data-back]')) b.addEventListener('click', () => this.goBack());
      $('btnPlay').addEventListener('click', () => app.start(app.mode));
      $('btnPause').addEventListener('click', () => app.togglePause());
      $('btnPauseSide').addEventListener('click', () => app.togglePause());
      $('btnUndoTop').addEventListener('click', () => app.undo());
      $('btnUndoSide').addEventListener('click', () => app.undo());
      $('btnResume').addEventListener('click', () => app.resume());
      $('btnRestart').addEventListener('click', () => app.start(app.mode));
      $('btnQuit').addEventListener('click', () => app.quit());
      $('btnAgain').addEventListener('click', () => app.start(app.mode));
      $('btnMenu').addEventListener('click', () => app.toMenu());
      $('btnTheme').addEventListener('click', () => this.nextTheme());
      window.addEventListener('keydown', (e) => this.captureKey(e), true);
      window.addEventListener('keydown', (e) => this.keys(e));
      $('kbReset').addEventListener('click', () => this.resetKeys());
      const padChange = () => { if (this.isOn('keys')) setTimeout(() => this.renderKeys(), 50); if (this.isOn('help')) this.renderHelp(); };
      window.addEventListener('gamepadconnected', padChange);
      window.addEventListener('gamepaddisconnected', padChange);
      window.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'touch' && !this.touch) { this.touch = true; this.layout(); }
      }, true);
    },

    // ---------- Bildschirme ----------
    show(name) { $('scr' + name[0].toUpperCase() + name.slice(1)).classList.add('on'); this.top = name; },
    hide(name) { $('scr' + name[0].toUpperCase() + name.slice(1)).classList.remove('on'); },
    hideAll() { for (const s of document.querySelectorAll('.screen')) s.classList.remove('on'); },
    isOn(name) { return $('scr' + name[0].toUpperCase() + name.slice(1)).classList.contains('on'); },
    open(name) {
      if (name === 'keys') this.keysFrom = this.isOn('settings') ? 'settings' : this.isOn('help') ? 'help' : null;
      else this.back = this.isOn('pause') ? 'pause' : 'menu';
      this.stopCapture();
      this.hideAll();
      if (name === 'stats') this.renderStats();
      if (name === 'settings') this.syncSettings();
      if (name === 'help') this.renderHelp();
      if (name === 'keys') { this.msg = ''; this.renderKeys(); }
      this.show(name);
      const c = $('scr' + name[0].toUpperCase() + name.slice(1));
      c.scrollTop = 0;
      if (name === 'settings') this.drawThemeCards();
    },
    goBack() {
      if (this.isOn('keys') && this.keysFrom) {
        const from = this.keysFrom;
        this.keysFrom = null;
        this.stopCapture();
        this.hideAll();
        if (from === 'settings') this.syncSettings(); else this.renderHelp();
        this.show(from);
        if (from === 'settings') this.drawThemeCards();
        return;
      }
      this.stopCapture();
      this.hideAll();
      if (this.back === 'pause') this.show('pause');
      else this.showMenu();
    },
    showMenu() {
      this.hideAll();
      this.refreshMenu();
      this.show('menu');
    },

    keys(e) {
      if (this.app.state === 'playing' || this.app.state === 'countdown') return;
      const k = e.key;
      if (this.isOn('confirm')) {
        if (k === 'Escape') { e.preventDefault(); $('cfNo').click(); }
        return;
      }
      if (this.isOn('menu')) {
        const ids = K.MODE_IDS, i = ids.indexOf(this.app.mode);
        if (k === 'ArrowDown' || k === 'ArrowUp') {
          e.preventDefault();
          this.selectMode(ids[(i + (k === 'ArrowDown' ? 1 : ids.length - 1)) % ids.length]);
          $('modes').querySelector('[aria-checked=true]').focus();
        } else if ((k === 'Enter' || k === ' ') && !e.repeat) {
          if (document.activeElement && document.activeElement.closest('.row3, .mode-opts, .themebtn')) return;
          e.preventDefault();
          this.app.start(this.app.mode);
        }
      } else if (this.isOn('over')) {
        if ((k === 'Enter' || k === ' ' || k === 'r' || k === 'R') && !e.repeat && performance.now() - this.overAt > 700) {
          e.preventDefault();
          this.app.start(this.app.mode);
        } else if (k === 'Escape') this.app.toMenu();
      } else if (this.isOn('settings') || this.isOn('stats') || this.isOn('help') || this.isOn('keys')) {
        if (k === 'Escape') { e.preventDefault(); this.goBack(); }
      }
    },

    confirm(title, text, ok) {
      return new Promise((res) => {
        const prev = this.top;
        $('cfTitle').textContent = title;
        $('cfText').textContent = text;
        $('cfOk').textContent = ok;
        this.show('confirm');
        const done = (v) => { this.hide('confirm'); this.top = prev; $('cfOk').onclick = $('cfNo').onclick = null; res(v); };
        $('cfOk').onclick = () => done(true);
        $('cfNo').onclick = () => done(false);
      });
    },

    // ---------- Menü ----------
    buildMenu() {
      const box = $('modes');
      for (const id of K.MODE_IDS) {
        const m = K.MODES[id];
        const b = el('button', 'mode');
        b.type = 'button';
        b.setAttribute('role', 'radio');
        b.dataset.mode = id;
        b.append(el('span', 'dot'));
        const txt = el('span');
        txt.append(el('span', 'nm', m.name), el('span', 'ds', m.desc));
        const pb = el('span', 'pb');
        b.append(txt, pb);
        b.addEventListener('click', () => this.selectMode(id));
        b.addEventListener('dblclick', () => this.app.start(id));
        box.append(b);
      }
    },
    selectMode(id) {
      this.app.mode = id;
      S().mode = id;
      K.Store.saveSettings();
      this.refreshMenu();
    },
    refreshMenu() {
      for (const b of $('modes').children) {
        const id = b.dataset.mode, on = id === this.app.mode;
        b.setAttribute('aria-checked', on);
        b.tabIndex = on ? 0 : -1;
        const best = K.Store.best(id);
        const pb = b.querySelector('.pb');
        pb.textContent = '';
        if (best) {
          pb.append(document.createTextNode(mainOf(id, best)));
          pb.append(el('small', null, id === 'sprint' ? 'Bestzeit' : id === 'practice' ? 'am meisten' : 'Rekord'));
        }
      }
      const o = $('modeOpts');
      o.textContent = '';
      const s = S();
      if (this.app.mode === 'classic') {
        o.append(el('span', null, 'Startlevel'), this.seg([1, 5, 10, 15].map((v) => [v, String(v)]), s.startLevel, (v) => { s.startLevel = +v; K.Store.saveSettings(); }));
      } else if (this.app.mode === 'practice') {
        o.append(el('span', null, 'Fallen'), this.seg([['off', 'Aus'], ['slow', 'Langsam'], ['normal', 'Normal']], s.practiceGravity, (v) => { s.practiceGravity = v; K.Store.saveSettings(); }));
      }
      $('menuHint').style.display = this.touch ? 'none' : '';
      if (this.isOn('stats')) this.renderStats();
    },
    seg(options, value, onChange) {
      const d = el('div', 'seg');
      for (const [v, label] of options) {
        const b = el('button', null, label);
        b.type = 'button';
        b.setAttribute('aria-pressed', String(v) === String(value));
        b.addEventListener('click', () => {
          for (const x of d.children) x.setAttribute('aria-pressed', x === b);
          onChange(v);
        });
        d.append(b);
      }
      return d;
    },

    // ---------- Einstellungen ----------
    buildSettings() {
      const body = $('settingsBody');
      this.ctrls = [];
      for (const sec of SETTINGS) {
        const box = el('section', 'set');
        box.append(el('h3', null, sec.title));
        for (const it of sec.items) {
          const row = el('div', 'srow');
          const id = 'set-' + (it.k || it.id).replace('.', '-');
          if (it.type === 'range') {
            row.classList.add('range');
            const lab = el('label', null, it.label);
            lab.htmlFor = id;
            const val = el('span', 'val');
            const inp = el('input');
            Object.assign(inp, { type: 'range', id, min: it.min, max: it.max, step: it.step });
            const upd = () => { val.textContent = it.fmt(+inp.value); inp.style.setProperty('--fill', ((inp.value - it.min) / (it.max - it.min)) * 100 + '%'); };
            inp.addEventListener('input', () => { setPath(S(), it.k, +inp.value); upd(); this.changed(it.k); });
            row.append(lab, val, inp);
            this.ctrls.push(() => { inp.value = getPath(S(), it.k); upd(); });
          } else if (it.type === 'toggle') {
            const lab = el('span', 'lb', it.label);
            lab.id = id + '-l';
            const t = el('button', 'tog');
            t.type = 'button';
            t.id = id;
            t.setAttribute('role', 'switch');
            t.setAttribute('aria-labelledby', lab.id);
            t.addEventListener('click', () => { const v = !getPath(S(), it.k); setPath(S(), it.k, v); t.setAttribute('aria-checked', v); this.changed(it.k); });
            row.append(lab, t);
            this.ctrls.push(() => t.setAttribute('aria-checked', !!getPath(S(), it.k)));
          } else if (it.type === 'themes') {
            row.classList.add('stack');
            const grid = el('div', 'themes');
            grid.setAttribute('role', 'radiogroup');
            grid.setAttribute('aria-label', it.label);
            this.themeCards = ['auto', ...K.THEME_IDS].map((tid) => {
              const info = tid === 'auto' ? K.THEME_AUTO : K.THEMES[tid];
              const b = el('button', 'tcard');
              b.type = 'button';
              b.setAttribute('role', 'radio');
              b.dataset.theme = tid;
              const nm = el('span', 'tn', info.name);
              nm.style.font = info.font;
              b.append(el('canvas'), nm, el('span', 'td', info.desc));
              b.addEventListener('click', () => { S().theme = tid; this.changed('theme'); this.syncThemeCards(); });
              grid.append(b);
              return b;
            });
            row.append(el('span', 'lb', it.label), grid);
            this.ctrls.push(() => this.syncThemeCards());
          } else if (it.type === 'seg') {
            if (it.wide) row.classList.add('stack');
            const lab = el('span', 'lb', it.label);
            const holder = el('div');
            row.append(lab, holder);
            this.ctrls.push(() => {
              holder.textContent = '';
              holder.append(this.seg(it.options, getPath(S(), it.k), (v) => { setPath(S(), it.k, v); this.changed(it.k); }));
            });
          } else if (it.type === 'action') {
            const b = el('button', 'btn', it.label);
            b.type = 'button';
            b.id = id;
            b.addEventListener('click', () => this.action(it.id));
            row.append(b);
          }
          if (it.note) row.append(el('span', 'note', it.note));
          box.append(row);
        }
        body.append(box);
      }
    },
    syncSettings() { for (const f of this.ctrls) f(); },
    changed(k) {
      K.Store.saveSettings();
      this.app.applySettings(k);
      if (k === 'blockStyle' || k === 'colorSafe') this.drawThemeCards();
    },
    syncThemeCards() {
      const cur = S().theme;
      for (const b of this.themeCards || []) {
        const on = b.dataset.theme === cur;
        b.setAttribute('aria-checked', on);
        b.tabIndex = on ? 0 : -1;
      }
    },
    // Vorschaubilder: echte Szene im Kleinen (nur wenn die Seite sichtbar ist, sonst fehlen die Maße)
    drawThemeCards() {
      if (!this.isOn('settings')) return;
      const s = S();
      for (const b of this.themeCards || []) {
        const tid = b.dataset.theme, auto = tid === 'auto';
        K.drawThemePreview(b.querySelector('canvas'), K.activeTheme({ ...s, theme: auto ? 'hell' : tid }), auto, s);
      }
    },

    // ---------- Design ----------
    applyTheme(T) {
      this.drawLogo(T);
      $('themeName').textContent = T.name;
      $('btnTheme').title = 'Design wechseln (jetzt: ' + T.name + (S().theme === 'auto' ? ', automatisch' : '') + ')';
      this.setGlow(this.app.game ? this.app.game.level : 1);
      this.syncThemeCards();
    },
    nextTheme() {
      const ids = K.THEME_IDS, cur = K.activeTheme(S()).id;
      S().theme = ids[(ids.indexOf(cur) + 1) % ids.length];
      this.changed('theme');
    },
    drawLogo(T) {
      const cv = $('cvLogo'), size = cv.clientWidth || 54, dpr = Math.min(window.devicePixelRatio || 1, 3);
      cv.width = cv.height = Math.round(size * dpr);
      const g = cv.getContext('2d'), c = cv.width / 3, px = Math.floor(c);
      g.clearRect(0, 0, cv.width, cv.height);
      g.imageSmoothingEnabled = T.blocks !== 'pixel';
      for (const [t, x, y] of [['I', 0, 0], ['O', 1, 0], ['S', 1, 1], ['Z', 2, 1], ['T', 2, 2]]) {
        g.drawImage(K.makeBlock(T.blocks, T.colors[t], px, null, T.dark), Math.round(x * c), Math.round(y * c), px, px);
      }
    },
    async action(id) {
      if (id === 'keys') { this.open('keys'); return; }
      if (id === 'reset') {
        const ok = await this.confirm('Alles löschen?', 'Alle Rekorde und Statistiken aller Modi werden gelöscht. Das lässt sich nicht rückgängig machen.', 'Löschen');
        if (ok) { K.Store.resetAll(); this.refreshMenu(); }
      } else if (id === 'defaults') {
        const ok = await this.confirm('Zurücksetzen?', 'Alle Einstellungen gehen auf die Grundwerte zurück. Rekorde bleiben.', 'Zurücksetzen');
        if (ok) {
          const mode = S().mode;
          K.Store.settings = JSON.parse(JSON.stringify(K.DEFAULTS));
          K.Store.settings.mode = mode;
          K.Store.saveSettings();
          this.syncSettings();
          this.app.applySettings();
          this.keyHints();
        }
      }
    },

    // ---------- Tastenbelegung ----------
    kbKind: 'key',
    cap: null, // gerade belegt: { kind, act, slot }
    msg: '',
    brand() { const p = this.app.input && this.app.input.pad; return p ? p.brand : 'xbox'; },
    bindName(kind, code) { return kind === 'key' ? K.keyName(code) : K.padName(code, this.brand()); },
    binds(kind) { return kind === 'key' ? S().keys : S().padKeys; },

    renderKeys() {
      const kind = this.kbKind;
      const tabs = $('kbTabs');
      tabs.textContent = '';
      tabs.append(this.seg([['key', 'Tastatur'], ['pad', 'Controller']], kind, (v) => { this.stopCapture(); this.kbKind = v; this.msg = ''; this.renderKeys(); }));
      const p = this.app.input && this.app.input.pad;
      const st = $('kbStatus');
      st.textContent = kind === 'key' ? '' : p ? 'Erkannt: ' + K.BRAND_NAME[p.brand] : 'Kein Controller erkannt. Anschließen und einen Knopf drücken.';
      st.classList.toggle('ok', !!(kind === 'pad' && p));
      const m = $('kbMsg');
      m.textContent = this.msg || (this.cap
        ? (kind === 'key' ? 'Drück jetzt die neue Taste. Esc bricht ab.' : 'Drück jetzt den neuen Knopf am Controller. Esc bricht ab.')
        : 'Tippe auf ein Feld und drück dann die neue Taste. × nimmt eine Taste weg.' + (kind === 'key' ? ' Esc pausiert immer.' : ''));
      m.classList.toggle('warn', !!this.msg);
      const list = $('kbList');
      list.textContent = '';
      const binds = this.binds(kind);
      for (const [act, label] of K.ACTIONS) {
        const row = el('div', 'kbrow');
        row.append(el('span', 'lb', label));
        const slots = el('div', 'kslots');
        if (kind === 'key' && act === 'pause') {
          const fx = el('span', 'kchip fixed');
          const k = el('span', 'kkey', 'Esc');
          k.title = 'Fest: Esc pausiert immer';
          fx.append(k);
          slots.append(fx);
        }
        const codes = binds[act] || [];
        const n = Math.min(K.SLOTS, codes.length + 1);
        for (let i = 0; i < n; i++) {
          const code = codes[i];
          const waiting = this.cap && this.cap.act === act && this.cap.slot === i;
          const chip = el('span', 'kchip' + (code ? '' : ' kadd') + (waiting ? ' wait' : ''));
          const b = el('button', 'kkey', waiting ? (kind === 'key' ? 'Taste …' : 'Knopf …') : code ? this.bindName(kind, code) : '+');
          b.type = 'button';
          b.setAttribute('aria-label', label + ': ' + (code ? this.bindName(kind, code) + ' ändern' : 'Taste hinzufügen'));
          b.addEventListener('click', () => {
            if (waiting) { this.stopCapture(); this.renderKeys(); return; }
            this.startCapture(kind, act, i);
          });
          chip.append(b);
          if (code && !waiting) {
            const x = el('button', 'kx', '×');
            x.type = 'button';
            x.setAttribute('aria-label', this.bindName(kind, code) + ' bei „' + label + '“ entfernen');
            x.addEventListener('click', () => {
              this.stopCapture();
              binds[act] = binds[act].filter((c) => c !== code);
              this.msg = '';
              this.keysChanged();
            });
            chip.append(x);
          }
          slots.append(chip);
        }
        row.append(slots);
        list.append(row);
      }
    },

    startCapture(kind, act, slot) {
      this.stopCapture();
      this.cap = { kind, act, slot };
      this.msg = '';
      if (kind === 'pad') this.app.input.onPadCapture = (code) => this.assign(code);
      this.renderKeys();
    },
    stopCapture() {
      this.cap = null;
      if (this.app && this.app.input) this.app.input.onPadCapture = null;
    },
    // Tastatur beim Belegen: die Taste abfangen, bevor das Spiel oder die Menüs sie sehen
    captureKey(e) {
      if (!this.cap || this.cap.kind !== 'key') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat) return;
      if (!e.code || K.FIXED_KEYS.includes(e.code)) { this.stopCapture(); this.renderKeys(); return; }
      this.assign(e.code);
    },
    assign(code) {
      const { kind, act, slot } = this.cap;
      this.stopCapture();
      const binds = this.binds(kind);
      const name = this.bindName(kind, code);
      const other = K.actionFor(binds, code);
      this.msg = '';
      if (other && other !== act) {
        binds[other] = binds[other].filter((c) => c !== code);
        this.msg = '„' + name + '“ war vorher bei „' + K.ACTION_NAME[other] + '“ und ist dort jetzt weg.';
      }
      const list = binds[act].slice();
      const at = Math.min(slot, list.length);
      list[at] = code;
      binds[act] = list.filter((c, i) => c && (c !== code || i === at)).slice(0, K.SLOTS);
      this.keysChanged();
    },
    keysChanged() {
      K.Store.saveSettings();
      this.app.input.releaseAll();
      this.renderKeys();
      this.keyHints();
    },
    async resetKeys() {
      this.stopCapture();
      const kind = this.kbKind;
      const ok = await this.confirm('Standard wiederherstellen?', kind === 'key' ? 'Alle Tasten der Tastatur gehen auf die Grundbelegung zurück.' : 'Alle Knöpfe des Controllers gehen auf die Grundbelegung zurück.', 'Wiederherstellen');
      if (!ok) return;
      if (kind === 'key') S().keys = K.copyBinds(K.KEY_DEFAULTS);
      else S().padKeys = K.copyBinds(K.PAD_DEFAULTS);
      this.msg = '';
      this.keysChanged();
    },
    // Tasten-Hinweise neben den Knöpfen (z. B. „Rückgängig U“)
    keyHints() {
      const u = S().keys.undo[0];
      $('kbdUndo').textContent = u ? K.keyName(u) : '–';
      $('kbdUndo').hidden = !u;
    },
    // Hilfe-Seite: aktuelle Belegung anzeigen
    renderHelp() {
      const fill = (id, kind) => {
        const dl = $(id);
        dl.textContent = '';
        const binds = this.binds(kind);
        for (const [act, label] of K.ACTIONS) {
          const codes = (binds[act] || []).slice();
          if (kind === 'key' && act === 'pause') codes.unshift('Escape');
          const dt = el('dt');
          if (!codes.length) dt.append(el('span', 'none', '–'));
          for (const c of codes) dt.append(el('kbd', null, this.bindName(kind, c)), ' ');
          dl.append(dt, el('dd', null, label));
        }
      };
      fill('helpKeys', 'key');
      fill('helpPad', 'pad');
      const p = this.app.input && this.app.input.pad;
      $('helpPadName').textContent = p ? K.BRAND_NAME[p.brand] : 'Controller';
    },
    // Menüs mit dem Controller: Kreuz/Stick wählt, A oder Start bestätigt, B geht zurück
    padNav(code, act) {
      const up = code === 'b12' || code === 'a1-', down = code === 'b13' || code === 'a1+';
      const ok = code === 'b0' || code === 'b9', back = code === 'b1';
      if (this.isOn('confirm')) {
        if (back) $('cfNo').click();
        else if (ok) $('cfOk').click();
      } else if (this.isOn('pause')) {
        if (ok || act === 'pause') this.app.resume();
      } else if (this.isOn('over')) {
        if (ok && performance.now() - this.overAt > 700) this.app.start(this.app.mode);
        else if (back) this.app.toMenu();
      } else if (this.isOn('menu')) {
        const ids = K.MODE_IDS, i = ids.indexOf(this.app.mode);
        if (up || down) this.selectMode(ids[(i + (down ? 1 : ids.length - 1)) % ids.length]);
        else if (ok) this.app.start(this.app.mode);
      } else if (back && (this.isOn('settings') || this.isOn('stats') || this.isOn('help') || this.isOn('keys'))) {
        this.goBack();
      }
    },

    // ---------- Rekorde ----------
    renderStats() {
      const tabs = $('statTabs');
      tabs.textContent = '';
      tabs.append(...this.seg(K.MODE_IDS.map((m) => [m, K.MODES[m].name]), this.statMode, (v) => { this.statMode = v; this.renderStats(); }).children);
      const mode = this.statMode, t = K.Store.totals(mode), best = K.Store.best(mode);
      const sum = $('statSum');
      sum.textContent = '';
      const add = (label, value) => { const d = el('div'); d.append(el('span', null, label), el('b', null, value)); sum.append(d); };
      add(mode === 'sprint' ? 'Bestzeit' : mode === 'practice' ? 'Meiste Reihen' : 'Rekord', mainOf(mode, best));
      add('Spiele', fmtInt(t.games));
      add('Reihen gesamt', fmtInt(t.lines));
      add('Spielzeit', fmtDur(t.time));
      const top = K.Store.rec.modes[mode].top;
      const table = $('statTable');
      table.textContent = '';
      $('statEmpty').style.display = top.length ? 'none' : '';
      if (top.length) {
        const cols = mode === 'sprint'
          ? [['#', (r, i) => i + 1], ['Zeit', (r) => fmtTime(r.time, true)], ['Teile/s', pps], ['Punkte', (r) => fmtInt(r.score)], ['Datum', (r) => fmtDate(r.date)]]
          : [['#', (r, i) => i + 1], [mode === 'practice' ? 'Reihen' : 'Punkte', (r) => (mode === 'practice' ? fmtInt(r.lines) : fmtInt(r.score))], [mode === 'practice' ? 'Punkte' : 'Reihen', (r) => (mode === 'practice' ? fmtInt(r.score) : fmtInt(r.lines))], ['Level', (r) => r.level], ['Datum', (r) => fmtDate(r.date)]];
        const head = el('tr');
        for (const [h] of cols) head.append(el('th', null, h));
        const thead = el('thead');
        thead.append(head);
        const tb = el('tbody');
        top.forEach((r, i) => {
          const tr = el('tr', r.id && r.id === this.app.lastId ? 'me' : null);
          for (const [, f] of cols) tr.append(el('td', null, String(f(r, i))));
          tb.append(tr);
        });
        table.append(thead, tb);
      }
      $('syncHint').textContent = K.Store.ref ? 'Rekorde werden mit deinem Konto abgeglichen, auf Handy und PC gleich.' : 'Rekorde werden in diesem Browser gespeichert.';
    },

    // ---------- Spiel ----------
    prepareGame(game) {
      const g = $('game');
      g.classList.toggle('practice', game.mode === 'practice');
      this.cache = {};
      const best = K.Store.best(game.mode);
      $('sBestLbl').textContent = game.mode === 'sprint' ? 'Bestzeit' : game.mode === 'practice' ? 'Meiste Reihen' : 'Rekord';
      $('sBest').textContent = mainOf(game.mode, best);
      const tl = game.mode === 'ultra' ? 'Rest' : 'Zeit';
      $('tTimeLbl').textContent = tl;
      $('sTimeLbl').textContent = tl;
      const ll = game.mode === 'sprint' ? 'von 40' : 'Reihen';
      $('tLinesLbl').textContent = ll;
      $('sLinesLbl').textContent = game.mode === 'sprint' ? 'Reihen von 40' : 'Reihen';
      $('callouts').textContent = '';
      this.setGlow(game.level);
    },
    setText(id, v) {
      if (this.cache[id] === v) return;
      this.cache[id] = v;
      $(id).textContent = v;
    },
    hud(game) {
      if (!game) return;
      const sc = fmtInt(game.score);
      const tm = game.mode === 'ultra' ? fmtTime(game.cfg.timeLimit - game.time + 999) : game.mode === 'sprint' ? fmtTime(game.time, true) : fmtTime(game.time);
      this.setText('tScore', sc); this.setText('sScore', sc);
      this.setText('tLevel', String(game.level)); this.setText('sLevel', String(game.level));
      this.setText('tLines', String(game.lines)); this.setText('sLines', String(game.lines));
      this.setText('tTime', tm); this.setText('sTime', tm);
      this.setText('sPps', pps(game));
      const goal = $('goal');
      if (game.mode === 'sprint') {
        const left = Math.max(0, 40 - game.lines);
        this.setText('goal', 'noch ' + left + (left === 1 ? ' Reihe' : ' Reihen'));
        goal.classList.add('on');
        goal.classList.toggle('hot', left <= 5);
      } else if (game.mode === 'ultra' && game.cfg.timeLimit - game.time < 10000 && game.status === 'playing') {
        this.setText('goal', 'noch ' + Math.ceil((game.cfg.timeLimit - game.time) / 1000) + ' s');
        goal.classList.add('on', 'hot');
      } else goal.classList.remove('on', 'hot');
    },
    setGlow(level) {
      const G = (K.T || K.THEMES.nacht).glow;
      document.documentElement.style.setProperty('--glow', G[(level - 1) % G.length]);
    },
    callout(e) {
      const box = $('callouts');
      const d = el('div', 'co');
      if (e.kind === 'level') {
        d.classList.add('lvl');
        d.textContent = 'Level ' + e.level;
      } else if (e.kind === 'text') {
        d.textContent = e.text;
        d.style.fontSize = '0.8em';
      } else {
        const strong = e.n >= 2 || e.tspin || e.b2b || e.pc;
        if (e.pc) d.classList.add('pc');
        d.textContent = e.pc ? 'ALL CLEAR' : strong ? e.label : '';
        const extra = [];
        if (e.pc && e.label) extra.push(e.label);
        if (e.b2b) extra.push('B2B ×' + e.b2bCount);
        if (e.combo > 0) extra.push('COMBO ' + e.combo);
        if (extra.length) d.append(el('span', 'l2', extra.join(' · ')));
        if (e.points) d.append(el('span', 'pts', '+' + fmtInt(e.points)));
      }
      box.append(d);
      while (box.children.length > 3) box.firstChild.remove();
      setTimeout(() => d.remove(), 1300);
    },
    levelUp(level) {
      this.setGlow(level);
      const b = $('boardWrap');
      b.classList.remove('pulse');
      void b.offsetWidth;
      b.classList.add('pulse');
      this.callout({ kind: 'level', level });
    },
    count(text, ttl) {
      const c = $('count');
      c.textContent = '';
      clearTimeout(this.countTimer);
      if (text == null) return;
      c.append(el('span', null, text));
      if (ttl) this.countTimer = setTimeout(() => (c.textContent = ''), ttl);
    },
    ring(x, y, ms) {
      const r = $('ring');
      r.classList.remove('on');
      if (x == null) return;
      r.style.left = x + 'px';
      r.style.top = y + 'px';
      r.style.setProperty('--dur', ms + 'ms');
      void r.offsetWidth;
      r.classList.add('on');
    },
    pauseInfo(game) {
      $('pauseInfo').textContent = K.MODES[game.mode].name + ' · Level ' + game.level + ' · ' + fmtTime(game.time) + ' gespielt';
    },

    over(game, r, info) {
      const mode = game.mode, won = game.status === 'won';
      let title = 'Game Over';
      if (mode === 'sprint') title = won ? 'Geschafft!' : 'Nicht geschafft';
      else if (mode === 'ultra' && won) title = 'Zeit um!';
      else if (mode === 'practice') title = 'Runde beendet';
      $('oTitle').textContent = title;
      $('oSub').textContent = K.MODES[mode].name + (mode === 'classic' && game.startLevel > 1 ? ' ab Level ' + game.startLevel : '');
      if (mode === 'sprint' && !won) {
        $('oMain').textContent = game.lines + ' / 40';
        $('oMainLbl').textContent = 'Reihen';
      } else if (mode === 'sprint') {
        $('oMain').textContent = fmtTime(r.time, true);
        $('oMainLbl').textContent = 'Zeit für 40 Reihen';
      } else if (mode === 'practice') {
        $('oMain').textContent = fmtInt(r.lines);
        $('oMainLbl').textContent = 'Reihen';
      } else {
        $('oMain').textContent = fmtInt(r.score);
        $('oMainLbl').textContent = 'Punkte';
      }
      const badge = $('oBadge');
      badge.classList.remove('on');
      if (info.isBest) { badge.textContent = 'Neuer Rekord!'; badge.classList.add('on'); }
      else if (info.rank > 0) { badge.textContent = 'Platz ' + (info.rank + 1) + ' deiner Bestenliste'; badge.classList.add('on'); }
      const grid = $('oGrid');
      grid.textContent = '';
      const items = [
        ['Level', String(r.level)], ['Reihen', fmtInt(r.lines)], ['Zeit', fmtTime(r.time, mode === 'sprint')],
        ['Teile pro s', pps(r)], ['Quads', String(r.quads)], ['T-Spins', String(r.tspins)],
      ];
      if (mode === 'sprint') items[0] = ['Punkte', fmtInt(r.score)];
      for (const [k, v] of items) { const d = el('div'); d.append(el('dt', null, k), el('dd', null, v)); grid.append(d); }
      const prev = info.prev;
      $('oPB').textContent = info.isBest
        ? (prev ? 'Alter Rekord: ' + mainOf(mode, prev) : 'Dein erster Eintrag in diesem Modus.')
        : 'Persönlicher Rekord: ' + mainOf(mode, K.Store.best(mode));
      this.hideAll();
      this.show('over');
      this.overAt = performance.now();
      $('btnAgain').focus({ preventScroll: true });
    },

    // ---------- Größen ----------
    layout() {
      const s = S(), game = $('game'), stage = $('stage');
      const touch = s.pad === 'on' || (s.pad === 'auto' && this.touch);
      game.classList.toggle('touch', touch);
      const narrow = innerWidth < 720 || innerWidth / innerHeight < 0.9;
      game.classList.toggle('narrow', narrow);
      const W = stage.clientWidth, H = stage.clientHeight;
      let cell, mini, side;
      // Handy: Halten und Vorschau teilen sich eine Spalte rechts, das Feld wird größer
      const holdBox = $('cvHold').parentElement;
      const target = narrow ? document.querySelector('.side.right') : document.querySelector('.side.left');
      if (holdBox.parentElement !== target) target.prepend(holdBox);
      if (narrow) {
        cell = Math.floor(Math.min((W - 22) / 12.35, H / 21.6));
        cell = Math.max(10, Math.min(cell, 46));
        mini = Math.max(8, Math.round(cell * 0.42));
        side = Math.round(mini * 4.6 + 10);
      } else {
        side = Math.max(150, Math.min(210, Math.round(W * 0.17)));
        cell = Math.floor(Math.min((W - 2 * side - 40) / 10.4, (H - 6) / 21.6, 42));
        cell = Math.max(12, cell);
        mini = Math.max(12, Math.min(22, Math.round(cell * 0.6)));
      }
      document.documentElement.style.setProperty('--cell', cell + 'px');
      document.documentElement.style.setProperty('--side', side + 'px');
      this.app.r.resize(cell, mini);
    },
  };

  K.UI = UI;
  K.fmt = { fmtInt, fmtTime };
})(window);
