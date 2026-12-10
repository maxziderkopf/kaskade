/* KASKADE – Einstellungen und Rekorde.
   Speichert im Browser (localStorage). Läuft die Seite auf claude.ai, werden die Rekorde
   zusätzlich im eigenen Konto abgeglichen – so stimmen Handy und PC überein. */
(function (root) {
  'use strict';
  const K = root.K;
  const KEY_S = 'kaskade.settings.v1', KEY_R = 'kaskade.records.v1', KEY_D = 'kaskade.device.v1';

  const DEFAULTS = {
    das: 150, arr: 33, sdf: 25,
    ghost: true, grid: true, anim: true, shake: true,
    pad: 'auto', tapMode: 'cw', longPress: true, longPressMs: 450, flick: true, swipeSense: 1, haptics: true,
    volume: 0.7, music: true, musicVol: 0.5,
    sfx: { move: true, rotate: true, lock: true, clear: true, multi: true, level: true, over: true },
    startLevel: 1, practiceGravity: 'off', mode: 'classic',
    theme: 'nacht', blockStyle: 'auto', bgMotion: 'on', colorSafe: false, soundStyle: 'auto',
    keys: K.copyBinds(K.KEY_DEFAULTS), padKeys: K.copyBinds(K.PAD_DEFAULTS),
  };

  const get = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (_) { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* privat/gesperrt */ } };
  const emptyTotals = () => ({ games: 0, lines: 0, pieces: 0, time: 0 });
  const emptyMode = () => ({ top: [], totals: emptyTotals() });

  const Store = {
    onChange: null,

    load() {
      const s = get(KEY_S) || {};
      this.settings = {
        ...DEFAULTS, ...s, sfx: { ...DEFAULTS.sfx, ...(s.sfx || {}) },
        keys: K.mergeBinds(s.keys, K.KEY_DEFAULTS), padKeys: K.mergeBinds(s.padKeys, K.PAD_DEFAULTS),
      };
      const r = get(KEY_R) || {};
      this.rec = { modes: {}, other: r.other || {}, devices: r.devices || {} };
      for (const m of K.MODE_IDS) {
        const o = (r.modes && r.modes[m]) || {};
        this.rec.modes[m] = { top: Array.isArray(o.top) ? o.top : [], totals: { ...emptyTotals(), ...(o.totals || {}) } };
      }
      this.device = get(KEY_D);
      if (!this.device) { this.device = Math.random().toString(36).slice(2, 10); set(KEY_D, this.device); }
    },
    saveSettings() { set(KEY_S, this.settings); },
    saveRec() { set(KEY_R, this.rec); },

    // ist Ergebnis a besser als b?
    better(mode, a, b) {
      if (!b) return true;
      if (mode === 'sprint') return a.time < b.time;
      if (mode === 'practice') return a.lines > b.lines || (a.lines === b.lines && a.score > b.score);
      return a.score > b.score;
    },
    sort(mode, list) {
      return list.sort((a, b) => (this.better(mode, a, b) ? -1 : this.better(mode, b, a) ? 1 : a.date - b.date));
    },
    best(mode) { return this.rec.modes[mode].top[0] || null; },
    totals(mode) {
      const t = { ...this.rec.modes[mode].totals };
      const o = (this.rec.other || {})[mode];
      if (o) for (const k in t) t[k] += o[k] || 0;
      return t;
    },

    // Ein Spiel eintragen. ranked = kommt in die Bestenliste (z. B. Sprint nur wenn geschafft)
    record(mode, r, ranked) {
      const m = this.rec.modes[mode];
      const prev = m.top[0] || null;
      m.totals.games++;
      m.totals.lines += r.lines;
      m.totals.pieces += r.pieces;
      m.totals.time += r.time;
      let rank = -1;
      if (ranked) {
        r.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        m.top.push(r);
        this.sort(mode, m.top);
        m.top = m.top.slice(0, 10);
        rank = m.top.indexOf(r);
      }
      this.saveRec();
      this.sync();
      return { rank, isBest: ranked && rank === 0, prev };
    },

    resetAll() {
      for (const m of K.MODE_IDS) this.rec.modes[m] = emptyMode();
      this.rec.other = {};
      this.rec.devices = {};
      this.saveRec();
      this.wipe = true;
      this.sync();
    },

    // ---------- Abgleich über das Konto (nur auf claude.ai) ----------
    async initSync() {
      const C = window.claude;
      if (!C || typeof C.use !== 'function') return;
      try {
        const [db, user] = await Promise.all([C.use('db'), C.use('user')]);
        if (!db || !user) return;
        const id = await user.id();
        if (!id) return;
        this.ref = db.collection('data/users/' + id).doc('kaskade');
        this.sync();
      } catch (e) { console.warn('Kaskade: kein Abgleich', e); }
    },

    sync() {
      if (!this.ref) return;
      this.queue = (this.queue || Promise.resolve()).then(() => this.pullPush()).catch((e) => console.warn('Kaskade: Abgleich fehlgeschlagen', e));
    },

    async pullPush() {
      const snap = await Promise.race([this.ref.get(), new Promise((_, rej) => setTimeout(() => rej(new Error('Zeitüberschreitung')), 10000))]);
      if (snap.metadata && snap.metadata.fromCache) return;
      const d = snap.exists ? snap.data() : null;
      const devices = this.wipe ? {} : { ...((d && d.devices) || {}) };
      if (d && !this.wipe) {
        for (const mode of K.MODE_IDS) {
          const mine = this.rec.modes[mode].top;
          const ids = new Set(mine.map((x) => x.id));
          const theirs = ((d.top || {})[mode] || []).filter((x) => x && x.id && !ids.has(x.id)).map((x) => ({ ...x }));
          this.rec.modes[mode].top = this.sort(mode, mine.concat(theirs)).slice(0, 10);
        }
      }
      // Summen der anderen Geräte
      const other = {};
      for (const dev in devices) {
        if (dev === this.device) continue;
        for (const mode of K.MODE_IDS) {
          const t = (devices[dev] || {})[mode];
          if (!t) continue;
          const o = (other[mode] = other[mode] || emptyTotals());
          for (const k in o) o[k] += +t[k] || 0;
        }
      }
      this.rec.other = other;
      this.saveRec();
      if (this.onChange) this.onChange();
      const played = K.MODE_IDS.some((m) => this.rec.modes[m].totals.games > 0);
      if (!played && !this.wipe) return; // nichts Eigenes zu speichern
      const mineTotals = {};
      for (const mode of K.MODE_IDS) mineTotals[mode] = this.rec.modes[mode].totals;
      devices[this.device] = mineTotals;
      const top = {};
      for (const mode of K.MODE_IDS) top[mode] = this.rec.modes[mode].top;
      await this.ref.set({ v: 1, devices, top, at: Date.now() });
      this.wipe = false;
    },
  };

  K.Store = Store;
  K.DEFAULTS = DEFAULTS;
})(window);
