import type { RaceReplayRecording, ReplayHighlightClip } from './replay.ts';

export interface HighlightExportResult {
  dataUrl: string;
  fileName: string;
  capturedAtSec: number;
  clip: ReplayHighlightClip;
}

export interface WeChatShareOutcome {
  status: 'shared_native_image' | 'shared_text_and_saved' | 'saved_for_wechat' | 'cancelled';
  messageZh: string;
  copiedImageToClipboard: boolean;
}

export interface ShareNavigatorLike {
  share?: (data: ShareData) => Promise<void>;
  canShare?: (data?: ShareData) => boolean;
  clipboard?: {
    write?: (items: ClipboardItem[]) => Promise<void>;
    writeText?: (text: string) => Promise<void>;
  };
}

/**
 * Picks the final exciting moment clip of a multiplayer match (preferring the closing
 * finish sprint / dramatic finale, or falling back to the chronologically latest highlight).
 */
export function pickFinalHighlightClip(
  highlights: ReplayHighlightClip[],
  recording: RaceReplayRecording
): ReplayHighlightClip {
  const finale = highlights.find(
    (c) => c.kind === 'finish_sprint' || c.kind === 'dramatic_dnf'
  );
  if (finale) return finale;

  if (highlights.length > 0) {
    return [...highlights].sort((a, b) => b.peakTime - a.peakTime)[0];
  }

  const lastFrame = recording.frames[recording.frames.length - 1];
  const topRider = lastFrame?.riders[0];
  const riderMeta = recording.riders.find((r) => r.id === topRider?.id) ?? recording.riders[0];
  const peakTime = Math.max(0, recording.duration - 0.35);

  return {
    id: 'final_moment_fallback',
    kind: 'finish_sprint',
    titleZh: '最后精彩冲刺',
    badgeZh: '决胜瞬间',
    subtitleZh: `${riderMeta?.name ?? '选手'} 在比赛最后时刻全力冲刺`,
    accentHex: '#f46b55',
    focusRiderId: riderMeta?.id ?? '__local__',
    focusRiderName: riderMeta?.name ?? '你',
    focusRiderColor: riderMeta?.color ?? '#f46b55',
    startTime: Math.max(0, peakTime - 2.4),
    peakTime,
    endTime: recording.duration,
    peakSpeedKmh: Math.round((topRider?.speed ?? 18) * 3.6),
    peakDistanceM: Math.round(topRider?.z ?? recording.raceGoal),
    peakRank: 1,
    totalRacers: Math.max(1, recording.riders.length),
    metricLabel: `${Math.round((topRider?.speed ?? 18) * 3.6)} km/h`,
    score: 100,
  };
}

/**
 * Converts a PNG data URL into a Blob + File object suitable for Web Share API `files` sharing.
 */
export function dataUrlToPngFile(
  dataUrl: string,
  fileName: string
): { blob: Blob; file: File | null } {
  const parts = dataUrl.split(',');
  const mimeMatch = parts[0]?.match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const bstr = atob(parts[1] ?? '');
  const bytes = new Uint8Array(bstr.length);
  for (let i = 0; i < bstr.length; i++) {
    bytes[i] = bstr.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mime });
  const file =
    typeof File === 'function' ? new File([blob], fileName, { type: mime }) : null;
  return { blob, file };
}

/**
 * Shares an exported highlight PNG image via browser Web Share API (`navigator.share({ files })`)
 * so mobile users can pick WeChat (微信好友 / 朋友圈) directly from the native share sheet,
 * with automatic clipboard image copy + PNG download fallback for desktop browsers.
 */
export async function shareHighlightImageToWeChat(params: {
  dataUrl: string;
  fileName: string;
  title: string;
  text: string;
  nav?: ShareNavigatorLike | null;
  onDownloadFallback?: (dataUrl: string, fileName: string) => void;
}): Promise<WeChatShareOutcome> {
  const nav =
    params.nav !== undefined
      ? params.nav
      : typeof navigator !== 'undefined'
        ? (navigator as unknown as ShareNavigatorLike)
        : null;

  const { blob, file } = dataUrlToPngFile(params.dataUrl, params.fileName);

  // 1. Best path: Web Share API Level 2 (shares the actual PNG image file directly to WeChat / OS sheet)
  if (nav && typeof nav.share === 'function' && file) {
    const shareData: ShareData = {
      files: [file],
      title: params.title,
      text: params.text,
    };
    const canShareFiles =
      typeof nav.canShare === 'function' ? nav.canShare({ files: [file] }) : true;

    if (canShareFiles) {
      try {
        await nav.share(shareData);
        return {
          status: 'shared_native_image',
          messageZh: '已调起系统分享，可直接选择微信好友或朋友圈发送高光图片！',
          copiedImageToClipboard: false,
        };
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return {
            status: 'cancelled',
            messageZh: '已取消分享，可随时再次点击发送给微信好友。',
            copiedImageToClipboard: false,
          };
        }
        // Fall through to text share / download fallback if file sharing threw
      }
    }

    // 2. Partial Web Share API (text-only share sheet): save PNG first, then invoke share
    params.onDownloadFallback?.(params.dataUrl, params.fileName);
    try {
      await nav.share({ title: params.title, text: params.text });
      return {
        status: 'shared_text_and_saved',
        messageZh: '已保存高光图片并调起分享，可在微信中发送刚刚保存的图片！',
        copiedImageToClipboard: false,
      };
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return {
          status: 'cancelled',
          messageZh: '高光图片已保存至本地，打开微信即可发送。',
          copiedImageToClipboard: false,
        };
      }
    }
  }

  // 3. Desktop / non-Web-Share fallback: copy image to clipboard (if supported) + save PNG for WeChat
  let copiedImageToClipboard = false;
  if (
    nav?.clipboard &&
    typeof nav.clipboard.write === 'function' &&
    typeof ClipboardItem === 'function'
  ) {
    try {
      await nav.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      copiedImageToClipboard = true;
    } catch {
      copiedImageToClipboard = false;
    }
  }

  params.onDownloadFallback?.(params.dataUrl, params.fileName);

  return {
    status: 'saved_for_wechat',
    messageZh: copiedImageToClipboard
      ? '已导出高光 PNG 并复制图片到剪贴板，切到微信聊天直接 Ctrl+V 粘贴发送！'
      : '已导出高光瞬间 PNG 图片到本地，打开微信选择该图片即可分享给好友或朋友圈！',
    copiedImageToClipboard,
  };
}
