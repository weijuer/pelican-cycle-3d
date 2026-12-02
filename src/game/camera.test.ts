import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAMERA_MODE_ORDER,
  CAMERA_PRESETS,
  computeCameraRigTarget,
  cycleCameraMode,
  getCameraPreset,
  isValidCameraMode,
} from './camera';

test('cycleCameraMode visits every perspective preset and wraps cleanly', () => {
  assert.equal(CAMERA_PRESETS.length, 4);
  assert.equal(cycleCameraMode('chase'), 'topdown');
  assert.equal(cycleCameraMode('topdown'), 'firstperson');
  assert.equal(cycleCameraMode('firstperson'), 'side');
  assert.equal(cycleCameraMode('side'), 'chase');

  for (const mode of CAMERA_MODE_ORDER) {
    assert.equal(isValidCameraMode(mode), true);
    assert.equal(getCameraPreset(mode).id, mode);
  }
  assert.equal(isValidCameraMode('unknown'), false);
});

test('topdown overhead perspective elevates camera steeply above boardwalk without gimbal lock', () => {
  const rig = computeCameraRigTarget('topdown', {
    targetX: 2.5,
    targetZ: 120,
    targetY: 0,
    deckY: 1.5,
    aheadX: 3.5,
    lean: 0.4,
    spectating: false,
  });

  // High altitude above deck
  assert.ok(rig.posY >= 25, `Expected high overhead Y >= 25, got ${rig.posY}`);
  // Non-zero Z delta between camera and lookAt avoids straight-down lookAt gimbal lock
  const dz = Math.abs(rig.posZ - rig.lookZ);
  assert.ok(dz > 10 && dz < 25, `Expected clean forward pitch Z-span, got ${dz}`);
  const dy = rig.posY - rig.lookY;
  const pitchDeg = (Math.atan2(dy, dz) * 180) / Math.PI;
  assert.ok(pitchDeg >= 50 && pitchDeg <= 80, `Expected steep top-down pitch 50-80 deg, got ${pitchDeg.toFixed(1)}`);
  assert.equal(rig.hideLocalRider, false);
});

test('firstperson perspective sits at rider eye height ahead of rider with wide FOV and hides local mesh', () => {
  const soloRig = computeCameraRigTarget('firstperson', {
    targetX: -1.2,
    targetZ: 80,
    targetY: 0.4,
    deckY: 1.2,
    aheadX: -0.5,
    lean: 0.5,
    spectating: false,
  });

  assert.ok(soloRig.posZ < -80, 'Camera sits ahead of rider origin along -Z');
  assert.ok(soloRig.posY > 3.2 && soloRig.posY < 4.5, 'Camera sits near pelican eye level');
  assert.ok(soloRig.baseFov >= 66, 'First-person uses wide immersive FOV');
  assert.equal(soloRig.hideLocalRider, true);
  assert.ok(soloRig.rollRadians < 0, 'Leaning right tilts POV roll subtly');

  const specRig = computeCameraRigTarget('firstperson', {
    targetX: -1.2,
    targetZ: 80,
    targetY: 0.4,
    deckY: 1.2,
    aheadX: -0.5,
    lean: 0,
    spectating: true,
  });
  assert.equal(specRig.hideLocalRider, false);
  assert.ok(specRig.posZ < soloRig.posZ, 'Spectator POV sits slightly further forward to clear rival mesh');
});

test('side perspective offsets laterally and chase preserves classic framing', () => {
  const sideRig = computeCameraRigTarget('side', {
    targetX: 0,
    targetZ: 50,
    targetY: 0,
    deckY: 1.2,
    aheadX: 0.5,
    lean: 0,
    spectating: false,
  });
  assert.ok(Math.abs(sideRig.posX) >= 3.5, 'Side camera offsets noticeably to the flank');
  assert.ok(sideRig.posY < 5.0 && sideRig.posY > 3.5, 'Side camera stays low and cinematic');

  const chaseRig = computeCameraRigTarget('chase', {
    targetX: 0,
    targetZ: 50,
    targetY: 0,
    deckY: 1.2,
    aheadX: 0,
    lean: 0,
    spectating: false,
  });
  assert.ok(Math.abs(chaseRig.posY - 6.35) < 0.05);
  assert.ok(Math.abs(chaseRig.posZ - (-50 + 6.9)) < 0.05);
  assert.equal(chaseRig.baseFov, 55);
});
