// Client-side AI Engine & Heuristic Evaluator for Master Tic-Tac-Toe

(function() {
  const WIN_LINES = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6]
  ];

  function evaluate(state) {
    if (state.winner === 'X') return 10000;
    if (state.winner === 'O') return -10000;
    if (state.winner === 'T') return 0;

    let score = 0;

    // Macro line evaluation
    for (const line of WIN_LINES) {
      const counts = { X: 0, O: 0 };
      for (const b of line) {
        if (state.macro[b] === 'X') counts.X++;
        if (state.macro[b] === 'O') counts.O++;
      }
      if (counts.X > 0 && counts.O === 0) {
        score += counts.X === 2 ? 300 : (counts.X === 1 ? 40 : 0);
      } else if (counts.O > 0 && counts.X === 0) {
        score -= counts.O === 2 ? 300 : (counts.O === 1 ? 40 : 0);
      }
    }

    // Macro strategic positions
    if (state.macro[4] === 'X') score += 150;
    if (state.macro[4] === 'O') score -= 150;

    for (const corner of [0, 2, 6, 8]) {
      if (state.macro[corner] === 'X') score += 50;
      if (state.macro[corner] === 'O') score -= 50;
    }

    // Mini board evaluations
    for (let b = 0; b < 9; b++) {
      if (state.macro[b] !== null) continue;
      const board = state.boards[b];
      const weight = (b === 4) ? 2.0 : ([0, 2, 6, 8].includes(b) ? 1.4 : 1.0);

      for (const line of WIN_LINES) {
        const counts = { X: 0, O: 0 };
        for (const idx of line) {
          if (board[idx] === 'X') counts.X++;
          if (board[idx] === 'O') counts.O++;
        }
        if (counts.X > 0 && counts.O === 0) {
          score += (counts.X === 2 ? 18 : 3) * weight;
        } else if (counts.O > 0 && counts.X === 0) {
          score -= (counts.O === 2 ? 18 : 3) * weight;
        }
      }

      if (board[4] === 'X') score += 4 * weight;
      if (board[4] === 'O') score -= 4 * weight;
    }

    return Math.round(score);
  }

  function simulateMove(state, move) {
    const nextState = JSON.parse(JSON.stringify(state));
    const current = state.turn;
    const nextTurn = current === 'X' ? 'O' : 'X';
    const { boardIdx, cellIdx } = move;

    nextState.boards[boardIdx][cellIdx] = current;

    // Mini check
    for (const line of WIN_LINES) {
      const [a, b, c] = line;
      if (nextState.boards[boardIdx][a] &&
          nextState.boards[boardIdx][a] === nextState.boards[boardIdx][b] &&
          nextState.boards[boardIdx][a] === nextState.boards[boardIdx][c]) {
        nextState.macro[boardIdx] = current;
        break;
      }
    }
    if (!nextState.macro[boardIdx] && nextState.boards[boardIdx].every(c => c !== null)) {
      nextState.macro[boardIdx] = 'T';
    }

    // Macro check
    for (const line of WIN_LINES) {
      const [a, b, c] = line;
      if (nextState.macro[a] && nextState.macro[a] !== 'T' &&
          nextState.macro[a] === nextState.macro[b] &&
          nextState.macro[a] === nextState.macro[c]) {
        nextState.winner = nextState.macro[a];
        break;
      }
    }
    if (!nextState.winner && nextState.macro.every(m => m !== null)) {
      const xC = nextState.macro.filter(m => m === 'X').length;
      const oC = nextState.macro.filter(m => m === 'O').length;
      nextState.winner = xC > oC ? 'X' : (oC > xC ? 'O' : 'T');
    }

    if (nextState.macro[cellIdx] === null) {
      nextState.activeBoard = cellIdx;
    } else {
      nextState.activeBoard = -1;
    }
    nextState.turn = nextTurn;
    return nextState;
  }

  function getMoves(state) {
    if (state.winner) return [];
    const validBoards = [];
    if (state.activeBoard !== -1 && state.macro[state.activeBoard] === null) {
      validBoards.push(state.activeBoard);
    } else {
      for (let b = 0; b < 9; b++) {
        if (state.macro[b] === null) validBoards.push(b);
      }
    }

    const moves = [];
    for (const b of validBoards) {
      for (let c = 0; c < 9; c++) {
        if (state.boards[b][c] === null) moves.push({ boardIdx: b, cellIdx: c });
      }
    }
    return moves;
  }

  function search(state, depth, alpha, beta, isMaximizing) {
    if (depth === 0 || state.winner !== null) {
      return { score: evaluate(state), bestMove: null };
    }

    const legalMoves = getMoves(state);
    if (legalMoves.length === 0) {
      return { score: evaluate(state), bestMove: null };
    }

    let bestMove = legalMoves[0];

    if (isMaximizing) {
      let maxEval = -Infinity;
      for (const m of legalMoves) {
        const next = simulateMove(state, m);
        const res = search(next, depth - 1, alpha, beta, false);
        if (res.score > maxEval) {
          maxEval = res.score;
          bestMove = m;
        }
        alpha = Math.max(alpha, res.score);
        if (beta <= alpha) break;
      }
      return { score: maxEval, bestMove };
    } else {
      let minEval = Infinity;
      for (const m of legalMoves) {
        const next = simulateMove(state, m);
        const res = search(next, depth - 1, alpha, beta, true);
        if (res.score < minEval) {
          minEval = res.score;
          bestMove = m;
        }
        beta = Math.min(beta, res.score);
        if (beta <= alpha) break;
      }
      return { score: minEval, bestMove };
    }
  }

  window.MasterEngine = {
    evaluate,
    search,
    getMoves,
    formatScore(score, winner) {
      if (winner === 'X') return '+WIN';
      if (winner === 'O') return '-WIN';
      if (Math.abs(score) >= 9000) return score > 0 ? '+WIN' : '-WIN';
      const val = (score / 50).toFixed(1);
      return val > 0 ? `+${val}` : `${val}`;
    }
  };
})();
