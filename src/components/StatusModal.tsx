import React from 'react';
import { CalendarCheck, Film, Share2, Trophy } from 'lucide-react';
import { ACHIEVEMENTS } from '../game/achievements';
import { getDailyQuestSummary } from '../game/dailyQuests';
import { sortRaceRankings } from '../game/trackMath';
import type { HudSnapshot, RoomStatePayload } from '../game/types';
import { TrajectorySummaryChart } from './TrajectorySummaryChart';

interface StatusModalProps {
  hud: HudSnapshot;
  playerName: string;
  playerColor: string;
  isRoomHost: boolean;
  roomStatus?: RoomStatePayload['status'];
  onResume: () => void;
  onRestartSolo: () => void;
  onMultiplayerRematch: () => void;
  onReturnTitle: () => void;
  onOpenAchievements: () => void;
  onOpenDailyQuests?: () => void;
  onOpenReplay?: (openShareDirectly?: boolean) => void;
}

export const StatusModal: React.FC<StatusModalProps> = ({
  hud,
  playerName,
  playerColor,
  isRoomHost,
  roomStatus,
  onResume,
  onRestartSolo,
  onMultiplayerRematch,
  onReturnTitle,
  onOpenAchievements,
  onOpenDailyQuests,
  onOpenReplay,
}) => {
  if (hud.phase !== 'paused' && hud.phase !== 'gameover') return null;

  // Pause Modal (Solo)
  if (hud.phase === 'paused') {
    return (
      <div
        className="fixed inset-0 z-30 flex items-center justify-center p-4"
        style={{ backgroundColor: 'rgba(15, 55, 72, 0.52)' }}
        role="dialog"
        aria-modal="true"
        aria-label="游戏暂停"
      >
        <div className="w-full max-w-[360px] rounded-3xl border-[3px] border-[#25384a] bg-[#fffaf0] text-[#25384a] shadow-[0_8px_0_rgba(25,42,58,0.42)] p-6 text-center">
          <h2 className="text-2xl font-black">暂停骑行</h2>
          <p className="mt-1 text-sm text-[#4e6a7c] font-hud-num">
            当前距离 {hud.distance} m · 小鱼 {hud.fish} 条 · 第 {hud.level} 关
          </p>

          <div className="mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="w-full py-2.5 rounded-2xl border-[3px] border-[#25384a] bg-[#f46b55] hover:bg-[#e55a44] text-white font-bold text-base shadow-[0_4px_0_#25384a] cursor-pointer"
            >
              继续骑行
            </button>
            <button
              type="button"
              onClick={onRestartSolo}
              className="w-full py-2.5 rounded-2xl border-2 border-[#25384a] bg-[#fff2d9] hover:bg-[#ffe5b8] font-bold text-sm cursor-pointer"
            >
              重新开始
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="w-full py-2 rounded-2xl border-2 border-[#d2c3a8] bg-white hover:bg-[#f7efe0] text-[#4e6a7c] font-bold text-sm cursor-pointer"
            >
              返回首页
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Game Over / Race Finish Modal
  const isMultiplayer = hud.mode === 'multiplayer';
  const isSpectating = hud.spectating;
  const localEliminated = !isSpectating && !hud.finished && (hud.dnf || hud.failReason !== null);
  const podium = isMultiplayer
    ? sortRaceRankings([
        ...(isSpectating
          ? []
          : [
              {
                id: '__local__',
                name: `${playerName} (你)`,
                color: playerColor,
                z: hud.distance,
                fish: hud.fish,
                alive: !localEliminated,
                dnf: hud.dnf || localEliminated,
                finished: hud.finished,
                finishTime: hud.finishTime,
              },
            ]),
        ...hud.rivals.map((r) => ({
          id: r.id,
          name: r.name,
          color: r.color,
          z: Math.round(r.z),
          fish: r.fish,
          alive: r.alive,
          dnf: Boolean(r.dnf || !r.alive),
          finished: r.finished,
          finishTime: r.finishTime,
        })),
      ])
    : [];

  const myPlace = isMultiplayer && !isSpectating ? podium.findIndex((p) => p.id === '__local__') + 1 : 0;
  const winner = podium[0] ?? null;

  const failHeadline =
    hud.failReason === 'dnf'
      ? 'DNF · 脱离轨道未完赛'
      : hud.failReason === 'gap'
        ? '掉进木栈道空档啦！'
        : hud.failReason === 'water'
          ? '冲出木栈道啦！'
          : hud.failReason === 'obstacle'
            ? '撞上栈道障碍了！'
            : '鹈鹕骑累啦！';

  const modalHeadline = isMultiplayer
    ? isSpectating
      ? '观战赛已结束'
      : localEliminated
        ? failHeadline
        : myPlace === 1
          ? '冠军冲线！'
          : `第 ${myPlace} 名完赛`
    : failHeadline;

  const modalSubtitle = isMultiplayer
    ? isSpectating
      ? winner
        ? `冠军：${winner.name} · 全程 ${hud.raceGoal} m · 共 ${podium.length} 位选手`
        : `全程 ${hud.raceGoal} m 观战结束`
      : localEliminated
        ? hud.failReason === 'dnf'
          ? `脱离赛道超时，强制结束本场（DNF · 第 ${myPlace} 名）· 推进 ${hud.distance} / ${hud.raceGoal} m`
          : `本场未完赛（DNF · 第 ${myPlace} 名）· 推进 ${hud.distance} / ${hud.raceGoal} m`
        : `耗时 ${hud.finishTime?.toFixed(1) ?? hud.elapsedTime.toFixed(1)} 秒 · 全程 ${hud.raceGoal} m`
    : `本局抵达第 ${hud.level} 关 · 最高纪录 ${hud.bestDistance} m${hud.gapsCleared > 0 ? ` · 跃过空档 ${hud.gapsCleared} 处` : ''}`;

  const unlockedCount = hud.achievementProgress.unlockedIds.length;
  const dailySummary = getDailyQuestSummary(hud.dailyQuestState);

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-5"
      style={{ backgroundColor: 'rgba(15, 55, 72, 0.56)' }}
      role="dialog"
      aria-modal="true"
      aria-label={isMultiplayer ? '多人竞速结算' : '骑行结束'}
      data-testid="status-modal"
    >
      <div className="w-full max-w-[520px] max-h-[92vh] overflow-y-auto rounded-3xl border-[3px] border-[#25384a] bg-[#fffaf0] text-[#25384a] shadow-[0_8px_0_rgba(25,42,58,0.42)] p-5 sm:p-6">
        <div className="text-center">
          <h2 className="text-2xl sm:text-3xl font-black" data-testid="status-modal-headline">
            {modalHeadline}
          </h2>
          <p className="mt-1 text-sm text-[#4e6a7c] font-hud-num" data-testid="status-modal-subtitle">
            {modalSubtitle}
          </p>
        </div>

        {/* 3 Clean Tabular Stat Tiles */}
        <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
          <div className="rounded-2xl border border-[#dfd2ba] bg-white py-2.5 px-2">
            <div className="text-[11px] font-bold text-[#5a7485]">骑行距离</div>
            <div className="mt-0.5 text-xl font-black font-hud-num text-[#1289a1]">
              {hud.distance} m
            </div>
          </div>
          <div className="rounded-2xl border border-[#dfd2ba] bg-white py-2.5 px-2">
            <div className="text-[11px] font-bold text-[#5a7485]">收集小鱼</div>
            <div className="mt-0.5 text-xl font-black font-hud-num text-[#e87b2d]">{hud.fish}</div>
          </div>
          <div className="rounded-2xl border border-[#dfd2ba] bg-white py-2.5 px-2">
            <div className="text-[11px] font-bold text-[#5a7485]">最高时速</div>
            <div className="mt-0.5 text-xl font-black font-hud-num text-[#25384a]">
              {hud.maxSpeedKmh} <span className="text-xs font-bold">km/h</span>
            </div>
          </div>
        </div>

        {/* Multiplayer Podium Standings */}
        {isMultiplayer && podium.length > 0 && (
          <div className="mt-3.5 rounded-2xl border border-[#dfd2ba] bg-white p-3">
            <div className="text-xs font-bold text-[#5a7485] mb-2">本场多人竞技排名</div>
            <div className="flex flex-col gap-1.5">
              {podium.map((r, idx) => (
                <div
                  key={r.id}
                  className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl text-sm ${
                    r.id === '__local__' ? 'bg-[#eef9fc] font-extrabold' : 'font-semibold'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-5 text-center font-hud-num font-black text-[#1289a1]">
                      #{idx + 1}
                    </span>
                    <span
                      className="w-3 h-3 rounded-full border border-[#25384a] shrink-0"
                      style={{ backgroundColor: r.color }}
                    />
                    <span className="truncate">{r.name}</span>
                  </div>
                  <div className="flex items-center gap-3 text-xs font-hud-num text-[#4a6678] shrink-0">
                    <span>小鱼 {r.fish}</span>
                    <span className={!r.finished && (r.dnf || !r.alive) ? 'text-[#d9483b] font-extrabold' : ''}>
                      {r.finished && r.finishTime !== null
                        ? `${r.finishTime.toFixed(1)}s`
                        : r.dnf || !r.alive
                          ? `DNF · ${r.z}m`
                          : `${r.z}m`}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Full Ride Trajectory Replay Chart */}
        <div className="mt-3.5">
          <TrajectorySummaryChart
            trail={hud.trail}
            rivals={hud.rivals}
            trackSeed={hud.trackSeed}
            playerColor={playerColor}
          />
        </div>

        {/* Multiplayer Match Replay & Highlight Moment Share Actions */}
        {isMultiplayer && onOpenReplay && (
          <div className="mt-3.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              data-testid="open-replay-button"
              onClick={() => onOpenReplay(false)}
              className="w-full px-4 py-2.5 rounded-2xl border-[2.5px] border-[#25384a] bg-[#1289a1] hover:bg-[#0e748a] text-white font-extrabold text-sm shadow-[0_3px_0_#25384a] cursor-pointer inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Film className="w-4 h-4 shrink-0" />
              <span>比赛回放</span>
              <span className="text-[11px] font-bold text-[#d5f5fb] opacity-95">关键节点剪辑</span>
            </button>

            <button
              type="button"
              data-testid="open-highlight-share-button"
              onClick={() => onOpenReplay(true)}
              className="w-full px-4 py-2.5 rounded-2xl border-[2.5px] border-[#25384a] bg-[#fff2d6] hover:bg-[#ffe5b2] text-[#25384a] font-extrabold text-sm shadow-[0_3px_0_#25384a] cursor-pointer inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Share2 className="w-4 h-4 shrink-0 text-[#f46b55]" />
              <span>高光时刻分享</span>
            </button>
          </div>
        )}

        {/* Action Buttons */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenAchievements}
              className="px-3.5 py-2.5 rounded-2xl border-2 border-[#25384a] bg-[#fff3d1] hover:bg-[#ffe7a8] font-bold text-sm cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
            >
              <Trophy className="w-4 h-4 text-[#e2821e]" />
              <span className="font-hud-num">
                成就 {unlockedCount}/{ACHIEVEMENTS.length}
              </span>
            </button>

            {onOpenDailyQuests && (
              <button
                type="button"
                data-testid="status-daily-quests-button"
                onClick={onOpenDailyQuests}
                className="relative px-3.5 py-2.5 rounded-2xl border-2 border-[#25384a] bg-[#ffefd4] hover:bg-[#ffe1b0] font-bold text-sm cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
              >
                <CalendarCheck className="w-4 h-4 text-[#e65a44]" />
                <span className="font-hud-num">
                  每日 {dailySummary.completedCount}/{dailySummary.totalCount}
                </span>
                {dailySummary.claimableCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#ef4444] border-2 border-[#25384a] text-white text-[10px] font-black font-hud-num flex items-center justify-center">
                    {dailySummary.claimableCount}
                  </span>
                )}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onReturnTitle}
              className="px-5 py-2.5 rounded-2xl border-2 border-[#25384a] bg-white hover:bg-[#f6eddd] font-bold text-sm cursor-pointer whitespace-nowrap"
            >
              返回首页
            </button>

          {isMultiplayer ? (
            isSpectating ? null : roomStatus === 'racing' ? (
              <span className="text-xs font-bold text-[#5a7485]">等待其他选手结束比赛...</span>
            ) : isRoomHost ? (
              <button
                type="button"
                data-start="true"
                data-testid="multiplayer-rematch-button"
                onClick={onMultiplayerRematch}
                className="px-6 py-2.5 rounded-2xl border-[3px] border-[#25384a] bg-[#f46b55] hover:bg-[#e55a44] text-white font-bold text-base shadow-[0_4px_0_#25384a] cursor-pointer whitespace-nowrap"
              >
                返回房间再来一局
              </button>
            ) : (
              <span className="text-xs font-bold text-[#5a7485]">等待房主开启下一局...</span>
            )
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onRestartSolo}
              className="px-7 py-2.5 rounded-2xl border-[3px] border-[#25384a] bg-[#f46b55] hover:bg-[#e55a44] text-white font-bold text-base shadow-[0_4px_0_#25384a] cursor-pointer whitespace-nowrap"
            >
              再来一局
            </button>
          )}
          </div>
        </div>
      </div>
    </div>
  );
};
