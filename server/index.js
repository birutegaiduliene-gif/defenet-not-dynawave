'use strict';

const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');

const app = express();
app.disable('x-powered-by');
app.use(cors({ origin: true }));
app.use(express.json({ limit: '32kb' }));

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
const ALLOWED_GAMES = new Set(['fps', 'sandbox', 'gamejam']);
const GAME_JAM_MIN_VERSION = '1.0.5';
const MASKS = ['####', '××××', '****'];
const BAD_WORDS = /\b(?:fuck(?:ing|ed|er|ers)?|shit(?:ty|ting)?|bitch(?:es)?|asshole|bastard|damn|crap)\b/gi;
const aiRequests = new Map();

function cleanText(value, maxLength) {
  return String(value == null ? '' : value)
    .replace(/[<>]/g, '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}
function cleanName(value) { return cleanText(value || 'Guest', 24) || 'Guest'; }
function cleanMessage(value) {
  return cleanText(value, 180).replace(BAD_WORDS, () => MASKS[Math.floor(Math.random() * MASKS.length)]);
}
function versionAtLeast(version, minimum) {
  const a = String(version || '').split('.').map(n => Number.parseInt(n, 10));
  const b = String(minimum).split('.').map(n => Number.parseInt(n, 10));
  if (a.length !== 3 || a.some(n => !Number.isInteger(n) || n < 0)) return false;
  for (let i = 0; i < 3; i++) {
    const x = a[i] || 0, y = b[i] || 0;
    if (x > y) return true;
    if (x < y) return false;
  }
  return true;
}
function playersFor(room) {
  return Array.from(room.players.values()).map(p => ({ id: p.id, name: p.name }));
}
function publicRoom(room) {
  return { roomId: room.id, gameId: room.gameId, playerCount: room.players.size, maxPlayers: MAX_PLAYERS_PER_ROOM };
}
function broadcastState(room) {
  io.to(room.id).emit('server:state', { ...publicRoom(room), players: playersFor(room) });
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
  if (player) io.to(roomId).emit('player:left', { id: socket.id, name: player.name });
  if (room.players.size === 0) rooms.delete(roomId);
  else broadcastState(room);
}

app.get('/', (_req, res) => res.type('text/plain').send('DYNAWAVE multiplayer server is running.'));
app.get('/health', (_req, res) => res.json({
  ok: true, service: 'DYNAWAVE multiplayer', rooms: rooms.size,
  players: playerRoom.size, uptime: Math.floor(process.uptime())
}));
app.get('/api/rooms', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ rooms: Array.from(rooms.values()).map(publicRoom), totalPlayers: playerRoom.size });
});

app.post('/api/ai/build', async (req, res) => {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return res.status(503).json({ error: 'DYNA AI is not configured yet. Add ANTHROPIC_API_KEY to the Dynaserver environment.' });
  const prompt = cleanText(req.body && req.body.prompt, 1200);
  if (!prompt) return res.status(400).json({ error: 'Describe what you want to build.' });

  const ip = req.ip || (req.socket && req.socket.remoteAddress) || 'unknown';
  const now = Date.now();
  const recent = (aiRequests.get(ip) || []).filter(t => now - t < 5 * 60 * 1000);
  if (recent.length >= 8) return res.status(429).json({ error: 'Please wait a little before sending another build request.' });
  recent.push(now);
  aiRequests.set(ip, recent);

  const existing = Array.isArray(req.body && req.body.objects)
    ? req.body.objects.slice(0, 100).map(o => ({
        name: cleanText(o && o.name, 48),
        position: Array.isArray(o && o.position) ? o.position.slice(0, 3).map(Number) : [0, 0, 0]
      }))
    : [];
  const tool = {
    name: 'create_scene',
    description: 'Create a set of simple editable 3D parts for a DYNA STUDIO scene.',
    input_schema: {
      type: 'object', additionalProperties: false, required: ['objects'],
      properties: {
        objects: {
          type: 'array', minItems: 1, maxItems: 30,
          items: {
            type: 'object', additionalProperties: false, required: ['name', 'position', 'size', 'color'],
            properties: {
              name: { type: 'string', minLength: 1, maxLength: 48 },
              position: { type: 'array', minItems: 3, maxItems: 3, items: { type: 'number' } },
              size: { type: 'array', minItems: 3, maxItems: 3, items: { type: 'number' } },
              color: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' }
            }
          }
        }
      }
    }
  };

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || 'claude-opus-5-5',
        max_tokens: 4096,
        system: 'You are DYNA AI Builder inside DYNA STUDIO. Convert the request into a visually coherent arrangement of editable 3D rectangular parts. Coordinates use X,Y,Z; Y is vertical; place objects on or above ground Y=0. Use sensible scale, varied colors, clear names, and avoid excessive detail. Generate only new objects. Keep the build within roughly 100 studs of origin. Return create_scene tool input only.',
        messages: [{ role: 'user', content: 'Build request: ' + prompt + '\nExisting scene objects (context only): ' + JSON.stringify(existing) }],
        tools: [tool],
        tool_choice: { type: 'tool', name: 'create_scene' }
      })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const message = data && data.error && data.error.message;
      return res.status(response.status === 429 ? 429 : 502).json({ error: message || 'DYNA AI could not complete the build request.' });
    }
    const block = Array.isArray(data.content)
      ? data.content.find(item => item && item.type === 'tool_use' && item.name === 'create_scene')
      : null;
    if (!block || !block.input || !Array.isArray(block.input.objects)) {
      return res.status(502).json({ error: 'The AI returned an invalid scene. Please try a simpler request.' });
    }
    const objects = block.input.objects.slice(0, 30).map((o, i) => ({
      name: cleanText(o.name || ('AI Part ' + (i + 1)), 48) || ('AI Part ' + (i + 1)),
      className: 'Part',
      position: [0, 1, 2].map(n => Math.max(-100, Math.min(100, Number(o.position && o.position[n]) || 0))),
      size: [0, 1, 2].map(n => Math.max(0.2, Math.min(100, Number(o.size && o.size[n]) || 2))),
      color: /^#[0-9a-fA-F]{6}$/.test(o.color || '') ? o.color : '#4c9be8',
      anchored: true
    }));
    if (!objects.length) return res.status(502).json({ error: 'The AI did not create any parts. Try describing the build differently.' });
    res.set('Cache-Control', 'no-store');
    return res.json({ objects, model: process.env.ANTHROPIC_MODEL || 'claude-opus-5-5' });
  } catch (error) {
    console.error('DYNA AI build failed:', error && error.message ? error.message : error);
    return res.status(502).json({ error: 'Could not reach DYNA AI right now. Please try again.' });
  }
});

io.on('connection', socket => {
  socket.emit('server:hello', { service: 'DYNAWAVE multiplayer', supportedGames: Array.from(ALLOWED_GAMES) });

  socket.on('game:join', data => {
    const requestedGame = cleanText(data && data.gameId, 20).toLowerCase();
    if (!ALLOWED_GAMES.has(requestedGame)) {
      socket.emit('game:error', 'That game mode is not available.');
      return;
    }
    if (requestedGame === 'gamejam' && !versionAtLeast(data && data.appVersion, GAME_JAM_MIN_VERSION)) {
      socket.emit('game:error', 'Update DYNAWAVE to version ' + GAME_JAM_MIN_VERSION + ' or newer to join Game Jam.');
      return;
    }
    leaveRoom(socket);
    const name = cleanName(data && data.playerName);
    let room = Array.from(rooms.values()).find(candidate =>
      candidate.gameId === requestedGame && candidate.players.size < MAX_PLAYERS_PER_ROOM
    );
    if (!room) {
      room = {
        id: requestedGame + '-' + Math.random().toString(36).slice(2, 10),
        gameId: requestedGame, players: new Map(), chat: [], createdAt: Date.now()
      };
      rooms.set(room.id, room);
    }
    room.players.set(socket.id, { id: socket.id, name, joinedAt: Date.now() });
    playerRoom.set(socket.id, room.id);
    socket.join(room.id);
    socket.emit('game:joined', {
      ...publicRoom(room), players: playersFor(room), chatHistory: room.chat.slice(-MAX_CHAT_HISTORY)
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
    const messageText = cleanMessage(data && data.text);
    if (!messageText) return;
    const player = room.players.get(socket.id);
    if (!player) return;
    const message = { id: socket.id, name: player.name, text: messageText, at: now };
    room.chat.push(message);
    if (room.chat.length > MAX_CHAT_HISTORY) room.chat.splice(0, room.chat.length - MAX_CHAT_HISTORY);
    io.to(roomId).emit('chat:message', message);
  });
  socket.on('disconnect', () => leaveRoom(socket));
});

const port = Number(process.env.PORT || 10000);
server.listen(port, '0.0.0.0', () => {
  console.log('DYNAWAVE multiplayer listening on port ' + port);
});
