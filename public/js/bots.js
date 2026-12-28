// AI Engine Controller for Master Tic-Tac-Toe

class BotManager {
  constructor(gameInstance, onBotMoveReady) {
    this.game = gameInstance;
    this.onBotMoveReady = onBotMoveReady;
    this.bots = [];
    this.selectedBot = null;
    this.isBotThinking = false;
  }

  async loadBots() {
    try {
      const res = await fetch('/api/bots');
      const data = await res.json();
      this.bots = data.bots;
      this.selectedBot = this.bots[0]; // Default Core-Alpha
      this.renderBotList();
    } catch (err) {
      console.error('Failed to load bots:', err);
    }
  }

  renderBotList() {
    const listEl = document.getElementById('bots-grid');
    if (!listEl) return;

    listEl.innerHTML = this.bots.map(b => `
      <div class="bot-card ${this.selectedBot && this.selectedBot.id === b.id ? 'active' : ''}" data-bot-id="${b.id}">
        <div class="bot-avatar-large">${b.avatar}</div>
        <div class="bot-info-meta">
          <div class="bot-name-row">
            <span class="bot-name">${b.name}</span>
            <span class="bot-title">${b.title}</span>
          </div>
          <div class="bot-elo">Search Depth: <strong>${b.depth}</strong></div>
          <div class="bot-bio">${b.bio}</div>
        </div>
        <button class="bot-select-btn" data-bot-id="${b.id}">Select</button>
      </div>
    `).join('');

    listEl.querySelectorAll('.bot-card').forEach(el => {
      el.addEventListener('click', () => {
        const id = el.dataset.botId;
        this.selectBot(id);
      });
    });
  }

  selectBot(botId) {
    const b = this.bots.find(x => x.id === botId);
    if (!b) return;
    this.selectedBot = b;
    this.renderBotList();

    // Update Opponent Card UI
    const oppName = document.getElementById('opponent-name');
    const oppAvatar = document.getElementById('opponent-avatar');
    const oppMetaSub = document.getElementById('opponent-meta-sub');
    const oppTitle = document.getElementById('opponent-title');

    if (oppName) oppName.textContent = b.name;
    if (oppAvatar) oppAvatar.textContent = b.avatar;
    if (oppMetaSub) oppMetaSub.textContent = `Depth ${b.depth} Search`;
    if (oppTitle) oppTitle.textContent = b.title;

    window.app.startNewBotGame();
  }

  triggerBotTurn() {
    if (!this.selectedBot || this.isBotThinking) return;
    if (this.game.state.winner) return;
    if (this.game.state.turn !== 'O') return;

    this.isBotThinking = true;
    const oppThinkingIndicator = document.getElementById('opponent-thinking');
    if (oppThinkingIndicator) oppThinkingIndicator.classList.remove('hidden');

    const startMoveCount = this.game.state.moveCount;
    const thinkingTime = 300 + Math.random() * 400;

    setTimeout(() => {
      if (
        window.app.currentMode !== 'bots' ||
        this.game.state.moveCount !== startMoveCount ||
        this.game.state.winner ||
        this.game.state.turn !== 'O'
      ) {
        this.isBotThinking = false;
        if (oppThinkingIndicator) oppThinkingIndicator.classList.add('hidden');
        return;
      }

      const legalMoves = this.game.getLegalMoves();
      if (legalMoves.length === 0) {
        this.isBotThinking = false;
        if (oppThinkingIndicator) oppThinkingIndicator.classList.add('hidden');
        return;
      }

      let chosenMove = null;
      const roll = Math.random();
      if (roll < this.selectedBot.randomness) {
        chosenMove = legalMoves[Math.floor(Math.random() * legalMoves.length)];
      } else {
        const depth = this.selectedBot.depth;
        const searchRes = window.MasterEngine.search(this.game.state, depth, -Infinity, Infinity, false);
        chosenMove = searchRes.bestMove || legalMoves[0];
      }

      this.isBotThinking = false;
      if (oppThinkingIndicator) oppThinkingIndicator.classList.add('hidden');

      if (chosenMove) {
        this.onBotMoveReady(chosenMove);
      }
    }, thinkingTime);
  }
}

window.BotManager = BotManager;
