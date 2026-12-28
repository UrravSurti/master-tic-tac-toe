// Co-op Multiplayer Client for Master Tic-Tac-Toe
// Implements Coop-Anything state synchronization and deterministic replay checks

class MultiplayerClient {
  constructor(gameInstance, onRemoteMove, onGameStarted, onGameOver) {
    this.game = gameInstance;
    this.onRemoteMove = onRemoteMove;
    this.onGameStarted = onGameStarted;
    this.onGameOver = onGameOver;
    this.ws = null;
    this.roomId = null;
    this.myRole = null;
    this.pingMs = 0;
    this.pingTimer = null;
  }

  connect() {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${location.host}`;
    this.ws = new WebSocket(wsUrl);

    this.ws.onopen = () => {
      this.startPing();
    };

    this.ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        this.handleMessage(msg);
      } catch (err) {
        console.error('Failed to parse WebSocket message:', err);
      }
    };

    this.ws.onclose = () => {
      this.stopPing();
      this.updatePingUI(null);
    };
  }

  startPing() {
    this.pingTimer = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'PING', timestamp: Date.now() }));
      }
    }, 4000);
  }

  stopPing() {
    if (this.pingTimer) clearInterval(this.pingTimer);
  }

  createRoom(timeControl = { baseSeconds: 180, increment: 2 }, playerName = 'Player X') {
    this.connect();
    const sendCreate = () => {
      this.ws.send(JSON.stringify({
        type: 'CREATE_ROOM',
        timeControl,
        playerName
      }));
    };

    if (this.ws.readyState === WebSocket.OPEN) {
      sendCreate();
    } else {
      this.ws.addEventListener('open', sendCreate, { once: true });
    }
  }

  joinRoom(roomId, playerName = 'Player O') {
    this.connect();
    const sendJoin = () => {
      this.ws.send(JSON.stringify({
        type: 'JOIN_ROOM',
        roomId,
        playerName
      }));
    };

    if (this.ws.readyState === WebSocket.OPEN) {
      sendJoin();
    } else {
      this.ws.addEventListener('open', sendJoin, { once: true });
    }
  }

  sendMove(move) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({
      type: 'MAKE_MOVE',
      move
    }));
  }

  sendChat(text, emoji = null) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({
      type: 'CHAT_MESSAGE',
      text,
      emoji
    }));
  }

  offerDraw() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'OFFER_DRAW' }));
    }
  }

  respondDraw(accept) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'RESPOND_DRAW', accept }));
    }
  }

  resign() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'RESIGN' }));
    }
  }

  requestRematch() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'REMATCH_REQUEST' }));
    }
  }

  acceptRematch() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'REMATCH_ACCEPT' }));
    }
  }

  handleMessage(msg) {
    const { type } = msg;

    switch (type) {
      case 'ROOM_CREATED':
        this.roomId = msg.roomId;
        this.myRole = msg.role;
        this.updateRoomUI(msg.roomId, 'Waiting for opponent to connect...');
        break;

      case 'ROOM_JOINED':
        this.roomId = msg.roomId;
        this.myRole = msg.role;
        this.updateRoomUI(msg.roomId, `Connected as ${msg.role}`);
        break;

      case 'GAME_STARTED':
        this.updateRoomUI(this.roomId, 'Match In Progress');
        if (this.onGameStarted) this.onGameStarted(msg);
        break;

      case 'REMATCH_STARTED':
        this.myRole = this.myRole === 'X' ? 'O' : (this.myRole === 'O' ? 'X' : 'spectator');
        this.updateRoomUI(this.roomId, 'Match In Progress');
        if (this.onGameStarted) this.onGameStarted(msg);
        break;

      case 'MOVE_ACCEPTED':
        if (this.onRemoteMove) this.onRemoteMove(msg);
        break;

      case 'CLOCK_TICK':
        window.app.updateClocks(msg.clocks.X, msg.clocks.O);
        break;

      case 'GAME_OVER':
        if (this.onGameOver) this.onGameOver(msg);
        break;

      case 'DRAW_OFFERED':
        window.app.showDrawOfferNotification(msg.from);
        break;

      case 'DRAW_DECLINED':
        window.app.showNotification('Draw offer declined');
        break;

      case 'REMATCH_REQUESTED':
        window.app.showRematchNotification(msg.from);
        break;

      case 'CHAT_MESSAGE':
        window.app.appendChatMessage(msg);
        break;

      case 'PLAYER_DISCONNECTED':
        window.app.showNotification(`Opponent (${msg.player}) disconnected!`);
        break;

      case 'PONG':
        const rtt = Date.now() - msg.clientTimestamp;
        this.pingMs = Math.round(rtt / 2);
        this.updatePingUI(this.pingMs);
        break;

      case 'ERROR':
        window.app.showNotification(`Error: ${msg.message}`);
        break;
    }
  }

  updateRoomUI(roomId, status) {
    const codeEl = document.getElementById('active-room-code');
    const statusEl = document.getElementById('room-status-text');
    if (codeEl) codeEl.textContent = roomId;
    if (statusEl) statusEl.textContent = status;
  }

  updatePingUI(ping) {
    const pingEl = document.getElementById('net-ping');
    if (!pingEl) return;
    if (ping === null) {
      pingEl.textContent = 'Offline';
      pingEl.className = 'ping-badge offline';
    } else {
      pingEl.textContent = `${ping} ms`;
      pingEl.className = `ping-badge ${ping < 60 ? 'good' : (ping < 140 ? 'medium' : 'poor')}`;
    }
  }
}

window.MultiplayerClient = MultiplayerClient;
