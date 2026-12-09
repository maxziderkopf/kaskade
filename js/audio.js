/* KASKADE – Ton. Alles wird live erzeugt (Web Audio), keine Dateien, kein Internet nötig.
   Jeder Effekt und die Musik lassen sich einzeln abschalten. */
(function (root) {
  'use strict';
  const K = root.K;
  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
  const PENTA = [0, 2, 4, 7, 9];

  const A = {
    ctx: null,
    S: () => ({}),
    last: {},

    unlock() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        let c;
        try { c = new AC(); } catch (_) { return; }
        this.build(c);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    },

    // Klangkette aufbauen (auch mit OfflineAudioContext für stumme Tests)
    build(c) {
      {
        this.ctx = c;
        this.master = c.createGain();
        this.comp = c.createDynamicsCompressor();
        this.comp.threshold.value = -14;
        this.comp.ratio.value = 4;
        this.master.connect(this.comp).connect(c.destination);
        this.sfx = c.createGain();
        this.sfx.connect(this.master);
        this.mus = c.createGain();
        this.mus.connect(this.master);
        // Echo für die Musik
        this.delay = c.createDelay(1);
        this.delay.delayTime.value = 0.535;
        this.fb = c.createGain();
        this.fb.gain.value = 0.32;
        const lp = c.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 2200;
        this.delay.connect(lp).connect(this.fb).connect(this.delay);
        this.delay.connect(this.mus);
        // Pulswellen wie alte Spielkonsolen (25 % und 12,5 %)
        const pulse = (duty) => {
          const n = 40, re = new Float32Array(n), im = new Float32Array(n);
          for (let k = 1; k < n; k++) re[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
          return c.createPeriodicWave(re, im);
        };
        this.pw25 = pulse(0.25);
        this.pw12 = pulse(0.125);
        this.noiseBuf = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        this.apply();
      }
    },

    apply() {
      if (!this.ctx) return;
      const s = this.S(), t = this.ctx.currentTime;
      this.master.gain.setTargetAtTime(this.muted ? 0 : s.volume, t, 0.03);
      this.mus.gain.setTargetAtTime(s.music ? s.musicVol * 0.55 : 0, t, 0.25);
      if (s.music && this.wantMusic) this.startMusic();
    },

    // ---------- Bausteine ----------
    tone(f, t, dur, { type = 'sine', gain = 0.2, attack = 0.004, f2 = null, out = null } = {}) {
      const c = this.ctx, o = c.createOscillator(), g = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f, t);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(gain, t + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(out || this.sfx);
      o.start(t);
      o.stop(t + dur + 0.02);
      return g;
    },
    noise(t, dur, { gain = 0.1, freq = 1200, q = 0.8, type = 'bandpass', f2 = null, out = null } = {}) {
      const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = this.noiseBuf;
      f.type = type;
      f.frequency.setValueAtTime(freq, t);
      if (f2) f.frequency.exponentialRampToValueAtTime(f2, t + dur);
      f.Q.value = q;
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f).connect(g).connect(out || this.sfx);
      s.start(t);
      s.stop(t + dur + 0.02);
    },
    bell(n, t, gain = 0.12, dur = 0.5) {
      this.tone(midi(n), t, dur, { gain, attack: 0.005 });
      this.tone(midi(n + 12), t, dur * 0.6, { type: 'triangle', gain: gain * 0.25, attack: 0.005 });
    },

    pulse(f, t, dur, gain = 0.05, f2 = null, out = null, wave = null) {
      const c = this.ctx, o = c.createOscillator(), g = c.createGain();
      o.setPeriodicWave(wave || this.pw25);
      o.frequency.setValueAtTime(f, t);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
      g.gain.setValueAtTime(gain, t);
      g.gain.setValueAtTime(gain, t + Math.max(0.005, dur - 0.015));
      g.gain.linearRampToValueAtTime(0, t + dur);
      o.connect(g).connect(out || this.sfx);
      o.start(t);
      o.stop(t + dur + 0.02);
      return g;
    },
    pluck(n, t, gain = 0.06, dur = 0.7, out = null) {
      const c = this.ctx, f0 = midi(n), o = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
      o.type = 'sawtooth';
      o2.type = 'triangle';
      o.frequency.value = f0;
      o2.frequency.value = f0 * 2.003;
      f.type = 'lowpass';
      f.Q.value = 2;
      f.frequency.setValueAtTime(Math.min(12000, f0 * 9), t);
      f.frequency.exponentialRampToValueAtTime(f0 * 1.4, t + 0.3);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(gain, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(f);
      o2.connect(f);
      f.connect(g).connect(out || this.sfx);
      o.start(t); o2.start(t);
      o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
      return g;
    },
    horn(notes, t, dur, gain = 0.035, out = null) {
      const c = this.ctx;
      for (const n of notes) {
        const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
        o.type = 'sawtooth';
        o.frequency.value = midi(n);
        f.type = 'lowpass';
        f.frequency.setValueAtTime(400, t);
        f.frequency.linearRampToValueAtTime(1700, t + 0.12);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(gain, t + 0.08);
        g.gain.setValueAtTime(gain, t + Math.max(0.1, dur - 0.2));
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(f).connect(g).connect(out || this.sfx);
        o.start(t);
        o.stop(t + dur + 0.05);
      }
    },

    // Klangwelt der Effekte: modern | chip | holz
    setStyle(music, sfx) {
      this.sfxStyle = sfx;
      if (music === this.musStyle) return;
      this.musStyle = music;
      if (this.timer) { this.stopMusic(); this.startMusic(); }
    },

    // 8-Bit-Effekte
    chipFx(name, o, t) {
      const P = (n, at, dur, gain = 0.045, n2 = null) => this.pulse(midi(n), t + at, dur, gain * 1.7, n2 ? midi(n2) : null);
      switch (name) {
        case 'move': P(84, 0, 0.03, 0.03); break;
        case 'soft': P(72, 0, 0.025, 0.022); break;
        case 'rotate': P(79, 0, 0.03, 0.035); P(86, 0.03, 0.035, 0.035); break;
        case 'hold': P(74, 0, 0.04); P(81, 0.04, 0.04); P(86, 0.08, 0.05); break;
        case 'lock': this.noise(t, 0.05, { gain: 0.14, freq: 700, type: 'lowpass', q: 0.5 }); P(48, 0, 0.05, 0.05); break;
        case 'hard': this.noise(t, 0.12, { gain: 0.26, freq: 1000, f2: 120, type: 'lowpass', q: 0.4 }); P(55, 0, 0.1, 0.06, 36); break;
        case 'clear': case 'multi': {
          const n = o.n || 1, combo = Math.min(8, Math.max(0, o.combo || 0)), steps = 2 + n * 2;
          const up = [0, 4, 7, 12, 16, 19, 24, 28, 31, 36];
          for (let i = 0; i < steps; i++) P(72 + combo + up[i], i * 0.04, 0.05);
          if (n >= 4 || o.tspin) this.noise(t + 0.05, 0.3, { gain: 0.05, freq: 6000, type: 'highpass' });
          break;
        }
        case 'pc': [0, 4, 7, 12, 16, 19, 24].forEach((d, i) => P(76 + d, 0.3 + i * 0.05, 0.08)); break;
        case 'level': [0, 4, 7, 12].forEach((d, i) => P(76 + d, i * 0.08, i === 3 ? 0.25 : 0.07, 0.05)); break;
        case 'tick': P(81, 0, 0.06); break;
        case 'go': P(93, 0, 0.18, 0.05); break;
        case 'finish': [0, 4, 7, 12, 7, 12, 16].forEach((d, i) => P(72 + d, i * 0.1, 0.09, 0.05)); break;
        case 'over':
          for (let i = 0; i <= 12; i++) P(72 - i, i * 0.05, 0.05);
          this.noise(t + 0.66, 0.5, { gain: 0.12, freq: 500, type: 'lowpass' });
          break;
        default: return false;
      }
      return true;
    },

    // Mittelalter-Effekte: Holz, Laute, Horn
    woodFx(name, o, t) {
      const knock = (f, at, gain, dur = 0.06) => {
        this.tone(f, t + at, dur, { type: 'sine', gain, f2: f * 0.7 });
        this.noise(t + at, 0.025, { gain: gain * 0.5, freq: f * 2.2, q: 3 });
      };
      const DOR = [0, 2, 3, 5, 7, 9, 10];
      switch (name) {
        case 'move': knock(900, 0, 0.05, 0.04); break;
        case 'soft': knock(620, 0, 0.03, 0.03); break;
        case 'rotate': knock(1200, 0, 0.06); knock(1600, 0.035, 0.04); break;
        case 'hold': this.pluck(62, t, 0.05); this.pluck(69, t + 0.06, 0.05); break;
        case 'lock': knock(220, 0, 0.16, 0.1); this.noise(t, 0.05, { gain: 0.06, freq: 500, q: 1 }); break;
        case 'hard': knock(140, 0, 0.3, 0.16); this.noise(t, 0.12, { gain: 0.12, freq: 380, f2: 120, type: 'lowpass', q: 0.5 }); break;
        case 'clear': case 'multi': {
          const n = o.n || 1, combo = Math.min(8, Math.max(0, o.combo || 0)), steps = n + (name === 'multi' ? 2 : 1);
          for (let i = 0; i < steps; i++) { const d = i * 2 + combo; this.pluck(62 + 12 * Math.floor(d / 7) + DOR[d % 7], t + i * 0.07, 0.07); }
          if (n >= 4 || o.tspin) this.horn([50, 57, 62], t + 0.25, 0.9);
          break;
        }
        case 'pc': [0, 3, 7, 10, 14].forEach((d, i) => this.pluck(74 + d, t + 0.3 + i * 0.08, 0.06)); break;
        case 'level': this.horn([62, 69, 74], t, 0.7); break;
        case 'tick': knock(1400, 0, 0.06, 0.05); break;
        case 'go': this.bell(86, t, 0.09, 0.6); break;
        case 'finish': this.horn([62, 66, 69, 74], t, 1.2); break;
        case 'over':
          [69, 65, 62, 57].forEach((n, i) => this.pluck(n, t + i * 0.22, 0.08, 1.2));
          this.tone(73, t, 1.2, { gain: 0.1, f2: 41 });
          break;
        default: return false;
      }
      return true;
    },

    // ---------- Effekte ----------
    play(name, o = {}) {
      if (!this.ctx || (this.ctx.state !== 'running' && !this.offline) || this.muted) return;
      const s = this.S();
      const group = { move: 'move', rotate: 'rotate', hold: 'rotate', soft: 'move', lock: 'lock', hard: 'lock',
        clear: 'clear', multi: 'multi', tspin: 'multi', pc: 'multi', level: 'level', over: 'over', finish: 'level',
        tick: 'level', go: 'level' }[name];
      if (group && s.sfx && s.sfx[group] === false) return;
      const now = this.ctx.currentTime;
      // zu dichte Wiederholungen ausdünnen
      if ((name === 'move' || name === 'soft') && now - (this.last[name] || 0) < 0.03) return;
      this.last[name] = now;
      const t = now + 0.001;
      if (this.sfxStyle === 'chip' && this.chipFx(name, o, t)) return;
      if (this.sfxStyle === 'holz' && this.woodFx(name, o, t)) return;
      switch (name) {
        case 'move':
          this.tone(1250, t, 0.035, { type: 'triangle', gain: 0.05, f2: 950 });
          break;
        case 'soft':
          this.tone(520, t, 0.03, { type: 'sine', gain: 0.035, f2: 420 });
          break;
        case 'rotate':
          this.tone(720, t, 0.06, { type: 'sine', gain: 0.07, f2: 1180 });
          this.noise(t, 0.03, { gain: 0.025, freq: 5000, q: 1.5 });
          break;
        case 'hold':
          this.noise(t, 0.14, { gain: 0.06, freq: 700, f2: 2600, q: 2 });
          this.tone(660, t + 0.02, 0.09, { gain: 0.04, f2: 990 });
          break;
        case 'lock':
          this.tone(190, t, 0.09, { gain: 0.16, f2: 95 });
          this.noise(t, 0.04, { gain: 0.05, freq: 1800, q: 0.7 });
          break;
        case 'hard':
          this.tone(150, t, 0.14, { gain: 0.3, f2: 52 });
          this.noise(t, 0.07, { gain: 0.09, freq: 900, f2: 300, q: 0.6, type: 'lowpass' });
          break;
        case 'clear':
        case 'multi': {
          const n = o.n || 1, combo = Math.min(8, Math.max(0, o.combo || 0));
          const base = 72;
          const steps = n + (name === 'multi' ? 1 : 0);
          for (let i = 0; i < steps; i++) {
            const deg = i + combo; // mit jeder Combo eine Stufe höher
            this.bell(base + 12 * Math.floor(deg / 5) + PENTA[deg % 5], t + i * 0.055, 0.1, 0.55);
          }
          if (n >= 4 || o.tspin) {
            [0, 4, 7, 12].forEach((d) => this.tone(midi(base - 12 + d), t + 0.2, 0.9, { type: 'triangle', gain: 0.035, attack: 0.03 }));
            this.noise(t + 0.18, 0.5, { gain: 0.025, freq: 6000, f2: 9000, q: 0.5, type: 'highpass' });
          }
          this.noise(t, 0.18, { gain: 0.04, freq: 3000, f2: 7000, q: 0.7 });
          break;
        }
        case 'pc':
          [0, 4, 7, 11, 14, 19].forEach((d, i) => this.bell(79 + d, t + 0.3 + i * 0.07, 0.07, 0.9));
          break;
        case 'level':
          [0, 2, 4, 7, 9, 12].forEach((d, i) => this.bell(76 + d, t + i * 0.06, 0.08, 0.4));
          break;
        case 'tick':
          this.tone(1568, t, 0.05, { type: 'sine', gain: 0.05 });
          break;
        case 'go':
          this.bell(84, t, 0.1, 0.35);
          break;
        case 'finish':
          [0, 4, 7, 12, 16].forEach((d, i) => this.bell(72 + d, t + i * 0.09, 0.09, 0.9));
          break;
        case 'over':
          [7, 3, 0, -5].forEach((d, i) => this.tone(midi(64 + d), t + i * 0.18, 0.5, { type: 'triangle', gain: 0.09, attack: 0.01 }));
          this.tone(80, t, 0.9, { gain: 0.12, f2: 40 });
          break;
      }
    },

    // ---------- Musik: erzeugte Schleifen, alles eigene Kompositionen ----------
    BPM: { modern: 84, ambient: 60, chip: 150, laute: 104, synth: 100 },

    setMusicWanted(on) {
      this.wantMusic = on;
      if (on && this.S().music) this.startMusic();
      if (!on) this.stopMusic();
    },
    startMusic() {
      if (!this.ctx || this.timer) return;
      const c = this.ctx, st = this.musStyle || 'modern';
      this.step = 0;
      this.nextT = c.currentTime + 0.1;
      this.bus = c.createGain(); // eigene Leitung je Lauf: beim Wechsel sanft aus
      this.bus.connect(this.mus);
      this.delay.delayTime.setValueAtTime((30 / this.BPM[st]) * 1.5, c.currentTime);
      this.timer = setInterval(() => this.schedule(), 90);
      if (this.offline) this.schedule();
    },
    stopMusic() {
      clearInterval(this.timer);
      this.timer = 0;
      const b = this.bus;
      if (b && this.ctx) {
        const t = this.ctx.currentTime;
        b.gain.setTargetAtTime(0, t, 0.15);
        setTimeout(() => { try { b.disconnect(); } catch (_) { /* schon weg */ } }, 1500);
      }
      this.bus = null;
    },
    setIntensity(level) {
      this.intensity = Math.min(1, (level - 1) / 12);
    },
    schedule() {
      const c = this.ctx;
      if (!c || !this.bus || !this.S().music || this.muted) return;
      const st = this.musStyle in this.BPM ? this.musStyle : 'modern';
      const eighth = 30 / this.BPM[st];
      while (this.nextT < c.currentTime + 0.35) {
        this['m_' + st](this.nextT, this.step, eighth);
        this.nextT += eighth;
        this.step++;
      }
    },
    // gehaltener Akkord (Fläche)
    pad(notes, t, len, { type = 'sawtooth', gain = 0.022, cut = 900, attack = 1.2, detune = 14, voices = 1 } = {}) {
      const c = this.ctx;
      for (const n of notes) {
        for (let v = 0; v < voices; v++) {
          const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
          o.type = type;
          o.frequency.value = midi(n);
          o.detune.value = (Math.random() - 0.5) * detune + (voices > 1 ? (v ? 7 : -7) : 0);
          f.type = 'lowpass';
          f.frequency.value = cut;
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(gain, t + attack);
          g.gain.setValueAtTime(gain, t + Math.max(attack, len - 0.6));
          g.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.8);
          o.connect(f).connect(g).connect(this.bus);
          o.start(t);
          o.stop(t + len + 0.9);
        }
      }
    },
    kick(t, gain = 0.14) { this.tone(150, t, 0.16, { gain, f2: 45, out: this.bus }); },
    hat(t, gain = 0.015) { this.noise(t, 0.03, { gain, freq: 9000, q: 0.6, type: 'highpass', out: this.bus }); },

    // Modern: Fmaj7 – G6 – Em7 – Am9, Fläche, Bass, Zupf-Melodie mit Echo
    m_modern(t, s, e) {
      const CH = [
        { root: 41, notes: [53, 57, 60, 64] },
        { root: 43, notes: [55, 59, 62, 64] },
        { root: 40, notes: [52, 55, 59, 62] },
        { root: 45, notes: [57, 60, 64, 67, 71] },
      ];
      const I = this.intensity || 0, chord = CH[Math.floor(s / 16) % 4];
      if (s % 16 === 0) this.pad(chord.notes, t, e * 16, { cut: 700 + I * 900 });
      if (s % 4 === 0) this.tone(midi(chord.root), t, e * 3.5, { gain: 0.09, attack: 0.02, out: this.bus });
      const pat = [0, 2, 1, 3, 2, 4, 1, 2];
      if (s % 8 !== 7 && (s % 2 === 0 || Math.random() < 0.35 + I * 0.3)) {
        const n = chord.notes[pat[s % 8] % chord.notes.length] + 12;
        this.tone(midi(n), t, e * 1.6, { type: 'triangle', gain: 0.045, attack: 0.004, out: this.bus }).connect(this.delay);
      }
      if (s % 2 === 1) this.hat(t, 0.012 + I * 0.01);
    },

    // Ruhig: weiche Flächen, vereinzelte Glöckchen, kein Schlagzeug
    m_ambient(t, s, e) {
      const CH = [
        { root: 36, notes: [52, 55, 59, 62] },
        { root: 45, notes: [52, 57, 60, 64] },
        { root: 41, notes: [53, 57, 60, 64] },
        { root: 43, notes: [55, 59, 62, 67] },
      ];
      const chord = CH[Math.floor(s / 16) % 4];
      if (s % 16 === 0) {
        this.pad(chord.notes, t, e * 16, { type: 'triangle', gain: 0.03, cut: 1400, attack: 2.5 });
        this.tone(midi(chord.root), t, e * 15, { gain: 0.05, attack: 1.5, out: this.bus });
      }
      if (Math.random() < 0.2 + (this.intensity || 0) * 0.15) {
        const n = chord.notes[Math.floor(Math.random() * chord.notes.length)] + 24;
        this.tone(midi(n), t, 1.4, { gain: 0.025, attack: 0.005, out: this.bus }).connect(this.delay);
      }
    },

    // 8-Bit: Am – F – C – G, Puls-Melodie, Dreieck-Bass, Rausch-Schlagzeug
    CHIP_MEL: [
      76, null, 81, null, 79, 76, 74, null, 72, null, 74, 76, null, 72, 69, null,
      67, null, 72, null, 76, 74, 72, null, 71, null, 74, null, 79, null, 76, 74,
      81, 79, 76, null, 76, 79, 81, null, 84, null, 81, null, 77, null, 81, 79,
      76, null, 79, null, 84, null, 83, 81, 79, null, 74, null, 71, null, 74, null,
    ],
    m_chip(t, s, e) {
      const CH = [{ root: 45, notes: [57, 60, 64] }, { root: 41, notes: [53, 57, 60] }, { root: 48, notes: [55, 60, 64] }, { root: 43, notes: [55, 59, 62] }];
      const i = s % 64, bar = Math.floor(i / 8), chord = CH[bar % 4], I = this.intensity || 0;
      this.tone(midi(chord.root + (s % 2 ? 12 : 0)), t, e * 0.85, { type: 'triangle', gain: 0.1, attack: 0.002, out: this.bus });
      const n = this.CHIP_MEL[i];
      if (n) this.pulse(midi(n), t, e * (this.CHIP_MEL[(i + 1) % 64] === null ? 1.7 : 0.85), 0.04, null, this.bus);
      if (bar >= 4 || I > 0.2) {
        for (let h = 0; h < 2; h++) this.pulse(midi(chord.notes[(s * 2 + h) % 3] + 12), t + (h * e) / 2, e * 0.4, 0.014, null, this.bus, this.pw12);
      }
      if (s % 4 === 0) this.kick(t, 0.12);
      if (s % 4 === 2) this.noise(t, 0.09, { gain: 0.06, freq: 2500, q: 0.8, out: this.bus });
      if (s % 2 === 1) this.hat(t, 0.018);
    },

    // Mittelalter: Dm – C – Dm – Am – F – C – G – Am, Bordun, Laute, Flöte, Rahmentrommel
    LAUTE_MEL: [
      74, null, 77, null, 81, null, 79, 77, 76, null, null, 79, 76, null, 72, null,
      74, null, 76, 77, 79, null, 81, null, 84, null, 83, 81, null, null, 76, null,
      77, null, 81, null, 84, null, 81, null, 79, null, 76, null, 72, null, 76, 79,
      79, null, 83, null, 86, null, 83, null, 81, null, null, null, 76, null, null, null,
    ],
    m_laute(t, s, e) {
      const CH = [[50, 53, 57], [48, 52, 55], [50, 53, 57], [45, 48, 52], [41, 45, 48], [48, 52, 55], [43, 47, 50], [45, 48, 52]];
      const i = s % 64, chord = CH[Math.floor(i / 8)], I = this.intensity || 0;
      if (s % 32 === 0) this.pad([38, 45], t, e * 32, { gain: 0.016, cut: 520, attack: 1.5, detune: 6 });
      const pat = [0, 2, 1, 2, 3, 2, 1, 2];
      const tones = [chord[0] + 12, chord[1] + 12, chord[2] + 12, chord[0] + 24];
      if (s % 2 === 0 || Math.random() < 0.5 + I * 0.4) this.pluck(tones[pat[s % 8]], t, 0.034, 0.6, this.bus);
      const n = this.LAUTE_MEL[i];
      if (n) {
        let len = 1;
        while (len < 4 && this.LAUTE_MEL[(i + len) % 64] === null) len++;
        this.flute(n, t, e * len);
      }
      if (s % 8 === 0) { this.tone(95, t, 0.28, { gain: 0.11, f2: 55, out: this.bus }); this.noise(t, 0.08, { gain: 0.05, freq: 420, type: 'lowpass', out: this.bus }); }
      if (s % 8 === 3) this.tone(110, t, 0.18, { gain: 0.07, f2: 70, out: this.bus });
      if (s % 8 === 6) this.noise(t, 0.04, { gain: 0.035, freq: 1300, q: 2, out: this.bus });
    },
    flute(n, t, dur) {
      const c = this.ctx, o = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain(), g = c.createGain();
      o.type = 'sine';
      o.frequency.value = midi(n);
      lfo.frequency.value = 5.2;
      lg.gain.value = midi(n) * 0.006;
      lfo.connect(lg).connect(o.frequency);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.038, t + 0.07);
      g.gain.setValueAtTime(0.038, t + Math.max(0.08, dur - 0.08));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.05);
      o.connect(g).connect(this.bus);
      g.connect(this.delay);
      o.start(t); lfo.start(t);
      o.stop(t + dur + 0.1); lfo.stop(t + dur + 0.1);
      this.noise(t, 0.06, { gain: 0.008, freq: 2500, q: 1, out: this.bus });
    },

    // Synthwave: Fm – Db – Ab – Eb, Sechzehntel-Bass, Flächen, Arpeggio, Schlagzeug
    m_synth(t, s, e) {
      const CH = [{ root: 41, notes: [56, 60, 65] }, { root: 37, notes: [56, 61, 65] }, { root: 44, notes: [56, 60, 63] }, { root: 39, notes: [55, 58, 63] }];
      const chord = CH[Math.floor(s / 8) % 4], I = this.intensity || 0, c = this.ctx;
      if (s % 8 === 0) this.pad(chord.notes, t, e * 8, { gain: 0.016, cut: 1500, attack: 0.3, voices: 2 });
      for (let h = 0; h < 2; h++) {
        const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), tt = t + (h * e) / 2;
        o.type = 'sawtooth';
        o.frequency.value = midi(chord.root + (h && s % 8 === 7 ? 12 : 0));
        f.type = 'lowpass';
        f.frequency.setValueAtTime(900 + I * 600, tt);
        f.frequency.exponentialRampToValueAtTime(220, tt + e * 0.45);
        g.gain.setValueAtTime(0.085, tt);
        g.gain.exponentialRampToValueAtTime(0.0001, tt + e * 0.48);
        o.connect(f).connect(g).connect(this.bus);
        o.start(tt);
        o.stop(tt + e * 0.5);
      }
      const arp = [0, 1, 2, 1];
      this.pulse(midi(chord.notes[arp[s % 4]] + 12), t, e * 0.45, 0.022, null, this.bus, this.pw25).connect(this.delay);
      if (s % 4 === 0) this.kick(t, 0.16);
      if (s % 8 === 2 || s % 8 === 6) {
        this.noise(t, 0.2, { gain: 0.07, freq: 1800, q: 0.7, out: this.bus });
        this.tone(190, t, 0.1, { gain: 0.04, f2: 120, out: this.bus });
      }
      if (s % 2 === 1) this.hat(t, 0.014 + I * 0.01);
    },
  };

  K.Audio = A;
})(window);
