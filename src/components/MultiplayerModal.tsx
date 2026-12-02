import React, { useState } from 'react';
import { Copy, Check, Users, Plus, Trash2, ArrowLeft, Eye } from 'lucide-react';
import {
  BIKE_COLORS,
  type BikeColorPreset,
  type RoomStatePayload,
  type RoomSummary,
} from '../game/types';

interface MultiplayerModalProps {
  connected: boolean;
  playerId: string | null;
  onlineCount: number;
  nickname: string;
  selectedColor: BikeColorPreset;
  rooms: RoomSummary[];
  currentRoom: RoomStatePayload | null;
  errorMsg: string | null;
  onChangeNickname: (name: string) => void;
  onSelectColor: (preset: BikeColorPreset) => void;
  onCreateRoom: (raceGoal: number) => void;
  onJoinRoom: (code: string) => void;
  onQuickMatch: () => void;
  onSpectateRoom: (code: string) => void;
  onSpectateLive: (raceGoal: number) => void;
  onLeaveRoom: () => void;
  onToggleReady: (ready: boolean) => void;
  onAddBot: () => void;
  onRemoveBot: (botId: string) => void;
  onStartRace: () => void;
  onClose: () => void;
}

export const MultiplayerModal: React.FC<MultiplayerModalProps> = ({
  connected,
  playerId,
  onlineCount,
  nickname,
  selectedColor,
  rooms,
  currentRoom,
  errorMsg,
  onChangeNickname,
  onSelectColor,
  onCreateRoom,
  onJoinRoom,
  onQuickMatch,
  onSpectateRoom,
  onSpectateLive,
  onLeaveRoom,
  onToggleReady,
  onAddBot,
  onRemoveBot,
  onStartRace,
  onClose,
}) => {
  const [joinCode, setJoinCode] = useState('');
  const [raceGoal, setRaceGoal] = useState(1200);
  const [copied, setCopied] = useState(false);

  const meInRoom = currentRoom?.players.find((p) => p.id === playerId) ?? null;
  const isSpectatorInRoom = Boolean(
    currentRoom?.spectators?.some((s) => s.id === playerId)
  );
  const isHost = Boolean(meInRoom?.isHost);

  const handleCopyCode = () => {
    if (!currentRoom) return;
    navigator.clipboard?.writeText(currentRoom.code).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-5"
      style={{ backgroundColor: 'rgba(15, 55, 72, 0.56)' }}
      role="dialog"
      aria-modal="true"
      aria-label="多人在线竞技大厅"
    >
      <div className="w-full max-w-[540px] max-h-[90vh] overflow-y-auto rounded-3xl border-[3px] border-[#25384a] bg-[#fffaf0] text-[#25384a] shadow-[0_8px_0_rgba(25,42,58,0.42)] p-5 sm:p-6">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#e5d8c0]">
          <div className="flex items-center gap-2.5">
            <Users className="w-6 h-6 text-[#189ab4]" />
            <h2 className="text-xl sm:text-2xl font-black tracking-tight">多人在线竞技</h2>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-[#4a6678] font-hud-num whitespace-nowrap">
              {connected ? `在线 ${onlineCount} 人` : '连接服务器中...'}
            </span>
            <button
              type="button"
              onClick={currentRoom ? onLeaveRoom : onClose}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border-2 border-[#25384a] bg-white hover:bg-[#f5ebd8] text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {currentRoom ? '离开房间' : '返回首页'}
            </button>
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mt-3 px-3.5 py-2 rounded-xl border border-[#f2a298] bg-[#fff0ee] text-sm font-bold text-[#c9382b]"
          >
            {errorMsg}
          </div>
        )}

        {/* VIEW 1: LOBBY BROWSER */}
        {!currentRoom && (
          <div className="mt-4 flex flex-col gap-4">
            {/* Player Profile Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="rider-nickname" className="block text-xs font-bold text-[#4a6678] mb-1">
                  骑手昵称
                </label>
                <input
                  id="rider-nickname"
                  type="text"
                  maxLength={14}
                  value={nickname}
                  onChange={(e) => onChangeNickname(e.target.value)}
                  placeholder="输入你的昵称"
                  className="w-full px-3.5 py-2 rounded-xl border-2 border-[#25384a] bg-white text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#189ab4]"
                />
              </div>

              <div>
                <span className="block text-xs font-bold text-[#4a6678] mb-1">单车涂装颜色</span>
                <div className="flex items-center gap-2 h-[40px]">
                  {BIKE_COLORS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      aria-label={`选择涂装 ${preset.name}`}
                      onClick={() => onSelectColor(preset)}
                      className={`w-7 h-7 rounded-full border-2 cursor-pointer transition-transform ${
                        preset.id === selectedColor.id
                          ? 'scale-110 border-[#25384a] ring-2 ring-[#f46b55]'
                          : 'border-[#d6c9b2]'
                      }`}
                      style={{ backgroundColor: preset.bikeHex }}
                      title={preset.name}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Race Distance Selector + Quick Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
              <div className="flex items-center gap-1.5 bg-[#efe4ce] p-1 rounded-xl">
                {[800, 1200, 1800].map((dist) => (
                  <button
                    key={dist}
                    type="button"
                    onClick={() => setRaceGoal(dist)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold font-hud-num cursor-pointer whitespace-nowrap ${
                      raceGoal === dist
                        ? 'bg-[#25384a] text-white'
                        : 'text-[#395163] hover:bg-white/70'
                    }`}
                  >
                    {dist}m 赛程
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!connected}
                  data-testid="spectate-live-button"
                  onClick={() => onSpectateLive(raceGoal)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border-2 border-[#25384a] bg-[#0f4c5c] hover:bg-[#0c3f4d] disabled:opacity-50 text-[#ffe484] text-sm font-bold shadow-[0_3px_0_#25384a] cursor-pointer whitespace-nowrap"
                >
                  <Eye className="w-4 h-4" />
                  观战实时赛
                </button>
                <button
                  type="button"
                  disabled={!connected}
                  onClick={onQuickMatch}
                  className="px-3.5 py-2 rounded-xl border-2 border-[#25384a] bg-[#189ab4] hover:bg-[#13859c] disabled:opacity-50 text-white text-sm font-bold shadow-[0_3px_0_#25384a] cursor-pointer whitespace-nowrap"
                >
                  快速匹配
                </button>
                <button
                  type="button"
                  disabled={!connected}
                  onClick={() => onCreateRoom(raceGoal)}
                  className="px-3.5 py-2 rounded-xl border-2 border-[#25384a] bg-[#f46b55] hover:bg-[#e55a44] disabled:opacity-50 text-white text-sm font-bold shadow-[0_3px_0_#25384a] cursor-pointer whitespace-nowrap"
                >
                  创建房间
                </button>
              </div>
            </div>

            {/* Join by Room Code */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (joinCode.trim().length > 0) onJoinRoom(joinCode);
              }}
              className="flex items-center gap-2"
            >
              <label htmlFor="room-code-input" className="sr-only">
                输入 4 位房间码
              </label>
              <input
                id="room-code-input"
                type="text"
                maxLength={6}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="输入好友房间码（如 A7K2）"
                className="flex-1 px-3.5 py-2 rounded-xl border-2 border-[#cfc0a5] bg-white text-sm font-hud-num font-bold uppercase focus:outline-none focus:border-[#25384a]"
              />
              <button
                type="submit"
                disabled={!connected || joinCode.trim().length < 2}
                className="px-4 py-2 rounded-xl border-2 border-[#25384a] bg-[#fff2d9] hover:bg-[#ffe5b8] disabled:opacity-45 text-sm font-bold cursor-pointer whitespace-nowrap"
              >
                加入房间
              </button>
            </form>

            {/* Live Active Rooms List */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-bold text-[#25384a]">公开在线房间</h3>
                <span className="text-xs text-[#597282] font-hud-num">{rooms.length} 个房间</span>
              </div>

              {rooms.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#c9b89c] bg-[#f7efe0] py-6 px-4 text-center text-sm text-[#587182]">
                  暂无公开等待房间，点击上方「创建竞技房间」或「快速匹配」立即开赛。
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {rooms.map((room) => {
                    const joinable = room.status === 'waiting' && room.playerCount < room.maxPlayers;
                    const spectatable = room.status !== 'finished';
                    return (
                      <div
                        key={room.code}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl border-2 border-[#dfd1b8] bg-white"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-hud-num font-black text-base text-[#189ab4]">
                              {room.code}
                            </span>
                            <span className="text-sm font-bold truncate">{room.hostName} 的海岸赛</span>
                          </div>
                          <div className="text-xs text-[#5b7485] font-hud-num">
                            {room.playerCount}/{room.maxPlayers} 人
                            {room.spectatorCount && room.spectatorCount > 0
                              ? ` · ${room.spectatorCount} 观战`
                              : ''}
                            {' · '}
                            {room.raceGoal}m ·{' '}
                            {room.status === 'waiting'
                              ? '等待发车'
                              : room.status === 'countdown'
                                ? '倒计时'
                                : '比赛中'}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {spectatable && (
                            <button
                              type="button"
                              data-testid={`spectate-room-${room.code}`}
                              onClick={() => onSpectateRoom(room.code)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border-2 border-[#25384a] bg-[#0f4c5c] hover:bg-[#0c3f4d] text-[#ffe484] text-xs font-bold cursor-pointer whitespace-nowrap"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              {joinable ? '观战' : '进入观战'}
                            </button>
                          )}
                          {joinable && (
                            <button
                              type="button"
                              onClick={() => onJoinRoom(room.code)}
                              className="px-3.5 py-1.5 rounded-xl border-2 border-[#25384a] bg-[#189ab4] hover:bg-[#13859c] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                            >
                              加入竞技
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* VIEW 2: INSIDE WAITING ROOM */}
        {currentRoom && (
          <div className="mt-4 flex flex-col gap-4">
            {/* Room Code & Share Banner */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl border-2 border-[#d7c6a9] bg-[#f3ead9]">
              <div>
                <div className="text-xs font-bold text-[#526d7d]">房间号（分享给好友同场竞速）</div>
                <div className="flex items-center gap-2 mt-0.5">
                  <span
                    className="font-hud-num text-2xl font-black tracking-widest text-[#1289a1]"
                    data-testid="room-code-display"
                  >
                    {currentRoom.code}
                  </span>
                  <span className="text-xs font-bold text-[#526d7d] font-hud-num">
                    · 赛程 {currentRoom.raceGoal} m
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border-2 border-[#25384a] bg-white hover:bg-[#ffefd4] text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                {copied ? <Check className="w-4 h-4 text-[#16a34a]" /> : <Copy className="w-4 h-4" />}
                {copied ? '已复制房间码' : '复制房间码'}
              </button>
            </div>

            {/* Player Roster */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-bold">
                  参赛骑手 ({currentRoom.players.length}/6)
                </span>
                {isHost && currentRoom.players.length < 6 && (
                  <button
                    type="button"
                    onClick={onAddBot}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#25384a] bg-[#eef9fc] hover:bg-[#d8f3fa] text-xs font-bold text-[#146c80] cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    添加AI陪跑
                  </button>
                )}
              </div>

              <div className="flex flex-col gap-2">
                {currentRoom.players.map((p) => {
                  const isMe = p.id === playerId;
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl border-2 border-[#e2d4bc] bg-white"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-4 h-4 rounded-full border-2 border-[#25384a] shrink-0"
                          style={{ backgroundColor: p.color }}
                        />
                        <span className="font-bold text-sm truncate">
                          {p.name}
                          {isMe ? ' (你)' : ''}
                        </span>
                        {p.isHost && (
                          <span className="text-xs font-bold text-[#d97706] whitespace-nowrap">· 房主</span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          className={`text-xs font-bold whitespace-nowrap ${
                            p.ready ? 'text-[#15803d]' : 'text-[#8c6b3f]'
                          }`}
                        >
                          {p.ready ? '已准备' : '等待准备'}
                        </span>
                        {isHost && p.isBot && (
                          <button
                            type="button"
                            aria-label={`移除 ${p.name}`}
                            onClick={() => onRemoveBot(p.id)}
                            className="p-1 rounded-lg text-[#c9382b] hover:bg-[#fff0ee] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Room Footer Primary Action */}
            <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#e5d8c0]">
              <p className="text-xs text-[#567080]">
                {isSpectatorInRoom
                  ? '你正在以观战模式等待比赛发车，开赛后可随时点击选手列表锁定视角与轨迹。'
                  : isHost
                    ? '可邀好友输入房间码加入，或添加 AI 陪跑立即开赛。'
                    : '等待房主点击发车，全员将同步进入同一条海岸木栈道。'}
              </p>

              {isSpectatorInRoom ? (
                <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border-2 border-[#25384a] bg-[#0f4c5c] text-[#ffe484] text-xs font-bold whitespace-nowrap">
                  <Eye className="w-3.5 h-3.5" />
                  观战等待发车
                </span>
              ) : isHost ? (
                <button
                  type="button"
                  data-start="true"
                  onClick={onStartRace}
                  className="px-6 py-2.5 rounded-2xl border-[3px] border-[#25384a] bg-[#f46b55] hover:bg-[#e55a44] text-white font-bold text-base shadow-[0_4px_0_#25384a] cursor-pointer whitespace-nowrap"
                >
                  开始比赛
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onToggleReady(!meInRoom?.ready)}
                  className={`px-6 py-2.5 rounded-2xl border-[3px] border-[#25384a] font-bold text-base shadow-[0_4px_0_#25384a] cursor-pointer whitespace-nowrap ${
                    meInRoom?.ready
                      ? 'bg-[#e8f7ed] text-[#15803d]'
                      : 'bg-[#189ab4] hover:bg-[#13859c] text-white'
                  }`}
                >
                  {meInRoom?.ready ? '取消准备' : '准备就绪'}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
