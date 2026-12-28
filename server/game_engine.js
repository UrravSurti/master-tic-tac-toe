// Master / Ultimate Tic-Tac-Toe Engine
// 9 mini-boards nested inside a 3x3 macro grid (81 cells total)

const crypto = require('crypto');

const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], // Rows
  [0, 3, 6], [1, 4, 7], [2, 5, 8], // Columns
  [0, 4, 8], [2, 4, 6]             // Diagonals
];

const COORD_MACRO = ['A1', 'B1', 'C1', 'A2', 'B2', 'C2', 'A3', 'B3', 'C3'];
const COORD_MINI  = ['a1', 'b1', 'c1', 'a2', 'b2', 'c2', 'a3', 'b3', 'c3'];

function checkLines(cells) {
  for (let i = 0; i < WIN_LINES.length; i++) {
    const [a, b, c] = WIN_LINES[i];
    if (cells[a] && cells[a] !== 'T' && cells[a] === cells[b] && cells[a] === cells[c]) {
      return { winner: cells[a], line: [a, b, c] };
    }
  }
  const isFull = cells.every(c => c !== null);
  if (isFull) {
    return { winner: 'T', line: null };
  }
  return null;
}

function createInitialState() {
  return {
    mode: 'master',
    // 9 mini-boards, each with 9 cells
    boards: Array.from({ length: 9 }, () => Array(9).fill(null)),
    // Macro status of the 9 mini boards: null, 'X', 'O', or 'T'
    macro: Array(9).fill(null),
    turn: 'X',
    // activeBoard: index of board (0..8) where the next player MUST play, or -1 for free choice
    activeBoard: -1,
    winner: null,
    winningLine: null,
    moveCount: 0,
    history: []
  };
}

function getLegalMoves(state) {
  if (state.winner) return [];

  const validBoards = [];
  if (state.activeBoard !== -1 && state.macro[state.activeBoard] === null) {
    validBoards.push(state.activeBoard);
  } else {
    // Free choice across any unresolved board
    for (let b = 0; b < 9; b++) {
      if (state.macro[b] === null) {
        validBoards.push(b);
      }
    }
  }

  const moves = [];
  for (const b of validBoards) {
    for (let c = 0; c < 9; c++) {
      if (state.boards[b][c] === null) {
        moves.push({
          boardIdx: b,
          cellIdx: c,
          notation: `${COORD_MACRO[b]}-${COORD_MINI[c]}`
        });
      }
    }
  }

  return moves;
}

function makeMove(state, move) {
  if (state.winner) return state;

  const nextState = JSON.parse(JSON.stringify(state));
  const currentTurn = state.turn;
  const nextTurn = currentTurn === 'X' ? 'O' : 'X';
  const { boardIdx, cellIdx } = move;

  // Validate legality
  if (state.macro[boardIdx] !== null) {
    throw new Error(`Board ${boardIdx} is already concluded`);
  }
  if (state.activeBoard !== -1 && state.activeBoard !== boardIdx && state.macro[state.activeBoard] === null) {
    throw new Error(`Must play on board ${state.activeBoard}`);
  }
  if (state.boards[boardIdx][cellIdx] !== null) {
    throw new Error(`Cell ${cellIdx} on board ${boardIdx} is occupied`);
  }

  nextState.boards[boardIdx][cellIdx] = currentTurn;
  nextState.moveCount++;

  // Check if this mini board was just won
  const miniCheck = checkLines(nextState.boards[boardIdx]);
  let boardWonThisMove = false;
  if (miniCheck) {
    nextState.macro[boardIdx] = miniCheck.winner;
    boardWonThisMove = true;
  }

  // Check if macro board has been won
  const macroCheck = checkLines(nextState.macro);
  if (macroCheck) {
    nextState.winner = macroCheck.winner;
    nextState.winningLine = macroCheck.line;
  } else {
    const allMacroSettled = nextState.macro.every(m => m !== null);
    if (allMacroSettled) {
      const xCount = nextState.macro.filter(m => m === 'X').length;
      const oCount = nextState.macro.filter(m => m === 'O').length;
      if (xCount > oCount) nextState.winner = 'X';
      else if (oCount > xCount) nextState.winner = 'O';
      else nextState.winner = 'T';
    }
  }

  // Calculate next activeBoard
  if (nextState.macro[cellIdx] === null) {
    nextState.activeBoard = cellIdx;
  } else {
    // Board is resolved; opponent gets free choice
    nextState.activeBoard = -1;
  }

  const notation = `${COORD_MACRO[boardIdx]}-${COORD_MINI[cellIdx]}` +
    (boardWonThisMove ? '!' : '') +
    (nextState.winner ? (nextState.winner === 'T' ? '=' : '#') : '');

  nextState.turn = nextState.winner ? currentTurn : nextTurn;
  nextState.history.push({
    player: currentTurn,
    boardIdx,
    cellIdx,
    boardWon: boardWonThisMove ? nextState.macro[boardIdx] : null,
    notation,
    moveIndex: nextState.moveCount
  });

  return nextState;
}

// Deterministic state hash for co-op sync validation
function computeStateHash(state) {
  const boardsStr = state.boards.map(b => b.map(c => c || '_').join('')).join(':');
  const macroStr = state.macro.map(m => m || '_').join('');
  const serialized = `${boardsStr}|${macroStr}|${state.turn}|${state.activeBoard}|${state.winner || '_'}`;
  return crypto.createHash('sha256').update(serialized).digest('hex').substring(0, 16);
}

// Position Evaluation for Minimax and Advantage Bar (+ values favor X, - values favor O)
function evaluatePosition(state) {
  if (state.winner === 'X') return 10000;
  if (state.winner === 'O') return -10000;
  if (state.winner === 'T') return 0;

  let score = 0;

  // 1. Macro board lines evaluation
  for (const line of WIN_LINES) {
    const macroCounts = { X: 0, O: 0 };
    for (const b of line) {
      if (state.macro[b] === 'X') macroCounts.X++;
      if (state.macro[b] === 'O') macroCounts.O++;
    }
    if (macroCounts.X > 0 && macroCounts.O === 0) {
      score += macroCounts.X === 2 ? 300 : (macroCounts.X === 1 ? 40 : 0);
    } else if (macroCounts.O > 0 && macroCounts.X === 0) {
      score -= macroCounts.O === 2 ? 300 : (macroCounts.O === 1 ? 40 : 0);
    }
  }

  // Macro center board is heavily strategic
  if (state.macro[4] === 'X') score += 150;
  if (state.macro[4] === 'O') score -= 150;

  // Macro corner boards
  for (const corner of [0, 2, 6, 8]) {
    if (state.macro[corner] === 'X') score += 50;
    if (state.macro[corner] === 'O') score -= 50;
  }

  // 2. Micro boards potential evaluation
  for (let b = 0; b < 9; b++) {
    if (state.macro[b] !== null) continue;

    const board = state.boards[b];
    const boardWeight = (b === 4) ? 2.0 : ([0, 2, 6, 8].includes(b) ? 1.4 : 1.0);

    for (const line of WIN_LINES) {
      const counts = { X: 0, O: 0 };
      for (const idx of line) {
        if (board[idx] === 'X') counts.X++;
        if (board[idx] === 'O') counts.O++;
      }
      if (counts.X > 0 && counts.O === 0) {
        score += (counts.X === 2 ? 18 : 3) * boardWeight;
      } else if (counts.O > 0 && counts.X === 0) {
        score -= (counts.O === 2 ? 18 : 3) * boardWeight;
      }
    }

    if (board[4] === 'X') score += 4 * boardWeight;
    if (board[4] === 'O') score -= 4 * boardWeight;
  }

  if (state.activeBoard === -1) {
    if (state.turn === 'X') score += 20;
    else score -= 20;
  }

  return Math.round(score);
}

// Alpha-beta minimax engine
function minimax(state, depth, alpha, beta, isMaximizing) {
  if (depth === 0 || state.winner !== null) {
    return { score: evaluatePosition(state), bestMove: null };
  }

  const legalMoves = getLegalMoves(state);
  if (legalMoves.length === 0) {
    return { score: evaluatePosition(state), bestMove: null };
  }

  let bestMove = legalMoves[0];

  if (isMaximizing) {
    let maxEval = -Infinity;
    for (const move of legalMoves) {
      const nextState = makeMove(state, move);
      const res = minimax(nextState, depth - 1, alpha, beta, false);
      if (res.score > maxEval) {
        maxEval = res.score;
        bestMove = move;
      }
      alpha = Math.max(alpha, res.score);
      if (beta <= alpha) break;
    }
    return { score: maxEval, bestMove };
  } else {
    let minEval = Infinity;
    for (const move of legalMoves) {
      const nextState = makeMove(state, move);
      const res = minimax(nextState, depth - 1, alpha, beta, true);
      if (res.score < minEval) {
        minEval = res.score;
        bestMove = move;
      }
      beta = Math.min(beta, res.score);
      if (beta <= alpha) break;
    }
    return { score: minEval, bestMove };
  }
}

function formatEvalScore(score, winner) {
  if (winner === 'X') return '+WIN';
  if (winner === 'O') return '-WIN';
  if (Math.abs(score) >= 9000) {
    return score > 0 ? '+WIN' : '-WIN';
  }
  const scaled = (score / 50).toFixed(1);
  return scaled > 0 ? `+${scaled}` : `${scaled}`;
}

module.exports = {
  createInitialState,
  getLegalMoves,
  makeMove,
  checkLines,
  evaluatePosition,
  minimax,
  formatEvalScore,
  computeStateHash,
  WIN_LINES,
  COORD_MACRO,
  COORD_MINI
};
