// Application Orchestrator for Master Tic-Tac-Toe

class App {
  constructor() {
    this.game = new MasterTTTGame();
    this.currentMode = 'bots'; // 'bots', 'online', 'puzzles', 'analysis', 'pass_and_play'
    this.playerSide = 'X';
    this.isBoardFlipped = false;
    this.theme = localStorage.getItem('mttt_theme') || 'calm-mist';
    this.playerStats = JSON.parse(localStorage.getItem('mttt_player_stats') || JSON.stringify({
      elo: 1200,
      wins: 0,
      losses: 0,
      draws: 0
    }));

    // Clocks
    this.clocks = { X: 180, O: 180 };
    this.timeControl = { baseSeconds: 180, increment: 2 };
    this.clockTimer = null;

    // Subsystems
    this.reviewModal = new GameReviewModal();
    this.soundManager = window.soundManager;
    this.botManager = new BotManager(this.game, (move) => this.onBotMove(move));
    this.puzzlesTrainer = new TacticsTrainer(this.game, () => this.onPuzzleSuccess());
    this.multiplayer = new MultiplayerClient(
      this.game,
      (msg) => this.onRemoteMoveReceived(msg),
      (msg) => this.onRemoteGameStarted(msg),
      (msg) => this.onRemoteGameOver(msg)
    );

    this.init();
  }

  async init() {
    this.applyTheme(this.theme);
    this.bindEvents();
    await this.botManager.loadBots();
    await this.puzzlesTrainer.loadPuzzles();

    const urlParams = new URLSearchParams(window.location.search);
    const roomParam = urlParams.get('room');
    if (roomParam) {
      this.switchTab('online');
      document.getElementById('input-join-code').value = roomParam;
      this.multiplayer.joinRoom(roomParam);
    } else {
      this.switchTab('bots');
    }

    this.renderBoard();
    this.updateEvalBar();
    this.updateUserStatsDisplay();
  }

  bindEvents() {
    document.querySelectorAll('.nav-item').forEach(item => {
      item.addEventListener('click', () => {
        const tab = item.dataset.tab;
        this.switchTab(tab);
      });
    });

    const themeSelect = document.getElementById('theme-select');
    if (themeSelect) {
      themeSelect.value = this.theme;
      themeSelect.addEventListener('change', (e) => {
        this.applyTheme(e.target.value);
      });
    }

    const soundToggle = document.getElementById('sound-toggle');
    if (soundToggle) {
      soundToggle.addEventListener('click', () => {
        const enabled = this.soundManager.toggleSound();
        soundToggle.textContent = enabled ? '🔊' : '🔇';
      });
    }

    document.getElementById('btn-resign').onclick = () => this.handleResign();
    document.getElementById('btn-draw').onclick = () => this.handleDrawOffer();
    document.getElementById('btn-flip').onclick = () => this.flipBoard();
    document.getElementById('btn-hint').onclick = () => this.showBestMoveHint();
    document.getElementById('btn-new-game').onclick = () => this.resetCurrentGame();
    document.getElementById('btn-game-review').onclick = () => this.launchGameReview();
    document.getElementById('btn-change-engine').onclick = () => this.switchTab('bots');
    document.getElementById('btn-back-lobby').onclick = () => this.switchTab('online');

    document.getElementById('btn-hist-start').onclick = () => this.stepHistory(0);
    document.getElementById('btn-hist-prev').onclick = () => this.stepHistory(this.game.viewIndex - 1);
    document.getElementById('btn-hist-next').onclick = () => this.stepHistory(this.game.viewIndex + 1);
    document.getElementById('btn-hist-end').onclick = () => this.stepHistory(this.game.historyStates.length - 1);

    document.getElementById('btn-create-room').onclick = () => {
      const tcVal = document.getElementById('select-time-control').value;
      const tc = this.parseTimeControl(tcVal);
      this.timeControl = tc;
      this.multiplayer.createRoom(tc, 'Player X');
    };

    document.getElementById('btn-join-room').onclick = () => {
      const code = document.getElementById('input-join-code').value.trim();
      if (code) {
        this.multiplayer.joinRoom(code, 'Player O');
      }
    };

    document.getElementById('btn-copy-room').onclick = () => {
      const code = document.getElementById('active-room-code').textContent;
      if (code && code !== '------') {
        const fullUrl = `${window.location.origin}${window.location.pathname}?room=${code}`;
        navigator.clipboard.writeText(fullUrl);
        this.showNotification('Room invite link copied to clipboard!');
      }
    };

    const chatInput = document.getElementById('chat-input');
    const sendChatBtn = document.getElementById('btn-send-chat');
    const sendAction = () => {
      const text = chatInput.value.trim();
      if (text) {
        this.multiplayer.sendChat(text);
        chatInput.value = '';
      }
    };
    if (sendChatBtn) sendChatBtn.onclick = sendAction;
    if (chatInput) {
      chatInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') sendAction();
      });
    }

    document.querySelectorAll('.emoji-btn').forEach(btn => {
      btn.onclick = () => {
        const em = btn.textContent;
        this.multiplayer.sendChat(em, em);
      };
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const banner = document.getElementById('game-end-banner');
        if (banner) banner.classList.add('hidden');
        const reviewModal = document.getElementById('review-modal');
        if (reviewModal) reviewModal.classList.add('hidden');
      }
    });
  }

  parseTimeControl(val) {
    switch (val) {
      case 'bullet_1_1': return { baseSeconds: 60, increment: 1 };
      case 'blitz_3_2': return { baseSeconds: 180, increment: 2 };
      case 'blitz_5_0': return { baseSeconds: 300, increment: 0 };
      case 'rapid_10_0': return { baseSeconds: 600, increment: 0 };
      default: return { baseSeconds: 180, increment: 2 };
    }
  }

  setCenterView({
    title,
    subtitle = '',
    view = 'playfield',
    showRightPanel = true,
    showPuzzlesPanel = false,
    showChatTab = false,
    showChangeEngine = false,
    showBackLobby = false
  }) {
    const titleEl = document.getElementById('page-title');
    const subEl = document.getElementById('page-subtitle');
    if (titleEl) titleEl.textContent = title;
    if (subEl) subEl.textContent = subtitle;

    document.getElementById('panel-bots').classList.toggle('hidden', view !== 'bots-lobby');
    document.getElementById('panel-online').classList.toggle('hidden', view !== 'online-lobby');
    document.getElementById('center-playfield').classList.toggle('hidden', view !== 'playfield');

    document.getElementById('btn-change-engine').classList.toggle('hidden', !showChangeEngine);
    document.getElementById('btn-back-lobby').classList.toggle('hidden', !showBackLobby);

    const layoutEl = document.getElementById('app-layout');
    const rightPanelEl = document.getElementById('right-panel');
    if (layoutEl) layoutEl.classList.toggle('no-right-panel', !showRightPanel);
    if (rightPanelEl) rightPanelEl.classList.toggle('hidden', !showRightPanel);

    document.getElementById('panel-puzzles').classList.toggle('hidden', !showPuzzlesPanel);
    document.getElementById('match-sidebar-wrap').classList.toggle('hidden', showPuzzlesPanel);

    const chatTabBtn = document.getElementById('tab-chat-btn');
    if (chatTabBtn) chatTabBtn.classList.toggle('hidden', !showChatTab);
    if (!showChatTab) {
      document.getElementById('tab-moves-btn').classList.add('active');
      if (chatTabBtn) chatTabBtn.classList.remove('active');
      document.getElementById('panel-moves').classList.remove('hidden');
      document.getElementById('panel-chat').classList.add('hidden');
    }
  }

  switchTab(tab) {
    this.currentMode = tab;
    document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
    document.querySelectorAll(`.nav-item[data-tab="${tab}"]`).forEach(i => i.classList.add('active'));

    if (tab === 'bots') {
      this.stopClock();
      this.setCenterView({
        title: 'AI Engines',
        subtitle: 'Select an engine tier to start a 9×9 match',
        view: 'bots-lobby',
        showRightPanel: false
      });
    } else if (tab === 'online') {
      this.stopClock();
      this.setCenterView({
        title: 'Live Match',
        subtitle: 'Create a private room or join a friend with a 6-character code',
        view: 'online-lobby',
        showRightPanel: false
      });
    } else if (tab === 'puzzles') {
      this.stopClock();
      this.setClocksVisible(false);
      this.setCenterView({
        title: 'Tactics',
        subtitle: 'Find the decisive sequence on the 9×9 Master Grid',
        view: 'playfield',
        showRightPanel: true,
        showPuzzlesPanel: true
      });
      this.puzzlesTrainer.initPuzzle(this.puzzlesTrainer.currentIndex);
      this.renderBoard();
      this.updateEvalBar();
    } else if (tab === 'pass_and_play') {
      this.startPassAndPlay();
    } else if (tab === 'analysis') {
      this.startAnalysisMode();
    }
  }

  setClocksVisible(visible) {
    const elX = document.getElementById('player-clock');
    const elO = document.getElementById('opponent-clock');
    if (elX) elX.classList.toggle('hidden', !visible);
    if (elO) elO.classList.toggle('hidden', !visible);
  }

  startNewBotGame() {
    const bot = this.botManager.selectedBot;
    this.stopClock();
    this.setClocksVisible(false);
    this.setCenterView({
      title: 'AI Engines',
      subtitle: bot ? `Playing vs ${bot.name} (Depth ${bot.depth})` : '9×9 Strategic Match',
      view: 'playfield',
      showRightPanel: true,
      showChangeEngine: true
    });
    this.game.reset();
    this.playerSide = 'X';
    this.renderBoard();
    this.updateEvalBar();
    this.renderMoveHistory();
    document.getElementById('btn-game-review').classList.add('hidden');
    const banner = document.getElementById('game-end-banner');
    if (banner) banner.classList.add('hidden');
  }

  startPassAndPlay() {
    this.stopClock();
    this.setClocksVisible(false);
    this.setCenterView({
      title: 'Pass & Play',
      subtitle: 'Local two-player match on one device',
      view: 'playfield',
      showRightPanel: true
    });
    this.game.reset();
    this.renderBoard();
    this.updateEvalBar();
    this.renderMoveHistory();
    document.getElementById('btn-game-review').classList.add('hidden');
    const banner = document.getElementById('game-end-banner');
    if (banner) banner.classList.add('hidden');
    this.setOpponentInfo('Player 2', '👤', 'Local Opponent', 'LOCAL');
  }

  startAnalysisMode() {
    this.setClocksVisible(false);
    this.setCenterView({
      title: 'Analysis Board',
      subtitle: 'Explore lines freely with live advantage evaluation',
      view: 'playfield',
      showRightPanel: true
    });
    this.game.reset();
    this.stopClock();
    this.renderBoard();
    this.updateEvalBar();
    this.renderMoveHistory();
    const banner = document.getElementById('game-end-banner');
    if (banner) banner.classList.add('hidden');
    this.setOpponentInfo('Evaluation Engine', '🧠', 'Minimax Heuristic', 'ENGINE');
  }

  handleCellClick(boardIdx, cellIdx) {
    if (this.game.state.winner) return;

    if (this.currentMode === 'puzzles') {
      this.puzzlesTrainer.handlePlayerMove({ boardIdx, cellIdx });
      this.renderBoard();
      this.updateEvalBar();
      return;
    }

    if (this.currentMode === 'online') {
      if (this.game.state.turn !== this.multiplayer.myRole) {
        this.showNotification('Not your turn!');
        return;
      }
      if (!this.game.isLegalMove(boardIdx, cellIdx)) {
        this.soundManager.playThreat();
        return;
      }
      this.multiplayer.sendMove({ boardIdx, cellIdx });
      return;
    }

    if (this.currentMode === 'bots') {
      if (this.game.state.turn !== this.playerSide) return;
    }

    const res = this.game.applyMove({ boardIdx, cellIdx });
    if (!res || !res.success) {
      this.soundManager.playThreat();
      return;
    }

    this.onMoveCompleted(res);

    if (this.currentMode === 'bots' && !this.game.state.winner) {
      this.botManager.triggerBotTurn();
    }
  }

  onBotMove(chosenMove) {
    const res = this.game.applyMove(chosenMove);
    if (res && res.success) {
      this.onMoveCompleted(res);
    }
  }

  onRemoteMoveReceived(msg) {
    const res = this.game.applyMove(msg.move);
    if (res && res.success) {
      this.onMoveCompleted(res);
      this.updateClocks(msg.clocks.X, msg.clocks.O);
    }
  }

  onRemoteGameStarted(msg) {
    this.stopClock();
    this.setClocksVisible(true);
    this.setCenterView({
      title: 'Live Match',
      subtitle: `Room ${this.multiplayer.roomId || ''} • You are Player ${this.multiplayer.myRole}`,
      view: 'playfield',
      showRightPanel: true,
      showChatTab: true,
      showBackLobby: true
    });
    const banner = document.getElementById('game-end-banner');
    if (banner) banner.classList.add('hidden');
    const reviewBtn = document.getElementById('btn-game-review');
    if (reviewBtn) reviewBtn.classList.add('hidden');

    this.game.reset();
    this.renderBoard();
    this.renderMoveHistory();
    this.updateEvalBar();
    this.setOpponentInfo(
      this.multiplayer.myRole === 'X' ? msg.players.O.name : msg.players.X.name,
      '⚔️',
      'Live Match',
      'ONLINE'
    );
    this.showNotification('Match Started');
  }

  onRemoteGameOver(msg) {
    this.stopClock();
    this.game.state.winner = (msg.gameState && msg.gameState.winner) ? msg.gameState.winner : msg.winner;
    this.renderBoard();
    this.updateEvalBar();
    this.showGameEndBanner(msg.winner, msg.reason);
  }

  onPuzzleSuccess(puzzle) {
    this.showNotification(`Puzzle Solved: ${puzzle ? puzzle.title : 'Objective Achieved!'}`);
  }

  onMoveCompleted(result) {
    if (result.winner) {
      this.soundManager.playVictory();
      this.stopClock();
      this.showGameEndBanner(result.winner, '3 Sub-Boards in a row');
      this.recordMatchOutcome(result.winner);
    } else if (result.boardWon) {
      this.soundManager.playBoardWin();
    } else {
      this.soundManager.playMove();
    }

    this.renderBoard();
    this.renderMoveHistory();
    this.updateEvalBar();
  }

  recordMatchOutcome(winner) {
    if (winner === 'X') {
      this.playerStats.wins++;
    } else if (winner === 'O') {
      this.playerStats.losses++;
    } else {
      this.playerStats.draws++;
    }
    localStorage.setItem('mttt_player_stats', JSON.stringify(this.playerStats));
    this.updateUserStatsDisplay();
  }

  renderBoard() {
    const container = document.getElementById('board-container');
    if (!container) return;

    container.className = 'board-container master-mode';
    let html = '<div class="macro-grid">';

    for (let b = 0; b < 9; b++) {
      const isBoardWon = this.game.state.macro[b] !== null;
      const winnerMark = this.game.state.macro[b];
      const isActiveBoard = !this.game.state.winner && (
        (this.game.state.activeBoard === -1 && !isBoardWon) ||
        (this.game.state.activeBoard === b && !isBoardWon)
      );

      html += `
        <div class="mini-board ${isActiveBoard ? 'active-board' : ''} ${isBoardWon ? 'board-resolved resolved-' + (winnerMark ? winnerMark.toLowerCase() : 't') : ''}"
             data-board="${b}">
          ${isBoardWon ? `<div class="macro-win-overlay mark-${winnerMark.toLowerCase()}">${winnerMark}</div>` : ''}
          <div class="mini-grid">
      `;

      for (let c = 0; c < 9; c++) {
        const cellVal = this.game.state.boards[b][c];
        const isLast = this.game.lastMove && this.game.lastMove.boardIdx === b && this.game.lastMove.cellIdx === c;
        const isHint = this.game.bestMoveHint && this.game.bestMoveHint.boardIdx === b && this.game.bestMoveHint.cellIdx === c;

        html += `
          <div class="mini-cell ${cellVal ? 'occupied ' + cellVal.toLowerCase() : 'empty'} ${isLast ? 'last-move' : ''} ${isHint ? 'hint-square' : ''}"
               data-board="${b}" data-cell="${c}">
            ${cellVal ? `<span class="mark mark-${cellVal.toLowerCase()}">${cellVal}</span>` : ''}
          </div>
        `;
      }

      html += `
          </div>
        </div>
      `;
    }

    html += '</div>';
    container.innerHTML = html;

    container.querySelectorAll('.mini-cell').forEach(el => {
      el.onclick = () => {
        const b = parseInt(el.dataset.board, 10);
        const c = parseInt(el.dataset.cell, 10);
        this.handleCellClick(b, c);
      };
    });
  }

  updateEvalBar() {
    const barEl = document.getElementById('eval-bar-fill');
    const textEl = document.getElementById('eval-bar-text');
    if (!barEl || !textEl) return;

    const score = window.MasterEngine.evaluate(this.game.state);
    const formatted = window.MasterEngine.formatScore(score, this.game.state.winner);

    const clamped = Math.max(-600, Math.min(600, score));
    const pct = ((clamped + 600) / 1200) * 100;

    barEl.style.height = `${pct}%`;
    barEl.style.width = `${pct}%`;
    textEl.textContent = formatted;
  }

  renderMoveHistory() {
    const listEl = document.getElementById('moves-history-list');
    if (!listEl) return;

    const hist = this.game.state.history;
    let html = '';

    for (let i = 0; i < hist.length; i += 2) {
      const moveNum = Math.floor(i / 2) + 1;
      const moveX = hist[i];
      const moveO = hist[i + 1];

      html += `
        <div class="history-row ${this.game.viewIndex === i + 1 ? 'active-step' : ''}">
          <span class="move-num">${moveNum}.</span>
          <span class="move-notation ${this.game.viewIndex === i + 1 ? 'selected' : ''}" data-idx="${i + 1}">
            ${moveX ? moveX.notation : ''}
          </span>
          <span class="move-notation ${this.game.viewIndex === i + 2 ? 'selected' : ''}" data-idx="${i + 2}">
            ${moveO ? moveO.notation : ''}
          </span>
        </div>
      `;
    }

    listEl.innerHTML = html;
    listEl.scrollTop = listEl.scrollHeight;

    listEl.querySelectorAll('.move-notation').forEach(el => {
      el.onclick = () => {
        const idx = parseInt(el.dataset.idx, 10);
        if (idx) this.stepHistory(idx);
      };
    });
  }

  stepHistory(index) {
    const state = this.game.jumpToMove(index);
    if (state) {
      this.renderBoard();
      this.updateEvalBar();
      this.renderMoveHistory();
    }
  }

  showBestMoveHint() {
    const searchRes = window.MasterEngine.search(this.game.state, 3, -Infinity, Infinity, this.game.state.turn === 'X');
    if (searchRes.bestMove) {
      this.game.bestMoveHint = searchRes.bestMove;
      this.renderBoard();
      this.soundManager.playBrilliant();
      this.showNotification(`Suggested move: ${COORD_MACRO[searchRes.bestMove.boardIdx]}-${COORD_MINI[searchRes.bestMove.cellIdx]}`);
    }
  }

  flipBoard() {
    this.isBoardFlipped = !this.isBoardFlipped;
    const container = document.getElementById('board-container');
    if (container) {
      container.classList.toggle('board-flipped', this.isBoardFlipped);
    }
  }

  handleResign() {
    if (this.game.state.winner) return;
    if (confirm('Resign this match?')) {
      if (this.currentMode === 'online') {
        this.multiplayer.resign();
      } else {
        const winner = this.playerSide === 'X' ? 'O' : 'X';
        this.game.state.winner = winner;
        this.onMoveCompleted({ winner });
      }
    }
  }

  handleDrawOffer() {
    if (this.game.state.winner) return;
    if (this.currentMode === 'online') {
      this.multiplayer.offerDraw();
      this.showNotification('Draw offer transmitted');
    } else {
      if (confirm('Agree to a draw?')) {
        this.game.state.winner = 'T';
        this.onMoveCompleted({ winner: 'T' });
      }
    }
  }

  showGameEndBanner(winner, reason = '') {
    const banner = document.getElementById('game-end-banner');
    const reviewBtn = document.getElementById('btn-game-review');

    if (banner) {
      let title = '';
      if (winner === 'T') title = 'Draw!';
      else title = `Player ${winner} Victory!`;

      banner.innerHTML = `
        <div class="banner-inner">
          <button class="banner-close-btn" id="close-end-banner-btn" aria-label="Close">✕</button>
          <div class="banner-title">${title}</div>
          <button class="banner-review-btn" onclick="window.app.launchGameReview()">📊 Match Review</button>
        </div>
      `;
      const closeBannerBtn = document.getElementById('close-end-banner-btn');
      if (closeBannerBtn) {
        closeBannerBtn.onclick = () => banner.classList.add('hidden');
      }
      banner.classList.remove('hidden');
    }

    if (reviewBtn) {
      reviewBtn.classList.remove('hidden');
    }
  }

  launchGameReview() {
    this.reviewModal.runReview(this.game.state.history, (stepIndex, reviewEntry) => {
      this.stepHistory(stepIndex);
      this.game.bestMoveHint = reviewEntry.bestMove;
      this.renderBoard();
    });
  }

  resetCurrentGame() {
    const banner = document.getElementById('game-end-banner');
    if (banner) banner.classList.add('hidden');
    document.getElementById('btn-game-review').classList.add('hidden');

    if (this.currentMode === 'bots') {
      this.startNewBotGame();
    } else if (this.currentMode === 'online') {
      this.multiplayer.requestRematch();
    } else {
      this.startPassAndPlay();
    }
  }

  resetClocks(seconds = 180, inc = 2) {
    this.clocks = { X: seconds, O: seconds };
    this.timeControl = { baseSeconds: seconds, increment: inc };
    this.updateClocks(seconds, seconds);
  }

  startClock() {
    if (this.clockTimer) clearInterval(this.clockTimer);
    if (this.timeControl.baseSeconds <= 0) return;

    this.clockTimer = setInterval(() => {
      if (this.game.state.winner) {
        clearInterval(this.clockTimer);
        return;
      }
      const active = this.game.state.turn;
      this.clocks[active] = Math.max(0, this.clocks[active] - 1);
      this.updateClocks(this.clocks.X, this.clocks.O);

      if (this.clocks[active] <= 10 && this.clocks[active] > 0) {
        this.soundManager.playLowTime();
      }

      if (this.clocks[active] <= 0) {
        clearInterval(this.clockTimer);
        const winner = active === 'X' ? 'O' : 'X';
        this.game.state.winner = winner;
        this.onMoveCompleted({ winner });
        this.showGameEndBanner(winner, 'Time Out');
      }
    }, 1000);
  }

  stopClock() {
    if (this.clockTimer) {
      clearInterval(this.clockTimer);
      this.clockTimer = null;
    }
  }

  updateClocks(timeX, timeO) {
    const format = (sec) => {
      const m = Math.floor(sec / 60);
      const s = Math.floor(sec % 60);
      return `${m}:${s < 10 ? '0' : ''}${s}`;
    };

    const elX = document.getElementById('player-clock');
    const elO = document.getElementById('opponent-clock');

    if (elX) {
      elX.textContent = format(timeX);
      elX.classList.toggle('low-time', timeX <= 15);
      elX.classList.toggle('active-clock', this.game.state.turn === 'X' && !this.game.state.winner);
    }
    if (elO) {
      elO.textContent = format(timeO);
      elO.classList.toggle('low-time', timeO <= 15);
      elO.classList.toggle('active-clock', this.game.state.turn === 'O' && !this.game.state.winner);
    }
  }

  setOpponentInfo(name, avatar, subLabel, title) {
    const n = document.getElementById('opponent-name');
    const a = document.getElementById('opponent-avatar');
    const sub = document.getElementById('opponent-meta-sub');
    const t = document.getElementById('opponent-title');
    if (n) n.textContent = name;
    if (a) a.textContent = avatar;
    if (sub) sub.textContent = subLabel;
    if (t) t.textContent = title;
  }

  applyTheme(themeName) {
    this.theme = themeName;
    localStorage.setItem('mttt_theme', themeName);
    document.body.className = `theme-${themeName}`;
  }

  updateUserStatsDisplay() {
    const winsEl = document.getElementById('stats-wins');
    const lossEl = document.getElementById('stats-losses');
    if (winsEl) winsEl.textContent = this.playerStats.wins;
    if (lossEl) lossEl.textContent = this.playerStats.losses;
  }

  showNotification(msg) {
    const toast = document.createElement('div');
    toast.className = 'toast-alert';
    toast.textContent = msg;
    document.body.appendChild(toast);
    setTimeout(() => toast.classList.add('visible'), 10);
    setTimeout(() => {
      toast.classList.remove('visible');
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }

  appendChatMessage(msg) {
    const box = document.getElementById('chat-messages');
    if (!box) return;

    const row = document.createElement('div');
    row.className = `chat-msg ${msg.sender === this.multiplayer.myRole ? 'own-msg' : ''}`;
    const strong = document.createElement('strong');
    strong.textContent = `${msg.senderName}:`;
    row.appendChild(strong);
    row.appendChild(document.createTextNode(` ${msg.text}`));
    box.appendChild(row);
    box.scrollTop = box.scrollHeight;
  }

  showDrawOfferNotification(fromPlayer) {
    if (confirm(`Player ${fromPlayer} offered a draw. Accept?`)) {
      this.multiplayer.respondDraw(true);
    } else {
      this.multiplayer.respondDraw(false);
    }
  }

  showRematchNotification(fromPlayer) {
    if (confirm(`Player ${fromPlayer} requested a rematch. Accept?`)) {
      this.multiplayer.acceptRematch();
    }
  }
}

window.app = new App();
