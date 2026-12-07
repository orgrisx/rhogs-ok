import * as THREE from 'three';
import { FLOOR_1_Y, WASHROOM_HOLE, type BoxCollider } from './castleLayout';
import type { WizardingMaterialLibrary } from './materials';
import { groundHeightAt } from './terrain';

export const TUNNEL_FLOOR_Y = -5.2;

export const WASHROOM_TOP_LANDING = {
  x: -29.45,
  y: FLOOR_1_Y,
  z: -28.6,
  yaw: Math.PI * 0.55,
};

export const SHAFT_BOTTOM_LANDING = {
  x: -31.55,
  y: TUNNEL_FLOOR_Y,
  z: -27.45,
  yaw: -0.45,
};

export const CROSSROADS_CENTER = {
  x: -44.0,
  y: TUNNEL_FLOOR_Y,
  z: -14.0,
};

export const FOREST_CAVE_MOUTH = {
  x: -63.2,
  z: -24.0,
};

export const HOGSMEADE_CELLAR_EXIT = {
  x: 68.5,
  z: 88.0,
};

export type TunnelActionKind = 'washroom_down' | 'washroom_up' | 'forest_in' | 'hogsmeade_in';
export type TunnelBranchId = 'trunk' | 'forest' | 'hogsmeade' | 'crossroads';

export interface SecretPassageInteractive {
  id: string;
  label: string;
  x: number;
  y: number;
  z: number;
  mesh: THREE.Group;
  radius: number;
  tunnelAction: TunnelActionKind;
}

export interface SecretPassageCollider {
  x: number;
  z: number;
  radius: number;
  minY?: number;
  maxY?: number;
}

export interface SecretPassageBuildResult {
  group: THREE.Group;
  colliders: SecretPassageCollider[];
  boxColliders: BoxCollider[];
  interactives: SecretPassageInteractive[];
  update: (elapsed: number, dt: number) => void;
}

interface TunnelSample {
  x: number;
  y: number;
  z: number;
  tx: number;
  tz: number;
  nx: number;
  nz: number;
  s: number;
  branch: TunnelBranchId;
}

const EXIT_GROUND_Y = groundHeightAt(FOREST_CAVE_MOUTH.x, FOREST_CAVE_MOUTH.z);
const HOGSMEADE_GROUND_Y = groundHeightAt(HOGSMEADE_CELLAR_EXIT.x, HOGSMEADE_CELLAR_EXIT.z);

// Deterministic 3D value noise & 3-octave FBM for organic bedrock carving
function hash3(ix: number, iy: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iy * 311.7 + iz * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function noise3(x: number, y: number, z: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);

  const n000 = hash3(ix, iy, iz);
  const n100 = hash3(ix + 1, iy, iz);
  const n010 = hash3(ix, iy + 1, iz);
  const n110 = hash3(ix + 1, iy + 1, iz);
  const n001 = hash3(ix, iy, iz + 1);
  const n101 = hash3(ix + 1, iy, iz + 1);
  const n011 = hash3(ix, iy + 1, iz + 1);
  const n111 = hash3(ix + 1, iy + 1, iz + 1);

  const nx00 = n000 + (n100 - n000) * ux;
  const nx10 = n010 + (n110 - n010) * ux;
  const nx01 = n001 + (n101 - n001) * ux;
  const nx11 = n011 + (n111 - n011) * ux;

  const nxy0 = nx00 + (nx10 - nx00) * uy;
  const nxy1 = nx01 + (nx11 - nx01) * uy;

  return nxy0 + (nxy1 - nxy0) * uz;
}

function fbm3(x: number, y: number, z: number): number {
  let v = 0;
  let amp = 0.52;
  let freq = 1.0;
  for (let o = 0; o < 3; o++) {
    v += (noise3(x * freq, y * freq, z * freq) * 2 - 1) * amp;
    freq *= 2.07;
    amp *= 0.48;
  }
  return v;
}

function sampleCurve(
  points: THREE.Vector3[],
  count: number,
  branch: TunnelBranchId,
  floorFn: (s: number) => number,
): TunnelSample[] {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const out: TunnelSample[] = [];
  const p = new THREE.Vector3();
  const tan = new THREE.Vector3();
  for (let i = 0; i <= count; i++) {
    const s = i / count;
    curve.getPointAt(s, p);
    curve.getTangentAt(s, tan);
    const len = Math.hypot(tan.x, tan.z) || 1;
    const tx = tan.x / len;
    const tz = tan.z / len;
    const nx = -tz;
    const nz = tx;
    out.push({
      x: p.x,
      y: floorFn(s),
      z: p.z,
      tx,
      tz,
      nx,
      nz,
      s,
      branch,
    });
  }
  return out;
}

const TRUNK_SAMPLES = sampleCurve(
  [
    new THREE.Vector3(WASHROOM_HOLE.centerX, 0, WASHROOM_HOLE.centerZ),
    new THREE.Vector3(-33.4, 0, -24.2),
    new THREE.Vector3(-38.8, 0, -18.8),
    new THREE.Vector3(CROSSROADS_CENTER.x, 0, CROSSROADS_CENTER.z),
  ],
  44,
  'trunk',
  () => TUNNEL_FLOOR_Y,
);

const FOREST_SAMPLES = sampleCurve(
  [
    new THREE.Vector3(CROSSROADS_CENTER.x, 0, CROSSROADS_CENTER.z),
    new THREE.Vector3(-49.2, 0, -19.2),
    new THREE.Vector3(-54.2, 0, -24.4),
    new THREE.Vector3(-58.8, 0, -24.2),
    new THREE.Vector3(FOREST_CAVE_MOUTH.x, 0, FOREST_CAVE_MOUTH.z),
  ],
  46,
  'forest',
  (s) => {
    if (s <= 0.42) return TUNNEL_FLOOR_Y;
    const t = THREE.MathUtils.clamp((s - 0.42) / 0.58, 0, 1);
    const tSmooth = t * t * (3 - 2 * t) * 0.35 + t * 0.65;
    return THREE.MathUtils.lerp(TUNNEL_FLOOR_Y, EXIT_GROUND_Y, tSmooth);
  },
);

const HOGSMEADE_SAMPLES = sampleCurve(
  [
    new THREE.Vector3(CROSSROADS_CENTER.x, 0, CROSSROADS_CENTER.z),
    new THREE.Vector3(-36.0, 0, 6.0),
    new THREE.Vector3(-12.0, 0, 28.0),
    new THREE.Vector3(18.0, 0, 48.0),
    new THREE.Vector3(44.0, 0, 66.0),
    new THREE.Vector3(56.5, 0, 84.0),
    new THREE.Vector3(61.5, 0, 88.0),
    new THREE.Vector3(65.0, 0, 88.0),
    new THREE.Vector3(HOGSMEADE_CELLAR_EXIT.x, 0, HOGSMEADE_CELLAR_EXIT.z),
  ],
  116,
  'hogsmeade',
  (s) => {
    // Deep under castle grounds & lake edge (-6.1m) before climbing stone cellar steps at s >= 0.875
    if (s < 0.2) {
      const t = s / 0.2;
      return THREE.MathUtils.lerp(TUNNEL_FLOOR_Y, -6.0, t * t * (3 - 2 * t));
    }
    if (s <= 0.82) return -6.0;
    if (s < 0.885) {
      const t = (s - 0.82) / 0.065;
      return THREE.MathUtils.lerp(-6.0, -5.2, t);
    }
    const t = THREE.MathUtils.clamp((s - 0.885) / 0.115, 0, 1);
    const tSmooth = t * t * (3 - 2 * t) * 0.28 + t * 0.72;
    return THREE.MathUtils.lerp(-5.2, HOGSMEADE_GROUND_Y, tSmooth);
  },
);

const ALL_BRANCH_SAMPLES: TunnelSample[] = [
  ...TRUNK_SAMPLES,
  ...FOREST_SAMPLES,
  ...HOGSMEADE_SAMPLES,
];

const HILLOCK_BOUNDS = {
  minX: -62.5,
  maxX: -50.2,
  minZ: -28.8,
  maxZ: -19.6,
};

function forestHillockHeightAt(x: number, z: number): number {
  const ux = THREE.MathUtils.clamp(
    (x - HILLOCK_BOUNDS.minX) / (HILLOCK_BOUNDS.maxX - HILLOCK_BOUNDS.minX),
    0,
    1,
  );
  const uz = THREE.MathUtils.clamp(
    (z - HILLOCK_BOUNDS.minZ) / (HILLOCK_BOUNDS.maxZ - HILLOCK_BOUNDS.minZ),
    0,
    1,
  );
  const archX = Math.sin(ux * Math.PI);
  const archZ = Math.sin(uz * Math.PI);
  const dome = Math.pow(Math.max(0, archX * archZ), 0.55);
  const rockNoise = 0.22 * Math.sin(x * 0.9 + z * 0.7) + 0.14 * Math.cos(x * 1.6 - z * 1.3);
  return 1.35 + dome * 3.15 + rockNoise * dome;
}

export interface TunnelQueryResult {
  inside: boolean;
  branch: TunnelBranchId;
  floorY: number;
  ceilingY: number;
  cx: number;
  cz: number;
  nx: number;
  nz: number;
  tx: number;
  tz: number;
  s: number;
  dist: number;
  lateralOffset: number;
}

const _queryOut: TunnelQueryResult = {
  inside: false,
  branch: 'trunk',
  floorY: TUNNEL_FLOOR_Y,
  ceilingY: TUNNEL_FLOOR_Y + 3.6,
  cx: 0,
  cz: 0,
  nx: 0,
  nz: 1,
  tx: 1,
  tz: 0,
  s: 0,
  dist: 999,
  lateralOffset: 0,
};

export function querySecretTunnel(x: number, z: number, y: number): TunnelQueryResult {
  if (x < -64.8 || x > 70.5 || z < -32.2 || z > 91.5 || y > 2.35 || y < -7.5) {
    _queryOut.inside = false;
    _queryOut.dist = 999;
    return _queryOut;
  }

  // Crossroads Domed Chamber
  const crossDist = Math.hypot(x - CROSSROADS_CENTER.x, z - CROSSROADS_CENTER.z);
  if (crossDist < 3.55 && y >= -6.4 && y < TUNNEL_FLOOR_Y + 4.35) {
    _queryOut.inside = true;
    _queryOut.branch = 'crossroads';
    _queryOut.floorY = TUNNEL_FLOOR_Y;
    _queryOut.ceilingY = TUNNEL_FLOOR_Y + 4.4;
    _queryOut.cx = CROSSROADS_CENTER.x;
    _queryOut.cz = CROSSROADS_CENTER.z;
    _queryOut.nx = 0;
    _queryOut.nz = 1;
    _queryOut.tx = 1;
    _queryOut.tz = 0;
    _queryOut.s = 0.5;
    _queryOut.dist = crossDist;
    _queryOut.lateralOffset = 0;
    return _queryOut;
  }

  let bestSample = ALL_BRANCH_SAMPLES[0];
  let bestDistSq = Infinity;
  for (let i = 0; i < ALL_BRANCH_SAMPLES.length; i++) {
    const sp = ALL_BRANCH_SAMPLES[i];
    const dx = x - sp.x;
    const dz = z - sp.z;
    const dSq = dx * dx + dz * dz;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestSample = sp;
    }
  }

  const dist = Math.sqrt(bestDistSq);
  const lateralOffset = (x - bestSample.x) * bestSample.nx + (z - bestSample.z) * bestSample.nz;
  const maxR = bestSample.branch === 'hogsmeade' && bestSample.s > 0.88 ? 2.1 : 2.38;
  const inside =
    dist < maxR &&
    y < bestSample.y + 3.65 &&
    y >= bestSample.y - 1.35 &&
    x >= -62.95 &&
    x <= 68.45;

  _queryOut.inside = inside;
  _queryOut.branch = bestSample.branch;
  _queryOut.floorY = bestSample.y;
  _queryOut.ceilingY = bestSample.y + 3.55;
  _queryOut.cx = bestSample.x;
  _queryOut.cz = bestSample.z;
  _queryOut.nx = bestSample.nx;
  _queryOut.nz = bestSample.nz;
  _queryOut.tx = bestSample.tx;
  _queryOut.tz = bestSample.tz;
  _queryOut.s = bestSample.s;
  _queryOut.dist = dist;
  _queryOut.lateralOffset = lateralOffset;
  return _queryOut;
}

export function resolveSecretPassageFloorY(
  x: number,
  z: number,
  currentFootY: number,
  fallbackY: number,
): number {
  // 1. Subterranean tunnel network & stairs
  if (currentFootY < 2.2 && x >= -63.8 && x <= 69.2 && z >= -32.0 && z <= 91.0) {
    const q = querySecretTunnel(x, z, currentFootY);
    if (q.dist < 2.35 && currentFootY < q.floorY + 2.15) {
      return q.floorY;
    }
    const crossDist = Math.hypot(x - CROSSROADS_CENTER.x, z - CROSSROADS_CENTER.z);
    if (crossDist < 4.1 && currentFootY < TUNNEL_FLOOR_Y + 2.4) {
      return TUNNEL_FLOOR_Y;
    }
  }

  // 2. Outdoor Forbidden Forest Mossy Cave Hillock Roof
  if (
    currentFootY >= 2.0 &&
    x >= HILLOCK_BOUNDS.minX &&
    x <= HILLOCK_BOUNDS.maxX &&
    z >= HILLOCK_BOUNDS.minZ &&
    z <= HILLOCK_BOUNDS.maxZ
  ) {
    const moundY = forestHillockHeightAt(x, z);
    if (moundY > fallbackY) return moundY;
  }

  // 3. Hogsmeade Cellar Stairhouse Roof when walking/flying above
  if (currentFootY >= 2.3 && x >= 61.8 && x <= 68.8 && z >= 86.0 && z <= 90.0) {
    return Math.max(fallbackY, HOGSMEADE_GROUND_Y + 2.45);
  }

  return fallbackY;
}

export function clampPlayerInTunnel(pos: THREE.Vector3): boolean {
  const q = querySecretTunnel(pos.x, pos.z, pos.y);
  if (!q.inside) return false;

  if (q.branch === 'crossroads') {
    // Allow walking smoothly out any of the 3 tunnel mouths, while bounding rocky corners
    const dx = pos.x - CROSSROADS_CENTER.x;
    const dz = pos.z - CROSSROADS_CENTER.z;
    const d = Math.hypot(dx, dz);
    if (d > 3.25) {
      // Check if aligned with any branch mouth
      const mouthDirs = [
        [0.64, -0.77], // toward Washroom trunk
        [-0.71, -0.71], // toward Forest branch
        [0.37, 0.93], // toward Hogsmeade branch
      ];
      let maxDot = -1;
      for (const [mx, mz] of mouthDirs) {
        const dot = (dx * mx + dz * mz) / (d || 1);
        if (dot > maxDot) maxDot = dot;
      }
      if (maxDot < 0.72) {
        pos.x = CROSSROADS_CENTER.x + (dx / d) * 3.25;
        pos.z = CROSSROADS_CENTER.z + (dz / d) * 3.25;
      }
    }
    return true;
  }

  // Washroom bottom shaft rim
  if (q.branch === 'trunk' && q.s < 0.06) {
    const dx = pos.x - WASHROOM_HOLE.centerX;
    const dz = pos.z - WASHROOM_HOLE.centerZ;
    const d = Math.hypot(dx, dz);
    if (d > 1.38 && d > 0.001) {
      const forwardDot = (dx * q.tx + dz * q.tz) / d;
      if (forwardDot < 0.35) {
        pos.x = WASHROOM_HOLE.centerX + (dx / d) * 1.38;
        pos.z = WASHROOM_HOLE.centerZ + (dz / d) * 1.38;
      }
    }
  }

  // Release cleanly at outdoor portals
  const nearForestExit = q.branch === 'forest' && q.s >= 0.94;
  const nearHogsmeadeExit = q.branch === 'hogsmeade' && q.s >= 0.975;
  if (!nearForestExit && !nearHogsmeadeExit) {
    const maxLat = q.branch === 'hogsmeade' && q.s > 0.88 ? 1.05 : 1.24;
    if (Math.abs(q.lateralOffset) > maxLat) {
      const clampedLat = THREE.MathUtils.clamp(q.lateralOffset, -maxLat, maxLat);
      const correction = clampedLat - q.lateralOffset;
      pos.x += q.nx * correction;
      pos.z += q.nz * correction;
    }
  }

  return true;
}

export function clampCameraInTunnel(
  target: THREE.Vector3,
  desired: THREE.Vector3,
  playerY: number,
  out: THREE.Vector3,
): boolean {
  const qTarget = querySecretTunnel(target.x, target.z, playerY);
  if (!qTarget.inside) return false;

  out.copy(desired);

  const dxCam = out.x - target.x;
  const dyCam = out.y - target.y;
  const dzCam = out.z - target.z;
  const fullDist = Math.hypot(dxCam, dyCam, dzCam);
  const maxCamDist = qTarget.branch === 'crossroads' ? 3.55 : 2.95;
  if (fullDist > maxCamDist && fullDist > 0.01) {
    const scale = maxCamDist / fullDist;
    out.set(target.x + dxCam * scale, target.y + dyCam * scale, target.z + dzCam * scale);
  }

  const qCam = querySecretTunnel(out.x, out.z, Math.min(playerY, out.y));
  const refFloor = qCam.dist < 3.0 ? qCam.floorY : qTarget.floorY;
  const refCeil = qCam.dist < 3.0 ? qCam.ceilingY : qTarget.ceilingY;
  out.y = THREE.MathUtils.clamp(out.y, refFloor + 0.56, refCeil - 0.52);

  if (qCam.branch !== 'crossroads' && qCam.dist < 3.3) {
    const nearExit =
      (qCam.branch === 'forest' && qCam.s >= 0.93) ||
      (qCam.branch === 'hogsmeade' && qCam.s >= 0.965);
    if (!nearExit) {
      const maxCamLat = qCam.branch === 'hogsmeade' && qCam.s > 0.88 ? 1.08 : 1.24;
      if (Math.abs(qCam.lateralOffset) > maxCamLat) {
        const clampedLat = THREE.MathUtils.clamp(qCam.lateralOffset, -maxCamLat, maxCamLat);
        const corr = clampedLat - qCam.lateralOffset;
        out.x += qCam.nx * corr;
        out.z += qCam.nz * corr;
      }
    }
  }

  return true;
}

/**
 * Generates an organic tapered gnarled tree root mesh along a 3D spline
 * (replaces uniform grey pipes).
 */
function createTaperedRootGeometry(
  points: THREE.Vector3[],
  rStart: number,
  rEnd: number,
  tubularSegs = 12,
  radialSegs = 6,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const upRef = new THREE.Vector3(0, 0, 1);
  const tan = new THREE.Vector3();
  const binorm = new THREE.Vector3();
  const norm = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    const pt = curve.getPointAt(t);
    curve.getTangentAt(t, tan).normalize();

    binorm.crossVectors(tan, upRef);
    if (binorm.lengthSq() < 1e-4) {
      binorm.set(1, 0, 0);
    } else {
      binorm.normalize();
    }
    norm.crossVectors(binorm, tan).normalize();

    const baseRad = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.82));
    for (let j = 0; j <= radialSegs; j++) {
      const a = (j / radialSegs) * Math.PI * 2;
      const barkRidge = 1.0 + 0.16 * Math.sin(a * 3.0 + t * 9.0);
      const rad = baseRad * barkRidge;
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      positions.push(
        pt.x + (norm.x * cosA + binorm.x * sinA) * rad,
        pt.y + (norm.y * cosA + binorm.y * sinA) * rad,
        pt.z + (norm.z * cosA + binorm.z * sinA) * rad,
      );
      uvs.push(j / radialSegs, t * 2.5);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = a + stride;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildSecretPassage(
  mats: WizardingMaterialLibrary,
  isSoftwareGl: boolean,
  mistTex: THREE.CanvasTexture,
): SecretPassageBuildResult {
  const group = new THREE.Group();
  const colliders: SecretPassageCollider[] = [];
  const boxColliders: BoxCollider[] = [];
  const interactives: SecretPassageInteractive[] = [];
  const flickeringTorches: Array<{ flame: THREE.Mesh; light: THREE.PointLight | null; phase: number }> = [];

  // ---------------------------------------------------------------------------
  // 1. 1F HOGWARTS WASHROOM ENTRY HOLE, HINGED IRON GRATE & LADDER SHAFT
  // ---------------------------------------------------------------------------
  const hx = WASHROOM_HOLE.centerX;
  const hz = WASHROOM_HOLE.centerZ;
  const shaftDepth = FLOOR_1_Y - TUNNEL_FLOOR_Y; // ~7.52m

  const washroomEntryGroup = new THREE.Group();
  washroomEntryGroup.position.set(hx, FLOOR_1_Y, hz);

  const curbHalf = 0.88;
  const curbThick = 0.22;
  const curbH = 0.22;
  const curbBars: Array<[number, number, number, number]> = [
    [0, -curbHalf, 1.98, curbThick],
    [0, curbHalf, 1.98, curbThick],
    [-curbHalf, 0, curbThick, 1.56],
    [curbHalf, 0, curbThick, 1.56],
  ];
  for (const [cx, cz, cw, cd] of curbBars) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(cw, curbH, cd), mats.creviceAoStone);
    curb.position.set(cx, curbH * 0.5, cz);
    curb.castShadow = !isSoftwareGl;
    curb.receiveShadow = true;
    washroomEntryGroup.add(curb);
  }

  for (let m = 0; m < 10; m++) {
    const ang = (m / 10) * Math.PI * 2 + 0.3;
    const patch = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14 + (m % 3) * 0.04, 0), mats.caveMoss);
    patch.scale.set(1.3, 0.45, 1.1);
    patch.position.set(Math.cos(ang) * 0.84, 0.14, Math.sin(ang) * 0.84);
    washroomEntryGroup.add(patch);
  }

  // Propped-open Heavy Hinged Wrought-Iron Grate Hatch
  const gratePivot = new THREE.Group();
  gratePivot.position.set(-0.78, 0.22, 0);
  gratePivot.rotation.z = 1.34;
  const grateFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 1.52), mats.ironMetal);
  const grateFrameR = grateFrameL.clone();
  grateFrameR.position.x = 1.52;
  const grateFrameN = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.06, 0.08), mats.ironMetal);
  grateFrameN.position.set(0.76, 0, -0.74);
  const grateFrameS = grateFrameN.clone();
  grateFrameS.position.z = 0.74;
  gratePivot.add(grateFrameL, grateFrameR, grateFrameN, grateFrameS);
  for (let b = -0.54; b <= 0.54; b += 0.27) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.48, 6), mats.ironMetal);
    bar.rotation.x = Math.PI / 2;
    bar.position.set(0.76, 0, b);
    gratePivot.add(bar);
  }
  const brassClasp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.22), mats.brushedBrass);
  brassClasp.position.set(1.5, 0.03, 0);
  gratePivot.add(brassClasp);
  washroomEntryGroup.add(gratePivot);

  const shaftCylinder = new THREE.Mesh(
    new THREE.CylinderGeometry(1.16, 1.3, shaftDepth + 0.4, 16, 5, true),
    new THREE.MeshStandardMaterial({
      map: mats.castleStone.map,
      normalMap: mats.castleStone.normalMap,
      roughness: 0.92,
      color: 0x5c6068,
      side: THREE.DoubleSide,
    }),
  );
  shaftCylinder.position.y = -shaftDepth * 0.5;
  washroomEntryGroup.add(shaftCylinder);

  for (const ry of [-1.4, -3.4, -5.4]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.08, 7, 16), mats.creviceAoStone);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = ry;
    washroomEntryGroup.add(ring);
  }

  const ladderGroup = new THREE.Group();
  ladderGroup.position.set(0, 0, -0.72);
  for (const sx of [-0.34, 0.34]) {
    const rail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, shaftDepth + 0.35, 8),
      mats.ironMetal,
    );
    rail.position.set(sx, -shaftDepth * 0.5 + 0.12, 0);
    ladderGroup.add(rail);
  }
  const rungCount = 18;
  for (let r = 0; r < rungCount; r++) {
    const ry = -shaftDepth + 0.25 + (r / (rungCount - 1)) * (shaftDepth - 0.12);
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.72, 8), mats.ironMetal);
    rung.rotation.z = Math.PI / 2;
    rung.position.set(0, ry, 0);
    ladderGroup.add(rung);
  }
  washroomEntryGroup.add(ladderGroup);

  const holeShaftLight = new THREE.PointLight(0xffb454, 4.5, 9, 1.7);
  holeShaftLight.position.set(0, -1.6, 0);
  washroomEntryGroup.add(holeShaftLight);

  const extPlinth = new THREE.Mesh(new THREE.BoxGeometry(7.0, 2.3, 2.2), mats.creviceAoStone);
  extPlinth.position.set(-31.2, 1.15, -31.8);
  extPlinth.receiveShadow = true;
  group.add(extPlinth);

  group.add(washroomEntryGroup);

  colliders.push({
    x: hx,
    z: hz,
    radius: 0.78,
    minY: FLOOR_1_Y - 0.4,
    maxY: FLOOR_1_Y + 2.2,
  });

  interactives.push({
    id: 'tunnel-washroom-enter',
    label: 'Secret Underground Hole (Washroom 1F)',
    x: hx,
    y: FLOOR_1_Y + 0.65,
    z: hz,
    mesh: washroomEntryGroup,
    radius: 2.8,
    tunnelAction: 'washroom_down',
  });

  const bottomLadderAnchor = new THREE.Group();
  bottomLadderAnchor.position.set(hx, TUNNEL_FLOOR_Y, hz - 0.55);
  group.add(bottomLadderAnchor);
  interactives.push({
    id: 'tunnel-washroom-exit',
    label: 'Iron Ladder to Hogwarts Washroom (1F)',
    x: hx,
    y: TUNNEL_FLOOR_Y + 1.0,
    z: hz - 0.35,
    mesh: bottomLadderAnchor,
    radius: 2.9,
    tunnelAction: 'washroom_up',
  });

  // ---------------------------------------------------------------------------
  // 2. NATURAL CARVED BEDROCK CAVE BRANCHES + UNEVEN WET COBBLESTONE FLOOR
  // ---------------------------------------------------------------------------
  const floorPositions: number[] = [];
  const floorUvs: number[] = [];
  const floorColors: number[] = [];
  const floorIndices: number[] = [];

  const wallPositions: number[] = [];
  const wallUvs: number[] = [];
  const wallColors: number[] = [];
  const wallIndices: number[] = [];

  const archSteps = 16;
  const floorCols = 5;

  const shaftFloor = new THREE.Mesh(
    new THREE.CylinderGeometry(1.78, 1.78, 0.25, 18),
    mats.courtyardCobble,
  );
  shaftFloor.position.set(hx, TUNNEL_FLOOR_Y - 0.12, hz);
  shaftFloor.receiveShadow = true;
  group.add(shaftFloor);

  const buildBranchMesh = (samples: TunnelSample[]) => {
    const floorBaseVertex = floorPositions.length / 3;
    const wallBaseVertex = wallPositions.length / 3;

    for (let i = 0; i < samples.length; i++) {
      const sp = samples[i];
      const vCoord = i * 0.45;
      const crossDist = Math.hypot(sp.x - CROSSROADS_CENTER.x, sp.z - CROSSROADS_CENTER.z);
      // Flare out gently near Crossroads so junction transitions smoothly
      const flare = crossDist < 5.5 ? 1.0 + (1.0 - THREE.MathUtils.clamp(crossDist / 5.5, 0, 1)) * 0.55 : 1.0;
      const isCellarStairs = sp.branch === 'hogsmeade' && sp.s > 0.875;
      const halfW = (isCellarStairs ? 1.56 : 1.88) * flare;
      const archH = (isCellarStairs ? 3.15 : 3.72) * (0.95 + 0.18 * (flare - 1.0));

      // 5-vertex-wide uneven damp floor strip
      for (let f = 0; f < floorCols; f++) {
        const u = (f / (floorCols - 1)) * 2 - 1; // -1..1
        const lat = u * halfW * 1.06;
        const wx = sp.x + sp.nx * lat;
        const wz = sp.z + sp.nz * lat;
        const puddleDip =
          Math.abs(u) < 0.72 && !isCellarStairs
            ? Math.min(0, fbm3(wx * 0.28, 0, wz * 0.28) * 0.09)
            : 0;
        const edgeRaise = Math.pow(Math.abs(u), 2.4) * 0.08;
        floorPositions.push(wx, sp.y + puddleDip + edgeRaise, wz);
        floorUvs.push((u + 1) * 0.75, vCoord);

        const edgeDark = 1.0 - Math.pow(Math.abs(u), 1.8) * 0.52;
        const grime = 0.72 + 0.22 * fbm3(wx * 0.4, 1.2, wz * 0.4);
        floorColors.push(edgeDark * grime * 0.86, edgeDark * grime * 0.92, edgeDark * grime * 0.88);
      }

      // 17-vertex jagged FBM rock cross-section
      for (let a = 0; a <= archSteps; a++) {
        const theta = (a / archSteps) * Math.PI;
        const baseLat = Math.cos(theta) * halfW;
        const baseUp = Math.sin(theta) * archH;

        const wxRaw = sp.x + sp.nx * baseLat;
        const wyRaw = sp.y + baseUp;
        const wzRaw = sp.z + sp.nz * baseLat;

        // Strong multi-octave craggy cave displacement (milder on Hogsmeade brick cellar steps)
        const rockScale = isCellarStairs ? 0.14 : 0.44 * (0.35 + 0.65 * Math.sin(theta));
        const d1 = fbm3(wxRaw * 0.55, wyRaw * 0.62, wzRaw * 0.55) * rockScale;
        const d2 = fbm3(wxRaw * 1.25 + 4.3, wyRaw * 1.35, wzRaw * 1.25 - 2.1) * rockScale * 0.45;
        const rockNoise = d1 + d2;

        const lat = baseLat + Math.cos(theta) * rockNoise;
        const up = baseUp - 0.16 + Math.sin(theta) * rockNoise;

        const wx = sp.x + sp.nx * lat;
        const wy = sp.y + up;
        const wz = sp.z + sp.nz * lat;

        wallPositions.push(wx, wy, wz);
        wallUvs.push((a / archSteps) * 3.0, vCoord);

        // Bedrock color tinting: damp mossy earth & dark charcoal crevices
        const mossPatch = THREE.MathUtils.clamp(fbm3(wx * 0.34 + 9.1, wy * 0.4, wz * 0.34) * 0.9 + 0.35, 0, 1);
        const crevice = THREE.MathUtils.clamp(0.55 + rockNoise * 1.15, 0.28, 1.05);
        const branchWarmth = sp.branch === 'hogsmeade' ? 0.07 : 0;
        wallColors.push(
          (0.36 + branchWarmth - mossPatch * 0.08) * crevice,
          (0.37 + mossPatch * 0.13) * crevice,
          (0.35 - mossPatch * 0.08) * crevice,
        );
      }

      if (i < samples.length - 1) {
        const fb = floorBaseVertex + i * floorCols;
        const fn = floorBaseVertex + (i + 1) * floorCols;
        for (let f = 0; f < floorCols - 1; f++) {
          floorIndices.push(fb + f, fb + f + 1, fn + f);
          floorIndices.push(fb + f + 1, fn + f + 1, fn + f);
        }

        // Omit branch vault wall triangles right inside the Crossroads dome so openings stay 100% clear
        const midX = (sp.x + samples[i + 1].x) * 0.5;
        const midZ = (sp.z + samples[i + 1].z) * 0.5;
        if (Math.hypot(midX - CROSSROADS_CENTER.x, midZ - CROSSROADS_CENTER.z) > 2.85) {
          const stride = archSteps + 1;
          const wb = wallBaseVertex + i * stride;
          const wn = wallBaseVertex + (i + 1) * stride;
          for (let a = 0; a < archSteps; a++) {
            wallIndices.push(wb + a, wn + a, wb + a + 1);
            wallIndices.push(wb + a + 1, wn + a, wn + a + 1);
          }
        }
      }
    }
  };

  buildBranchMesh(TRUNK_SAMPLES);
  buildBranchMesh(FOREST_SAMPLES);
  buildBranchMesh(HOGSMEADE_SAMPLES);

  // Crossroads Domed Natural Cavern Vault (-44.0, -5.2, -14.0) with 3 carved branch openings
  const domeRings = 12;
  const domeSegs = 36;
  const domeR = 4.25;
  const domeH = 4.65;
  const domeWallBase = wallPositions.length / 3;

  // Crossroads floor slab
  const crossFloor = new THREE.Mesh(
    new THREE.CircleGeometry(4.3, 28),
    new THREE.MeshPhysicalMaterial({
      map: mats.courtyardCobble.map,
      normalMap: mats.courtyardCobble.normalMap,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughness: 0.36,
      clearcoat: 0.65,
      clearcoatRoughness: 0.14,
      color: 0x626b68,
    }),
  );
  crossFloor.rotation.x = -Math.PI / 2;
  crossFloor.position.set(CROSSROADS_CENTER.x, TUNNEL_FLOOR_Y + 0.01, CROSSROADS_CENTER.z);
  crossFloor.receiveShadow = true;
  group.add(crossFloor);

  // Direction vectors out of Crossroads toward the 3 branches (for doorway carving)
  const trunkExitVec = new THREE.Vector2(
    TRUNK_SAMPLES[TRUNK_SAMPLES.length - 4].x - CROSSROADS_CENTER.x,
    TRUNK_SAMPLES[TRUNK_SAMPLES.length - 4].z - CROSSROADS_CENTER.z,
  ).normalize();
  const forestExitVec = new THREE.Vector2(
    FOREST_SAMPLES[3].x - CROSSROADS_CENTER.x,
    FOREST_SAMPLES[3].z - CROSSROADS_CENTER.z,
  ).normalize();
  const hogsExitVec = new THREE.Vector2(
    HOGSMEADE_SAMPLES[4].x - CROSSROADS_CENTER.x,
    HOGSMEADE_SAMPLES[4].z - CROSSROADS_CENTER.z,
  ).normalize();

  for (let r = 0; r <= domeRings; r++) {
    const phi = (r / domeRings) * (Math.PI * 0.5); // 0 = floor rim, PI/2 = apex
    for (let s = 0; s <= domeSegs; s++) {
      const ang = (s / domeSegs) * Math.PI * 2;
      const dirX = Math.cos(ang);
      const dirZ = Math.sin(ang);
      const rad = Math.cos(phi) * domeR;
      const baseX = CROSSROADS_CENTER.x + dirX * rad;
      const baseZ = CROSSROADS_CENTER.z + dirZ * rad;
      const baseY = TUNNEL_FLOOR_Y - 0.2 + Math.sin(phi) * domeH;

      const jitter = fbm3(baseX * 0.55, baseY * 0.65, baseZ * 0.55) * 0.48 * Math.cos(phi * 0.4);
      const wx = baseX + dirX * jitter;
      const wz = baseZ + dirZ * jitter;
      const wy = baseY + Math.sin(phi) * jitter * 0.6;

      wallPositions.push(wx, wy, wz);
      wallUvs.push((s / domeSegs) * 4.0, (r / domeRings) * 2.0);
      const cr = THREE.MathUtils.clamp(0.58 + jitter * 0.9, 0.3, 1.0);
      wallColors.push(0.38 * cr, 0.41 * cr, 0.36 * cr);
    }
  }

  const domeStride = domeSegs + 1;
  for (let r = 0; r < domeRings; r++) {
    const phiMid = ((r + 0.5) / domeRings) * (Math.PI * 0.5);
    const upMid = Math.sin(phiMid) * domeH;
    for (let s = 0; s < domeSegs; s++) {
      const angMid = ((s + 0.5) / domeSegs) * Math.PI * 2;
      const dirX = Math.cos(angMid);
      const dirZ = Math.sin(angMid);
      // Carve 3 natural cave doorways where phi is below arch height (~3.35m)
      let inMouth = false;
      if (upMid < 3.35) {
        const dTrunk = dirX * trunkExitVec.x + dirZ * trunkExitVec.y;
        const dForest = dirX * forestExitVec.x + dirZ * forestExitVec.y;
        const dHogs = dirX * hogsExitVec.x + dirZ * hogsExitVec.y;
        if (dTrunk > 0.86 || dForest > 0.86 || dHogs > 0.86) {
          inMouth = true;
        }
      }
      if (!inMouth) {
        const a = domeWallBase + r * domeStride + s;
        const b = a + domeStride;
        wallIndices.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  }

  const tunnelFloorGeo = new THREE.BufferGeometry();
  tunnelFloorGeo.setAttribute('position', new THREE.Float32BufferAttribute(floorPositions, 3));
  tunnelFloorGeo.setAttribute('uv', new THREE.Float32BufferAttribute(floorUvs, 2));
  tunnelFloorGeo.setAttribute('color', new THREE.Float32BufferAttribute(floorColors, 3));
  tunnelFloorGeo.setIndex(floorIndices);
  tunnelFloorGeo.computeVertexNormals();

  const tunnelFloorMat = new THREE.MeshPhysicalMaterial({
    map: mats.courtyardCobble.map,
    normalMap: mats.courtyardCobble.normalMap,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughness: 0.38,
    metalness: 0.08,
    clearcoat: 0.62,
    clearcoatRoughness: 0.14,
    vertexColors: true,
    side: THREE.DoubleSide,
  });
  const tunnelFloorMesh = new THREE.Mesh(tunnelFloorGeo, tunnelFloorMat);
  tunnelFloorMesh.receiveShadow = true;
  group.add(tunnelFloorMesh);

  const tunnelVaultGeo = new THREE.BufferGeometry();
  tunnelVaultGeo.setAttribute('position', new THREE.Float32BufferAttribute(wallPositions, 3));
  tunnelVaultGeo.setAttribute('uv', new THREE.Float32BufferAttribute(wallUvs, 2));
  tunnelVaultGeo.setAttribute('color', new THREE.Float32BufferAttribute(wallColors, 3));
  tunnelVaultGeo.setIndex(wallIndices);
  tunnelVaultGeo.computeVertexNormals();

  const tunnelVaultMesh = new THREE.Mesh(tunnelVaultGeo, mats.caveRock);
  tunnelVaultMesh.receiveShadow = true;
  group.add(tunnelVaultMesh);

  // ---------------------------------------------------------------------------
  // 3. WET FLOOR PUDDLES, BROKEN STONE ARCHES, ROOTS, CLUSTERED FUNGI & TORCHES
  // ---------------------------------------------------------------------------
  const puddleMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b161c,
    roughness: 0.04,
    metalness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.5,
    transparent: true,
    opacity: 0.88,
  });

  const puddleCoords: Array<{ x: number; y: number; z: number; rx: number; rz: number }> = [];
  const addPuddle = (sp: TunnelSample, latShift: number, scale: number) => {
    const pGeo = new THREE.CircleGeometry(scale, 14);
    const pPos = pGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 1; i < pPos.count; i++) {
      const x = pPos.getX(i);
      const y = pPos.getY(i);
      const ang = Math.atan2(y, x);
      const warp = 0.82 + 0.25 * Math.sin(ang * 3.0 + sp.x) + 0.14 * Math.cos(ang * 5.0 - sp.z);
      pPos.setXY(i, x * warp, y * warp * 1.35);
    }
    pGeo.computeVertexNormals();
    const puddle = new THREE.Mesh(pGeo, puddleMat);
    puddle.rotation.x = -Math.PI / 2;
    puddle.rotation.z = Math.atan2(sp.nx, sp.nz);
    const px = sp.x + sp.nx * latShift;
    const pz = sp.z + sp.nz * latShift;
    puddle.position.set(px, sp.y + 0.015, pz);
    group.add(puddle);
    puddleCoords.push({ x: px, y: sp.y, z: pz, rx: scale, rz: scale * 1.2 });
  };

  for (let i = 6; i < TRUNK_SAMPLES.length - 4; i += 9) {
    addPuddle(TRUNK_SAMPLES[i], (i % 2 === 0 ? 1 : -1) * 0.28, 0.72);
  }
  for (let i = 4; i <= 18; i += 7) {
    addPuddle(FOREST_SAMPLES[i], -0.25, 0.76);
  }
  for (let i = 6; i < 94; i += 11) {
    addPuddle(HOGSMEADE_SAMPLES[i], (i % 2 === 0 ? -1 : 1) * 0.34, 0.85);
  }

  // Crumbled Ancient Stone Voussoir Archways & Mossy Rubble (NO smooth Torus pipes!)
  const addRuinedArchway = (sp: TunnelSample, seed: number) => {
    const yaw = Math.atan2(sp.tx, sp.tz);
    const archGrp = new THREE.Group();
    archGrp.position.set(sp.x, sp.y, sp.z);
    archGrp.rotation.y = yaw;

    // 7 irregular chiseled masonry voussoirs framing sides and crown (skip one block occasionally for ruin feel)
    const blockCount = 9;
    for (let b = 0; b < blockCount; b++) {
      if (b === 4 && seed % 2 === 0) continue; // Broken keystone gap!
      const theta = (b / (blockCount - 1)) * Math.PI;
      const r = 1.62;
      const bx = Math.cos(theta) * r;
      const by = Math.sin(theta) * 3.15 + 0.15;
      const block = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.56, 0.42 + (b % 2) * 0.08),
        b % 3 === 0 ? mats.creviceAoStone : mats.castleStoneTrim,
      );
      block.position.set(bx, by, (b % 2 === 0 ? 0.03 : -0.02));
      block.rotation.z = theta - Math.PI / 2 + Math.sin(seed + b) * 0.07;
      block.receiveShadow = true;
      archGrp.add(block);
    }

    // Fallen mossy rubble beside base piers
    for (const sx of [-1, 1]) {
      const rubble = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.24 + (seed % 3) * 0.05, 0),
        mats.creviceAoStone,
      );
      rubble.scale.set(1.2, 0.65, 1.0);
      rubble.position.set(sx * 1.48, 0.12, (seed % 2 === 0 ? 0.42 : -0.38));
      rubble.rotation.set(0.3, seed, 0.2);
      archGrp.add(rubble);
    }
    group.add(archGrp);
  };

  for (let i = 8; i < TRUNK_SAMPLES.length - 6; i += 14) {
    addRuinedArchway(TRUNK_SAMPLES[i], i);
  }
  for (let i = 10; i < 92; i += 18) {
    addRuinedArchway(HOGSMEADE_SAMPLES[i], i + 3);
  }

  // Organic Dark-Brown Tapered Branching Tree Roots firmly embedded into cave ceiling & walls
  const addBranchingRootCluster = (sp: TunnelSample, side: number, seed: number) => {
    const startX = sp.x + sp.nx * side * 0.68;
    const startY = sp.y + 3.85;
    const startZ = sp.z + sp.nz * side * 0.68;

    const mainPts = [
      new THREE.Vector3(startX, startY, startZ),
      new THREE.Vector3(
        sp.x + sp.nx * side * 1.18 + sp.tx * 0.25,
        sp.y + 2.75,
        sp.z + sp.nz * side * 1.18 + sp.tz * 0.25,
      ),
      new THREE.Vector3(
        sp.x + sp.nx * side * 1.56 - sp.tx * 0.18,
        sp.y + 1.45,
        sp.z + sp.nz * side * 1.56 - sp.tz * 0.18,
      ),
      new THREE.Vector3(
        sp.x + sp.nx * side * 1.72 + sp.tx * 0.12,
        sp.y - 0.12,
        sp.z + sp.nz * side * 1.72 + sp.tz * 0.12,
      ),
    ];
    const mainRoot = new THREE.Mesh(
      createTaperedRootGeometry(mainPts, 0.14, 0.025, 12, 6),
      mats.dampRootBark,
    );
    group.add(mainRoot);

    // Secondary forked rootlets gripping rock wall / ceiling
    const forkPts = [
      mainPts[1].clone(),
      new THREE.Vector3(
        sp.x + sp.nx * side * 1.48 + sp.tx * 0.72,
        sp.y + 2.05,
        sp.z + sp.nz * side * 1.48 + sp.tz * 0.72,
      ),
      new THREE.Vector3(
        sp.x + sp.nx * side * 1.78 + sp.tx * 1.05,
        sp.y + 1.15,
        sp.z + sp.nz * side * 1.78 + sp.tz * 1.05,
      ),
    ];
    group.add(
      new THREE.Mesh(createTaperedRootGeometry(forkPts, 0.068, 0.01, 8, 5), mats.dampRootBark),
    );

    if (seed % 2 === 0) {
      // Short ceiling rootlet piercing ceiling rock and hanging naturally
      const hangPts = [
        new THREE.Vector3(sp.x - sp.nx * side * 0.35, sp.y + 3.85, sp.z - sp.nz * side * 0.35),
        new THREE.Vector3(sp.x - sp.nx * side * 0.55 + sp.tx * 0.15, sp.y + 3.05, sp.z - sp.nz * side * 0.55 + sp.tz * 0.15),
        new THREE.Vector3(sp.x - sp.nx * side * 0.48 - sp.tx * 0.08, sp.y + 2.38, sp.z - sp.nz * side * 0.48 - sp.tz * 0.08),
      ];
      group.add(
        new THREE.Mesh(createTaperedRootGeometry(hangPts, 0.062, 0.008, 7, 5), mats.dampRootBark),
      );
    }
  };

  for (let i = 16; i < TRUNK_SAMPLES.length - 4; i += 8) {
    addBranchingRootCluster(TRUNK_SAMPLES[i], i % 2 === 0 ? 1 : -1, i);
  }
  for (let i = 4; i < FOREST_SAMPLES.length - 4; i += 6) {
    addBranchingRootCluster(FOREST_SAMPLES[i], i % 2 === 0 ? 1 : -1, i + 1);
  }
  for (let i = 6; i < 86; i += 10) {
    addBranchingRootCluster(HOGSMEADE_SAMPLES[i], i % 2 === 0 ? 1 : -1, i + 2);
  }

  // Carved Damp Stone Stairs on BOTH exits (Forest Climb + Hogsmeade Cellar Steps)
  const stairGeo = new THREE.BoxGeometry(2.65, 0.34, 0.68);
  for (let s = 0.44; s <= 0.97; s += 0.024) {
    const fIdx = Math.min(FOREST_SAMPLES.length - 1, Math.round(s * (FOREST_SAMPLES.length - 1)));
    const sp = FOREST_SAMPLES[fIdx];
    const tread = new THREE.Mesh(stairGeo, mats.castleStoneTrim);
    tread.position.set(sp.x, sp.y - 0.15, sp.z);
    tread.rotation.y = Math.atan2(sp.tx, sp.tz);
    tread.receiveShadow = true;
    group.add(tread);
  }

  const cellarStairGeo = new THREE.BoxGeometry(2.25, 0.34, 0.62);
  for (let s = 0.885; s <= 0.992; s += 0.0075) {
    const hIdx = Math.min(HOGSMEADE_SAMPLES.length - 1, Math.round(s * (HOGSMEADE_SAMPLES.length - 1)));
    const sp = HOGSMEADE_SAMPLES[hIdx];
    const tread = new THREE.Mesh(cellarStairGeo, mats.castleStoneTrim);
    tread.position.set(sp.x, sp.y - 0.16, sp.z);
    tread.rotation.y = Math.atan2(sp.tx, sp.tz);
    tread.receiveShadow = true;
    group.add(tread);
  }

  // Detailed Clustered Forest Fungi & Shelf Mushrooms (LatheGeometry wavy caps + stems, warm amber/ochre)
  const capProfile = [
    new THREE.Vector2(0.0, 0.078),
    new THREE.Vector2(0.045, 0.072),
    new THREE.Vector2(0.092, 0.044),
    new THREE.Vector2(0.125, 0.008),
    new THREE.Vector2(0.118, -0.005),
    new THREE.Vector2(0.025, 0.018),
  ];
  const shroomCapGeo = new THREE.LatheGeometry(capProfile, 12);
  const shroomStemGeo = new THREE.CylinderGeometry(0.015, 0.026, 0.18, 6);
  shroomStemGeo.translate(0, 0.09, 0);

  const shroomCapMat = new THREE.MeshStandardMaterial({
    color: 0xd99b52,
    emissive: 0xb4621a,
    emissiveIntensity: 0.72,
    roughness: 0.48,
  });
  const shroomStemMat = new THREE.MeshStandardMaterial({
    color: 0xc2b29a,
    roughness: 0.88,
  });
  const shelfFungiMat = new THREE.MeshStandardMaterial({
    color: 0x7c5a38,
    emissive: 0x8a5822,
    emissiveIntensity: 0.25,
    roughness: 0.76,
  });

  const addFungiCluster = (sp: TunnelSample, side: number, seed: number) => {
    const baseLat = side * 1.48;
    const cx = sp.x + sp.nx * baseLat;
    const cz = sp.z + sp.nz * baseLat;
    const cluster = new THREE.Group();
    cluster.position.set(cx, sp.y, cz);

    for (let k = 0; k < 5; k++) {
      const sc = 0.55 + ((seed + k * 3) % 5) * 0.22;
      const ox = (Math.sin(k * 2.1 + seed) * 0.18);
      const oz = (Math.cos(k * 1.7 + seed) * 0.18);
      const stem = new THREE.Mesh(shroomStemGeo, shroomStemMat);
      stem.scale.set(sc, sc * (0.9 + (k % 2) * 0.35), sc);
      stem.position.set(ox, 0, oz);
      stem.rotation.set(Math.sin(k + seed) * 0.16, 0, Math.cos(k + seed) * 0.16);

      const cap = new THREE.Mesh(shroomCapGeo, shroomCapMat);
      cap.scale.set(sc, sc, sc);
      cap.position.set(
        ox + Math.sin(k + seed) * 0.025,
        0.18 * sc * (0.9 + (k % 2) * 0.35),
        oz,
      );
      cap.rotation.set(Math.sin(k + seed) * 0.18, k * 1.2, Math.cos(k + seed) * 0.18);
      cluster.add(stem, cap);
    }

    // Bracket shelf fungi sprouting up the damp rock wall
    for (let s = 0; s < 3; s++) {
      const shelf = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14 - s * 0.02, 0.09, 0.032, 8, 1, false, 0, Math.PI),
        shelfFungiMat,
      );
      shelf.position.set(sp.nx * side * 0.18, 0.45 + s * 0.24, sp.nz * side * 0.18 + (s - 1) * 0.12);
      shelf.rotation.y = Math.atan2(-sp.nx * side, -sp.nz * side);
      cluster.add(shelf);
    }
    group.add(cluster);
  };

  for (let i = 10; i < TRUNK_SAMPLES.length - 4; i += 8) {
    addFungiCluster(TRUNK_SAMPLES[i], i % 2 === 0 ? 1 : -1, i);
  }
  for (let i = 5; i < FOREST_SAMPLES.length - 5; i += 7) {
    addFungiCluster(FOREST_SAMPLES[i], i % 2 === 0 ? -1 : 1, i + 4);
  }
  for (let i = 8; i < 92; i += 10) {
    addFungiCluster(HOGSMEADE_SAMPLES[i], i % 2 === 0 ? 1 : -1, i + 7);
  }

  // Wall-Mounted Forged Iron Torches (warm amber cave firelight)
  const torchFlameMat = new THREE.MeshStandardMaterial({
    color: 0xffd27d,
    emissive: 0xff7b1a,
    emissiveIntensity: 2.3,
    roughness: 0.25,
  });

  const addWallTorch = (sp: TunnelSample, side: number, withLight: boolean, phase: number) => {
    const lx = sp.x + sp.nx * side * 1.56;
    const ly = sp.y + 2.05;
    const lz = sp.z + sp.nz * side * 1.56;

    const sconce = new THREE.Group();
    sconce.position.set(lx, ly, lz);
    sconce.rotation.y = Math.atan2(-sp.nx * side, -sp.nz * side);

    const wallPlate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 0.05), mats.ironMetal);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 0.48, 6), mats.ironMetal);
    arm.rotation.x = 0.46;
    arm.position.set(0, 0.08, 0.16);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.035, 0.12, 7), mats.ironMetal);
    cup.position.set(0, 0.28, 0.26);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.078, 0.26, 7), torchFlameMat);
    flame.position.set(0, 0.42, 0.26);
    sconce.add(wallPlate, arm, cup, flame);
    group.add(sconce);

    let light: THREE.PointLight | null = null;
    if (withLight) {
      light = new THREE.PointLight(0xff9b40, 8.2, 16, 1.55);
      light.position.set(sp.x + sp.nx * side * 1.02, ly + 0.35, sp.z + sp.nz * side * 1.02);
      group.add(light);
    }
    flickeringTorches.push({ flame, light, phase });
  };

  let torchIdx = 0;
  for (let i = 5; i < TRUNK_SAMPLES.length - 4; i += 12) {
    addWallTorch(TRUNK_SAMPLES[i], i % 2 === 0 ? 1 : -1, !isSoftwareGl || torchIdx % 2 === 0, torchIdx * 1.3);
    torchIdx++;
  }
  for (let i = 6; i < FOREST_SAMPLES.length - 5; i += 12) {
    addWallTorch(FOREST_SAMPLES[i], i % 2 === 0 ? -1 : 1, !isSoftwareGl || torchIdx % 2 === 0, torchIdx * 1.3);
    torchIdx++;
  }
  for (let i = 10; i < HOGSMEADE_SAMPLES.length - 3; i += 14) {
    addWallTorch(
      HOGSMEADE_SAMPLES[i],
      i % 2 === 0 ? 1 : -1,
      (!isSoftwareGl && torchIdx % 2 === 0) || torchIdx % 3 === 0,
      torchIdx * 1.3,
    );
    torchIdx++;
  }

  // Crossroads Central Carved Oak Signpost & Hanging Iron Lantern
  const signGroup = new THREE.Group();
  signGroup.position.set(CROSSROADS_CENTER.x - 1.55, TUNNEL_FLOOR_Y, CROSSROADS_CENTER.z + 1.45);
  const postBase = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), mats.creviceAoStone);
  postBase.scale.set(1.2, 0.65, 1.2);
  postBase.position.y = 0.22;
  const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 2.55, 8), mats.oakWood);
  signPost.position.y = 1.32;
  signGroup.add(postBase, signPost);

  const boards: Array<{ title: string; sub: string; y: number; rotY: number }> = [
    { title: 'HOGWARTS WASHROOM', sub: 'North-East Ladder Shaft', y: 2.38, rotY: Math.atan2(trunkExitVec.x, trunkExitVec.y) },
    { title: 'FORBIDDEN FOREST', sub: 'West Root Cave Exit', y: 2.02, rotY: Math.atan2(forestExitVec.x, forestExitVec.y) },
    { title: 'HOGSMEADE VILLAGE', sub: 'South-East Honeydukes Cellar', y: 1.66, rotY: Math.atan2(hogsExitVec.x, hogsExitVec.y) },
  ];
  for (const bd of boards) {
    const boardMat = mats.createVillageSignMaterial(bd.title, bd.sub, '#1a120d', '#e5c171');
    const plank = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.28, 0.06), boardMat);
    plank.position.set(Math.sin(bd.rotY) * 0.42, bd.y, Math.cos(bd.rotY) * 0.42);
    plank.rotation.y = bd.rotY + Math.PI / 2;
    signGroup.add(plank);
  }
  const crossLight = new THREE.PointLight(0xffad48, 10.5, 14, 1.5);
  crossLight.position.set(CROSSROADS_CENTER.x, TUNNEL_FLOOR_Y + 3.4, CROSSROADS_CENTER.z);
  group.add(signGroup, crossLight);
  colliders.push({
    x: CROSSROADS_CENTER.x - 1.55,
    z: CROSSROADS_CENTER.z + 1.45,
    radius: 0.55,
    minY: TUNNEL_FLOOR_Y - 0.5,
    maxY: TUNNEL_FLOOR_Y + 3.0,
  });

  // Dripping Water Particle Streaks falling from cavern ceiling onto puddles
  const dripCount = isSoftwareGl ? 24 : 56;
  const dripPositions = new Float32Array(dripCount * 3);
  const dripSpeeds = new Float32Array(dripCount);
  const dripFloors = new Float32Array(dripCount);
  const dripCeils = new Float32Array(dripCount);
  for (let i = 0; i < dripCount; i++) {
    const p = puddleCoords.length > 0
      ? puddleCoords[i % puddleCoords.length]
      : { x: CROSSROADS_CENTER.x, y: TUNNEL_FLOOR_Y, z: CROSSROADS_CENTER.z, rx: 0.6, rz: 0.6 };
    const px = p.x + Math.sin(i * 4.1) * p.rx * 0.55;
    const pz = p.z + Math.cos(i * 5.7) * p.rz * 0.55;
    const ceilY = p.y + 3.35;
    dripPositions[i * 3] = px;
    dripPositions[i * 3 + 1] = p.y + ((i * 0.37) % 3.2);
    dripPositions[i * 3 + 2] = pz;
    dripSpeeds[i] = 2.6 + (i % 4) * 0.45;
    dripFloors[i] = p.y + 0.04;
    dripCeils[i] = ceilY;
  }
  const dripGeo = new THREE.BufferGeometry();
  dripGeo.setAttribute('position', new THREE.BufferAttribute(dripPositions, 3));
  const drips = new THREE.Points(
    dripGeo,
    new THREE.PointsMaterial({
      color: 0xa5d8ff,
      size: 0.085,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
  );
  group.add(drips);

  // Thick Low-Lying Subterranean Mist across all 3 tunnel branches
  const mistCount = isSoftwareGl ? 50 : 110;
  const mistPos = new Float32Array(mistCount * 3);
  const mistPhases = new Float32Array(mistCount);
  for (let i = 0; i < mistCount; i++) {
    const sp = ALL_BRANCH_SAMPLES[Math.floor((i / mistCount) * (ALL_BRANCH_SAMPLES.length - 1))];
    const jitterLat = Math.sin(i * 7.3) * 0.85;
    mistPos[i * 3] = sp.x + sp.nx * jitterLat;
    mistPos[i * 3 + 1] = sp.y + 0.38 + (i % 3) * 0.22;
    mistPos[i * 3 + 2] = sp.z + sp.nz * jitterLat;
    mistPhases[i] = i * 0.65;
  }
  const tunnelMistGeo = new THREE.BufferGeometry();
  tunnelMistGeo.setAttribute('position', new THREE.BufferAttribute(mistPos, 3));
  const tunnelMist = new THREE.Points(
    tunnelMistGeo,
    new THREE.PointsMaterial({
      map: mistTex,
      color: 0x9eb2bc,
      size: 3.6,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    }),
  );
  group.add(tunnelMist);

  // ---------------------------------------------------------------------------
  // 4. FORBIDDEN FOREST CAVE PORTAL, MOSSY HILLOCK & GNARLED OAK ROOTS
  // ---------------------------------------------------------------------------
  const hillockNx = 18;
  const hillockNz = 16;
  const hillPos: number[] = [];
  const hillUv: number[] = [];
  const hillCol: number[] = [];
  const hillIdx: number[] = [];

  for (let ix = 0; ix <= hillockNx; ix++) {
    const u = ix / hillockNx;
    const x = THREE.MathUtils.lerp(HILLOCK_BOUNDS.minX, HILLOCK_BOUNDS.maxX, u);
    for (let iz = 0; iz <= hillockNz; iz++) {
      const v = iz / hillockNz;
      const z = THREE.MathUtils.lerp(HILLOCK_BOUNDS.minZ, HILLOCK_BOUNDS.maxZ, v);
      let y = forestHillockHeightAt(x, z);
      if (x < -58.8 && Math.abs(z + 24.0) < 1.95) {
        y = Math.max(y, EXIT_GROUND_Y + 2.95);
      }
      hillPos.push(x, y, z);
      hillUv.push(u * 4, v * 4);
      const mossTint = 0.5 + 0.5 * Math.sin(x * 0.7 + z * 0.6);
      hillCol.push(0.24 + mossTint * 0.08, 0.34 + mossTint * 0.14, 0.22 + mossTint * 0.06);
    }
  }
  for (let ix = 0; ix < hillockNx; ix++) {
    for (let iz = 0; iz < hillockNz; iz++) {
      const a = ix * (hillockNz + 1) + iz;
      const b = a + 1;
      const c = (ix + 1) * (hillockNz + 1) + iz;
      const d = c + 1;
      hillIdx.push(a, b, c, b, d, c);
    }
  }
  const hillockGeo = new THREE.BufferGeometry();
  hillockGeo.setAttribute('position', new THREE.Float32BufferAttribute(hillPos, 3));
  hillockGeo.setAttribute('uv', new THREE.Float32BufferAttribute(hillUv, 2));
  hillockGeo.setAttribute('color', new THREE.Float32BufferAttribute(hillCol, 3));
  hillockGeo.setIndex(hillIdx);
  hillockGeo.computeVertexNormals();

  const hillockMesh = new THREE.Mesh(hillockGeo, mats.terrainSurface);
  hillockMesh.receiveShadow = true;
  hillockMesh.castShadow = !isSoftwareGl;
  group.add(hillockMesh);

  const cavePortalGroup = new THREE.Group();
  cavePortalGroup.position.set(FOREST_CAVE_MOUTH.x + 0.5, EXIT_GROUND_Y, FOREST_CAVE_MOUTH.z);

  for (const [ox, oy, oz, rad, sx, sy, sz] of [
    [0.2, 1.2, -2.55, 1.45, 1.2, 1.35, 1.1],
    [0.2, 1.2, 2.55, 1.45, 1.2, 1.35, 1.1],
    [0.9, 2.95, -1.5, 1.15, 1.1, 0.95, 1.1],
    [0.9, 2.95, 1.5, 1.15, 1.1, 0.95, 1.1],
    [0.6, 3.45, 0, 1.25, 1.25, 0.85, 1.65],
    [3.8, 2.4, -3.9, 1.7, 1.5, 1.2, 1.3],
    [3.8, 2.4, 3.9, 1.7, 1.5, 1.2, 1.3],
  ]) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rad, 1), mats.creviceAoStone);
    rock.scale.set(sx, sy, sz);
    rock.position.set(ox, oy, oz);
    rock.castShadow = !isSoftwareGl;
    rock.receiveShadow = true;
    cavePortalGroup.add(rock);
  }

  for (const side of [-1, 1]) {
    const archRootPts = [
      new THREE.Vector3(-0.6, -0.3, side * 3.1),
      new THREE.Vector3(0.1, 1.6, side * 2.45),
      new THREE.Vector3(0.4, 3.35, side * 1.25),
      new THREE.Vector3(1.1, 3.85, 0),
    ];
    const archRoot = new THREE.Mesh(
      createTaperedRootGeometry(archRootPts, 0.34, 0.12, 10, 7),
      mats.dampRootBark,
    );
    archRoot.castShadow = !isSoftwareGl;
    cavePortalGroup.add(archRoot);
  }

  const guideX = FOREST_CAVE_MOUTH.x - 1.5;
  const guideZ = FOREST_CAVE_MOUTH.z + 2.65;
  const guideY = groundHeightAt(guideX, guideZ);
  const guidePost = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 2.65, 7), mats.ironMetal);
  guidePost.position.set(guideX, guideY + 1.32, guideZ);
  const guideArm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.07, 0.07), mats.ironMetal);
  guideArm.position.set(guideX + 0.24, guideY + 2.6, guideZ);
  const guideOrb = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 10), torchFlameMat);
  guideOrb.position.set(guideX + 0.48, guideY + 2.4, guideZ);
  const guideLight = new THREE.PointLight(0xffa448, 9.5, 16, 1.6);
  guideLight.position.set(guideX + 0.48, guideY + 2.38, guideZ);
  group.add(guidePost, guideArm, guideOrb, guideLight);

  group.add(cavePortalGroup);

  boxColliders.push(
    { minX: -62.5, maxX: -50.2, minZ: -29.0, maxZ: -26.2, minY: 0, maxY: 4.5 },
    { minX: -62.5, maxX: -50.2, minZ: -22.2, maxZ: -19.4, minY: 0, maxY: 4.5 },
    { minX: -53.0, maxX: -50.0, minZ: -26.4, maxZ: -22.0, minY: 0.8, maxY: 4.5 },
  );

  colliders.push(
    { x: FOREST_CAVE_MOUTH.x + 0.5, z: FOREST_CAVE_MOUTH.z - 2.6, radius: 1.35, minY: 0, maxY: 4.5 },
    { x: FOREST_CAVE_MOUTH.x + 0.5, z: FOREST_CAVE_MOUTH.z + 2.6, radius: 1.35, minY: 0, maxY: 4.5 },
  );

  interactives.push({
    id: 'tunnel-forest-enter',
    label: 'Secret Tunnel Cave (to Hogwarts & Hogsmeade)',
    x: FOREST_CAVE_MOUTH.x - 0.8,
    y: EXIT_GROUND_Y + 1.1,
    z: FOREST_CAVE_MOUTH.z,
    mesh: cavePortalGroup,
    radius: 2.6,
    tunnelAction: 'forest_in',
  });

  // ---------------------------------------------------------------------------
  // 5. HOGSMEADE VILLAGE CELLAR STAIRHOUSE EXIT (ONE-EYED WITCH / HONEYDUKES)
  // ---------------------------------------------------------------------------
  const cellarGroup = new THREE.Group();
  cellarGroup.position.set(65.5, HOGSMEADE_GROUND_Y, 88.0);

  // Side masonry parapet walls flanking the stone stairwell (open at East x=+3.2 for street walk-in)
  for (const sz of [-1.62, 1.62]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.35, 0.52), mats.castleStone);
    wall.position.set(0, 1.18, sz);
    wall.castShadow = !isSoftwareGl;
    wall.receiveShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.2, 0.64), mats.castleStoneTrim);
    cap.position.set(0, 2.4, sz);
    cellarGroup.add(wall, cap);

    // Wrought-iron stair rail extending out on the street curb
    const rail = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.07, 0.07), mats.ironMetal);
    rail.position.set(3.2, 0.95, sz * 0.72);
    cellarGroup.add(rail);
  }

  // West rear stone wall & pitched slate cellar roof covering the descending stair pocket
  const rearWall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.4, 3.6), mats.castleStone);
  rearWall.position.set(-3.2, 1.2, 0);
  const cellarRoofShape = new THREE.Shape();
  cellarRoofShape.moveTo(-1.95, 0);
  cellarRoofShape.lineTo(1.95, 0);
  cellarRoofShape.lineTo(0, 1.45);
  cellarRoofShape.closePath();
  const cellarRoofGeo = new THREE.ExtrudeGeometry(cellarRoofShape, {
    depth: 7.2,
    bevelEnabled: false,
  });
  cellarRoofGeo.rotateY(Math.PI / 2);
  cellarRoofGeo.translate(-3.6, 2.45, 0);
  const cellarRoof = new THREE.Mesh(cellarRoofGeo, mats.slateRoof);
  cellarRoof.castShadow = !isSoftwareGl;
  const cellarSnow = new THREE.Mesh(new THREE.BoxGeometry(7.3, 0.14, 3.9), mats.snowCap);
  cellarSnow.position.set(0, 3.2, 0);
  cellarSnow.scale.set(1, 0.7, 0.86);
  cellarGroup.add(rearWall, cellarRoof, cellarSnow);

  // Carved Honeydukes Secret Cellar Sign & Warm Hanging Lantern above East entry arch
  const cellarSignMat = mats.createVillageSignMaterial(
    'SECRET CELLAR',
    'To Hogwarts & Forbidden Forest',
    '#19110d',
    '#e3b763',
  );
  const cellarSign = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.68, 2.55), cellarSignMat);
  cellarSign.position.set(3.38, 2.68, 0);
  const cellarLantern = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), torchFlameMat);
  cellarLantern.position.set(3.45, 2.02, 1.38);
  const cellarLight = new THREE.PointLight(0xffaa44, 10.5, 16, 1.5);
  cellarLight.position.set(3.8, 2.2, 1.4);
  cellarGroup.add(cellarSign, cellarLantern, cellarLight);

  group.add(cellarGroup);

  // Colliders around Hogsmeade cellar masonry walls (leaving East doorway x=68.5..70 open)
  boxColliders.push(
    { minX: 61.9, maxX: 69.0, minZ: 85.9, maxZ: 86.75, minY: 0, maxY: 4.5 },
    { minX: 61.9, maxX: 69.0, minZ: 89.25, maxZ: 90.1, minY: 0, maxY: 4.5 },
    { minX: 61.8, maxX: 62.7, minZ: 86.4, maxZ: 89.6, minY: 0.4, maxY: 4.5 },
  );

  interactives.push({
    id: 'tunnel-hogsmeade-enter',
    label: 'Honeydukes Secret Cellar Passage (to Hogwarts & Forest)',
    x: HOGSMEADE_CELLAR_EXIT.x + 0.5,
    y: HOGSMEADE_GROUND_Y + 1.0,
    z: HOGSMEADE_CELLAR_EXIT.z,
    mesh: cellarGroup,
    radius: 2.8,
    tunnelAction: 'hogsmeade_in',
  });

  return {
    group,
    colliders,
    boxColliders,
    interactives,
    update(elapsed: number, dt: number) {
      holeShaftLight.intensity = 4.2 + Math.sin(elapsed * 2.1) * 0.9;
      guideLight.intensity = 9.2 + Math.sin(elapsed * 9.5) * 1.2;
      cellarLight.intensity = 10.0 + Math.sin(elapsed * 7.8 + 1.2) * 1.3;
      crossLight.intensity = 10.2 + Math.sin(elapsed * 6.4) * 1.1;

      for (const fl of flickeringTorches) {
        const s = 0.9 + Math.sin(elapsed * 11.5 + fl.phase) * 0.16;
        fl.flame.scale.set(s, s + 0.14, s);
        if (fl.light) {
          fl.light.intensity = 8.0 + Math.sin(elapsed * 8.6 + fl.phase) * 1.4;
        }
      }

      const dAttr = dripGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < dripCount; i++) {
        let dy = dAttr.getY(i) - dripSpeeds[i] * dt;
        if (dy <= dripFloors[i]) {
          dy = dripCeils[i];
        }
        dAttr.setY(i, dy);
      }
      dAttr.needsUpdate = true;

      const mAttr = tunnelMistGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < mistCount; i++) {
        mAttr.setX(i, mAttr.getX(i) + Math.sin(elapsed * 0.4 + mistPhases[i]) * dt * 0.18);
        mAttr.setZ(i, mAttr.getZ(i) + Math.cos(elapsed * 0.35 + mistPhases[i]) * dt * 0.18);
      }
      mAttr.needsUpdate = true;
    },
  };
}
