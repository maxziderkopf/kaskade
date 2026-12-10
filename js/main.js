/* KASKADE – Ablauf: verbindet Spiellogik, Steuerung, Darstellung, Ton und Oberfläche. */
(function () {
  'use strict';
  const K = window.K;
  const $ = (id) => document.getElementById(id);
  const S = () => K.Store.settings;
  const UI = K.UI;

  const App = {
    state: 'menu', // menu | countdown | playing | paused | over
    mode: 'classic',
    game: null,
    demo: null,
    last: 0,

    init() {
      K.Store.load();
      if (/[?&]stumm\b/.test(location.search)) { K.Audio.muted = true; document.documentElement.classList.add('test'); } // Tests: stumm, ohne CSS-Animation
      this.mode = S().mode in K.MODES ? S().mode : 'classic';
      K.Audio.S = S;
      this.appEl = $('app');
      this.r = new K.Renderer($('cvBoard'), $('cvHold'), $('cvNext'));
      K.Scene.init($('bg'));
      UI.init(this);
      this.input = new K.Input(this.handlers(), S);
      this.input.bindPad($('pad'));
      this.input.bindTouch($('stage'), () => this.r.cell);
      this.input.onPadNav = (code, act) => UI.padNav(code, act);
      UI.keyHints();
      this.applySettings();

      let rz = 0;
      const relayout = () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { UI.layout(); K.Scene.resize(); }); };
      window.addEventListener('resize', relayout);
      if (window.visualViewport) window.visualViewport.addEventListener('resize', relayout);
      document.addEventListener('visibilitychange', () => { if (document.hidden) this.autoPause(); });
      window.addEventListener('blur', () => this.autoPause());
      const wake = () => { K.Audio.unlock(); K.Audio.setMusicWanted(true); };
      window.addEventListener('pointerdown', wake, true);
      window.addEventListener('keydown', wake, true);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
      if (window.matchMedia) {
        const mq = matchMedia('(prefers-color-scheme: light)');
        const follow = () => { if (S().theme === 'auto') this.applySettings('theme'); };
        if (mq.addEventListener) mq.addEventListener('change', follow); else if (mq.addListener) mq.addListener(follow);
      }

      // Handy-App: Offline-Speicher nur auf einer echten https-Seite (nicht auf claude.ai, nicht als Datei)
      if ('serviceWorker' in navigator && location.protocol === 'https:' && window.top === window && document.querySelector('link[rel=manifest]')) {
        navigator.serviceWorker.register('sw.js').catch(() => {});
      }

      K.Store.onChange = () => UI.refreshMenu();
      K.Store.initSync();

      const hot = window.claude && window.claude.hot;
      if (hot && hot.snapshot) hot.snapshot(() => this.snapshot());
      const boot = (data) => {
        this.boot(data || {});
        requestAnimationFrame((t) => this.frame(t));
      };
      if (hot && hot.ready) hot.ready(boot);
      else boot(hot && hot.data);
    },

    boot(data) {
      if (data.game && data.game.status === 'playing') {
        try {
          this.game = K.Game.restore(data.game);
          this.mode = this.game.mode;
          this.game.softInterval = this.softInterval();
          this.r.attach(this.game);
          UI.prepareGame(this.game);
          this.state = 'paused';
          UI.pauseInfo(this.game);
          UI.hideAll();
          UI.show('pause');
          return;
        } catch (e) { console.warn('Kaskade: Spielstand nicht lesbar', e); }
      }
      this.toMenu();
    },

    snapshot() {
      const live = this.game && this.game.status === 'playing' && ['playing', 'paused', 'countdown'].includes(this.state);
      return { game: live ? this.game.serialize() : null };
    },

    softInterval() {
      const v = S().sdf;
      return v >= 60 ? 0.5 : 1000 / v;
    },

    applySettings() {
      const s = S();
      // Design: Farben, Schriften, Blockform, Hintergrund, Klangwelt
      const T = K.activeTheme(s);
      const tk = T.id + '|' + T.blocks + '|' + s.colorSafe;
      if (tk !== this.themeKey) {
        this.themeKey = tk;
        K.T = T;
        document.documentElement.dataset.theme = T.id;
        const meta = document.querySelector('meta[name=theme-color]');
        if (meta) meta.content = T.bg;
        this.r.setTheme(T);
        UI.applyTheme(T);
      }
      K.Scene.set(T, s.bgMotion);
      const SOUND = { modern: ['modern', 'modern'], chip: ['chip', 'chip'], laute: ['laute', 'holz'], synth: ['synth', 'modern'], ambient: ['ambient', 'modern'] };
      K.Audio.setStyle(...(SOUND[s.soundStyle] || [T.music, T.sfx]));
      Object.assign(this.r.opts, { ghost: s.ghost, grid: s.grid, anim: s.anim, shake: s.shake });
      if (this.game) this.game.softInterval = this.softInterval();
      K.Audio.apply();
      if (!s.music) K.Audio.stopMusic();
      UI.layout();
    },

    // ---------- Eingaben ----------
    handlers() {
      const live = () => this.state === 'playing' && this.game && this.game.status === 'playing';
      const run = (f) => { if (live()) { f(this.game); this.flush(); } };
      return {
        active: () => this.state === 'playing' || this.state === 'countdown',
        shift: (d, n) => run((g) => g.shift(d, n)),
        rotate: (d) => run((g) => g.rotate(d)),
        soft: (on) => { if (this.game) { this.game.setSoftDrop(on && live()); this.flush(); } },
        drop: (n) => run((g) => g.dropBy(n)),
        hard: () => run((g) => g.hardDrop()),
        hold: () => run((g) => g.holdPiece()),
        undo: () => this.undo(),
        pause: () => this.togglePause(),
        restart: () => {
          if (this.mode !== 'classic' && ['playing', 'countdown', 'paused'].includes(this.state)) this.start(this.mode);
        },
        haptic: (ms) => {
          const ok = S().haptics && UI.touch && navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive);
          if (ok) { try { navigator.vibrate(ms); } catch (_) { /* nicht erlaubt */ } }
        },
        ring: (x, y, ms) => UI.ring(x, y, ms),
      };
    },

    undo() {
      if (this.mode !== 'practice' || !this.game) return;
      if (this.state !== 'playing') return;
      this.game.undo();
      this.flush();
    },

    // Ereignisse des Spiels verarbeiten (sofort nach jeder Eingabe und einmal pro Bild)
    flush(now = performance.now()) {
      const g = this.game;
      if (!g) return;
      const evs = g.drain();
      if (!evs.length) return;
      const A = K.Audio;
      let hard = false;
      for (const e of evs) {
        switch (e.t) {
          case 'move': A.play('move'); break;
          case 'rotate': A.play('rotate'); break;
          case 'soft': A.play('soft'); break;
          case 'hold': A.play('hold'); break;
          case 'hard': hard = true; A.play('hard'); break;
          case 'lock':
            if (!hard) A.play('lock');
            this.handlers().haptic(hard ? 12 : 6);
            break;
          case 'clear':
            if (e.n) A.play(e.n >= 2 || e.tspin ? 'multi' : 'clear', { n: e.n, combo: e.combo, tspin: e.tspin });
            else A.play('rotate');
            if (e.pc) A.play('pc');
            UI.callout(e);
            break;
          case 'level':
            A.play('level');
            A.setIntensity(e.level);
            UI.levelUp(e.level);
            break;
          case 'over': A.play('over'); break;
          case 'finish': A.play('finish'); break;
          case 'reset': UI.callout({ kind: 'text', text: 'Feld geleert' }); break;
          case 'undo': A.play('hold'); break;
        }
      }
      this.r.onEvents(evs, now);
      if (this.state === 'playing' && g.status !== 'playing') this.end();
    },

    // ---------- Ablauf ----------
    start(mode) {
      const s = S();
      this.mode = mode;
      s.mode = mode;
      K.Store.saveSettings();
      const opts = { mode, softInterval: this.softInterval() };
      if (mode === 'classic') opts.startLevel = s.startLevel;
      if (mode === 'practice') {
        opts.gravity = s.practiceGravity === 'off' ? K.NEVER : s.practiceGravity === 'slow' ? 2000 : null;
        opts.lockDelay = s.practiceGravity === 'off' ? K.NEVER : 1000;
      }
      this.game = new K.Game(opts).start();
      this.game.drain();
      this.r.attach(this.game);
      this.input.releaseAll();
      UI.prepareGame(this.game);
      UI.hideAll();
      K.Audio.setIntensity(this.game.level);
      this.countdown(['3', '2', '1'], 360);
    },

    countdown(steps, ms) {
      this.state = 'countdown';
      this.cd = { steps, i: 0, ms, next: performance.now() };
    },
    tickCountdown(now) {
      const cd = this.cd;
      if (now < cd.next) return;
      if (cd.i < cd.steps.length) {
        UI.count(cd.steps[cd.i]);
        K.Audio.play('tick');
        cd.i++;
        cd.next += cd.ms;
      } else {
        UI.count('Los!', 420);
        K.Audio.play('go');
        this.state = 'playing';
        this.last = now;
      }
    },

    togglePause() {
      if (this.state === 'playing' || this.state === 'countdown') this.pause();
      else if (this.state === 'paused' && UI.isOn('pause')) this.resume();
    },
    pause() {
      if (!this.game) return;
      this.state = 'paused';
      this.input.releaseAll();
      this.game.setSoftDrop(false);
      UI.count(null);
      UI.ring(null);
      UI.pauseInfo(this.game);
      UI.hideAll();
      UI.show('pause');
    },
    autoPause() {
      if (this.state === 'playing' || this.state === 'countdown') this.pause();
    },
    resume() {
      if (this.state !== 'paused') return;
      UI.hideAll();
      this.countdown(['3', '2', '1'], 260);
    },

    result(g) {
      return {
        date: Date.now(), score: g.score, lines: g.lines, level: g.level, time: Math.round(g.time),
        pieces: g.pieces, quads: g.quads, tspins: g.tspins, maxCombo: Math.max(0, g.maxCombo),
      };
    },

    end() {
      const g = this.game;
      this.state = 'over';
      this.input.releaseAll();
      const won = g.status === 'won';
      const r = this.result(g);
      const ranked = this.mode === 'sprint' ? won : true;
      const info = K.Store.record(this.mode, r, ranked);
      this.lastId = r.id;
      clearTimeout(this.overTimer);
      this.overTimer = setTimeout(() => { if (this.state === 'over') UI.over(g, r, info); }, won ? 650 : 1000);
    },

    // Aus der Pause ins Menü: Practice zählt als Runde, sonst nur in die Gesamtstatistik
    quit() {
      const g = this.game;
      if (g && g.pieces > 0 && g.status === 'playing') {
        const r = this.result(g);
        if (this.mode === 'practice' && g.lines > 0) {
          const info = K.Store.record('practice', r, true);
          this.lastId = r.id;
          this.state = 'over';
          g.status = 'won';
          UI.over(g, r, info);
          return;
        }
        K.Store.record(this.mode, r, false);
      }
      this.toMenu();
    },

    toMenu() {
      clearTimeout(this.overTimer);
      this.state = 'menu';
      this.game = null;
      this.input.releaseAll();
      UI.count(null);
      this.newDemo();
      UI.showMenu();
      $('game').classList.remove('practice');
    },

    // ---------- Menü-Hintergrund: der Computer spielt ----------
    newDemo() {
      this.demo = new K.Game({ mode: 'classic', startLevel: 4 }).start();
      this.demo.drain();
      this.plan = null;
      this.r.attach(this.demo);
      UI.prepareGame(this.demo);
    },
    demoStep(now, dt) {
      const d = this.demo;
      if (!d) return;
      d.update(dt);
      if (d.status !== 'playing' || d.lines >= 150) { this.newDemo(); return; }
      if (!this.plan || this.planFor !== d.piece) {
        this.plan = K.botPlan(d);
        this.planFor = d.piece;
        this.nextAct = now + 220;
      }
      if (now >= this.nextAct) {
        const r = K.botStep(d, this.plan);
        this.nextAct = now + (r === 'done' ? 0 : 85);
        if (r === 'hold') this.plan = null;
      }
      this.r.onEvents(d.drain(), now);
    },

    frame(now) {
      this.tick(now);
      requestAnimationFrame((t) => this.frame(t));
    },

    // ein Bild weiterrechnen und zeichnen (Tests rufen das auch direkt auf)
    tick(now) {
      const dt = Math.max(0, Math.min(100, this.last ? now - this.last : 16));
      this.last = now;
      this.input.pollPad();
      if (this.state === 'countdown') {
        this.tickCountdown(now);
        this.input.update(now); // DAS lädt schon während des Countdowns
      }
      if (this.state === 'playing') {
        this.input.update(now);
        this.game.update(dt);
        this.flush(now);
        UI.hud(this.game);
      } else if (this.state === 'menu') {
        this.demoStep(now, dt);
      } else if (this.game) {
        UI.hud(this.game);
      }
      this.r.draw(now);
      K.Scene.draw(now);
      if (this.appEl.dataset.state !== this.state) this.appEl.dataset.state = this.state;
    },
  };

  K.App = App;
  App.init();
})();
