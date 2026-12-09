/* KASKADE – kleiner Computer-Spieler.
   Spielt im Hauptmenü im Hintergrund und in den Tests tausende Teile zur Prüfung. */
(function (root) {
  'use strict';
  const K = root.K;
  const { COLS, ROWS } = K;

  function fits(board, type, rot, x, y) {
    for (const [cx, cy] of K.CELLS[type][rot]) {
      const bx = x + cx, by = y + cy;
      if (bx < 0 || bx >= COLS || by < 0 || by >= ROWS || board[by][bx]) return false;
    }
    return true;
  }

  function evaluate(board, cleared) {
    let agg = 0, holes = 0, bump = 0, prev = -1, wells = 0;
    const h = [];
    for (let x = 0; x < COLS; x++) {
      let height = 0, seen = false;
      for (let y = 0; y < ROWS; y++) {
        if (board[y][x]) {
          if (!seen) { height = ROWS - y; seen = true; }
        } else if (seen) holes++;
      }
      h.push(height);
      agg += height;
      if (prev >= 0) bump += Math.abs(height - prev);
      prev = height;
    }
    for (let x = 0; x < COLS; x++) {
      const l = x ? h[x - 1] : 99, r = x < COLS - 1 ? h[x + 1] : 99;
      const d = Math.min(l, r) - h[x];
      if (d > 2) wells += d - 2;
    }
    return -0.51 * agg + 0.76 * cleared * cleared - 0.75 * holes - 0.18 * bump - 0.2 * wells;
  }

  function place(board, type, rot, x, y) {
    const b = board.map((r) => r.slice());
    for (const [cx, cy] of K.CELLS[type][rot]) b[y + cy][x + cx] = 1;
    const kept = b.filter((r) => !r.every((v) => v));
    const cleared = ROWS - kept.length;
    while (kept.length < ROWS) kept.unshift(new Array(COLS).fill(0));
    return { board: kept, cleared };
  }

  // Beste Lage (Drehung + Spalte) für ein Teil
  function bestFor(board, type, startY) {
    let best = null;
    const rots = type === 'O' ? 1 : 4;
    for (let rot = 0; rot < rots; rot++) {
      for (let x = -3; x < COLS; x++) {
        if (!fits(board, type, rot, x, startY)) continue;
        let y = startY;
        while (fits(board, type, rot, x, y + 1)) y++;
        const r = place(board, type, rot, x, y);
        const s = evaluate(r.board, r.cleared);
        if (!best || s > best.score) best = { rot, x, score: s };
      }
    }
    return best;
  }

  // Plan für das aktuelle Teil; prüft auch, ob Halten besser wäre
  K.botPlan = function (game) {
    const p = game.piece;
    if (!p) return null;
    const cur = bestFor(game.board, p.type, p.y);
    if (!game.holdUsed) {
      const alt = game.hold || game.queue[0];
      const other = alt ? bestFor(game.board, alt, p.y) : null;
      if (other && cur && other.score > cur.score + 0.5) return { hold: true };
      if (other && !cur) return { hold: true };
    }
    return cur;
  };

  // Ein Zug in kleinen Schritten (für das Menü) oder alles auf einmal (für Tests)
  K.botStep = function (game, plan) {
    const p = game.piece;
    if (!p || !plan) return 'done';
    if (plan.hold) {
      game.holdPiece();
      return 'hold';
    }
    if (p.rot !== plan.rot) {
      const diff = (plan.rot - p.rot + 4) % 4;
      if (!game.rotate(diff === 3 ? -1 : diff === 2 ? 2 : 1)) plan.rot = p.rot;
      return 'rotate';
    }
    if (p.x !== plan.x) {
      if (!game.shift(Math.sign(plan.x - p.x), 1)) plan.x = p.x;
      return 'move';
    }
    game.hardDrop();
    return 'done';
  };

  K.botPlay = function (game) {
    let plan = K.botPlan(game);
    for (let i = 0; i < 40 && game.piece && game.status === 'playing'; i++) {
      const r = K.botStep(game, plan);
      if (r === 'done') return;
      if (r === 'hold') plan = K.botPlan(game);
    }
    if (game.piece) game.hardDrop();
  };
})(typeof window !== 'undefined' ? window : globalThis);
