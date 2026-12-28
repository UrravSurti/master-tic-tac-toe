"""
Co-op Anything Fuzzer for Master Tic-Tac-Toe
Verifies invariant oracles:
1. No double move applied
2. Active board constraint strictly honored
3. Macro win line validity
4. Replay determinism (state hash match across two independent replays)
"""

import random
import hashlib
from typing import List, Dict, Optional, Tuple

WIN_LINES = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6]
]

def check_lines(cells: List[Optional[str]]) -> Optional[str]:
    for a, b, c in WIN_LINES:
        if cells[a] and cells[a] != 'T' and cells[a] == cells[b] == cells[c]:
            return cells[a]
    if all(c is not None for c in cells):
        return 'T'
    return None

class UltimateTTT:
    def __init__(self):
        self.boards = [[None]*9 for _ in range(9)]
        self.macro = [None]*9
        self.turn = 'X'
        self.active_board = -1
        self.winner = None
        self.move_count = 0
        self.history = []

    def get_legal_moves(self) -> List[Tuple[int, int]]:
        if self.winner:
            return []
        
        valid_boards = []
        if self.active_board != -1 and self.macro[self.active_board] is None:
            valid_boards.append(self.active_board)
        else:
            valid_boards = [b for b in range(9) if self.macro[b] is None]

        moves = []
        for b in valid_boards:
            for c in range(9):
                if self.boards[b][c] is None:
                    moves.append((b, c))
        return moves

    def make_move(self, b: int, c: int):
        assert self.winner is None, "Game already concluded"
        assert self.macro[b] is None, f"Board {b} already won/drawn"
        if self.active_board != -1 and self.macro[self.active_board] is None:
            assert b == self.active_board, f"Must play in board {self.active_board}"
        assert self.boards[b][c] is None, f"Cell ({b}, {c}) occupied"

        current = self.turn
        self.boards[b][c] = current
        self.move_count += 1

        # Check mini board win
        mini_res = check_lines(self.boards[b])
        if mini_res:
            self.macro[b] = mini_res

        # Check macro win
        macro_res = check_lines(self.macro)
        if macro_res:
            self.winner = macro_res
        elif all(m is not None for m in self.macro):
            x_c = self.macro.count('X')
            o_c = self.macro.count('O')
            if x_c > o_c: self.winner = 'X'
            elif o_c > x_c: self.winner = 'O'
            else: self.winner = 'T'

        # Next active board
        if self.macro[c] is None:
            self.active_board = c
        else:
            self.active_board = -1

        self.turn = 'O' if current == 'X' else 'X'
        self.history.append((current, b, c))

    def state_hash(self) -> str:
        s = ":".join("".join(c or "_" for c in b) for b in self.boards)
        m = "".join(x or "_" for x in self.macro)
        raw = f"{s}|{m}|{self.turn}|{self.active_board}|{self.winner or '_'}"
        return hashlib.sha256(raw.encode()).hexdigest()[:16]

def run_fuzzer(num_games: int = 50, seed: int = 42):
    random.seed(seed)
    print(f"[*] Starting Co-op Anything Fuzzing Suite: {num_games} complete matches...")

    for game_idx in range(1, num_games + 1):
        game = UltimateTTT()
        shadow_replay = UltimateTTT()

        while not game.winner:
            legal = game.get_legal_moves()
            if not legal:
                # No moves left -> draw
                game.winner = 'T'
                break
            
            b, c = random.choice(legal)
            game.make_move(b, c)
            shadow_replay.make_move(b, c)

            # Invariant 1: State hash must strictly match shadow replay
            assert game.state_hash() == shadow_replay.state_hash(), \
                f"DESYNC DETECTED at ply {game.move_count} in game {game_idx}!"

            # Invariant 2: Active board constraint
            if game.active_board != -1 and not game.winner:
                assert game.macro[game.active_board] is None, \
                    f"Active board {game.active_board} is finished but still set!"

        # Invariant 3: Winner validation
        if game.winner and game.winner != 'T':
            macro_check = check_lines(game.macro)
            if macro_check:
                assert game.winner == macro_check, "Winner does not match macro line!"

    print(f"[+] ALL INVARIANTS SATISFIED: {num_games} matches played with zero desyncs or violations. PASS!")

if __name__ == "__main__":
    run_fuzzer(50)
