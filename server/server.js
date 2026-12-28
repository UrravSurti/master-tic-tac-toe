const express = require('express');
const http = require('http');
const path = require('path');
const WebSocket = require('ws');
const {
  createInitialState,
  getLegalMoves,
  makeMove,
  minimax,
  evaluatePosition,
  formatEvalScore,
  computeStateHash
} = require('./game_engine');
const { analyzeGame } = require('./review_engine');
const { PUZZLES } = require('./puzzles_data');
const { BOTS } = require('./bots_data');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

const PORT = process.env.PORT || 3005;

app.set('trust proxy', 1);
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

app.get('/health', (req, res) => {
  res.json({ status: 'ok', uptime: process.uptime(), rooms: rooms.size });
});

// REST Endpoints
app.get('/api/bots', (req, res) => {
  res.json({ bots: BOTS });
});

app.get('/api/puzzles', (req, res) => {
  const serialized = PUZZLES.map(p => ({
    ...p,
    initialState: typeof p.initialState === 'function' ? p.initialState() : p.initialState
  }));
  res.json({ puzzles: serialized });
});

app.post('/api/review', (req, res) => {
  try {
    const { history } = req.body;
    if (!history || !Array.isArray(history)) {
      return res.status(400).json({ error: 'Valid move history array required' });
    }
    const reviewResult = analyzeGame(history);
    res.json(reviewResult);
  } catch (err) {
    console.error('Error in review analysis:', err);
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/engine/evaluate', (req, res) => {
  try {
    const { state, depth = 3 } = req.body || {};
    if (
      !state ||
      (state.turn !== 'X' && state.turn !== 'O') ||
      !Array.isArray(state.boards) ||
      !Array.isArray(state.macro)
    ) {
      return res.status(400).json({ error: 'Invalid state payload: requires state with turn ("X" or "O"), boards array, and macro array.' });
    }
    const isX = state.turn === 'X';
    const effectiveDepth = Math.min(depth, 4);
    const result = minimax(state, effectiveDepth, -Infinity, Infinity, isX);
    const evalScore = evaluatePosition(state);
    const formatted = formatEvalScore(evalScore, state.winner);
    res.json({
      bestMove: result.bestMove,
      evalScore,
      formatted,
      isTerminal: Math.abs(evalScore) >= 9000
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Multiplayer Room Storage & Flight Recorder
const rooms = new Map();

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

function getPlayerRole(room, ws) {
  if (!room) return null;
  if (room.players.X && room.players.X.ws === ws) return 'X';
  if (room.players.O && room.players.O.ws === ws) return 'O';
  if (room.spectators.includes(ws)) return 'spectator';
  return null;
}

wss.on('connection', (ws) => {
  let currentRoomId = null;

  ws.on('message', (messageRaw) => {
    try {
      const data = JSON.parse(messageRaw);
      const { type } = data;

      switch (type) {
        case 'CREATE_ROOM': {
          const roomId = generateRoomCode();
          const timeControl = data.timeControl || { baseSeconds: 180, increment: 2 };

          const room = {
            id: roomId,
            timeControl,
            gameState: createInitialState(),
            players: {
              X: { ws, name: data.playerName || 'Player X', rating: 1200, timeRemaining: timeControl.baseSeconds },
              O: null
            },
            spectators: [],
            drawOfferedBy: null,
            clockInterval: null,
            lastClockUpdate: null,
            status: 'waiting',
            flightLog: []
          };

          rooms.set(roomId, room);
          currentRoomId = roomId;

          room.flightLog.push({
            event: 'ROOM_CREATED',
            timestamp: Date.now(),
            stateHash: computeStateHash(room.gameState)
          });

          ws.send(JSON.stringify({
            type: 'ROOM_CREATED',
            roomId,
            role: 'X',
            timeControl: room.timeControl,
            gameState: room.gameState
          }));
          break;
        }

        case 'JOIN_ROOM': {
          const roomId = (data.roomId || '').toUpperCase().trim();
          const room = rooms.get(roomId);

          if (!room) {
            ws.send(JSON.stringify({ type: 'ERROR', message: 'Room not found' }));
            return;
          }

          currentRoomId = roomId;

          if (!room.players.O) {
            room.players.O = {
              ws,
              name: data.playerName || 'Player O',
              rating: 1200,
              timeRemaining: room.timeControl.baseSeconds
            };
            room.status = 'playing';
            room.lastClockUpdate = Date.now();

            startRoomClock(room);

            room.flightLog.push({
              event: 'PLAYER_JOINED',
              role: 'O',
              timestamp: Date.now()
            });

            broadcastRoom(room, {
              type: 'GAME_STARTED',
              players: {
                X: { name: room.players.X.name, rating: room.players.X.rating, timeRemaining: room.players.X.timeRemaining },
                O: { name: room.players.O.name, rating: room.players.O.rating, timeRemaining: room.players.O.timeRemaining }
              },
              gameState: room.gameState,
              activeTurn: room.gameState.turn
            });

            ws.send(JSON.stringify({
              type: 'ROOM_JOINED',
              roomId,
              role: 'O',
              timeControl: room.timeControl,
              gameState: room.gameState
            }));
          } else {
            room.spectators.push(ws);

            ws.send(JSON.stringify({
              type: 'ROOM_JOINED',
              roomId,
              role: 'spectator',
              timeControl: room.timeControl,
              gameState: room.gameState,
              players: {
                X: { name: room.players.X.name, rating: room.players.X.rating, timeRemaining: room.players.X.timeRemaining },
                O: { name: room.players.O.name, rating: room.players.O.rating, timeRemaining: room.players.O.timeRemaining }
              }
            }));
          }
          break;
        }

        case 'MAKE_MOVE': {
          if (!currentRoomId) return;
          const room = rooms.get(currentRoomId);
          if (!room || room.status !== 'playing') return;

          const playerRole = getPlayerRole(room, ws);
          if (playerRole !== 'X' && playerRole !== 'O') return;
          if (room.gameState.turn !== playerRole) {
            ws.send(JSON.stringify({ type: 'ERROR', message: 'Not your turn' }));
            return;
          }

          try {
            const move = data.move;
            const nextState = makeMove(room.gameState, move);
            const stateHash = computeStateHash(nextState);
            const lastEntry = nextState.history[nextState.history.length - 1];
            const soundHint = nextState.winner
              ? 'game_over'
              : (lastEntry && lastEntry.boardWon ? 'board_win' : 'move');

            if (room.timeControl.increment > 0 && room.timeControl.baseSeconds > 0) {
              room.players[playerRole].timeRemaining += room.timeControl.increment;
            }

            room.gameState = nextState;

            room.flightLog.push({
              event: 'MOVE_EXECUTED',
              player: playerRole,
              move,
              stateHash,
              timestamp: Date.now()
            });

            if (room.gameState.winner) {
              room.status = 'finished';
              stopRoomClock(room);
            }

            broadcastRoom(room, {
              type: 'MOVE_ACCEPTED',
              move,
              gameState: room.gameState,
              stateHash,
              clocks: {
                X: room.players.X ? room.players.X.timeRemaining : 0,
                O: room.players.O ? room.players.O.timeRemaining : 0
              },
              soundHint
            });
          } catch (err) {
            ws.send(JSON.stringify({ type: 'ERROR', message: err.message }));
          }
          break;
        }

        case 'OFFER_DRAW': {
          if (!currentRoomId) return;
          const room = rooms.get(currentRoomId);
          if (!room || room.status !== 'playing') return;

          const playerRole = getPlayerRole(room, ws);
          if (playerRole !== 'X' && playerRole !== 'O') return;

          room.drawOfferedBy = playerRole;
          const opponentRole = playerRole === 'X' ? 'O' : 'X';
          if (room.players[opponentRole] && room.players[opponentRole].ws.readyState === WebSocket.OPEN) {
            room.players[opponentRole].ws.send(JSON.stringify({
              type: 'DRAW_OFFERED',
              from: playerRole
            }));
          }
          break;
        }

        case 'RESPOND_DRAW': {
          if (!currentRoomId) return;
          const room = rooms.get(currentRoomId);
          if (!room || room.status !== 'playing') return;

          const playerRole = getPlayerRole(room, ws);
          if (playerRole !== 'X' && playerRole !== 'O') return;
          if (!room.drawOfferedBy || room.drawOfferedBy === playerRole) return;

          if (data.accept) {
            room.drawOfferedBy = null;
            room.status = 'finished';
            room.gameState.winner = 'T';
            stopRoomClock(room);
            broadcastRoom(room, {
              type: 'GAME_OVER',
              reason: 'agreement',
              winner: 'T',
              gameState: room.gameState
            });
          } else {
            const targetRole = room.drawOfferedBy;
            room.drawOfferedBy = null;
            if (targetRole && room.players[targetRole] && room.players[targetRole].ws.readyState === WebSocket.OPEN) {
              room.players[targetRole].ws.send(JSON.stringify({ type: 'DRAW_DECLINED' }));
            }
          }
          break;
        }

        case 'RESIGN': {
          if (!currentRoomId) return;
          const room = rooms.get(currentRoomId);
          if (!room || room.status !== 'playing') return;

          const playerRole = getPlayerRole(room, ws);
          if (playerRole !== 'X' && playerRole !== 'O') return;

          const winner = playerRole === 'X' ? 'O' : 'X';
          room.status = 'finished';
          room.gameState.winner = winner;
          stopRoomClock(room);

          broadcastRoom(room, {
            type: 'GAME_OVER',
            reason: 'resignation',
            resignedBy: playerRole,
            winner,
            gameState: room.gameState
          });
          break;
        }

        case 'REMATCH_REQUEST': {
          if (!currentRoomId) return;
          const room = rooms.get(currentRoomId);
          if (!room) return;

          const playerRole = getPlayerRole(room, ws);
          if (playerRole !== 'X' && playerRole !== 'O') return;

          const opponentRole = playerRole === 'X' ? 'O' : 'X';
          if (room.players[opponentRole] && room.players[opponentRole].ws.readyState === WebSocket.OPEN) {
            room.players[opponentRole].ws.send(JSON.stringify({
              type: 'REMATCH_REQUESTED',
              from: playerRole
            }));
          }
          break;
        }

        case 'REMATCH_ACCEPT': {
          if (!currentRoomId) return;
          const room = rooms.get(currentRoomId);
          if (!room || !room.players.X || !room.players.O) return;

          const playerRole = getPlayerRole(room, ws);
          if (playerRole !== 'X' && playerRole !== 'O') return;

          const oldX = room.players.X;
          const oldO = room.players.O;

          room.players.X = oldO;
          room.players.O = oldX;
          room.players.X.timeRemaining = room.timeControl.baseSeconds;
          room.players.O.timeRemaining = room.timeControl.baseSeconds;
          room.drawOfferedBy = null;
          room.gameState = createInitialState();
          room.status = 'playing';
          room.lastClockUpdate = Date.now();

          startRoomClock(room);

          broadcastRoom(room, {
            type: 'REMATCH_STARTED',
            players: {
              X: { name: room.players.X.name, rating: room.players.X.rating, timeRemaining: room.players.X.timeRemaining },
              O: { name: room.players.O.name, rating: room.players.O.rating, timeRemaining: room.players.O.timeRemaining }
            },
            gameState: room.gameState
          });
          break;
        }

        case 'CHAT_MESSAGE': {
          if (!currentRoomId) return;
          const room = rooms.get(currentRoomId);
          if (!room) return;

          const playerRole = getPlayerRole(room, ws) || 'spectator';

          broadcastRoom(room, {
            type: 'CHAT_MESSAGE',
            sender: playerRole,
            senderName: data.senderName || (playerRole === 'X' ? 'Player X' : (playerRole === 'O' ? 'Player O' : 'Spectator')),
            text: data.text,
            emoji: data.emoji || null,
            timestamp: Date.now()
          });
          break;
        }

        case 'PING': {
          ws.send(JSON.stringify({ type: 'PONG', clientTimestamp: data.timestamp, serverTimestamp: Date.now() }));
          break;
        }
      }
    } catch (err) {
      console.error('WebSocket message parsing error:', err);
    }
  });

  ws.on('close', () => {
    if (currentRoomId && rooms.has(currentRoomId)) {
      const room = rooms.get(currentRoomId);
      const playerRole = getPlayerRole(room, ws);

      if (room.status === 'waiting' && playerRole === 'X') {
        stopRoomClock(room);
        rooms.delete(currentRoomId);
        return;
      }

      if (playerRole === 'X' || playerRole === 'O') {
        const opponentRole = playerRole === 'X' ? 'O' : 'X';
        if (
          room.status === 'playing' &&
          room.players[opponentRole] &&
          room.players[opponentRole].ws.readyState === WebSocket.OPEN
        ) {
          room.players[opponentRole].ws.send(JSON.stringify({
            type: 'PLAYER_DISCONNECTED',
            player: playerRole
          }));
        }
      } else if (playerRole === 'spectator') {
        room.spectators = room.spectators.filter(s => s !== ws);
      }
    }
  });
});

function broadcastRoom(room, messageObj) {
  const payload = JSON.stringify(messageObj);
  if (room.players.X && room.players.X.ws.readyState === WebSocket.OPEN) {
    room.players.X.ws.send(payload);
  }
  if (room.players.O && room.players.O.ws.readyState === WebSocket.OPEN) {
    room.players.O.ws.send(payload);
  }
  for (const specWs of room.spectators) {
    if (specWs.readyState === WebSocket.OPEN) {
      specWs.send(payload);
    }
  }
}

function startRoomClock(room) {
  if (room.timeControl.baseSeconds <= 0) return;
  if (room.clockInterval) clearInterval(room.clockInterval);

  room.lastClockUpdate = Date.now();
  room.clockInterval = setInterval(() => {
    if (room.status !== 'playing') {
      clearInterval(room.clockInterval);
      return;
    }

    const now = Date.now();
    const elapsedSeconds = (now - room.lastClockUpdate) / 1000;
    room.lastClockUpdate = now;

    const activeRole = room.gameState.turn;
    const activePlayer = room.players[activeRole];

    if (activePlayer) {
      activePlayer.timeRemaining = Math.max(0, activePlayer.timeRemaining - elapsedSeconds);

      if (activePlayer.timeRemaining <= 0) {
        room.status = 'finished';
        const winner = activeRole === 'X' ? 'O' : 'X';
        room.gameState.winner = winner;
        clearInterval(room.clockInterval);

        broadcastRoom(room, {
          type: 'GAME_OVER',
          reason: 'timeout',
          timeoutPlayer: activeRole,
          winner,
          gameState: room.gameState
        });
      } else {
        broadcastRoom(room, {
          type: 'CLOCK_TICK',
          clocks: {
            X: room.players.X ? room.players.X.timeRemaining : 0,
            O: room.players.O ? room.players.O.timeRemaining : 0
          }
        });
      }
    }
  }, 1000);
}

function stopRoomClock(room) {
  if (room.clockInterval) {
    clearInterval(room.clockInterval);
    room.clockInterval = null;
  }
}

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[Master Tic-Tac-Toe] Tactical Engine running at http://0.0.0.0:${PORT}`);
});
