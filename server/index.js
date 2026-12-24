'use strict';

const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
  maxHttpBufferSize: 100_000,
  pingInterval: 25_000,
  pingTimeout: 20_000
});

const rooms = new Map();
const playerRoom = new Map();
const MAX_PLAYERS_PER_ROOM = 20;
const MAX_CHAT_HISTORY = 40;
const ALLOWED_GAMES = new Set(['fps', 'sandbox']);
const MASKS = ['####', '××××', '****'];
const BAD_WORDS = /\b(?:fuck(?:ing|ed|er|ers)?|shit(?:ty|ting)?|bitch(?:es)?|asshole|bastard|damn|crap)\b/gi;

function cleanText(value, maxLength) {
  return String(value ?? '')
    .replace(/[<>]/g, '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

function cleanName(value) {
  return cleanText(value || 'Guest', 24) || 'Guest';
}

function cleanMessage(value) {
  return cleanText(value, 180).replace(BAD_WORDS, () => MASKS[Math.floor(Math.random() * MASKS.length)]);
}

function playersFor(room) {
  return [...room.players.values()].map(({ id, name }) => ({ id, name }));
}

function publicRoom(room) {
  return {
    roomId: room.id,
    gameId: room.gameId,
    playerCount: room.players.size,
    maxPlayers: MAX_PLAYERS_PER_ROOM
  };
}

function broadcastState(room) {
  io.to(room.id).emit('server:state', {
    ...publicRoom(room),
    players: playersFor(room)
  });
}

function leaveRoom(socket) {
  const roomId = playerRoom.get(socket.id);
  if (!roomId) return;

  const room = rooms.get(roomId);
  playerRoom.delete(socket.id);
  socket.leave(roomId);
  if (!room) return;

  const player = room.players.get(socket.id);
  room.players.delete(socket.id);

  if (player) {
    io.to(roomId).emit('player:left', { id: socket.id, name: player.name });
  }

  if (room.players.size === 0) {
    rooms.delete(roomId);
  } else {
    broadcastState(room);
  }
}

app.disable('x-powered-by');
app.get('/', (_req, res) => {
  res.type('text/plain').send('DYNAWAVE multiplayer server is running.');
});
app.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'DYNAWAVE multiplayer',
    rooms: rooms.size,
    players: playerRoom.size,
    uptime: Math.floor(process.uptime())
  });
});
app.get('/api/rooms', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({
    rooms: [...rooms.values()].map(publicRoom),
    totalPlayers: playerRoom.size
  });
});

io.on('connection', socket => {
  socket.emit('server:hello', {
    service: 'DYNAWAVE multiplayer',
    supportedGames: [...ALLOWED_GAMES]
  });

  socket.on('game:join', data => {
    const requestedGame = cleanText(data && data.gameId, 20).toLowerCase();
    if (!ALLOWED_GAMES.has(requestedGame)) {
      socket.emit('game:error', 'That game mode is not available.');
      return;
    }

    leaveRoom(socket);

    const name = cleanName(data && data.playerName);
    let room = [...rooms.values()].find(candidate =>
      candidate.gameId === requestedGame &&
      candidate.players.size < MAX_PLAYERS_PER_ROOM
    );

    if (!room) {
      room = {
        id: requestedGame + '-' + Math.random().toString(36).slice(2, 10),
        gameId: requestedGame,
        players: new Map(),
        chat: [],
        createdAt: Date.now()
      };
      rooms.set(room.id, room);
    }

    room.players.set(socket.id, { id: socket.id, name, joinedAt: Date.now() });
    playerRoom.set(socket.id, room.id);
    socket.join(room.id);

    socket.emit('game:joined', {
      ...publicRoom(room),
      players: playersFor(room),
      chatHistory: room.chat.slice(-MAX_CHAT_HISTORY)
    });
    socket.to(room.id).emit('player:joined', { id: socket.id, name });
    broadcastState(room);
  });

  socket.on('game:leave', () => leaveRoom(socket));

  socket.on('chat:send', data => {
    const roomId = playerRoom.get(socket.id);
    const room = roomId && rooms.get(roomId);
    if (!room) {
      socket.emit('chat:error', 'Join a game server before chatting.');
      return;
    }

    const now = Date.now();
    if (socket.data.lastChatAt && now - socket.data.lastChatAt < 650) {
      socket.emit('chat:error', 'Please slow down.');
      return;
    }
    socket.data.lastChatAt = now;

    const text = cleanMessage(data && data.text);
    if (!text) return;

    const player = room.players.get(socket.id);
    if (!player) return;

    const message = {
      id: socket.id,
      name: player.name,
      text,
      at: now
    };
    room.chat.push(message);
    if (room.chat.length > MAX_CHAT_HISTORY) {
      room.chat.splice(0, room.chat.length - MAX_CHAT_HISTORY);
    }
    io.to(roomId).emit('chat:message', message);
  });

  socket.on('disconnect', () => leaveRoom(socket));
});

const port = Number(process.env.PORT || 10000);
server.listen(port, '0.0.0.0', () => {
  console.log('DYNAWAVE multiplayer listening on port ' + port);
});
