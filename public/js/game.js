// Client-side Master Tic-Tac-Toe Game Engine & Grid State

const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6]
];

const COORD_MACRO = ['A1', 'B1', 'C1', 'A2', 'B2', 'C2', 'A3', 'B3', 'C3'];
const COORD_MINI  = ['a1', 'b1', 'c1', 'a2', 'b2', 'c2', 'a3', 'b3', 'c3'];

class MasterTTTGame {
  constructor() {
    this.reset();
  }

  reset() {
    this.state = {
      boards: Array.from({ length: 9 }, () => Array(9).fill(null)),
      macro: Array(9).fill(null),
      turn: 'X',
      activeBoard: -1,
      winner: null,
      winningLine: null,
      moveCount: 0,
      history: []
    };
    this.historyStates = [JSON.parse(JSON.stringify(this.state))];
    this.viewIndex = 0;
    this.lastMove = null;
    this.bestMoveHint = null;
  }

  isLegalMove(boardIdx, cellIdx) {
    if (this.state.winner) return false;
    if (this.state.macro[boardIdx] !== null) return false;
    if (this.state.activeBoard !== -1 && this.state.activeBoard !== boardIdx && this.state.macro[this.state.activeBoard] === null) {
      return false;
    }
    return this.state.boards[boardIdx][cellIdx] === null;
  }

  getLegalMoves() {
    if (this.state.winner) return [];
    const moves = [];

    const validBoards = [];
    if (this.state.activeBoard !== -1 && this.state.macro[this.state.activeBoard] === null) {
      validBoards.push(this.state.activeBoard);
    } else {
      for (let b = 0; b < 9; b++) {
        if (this.state.macro[b] === null) validBoards.push(b);
      }
    }

    for (const b of validBoards) {
      for (let c = 0; c < 9; c++) {
        if (this.state.boards[b][c] === null) {
          moves.push({ boardIdx: b, cellIdx: c });
        }
      }
    }
    return moves;
  }

  applyMove(move) {
    const currentTurn = this.state.turn;
    const nextTurn = currentTurn === 'X' ? 'O' : 'X';
    let boardWon = null;

    const { boardIdx, cellIdx } = move;
    if (!this.isLegalMove(boardIdx, cellIdx)) return false;

    this.state.boards[boardIdx][cellIdx] = currentTurn;
    this.state.moveCount++;
    this.lastMove = { boardIdx, cellIdx, player: currentTurn };

    // Check mini board win
    const miniCheck = this.checkLineWin(this.state.boards[boardIdx]);
    if (miniCheck) {
      this.state.macro[boardIdx] = miniCheck.winner;
      boardWon = miniCheck.winner;
    }

    // Check macro board win
    const macroCheck = this.checkLineWin(this.state.macro);
    if (macroCheck) {
      this.state.winner = macroCheck.winner;
      this.state.winningLine = macroCheck.line;
    } else {
      const allMacroSettled = this.state.macro.every(m => m !== null);
      if (allMacroSettled) {
        const xCount = this.state.macro.filter(m => m === 'X').length;
        const oCount = this.state.macro.filter(m => m === 'O').length;
        if (xCount > oCount) this.state.winner = 'X';
        else if (oCount > xCount) this.state.winner = 'O';
        else this.state.winner = 'T';
      }
    }

    // Next active board
    if (this.state.macro[cellIdx] === null) {
      this.state.activeBoard = cellIdx;
    } else {
      this.state.activeBoard = -1;
    }

    const notation = `${COORD_MACRO[boardIdx]}-${COORD_MINI[cellIdx]}` +
      (boardWon ? '!' : '') +
      (this.state.winner ? (this.state.winner === 'T' ? '=' : '#') : '');

    this.state.turn = this.state.winner ? currentTurn : nextTurn;
    this.state.history.push({
      player: currentTurn,
      boardIdx,
      cellIdx,
      boardWon,
      notation
    });

    this.historyStates.push(JSON.parse(JSON.stringify(this.state)));
    this.viewIndex = this.historyStates.length - 1;
    this.bestMoveHint = null;
    return { success: true, boardWon, winner: this.state.winner };
  }

  checkLineWin(cells) {
    for (let i = 0; i < WIN_LINES.length; i++) {
      const [a, b, c] = WIN_LINES[i];
      if (cells[a] && cells[a] !== 'T' && cells[a] === cells[b] && cells[a] === cells[c]) {
        return { winner: cells[a], line: [a, b, c] };
      }
    }
    if (cells.every(c => c !== null)) {
      return { winner: 'T', line: null };
    }
    return null;
  }

  jumpToMove(index) {
    if (index >= 0 && index < this.historyStates.length) {
      this.viewIndex = index;
      return this.historyStates[index];
    }
    return null;
  }
}

window.MasterTTTGame = MasterTTTGame;
