/* KASKADE – feste Spielregeln und Tabellen.
   Reines Daten-Modul: kein DOM, läuft auch in Node (Tests). */
(function (root) {
  'use strict';
  const K = (root.K = root.K || {});

  K.COLS = 10;
  K.HIDDEN = 4;               // verdeckte Reihen über dem Feld (Spawn-Zone)
  K.VISIBLE = 20;
  K.ROWS = K.HIDDEN + K.VISIBLE;
  K.SPAWN_Y = K.HIDDEN - 2;   // Box-Oberkante beim Erscheinen

  K.TYPES = ['I', 'J', 'L', 'O', 'S', 'T', 'Z'];

  // Grundform (Drehung 0) in einer Box, y zeigt nach unten.
  const BASE = {
    I: [[0, 1], [1, 1], [2, 1], [3, 1]],
    J: [[0, 0], [0, 1], [1, 1], [2, 1]],
    L: [[2, 0], [0, 1], [1, 1], [2, 1]],
    O: [[0, 0], [1, 0], [0, 1], [1, 1]],
    S: [[1, 0], [2, 0], [0, 1], [1, 1]],
    T: [[1, 0], [0, 1], [1, 1], [2, 1]],
    Z: [[0, 0], [1, 0], [1, 1], [2, 1]],
  };
  K.BOX = { I: 4, J: 3, L: 3, O: 2, S: 3, T: 3, Z: 3 };
  K.SPAWN_X = { I: 3, J: 3, L: 3, O: 4, S: 3, T: 3, Z: 3 };

  // Alle 4 Drehungen vorberechnen: im Uhrzeigersinn (x,y) -> (n-1-y, x)
  K.CELLS = {};
  for (const t of K.TYPES) {
    const n = K.BOX[t];
    const rots = [BASE[t]];
    for (let r = 1; r < 4; r++) rots.push(rots[r - 1].map(([x, y]) => [n - 1 - y, x]));
    K.CELLS[t] = rots;
  }

  // SRS-Wandsprünge (Standardtabellen, y nach OBEN positiv – core.js dreht das Vorzeichen um).
  // Zustände: 0 = Start, 1 = rechts, 2 = Kopfstand, 3 = links
  K.KICKS = {
    '0>1': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
    '1>0': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
    '1>2': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
    '2>1': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
    '2>3': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
    '3>2': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
    '3>0': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
    '0>3': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  };
  K.KICKS_I = {
    '0>1': [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]],
    '1>0': [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]],
    '1>2': [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]],
    '2>1': [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]],
    '2>3': [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]],
    '3>2': [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]],
    '3>0': [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]],
    '0>3': [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]],
  };
  K.KICKS_180 = {
    '0>2': [[0, 0], [0, 1], [1, 1], [-1, 1], [1, 0], [-1, 0]],
    '2>0': [[0, 0], [0, -1], [-1, -1], [1, -1], [-1, 0], [1, 0]],
    '1>3': [[0, 0], [1, 0], [1, 2], [1, 1], [0, 2], [0, 1]],
    '3>1': [[0, 0], [-1, 0], [-1, 2], [-1, 1], [0, 2], [0, 1]],
  };

  // Punkte (werden mit dem Level multipliziert)
  K.SCORE = {
    lines: [0, 100, 300, 500, 800],
    tspin: [400, 800, 1200, 1600],
    mini: [100, 200, 400],
    combo: 50,
    soft: 1,
    hard: 2,
    pc: [0, 800, 1200, 1800, 2000],
    pcB2BQuad: 3200,
    b2b: 1.5,
  };

  K.LINE_NAMES = ['', 'SINGLE', 'DOUBLE', 'TRIPLE', 'QUAD'];

  // Fallzeit pro Reihe in ms (übliche Kurve; ab Level 20 sofort unten)
  K.gravityMs = function (level) {
    const L = Math.min(Math.max(level, 1), 20);
    return Math.max(0.1, Math.pow(0.8 - (L - 1) * 0.007, L - 1) * 1000);
  };

  K.NEVER = 1e12; // „keine Schwerkraft“ / „kein Einrasten“

  K.MODES = {
    classic: { id: 'classic', name: 'Classic', short: 'Endlos', desc: 'Endlos spielen. Alle 10 Reihen ein Level schneller.', levelUp: true },
    sprint: { id: 'sprint', name: 'Sprint', short: '40 Reihen', desc: '40 Reihen so schnell wie möglich.', lineGoal: 40, levelUp: false },
    ultra: { id: 'ultra', name: 'Ultra', short: '2 Minuten', desc: 'Zwei Minuten. So viele Punkte wie möglich.', timeLimit: 120000, levelUp: true },
    practice: { id: 'practice', name: 'Practice', short: 'Entspannt', desc: 'Ohne Zeitdruck, mit Rückgängig. Kein Game Over.', levelUp: false, undo: true, endless: true },
  };
  K.MODE_IDS = ['classic', 'sprint', 'ultra', 'practice'];
})(typeof window !== 'undefined' ? window : globalThis);
