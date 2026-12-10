/* KASKADE – Tastenbelegung: welche Taste / welcher Controller-Knopf macht was.
   Tastatur: e.code (die Stelle der Taste, unabhängig vom Tastatur-Layout).
   Controller: Standard-Belegung der Gamepad-Schnittstelle, b0…b16 = Knöpfe, a0-/a0+ … = Sticks. */
(function (root) {
  'use strict';
  const K = root.K;

  // Reihenfolge = Reihenfolge auf dem Belegungs-Bildschirm
  K.ACTIONS = [
    ['left', 'Nach links'],
    ['right', 'Nach rechts'],
    ['soft', 'Schneller fallen'],
    ['hard', 'Hard Drop (sofort runter)'],
    ['cw', 'Rechts drehen'],
    ['ccw', 'Links drehen'],
    ['180', 'Halb herum drehen (180°)'],
    ['hold', 'Halten (Teil tauschen)'],
    ['pause', 'Pause'],
    ['restart', 'Neu starten'],
    ['undo', 'Rückgängig (Practice)'],
  ];
  K.ACTION_NAME = Object.fromEntries(K.ACTIONS);
  K.SLOTS = 3; // so viele Tasten pro Aktion

  K.KEY_DEFAULTS = {
    left: ['ArrowLeft', 'Numpad4'],
    right: ['ArrowRight', 'Numpad6'],
    soft: ['ArrowDown', 'Numpad2'],
    hard: ['Space', 'Numpad8'],
    cw: ['ArrowUp', 'KeyX', 'Numpad5'],
    ccw: ['KeyZ', 'KeyY', 'ControlLeft'],
    180: ['KeyA'],
    hold: ['KeyC', 'ShiftLeft', 'Numpad0'],
    pause: ['KeyP', 'F1'],
    restart: ['KeyR'],
    undo: ['KeyU', 'Backspace'],
  };
  K.PAD_DEFAULTS = {
    left: ['b14', 'a0-'],
    right: ['b15', 'a0+'],
    soft: ['b13', 'a1+'],
    hard: ['b12'],
    cw: ['b1'],
    ccw: ['b0'],
    180: ['b3'],
    hold: ['b4', 'b5'],
    pause: ['b9'],
    restart: ['b8'],
    undo: ['b2'],
  };
  K.FIXED_KEYS = ['Escape']; // Esc pausiert immer und bricht das Belegen ab

  const copy = (o) => Object.fromEntries(Object.entries(o).map(([a, l]) => [a, l.slice()]));
  // gespeicherte Belegung mit den Standards zusammenführen (neue Aktionen bekommen ihren Standard)
  K.mergeBinds = (saved, defs) => {
    const out = copy(defs);
    if (saved && typeof saved === 'object') {
      for (const a in out) if (Array.isArray(saved[a])) out[a] = saved[a].filter((c) => typeof c === 'string').slice(0, K.SLOTS);
    }
    return out;
  };
  K.copyBinds = copy;

  // welche Aktion gehört zu dieser Taste / diesem Knopf?
  K.actionFor = (binds, code) => {
    for (const a in binds) if (binds[a].includes(code)) return a;
    return null;
  };

  // ---------- Namen für die Anzeige ----------
  const KEY_NAMES = {
    ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Space: 'Leertaste',
    ShiftLeft: 'Shift links', ShiftRight: 'Shift rechts', ControlLeft: 'Strg links', ControlRight: 'Strg rechts',
    AltLeft: 'Alt', AltRight: 'Alt Gr', MetaLeft: 'Win', MetaRight: 'Win rechts', ContextMenu: 'Menü',
    Enter: 'Enter', NumpadEnter: 'Num Enter', Backspace: 'Rück ⌫', Tab: 'Tab', CapsLock: 'Feststell',
    Escape: 'Esc', Delete: 'Entf', Insert: 'Einfg', Home: 'Pos1', End: 'Ende', PageUp: 'Bild ↑', PageDown: 'Bild ↓',
    NumpadAdd: 'Num +', NumpadSubtract: 'Num −', NumpadMultiply: 'Num ×', NumpadDivide: 'Num ÷', NumpadDecimal: 'Num ,',
  };
  // Beschriftung der Buchstaben-Tasten so, wie sie auf DIESER Tastatur steht (QWERTZ: KeyZ = „Y“)
  K.keyLabels = {};
  try {
    if (navigator.keyboard && navigator.keyboard.getLayoutMap) {
      navigator.keyboard.getLayoutMap().then((m) => { m.forEach((v, k) => { K.keyLabels[k] = v.toUpperCase(); }); }).catch(() => {});
    }
  } catch (_) { /* nicht erlaubt (z. B. im iframe) */ }
  root.addEventListener('keydown', (e) => {
    if (e.code && e.key && e.key.length === 1 && e.key !== ' ') K.keyLabels[e.code] = e.key.toUpperCase();
  }, true);

  K.keyName = (code) => {
    if (KEY_NAMES[code]) return KEY_NAMES[code];
    if (/^Numpad\d$/.test(code)) return 'Num ' + code.slice(6);
    if (K.keyLabels[code]) return K.keyLabels[code];
    if (/^Key[A-Z]$/.test(code)) return code.slice(3);
    if (/^Digit\d$/.test(code)) return code.slice(5);
    return code;
  };

  // Controller-Marke aus dem Namen, den der Browser meldet
  K.padBrand = (id) => {
    const s = (id || '').toLowerCase();
    if (/xbox|045e|xinput/.test(s)) return 'xbox';
    if (/054c|playstation|dualsense|dualshock/.test(s)) return 'ps';
    if (/057e|nintendo|pro controller|joy-con/.test(s)) return 'nin';
    return 'xbox';
  };
  K.BRAND_NAME = { xbox: 'Xbox-Controller', ps: 'PlayStation-Controller', nin: 'Nintendo-Controller' };
  const PAD = {
    xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L-Stick drücken', 'R-Stick drücken'],
    ps: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Share', 'Options', 'L3', 'R3'],
    nin: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+', 'L-Stick drücken', 'R-Stick drücken'],
  };
  const PAD_REST = { 12: 'Kreuz ↑', 13: 'Kreuz ↓', 14: 'Kreuz ←', 15: 'Kreuz →', 16: 'Home' };
  const AXES = { 'a0-': 'L-Stick ←', 'a0+': 'L-Stick →', 'a1-': 'L-Stick ↑', 'a1+': 'L-Stick ↓', 'a2-': 'R-Stick ←', 'a2+': 'R-Stick →', 'a3-': 'R-Stick ↑', 'a3+': 'R-Stick ↓' };
  K.padName = (code, brand = 'xbox') => {
    if (AXES[code]) return AXES[code];
    const n = +code.slice(1);
    return (PAD[brand] || PAD.xbox)[n] || PAD_REST[n] || 'Knopf ' + n;
  };
})(window);
