import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import {
  BIKE_COLORS,
  type ClientMessage,
  type RoomPlayerInfo,
  type RoomStatePayload,
  type RoomSummary,
  type ServerMessage,
} from './src/game/types.ts';
import { DEFAULT_RACE_GOAL, getLevelInfo, getTrackCenterX } from './src/game/trackMath.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MAX_ROOM_PLAYERS = 6;
const TICK_MS = 50; // 20Hz authoritative race broadcast & bot tick

interface ConnectedClient {
  id: string;
  ws: WebSocket;
  roomCode: string | null;
  subscribedToRooms: boolean;
}

interface InternalRoom {
  code: string;
  trackSeed: number;
  raceGoal: number;
  status: 'waiting' | 'countdown' | 'racing' | 'finished';
  countdown: number;
  startTimestamp: number | null;
  players: Map<string, RoomPlayerInfo>;
  countdownTimer: NodeJS.Timeout | null;
  tickInterval: NodeJS.Timeout | null;
  botSeeds: Map<string, { laneBias: number; paceFactor: number; wobbleFreq: number }>;
}

const clients = new Map<string, ConnectedClient>();
const rooms = new Map<string, InternalRoom>();

const BOT_NAMES = ['海鸥阿飞 [AI]', '浪花小蓝 [AI]', '椰风鹈鹕 [AI]', '珊瑚快手 [AI]'];

function generateId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return String(Math.floor(1000 + Math.random() * 9000));
}

function sanitizeName(raw: string): string {
  const trimmed = String(raw || '').trim().slice(0, 14);
  return trimmed.length > 0 ? trimmed : `骑手${Math.floor(100 + Math.random() * 900)}`;
}

function sanitizeColor(raw: string): string {
  const valid = BIKE_COLORS.find((c) => c.bikeHex.toLowerCase() === String(raw || '').toLowerCase());
  return valid ? valid.bikeHex : BIKE_COLORS[0].bikeHex;
}

function sendJson(ws: WebSocket, payload: ServerMessage) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function serializeRoom(room: InternalRoom): RoomStatePayload {
  return {
    code: room.code,
    trackSeed: room.trackSeed,
    raceGoal: room.raceGoal,
    status: room.status,
    countdown: room.countdown,
    startTimestamp: room.startTimestamp,
    players: Array.from(room.players.values()),
  };
}

function getRoomSummaries(): RoomSummary[] {
  const list: RoomSummary[] = [];
  for (const room of rooms.values()) {
    let hostName = '海滨房主';
    for (const p of room.players.values()) {
      if (p.isHost) {
        hostName = p.name;
        break;
      }
    }
    list.push({
      code: room.code,
      hostName,
      playerCount: room.players.size,
      maxPlayers: MAX_ROOM_PLAYERS,
      status: room.status,
      raceGoal: room.raceGoal,
    });
  }
  return list;
}

function broadcastRoomList() {
  const payload: ServerMessage = {
    type: 'rooms:list',
    rooms: getRoomSummaries(),
    onlineCount: clients.size,
  };
  for (const client of clients.values()) {
    if (client.subscribedToRooms) {
      sendJson(client.ws, payload);
    }
  }
}

function broadcastRoomState(room: InternalRoom) {
  const payload: ServerMessage = {
    type: 'room:state',
    room: serializeRoom(room),
  };
  for (const client of clients.values()) {
    if (client.roomCode === room.code) {
      sendJson(client.ws, payload);
    }
  }
}

function clearRoomTimers(room: InternalRoom) {
  if (room.countdownTimer) {
    clearInterval(room.countdownTimer);
    room.countdownTimer = null;
  }
  if (room.tickInterval) {
    clearInterval(room.tickInterval);
    room.tickInterval = null;
  }
}

function resetPlayersForRace(room: InternalRoom) {
  let slot = 0;
  const total = room.players.size;
  for (const player of room.players.values()) {
    const spread = total > 1 ? ((slot / (total - 1)) - 0.5) * 2.8 : 0;
    player.z = 0;
    player.x = getTrackCenterX(0, room.trackSeed) + spread;
    player.y = 0;
    player.speed = 14.5;
    player.lean = 0;
    player.fish = 0;
    player.alive = true;
    player.finished = false;
    player.finishTime = null;
    player.trail = [{ x: player.x, z: 0, speed: 14.5 }];
    slot++;
  }
}

function stepServerBots(room: InternalRoom, dt: number) {
  if (!room.startTimestamp) return;
  const elapsed = (Date.now() - room.startTimestamp) / 1000;

  for (const player of room.players.values()) {
    if (!player.isBot || player.finished) continue;
    const cfg = room.botSeeds.get(player.id) ?? {
      laneBias: 0,
      paceFactor: 0.96,
      wobbleFreq: 0.9,
    };

    const lv = getLevelInfo(player.z);
    const wave = Math.sin(elapsed * cfg.wobbleFreq + cfg.laneBias * 3);
    const targetSpeed = lv.baseSpeed * cfg.paceFactor + wave * 1.15;
    player.speed += (targetSpeed - player.speed) * Math.min(1, dt * 4);
    player.z += player.speed * dt;

    const center = getTrackCenterX(player.z, room.trackSeed);
    const targetX = center + Math.sin(elapsed * 1.25 + cfg.laneBias * 4) * 1.35 + cfg.laneBias * 0.5;
    const prevX = player.x;
    player.x += (targetX - player.x) * Math.min(1, dt * 5);
    player.lean = Math.max(-0.4, Math.min(0.4, -(player.x - prevX) * 2.2));
    player.y = Math.max(0, Math.sin(elapsed * 2.4 + cfg.laneBias * 7) > 0.96 ? 0.85 : 0);

    if (Math.floor(player.z / 7.5) > player.fish) {
      player.fish = Math.floor(player.z / 7.5);
    }

    const lastPt = player.trail[player.trail.length - 1];
    if (!lastPt || Math.hypot(player.x - lastPt.x, player.z - lastPt.z) >= 2.2) {
      player.trail.push({
        x: Number(player.x.toFixed(2)),
        z: Number(player.z.toFixed(2)),
        speed: Number(player.speed.toFixed(1)),
      });
      if (player.trail.length > 260) {
        player.trail.shift();
      }
    }

    if (player.z >= room.raceGoal) {
      player.z = room.raceGoal;
      player.finished = true;
      player.finishTime = Number(elapsed.toFixed(2));
    }
  }
}

function startRoomRaceLoop(room: InternalRoom) {
  clearRoomTimers(room);
  room.status = 'racing';
  room.startTimestamp = Date.now();
  broadcastRoomState(room);
  broadcastRoomList();

  room.tickInterval = setInterval(() => {
    stepServerBots(room, TICK_MS / 1000);

    // Check if all human players finished (or everyone finished)
    let allFinished = true;
    let anyHuman = false;
    let allHumansFinished = true;
    for (const p of room.players.values()) {
      if (!p.finished) allFinished = false;
      if (!p.isBot) {
        anyHuman = true;
        if (!p.finished) allHumansFinished = false;
      }
    }

    const elapsedSec = room.startTimestamp ? (Date.now() - room.startTimestamp) / 1000 : 0;
    if (allFinished || (anyHuman && allHumansFinished && elapsedSec > 3) || elapsedSec > 180) {
      room.status = 'finished';
      clearRoomTimers(room);
      broadcastRoomState(room);
      broadcastRoomList();
      return;
    }

    const tickPayload: ServerMessage = {
      type: 'race:tick',
      status: room.status,
      players: Array.from(room.players.values()).map((p) => ({
        id: p.id,
        z: Number(p.z.toFixed(2)),
        x: Number(p.x.toFixed(2)),
        y: Number(p.y.toFixed(2)),
        speed: Number(p.speed.toFixed(1)),
        lean: Number(p.lean.toFixed(2)),
        fish: p.fish,
        alive: p.alive,
        finished: p.finished,
        finishTime: p.finishTime,
        trailPoint: p.trail[p.trail.length - 1],
      })),
    };

    for (const client of clients.values()) {
      if (client.roomCode === room.code) {
        sendJson(client.ws, tickPayload);
      }
    }
  }, TICK_MS);
}

function startCountdown(room: InternalRoom) {
  clearRoomTimers(room);
  room.trackSeed = Math.floor(1000 + Math.random() * 900000);
  resetPlayersForRace(room);
  room.status = 'countdown';
  room.countdown = 3;
  broadcastRoomState(room);
  broadcastRoomList();

  room.countdownTimer = setInterval(() => {
    room.countdown -= 1;
    if (room.countdown <= 0) {
      if (room.countdownTimer) {
        clearInterval(room.countdownTimer);
        room.countdownTimer = null;
      }
      startRoomRaceLoop(room);
    } else {
      broadcastRoomState(room);
    }
  }, 1000);
}

function removeClientFromRoom(client: ConnectedClient) {
  if (!client.roomCode) return;
  const room = rooms.get(client.roomCode);
  client.roomCode = null;
  if (!room) return;

  const leaving = room.players.get(client.id);
  room.players.delete(client.id);

  // Count remaining human players
  const remainingHumans = Array.from(room.players.values()).filter((p) => !p.isBot);
  if (remainingHumans.length === 0) {
    clearRoomTimers(room);
    rooms.delete(room.code);
    broadcastRoomList();
    return;
  }

  // Migrate host if host left
  if (leaving?.isHost) {
    remainingHumans[0].isHost = true;
    remainingHumans[0].ready = true;
  }

  broadcastRoomState(room);
  broadcastRoomList();
}

function handleMessage(client: ConnectedClient, msg: ClientMessage) {
  switch (msg.type) {
    case 'rooms:subscribe': {
      client.subscribedToRooms = true;
      sendJson(client.ws, {
        type: 'rooms:list',
        rooms: getRoomSummaries(),
        onlineCount: clients.size,
      });
      return;
    }

    case 'room:create': {
      removeClientFromRoom(client);
      const code = generateRoomCode();
      const raceGoal = Math.min(2400, Math.max(400, Number(msg.raceGoal) || DEFAULT_RACE_GOAL));
      const trackSeed = Math.floor(1000 + Math.random() * 900000);
      const player: RoomPlayerInfo = {
        id: client.id,
        name: sanitizeName(msg.name),
        color: sanitizeColor(msg.color),
        ready: true,
        isHost: true,
        isBot: false,
        z: 0,
        x: getTrackCenterX(0, trackSeed),
        y: 0,
        speed: 0,
        lean: 0,
        fish: 0,
        alive: true,
        finished: false,
        finishTime: null,
        trail: [],
      };
      const room: InternalRoom = {
        code,
        trackSeed,
        raceGoal,
        status: 'waiting',
        countdown: 0,
        startTimestamp: null,
        players: new Map([[client.id, player]]),
        countdownTimer: null,
        tickInterval: null,
        botSeeds: new Map(),
      };
      rooms.set(code, room);
      client.roomCode = code;
      broadcastRoomState(room);
      broadcastRoomList();
      return;
    }

    case 'room:join': {
      const code = String(msg.code || '').trim().toUpperCase();
      const room = rooms.get(code);
      if (!room) {
        sendJson(client.ws, { type: 'room:error', message: `房间 ${code} 不存在或已关闭` });
        return;
      }
      if (room.status !== 'waiting') {
        sendJson(client.ws, { type: 'room:error', message: '该房间比赛已经开始' });
        return;
      }
      if (room.players.size >= MAX_ROOM_PLAYERS) {
        sendJson(client.ws, { type: 'room:error', message: '房间已满（最多 6 人）' });
        return;
      }
      removeClientFromRoom(client);
      if (!room.players.has(client.id)) {
        room.players.set(client.id, {
          id: client.id,
          name: sanitizeName(msg.name),
          color: sanitizeColor(msg.color),
          ready: false,
          isHost: false,
          isBot: false,
          z: 0,
          x: getTrackCenterX(0, room.trackSeed),
          y: 0,
          speed: 0,
          lean: 0,
          fish: 0,
          alive: true,
          finished: false,
          finishTime: null,
          trail: [],
        });
      }
      client.roomCode = code;
      broadcastRoomState(room);
      broadcastRoomList();
      return;
    }

    case 'room:quickmatch': {
      // Find an open waiting room with space, else create one
      for (const room of rooms.values()) {
        if (room.status === 'waiting' && room.players.size < MAX_ROOM_PLAYERS) {
          handleMessage(client, {
            type: 'room:join',
            code: room.code,
            name: msg.name,
            color: msg.color,
          });
          return;
        }
      }
      handleMessage(client, {
        type: 'room:create',
        name: msg.name,
        color: msg.color,
        raceGoal: DEFAULT_RACE_GOAL,
      });
      return;
    }

    case 'room:leave': {
      removeClientFromRoom(client);
      return;
    }

    case 'room:ready': {
      if (!client.roomCode) return;
      const room = rooms.get(client.roomCode);
      if (!room || room.status !== 'waiting') return;
      const player = room.players.get(client.id);
      if (player) {
        player.ready = Boolean(msg.ready);
        broadcastRoomState(room);
      }
      return;
    }

    case 'room:add_bot': {
      if (!client.roomCode) return;
      const room = rooms.get(client.roomCode);
      if (!room || room.status !== 'waiting') return;
      const requester = room.players.get(client.id);
      if (!requester?.isHost) return;
      if (room.players.size >= MAX_ROOM_PLAYERS) {
        sendJson(client.ws, { type: 'room:error', message: '房间已满' });
        return;
      }
      const existingBots = Array.from(room.players.values()).filter((p) => p.isBot).length;
      const botId = generateId('bot');
      const colorPreset = BIKE_COLORS[(room.players.size + existingBots) % BIKE_COLORS.length];
      room.players.set(botId, {
        id: botId,
        name: BOT_NAMES[existingBots % BOT_NAMES.length],
        color: colorPreset.bikeHex,
        ready: true,
        isHost: false,
        isBot: true,
        z: 0,
        x: 0,
        y: 0,
        speed: 0,
        lean: 0,
        fish: 0,
        alive: true,
        finished: false,
        finishTime: null,
        trail: [],
      });
      room.botSeeds.set(botId, {
        laneBias: ((existingBots % 3) - 1) * 0.9,
        paceFactor: 0.92 + (existingBots % 3) * 0.055,
        wobbleFreq: 0.8 + (existingBots % 4) * 0.25,
      });
      broadcastRoomState(room);
      broadcastRoomList();
      return;
    }

    case 'room:remove_bot': {
      if (!client.roomCode) return;
      const room = rooms.get(client.roomCode);
      if (!room || room.status !== 'waiting') return;
      const requester = room.players.get(client.id);
      if (!requester?.isHost) return;
      const target = room.players.get(msg.botId);
      if (target?.isBot) {
        room.players.delete(msg.botId);
        room.botSeeds.delete(msg.botId);
        broadcastRoomState(room);
        broadcastRoomList();
      }
      return;
    }

    case 'room:start': {
      if (!client.roomCode) return;
      const room = rooms.get(client.roomCode);
      if (!room || room.status !== 'waiting') return;
      const requester = room.players.get(client.id);
      if (!requester?.isHost) {
        sendJson(client.ws, { type: 'room:error', message: '只有房主可以开始比赛' });
        return;
      }
      startCountdown(room);
      return;
    }

    case 'room:rematch': {
      if (!client.roomCode) return;
      const room = rooms.get(client.roomCode);
      if (!room || room.status !== 'finished') return;
      const requester = room.players.get(client.id);
      if (!requester?.isHost) return;
      room.status = 'waiting';
      room.startTimestamp = null;
      resetPlayersForRace(room);
      broadcastRoomState(room);
      broadcastRoomList();
      return;
    }

    case 'player:state': {
      if (!client.roomCode) return;
      const room = rooms.get(client.roomCode);
      if (!room || room.status !== 'racing') return;
      const player = room.players.get(client.id);
      if (!player) return;

      player.z = Math.max(0, Math.min(room.raceGoal + 50, Number(msg.z) || 0));
      player.x = Number(msg.x) || 0;
      player.y = Math.max(0, Math.min(20, Number(msg.y) || 0));
      player.speed = Math.max(0, Math.min(50, Number(msg.speed) || 0));
      player.lean = Math.max(-1, Math.min(1, Number(msg.lean) || 0));
      player.fish = Math.max(0, Math.floor(Number(msg.fish) || 0));
      player.alive = Boolean(msg.alive);

      if (!player.finished && msg.finished && player.z >= room.raceGoal - 5) {
        player.finished = true;
        const serverElapsed = room.startTimestamp ? (Date.now() - room.startTimestamp) / 1000 : 0;
        player.finishTime = Number(serverElapsed.toFixed(2));
      }

      if (msg.trailPoint) {
        const last = player.trail[player.trail.length - 1];
        if (!last || Math.hypot(msg.trailPoint.x - last.x, msg.trailPoint.z - last.z) >= 1.8) {
          player.trail.push({
            x: Number(msg.trailPoint.x.toFixed(2)),
            z: Number(msg.trailPoint.z.toFixed(2)),
            speed: Number(msg.trailPoint.speed.toFixed(1)),
          });
          if (player.trail.length > 260) {
            player.trail.shift();
          }
        }
      }
      return;
    }
  }
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, onlineCount: clients.size, roomCount: rooms.size });
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: getRoomSummaries(), onlineCount: clients.size });
  });

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws) => {
    const id = generateId('rider');
    const client: ConnectedClient = {
      id,
      ws,
      roomCode: null,
      subscribedToRooms: false,
    };
    clients.set(id, client);

    sendJson(ws, { type: 'welcome', playerId: id, onlineCount: clients.size });
    broadcastRoomList();

    ws.on('message', (raw) => {
      try {
        const parsed = JSON.parse(raw.toString()) as ClientMessage;
        if (parsed && typeof parsed.type === 'string') {
          handleMessage(client, parsed);
        }
      } catch {
        // Ignore malformed packets
      }
    });

    ws.on('close', () => {
      removeClientFromRoom(client);
      clients.delete(id);
      broadcastRoomList();
    });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`[PeliCycle Server] listening on http://0.0.0.0:${PORT} (WS /ws)`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start PeliCycle server:', err);
  process.exit(1);
});
