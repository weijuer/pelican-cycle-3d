import test from 'node:test';
import assert from 'node:assert/strict';
import {
  blendWeatherLighting,
  createWeatherCycleState,
  getNextWeather,
  setWeatherCycleTarget,
  stepWeatherCycle,
  WEATHER_PRESETS,
} from './weather';

test('weather cycle progresses sunny -> rainy -> sunset -> sunny automatically', () => {
  const state = createWeatherCycleState('sunny');
  assert.equal(state.target, 'sunny');

  // Advance past hold duration to trigger sunny -> rainy transition
  const step1 = stepWeatherCycle(state, 27, true, 26, 4);
  assert.equal(state.target, 'rainy');
  assert.equal(state.from, 'sunny');
  assert.equal(step1.changed, true);

  // Midpoint blend should interpolate rain opacity & fog depth smoothly
  const mid = stepWeatherCycle(state, 2.0, true, 26, 4);
  assert.ok(mid.lighting.rainOpacity > 0.2 && mid.lighting.rainOpacity < 0.6);
  assert.ok(
    mid.lighting.fogFar < WEATHER_PRESETS.sunny.fogFar &&
      mid.lighting.fogFar > WEATHER_PRESETS.rainy.fogFar
  );

  // Complete blend into rainy
  const doneRain = stepWeatherCycle(state, 2.5, true, 26, 4);
  assert.equal(state.blendT, 1);
  assert.equal(doneRain.lighting.rainOpacity, WEATHER_PRESETS.rainy.rainOpacity);
  assert.ok(
    doneRain.lighting.woodRoughness < WEATHER_PRESETS.sunny.woodRoughness,
    'Rainy boardwalk planks should glisten with lower roughness'
  );

  // Advance to sunset
  stepWeatherCycle(state, 26.5, true, 26, 4);
  assert.equal(state.target, 'sunset');
  const sunsetLighting = stepWeatherCycle(state, 4.5, true, 26, 4).lighting;
  assert.ok(sunsetLighting.sunsetDiscOpacity > 0.8);
  assert.ok(
    sunsetLighting.sunOffset[1] < WEATHER_PRESETS.sunny.sunOffset[1],
    'Sunset sun elevation should be lower than noon sun for deeper shadows'
  );
  assert.ok(
    sunsetLighting.rimIntensity > WEATHER_PRESETS.sunny.rimIntensity,
    'Sunset rim light should be stronger for warm backlit visual depth'
  );

  // Wrap around back to sunny
  assert.equal(getNextWeather('sunset'), 'sunny');
});

test('setWeatherCycleTarget supports instant presets and smooth transitions', () => {
  const state = createWeatherCycleState('sunny');
  const instantSunset = setWeatherCycleTarget(state, 'sunset', true);
  assert.equal(state.target, 'sunset');
  assert.equal(state.blendT, 1);
  assert.equal(instantSunset.sunsetDiscOpacity, WEATHER_PRESETS.sunset.sunsetDiscOpacity);

  const smoothRain = setWeatherCycleTarget(state, 'rainy', false);
  assert.equal(state.from, 'sunset');
  assert.equal(state.target, 'rainy');
  assert.equal(state.blendT, 0);
  assert.equal(smoothRain.rainOpacity, 0);

  const half = blendWeatherLighting('sunset', 'rainy', 0.5);
  assert.ok(half.rainOpacity > 0.3 && half.sunsetDiscOpacity > 0.4);
});
