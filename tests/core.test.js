// KASKADE – Tests der Spiellogik.  Start:  node --test tests/
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
require('../js/config.js');
require('../js/core.js');
require('../js/bot.js');
const K = globalThis.K;
const { COLS, ROWS } = K;

const row = (s) => [...s].map((c) => (c === '.' ? 0 : 8));
// Zeilen von oben nach unten angeben, sie landen ganz unten im Feld
function setBottom(g, lines) {
  for (let y = 0; y < ROWS; y++) g.board[y] = new Array(COLS).fill(0);
  lines.forEach((s, i) => (g.board[ROWS - lines.length + i] = row(s)));
}
const put = (g, type, rot, x, y) => (g.piece = { type, rot, x, y });
const clears = (g) => g.drain().filter((e) => e.t === 'clear');
const newGame = (o = {}) => new K.Game({ seed: 1, ...o }).start();

test('jede Form hat 4 Zellen, 4x drehen ergibt wieder die Grundform', () => {
  for (const t of K.TYPES) {
    for (let r = 0; r < 4; r++) assert.equal(new Set(K.CELLS[t][r].map(String)).size, 4);
    const n = K.BOX[t];
    const back = K.CELLS[t][3].map(([x, y]) => [n - 1 - y, x]).map(String).sort();
    assert.deepEqual(back, K.CELLS[t][0].map(String).sort());
  }
});

test('Teil erscheint mittig, untere Reihe sofort sichtbar', () => {
  const g = new K.Game({ seed: 3 }).start();
  g.piece = null;
  g.spawn('T');
  const cells = g.cellsOf();
  assert.deepEqual(cells.map(([x]) => x).sort(), [3, 4, 4, 5]);
  assert.equal(Math.max(...cells.map(([, y]) => y)), K.HIDDEN); // erste sichtbare Reihe
});

test('7er-Beutel: jede Siebener-Gruppe enthält alle Formen genau einmal', () => {
  const g = new K.Game({ seed: 42 });
  const seq = [];
  for (let i = 0; i < 70; i++) {
    g.fillQueue();
    seq.push(g.queue.shift());
  }
  for (let i = 0; i < 70; i += 7) assert.deepEqual(seq.slice(i, i + 7).sort(), K.TYPES.slice().sort());
});

test('Wände stoppen die Bewegung', () => {
  const g = newGame();
  put(g, 'T', 0, 3, 3);
  assert.equal(g.shift(-1, 99), 3);
  assert.equal(g.piece.x, 0);
  assert.equal(g.shift(-1), 0);
  assert.equal(g.shift(1, 99), 7);
  assert.equal(g.piece.x, 7);
});

test('Hard Drop: landet unten, 2 Punkte pro Reihe, nächstes Teil kommt', () => {
  const g = newGame();
  put(g, 'T', 0, 3, 3);
  g.hardDrop();
  assert.equal(g.board[ROWS - 1].filter(Boolean).length, 3);
  assert.equal(g.board[ROWS - 2].filter(Boolean).length, 1);
  assert.equal(g.score, (ROWS - 2 - 3) * 2);
  assert.equal(g.pieces, 1);
  assert.ok(g.piece);
});

test('SRS: I-Teil springt an der linken Wand richtig (Test 3)', () => {
  const g = newGame();
  setBottom(g, []);
  put(g, 'I', 1, -2, 8);
  assert.ok(g.rotate(1));
  assert.equal(g.piece.rot, 2);
  assert.equal(g.piece.x, 0);
  assert.equal(g.lastKick, 2);
});

test('Drehung scheitert, wenn kein Sprung passt', () => {
  const g = newGame();
  setBottom(g, []);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) g.board[y][x] = x === 4 || x === 5 || x === 6 ? 0 : 8;
  put(g, 'I', 1, 3, 10); // senkrecht in einem 3 breiten Schacht
  assert.equal(g.rotate(1), false);
  assert.equal(g.piece.rot, 1);
});

test('QUAD, dann Back-to-Back mit Combo', () => {
  const g = newGame();
  const four = ['.XXXXXXXXX', '.XXXXXXXXX', '.XXXXXXXXX', '.XXXXXXXXX'];
  setBottom(g, four);
  g.drain();
  put(g, 'I', 1, -2, 3);
  g.hardDrop();
  let c = clears(g);
  assert.equal(c[0].label, 'QUAD');
  assert.equal(c[0].points, 800 + 2000); // + Perfect Clear (Feld leer)
  assert.equal(c[0].pc, true);
  setBottom(g, ['.........X', ...four]);
  put(g, 'I', 1, -2, 3);
  g.hardDrop();
  c = clears(g);
  assert.equal(c[0].b2b, true);
  assert.equal(c[0].points, 1200 + 50); // 800 × 1,5 + Combo 1
  assert.equal(g.lines, 8);
});

test('Back-to-Back reißt nach einer normalen Reihe', () => {
  const g = newGame();
  const four = ['X.XXXXXXXX', 'X.XXXXXXXX', 'X.XXXXXXXX', 'X.XXXXXXXX'];
  setBottom(g, ['X.........', ...four]);
  put(g, 'I', 1, -1, 3);
  g.hardDrop();
  assert.equal(g.b2b, 0);
  setBottom(g, ['XX........', 'XXXXXX....']);
  put(g, 'I', 0, 6, 3);
  g.hardDrop();
  assert.equal(g.b2b, -1);
  g.drain();
  setBottom(g, ['X.........', ...four]);
  put(g, 'I', 1, -1, 3);
  g.hardDrop();
  assert.equal(clears(g)[0].b2b, false);
});

test('Combo: drei Singles hintereinander = 100, 150, 200', () => {
  const g = newGame();
  setBottom(g, ['.........X', '....XXXXXX', '....XXXXXX', '....XXXXXX']);
  g.drain();
  const pts = [];
  for (let i = 0; i < 3; i++) {
    put(g, 'I', 0, 0, 3);
    g.hardDrop();
    pts.push(clears(g)[0].points);
  }
  assert.deepEqual(pts, [100, 150, 200]);
  assert.equal(g.maxCombo, 2);
});

test('Combo endet bei einem Teil ohne Reihe', () => {
  const g = newGame();
  setBottom(g, ['.........X', '....XXXXXX']);
  put(g, 'I', 0, 0, 3);
  g.hardDrop();
  assert.equal(g.combo, 0);
  put(g, 'O', 0, 7, 3);
  g.hardDrop();
  assert.equal(g.combo, -1);
});

test('T-Spin Double wird erkannt (1200 Punkte)', () => {
  const g = newGame();
  setBottom(g, ['X.........', '.....X....', 'XXX...XXXX', 'XXXX.XXXXX']);
  g.drain();
  put(g, 'T', 2, 3, ROWS - 3);
  g.lastRot = true;
  g.lastKick = 0;
  g.hardDrop();
  const c = clears(g);
  assert.equal(c[0].label, 'T-SPIN DOUBLE');
  assert.equal(c[0].points, 1200);
  assert.equal(g.tspins, 1);
});

test('Mini T-Spin Single (200 Punkte)', () => {
  const g = newGame();
  setBottom(g, ['X.........', 'X.........', '...XXXXXXX']);
  g.drain();
  put(g, 'T', 0, 0, ROWS - 2);
  g.lastRot = true;
  g.lastKick = 0;
  g.hardDrop();
  const c = clears(g);
  assert.equal(c[0].label, 'MINI T-SPIN SINGLE');
  assert.equal(c[0].points, 200);
});

test('Ohne Drehung als letzte Bewegung kein T-Spin', () => {
  const g = newGame();
  setBottom(g, ['X.........', '.....X....', 'XXX...XXXX', 'XXXX.XXXXX']);
  g.drain();
  put(g, 'T', 2, 3, ROWS - 3);
  g.lastRot = false;
  g.hardDrop();
  assert.equal(clears(g)[0].label, 'DOUBLE');
});

test('Halten: tauschen, nur einmal pro Teil', () => {
  const g = newGame();
  const first = g.piece.type, next = g.queue[0];
  assert.ok(g.holdPiece());
  assert.equal(g.hold, first);
  assert.equal(g.piece.type, next);
  assert.equal(g.holdPiece(), false);
  g.hardDrop();
  const now = g.piece.type;
  assert.ok(g.holdPiece());
  assert.equal(g.piece.type, first);
  assert.equal(g.hold, now);
});

test('Einrasten nach 500 ms am Boden', () => {
  const g = newGame({ gravity: K.NEVER });
  g.dropBy(99);
  g.update(499);
  assert.equal(g.pieces, 0);
  g.update(2);
  assert.equal(g.pieces, 1);
});

test('Bewegen am Boden setzt die Zeit zurück, aber höchstens 15-mal', () => {
  const g = newGame({ gravity: K.NEVER });
  put(g, 'T', 0, 3, 3);
  g.dropBy(99);
  for (let i = 0; i < 15; i++) {
    g.update(400);
    assert.equal(g.pieces, 0, 'Reset ' + i);
    g.shift(i % 2 ? 1 : -1);
  }
  g.update(400);
  g.shift(1); // kein Reset mehr
  g.update(150);
  assert.equal(g.pieces, 1);
});

test('Schwerkraft Level 1: eine Reihe pro Sekunde', () => {
  const g = newGame();
  const y = g.piece.y;
  g.update(999);
  assert.equal(g.piece.y, y);
  g.update(2);
  assert.equal(g.piece.y, y + 1);
});

test('Level steigt alle 10 Reihen, Startlevel zählt mit', () => {
  const g = newGame({ startLevel: 5 });
  g.lines = 9;
  setBottom(g, ['.........X', '....XXXXXX']);
  put(g, 'I', 0, 0, 3);
  g.hardDrop();
  assert.equal(g.level, 6);
  assert.ok(g.drain().some((e) => e.t === 'level'));
});

test('Game Over: Block kann nicht erscheinen', () => {
  const g = newGame();
  g.board[K.SPAWN_Y][4] = 8;
  g.spawn('T');
  assert.equal(g.status, 'over');
});

test('Game Over: Teil rastet ganz über dem Feld ein', () => {
  const g = newGame();
  g.board[2][4] = 8;
  g.board[2][5] = 8;
  put(g, 'O', 0, 4, 0);
  g.hardDrop();
  assert.equal(g.status, 'over');
});

test('Sprint endet bei 40 Reihen', () => {
  const g = newGame({ mode: 'sprint' });
  g.lines = 39;
  setBottom(g, ['.........X', '....XXXXXX']);
  put(g, 'I', 0, 0, 3);
  g.hardDrop();
  assert.equal(g.status, 'won');
});

test('Ultra endet nach 2 Minuten', () => {
  const g = newGame({ mode: 'ultra', gravity: K.NEVER });
  for (let i = 0; i < 100; i++) g.update(1300);
  assert.equal(g.status, 'won');
  assert.equal(g.time, 120000);
});

test('Practice: kein Game Over, Rückgängig stellt das Feld wieder her', () => {
  const g = newGame({ mode: 'practice', gravity: K.NEVER, lockDelay: K.NEVER });
  const before = JSON.stringify(g.board);
  const type = g.piece.type;
  g.hardDrop();
  assert.notEqual(JSON.stringify(g.board), before);
  assert.ok(g.undo());
  assert.equal(JSON.stringify(g.board), before);
  assert.equal(g.piece.type, type);
  g.board[K.SPAWN_Y][4] = 8;
  g.spawn('T');
  assert.equal(g.status, 'playing');
  assert.ok(g.drain().some((e) => e.t === 'reset'));
});

test('Speichern und Laden ergibt denselben Zustand', () => {
  const g = newGame();
  K.botPlay(g);
  K.botPlay(g);
  const s = g.serialize();
  const h = K.Game.restore(s);
  assert.deepEqual(h.serialize(), s);
  K.botPlay(g);
  K.botPlay(h);
  assert.deepEqual(h.serialize(), g.serialize());
});

function checkInvariants(g) {
  assert.equal(g.board.length, ROWS);
  for (const r of g.board) {
    assert.equal(r.length, COLS);
    assert.ok(!r.every((v) => v), 'volle Reihe übrig');
    for (const v of r) assert.ok(v >= 0 && v <= 8);
  }
  if (g.piece) assert.ok(g.fits(g.piece.type, g.piece.rot, g.piece.x, g.piece.y), 'Teil steckt im Block');
}

test('Bot spielt 3000 Teile ohne Regelbruch', () => {
  let total = 0;
  for (const seed of [1, 2, 3]) {
    const g = new K.Game({ seed }).start();
    let last = 0;
    for (let i = 0; i < 1000 && g.status === 'playing'; i++) {
      K.botPlay(g);
      checkInvariants(g);
      assert.ok(g.score >= last);
      last = g.score;
      g.drain();
    }
    total += g.lines;
  }
  assert.ok(total > 600, 'Bot räumt zu wenig ab: ' + total);
});

test('Zufällige Eingaben in allen Modi: keine Fehler, keine Überlappung', () => {
  for (const mode of K.MODE_IDS) {
    for (let seed = 1; seed <= 4; seed++) {
      const g = new K.Game({ mode, seed, gravity: mode === 'practice' ? K.NEVER : null }).start();
      let s = seed * 9973;
      const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < 4000 && g.status === 'playing'; i++) {
        const a = Math.floor(r() * 10);
        if (a === 0) g.shift(-1, 1 + Math.floor(r() * 3));
        else if (a === 1) g.shift(1, 1 + Math.floor(r() * 3));
        else if (a === 2) g.rotate(1);
        else if (a === 3) g.rotate(-1);
        else if (a === 4) g.rotate(2);
        else if (a === 5) g.holdPiece();
        else if (a === 6) g.setSoftDrop(r() < 0.5);
        else if (a === 7 && r() < 0.3) g.hardDrop();
        else if (a === 8) g.undo();
        else g.update(r() * 300);
        checkInvariants(g);
        g.drain();
      }
    }
  }
});
