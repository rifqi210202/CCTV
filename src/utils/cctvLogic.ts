export type CameraViewPreset =
  | 'perspective'
  | 'front'
  | 'back'
  | 'left'
  | 'right'
  | 'top'
  | 'bottom';

export type LensZone = 'Lensa Kiri' | 'Lensa Kanan' | 'PTZ Utama';

export interface LensAngles {
  leftPan: number; // 0..360 deg
  leftTilt: number; // -15..60 deg
  rightPan: number; // 0..360 deg
  rightTilt: number; // -15..60 deg
  centerPan: number; // 0..360 deg
  centerTilt: number; // -10..70 deg
}

export interface MotionAlert {
  id: string;
  timestamp: string;
  zone: LensZone;
  title: string;
  message: string;
  confidence: number;
  panAngle: number;
  tiltAngle: number;
  isNightMode: boolean;
  read: boolean;
}

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

export const DEFAULT_LENS_ANGLES: LensAngles = {
  leftPan: 0,
  leftTilt: 4,
  rightPan: 0,
  rightTilt: 4,
  centerPan: 0,
  centerTilt: 6,
};

/**
 * Normalizes any degree angle into the [0, 360) range for clean 360-degree rotation.
 */
export function normalizePan360(degrees: number): number {
  if (!Number.isFinite(degrees)) return 0;
  const mod = ((degrees % 360) + 360) % 360;
  return Math.abs(mod - 360) < 1e-9 ? 0 : mod;
}

/**
 * Clamps vertical tilt angle into mechanical gimbal limits.
 */
export function clampTilt(degrees: number, min = -15, max = 65): number {
  if (!Number.isFinite(degrees)) return 0;
  return Math.min(max, Math.max(min, degrees));
}

/**
 * Computes the shortest signed angular delta in radians between current and target angles,
 * preventing full backward spins when crossing the 0 / 2PI boundary.
 */
export function shortestAngleDeltaRad(currentRad: number, targetRad: number): number {
  let delta = (targetRad - currentRad) % (Math.PI * 2);
  if (delta > Math.PI) delta -= Math.PI * 2;
  if (delta < -Math.PI) delta += Math.PI * 2;
  return delta;
}

/**
 * Computes yaw (0..360 deg, where 0 deg faces +Z) and downward pitch tilt
 * from a camera lens pivot origin toward a 3D target point.
 */
export function computeTrackingAngles(
  lensOrigin: Vec3Like,
  target: Vec3Like,
  tiltMin = -15,
  tiltMax = 65,
): { panDeg: number; tiltDeg: number } {
  const dx = target.x - lensOrigin.x;
  const dy = target.y - lensOrigin.y;
  const dz = target.z - lensOrigin.z;

  const horizDist = Math.hypot(dx, dz);
  // In Three.js Y-up, rotating an object facing +Z by +yaw around Y moves +Z toward +X:
  // x = sin(yaw), z = cos(yaw) => yaw = atan2(dx, dz)
  const panRad = Math.atan2(dx, dz);
  const panDeg = Math.round(normalizePan360((panRad * 180) / Math.PI));

  // Positive tilt pitches the lens downward toward -Y (floor/ground)
  const tiltRad = Math.atan2(-dy, Math.max(horizDist, 0.001));
  const rawTilt = Math.round(clampTilt((tiltRad * 180) / Math.PI, tiltMin, tiltMax));
  const tiltDeg = rawTilt === 0 ? 0 : rawTilt;

  return { panDeg, tiltDeg };
}

/**
 * Evaluates whether a 3D target is within the active front detection perimeter of the CCTV.
 */
export function isPointInDetectionZone(
  target: Vec3Like,
  maxRange = 5.2,
  minZ = 0.6,
): boolean {
  if (target.z < minZ) return false;
  const dist = Math.hypot(target.x, target.z);
  if (dist > maxRange) return false;
  // Wide 140-degree combined triple-lens horizontal coverage
  const angleFromFront = Math.abs(Math.atan2(target.x, target.z));
  return angleFromFront <= (72 * Math.PI) / 180;
}

/**
 * Selects which of the three black optical lenses primarily detects the target based on X offset.
 * Facing the camera from front (+Z): -X is left on screen (Lensa Kiri), +X is right on screen (Lensa Kanan).
 */
export function selectPrimaryTrackingZone(targetX: number): LensZone {
  if (targetX < -0.65) return 'Lensa Kiri';
  if (targetX > 0.65) return 'Lensa Kanan';
  return 'PTZ Utama';
}

/**
 * Formats byte count into readable KB/MB strings for GLB export feedback.
 */
export function formatByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Validates that an ArrayBuffer begins with the standard binary glTF 2.0 magic header ("glTF" = 0x46546C67).
 */
export function isValidGlbBuffer(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 12) return false;
  const view = new DataView(buffer);
  const magic = view.getUint32(0, true);
  const version = view.getUint32(4, true);
  return magic === 0x46546c67 && version === 2;
}

/**
 * Creates a formatted motion detection alert for the mobile phone notification log.
 */
export function createMotionAlert(params: {
  id: string;
  zone: LensZone;
  panAngle: number;
  tiltAngle: number;
  isNightMode: boolean;
  confidence?: number;
  now?: Date;
}): MotionAlert {
  const date = params.now ?? new Date();
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  const confidence = params.confidence ?? (params.isNightMode ? 96 : 98);

  return {
    id: params.id,
    timestamp: `${hh}:${mm}:${ss}`,
    zone: params.zone,
    title: params.isNightMode
      ? `Gerakan Terdeteksi (Infrared IR)`
      : `Gerakan Terdeteksi — ${params.zone}`,
    message: `Objek bergerak terpantau oleh ${params.zone} pada sudut ${Math.round(
      normalizePan360(params.panAngle),
    )}°. Pelacakan otomatis aktif.`,
    confidence,
    panAngle: Math.round(normalizePan360(params.panAngle)),
    tiltAngle: Math.round(params.tiltAngle),
    isNightMode: params.isNightMode,
    read: false,
  };
}

export const CAMERA_PRESET_POSITIONS: Record<
  CameraViewPreset,
  { pos: [number, number, number]; target: [number, number, number]; label: string }
> = {
  perspective: {
    pos: [4.2, 1.65, 6.2],
    target: [0, 0.12, -0.1],
    label: '3D Perspektif',
  },
  front: {
    pos: [0, 0.15, 7.2],
    target: [0, 0.12, 0],
    label: 'Depan',
  },
  back: {
    pos: [0, 0.15, -7.4],
    target: [0, 0.12, -0.2],
    label: 'Belakang',
  },
  left: {
    pos: [7.2, 0.2, -0.35],
    target: [0, 0.15, -0.35],
    label: 'Samping Kiri',
  },
  right: {
    pos: [-7.2, 0.2, -0.35],
    target: [0, 0.15, -0.35],
    label: 'Samping Kanan',
  },
  top: {
    pos: [0, 7.0, 0.12],
    target: [0, 0.05, -0.3],
    label: 'Atas',
  },
  bottom: {
    pos: [0, -7.0, -0.12],
    target: [0, 0.05, -0.2],
    label: 'Bawah',
  },
};
