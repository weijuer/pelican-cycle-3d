import test from 'node:test';
import assert from 'node:assert/strict';
import type { RaceReplayRecording, ReplayHighlightClip } from './replay';
import {
  pickFinalHighlightClip,
  shareHighlightImageToWeChat,
  type ShareNavigatorLike,
} from './shareHighlight';

const SAMPLE_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

const MOCK_RECORDING: RaceReplayRecording = {
  trackSeed: 202611,
  trackTheme: 'tropical',
  raceGoal: 420,
  duration: 18.5,
  riders: [
    { id: '__local__', name: '海滨鹈鹕 (你)', color: '#38bdf8', isLocal: true, isBot: false },
    { id: 'bot-1', name: '冲浪海鸥', color: '#f46b55', isLocal: false, isBot: true },
  ],
  frames: [
    {
      t: 18.5,
      riders: [
        { id: '__local__', x: 0.4, z: 420, y: 0, speed: 24.5, fish: 14, alive: true, dnf: false, finished: true, finishTime: 18.5 },
        { id: 'bot-1', x: -0.6, z: 405, y: 0, speed: 21.0, fish: 10, alive: true, dnf: false, finished: false, finishTime: null },
      ],
    },
  ],
};

test('pickFinalHighlightClip prefers finish_sprint/dramatic_dnf over earlier speed highlights', () => {
  const highlights: ReplayHighlightClip[] = [
    {
      id: 'c1',
      kind: 'top_speed',
      titleZh: '极速冲刺巅峰',
      badgeZh: '极速时刻',
      subtitleZh: '飙至 92 km/h',
      accentHex: '#0ea5e9',
      focusRiderId: '__local__',
      focusRiderName: '海滨鹈鹕 (你)',
      focusRiderColor: '#38bdf8',
      startTime: 4,
      peakTime: 6.2,
      endTime: 9,
      peakSpeedKmh: 92,
      peakDistanceM: 180,
      peakRank: 1,
      totalRacers: 2,
      metricLabel: '92 km/h',
      score: 90,
    },
    {
      id: 'c2',
      kind: 'finish_sprint',
      titleZh: '决胜冲线瞬间',
      badgeZh: '终局冲刺',
      subtitleZh: '率先冲过终点线',
      accentHex: '#f46b55',
      focusRiderId: '__local__',
      focusRiderName: '海滨鹈鹕 (你)',
      focusRiderColor: '#38bdf8',
      startTime: 14.5,
      peakTime: 18.2,
      endTime: 18.5,
      peakSpeedKmh: 88,
      peakDistanceM: 420,
      peakRank: 1,
      totalRacers: 2,
      metricLabel: '第 1 名冲线',
      score: 95,
    },
  ];

  const picked = pickFinalHighlightClip(highlights, MOCK_RECORDING);
  assert.equal(picked.id, 'c2');
  assert.equal(picked.kind, 'finish_sprint');
});

test('shareHighlightImageToWeChat uses Web Share API with PNG File when supported', async () => {
  let sharedPayload: ShareData | null = null;
  const mockNav: ShareNavigatorLike = {
    canShare: (data) => Boolean(data?.files && data.files.length === 1),
    share: async (data) => {
      sharedPayload = data;
    },
  };

  const result = await shareHighlightImageToWeChat({
    dataUrl: SAMPLE_PNG_DATA_URL,
    fileName: 'pelicycle-final-moment.png',
    title: '鹈鹕单车 · 决胜冲线瞬间',
    text: '最后冲刺夺冠！',
    nav: mockNav,
  });

  assert.equal(result.status, 'shared_native_image');
  assert.ok(sharedPayload);
  assert.equal((sharedPayload as ShareData).files?.length, 1);
  assert.equal((sharedPayload as ShareData).files?.[0].type, 'image/png');
  assert.equal((sharedPayload as ShareData).files?.[0].name, 'pelicycle-final-moment.png');
});

test('shareHighlightImageToWeChat falls back to PNG download when Web Share API is unavailable', async () => {
  let downloadedFile = '';
  const result = await shareHighlightImageToWeChat({
    dataUrl: SAMPLE_PNG_DATA_URL,
    fileName: 'pelicycle-final-moment.png',
    title: '鹈鹕单车 · 决胜冲线瞬间',
    text: '最后冲刺夺冠！',
    nav: {},
    onDownloadFallback: (_url, fileName) => {
      downloadedFile = fileName;
    },
  });

  assert.equal(result.status, 'saved_for_wechat');
  assert.equal(downloadedFile, 'pelicycle-final-moment.png');
  assert.match(result.messageZh, /微信/);
});
