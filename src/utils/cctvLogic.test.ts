import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizePan360,
  clampTilt,
  shortestAngleDeltaRad,
  computeTrackingAngles,
  isPointInDetectionZone,
  selectPrimaryTrackingZone,
  formatByteSize,
  isValidGlbBuffer,
  createMotionAlert,
} from './cctvLogic';

test('normalizePan360 wraps negative and >360 angles accurately', () => {
  assert.equal(normalizePan360(0), 0);
  assert.equal(normalizePan360(360), 0);
  assert.equal(normalizePan360(450), 90);
  assert.equal(normalizePan360(-90), 270);
  assert.equal(normalizePan360(-360), 0);
});

test('clampTilt enforces gimbal pitch bounds', () => {
  assert.equal(clampTilt(20), 20);
  assert.equal(clampTilt(-40, -15, 60), -15);
  assert.equal(clampTilt(95, -15, 60), 60);
});

test('shortestAngleDeltaRad takes shortest path across 0/2PI seam', () => {
  const almostFull = (350 * Math.PI) / 180;
  const tenDeg = (10 * Math.PI) / 180;
  const delta = shortestAngleDeltaRad(almostFull, tenDeg);
  assert.ok(Math.abs(delta - (20 * Math.PI) / 180) < 1e-6);

  const reverseDelta = shortestAngleDeltaRad(tenDeg, almostFull);
  assert.ok(Math.abs(reverseDelta + (20 * Math.PI) / 180) < 1e-6);
});

test('computeTrackingAngles calculates yaw and downward tilt toward 3D targets', () => {
  // Directly in front (+Z) and slightly below
  const front = computeTrackingAngles({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 2 });
  assert.equal(front.panDeg, 0);
  assert.ok(front.tiltDeg > 20 && front.tiltDeg < 30);

  // Directly to the right (+X)
  const right = computeTrackingAngles({ x: 0, y: 0, z: 0 }, { x: 3, y: 0, z: 0 });
  assert.equal(right.panDeg, 90);
  assert.equal(right.tiltDeg, 0);

  // Directly behind (-Z)
  const back = computeTrackingAngles({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -3 });
  assert.equal(back.panDeg, 180);

  // Directly to the left (-X)
  const left = computeTrackingAngles({ x: 0, y: 0, z: 0 }, { x: -3, y: 0, z: 0 });
  assert.equal(left.panDeg, 270);
});

test('isPointInDetectionZone detects targets inside the front FOV cone', () => {
  assert.equal(isPointInDetectionZone({ x: 0, y: -1, z: 2.5 }), true);
  assert.equal(isPointInDetectionZone({ x: 1.5, y: -1, z: 2.0 }), true);
  // Behind camera
  assert.equal(isPointInDetectionZone({ x: 0, y: -1, z: -2.0 }), false);
  // Out of range
  assert.equal(isPointInDetectionZone({ x: 0, y: -1, z: 8.0 }), false);
});

test('selectPrimaryTrackingZone routes left, center, and right zones properly', () => {
  assert.equal(selectPrimaryTrackingZone(-1.2), 'Lensa Kiri');
  assert.equal(selectPrimaryTrackingZone(0.1), 'PTZ Utama');
  assert.equal(selectPrimaryTrackingZone(1.2), 'Lensa Kanan');
});

test('formatByteSize and isValidGlbBuffer validate binary GLB output', () => {
  assert.equal(formatByteSize(512), '512 B');
  assert.equal(formatByteSize(2048), '2.0 KB');
  assert.equal(formatByteSize(1572864), '1.50 MB');

  const valid = new ArrayBuffer(20);
  const view = new DataView(valid);
  view.setUint32(0, 0x46546c67, true); // "glTF"
  view.setUint32(4, 2, true); // version 2
  view.setUint32(8, 20, true);
  assert.equal(isValidGlbBuffer(valid), true);

  const invalid = new ArrayBuffer(20);
  assert.equal(isValidGlbBuffer(invalid), false);
});

test('createMotionAlert builds Indonesian notification payload with normalized angle', () => {
  const alert = createMotionAlert({
    id: 'evt-1',
    zone: 'Lensa Kiri',
    panAngle: -45,
    tiltAngle: 18,
    isNightMode: true,
    now: new Date(2026, 0, 1, 21, 5, 9),
  });

  assert.equal(alert.timestamp, '21:05:09');
  assert.equal(alert.panAngle, 315);
  assert.equal(alert.isNightMode, true);
  assert.equal(alert.read, false);
  assert.ok(alert.title.includes('Infrared IR'));
  assert.ok(alert.message.includes('315°'));
});
