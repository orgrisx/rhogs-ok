import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { WizardingMaterialLibrary } from './materials';
import { WATER_LEVEL, groundHeightAt } from './terrain';

export interface ForestCollider {
  x: number;
  z: number;
  radius: number;
  minY?: number;
  maxY?: number;
}

function hash2(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function normalizeForMerge(raw: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw.clone();
  if (!g.attributes.normal) {
    g.computeVertexNormals();
  }
  if (!g.attributes.uv) {
    const count = g.attributes.position.count;
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
  }
  for (const key of Object.keys(g.attributes)) {
    if (key !== 'position' && key !== 'normal' && key !== 'uv') {
      g.deleteAttribute(key);
    }
  }
  return g;
}

function makeDeformedFoliageLobe(
  radius: number,
  detail: number,
  seed: number,
  sx: number,
  sy: number,
  sz: number,
  tx: number,
  ty: number,
  tz: number,
): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n =
      1.0 +
      0.24 * Math.sin(x * 1.9 + seed) * Math.cos(z * 1.7 - seed * 0.6) +
      0.16 * Math.cos(y * 2.5 + x * 1.3 + seed * 1.4);
    pos.setXYZ(i, x * n * sx + tx, y * n * sy + ty, z * n * sz + tz);
  }
  geo.computeVertexNormals();
  return normalizeForMerge(geo);
}

function buildGnarledOakGeometries(seed: number): {
  barkGeo: THREE.BufferGeometry;
  canopyGeo: THREE.BufferGeometry;
} {
  const barkParts: THREE.BufferGeometry[] = [];
  const canopyParts: THREE.BufferGeometry[] = [];

  const leanX = (hash2(seed * 3.1) - 0.5) * 1.6;
  const leanZ = (hash2(seed * 5.7) - 0.5) * 1.4;

  // 1. Massive flared undulating trunk spine splitting into a crooked upper crown
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.45, 0),
    new THREE.Vector3(leanX * 0.25, 2.2, leanZ * 0.22),
    new THREE.Vector3(-leanX * 0.18, 5.4, leanZ * 0.65),
    new THREE.Vector3(leanX * 0.42, 8.6, -leanZ * 0.15),
    new THREE.Vector3(leanX * 0.25, 11.4, leanZ * 0.3),
  ]);
  const mainTrunk = new THREE.TubeGeometry(trunkCurve, 12, 0.72, 8, false);
  // Taper trunk smoothly from thick gnarled buttress up toward fork
  const tPos = mainTrunk.attributes.position;
  for (let i = 0; i < tPos.count; i++) {
    const py = tPos.getY(i);
    const hT = THREE.MathUtils.clamp((py + 0.45) / 11.85, 0, 1);
    const pt = trunkCurve.getPointAt(hT);
    const dx = tPos.getX(i) - pt.x;
    const dz = tPos.getZ(i) - pt.z;
    const ang = Math.atan2(dz, dx);
    const flare = hT < 0.22 ? 1.0 + (1.0 - hT / 0.22) * (0.48 + 0.24 * Math.sin(ang * 5 + seed)) : 1.0;
    const taper = THREE.MathUtils.lerp(1.22, 0.42, hT) * flare;
    tPos.setX(i, pt.x + dx * taper);
    tPos.setZ(i, pt.z + dz * taper);
  }
  mainTrunk.computeVertexNormals();
  barkParts.push(normalizeForMerge(mainTrunk));

  // 2. Five thick gnarled surface roots gripping deeply into the soil
  for (let r = 0; r < 5; r++) {
    const ra = (r / 5) * Math.PI * 2 + seed * 0.65 + (hash2(seed * 11 + r) - 0.5) * 0.35;
    const reach = 2.4 + hash2(seed * 19 + r) * 1.4;
    const rootCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(ra) * 0.32, 1.55, Math.sin(ra) * 0.32),
      new THREE.Vector3(Math.cos(ra + 0.1) * (reach * 0.52), 0.38, Math.sin(ra + 0.1) * (reach * 0.52)),
      new THREE.Vector3(Math.cos(ra - 0.14) * reach, -0.32, Math.sin(ra - 0.14) * reach),
      new THREE.Vector3(Math.cos(ra - 0.22) * (reach + 0.75), -0.68, Math.sin(ra - 0.22) * (reach + 0.75)),
    ]);
    const rootGeo = new THREE.TubeGeometry(rootCurve, 7, 0.28, 6, false);
    const rp = rootGeo.attributes.position;
    for (let i = 0; i < rp.count; i++) {
      const dist = Math.hypot(rp.getX(i), rp.getZ(i));
      const taper = THREE.MathUtils.clamp(1.25 - dist / (reach + 1.1), 0.32, 1.25);
      const pt = rootCurve.getPointAt(THREE.MathUtils.clamp(dist / (reach + 0.75), 0, 1));
      rp.setXYZ(
        i,
        pt.x + (rp.getX(i) - pt.x) * taper,
        pt.y + (rp.getY(i) - pt.y) * taper,
        pt.z + (rp.getZ(i) - pt.z) * taper,
      );
    }
    rootGeo.computeVertexNormals();
    barkParts.push(normalizeForMerge(rootGeo));
  }

  // 3. Six twisted spreading oak limbs + secondary forks + layered dark foliage lobes
  for (let b = 0; b < 6; b++) {
    const ba = (b / 6) * Math.PI * 2 + seed * 0.9 + (hash2(seed * 23 + b) - 0.5) * 0.4;
    const startY = 6.2 + (b % 3) * 1.45;
    const spread = 3.8 + hash2(seed * 31 + b) * 2.4;
    const tipY = startY + 2.4 + (b % 2) * 1.65;
    const limbCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(leanX * 0.15, startY, leanZ * 0.15),
      new THREE.Vector3(Math.cos(ba) * (spread * 0.45), startY + 1.15, Math.sin(ba) * (spread * 0.45)),
      new THREE.Vector3(Math.cos(ba + 0.22) * (spread * 0.82), tipY - 0.45, Math.sin(ba + 0.22) * (spread * 0.82)),
      new THREE.Vector3(Math.cos(ba + 0.34) * spread, tipY + 0.35, Math.sin(ba + 0.34) * spread),
    ]);
    const limbGeo = new THREE.TubeGeometry(limbCurve, 7, 0.24, 6, false);
    const lp = limbGeo.attributes.position;
    for (let i = 0; i < lp.count; i++) {
      const radialD = Math.hypot(lp.getX(i), lp.getZ(i));
      const t = THREE.MathUtils.clamp(radialD / spread, 0, 1);
      const pt = limbCurve.getPointAt(t);
      const taper = THREE.MathUtils.lerp(1.15, 0.36, t);
      lp.setXYZ(
        i,
        pt.x + (lp.getX(i) - pt.x) * taper,
        pt.y + (lp.getY(i) - pt.y) * taper,
        pt.z + (lp.getZ(i) - pt.z) * taper,
      );
    }
    limbGeo.computeVertexNormals();
    barkParts.push(normalizeForMerge(limbGeo));

    // Forked secondary branch elbow
    const subA = ba - 0.55;
    const subCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(ba) * (spread * 0.45), startY + 1.15, Math.sin(ba) * (spread * 0.45)),
      new THREE.Vector3(Math.cos(subA) * (spread * 0.85), tipY + 0.8, Math.sin(subA) * (spread * 0.85)),
    ]);
    barkParts.push(normalizeForMerge(new THREE.TubeGeometry(subCurve, 4, 0.12, 5, false)));

    // Overlapping layered foliage lobes at limb tips
    const lx = Math.cos(ba + 0.28) * (spread * 0.92);
    const lz = Math.sin(ba + 0.28) * (spread * 0.92);
    canopyParts.push(
      makeDeformedFoliageLobe(2.35, 1, seed + b * 2.1, 1.32, 0.68, 1.24, lx, tipY + 0.55, lz),
      makeDeformedFoliageLobe(
        1.75,
        1,
        seed + b * 3.7,
        1.25,
        0.62,
        1.18,
        Math.cos(subA) * (spread * 0.82),
        tipY + 1.2,
        Math.sin(subA) * (spread * 0.82),
      ),
    );
  }

  // Upper crown layered oak leaf canopy pads (deep overlapping silhouette)
  canopyParts.push(
    makeDeformedFoliageLobe(2.85, 1, seed + 17.3, 1.38, 0.72, 1.32, leanX * 0.2, 11.9, leanZ * 0.2),
    makeDeformedFoliageLobe(2.2, 1, seed + 29.1, 1.24, 0.78, 1.22, -0.9, 13.1, 0.7),
    makeDeformedFoliageLobe(1.95, 1, seed + 41.7, 1.18, 0.72, 1.26, 1.1, 12.6, -0.8),
  );

  return {
    barkGeo: mergeGeometries(barkParts, false)!,
    canopyGeo: mergeGeometries(canopyParts, false)!,
  };
}

function buildScotsPineGeometries(seed: number): {
  barkGeo: THREE.BufferGeometry;
  canopyGeo: THREE.BufferGeometry;
} {
  const barkParts: THREE.BufferGeometry[] = [];
  const canopyParts: THREE.BufferGeometry[] = [];

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.45, 0),
    new THREE.Vector3(Math.sin(seed) * 0.35, 4.5, Math.cos(seed) * 0.25),
    new THREE.Vector3(-Math.sin(seed * 1.4) * 0.45, 10.2, Math.cos(seed * 1.1) * 0.4),
    new THREE.Vector3(Math.sin(seed * 0.7) * 0.3, 15.8, -Math.cos(seed * 0.8) * 0.25),
  ]);
  const trunk = new THREE.TubeGeometry(curve, 10, 0.46, 7, false);
  const pos = trunk.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const py = pos.getY(i);
    const t = THREE.MathUtils.clamp((py + 0.45) / 16.25, 0, 1);
    const pt = curve.getPointAt(t);
    const flare = t < 0.14 ? 1.0 + (1.0 - t / 0.14) * 0.45 : 1.0;
    const taper = THREE.MathUtils.lerp(1.15, 0.34, t) * flare;
    pos.setX(i, pt.x + (pos.getX(i) - pt.x) * taper);
    pos.setZ(i, pt.z + (pos.getZ(i) - pt.z) * taper);
  }
  trunk.computeVertexNormals();
  barkParts.push(normalizeForMerge(trunk));

  // Flared root knees + deadwood lower snag stubs
  for (let r = 0; r < 4; r++) {
    const ra = (r / 4) * Math.PI * 2 + seed * 0.5;
    const rc = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(ra) * 0.2, 0.9, Math.sin(ra) * 0.2),
      new THREE.Vector3(Math.cos(ra) * 1.5, -0.45, Math.sin(ra) * 1.5),
    ]);
    barkParts.push(normalizeForMerge(new THREE.TubeGeometry(rc, 4, 0.18, 5, false)));
  }

  for (let s = 0; s < 3; s++) {
    const sa = s * 2.1 + seed;
    const sy = 4.2 + s * 2.1;
    const stub = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, sy, 0),
      new THREE.Vector3(Math.cos(sa) * 1.45, sy + 0.45, Math.sin(sa) * 1.45),
    ]);
    barkParts.push(normalizeForMerge(new THREE.TubeGeometry(stub, 3, 0.085, 5, false)));
  }

  // Broad asymmetrical Scots Pine needle crowns in upper canopy (NOT small traffic cones!)
  for (let b = 0; b < 5; b++) {
    const ba = (b / 5) * Math.PI * 2 + seed * 1.3;
    const by = 10.6 + b * 0.95;
    const reach = 2.6 + (b % 2) * 1.1;
    const bc = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, by, 0),
      new THREE.Vector3(Math.cos(ba) * (reach * 0.55), by + 0.6, Math.sin(ba) * (reach * 0.55)),
      new THREE.Vector3(Math.cos(ba + 0.15) * reach, by + 1.05, Math.sin(ba + 0.15) * reach),
    ]);
    barkParts.push(normalizeForMerge(new THREE.TubeGeometry(bc, 4, 0.13, 5, false)));

    canopyParts.push(
      makeDeformedFoliageLobe(
        2.15,
        1,
        seed + b * 4.1,
        1.48,
        0.48,
        1.36,
        Math.cos(ba + 0.15) * (reach * 0.92),
        by + 1.25,
        Math.sin(ba + 0.15) * (reach * 0.92),
      ),
    );
  }
  canopyParts.push(
    makeDeformedFoliageLobe(2.55, 1, seed + 55.1, 1.42, 0.52, 1.38, 0.15, 16.0, -0.15),
    makeDeformedFoliageLobe(1.85, 1, seed + 71.2, 1.28, 0.5, 1.24, -0.45, 16.85, 0.35),
  );

  return {
    barkGeo: mergeGeometries(barkParts, false)!,
    canopyGeo: mergeGeometries(canopyParts, false)!,
  };
}

function buildGnarledSnagGeometry(seed: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const cMain = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.4, 0),
    new THREE.Vector3(0.55, 2.2, -0.3),
    new THREE.Vector3(-0.35, 5.1, 0.45),
    new THREE.Vector3(0.45, 7.6, -0.2),
  ]);
  const mainGeo = new THREE.TubeGeometry(cMain, 8, 0.34, 6, false);
  const pos = mainGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const t = THREE.MathUtils.clamp((pos.getY(i) + 0.4) / 8.0, 0, 1);
    const pt = cMain.getPointAt(t);
    const taper = THREE.MathUtils.lerp(1.25, 0.25, t);
    pos.setXYZ(
      i,
      pt.x + (pos.getX(i) - pt.x) * taper,
      pt.y + (pos.getY(i) - pt.y) * taper,
      pt.z + (pos.getZ(i) - pt.z) * taper,
    );
  }
  mainGeo.computeVertexNormals();
  parts.push(normalizeForMerge(mainGeo));

  for (let b = 0; b < 4; b++) {
    const ba = (b / 4) * Math.PI * 2 + seed;
    const bc = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 3.6 + b * 0.9, 0),
      new THREE.Vector3(Math.cos(ba) * 1.4, 4.8 + b * 0.9, Math.sin(ba) * 1.4),
      new THREE.Vector3(Math.cos(ba + 0.3) * 2.4, 5.9 + b * 0.7, Math.sin(ba + 0.3) * 2.4),
    ]);
    parts.push(normalizeForMerge(new THREE.TubeGeometry(bc, 5, 0.1, 5, false)));
  }
  return mergeGeometries(parts, false)!;
}

function buildMossyBoulderGeometry(seed: number): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1.15, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n1 = Math.sin(x * 2.3 + seed) * Math.cos(z * 2.1 - seed) * 0.22;
    const n2 = Math.cos(y * 3.4 + x * 1.7) * 0.14;
    const flatBase = y < -0.2 ? 0.55 : 1.0;
    const scale = 1.0 + n1 + n2;
    pos.setXYZ(i, x * scale * 1.18, y * scale * 0.78 * flatBase, z * scale * 1.08);
  }
  geo.computeVertexNormals();
  return geo;
}

function buildMushroomClusterGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const specs = [
    { x: 0, z: 0, h: 0.42, r: 0.17, tiltX: 0.08, tiltZ: -0.05 },
    { x: 0.2, z: 0.14, h: 0.29, r: 0.125, tiltX: 0.22, tiltZ: 0.18 },
    { x: -0.18, z: 0.12, h: 0.25, r: 0.11, tiltX: -0.18, tiltZ: 0.22 },
    { x: 0.06, z: -0.2, h: 0.33, r: 0.14, tiltX: 0.16, tiltZ: -0.2 },
    { x: -0.15, z: -0.15, h: 0.19, r: 0.09, tiltX: -0.24, tiltZ: -0.14 },
  ];

  for (let sIdx = 0; sIdx < specs.length; sIdx++) {
    const sp = specs[sIdx];
    const stem = new THREE.CylinderGeometry(sp.r * 0.18, sp.r * 0.28, sp.h, 6);
    stem.translate(0, sp.h * 0.5, 0);
    stem.rotateX(sp.tiltX);
    stem.rotateZ(sp.tiltZ);
    stem.translate(sp.x, -0.04, sp.z);
    parts.push(normalizeForMerge(stem));

    // Organic sculpted wavy-edged fungal cap (flattened + flared brim, NOT a smooth sphere!)
    const cap = new THREE.ConeGeometry(sp.r, sp.r * 0.62, 9, 2, false);
    const cPos = cap.attributes.position;
    for (let i = 0; i < cPos.count; i++) {
      const cx = cPos.getX(i);
      const cy = cPos.getY(i);
      const cz = cPos.getZ(i);
      const ang = Math.atan2(cz, cx);
      const rad = Math.hypot(cx, cz);
      const rimWave = Math.sin(ang * 5.0 + sIdx * 1.7) * 0.018 * (rad / sp.r);
      const flare = rad > sp.r * 0.35 ? 1.12 : 1.0;
      cPos.setXYZ(i, cx * flare, cy * 0.82 + rimWave, cz * flare);
    }
    cap.computeVertexNormals();
    cap.translate(0, sp.h, 0);
    cap.rotateX(sp.tiltX);
    cap.rotateZ(sp.tiltZ);
    cap.translate(sp.x, -0.04, sp.z);
    parts.push(normalizeForMerge(cap));
  }
  return mergeGeometries(parts, false)!;
}

function buildCreepingMossPatchGeometry(): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(0.55, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ripple = 1.0 + 0.25 * Math.sin(x * 4.2 + z * 3.1);
    pos.setXYZ(i, x * ripple * 1.45, Math.max(-0.04, y * 0.16), z * ripple * 1.25);
  }
  geo.computeVertexNormals();
  return geo;
}

function buildBrackenShrubGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const d = i === 0 ? 0 : 0.42;
    parts.push(
      makeDeformedFoliageLobe(
        0.52 - (i % 2) * 0.1,
        1,
        i * 3.1,
        1.15,
        0.65,
        1.15,
        Math.cos(a) * d,
        0.24 + (i % 2) * 0.08,
        Math.sin(a) * d,
      ),
    );
  }
  return mergeGeometries(parts, false)!;
}

export function createFernClusterGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const frondCount = 7;
  let vOffset = 0;

  for (let f = 0; f < frondCount; f++) {
    const yaw = (f / frondCount) * Math.PI * 2 + (f % 2) * 0.24;
    const len = 1.05 + (f % 3) * 0.22;
    const arch = 0.48 + (f % 2) * 0.16;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);

    const segs = 4;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const dist = t * len;
      const halfW = (1.0 - Math.pow(t, 1.3)) * 0.21 * (t === 0 ? 0.4 : 1.0);
      const y = Math.sin(t * Math.PI * 0.88) * arch + t * 0.12;

      const cx = cosY * dist;
      const cz = sinY * dist;
      const px = -sinY * halfW;
      const pz = cosY * halfW;

      positions.push(cx - px, y, cz - pz);
      positions.push(cx + px, y, cz + pz);
      normals.push(0, 1, 0, 0, 1, 0);
      uvs.push(0, t, 1, t);
    }

    for (let s = 0; s < segs; s++) {
      const a = vOffset + s * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
    vOffset += (segs + 1) * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildForbiddenForest(
  root: THREE.Group,
  colliders: ForestCollider[],
  mats: WizardingMaterialLibrary,
  moonRayMat: THREE.ShaderMaterial,
  isSoftwareGl: boolean,
): void {
  const isInCaveGlade = (px: number, pz: number) =>
    px >= -68.5 && px <= -47.5 && pz >= -32.0 && pz <= -16.0;

  const isClearOfGameplayZones = (x: number, z: number): boolean => {
    if (isInCaveGlade(x, z)) return false;
    // Hogwarts Castle & Viaduct Courtyard
    if (Math.abs(x) < 57 && z > -48 && z < 49) return false;
    // Viaduct Bridge south approach
    if (Math.abs(x) < 11 && z >= 42 && z <= 75) return false;
    // Hagrid's Hut & West Crimson Garden clearing
    if (Math.hypot(x + 44, z - 30) < 15.5) return false;
    // Quidditch Pitch oval
    if (Math.hypot((x - 84) / 36, (z - 12) / 44) < 1.05) return false;
    // Hogsmeade Village plateau
    if (Math.hypot((x - 64) / 38, (z - 82) / 32) < 1.06) return false;
    // Black Lake Boathouse & Trail
    if (Math.hypot(x + 14, z - 79) < 12) return false;
    if (Math.hypot(x + 28, z - 44) < 6.5) return false;
    // Shadow Wraith patrol hubs
    if (Math.hypot(x + 64, z + 10) < 4.8) return false;
    if (Math.hypot(x + 78, z + 24) < 4.8) return false;
    if (Math.hypot(x + 70, z + 34) < 4.8) return false;
    return true;
  };

  // -------------------------------------------------------------------------
  // 1. TREE CANDIDATE PLACEMENT (Dense Forbidden Forest + Outer Highland Rim)
  // -------------------------------------------------------------------------
  const oakSpots: Array<{ x: number; z: number; scale: number; variant: number }> = [];
  const pineSpots: Array<{ x: number; z: number; scale: number; variant: number }> = [];
  const snagSpots: Array<{ x: number; z: number; scale: number }> = [];

  // Core Forbidden Forest (-122.. -36, -68.. 46) — lush overlapping multi-story canopy
  const totalForestSamples = isSoftwareGl ? 175 : 270;
  for (let i = 0; i < totalForestSamples; i++) {
    const u = hash2(i * 1.37 + 0.11);
    const v = hash2(i * 2.91 + 0.43);
    const fx = -122 + u * 86;
    const fz = -68 + v * 116;
    const fy = groundHeightAt(fx, fz);
    if (fy <= WATER_LEVEL + 0.65 || !isClearOfGameplayZones(fx, fz)) continue;

    // Slight organic spacing guard from castle west wall & cave path
    const distCavePath = Math.hypot((fx + 56) / 7.5, (fz + 24) / 5.5);
    if (distCavePath < 1.05) continue;

    const scale = 0.88 + hash2(i * 4.7) * 0.62; // Hero elder oaks up to 1.5x (18-23m!)
    if (i % 9 === 0) {
      snagSpots.push({ x: fx, z: fz, scale: 0.9 + hash2(i * 6.3) * 0.45 });
    } else if (i % 3 === 0) {
      pineSpots.push({ x: fx, z: fz, scale: 0.95 + hash2(i * 5.9) * 0.55, variant: i % 2 });
    } else {
      oakSpots.push({ x: fx, z: fz, scale, variant: i % 2 });
    }
  }

  // Framing Highland Perimeter Forest (framing North cliffs, East beyond Quidditch, West shoreline)
  const rimCount = isSoftwareGl ? 72 : 128;
  for (let i = 0; i < rimCount; i++) {
    const a = (i / rimCount) * Math.PI * 2 + hash2(i * 7.1) * 0.06;
    const r = 104 + (i % 5) * 8.2 + hash2(i * 3.3) * 5.5;
    const tx = Math.cos(a) * r;
    const tz = Math.sin(a) * r;
    const ty = groundHeightAt(tx, tz);
    if (ty <= WATER_LEVEL + 0.6 || !isClearOfGameplayZones(tx, tz)) continue;
    if (i % 4 === 0) {
      oakSpots.push({ x: tx, z: tz, scale: 0.92 + hash2(i * 2.1) * 0.48, variant: i % 2 });
    } else {
      pineSpots.push({ x: tx, z: tz, scale: 0.95 + hash2(i * 4.3) * 0.52, variant: i % 2 });
    }
  }

  const dummy = new THREE.Object3D();
  const cInst = new THREE.Color();

  // -------------------------------------------------------------------------
  // 2. INSTANCED GNARLED ANCIENT OAKS (2 Variants)
  // -------------------------------------------------------------------------
  const oakVariants = [buildGnarledOakGeometries(1.7), buildGnarledOakGeometries(8.4)];
  for (let vIdx = 0; vIdx < 2; vIdx++) {
    const subset = oakSpots.filter((s) => s.variant === vIdx);
    if (subset.length === 0) continue;
    const { barkGeo, canopyGeo } = oakVariants[vIdx];
    const barkInst = new THREE.InstancedMesh(barkGeo, mats.treeBark, subset.length);
    const canopyInst = new THREE.InstancedMesh(canopyGeo, mats.forestCanopy, subset.length);
    barkInst.castShadow = !isSoftwareGl;
    barkInst.receiveShadow = true;
    canopyInst.castShadow = !isSoftwareGl;
    canopyInst.receiveShadow = true;

    subset.forEach((sp, i) => {
      const ty = groundHeightAt(sp.x, sp.z);
      dummy.position.set(sp.x, ty - 0.12, sp.z);
      dummy.rotation.set(
        (hash2(i * 3.3 + vIdx) - 0.5) * 0.06,
        hash2(i * 7.7 + vIdx) * Math.PI * 2,
        (hash2(i * 5.1 + vIdx) - 0.5) * 0.06,
      );
      dummy.scale.setScalar(sp.scale);
      dummy.updateMatrix();
      barkInst.setMatrixAt(i, dummy.matrix);
      canopyInst.setMatrixAt(i, dummy.matrix);

      // Rich muted dark oak-moss & twilight woodland green foliage tints
      cInst.setHSL(0.31 + (hash2(i * 1.9 + vIdx) - 0.5) * 0.06, 0.34, 0.16 + hash2(i * 4.3) * 0.08);
      canopyInst.setColorAt(i, cInst);

      if (Math.hypot(sp.x, sp.z) < 138) {
        colliders.push({
          x: sp.x,
          z: sp.z,
          radius: 0.92 * sp.scale,
          minY: -0.5,
          maxY: 26,
        });
      }
    });

    barkInst.instanceMatrix.needsUpdate = true;
    canopyInst.instanceMatrix.needsUpdate = true;
    if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
    barkInst.computeBoundingSphere();
    canopyInst.computeBoundingSphere();
    root.add(barkInst, canopyInst);
  }

  // -------------------------------------------------------------------------
  // 3. INSTANCED WIND-SWEPT HIGHLAND SCOTS PINES (2 Variants)
  // -------------------------------------------------------------------------
  const pineVariants = [buildScotsPineGeometries(3.2), buildScotsPineGeometries(11.9)];
  for (let vIdx = 0; vIdx < 2; vIdx++) {
    const subset = pineSpots.filter((s) => s.variant === vIdx);
    if (subset.length === 0) continue;
    const { barkGeo, canopyGeo } = pineVariants[vIdx];
    const barkInst = new THREE.InstancedMesh(barkGeo, mats.treeBark, subset.length);
    const canopyInst = new THREE.InstancedMesh(canopyGeo, mats.forestCanopy, subset.length);
    barkInst.castShadow = !isSoftwareGl;
    barkInst.receiveShadow = true;
    canopyInst.castShadow = !isSoftwareGl;
    canopyInst.receiveShadow = true;

    subset.forEach((sp, i) => {
      const ty = groundHeightAt(sp.x, sp.z);
      dummy.position.set(sp.x, ty - 0.12, sp.z);
      dummy.rotation.set(
        (hash2(i * 2.7 + vIdx) - 0.5) * 0.05,
        hash2(i * 9.1 + vIdx) * Math.PI * 2,
        (hash2(i * 4.4 + vIdx) - 0.5) * 0.05,
      );
      dummy.scale.setScalar(sp.scale);
      dummy.updateMatrix();
      barkInst.setMatrixAt(i, dummy.matrix);
      canopyInst.setMatrixAt(i, dummy.matrix);

      cInst.setHSL(0.37 + (hash2(i * 2.3 + vIdx) - 0.5) * 0.04, 0.3, 0.14 + hash2(i * 6.7) * 0.07);
      canopyInst.setColorAt(i, cInst);

      if (Math.hypot(sp.x, sp.z) < 138) {
        colliders.push({
          x: sp.x,
          z: sp.z,
          radius: 0.65 * sp.scale,
          minY: -0.5,
          maxY: 26,
        });
      }
    });

    barkInst.instanceMatrix.needsUpdate = true;
    canopyInst.instanceMatrix.needsUpdate = true;
    if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
    barkInst.computeBoundingSphere();
    canopyInst.computeBoundingSphere();
    root.add(barkInst, canopyInst);
  }

  // -------------------------------------------------------------------------
  // 4. GNARLED DEADWOOD SNAGS (Twisted bare silhouettes)
  // -------------------------------------------------------------------------
  if (snagSpots.length > 0) {
    const snagGeo = buildGnarledSnagGeometry(5.5);
    const snagInst = new THREE.InstancedMesh(snagGeo, mats.treeBark, snagSpots.length);
    snagInst.castShadow = !isSoftwareGl;
    snagInst.receiveShadow = true;
    snagSpots.forEach((sp, i) => {
      dummy.position.set(sp.x, groundHeightAt(sp.x, sp.z) - 0.1, sp.z);
      dummy.rotation.set(0, hash2(i * 5.9) * Math.PI * 2, 0);
      dummy.scale.setScalar(sp.scale);
      dummy.updateMatrix();
      snagInst.setMatrixAt(i, dummy.matrix);
    });
    snagInst.instanceMatrix.needsUpdate = true;
    snagInst.computeBoundingSphere();
    root.add(snagInst);
  }

  // -------------------------------------------------------------------------
  // 5. MOSSY HIGHLAND BOULDERS & BLACK LAKE SHORELINE CRAGS
  // -------------------------------------------------------------------------
  const boulderGeo = buildMossyBoulderGeometry(4.2);
  const boulderMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    normalMap: mats.castleStone.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughness: 0.94,
    metalness: 0.03,
    envMapIntensity: 0.2,
  });

  const boulderSpots: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number; yaw: number; color: number }> = [];
  // Forest mossy boulders
  for (let i = 0; i < 68; i++) {
    const rx = -114 + hash2(i * 3.1 + 7) * 80;
    const rz = -58 + hash2(i * 5.3 + 2) * 105;
    const ry = groundHeightAt(rx, rz);
    if (ry <= WATER_LEVEL + 0.35 || !isClearOfGameplayZones(rx, rz)) continue;
    const sc = 0.8 + hash2(i * 2.2) * 1.45;
    boulderSpots.push({
      x: rx,
      y: ry - 0.15,
      z: rz,
      sx: sc * (1.05 + hash2(i * 4.1) * 0.45),
      sy: sc * (0.65 + hash2(i * 6.1) * 0.45),
      sz: sc * (1.0 + hash2(i * 8.1) * 0.4),
      yaw: hash2(i * 9.3) * Math.PI * 2,
      color: i % 3 === 0 ? 0x2c3732 : i % 3 === 1 ? 0x383e45 : 0x333b37,
    });
  }

  // Black Lake shoreline crags lining the wet water edge
  for (let i = 0; i < 64; i++) {
    const ang = (i / 64) * Math.PI * 2;
    const lx = -18 + Math.cos(ang) * (41 + Math.sin(ang * 3) * 4.5);
    const lz = 108 + Math.sin(ang) * (31 + Math.cos(ang * 2) * 3.5);
    const ly = groundHeightAt(lx, lz);
    if (ly < WATER_LEVEL - 0.85 || ly > WATER_LEVEL + 2.2) continue;
    if (Math.hypot(lx + 14, lz - 79) < 10.5) continue; // Keep boathouse dock clear
    const sc = 0.75 + hash2(i * 7.7) * 1.55;
    boulderSpots.push({
      x: lx,
      y: ly - 0.25,
      z: lz,
      sx: sc * 1.35,
      sy: sc * 0.72,
      sz: sc * 1.2,
      yaw: ang + hash2(i * 3.7),
      color: i % 2 === 0 ? 0x232a32 : 0x2a3335,
    });
  }

  const boulderMesh = new THREE.InstancedMesh(boulderGeo, boulderMat, boulderSpots.length);
  boulderMesh.receiveShadow = true;
  boulderMesh.castShadow = !isSoftwareGl;
  boulderSpots.forEach((b, i) => {
    dummy.position.set(b.x, b.y, b.z);
    dummy.rotation.set(hash2(i) * 0.25, b.yaw, hash2(i + 3) * 0.2);
    dummy.scale.set(b.sx, b.sy, b.sz);
    dummy.updateMatrix();
    boulderMesh.setMatrixAt(i, dummy.matrix);
    cInst.setHex(b.color);
    boulderMesh.setColorAt(i, cInst);
  });
  boulderMesh.instanceMatrix.needsUpdate = true;
  if (boulderMesh.instanceColor) boulderMesh.instanceColor.needsUpdate = true;
  boulderMesh.computeBoundingSphere();
  root.add(boulderMesh);

  // -------------------------------------------------------------------------
  // 6. FALLEN MOSSY LOGS + SHELF BRACKET FUNGI
  // -------------------------------------------------------------------------
  const mossDrapeMat = new THREE.MeshStandardMaterial({ color: 0x28432d, roughness: 0.95 });
  for (let i = 0; i < 22; i++) {
    const lx = -48 - hash2(i * 4.3 + 1.1) * 58;
    const lz = -50 + hash2(i * 6.7 + 0.5) * 92;
    if (!isClearOfGameplayZones(lx, lz)) continue;
    const ly = groundHeightAt(lx, lz);
    if (ly <= WATER_LEVEL + 0.55) continue;
    const logGroup = new THREE.Group();
    const len = 4.2 + hash2(i * 2.9) * 2.8;
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, len, 8), mats.treeBark);
    log.rotation.z = Math.PI / 2;
    logGroup.add(log);
    for (let m = 0; m < 4; m++) {
      const shroom = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.06, 7), mossDrapeMat);
      shroom.position.set(-len * 0.3 + m * 0.9, 0.24, 0.26);
      logGroup.add(shroom);
    }
    logGroup.rotation.y = hash2(i * 8.3) * Math.PI * 2;
    logGroup.position.set(lx, ly + 0.22, lz);
    root.add(logGroup);
  }

  // -------------------------------------------------------------------------
  // 7. ARCHING FOREST FERNS & HIGHLAND BRACKEN UNDERGROWTH
  // -------------------------------------------------------------------------
  const fernGeo = createFernClusterGeometry();
  const fernMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.88,
    side: THREE.DoubleSide,
  });
  const fernCount = isSoftwareGl ? 220 : 380;
  const fernMesh = new THREE.InstancedMesh(fernGeo, fernMat, fernCount);
  const fernTint = new THREE.Color();
  for (let i = 0; i < fernCount; i++) {
    let fx = -42 - hash2(i * 2.7 + 0.2) * 72;
    let fz = -56 + hash2(i * 4.9 + 0.8) * 118;
    if (i % 7 === 0) {
      // Lakeside bracken clusters
      fx = -44 + hash2(i * 5.1) * 58;
      fz = 66 + hash2(i * 3.7) * 28;
    }
    if (!isClearOfGameplayZones(fx, fz)) {
      fz += fz < -24 ? -12 : 12;
    }
    const fy = groundHeightAt(fx, fz);
    if (fy <= WATER_LEVEL + 0.25) continue;
    dummy.position.set(fx, fy - 0.04, fz);
    dummy.rotation.set(0, hash2(i * 1.9) * Math.PI * 2, 0);
    dummy.scale.setScalar(0.75 + hash2(i * 6.3) * 0.72);
    dummy.updateMatrix();
    fernMesh.setMatrixAt(i, dummy.matrix);
    fernTint.setHSL(0.28 + (hash2(i * 3.1) - 0.5) * 0.08, 0.38, 0.16 + hash2(i * 4.7) * 0.08);
    fernMesh.setColorAt(i, fernTint);
  }
  fernMesh.instanceMatrix.needsUpdate = true;
  if (fernMesh.instanceColor) fernMesh.instanceColor.needsUpdate = true;
  fernMesh.computeBoundingSphere();
  root.add(fernMesh);

  const brackenGeo = buildBrackenShrubGeometry();
  const brackenCount = isSoftwareGl ? 130 : 220;
  const brackenMesh = new THREE.InstancedMesh(brackenGeo, mats.forestCanopy, brackenCount);
  for (let i = 0; i < brackenCount; i++) {
    const bx = -44 - hash2(i * 7.3 + 0.9) * 70;
    const bz = -58 + hash2(i * 3.9 + 0.3) * 108;
    if (!isClearOfGameplayZones(bx, bz)) continue;
    const by = groundHeightAt(bx, bz);
    if (by <= WATER_LEVEL + 0.4) continue;
    dummy.position.set(bx, by - 0.05, bz);
    dummy.rotation.set(0, hash2(i * 2.1) * Math.PI * 2, 0);
    dummy.scale.setScalar(0.85 + hash2(i * 8.1) * 0.9);
    dummy.updateMatrix();
    brackenMesh.setMatrixAt(i, dummy.matrix);
    fernTint.setHSL(0.32 + (hash2(i * 5.7) - 0.5) * 0.08, 0.32, 0.14 + hash2(i * 9.1) * 0.06);
    brackenMesh.setColorAt(i, fernTint);
  }
  brackenMesh.instanceMatrix.needsUpdate = true;
  if (brackenMesh.instanceColor) brackenMesh.instanceColor.needsUpdate = true;
  brackenMesh.computeBoundingSphere();
  root.add(brackenMesh);

  // -------------------------------------------------------------------------
  // 8. ORGANIC CLUSTERED FOREST FUNGI & CREEPING WOODLAND MOSS (NO HALF-SPHERES!)
  // -------------------------------------------------------------------------
  const shroomGeo = buildMushroomClusterGeometry();
  const shroomMat = new THREE.MeshStandardMaterial({
    color: 0xd8c398,
    emissive: 0x8a6428,
    emissiveIntensity: 0.46,
    roughness: 0.68,
  });
  const shroomCount = 110;
  const shroomMesh = new THREE.InstancedMesh(shroomGeo, shroomMat, shroomCount);
  for (let i = 0; i < shroomCount; i++) {
    let sx: number;
    let sz: number;
    if (i < oakSpots.length && oakSpots.length > 0) {
      // Tuck mushroom clusters beside ancient oak roots!
      const oak = oakSpots[i % oakSpots.length];
      const ang = hash2(i * 4.4) * Math.PI * 2;
      sx = oak.x + Math.cos(ang) * (1.35 + hash2(i * 2.8) * 1.1);
      sz = oak.z + Math.sin(ang) * (1.35 + hash2(i * 2.8) * 1.1);
    } else {
      sx = -46 - hash2(i * 3.7) * 62;
      sz = -48 + hash2(i * 5.9) * 112;
    }
    if (!isClearOfGameplayZones(sx, sz)) continue;
    const sy = groundHeightAt(sx, sz);
    if (sy <= WATER_LEVEL + 0.35) continue;
    dummy.position.set(sx, sy, sz);
    dummy.rotation.set(0, hash2(i * 6.1) * Math.PI * 2, 0);
    dummy.scale.setScalar(0.75 + hash2(i * 3.3) * 0.72);
    dummy.updateMatrix();
    shroomMesh.setMatrixAt(i, dummy.matrix);
    cInst.setHSL(0.09 + (hash2(i * 2.1) - 0.5) * 0.05, 0.38, 0.48 + hash2(i * 7.1) * 0.14);
    shroomMesh.setColorAt(i, cInst);
  }
  shroomMesh.instanceMatrix.needsUpdate = true;
  if (shroomMesh.instanceColor) shroomMesh.instanceColor.needsUpdate = true;
  shroomMesh.computeBoundingSphere();
  root.add(shroomMesh);

  const mossPatchGeo = buildCreepingMossPatchGeometry();
  const mossPatchMat = new THREE.MeshStandardMaterial({
    color: 0x2d543e,
    emissive: 0x163829,
    emissiveIntensity: 0.32,
    roughness: 0.95,
  });
  const mossPatchCount = 92;
  const mossPatchMesh = new THREE.InstancedMesh(mossPatchGeo, mossPatchMat, mossPatchCount);
  for (let i = 0; i < mossPatchCount; i++) {
    const mx = -44 - hash2(i * 5.1) * 68;
    const mz = -50 + hash2(i * 7.3) * 114;
    if (!isClearOfGameplayZones(mx, mz)) continue;
    const my = groundHeightAt(mx, mz);
    if (my <= WATER_LEVEL + 0.25) continue;
    dummy.position.set(mx, my + 0.02, mz);
    dummy.rotation.set(0, hash2(i * 4.1) * Math.PI * 2, 0);
    dummy.scale.setScalar(0.85 + hash2(i * 3.9) * 1.15);
    dummy.updateMatrix();
    mossPatchMesh.setMatrixAt(i, dummy.matrix);
  }
  mossPatchMesh.instanceMatrix.needsUpdate = true;
  mossPatchMesh.computeBoundingSphere();
  root.add(mossPatchMesh);

  // -------------------------------------------------------------------------
  // 9. VOLUMETRIC MOONLIGHT SHAFTS & WARM LANTERN SHRINES
  // -------------------------------------------------------------------------
  for (const fr of [
    { x: -58, z: -6 },
    { x: -74, z: -18 },
    { x: -64, z: -34 },
    { x: -88, z: -10 },
    { x: -78, z: 8 },
    { x: -96, z: -28 },
  ]) {
    const fy = groundHeightAt(fr.x, fr.z);
    const forestRay = new THREE.Mesh(new THREE.ConeGeometry(4.8, 26, 16, 1, true), moonRayMat);
    forestRay.position.set(fr.x, fy + 11.5, fr.z);
    forestRay.rotation.z = 0.38;
    forestRay.rotation.x = 0.2;
    root.add(forestRay);
  }

  for (const [fx, fz] of [
    [-62, 4],
    [-82, -20],
    [-60, -32],
  ] as Array<[number, number]>) {
    const fy = groundHeightAt(fx, fz);
    const fPost = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 2.8, 7), mats.ironMetal);
    fPost.position.set(fx, fy + 1.4, fz);
    const fHook = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.08, 0.08), mats.ironMetal);
    fHook.position.set(fx + 0.28, fy + 2.75, fz);
    const fOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 10, 10),
      new THREE.MeshStandardMaterial({
        color: 0xffd27d,
        emissive: 0xff922b,
        emissiveIntensity: 1.45,
      }),
    );
    fOrb.position.set(fx + 0.55, fy + 2.52, fz);
    const fLight = new THREE.PointLight(0xff9a3c, 11, 18, 1.65);
    fLight.position.set(fx + 0.55, fy + 2.52, fz);
    root.add(fPost, fHook, fOrb, fLight);
  }
}
