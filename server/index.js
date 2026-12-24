const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');

const app = express();
app.use(cors());
app.get('/health', (_req, res) => res.json({ ok: true, service: 'DYNAWAVE multiplayer', rooms: rooms.size }));
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*', methods: ['GET', 'POST'] }, maxHttpBufferSize: 1e5 });

const rooms = new Map();
const playerRoom = new Map();
const MAX_PLAYERS = 20;
const badWords = /\\b(?:fuck(?:ing|ed|er|ers)?|shit(?:ty|ting)?|bitch(?:es)?|asshole|bastard|damn|crap)\\b/gi;
const masks = ['####', '××××', '****'];
function cleanName(value) {
  return String(value || 'Guest').replace(/[<>\\u0000-\\u001f]/g, '').trim().slice(0, 24) || 'Guest';
}
function cleanMessage(value) {
  return String(value || '').replace(/[<>\\u0000-\\u001f]/g, '').trim().slice(0, 180)
    .replace(badWords, () => masks[Math.floor(Math.random() * masks.length)]);
}
function playersFor(room) {
  return [...room.players.values()].map(({ id, name }) => ({ id, name }));
}
function broadcastState(room) {
  io.to(room.id).emit('server:state', { roomId: room.id, gameId: room.gameId, players: playersFor(room) });
}
function leaveRoom(socket) {
  const id = playerRoom.get(socket.id);
  if (!id) return;
  const room = rooms.get(id);
  playerRoom.delete(socket.id);
  socket.leave(id);
  if (!room) return;
  const player = room.players.get(socket.id);
  room.players.delete(socket.id);
  if (player) io.to(id).emit('player:left', { id: socket.id, name: player.name });
  if (!room.players.size) rooms.delete(id);
  else broadcastState(room);
}
io.on('connection', socket => {
  socket.on('game:join', data => {
    leaveRoom(socket);
    const gameId = ['fps', 'sandbox'].includes(data && data.gameId) ? data.gameId : 'fps';
    const name = cleanName(data && data.playerName);
    let room = [...rooms.values()].find(r => r.gameId === gameId && r.players.size < MAX_PLAYERS);
    if (!room) {
      room = { id: gameId + '-' + Math.random().toString(36).slice(2, 10), gameId, players: new Map() };
      rooms.set(room.id, room);
    }
    room.players.set(socket.id, { id: socket.id, name });
    playerRoom.set(socket.id, room.id);
    socket.join(room.id);
    socket.emit('game:joined', { roomId: room.id, gameId, players: playersFor(room) });
    socket.to(room.id).emit('player:joined', { id: socket.id, name });
    broadcastState(room);
  });
  socket.on('game:leave', () => leaveRoom(socket));
  socket.on('chat:send', data => {
    const id = playerRoom.get(socket.id);
    const room = rooms.get(id);
    if (!room) return socket.emit('chat:error', 'Join a game server before chatting.');
    const now = Date.now();
    if (socket.data.lastChat && now - socket.data.lastChat < 650) return socket.emit('chat:error', 'Please slow down.');
    socket.data.lastChat = now;
    const text = cleanMessage(data && data.text);
    if (!text) return;
    const player = room.players.get(socket.id);
    io.to(id).emit('chat:message', { id: socket.id, name: player.name, text, at: now });
  });
  socket.on('disconnect', () => leaveRoom(socket));
});
const port = Number(process.env.PORT || 10000);
server.listen(port, '0.0.0.0', () => console.log('DYNAWAVE multiplayer listening on ' + port));
