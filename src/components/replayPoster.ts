import { getTrackCenterX, getTrackWidth } from '../game/trackMath';
import {
  sampleReplayAtTime,
  type RaceReplayRecording,
  type ReplayHighlightClip,
} from '../game/replay';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Renders a crisp 1080x600 downloadable PNG Highlight Share Poster for a multiplayer
 * race key moment, including the curving coastal boardwalk map, highlighted trajectories,
 * peak-moment telemetry, and race standings.
 */
export function renderHighlightSharePoster(
  recording: RaceReplayRecording,
  clip: ReplayHighlightClip,
  finalPodium: Array<{ id: string; name: string; color: string; rank: number; summary: string }>
): string {
  const W = 1080;
  const H = 600;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Coastal twilight-to-turquoise gradient backdrop
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0b3a4d');
  bg.addColorStop(0.55, '#126b82');
  bg.addColorStop(1, '#1893ab');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle decorative ocean wave arcs
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 3;
  for (let row = 0; row < 6; row++) {
    ctx.beginPath();
    const y0 = 70 + row * 95;
    for (let x = 0; x <= W; x += 24) {
      const y = y0 + Math.sin(x * 0.015 + row) * 10;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Outer coastal cream border frame
  drawRoundedRect(ctx, 24, 24, W - 48, H - 48, 28);
  ctx.strokeStyle = 'rgba(255, 248, 232, 0.45)';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Header brand lockup
  ctx.fillStyle = '#ffe69c';
  ctx.font = '900 22px system-ui, -apple-system, "PingFang SC", sans-serif';
  ctx.fillText('PELICYCLE · 鹈鹕单车 多人竞技高光时刻', 56, 74);

  // Highlight Category Badge
  drawRoundedRect(ctx, 56, 94, 128, 36, 10);
  ctx.fillStyle = clip.accentHex;
  ctx.fill();
  ctx.strokeStyle = '#1b2c3b';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 18px system-ui, -apple-system, "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(clip.badgeZh, 120, 118);
  ctx.textAlign = 'left';

  // Highlight Title & Subtitle
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px system-ui, -apple-system, "PingFang SC", sans-serif';
  ctx.fillText(clip.titleZh, 200, 127);

  ctx.fillStyle = '#d4f5ff';
  ctx.font = '700 22px system-ui, -apple-system, "PingFang SC", sans-serif';
  ctx.fillText(clip.subtitleZh, 56, 168);

  // LEFT PANEL: Live Track Snapshot at peakTime
  const mapX = 56;
  const mapY = 196;
  const mapW = 590;
  const mapH = 342;
  drawRoundedRect(ctx, mapX, mapY, mapW, mapH, 22);
  ctx.fillStyle = '#0d566b';
  ctx.fill();
  ctx.strokeStyle = '#9ce6f5';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.save();
  drawRoundedRect(ctx, mapX + 2, mapY + 2, mapW - 4, mapH - 4, 20);
  ctx.clip();

  const peakState = sampleReplayAtTime(recording, clip.peakTime);
  const focus =
    peakState.riders.find((r) => r.id === clip.focusRiderId) ?? peakState.riders[0];
  const centerZ = focus ? focus.z : clip.peakDistanceM;
  const zMin = Math.max(-10, centerZ - 48);
  const zMax = zMin + 125;
  const anchorX = getTrackCenterX(centerZ + 12, recording.trackSeed, recording.trackTheme);

  // Project track horizontally from left (zMin) to right (zMax) so the wide card looks cinematic
  const toCanvas = (wx: number, wz: number) => {
    const px = mapX + 34 + ((wz - zMin) / (zMax - zMin)) * (mapW - 68);
    const py = mapY + mapH * 0.5 + (wx - anchorX) * 14.5;
    return { x: px, y: py };
  };

  // Sand island shoulders
  ctx.beginPath();
  const steps = 42;
  for (let i = 0; i <= steps; i++) {
    const z = zMin + (i / steps) * (zMax - zMin);
    const cx = getTrackCenterX(z, recording.trackSeed, recording.trackTheme);
    const hw = getTrackWidth(z, recording.trackSeed, recording.trackTheme) * 0.5 + 4.5;
    const p = toCanvas(cx - hw, z);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  for (let i = steps; i >= 0; i--) {
    const z = zMin + (i / steps) * (zMax - zMin);
    const cx = getTrackCenterX(z, recording.trackSeed, recording.trackTheme);
    const hw = getTrackWidth(z, recording.trackSeed, recording.trackTheme) * 0.5 + 4.5;
    const p = toCanvas(cx + hw, z);
    ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
  ctx.fillStyle = '#f2e4c2';
  ctx.fill();

  // Wooden boardwalk deck
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const z = zMin + (i / steps) * (zMax - zMin);
    const cx = getTrackCenterX(z, recording.trackSeed, recording.trackTheme);
    const hw = getTrackWidth(z, recording.trackSeed, recording.trackTheme) * 0.5;
    const p = toCanvas(cx - hw, z);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  for (let i = steps; i >= 0; i--) {
    const z = zMin + (i / steps) * (zMax - zMin);
    const cx = getTrackCenterX(z, recording.trackSeed, recording.trackTheme);
    const hw = getTrackWidth(z, recording.trackSeed, recording.trackTheme) * 0.5;
    const p = toCanvas(cx + hw, z);
    ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
  ctx.fillStyle = '#d8ae7b';
  ctx.fill();
  ctx.strokeStyle = '#fff5dc';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Finish line if within view
  if (recording.raceGoal >= zMin && recording.raceGoal <= zMax) {
    const fx = toCanvas(0, recording.raceGoal).x;
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 5;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(fx, mapY + 20);
    ctx.lineTo(fx, mapY + mapH - 20);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Draw all riders' trails & markers (focus rider last on top)
  const ordered = [...peakState.riders].sort((a, b) =>
    a.id === clip.focusRiderId ? 1 : b.id === clip.focusRiderId ? -1 : 0
  );
  for (const r of ordered) {
    const isFocus = r.id === clip.focusRiderId;
    if (r.trail.length >= 2) {
      ctx.beginPath();
      r.trail.forEach((pt, idx) => {
        const s = toCanvas(pt.x, pt.z);
        if (idx === 0) ctx.moveTo(s.x, s.y);
        else ctx.lineTo(s.x, s.y);
      });
      if (isFocus) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
      }
      ctx.strokeStyle = r.color;
      ctx.lineWidth = isFocus ? 6 : 3.5;
      ctx.globalAlpha = isFocus ? 1 : 0.72;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    const pos = toCanvas(r.x, r.z);
    if (isFocus) {
      // Spotlight halo around focal racer
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 24, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffe484';
      ctx.lineWidth = 4;
      ctx.setLineDash([7, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, isFocus ? 12 : 8.5, 0, Math.PI * 2);
    ctx.fillStyle = r.color;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Name tag above marker
    ctx.font = `${isFocus ? '900 15px' : '700 13px'} system-ui, -apple-system, "PingFang SC", sans-serif`;
    ctx.fillStyle = '#142636';
    const label = `#${r.rank} ${r.name}`;
    const tw = ctx.measureText(label).width;
    drawRoundedRect(ctx, pos.x - tw * 0.5 - 8, pos.y - 38, tw + 16, 22, 8);
    ctx.fillStyle = isFocus ? '#ffe484' : 'rgba(20, 38, 54, 0.82)';
    ctx.fill();
    ctx.fillStyle = isFocus ? '#1d2d3d' : '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(label, pos.x, pos.y - 22);
    ctx.textAlign = 'left';
  }

  // Bottom overlay caption inside map
  ctx.fillStyle = 'rgba(9, 44, 58, 0.82)';
  ctx.fillRect(mapX, mapY + mapH - 40, mapW, 40);
  ctx.fillStyle = '#e8fbff';
  ctx.font = '800 16px system-ui, -apple-system, "PingFang SC", sans-serif';
  ctx.fillText(
    `高光时间点 ${clip.peakTime.toFixed(1)}s  ·  位置 ${clip.peakDistanceM}m / ${recording.raceGoal}m`,
    mapX + 18,
    mapY + mapH - 14
  );
  ctx.restore();

  // RIGHT PANEL: Key Telemetry Stats + Race Podium
  const rightX = 674;
  const rightW = 350;

  // 3 Highlight Metric Tiles
  const statBoxes = [
    { label: '瞬时时速', val: `${clip.peakSpeedKmh} km/h`, color: '#f97316' },
    { label: '高光排名', val: `第 ${clip.peakRank}/${clip.totalRacers} 名`, color: '#189ab4' },
    { label: '亮点指标', val: clip.metricLabel, color: '#0f7a53' },
  ];

  statBoxes.forEach((box, idx) => {
    const by = mapY + idx * 66;
    drawRoundedRect(ctx, rightX, by, rightW, 56, 16);
    ctx.fillStyle = '#fffdf6';
    ctx.fill();
    ctx.strokeStyle = '#25384a';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#5a7284';
    ctx.font = '800 15px system-ui, -apple-system, "PingFang SC", sans-serif';
    ctx.fillText(box.label, rightX + 18, by + 34);

    ctx.fillStyle = box.color;
    ctx.font = '900 22px system-ui, -apple-system, "PingFang SC", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(box.val, rightX + rightW - 18, by + 36);
    ctx.textAlign = 'left';
  });

  // Final Standings Card
  const podY = mapY + 206;
  const podH = 136;
  drawRoundedRect(ctx, rightX, podY, rightW, podH, 18);
  ctx.fillStyle = 'rgba(255, 253, 246, 0.96)';
  ctx.fill();
  ctx.strokeStyle = '#25384a';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#25384a';
  ctx.font = '900 15px system-ui, -apple-system, "PingFang SC", sans-serif';
  ctx.fillText(`本场榜单 · ${recording.raceGoal}m 海岸赛`, rightX + 16, podY + 26);

  finalPodium.slice(0, 3).forEach((entry, idx) => {
    const rowY = podY + 54 + idx * 30;
    ctx.fillStyle = idx === 0 ? '#d97706' : '#1289a1';
    ctx.font = '900 16px system-ui, -apple-system, "PingFang SC", sans-serif';
    ctx.fillText(`#${entry.rank}`, rightX + 16, rowY);

    ctx.beginPath();
    ctx.arc(rightX + 54, rowY - 5, 6, 0, Math.PI * 2);
    ctx.fillStyle = entry.color;
    ctx.fill();
    ctx.strokeStyle = '#25384a';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#25384a';
    ctx.font = '800 15px system-ui, -apple-system, "PingFang SC", sans-serif';
    const shortName = entry.name.length > 10 ? `${entry.name.slice(0, 10)}…` : entry.name;
    ctx.fillText(shortName, rightX + 68, rowY);

    ctx.fillStyle = '#4a6678';
    ctx.font = '800 14px system-ui, -apple-system, "PingFang SC", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(entry.summary, rightX + rightW - 16, rowY);
    ctx.textAlign = 'left';
  });

  return canvas.toDataURL('image/png');
}
