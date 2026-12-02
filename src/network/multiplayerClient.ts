import type { HeatmapBucketTuple } from '../game/heatmap';
import type { TrackThemeId } from '../game/tracks';
import type {
  ClientMessage,
  RivalSnapshot,
  RoomStatePayload,
  RoomSummary,
  ServerMessage,
} from '../game/types';

export interface MultiplayerListener {
  onConnectionChange?: (connected: boolean, playerId: string | null, onlineCount: number) => void;
  onRoomsList?: (rooms: RoomSummary[], onlineCount: number) => void;
  onRoomState?: (room: RoomStatePayload | null) => void;
  onRaceTick?: (
    status: RoomStatePayload['status'],
    rivals: RivalSnapshot[],
    allPlayers: Map<string, RivalSnapshot>
  ) => void;
  onHeatmapSnapshot?: (
    theme: TrackThemeId,
    buckets: HeatmapBucketTuple[],
    totalSamples: number
  ) => void;
  onError?: (message: string) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private destroyed = false;
  private listener: MultiplayerListener;
  private playerId: string | null = null;
  private onlineCount = 0;
  private currentRoom: RoomStatePayload | null = null;
  private playersMap = new Map<string, RivalSnapshot>();
  private lastEmitTime = 0;
  private lastHeatmapSampleTime = 0;
  private subscribedHeatmapTheme: TrackThemeId = 'tropical';

  constructor(listener: MultiplayerListener) {
    this.listener = listener;
  }

  public getPlayerId(): string | null {
    return this.playerId;
  }

  public getCurrentRoom(): RoomStatePayload | null {
    return this.currentRoom;
  }

  public getRivals(): RivalSnapshot[] {
    const out: RivalSnapshot[] = [];
    for (const [id, p] of this.playersMap.entries()) {
      if (id !== this.playerId) out.push(p);
    }
    return out;
  }

  public isSpectating(): boolean {
    if (!this.currentRoom || !this.playerId) return false;
    return Boolean(this.currentRoom.spectators?.some((s) => s.id === this.playerId));
  }

  public connect() {
    if (this.destroyed) return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws`;

    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        this.send({ type: 'rooms:subscribe' });
        this.send({ type: 'heatmap:subscribe', theme: this.subscribedHeatmapTheme });
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as ServerMessage;
          this.handleServerMessage(msg);
        } catch {
          // Ignore malformed packet
        }
      };

      ws.onclose = () => {
        this.listener.onConnectionChange?.(false, this.playerId, this.onlineCount);
        if (!this.destroyed) {
          this.reconnectTimer = window.setTimeout(() => this.connect(), 2000);
        }
      };

      ws.onerror = () => {
        // Close will trigger reconnect
      };
    } catch {
      this.reconnectTimer = window.setTimeout(() => this.connect(), 2500);
    }
  }

  public disconnect() {
    this.destroyed = true;
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  private send(payload: ClientMessage) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  public createRoom(name: string, color: string, raceGoal = 1200) {
    this.send({ type: 'room:create', name, color, raceGoal });
  }

  public joinRoom(code: string, name: string, color: string) {
    this.send({ type: 'room:join', code: code.trim().toUpperCase(), name, color });
  }

  public spectateRoom(code: string, name: string) {
    this.send({ type: 'room:spectate', code: code.trim().toUpperCase(), name });
  }

  public spectateLive(name: string, raceGoal = 1200) {
    this.send({ type: 'room:spectate_live', name, raceGoal });
  }

  public quickMatch(name: string, color: string) {
    this.send({ type: 'room:quickmatch', name, color });
  }

  public leaveRoom() {
    this.send({ type: 'room:leave' });
    this.currentRoom = null;
    this.playersMap.clear();
    this.listener.onRoomState?.(null);
  }

  public setReady(ready: boolean) {
    this.send({ type: 'room:ready', ready });
  }

  public addBot() {
    this.send({ type: 'room:add_bot' });
  }

  public removeBot(botId: string) {
    this.send({ type: 'room:remove_bot', botId });
  }

  public startRace() {
    this.send({ type: 'room:start' });
  }

  public requestRematch() {
    this.send({ type: 'room:rematch' });
  }

  /**
   * Throttled to ~20Hz (50ms) unless `force` is true (e.g. crossing finish line).
   */
  public emitRiderState(
    payload: {
      z: number;
      x: number;
      y: number;
      speed: number;
      lean: number;
      fish: number;
      alive: boolean;
      dnf?: boolean;
      finished: boolean;
      finishTime: number | null;
      trailPoint?: { x: number; z: number; speed: number };
    },
    force = false
  ) {
    const now = performance.now();
    if (!force && now - this.lastEmitTime < 50) return;
    this.lastEmitTime = now;
    this.send({ type: 'player:state', ...payload });
  }

  public subscribeHeatmap(theme: TrackThemeId) {
    this.subscribedHeatmapTheme = theme;
    this.send({ type: 'heatmap:subscribe', theme });
  }

  public emitHeatmapSamples(
    theme: TrackThemeId,
    trackSeed: number,
    samples: Array<{ x: number; z: number }>
  ) {
    if (samples.length === 0) return;
    const now = performance.now();
    if (now - this.lastHeatmapSampleTime < 1200) return;
    this.lastHeatmapSampleTime = now;
    this.send({ type: 'heatmap:sample', theme, trackSeed, samples: samples.slice(-16) });
  }

  private handleServerMessage(msg: ServerMessage) {
    switch (msg.type) {
      case 'welcome': {
        this.playerId = msg.playerId;
        this.onlineCount = msg.onlineCount;
        this.listener.onConnectionChange?.(true, this.playerId, this.onlineCount);
        return;
      }

      case 'rooms:list': {
        this.onlineCount = msg.onlineCount;
        this.listener.onRoomsList?.(msg.rooms, msg.onlineCount);
        return;
      }

      case 'room:error': {
        this.listener.onError?.(msg.message);
        return;
      }

      case 'room:closed': {
        this.currentRoom = null;
        this.playersMap.clear();
        this.listener.onRoomState?.(null);
        this.listener.onError?.(msg.reason);
        return;
      }

      case 'heatmap:snapshot': {
        this.listener.onHeatmapSnapshot?.(msg.theme, msg.buckets, msg.totalSamples);
        return;
      }

      case 'room:state': {
        this.currentRoom = msg.room;
        const activeIds = new Set<string>();
        for (const p of msg.room.players) {
          activeIds.add(p.id);
          const existing = this.playersMap.get(p.id);
          this.playersMap.set(p.id, {
            id: p.id,
            name: p.name,
            color: p.color,
            isBot: p.isBot,
            z: p.z,
            x: p.x,
            y: p.y,
            speed: p.speed,
            lean: p.lean,
            fish: p.fish,
            alive: p.alive,
            dnf: Boolean(p.dnf),
            finished: p.finished,
            finishTime: p.finishTime,
            trail: p.trail.length > 0 ? p.trail : existing?.trail ?? [],
          });
        }
        for (const id of Array.from(this.playersMap.keys())) {
          if (!activeIds.has(id)) this.playersMap.delete(id);
        }
        this.listener.onRoomState?.(msg.room);
        return;
      }

      case 'race:tick': {
        for (const tickPlayer of msg.players) {
          const entry = this.playersMap.get(tickPlayer.id);
          if (!entry) continue;
          entry.z = tickPlayer.z;
          entry.x = tickPlayer.x;
          entry.y = tickPlayer.y;
          entry.speed = tickPlayer.speed;
          entry.lean = tickPlayer.lean;
          entry.fish = tickPlayer.fish;
          entry.alive = tickPlayer.alive;
          entry.dnf = Boolean(tickPlayer.dnf);
          entry.finished = tickPlayer.finished;
          entry.finishTime = tickPlayer.finishTime;
          if (tickPlayer.trailPoint) {
            const last = entry.trail[entry.trail.length - 1];
            if (!last || Math.hypot(tickPlayer.trailPoint.x - last.x, tickPlayer.trailPoint.z - last.z) >= 1.5) {
              entry.trail.push(tickPlayer.trailPoint);
              if (entry.trail.length > 260) entry.trail.shift();
            }
          }
        }
        this.listener.onRaceTick?.(msg.status, this.getRivals(), this.playersMap);
        return;
      }
    }
  }
}
