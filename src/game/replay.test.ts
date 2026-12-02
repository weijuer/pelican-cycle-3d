import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildReplayRecordingFromTrails,
  extractReplayHighlights,
  formatHighlightShareText,
  sampleReplayAtTime,
  type RaceReplayRecording,
} from './replay';

function makeSyntheticRace(): RaceReplayRecording {
  // 20-second multiplayer race with 3 racers:
  // - Local starts behind (#3), accelerates with a top-speed burst around t=8s,
  //   overtakes into #1 around t=12s while dueling tightly, swerves sharply around t=15s,
  //   and crosses the 400m finish at t=20s.
  const frames = [];
  for (let i = 0; i <= 40; i++) {
    const t = Number((i * 0.5).toFixed(2));
    const localSpeed = t >= 7 && t <= 9.5 ? 26.5 : t >= 11 && t <= 13 ? 23.0 : 18.5;
    const localZ =
      t <= 10
        ? t * 17.5 + (t > 7 ? (t - 7) * 5.5 : 0)
        : 191.5 + (t - 10) * 21.0;
    const localX = t >= 14.5 && t <= 16.0 ? Math.sin((t - 14.5) * 3.5) * 3.2 : 0.4;

    const rivalAZ = 12 + t * 18.8;
    const rivalBZ = 8 + t * 17.6;

    frames.push({
      t,
      riders: [
        {
          id: '__local__',
          x: Number(localX.toFixed(2)),
          z: Number(Math.min(400, localZ).toFixed(2)),
          y: 0,
          speed: localSpeed,
          fish: Math.floor(t * 2),
          alive: true,
          dnf: false,
          finished: localZ >= 400,
          finishTime: localZ >= 400 ? t : null,
        },
        {
          id: 'bot-a',
          x: -1.1,
          z: Number(Math.min(400, rivalAZ).toFixed(2)),
          y: 0,
          speed: 18.8,
          fish: Math.floor(t * 1.5),
          alive: true,
          dnf: false,
          finished: rivalAZ >= 400,
          finishTime: rivalAZ >= 400 ? t : null,
        },
        {
          id: 'bot-b',
          x: 1.5,
          z: Number(Math.min(400, rivalBZ).toFixed(2)),
          y: 0,
          speed: 17.6,
          fish: Math.floor(t),
          alive: true,
          dnf: false,
          finished: false,
          finishTime: null,
        },
      ],
    });
  }

  return {
    trackSeed: 202611,
    trackTheme: 'tropical',
    raceGoal: 400,
    duration: 20,
    riders: [
      { id: '__local__', name: '海滨鹈鹕', color: '#38bdf8', isLocal: true, isBot: false },
      { id: 'bot-a', name: '海鸥阿飞 [AI]', color: '#f97316', isLocal: false, isBot: true },
      { id: 'bot-b', name: '浪花小蓝 [AI]', color: '#a855f7', isLocal: false, isBot: true },
    ],
    frames,
  };
}

test('extractReplayHighlights detects top speed, overtake, close battle, and finish clips chronologically', () => {
  const rec = makeSyntheticRace();
  const clips = extractReplayHighlights(rec);

  assert.ok(clips.length >= 3 && clips.length <= 4, `Expected 3-4 clips, got ${clips.length}`);
  // Chronological order
  for (let i = 1; i < clips.length; i++) {
    assert.ok(clips[i].peakTime >= clips[i - 1].peakTime);
  }
  const kinds = new Set(clips.map((c) => c.kind));
  assert.ok(kinds.has('top_speed'), 'Should detect top speed burst');
  assert.ok(kinds.has('overtake'), 'Should detect rank-climbing overtake');
  assert.ok(kinds.has('finish_sprint'), 'Should detect finish sprint');

  const topSpeedClip = clips.find((c) => c.kind === 'top_speed')!;
  assert.ok(topSpeedClip.peakSpeedKmh >= 90, `Expected >=90 km/h, got ${topSpeedClip.peakSpeedKmh}`);
  assert.ok(topSpeedClip.startTime < topSpeedClip.peakTime);
  assert.ok(topSpeedClip.endTime > topSpeedClip.peakTime);
});

test('sampleReplayAtTime smoothly interpolates rider positions, trails, and live rankings', () => {
  const rec = makeSyntheticRace();
  const mid = sampleReplayAtTime(rec, 10.25);

  assert.equal(mid.t, 10.25);
  assert.equal(mid.riders.length, 3);
  // Ranks are 1, 2, 3 sorted ascending
  assert.deepEqual(
    mid.riders.map((r) => r.rank),
    [1, 2, 3]
  );
  for (const r of mid.riders) {
    assert.ok(r.trail.length >= 2, 'Each rider has historical trail points up to t');
    assert.ok(r.speedKmh > 50);
  }
});

test('buildReplayRecordingFromTrails creates valid fallback recording and formatHighlightShareText formats cleanly', () => {
  const fallback = buildReplayRecordingFromTrails({
    trackSeed: 999,
    trackTheme: 'tropical',
    raceGoal: 800,
    elapsedTime: 12.5,
    spectating: false,
    localRider: {
      name: '风行鹈鹕',
      color: '#38bdf8',
      x: 0.2,
      z: 240,
      y: 0,
      speed: 22,
      fish: 14,
      alive: true,
      dnf: false,
      finished: false,
      finishTime: null,
      trail: [
        { x: 0, z: 0, y: 0, speed: 15, t: 0 },
        { x: 0.6, z: 120, y: 0, speed: 21, t: 6 },
        { x: 0.2, z: 240, y: 0, speed: 24, t: 12.5 },
      ],
    },
    rivals: [
      {
        id: 'bot-1',
        name: '珊瑚快手 [AI]',
        color: '#f43f5e',
        isBot: true,
        x: -0.5,
        z: 230,
        y: 0,
        speed: 19,
        lean: 0,
        fish: 10,
        alive: true,
        finished: false,
        finishTime: null,
        trail: [
          { x: -0.5, z: 0, speed: 16 },
          { x: -0.4, z: 125, speed: 19 },
          { x: -0.5, z: 230, speed: 19 },
        ],
      },
    ],
  });

  assert.equal(fallback.riders.length, 2);
  assert.ok(fallback.frames.length >= 10);
  const clips = extractReplayHighlights(fallback);
  assert.ok(clips.length >= 1);

  const shareText = formatHighlightShareText(fallback, clips[0], 1);
  assert.ok(shareText.includes('鹈鹕单车'));
  assert.ok(shareText.includes('冠军'));
  assert.ok(shareText.includes('km/h'));
});
