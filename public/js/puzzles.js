// Tactical Situations & Puzzle Trainer for Master Tic-Tac-Toe

class TacticsTrainer {
  constructor(gameInstance, onPuzzleSolved) {
    this.game = gameInstance;
    this.onPuzzleSolved = onPuzzleSolved;
    this.puzzles = [];
    this.currentIndex = 0;
    this.userRating = parseInt(localStorage.getItem('mttt_puzzle_rating') || '1000', 10);
    this.activePuzzle = null;
    this.stepIndex = 0;
    this.hintUsed = false;
  }

  async loadPuzzles() {
    try {
      const res = await fetch('/api/puzzles');
      const data = await res.json();
      this.puzzles = data.puzzles;
      this.initPuzzle(0);
    } catch (err) {
      console.error('Failed to load puzzles:', err);
    }
  }

  initPuzzle(index) {
    if (!this.puzzles || this.puzzles.length === 0) return;
    this.currentIndex = index % this.puzzles.length;
    this.activePuzzle = this.puzzles[this.currentIndex];
    this.stepIndex = 0;
    this.hintUsed = false;

    const puz = this.activePuzzle;
    this.game.state = JSON.parse(JSON.stringify(puz.initialState));
    this.game.historyStates = [JSON.parse(JSON.stringify(this.game.state))];
    this.game.viewIndex = 0;
    this.game.lastMove = null;
    this.game.bestMoveHint = null;

    this.renderPuzzleCard();
  }

  renderPuzzleCard() {
    const cardEl = document.getElementById('puzzle-card-info');
    if (!cardEl || !this.activePuzzle) return;

    cardEl.innerHTML = `
      <div class="puzzle-header-row">
        <span class="puzzle-tag">${this.activePuzzle.theme}</span>
        <span class="puzzle-elo">Rating: <strong>${this.activePuzzle.rating}</strong></span>
      </div>
      <h3 class="puzzle-title">${this.activePuzzle.title}</h3>
      <p class="puzzle-desc">${this.activePuzzle.description}</p>
      <div class="puzzle-status-msg" id="puzzle-feedback">
        <span class="pulse-dot"></span> Find the winning move for <strong>${this.activePuzzle.turn}</strong>
      </div>
      <div class="puzzle-btn-bar">
        <button class="action-btn hint-btn" id="btn-puz-hint">💡 Hint</button>
        <button class="action-btn skip-btn" id="btn-puz-next">Next Situation ❯</button>
      </div>
    `;

    document.getElementById('btn-puz-hint').onclick = () => this.showHint();
    document.getElementById('btn-puz-next').onclick = () => this.nextPuzzle();
    this.updateUserRatingDisplay();
  }

  showHint() {
    if (!this.activePuzzle) return;
    this.hintUsed = true;
    const sol = this.activePuzzle.solution[this.stepIndex];
    if (sol) {
      this.game.bestMoveHint = sol;
      window.app.renderBoard();
      const fb = document.getElementById('puzzle-feedback');
      if (fb) {
        fb.innerHTML = `💡 <strong>Hint:</strong> ${this.activePuzzle.hint}`;
        fb.className = 'puzzle-status-msg hint-text';
      }
    }
  }

  handlePlayerMove(move) {
    if (!this.activePuzzle) return false;
    const sol = this.activePuzzle.solution[this.stepIndex];
    if (!sol) return false;

    const isCorrect = move.boardIdx === sol.boardIdx && move.cellIdx === sol.cellIdx;
    const fb = document.getElementById('puzzle-feedback');

    if (isCorrect) {
      this.stepIndex++;
      this.game.applyMove(move);

      if (this.stepIndex >= this.activePuzzle.solution.length) {
        if (window.soundManager) window.soundManager.playBrilliant();
        const delta = this.hintUsed ? 5 : 15;
        this.userRating += delta;
        localStorage.setItem('mttt_puzzle_rating', this.userRating.toString());
        this.updateUserRatingDisplay();

        if (fb) {
          fb.innerHTML = `⭐ <strong>Tactical Objective Achieved! (+${delta} Rating)</strong>`;
          fb.className = 'puzzle-status-msg success-text';
        }
        if (this.onPuzzleSolved) this.onPuzzleSolved(this.activePuzzle);
      } else {
        if (window.soundManager) window.soundManager.playMove();
        if (fb) {
          fb.innerHTML = `✓ Correct move. Complete the continuation.`;
        }
      }
      return true;
    } else {
      if (window.soundManager) window.soundManager.playBlunder();
      const delta = 10;
      this.userRating = Math.max(500, this.userRating - delta);
      localStorage.setItem('mttt_puzzle_rating', this.userRating.toString());
      this.updateUserRatingDisplay();

      if (fb) {
        fb.innerHTML = `❌ <strong>Suboptimal move (-${delta} Rating). Try again.</strong>`;
        fb.className = 'puzzle-status-msg error-text';
      }
      return false;
    }
  }

  nextPuzzle() {
    this.initPuzzle(this.currentIndex + 1);
    window.app.renderBoard();
  }

  updateUserRatingDisplay() {
    const el = document.getElementById('puzzle-user-rating');
    if (el) el.textContent = this.userRating;
  }
}

window.TacticsTrainer = TacticsTrainer;
