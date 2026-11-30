import test from 'node:test';
import assert from 'node:assert/strict';
import {
  blendWeatherAudioMix,
  createAmbientSchedulerState,
  stepAmbientEventTimers,
  WEATHER_AUDIO_PRESETS,
} from './weatherAudio';

test('weather audio presets define distinct sunny, rainy, and sunset soundscapes', () => {
  const { sunny, rainy, sunset } = WEATHER_AUDIO_PRESETS;

  // Sunny: birds active, no rain or thunder
  assert.ok(sunny.birdChirpChancePerSec > 0.3);
  assert.equal(sunny.rainPatterGain, 0);
  assert.equal(sunny.thunderChancePerSec, 0);

  // Rainy: rain patter + droplets + thunder active, birds suppressed
  assert.ok(rainy.rainPatterGain > 0.1);
  assert.ok(rainy.rainDropRate > 4);
  assert.ok(rainy.thunderChancePerSec > 0.1);
  assert.ok(rainy.birdChirpChancePerSec < sunny.birdChirpChancePerSec * 0.1);

  // Sunset: deeper surf, warm evening chorus & chimes, no rain/thunder
  assert.ok(sunset.surfFilterFreq < sunny.surfFilterFreq);
  assert.ok(sunset.eveningChorusGain > 0.03);
  assert.ok(sunset.eveningChimeChancePerSec > 0.1);
  assert.equal(sunset.rainPatterGain, 0);
  assert.equal(sunset.thunderChancePerSec, 0);
});

test('blendWeatherAudioMix crossfades smoothly between sunny and rainy layers', () => {
  const mid = blendWeatherAudioMix('sunny', 'rainy', 0.5);
  assert.ok(mid.rainPatterGain > 0.05 && mid.rainPatterGain < WEATHER_AUDIO_PRESETS.rainy.rainPatterGain);
  assert.ok(mid.birdChirpChancePerSec > WEATHER_AUDIO_PRESETS.rainy.birdChirpChancePerSec);
  assert.ok(mid.birdChirpChancePerSec < WEATHER_AUDIO_PRESETS.sunny.birdChirpChancePerSec);
  assert.ok(mid.surfFilterFreq > WEATHER_AUDIO_PRESETS.sunny.surfFilterFreq);
  assert.ok(mid.surfFilterFreq < WEATHER_AUDIO_PRESETS.rainy.surfFilterFreq);
});

test('stepAmbientEventTimers emits birds in sunny, thunder/droplets in rainy, and chimes in sunset', () => {
  const deterministicLowRng = () => 0.01;

  // Sunny: emits birds/seagulls, never thunder or rain droplets
  const sunnyState = createAmbientSchedulerState();
  let sawBirdOrGull = false;
  let sawThunderInSunny = false;
  for (let i = 0; i < 60; i++) {
    const ev = stepAmbientEventTimers(sunnyState, WEATHER_AUDIO_PRESETS.sunny, 0.1, deterministicLowRng);
    if (ev.birdChirp || ev.seagullCall) sawBirdOrGull = true;
    if (ev.thunderIntensity > 0 || ev.rainDroplet) sawThunderInSunny = true;
  }
  assert.equal(sawBirdOrGull, true);
  assert.equal(sawThunderInSunny, false);

  // Rainy: emits both rain droplets and louder thunder
  const rainyState = createAmbientSchedulerState();
  let sawDroplet = false;
  let maxThunder = 0;
  for (let i = 0; i < 80; i++) {
    const ev = stepAmbientEventTimers(rainyState, WEATHER_AUDIO_PRESETS.rainy, 0.1, deterministicLowRng);
    if (ev.rainDroplet) sawDroplet = true;
    if (ev.thunderIntensity > maxThunder) maxThunder = ev.thunderIntensity;
  }
  assert.equal(sawDroplet, true);
  assert.ok(maxThunder >= 0.55);

  // Sunset: emits evening chimes and zero thunder
  const sunsetState = createAmbientSchedulerState();
  let sawChime = false;
  let sawThunderInSunset = false;
  for (let i = 0; i < 60; i++) {
    const ev = stepAmbientEventTimers(sunsetState, WEATHER_AUDIO_PRESETS.sunset, 0.1, deterministicLowRng);
    if (ev.eveningChime) sawChime = true;
    if (ev.thunderIntensity > 0) sawThunderInSunset = true;
  }
  assert.equal(sawChime, true);
  assert.equal(sawThunderInSunset, false);
});
