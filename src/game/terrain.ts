/**
 * Deterministic Scottish Highlands heightfield & zone resolver.
 * Keeps Hogwarts Courtyard flat and elevated, slopes down to the Black Lake
 * in the south-west, flattens the Quidditch Pitch to the east, and raises
 * natural rocky highland ridges around the distant perimeter.
 */

import { getCastleLocationName } from './castleLayout';

export const WATER_LEVEL = -2.1;
export const WORLD_RADIUS = 165;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function groundHeightAt(x: number, z: number): number {
  // Base rolling Scottish hills
  const n1 = Math.sin(x * 0.032) * Math.cos(z * 0.028) * 1.9;
  const n2 = Math.sin(x * 0.085 + 1.4) * Math.sin(z * 0.075 - 0.8) * 0.55;
  let h = n1 + n2;

  // 1. Expanded 3-Floor Hogwarts Castle & Viaduct Courtyard plateau (x: ±56, z: -38..42)
  const dxCastle = x / 64;
  const dzCastle = (z - 2) / 50;
  const castleDist = Math.sqrt(dxCastle * dxCastle + dzCastle * dzCastle);
  const castleBlend = 1 - smoothstep(0.72, 1.32, castleDist);
  h = h * (1 - castleBlend) + 2.0 * castleBlend;

  // 2. Quidditch Pitch flat valley (centered around x=84, z=12)
  const dxQuid = (x - 84) / 34;
  const dzQuid = (z - 12) / 42;
  const quidDist = Math.sqrt(dxQuid * dxQuid + dzQuid * dzQuid);
  const quidBlend = 1 - smoothstep(0.65, 1.22, quidDist);
  h = h * (1 - quidBlend) + 0.6 * quidBlend;

  // 3. Hagrid's Hut clearing (x=-44, z=30)
  const hagridDist = Math.hypot((x + 44) / 18, (z - 30) / 18);
  const hagridBlend = 1 - smoothstep(0.55, 1.25, hagridDist);
  h = h * (1 - hagridBlend) + 1.2 * hagridBlend;

  // 4. Hogsmeade Village plateau (centered around x=64, z=82)
  const hogsDist = Math.hypot((x - 64) / 36, (z - 82) / 30);
  const hogsBlend = 1 - smoothstep(0.62, 1.18, hogsDist);
  h = h * (1 - hogsBlend) + 1.2 * hogsBlend;

  // 5. Black Lake basin (south-west: x around -30..15, z around 82..145)
  const lakeDx = (x + 18) / 48;
  const lakeDz = (z - 108) / 36;
  const lakeDist = Math.sqrt(lakeDx * lakeDx + lakeDz * lakeDz);
  if (lakeDist < 1.25) {
    const basin = 1 - smoothstep(0.42, 1.18, lakeDist);
    h -= basin * 6.4;
  }

  // 6. Natural Highland mountain ring around perimeter (> 122m)
  const radial = Math.hypot(x, z);
  if (radial > 118) {
    const rim = smoothstep(118, 178, radial);
    const ridgeNoise = 0.72 + 0.28 * Math.sin(Math.atan2(z, x) * 7.0 + radial * 0.04);
    h += rim * 34 * ridgeNoise;
  }

  // 7. Secret Underground Passage pockets (Washroom shaft, Forest cave ramp, Hogsmeade cellar steps)
  const shaftTx = 1 - smoothstep(0.9, 2.8, Math.abs(x + 31.2));
  const shaftTz = 1 - smoothstep(0.9, 2.2, Math.abs(z + 29.0));
  h -= shaftTx * shaftTz * 7.4;

  const caveTx = smoothstep(-62.8, -60.2, x) * (1 - smoothstep(-53.2, -49.6, x));
  const caveTz = 1 - smoothstep(1.8, 4.6, Math.abs(z + 24.2));
  h -= caveTx * caveTz * 6.8;

  const cellarTx = smoothstep(60.6, 63.0, x) * (1 - smoothstep(67.5, 69.5, x));
  const cellarTz = 1 - smoothstep(1.3, 2.9, Math.abs(z - 88.0));
  h -= cellarTx * cellarTz * 6.2;

  return h;
}

export function getLocationName(x: number, z: number, y = 2.32): string {
  if (y < -11.0) {
    if (z < -95) return 'Chamber of Secrets · Salazar Slytherin Monument';
    return 'Chamber of Secrets · Serpent Water Hall';
  }
  if (y < -0.5) {
    if (x > -34.2 && z < -26.5) return 'Secret Passage · Washroom Ladder Shaft';
    if (Math.hypot(x + 44.0, z + 14.0) < 5.5) return 'Secret Cavern · Subterranean Crossroads';
    if (x < -48.0 && z < -12.0) return 'Secret Cavern · Forbidden Forest Branch';
    if (z > 68.0 && x > 45.0) return 'Secret Cavern · Honeydukes Cellar Steps';
    if (z > -12.0 && x > -46.0 && x < 72.0) return 'Secret Cavern · Hogsmeade Tunnel';
    return 'Secret Cavern · Ancient Root Tunnel';
  }
  const castleRoom = getCastleLocationName(x, z, y);
  if (castleRoom) return castleRoom;
  if (Math.hypot(x, z - 24) < 35) return 'Hogwarts Viaduct Courtyard';
  if (Math.hypot(x - 84, z - 12) < 38) return 'Quidditch Pitch';
  if (Math.hypot(x + 44, z - 30) < 22) return "Hagrid's Hut & Grounds";
  if (x < -46 && z < 16) return 'The Forbidden Forest';
  if (Math.hypot(x + 18, z - 104) < 48) return 'The Black Lake';
  if (x >= 62 && x <= 76 && z >= 72 && z <= 84) return 'Hogsmeade · Honeydukes Sweetshop';
  if (x >= 44 && x <= 57 && z >= 64 && z <= 77) return 'Hogsmeade · The Three Broomsticks';
  if (Math.hypot(x - 64, z - 82) < 34) return 'Hogsmeade Village';
  if (z < -34) return 'North Highland Cliffs';
  return 'Hogwarts Castle Grounds';
}
