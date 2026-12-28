// Master Tic-Tac-Toe Tactical Situations & Puzzles
// All puzzles are designed exclusively for the 9x9 Master Grid

const PUZZLES = [
  {
    id: 'puz-m01',
    mode: 'master',
    title: 'Macro Line Checkmate',
    rating: 900,
    theme: 'Macro Win',
    turn: 'X',
    description: 'X controls sub-boards A1 and B2. Find the move in sub-board C3 to claim C3 and win the entire macro match!',
    initialState: () => {
      const boards = Array.from({ length: 9 }, () => Array(9).fill(null));
      const macro = Array(9).fill(null);
      macro[0] = 'X'; // A1 won
      macro[4] = 'X'; // B2 won
      // Board C3 (idx 8)
      boards[8][0] = 'X';
      boards[8][1] = 'X';
      boards[8][3] = 'O';
      boards[8][4] = 'O';
      return {
        mode: 'master',
        boards,
        macro,
        turn: 'X',
        activeBoard: 8,
        winner: null,
        winningLine: null,
        moveCount: 16,
        history: []
      };
    },
    solution: [{ boardIdx: 8, cellIdx: 2, notation: 'C3-c1!' }],
    hint: 'Complete the 3-in-a-row inside sub-board C3 to complete the diagonal on the macro board.'
  },
  {
    id: 'puz-m02',
    mode: 'master',
    title: 'Sub-Board Redirection',
    rating: 1250,
    theme: 'Board Routing',
    turn: 'X',
    description: 'You are routed to sub-board B2 (center). Route the opponent to an already resolved sub-board (A1) to force a free move on your next turn.',
    initialState: () => {
      const boards = Array.from({ length: 9 }, () => Array(9).fill(null));
      const macro = Array(9).fill(null);
      macro[0] = 'X'; // A1 is already resolved
      boards[4][1] = 'O';
      boards[4][4] = 'X';
      return {
        mode: 'master',
        boards,
        macro,
        turn: 'X',
        activeBoard: 4,
        winner: null,
        winningLine: null,
        moveCount: 11,
        history: []
      };
    },
    solution: [{ boardIdx: 4, cellIdx: 0, notation: 'B2-a1' }],
    hint: 'Playing in cell 0 forces the opponent toward board 0, which is already completed.'
  },
  {
    id: 'puz-m03',
    mode: 'master',
    title: 'Center Board Fork',
    rating: 1550,
    theme: 'Tactical Fork',
    turn: 'X',
    description: 'In center sub-board B2, play the pivotal move that creates simultaneous threats across multiple lines.',
    initialState: () => {
      const boards = Array.from({ length: 9 }, () => Array(9).fill(null));
      const macro = Array(9).fill(null);
      boards[4][0] = 'X';
      boards[4][8] = 'X';
      boards[4][2] = 'O';
      return {
        mode: 'master',
        boards,
        macro,
        turn: 'X',
        activeBoard: 4,
        winner: null,
        winningLine: null,
        moveCount: 15,
        history: []
      };
    },
    solution: [{ boardIdx: 4, cellIdx: 4, notation: 'B2-b2' }],
    hint: 'Securing the center cell in B2 completes a dual diagonal and horizontal threat.'
  },
  {
    id: 'puz-m04',
    mode: 'master',
    title: 'Critical Sector Defense',
    rating: 1750,
    theme: 'Defensive Block',
    turn: 'X',
    description: 'O is threatening to win sub-board A2 on their next turn, which would complete their column win. Intercept it immediately.',
    initialState: () => {
      const boards = Array.from({ length: 9 }, () => Array(9).fill(null));
      const macro = Array(9).fill(null);
      macro[0] = 'O'; // A1 won by O
      macro[6] = 'O'; // A3 won by O
      // A2 is idx 3
      boards[3][0] = 'O';
      boards[3][3] = 'O';
      return {
        mode: 'master',
        boards,
        macro,
        turn: 'X',
        activeBoard: 3,
        winner: null,
        winningLine: null,
        moveCount: 18,
        history: []
      };
    },
    solution: [{ boardIdx: 3, cellIdx: 6, notation: 'A2-a3' }],
    hint: 'Block the vertical column threat on sub-board A2.'
  }
];

module.exports = { PUZZLES };
