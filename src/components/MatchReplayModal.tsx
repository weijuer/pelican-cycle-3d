import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  Download,
  Film,
  Flame,
  MessageCircle,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Sparkles,
  Swords,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import {
  extractReplayHighlights,
  formatHighlightShareText,
  sampleReplayAtTime,
  type HighlightKind,
  type RaceReplayRecording,
  type ReplayHighlightClip,
} from '../game/replay';
import {
  pickFinalHighlightClip,
  shareHighlightImageToWeChat,
  type WeChatShareOutcome,
} from '../game/shareHighlight';
import { getTrackCenterX, getTrackWidth } from '../game/trackMath';
import { renderHighlightSharePoster } from './replayPoster';

interface MatchReplayModalProps {
  recording: RaceReplayRecording;
  finalPodium: Array<{
    id: string;
    name: string;
    color: string;
    rank: number;
    summary: string;
  }>;
  localFinalRank: number;
  initialShowShare?: boolean;
  onClose: () => void;
}

const SPEED_OPTIONS = [0.5, 1, 1.5] as const;

function HighlightIcon({ kind, className }: { kind: HighlightKind; className?: string }) {
  switch (kind) {
    case 'top_speed':
      return <Zap className={className} />;
    case 'overtake':
      return <Flame className={className} />;
    case 'close_battle':
      return <Swords className={className} />;
    case 'sharp_swerve':
      return <Sparkles className={className} />;
    case 'finish_sprint':
    case 'dramatic_dnf':
    default:
      return <Trophy className={className} />;
  }
}

export const MatchReplayModal: React.FC<MatchReplayModalProps> = ({
  recording,
  finalPodium,
  localFinalRank,
  initialShowShare = false,
  onClose,
}) => {
  const highlights = useMemo(() => extractReplayHighlights(recording), [recording]);
  const [activeClipIndex, setActiveClipIndex] = useState<number>(() => {
    if (initialShowShare) {
      const finalClip = pickFinalHighlightClip(highlights, recording);
      const idx = highlights.findIndex((c) => c.id === finalClip.id);
      return idx >= 0 ? idx : 0;
    }
    return 0;
  });
  const [reelMode, setReelMode] = useState<'highlights' | 'full'>('highlights');
  const [playing, setPlaying] = useState(!initialShowShare);
  const [playbackSpeed, setPlaybackSpeed] = useState<(typeof SPEED_OPTIONS)[number]>(1);
  const [playTime, setPlayTime] = useState<number>(() => {
    if (initialShowShare) {
      return pickFinalHighlightClip(highlights, recording).peakTime;
    }
    return highlights[0]?.startTime ?? 0;
  });
  const [showSharePanel, setShowSharePanel] = useState(initialShowShare);
  const [copiedText, setCopiedText] = useState(false);
  const [downloadedPoster, setDownloadedPoster] = useState(false);
  const [exportedFinalCaptureUrl, setExportedFinalCaptureUrl] = useState<string | null>(null);
  const [wechatShareOutcome, setWechatShareOutcome] = useState<WeChatShareOutcome | null>(null);
  const [sharingToWeChat, setSharingToWeChat] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const playTimeRef = useRef(playTime);
  playTimeRef.current = playTime;

  const activeClip: ReplayHighlightClip | null = highlights[activeClipIndex] ?? highlights[0] ?? null;

  // Generate crisp 1080x600 Canvas PNG poster whenever Share panel is open or active highlight changes
  const posterDataUrl = useMemo(() => {
    if (!showSharePanel || !activeClip) return '';
    if (exportedFinalCaptureUrl) return exportedFinalCaptureUrl;
    try {
      return renderHighlightSharePoster(recording, activeClip, finalPodium);
    } catch {
      return '';
    }
  }, [showSharePanel, activeClip, recording, finalPodium, exportedFinalCaptureUrl]);

  // Smooth playback loop advancing `playTime` through key-moment highlight clips (or full race)
  useEffect(() => {
    if (!playing) return;
    let rafId = 0;
    let lastTs = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.08, (now - lastTs) / 1000);
      lastTs = now;

      const curT = playTimeRef.current + dt * playbackSpeed;
      if (reelMode === 'highlights' && activeClip) {
        if (curT >= activeClip.endTime) {
          // Chain cleanly into next key-moment highlight clip
          const nextIdx = (activeClipIndex + 1) % Math.max(1, highlights.length);
          const nextClip = highlights[nextIdx];
          setActiveClipIndex(nextIdx);
          const nextStart = nextClip ? nextClip.startTime : 0;
          playTimeRef.current = nextStart;
          setPlayTime(nextStart);
        } else {
          playTimeRef.current = curT;
          setPlayTime(curT);
        }
      } else {
        if (curT >= recording.duration) {
          playTimeRef.current = 0;
          setPlayTime(0);
        } else {
          playTimeRef.current = curT;
          setPlayTime(curT);
        }
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [playing, playbackSpeed, reelMode, activeClip, activeClipIndex, highlights, recording.duration]);

  const sampled = useMemo(() => sampleReplayAtTime(recording, playTime), [recording, playTime]);

  const focusRider = useMemo(() => {
    if (sampled.riders.length === 0) return null;
    if (activeClip) {
      const found = sampled.riders.find((r) => r.id === activeClip.focusRiderId);
      if (found) return found;
    }
    return sampled.riders[0];
  }, [sampled.riders, activeClip]);

  const isNearPeak = Boolean(
    activeClip && Math.abs(playTime - activeClip.peakTime) <= 1.15
  );

  // Render live animated 2D Coastal Broadcast Track Replay on HTML5 Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = 680;
    const H = 286;
    if (canvas.width !== W * dpr || canvas.height !== H * dpr) {
      canvas.width = W * dpr;
      canvas.height = H * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 1. Turquoise coastal ocean backdrop
    const oceanGrad = ctx.createLinearGradient(0, 0, 0, H);
    oceanGrad.addColorStop(0, '#0c6d85');
    oceanGrad.addColorStop(0.5, '#138da8');
    oceanGrad.addColorStop(1, '#0c647a');
    ctx.fillStyle = oceanGrad;
    ctx.fillRect(0, 0, W, H);

    // Animated ocean wave shimmer lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1.6;
    const waveShift = playTime * 28;
    for (let row = 0; row < 5; row++) {
      const yBase = 24 + row * 60;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 28) {
        const y = yBase + Math.sin((x + waveShift) * 0.04 + row) * 4;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    const focusZ = focusRider ? focusRider.z : 0;
    const zMin = Math.max(-12, focusZ - 42);
    const zSpan = 128;
    const zMax = zMin + zSpan;
    const centerAnchorX = getTrackCenterX(focusZ + 14, recording.trackSeed, recording.trackTheme);

    const toCanvas = (wx: number, wz: number) => ({
      x: 42 + ((wz - zMin) / zSpan) * (W - 84),
      y: H * 0.52 + (wx - centerAnchorX) * 12.2,
    });

    // 2. Sandy coastal strip flanking boardwalk
    const steps = 40;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const z = zMin + (i / steps) * zSpan;
      const cx = getTrackCenterX(z, recording.trackSeed, recording.trackTheme);
      const hw = getTrackWidth(z, recording.trackSeed, recording.trackTheme) * 0.5 + 3.8;
      const p = toCanvas(cx - hw, z);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    for (let i = steps; i >= 0; i--) {
      const z = zMin + (i / steps) * zSpan;
      const cx = getTrackCenterX(z, recording.trackSeed, recording.trackTheme);
      const hw = getTrackWidth(z, recording.trackSeed, recording.trackTheme) * 0.5 + 3.8;
      const p = toCanvas(cx + hw, z);
      ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.fillStyle = '#f3e5c5';
    ctx.fill();

    // 3. Curving wooden coastal boardwalk deck
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const z = zMin + (i / steps) * zSpan;
      const cx = getTrackCenterX(z, recording.trackSeed, recording.trackTheme);
      const hw = getTrackWidth(z, recording.trackSeed, recording.trackTheme) * 0.5;
      const p = toCanvas(cx - hw, z);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    for (let i = steps; i >= 0; i--) {
      const z = zMin + (i / steps) * zSpan;
      const cx = getTrackCenterX(z, recording.trackSeed, recording.trackTheme);
      const hw = getTrackWidth(z, recording.trackSeed, recording.trackTheme) * 0.5;
      const p = toCanvas(cx + hw, z);
      ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.fillStyle = '#d7ac78';
    ctx.fill();
    ctx.strokeStyle = '#fff5dc';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Subtle boardwalk distance markers every 50m
    const firstTick = Math.max(0, Math.ceil(zMin / 50) * 50);
    ctx.font = '700 10px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(72, 46, 20, 0.58)';
    for (let tickZ = firstTick; tickZ <= zMax; tickZ += 50) {
      const cx = getTrackCenterX(tickZ, recording.trackSeed, recording.trackTheme);
      const hw = getTrackWidth(tickZ, recording.trackSeed, recording.trackTheme) * 0.5;
      const top = toCanvas(cx - hw, tickZ);
      const bot = toCanvas(cx + hw, tickZ);
      ctx.strokeStyle = 'rgba(92, 58, 28, 0.24)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(top.x, top.y);
      ctx.lineTo(bot.x, bot.y);
      ctx.stroke();
      ctx.fillText(`${tickZ}m`, top.x - 10, top.y - 6);
    }

    // Finish line banner if visible
    if (recording.raceGoal >= zMin && recording.raceGoal <= zMax) {
      const cx = getTrackCenterX(recording.raceGoal, recording.trackSeed, recording.trackTheme);
      const hw = getTrackWidth(recording.raceGoal, recording.trackSeed, recording.trackTheme) * 0.5 + 1.4;
      const top = toCanvas(cx - hw, recording.raceGoal);
      const bot = toCanvas(cx + hw, recording.raceGoal);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 4;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(top.x, top.y);
      ctx.lineTo(bot.x, bot.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 11px system-ui, sans-serif';
      ctx.fillText('🏁 终点', top.x - 18, Math.max(18, top.y - 8));
    }

    // 4. Draw riders' trajectories and animated markers (focal rider rendered last on top)
    const orderedRiders = [...sampled.riders].sort((a, b) =>
      a.id === focusRider?.id ? 1 : b.id === focusRider?.id ? -1 : 0
    );

    for (const r of orderedRiders) {
      const isFocus = r.id === focusRider?.id;

      // Trajectory ribbon
      if (r.trail.length >= 2) {
        ctx.beginPath();
        r.trail.forEach((pt, idx) => {
          const p = toCanvas(pt.x, pt.z);
          if (idx === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        if (isFocus) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
          ctx.lineWidth = 8.5;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.stroke();
        }
        ctx.strokeStyle = r.speed >= 21.5 ? '#fde047' : r.color;
        ctx.lineWidth = isFocus ? 4.8 : 2.8;
        ctx.globalAlpha = isFocus ? 1 : 0.72;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      const pos = toCanvas(r.x, r.z);
      if (pos.x < -30 || pos.x > W + 30) continue;

      // Spotlight reticle ring on focal rider (glows extra bright at peak moment!)
      if (isFocus) {
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, isNearPeak ? 19 : 15, 0, Math.PI * 2);
        ctx.strokeStyle = isNearPeak ? '#ffe484' : 'rgba(255, 228, 132, 0.72)';
        ctx.lineWidth = isNearPeak ? 3 : 2;
        ctx.setLineDash([5, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Rider directional dot
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, isFocus ? 8.5 : 6.5, 0, Math.PI * 2);
      ctx.fillStyle = r.dnf && !r.finished ? '#64748b' : r.color;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Forward arrow chevron inside focal dot
      if (isFocus) {
        ctx.beginPath();
        ctx.moveTo(pos.x + 4.5, pos.y);
        ctx.lineTo(pos.x - 2.5, pos.y - 3.2);
        ctx.lineTo(pos.x - 1.2, pos.y);
        ctx.lineTo(pos.x - 2.5, pos.y + 3.2);
        ctx.closePath();
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      }

      // Compact floating nameplate above rider
      const label = `#${r.rank} ${r.name}`;
      ctx.font = `${isFocus ? '800 11px' : '700 10px'} system-ui, "PingFang SC", sans-serif`;
      const tw = ctx.measureText(label).width;
      const bx = pos.x - tw * 0.5 - 6;
      const by = pos.y - 26;
      ctx.fillStyle = isFocus ? '#ffe484' : 'rgba(15, 42, 58, 0.84)';
      ctx.beginPath();
      ctx.roundRect(bx, by, tw + 12, 16, 6);
      ctx.fill();
      ctx.fillStyle = isFocus ? '#1d2f3f' : '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText(label, pos.x, by + 11.5);
      ctx.textAlign = 'left';
    }
  }, [sampled, focusRider, recording, playTime, isNearPeak]);

  const handleSelectClip = (idx: number) => {
    const clip = highlights[idx];
    if (!clip) return;
    setActiveClipIndex(idx);
    setReelMode('highlights');
    playTimeRef.current = clip.startTime;
    setPlayTime(clip.startTime);
    setPlaying(true);
  };

  const handleCopyShareText = async () => {
    if (!activeClip) return;
    const text = formatHighlightShareText(recording, activeClip, localFinalRank || activeClip.peakRank);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback textarea copy for restricted iframe contexts
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {
        // Ignore
      }
      document.body.removeChild(ta);
    }
    setCopiedText(true);
    window.setTimeout(() => setCopiedText(false), 2200);
  };

  const triggerPngDownload = (dataUrl: string, fileName: string) => {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  /**
   * Captures the final exciting moment of the race onto a high-DPI 1080x600 canvas PNG
   * and opens the WeChat Web Share export panel.
   */
  const handleExportFinalHighlight = () => {
    const finalClip = pickFinalHighlightClip(highlights, recording);
    const clipIdx = highlights.findIndex((c) => c.id === finalClip.id);
    if (clipIdx >= 0) {
      setActiveClipIndex(clipIdx);
    }
    // Snap replay playhead right onto the final thrilling peak moment
    setPlaying(false);
    playTimeRef.current = finalClip.peakTime;
    setPlayTime(finalClip.peakTime);

    try {
      const capturedPng = renderHighlightSharePoster(recording, finalClip, finalPodium);
      setExportedFinalCaptureUrl(capturedPng);
    } catch {
      setExportedFinalCaptureUrl(null);
    }
    setWechatShareOutcome(null);
    setShowSharePanel(true);
  };

  const handleDownloadPoster = () => {
    if (!posterDataUrl || !activeClip) return;
    triggerPngDownload(
      posterDataUrl,
      `pelicycle-${activeClip.kind}-${Math.round(activeClip.peakDistanceM)}m.png`
    );
    setDownloadedPoster(true);
    window.setTimeout(() => setDownloadedPoster(false), 2200);
  };

  const handleShareToWeChat = async () => {
    if (!activeClip || !posterDataUrl || sharingToWeChat) return;
    setSharingToWeChat(true);
    try {
      const text = formatHighlightShareText(
        recording,
        activeClip,
        localFinalRank || activeClip.peakRank
      );
      const fileName = `pelicycle-highlight-${Math.round(activeClip.peakDistanceM)}m.png`;
      const outcome = await shareHighlightImageToWeChat({
        dataUrl: posterDataUrl,
        fileName,
        title: `鹈鹕单车 · ${activeClip.titleZh}`,
        text,
        onDownloadFallback: triggerPngDownload,
      });
      setWechatShareOutcome(outcome);
    } finally {
      setSharingToWeChat(false);
    }
  };

  const progressPct = Math.min(100, Math.max(0, (playTime / Math.max(0.1, recording.duration)) * 100));

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-2.5 sm:p-5 bg-[#0e2a3b]/70"
      role="dialog"
      aria-modal="true"
      aria-label="多人比赛关键节点回放与高光分享"
      data-testid="match-replay-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[740px] max-h-[93vh] flex flex-col rounded-3xl border-[3px] border-[#25384a] bg-[#fffdf6] text-[#25384a] shadow-[0_8px_0_rgba(24,42,58,0.45)] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3 border-b-2 border-[#e9dec9] bg-[#fff4da]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl border-2 border-[#25384a] bg-[#0f4c5c] text-[#ffe484] flex items-center justify-center shrink-0">
              <Film className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black leading-tight truncate">
                比赛回放 · 关键节点剪辑
              </h2>
              <p className="text-[11px] font-bold text-[#5a7284] font-hud-num truncate">
                {highlights.length} 个高光节点 · 全程 {recording.raceGoal}m · 时长{' '}
                {recording.duration.toFixed(1)}s
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="export-final-highlight-button"
              onClick={() => {
                if (showSharePanel) {
                  setShowSharePanel(false);
                  setWechatShareOutcome(null);
                } else {
                  handleExportFinalHighlight();
                }
              }}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl border-2 border-[#25384a] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors shadow-[0_2px_0_#25384a] ${
                showSharePanel
                  ? 'bg-white hover:bg-[#ffefd4] text-[#25384a]'
                  : 'bg-[#f46b55] hover:bg-[#e55a44] text-white'
              }`}
            >
              {showSharePanel ? (
                <>
                  <Film className="w-3.5 h-3.5" />
                  <span>返回回放</span>
                </>
              ) : (
                <>
                  <Camera className="w-3.5 h-3.5" />
                  <span>高光时刻导出</span>
                </>
              )}
            </button>

            <button
              type="button"
              aria-label="关闭比赛回放"
              data-testid="close-replay-button"
              onClick={onClose}
              className="w-9 h-9 rounded-xl border-2 border-[#25384a] bg-white hover:bg-[#ffefd4] flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-3.5 space-y-3.5">
          {!showSharePanel ? (
            <>
              {/* Animated 2D Coastal Broadcast Track Stage */}
              <div className="relative rounded-2xl border-2 border-[#25384a] overflow-hidden bg-[#0c6d85] shadow-[0_3px_0_rgba(24,42,58,0.28)]">
                <canvas
                  ref={canvasRef}
                  className="w-full h-[215px] sm:h-[268px] block"
                  data-testid="replay-canvas"
                  aria-label="比赛回放轨迹动画"
                />

                {/* Top-Left Live Replay Telemetry Overlay */}
                <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 pointer-events-none">
                  <span className="px-2 py-0.5 rounded-md border border-white/30 bg-[#0b2f3f]/85 text-[#ffe484] text-[10.5px] font-black font-hud-num">
                    REPLAY · {playTime.toFixed(1)}s
                  </span>
                  {focusRider && (
                    <span className="px-2 py-0.5 rounded-md border border-white/25 bg-[#0b2f3f]/85 text-white text-[10.5px] font-extrabold font-hud-num">
                      #{focusRider.rank} {focusRider.name} · {focusRider.speedKmh} km/h ·{' '}
                      {Math.round(focusRider.z)}m
                    </span>
                  )}
                </div>

                {/* Peak Highlight Stamp Banner (appears dynamically around the highlight peak!) */}
                {activeClip && (
                  <div
                    className={`absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl border-2 transition-opacity duration-200 pointer-events-none ${
                      isNearPeak
                        ? 'border-[#ffe484] bg-[#0b2f3f]/92 opacity-100'
                        : 'border-white/20 bg-[#0b2f3f]/76 opacity-90'
                    }`}
                    data-testid="replay-active-banner"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="px-2 py-0.5 rounded-md text-[10px] font-black text-white shrink-0"
                        style={{ backgroundColor: activeClip.accentHex }}
                      >
                        {activeClip.badgeZh}
                      </span>
                      <span className="text-xs sm:text-sm font-black text-white truncate">
                        {activeClip.titleZh}
                      </span>
                      <span className="hidden sm:inline text-xs font-bold text-[#c7effb] truncate">
                        · {activeClip.subtitleZh}
                      </span>
                    </div>
                    <span className="text-xs font-black font-hud-num text-[#ffe484] shrink-0">
                      {activeClip.metricLabel}
                    </span>
                  </div>
                )}
              </div>

              {/* Playback Timeline & Transport Controls */}
              <div className="rounded-2xl border-2 border-[#e5dac4] bg-white p-3 space-y-2.5">
                {/* Scrubbable Timeline with Key-Moment Pins */}
                <div className="relative pt-1 pb-1">
                  <div className="relative h-3 rounded-full bg-[#e6eef2] border border-[#cad8df]">
                    {/* Active highlight clip window band */}
                    {reelMode === 'highlights' && activeClip && (
                      <div
                        className="absolute inset-y-0 rounded-full opacity-45"
                        style={{
                          left: `${(activeClip.startTime / Math.max(0.1, recording.duration)) * 100}%`,
                          width: `${Math.max(
                            4,
                            ((activeClip.endTime - activeClip.startTime) /
                              Math.max(0.1, recording.duration)) *
                              100
                          )}%`,
                          backgroundColor: activeClip.accentHex,
                        }}
                      />
                    )}
                    {/* Current playhead fill */}
                    <div
                      className="absolute inset-y-0 left-0 rounded-full bg-[#189ab4]"
                      style={{ width: `${progressPct}%` }}
                    />
                    {/* Golden Key-Moment Pins */}
                    {highlights.map((clip, idx) => {
                      const leftPct = (clip.peakTime / Math.max(0.1, recording.duration)) * 100;
                      const isSel = idx === activeClipIndex;
                      return (
                        <button
                          key={clip.id}
                          type="button"
                          title={`${clip.titleZh} (${clip.peakTime.toFixed(1)}s)`}
                          onClick={() => handleSelectClip(idx)}
                          className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rounded-full border-2 border-[#25384a] cursor-pointer transition-transform ${
                            isSel ? 'w-4 h-4 scale-110 z-20' : 'w-3 h-3 hover:scale-125 z-10'
                          }`}
                          style={{ left: `${leftPct}%`, backgroundColor: clip.accentHex }}
                          aria-label={`跳至节点：${clip.titleZh}`}
                        />
                      );
                    })}
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={recording.duration}
                    step={0.05}
                    value={playTime}
                    aria-label="回放时间轴"
                    onChange={(e) => {
                      const nextT = Number(e.target.value);
                      setReelMode('full');
                      playTimeRef.current = nextT;
                      setPlayTime(nextT);
                    }}
                    className="mt-1.5 w-full accent-[#189ab4] cursor-pointer h-1.5"
                  />
                </div>

                {/* Transport Buttons Row */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="replay-play-pause"
                      onClick={() => setPlaying((p) => !p)}
                      className="px-3 py-1.5 rounded-xl border-2 border-[#25384a] bg-[#21a8bd] hover:bg-[#1993a6] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      <span>{playing ? '暂停' : '播放'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const t0 =
                          reelMode === 'highlights' && activeClip ? activeClip.startTime : 0;
                        playTimeRef.current = t0;
                        setPlayTime(t0);
                        setPlaying(true);
                      }}
                      className="px-2.5 py-1.5 rounded-xl border-2 border-[#d9ccb2] bg-[#fff9ec] hover:bg-[#ffefd4] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>重播</span>
                    </button>

                    <div className="flex items-center rounded-xl border border-[#d9ccb2] bg-[#f7efe0] p-0.5">
                      {SPEED_OPTIONS.map((spd) => (
                        <button
                          key={spd}
                          type="button"
                          onClick={() => setPlaybackSpeed(spd)}
                          className={`px-2 py-1 rounded-lg text-[11px] font-black font-hud-num cursor-pointer ${
                            playbackSpeed === spd
                              ? 'bg-[#25384a] text-white'
                              : 'text-[#4e6a7c] hover:bg-white/60'
                          }`}
                        >
                          {spd}×
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="replay-mode-highlights"
                      onClick={() => {
                        setReelMode('highlights');
                        if (activeClip) {
                          playTimeRef.current = activeClip.startTime;
                          setPlayTime(activeClip.startTime);
                        }
                        setPlaying(true);
                      }}
                      className={`px-2.5 py-1.5 rounded-xl border-2 text-xs font-extrabold cursor-pointer whitespace-nowrap ${
                        reelMode === 'highlights'
                          ? 'border-[#25384a] bg-[#fff3d1] text-[#25384a]'
                          : 'border-[#e5dac4] bg-white text-[#5a7284]'
                      }`}
                    >
                      高光连播
                    </button>
                    <button
                      type="button"
                      data-testid="replay-mode-full"
                      onClick={() => {
                        setReelMode('full');
                        playTimeRef.current = 0;
                        setPlayTime(0);
                        setPlaying(true);
                      }}
                      className={`px-2.5 py-1.5 rounded-xl border-2 text-xs font-extrabold cursor-pointer whitespace-nowrap ${
                        reelMode === 'full'
                          ? 'border-[#25384a] bg-[#e9f8fc] text-[#25384a]'
                          : 'border-[#e5dac4] bg-white text-[#5a7284]'
                      }`}
                    >
                      完整复盘
                    </button>
                  </div>
                </div>
              </div>

              {/* Key-Moment Highlight Clips Grid */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs sm:text-sm font-black text-[#25384a]">
                    关键节点剪辑（点击切换高光片段）
                  </h3>
                  <span className="text-[11px] font-bold text-[#5a7284]">
                    基于全场速度与赛道位置历史自动识别
                  </span>
                </div>
                <div
                  className="grid grid-cols-1 sm:grid-cols-2 gap-2"
                  data-testid="replay-highlights-list"
                >
                  {highlights.map((clip, idx) => {
                    const active = idx === activeClipIndex;
                    return (
                      <button
                        key={clip.id}
                        type="button"
                        data-testid={`replay-clip-${clip.kind}`}
                        aria-pressed={active}
                        onClick={() => handleSelectClip(idx)}
                        className={`flex items-start gap-2.5 p-2.5 rounded-2xl border-2 text-left cursor-pointer transition-all ${
                          active
                            ? 'border-[#25384a] bg-[#fff4da] shadow-[0_3px_0_#25384a]'
                            : 'border-[#e5dac4] bg-white hover:bg-[#fff9ec]'
                        }`}
                      >
                        <span
                          className="w-9 h-9 rounded-xl border-2 border-[#25384a] flex items-center justify-center text-white shrink-0"
                          style={{ backgroundColor: clip.accentHex }}
                        >
                          <HighlightIcon kind={clip.kind} className="w-4 h-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs sm:text-sm font-black text-[#25384a] truncate">
                              {clip.titleZh}
                            </span>
                            <span className="text-[11px] font-black font-hud-num text-[#0f7490] shrink-0">
                              {clip.peakTime.toFixed(1)}s
                            </span>
                          </div>
                          <p className="text-[11px] font-bold text-[#5a7284] leading-snug mt-0.5 line-clamp-1">
                            {clip.subtitleZh}
                          </p>
                          <div className="mt-1 flex items-center gap-2 text-[10px] font-black font-hud-num text-[#3d5668]">
                            <span>⚡ {clip.peakSpeedKmh} km/h</span>
                            <span>·</span>
                            <span>{clip.peakDistanceM}m</span>
                            <span>·</span>
                            <span>第 {clip.peakRank} 名</span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            /* HIGHLIGHT MOMENT SHARE CARD PANEL */
            <div className="space-y-3.5" data-testid="highlight-share-panel">
              {/* Highlight Picker Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {highlights.map((clip, idx) => {
                    const active = idx === activeClipIndex;
                    return (
                      <button
                        key={clip.id}
                        type="button"
                        onClick={() => {
                          setExportedFinalCaptureUrl(null);
                          setWechatShareOutcome(null);
                          setActiveClipIndex(idx);
                        }}
                        className={`px-3 py-1.5 rounded-xl border-2 text-xs font-extrabold cursor-pointer whitespace-nowrap ${
                          active
                            ? 'border-[#25384a] bg-[#0f4c5c] text-[#ffe484]'
                            : 'border-[#e5dac4] bg-white text-[#4e6a7c] hover:bg-[#fff9ec]'
                        }`}
                      >
                        {clip.badgeZh} · {clip.titleZh}
                      </button>
                    );
                  })}
                </div>
                <span className="text-[11px] font-extrabold text-[#0f7490]">
                  Canvas 高清定格 · 1080×600 PNG
                </span>
              </div>

              {/* Generated High-DPI Share Poster Preview */}
              {posterDataUrl && (
                <div className="rounded-2xl border-2 border-[#25384a] overflow-hidden bg-[#0b3a4d] shadow-[0_4px_0_rgba(24,42,58,0.3)]">
                  <img
                    src={posterDataUrl}
                    alt="高光时刻分享海报预览"
                    data-testid="highlight-poster-preview"
                    className="w-full h-auto block"
                  />
                </div>
              )}

              {/* Share Recap Text Preview */}
              {activeClip && (
                <div className="rounded-2xl border-2 border-[#e5dac4] bg-[#fff9ec] p-3">
                  <div className="text-xs font-black text-[#4e6a7c] mb-1">高光战报分享文案</div>
                  <pre
                    className="text-xs font-bold text-[#25384a] whitespace-pre-wrap font-sans leading-relaxed"
                    data-testid="highlight-share-text-preview"
                  >
                    {formatHighlightShareText(
                      recording,
                      activeClip,
                      localFinalRank || activeClip.peakRank
                    )}
                  </pre>
                </div>
              )}

              {/* Share Action Buttons: WeChat Web Share API Image + PNG Download + Copy Text */}
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  data-testid="share-wechat-button"
                  disabled={sharingToWeChat || !posterDataUrl}
                  onClick={handleShareToWeChat}
                  className="flex-1 min-w-[190px] min-h-[46px] px-4 py-2 rounded-2xl border-[3px] border-[#25384a] bg-[#07c160] hover:bg-[#06ad56] disabled:opacity-60 text-white font-black text-sm shadow-[0_3px_0_#25384a] inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap transition-colors"
                >
                  <MessageCircle className="w-4 h-4 fill-current shrink-0" />
                  <span>{sharingToWeChat ? '正在调起微信分享…' : '分享高光图片到微信'}</span>
                </button>

                <button
                  type="button"
                  data-testid="download-poster-button"
                  onClick={handleDownloadPoster}
                  className="min-w-[155px] min-h-[46px] px-4 py-2 rounded-2xl border-2 border-[#25384a] bg-[#f46b55] hover:bg-[#e55a44] text-white font-extrabold text-sm shadow-[0_3px_0_#25384a] inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  {downloadedPoster ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>已保存 PNG</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4" />
                      <span>导出高光图片</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  data-testid="copy-highlight-text-button"
                  onClick={handleCopyShareText}
                  className="min-w-[140px] min-h-[46px] px-3.5 py-2 rounded-2xl border-2 border-[#25384a] bg-[#21a8bd] hover:bg-[#1993a6] text-white font-extrabold text-sm shadow-[0_3px_0_#25384a] inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  {copiedText ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>已复制文案</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>复制战报文案</span>
                    </>
                  )}
                </button>
              </div>

              {/* Inline WeChat / Web Share API Feedback Banner */}
              {wechatShareOutcome && (
                <div
                  data-testid="wechat-share-feedback"
                  className="rounded-xl border-2 border-[#07c160] bg-[#ecfdf3] px-3.5 py-2.5 text-xs font-extrabold text-[#14532d] flex items-center gap-2"
                >
                  <Share2 className="w-4 h-4 text-[#07c160] shrink-0" />
                  <span>{wechatShareOutcome.messageZh}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
