import * as THREE from 'three';
import type { HogwartsHouse } from '../types/game';

export interface WizardingMaterialLibrary {
  castleStone: THREE.MeshStandardMaterial;
  castleStoneTrim: THREE.MeshStandardMaterial;
  creviceAoStone: THREE.MeshStandardMaterial;
  slateRoof: THREE.MeshStandardMaterial;
  stainedGlass: THREE.MeshStandardMaterial;
  clockDial: THREE.MeshStandardMaterial;
  courtyardCobble: THREE.MeshPhysicalMaterial;
  interiorStoneFloor: THREE.MeshPhysicalMaterial;
  terrainSurface: THREE.MeshStandardMaterial;
  oakWood: THREE.MeshStandardMaterial;
  treeBark: THREE.MeshStandardMaterial;
  bookShelf: THREE.MeshStandardMaterial;
  carpetRunner: THREE.MeshStandardMaterial;
  brushedBrass: THREE.MeshPhysicalMaterial;
  ironMetal: THREE.MeshStandardMaterial;
  potionGlass: THREE.MeshPhysicalMaterial;
  waxCandle: THREE.MeshPhysicalMaterial;
  porcelainGlaze: THREE.MeshPhysicalMaterial;
  corkStopper: THREE.MeshStandardMaterial;
  agedParchment: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  botanicalLeaf: THREE.MeshStandardMaterial;
  tentaculaFlesh: THREE.MeshStandardMaterial;
  terracottaPot: THREE.MeshStandardMaterial;
  pottingSoil: THREE.MeshStandardMaterial;
  potionsChalkboard: THREE.MeshStandardMaterial;
  washroomTile: THREE.MeshPhysicalMaterial;
  chromeMetal: THREE.MeshPhysicalMaterial;
  washroomWater: THREE.MeshPhysicalMaterial;
  leadedFrostedGlass: THREE.MeshStandardMaterial;
  water: THREE.MeshStandardMaterial;
  forestCanopy: THREE.MeshStandardMaterial;
  pumpkin: THREE.MeshStandardMaterial;
  parchment: THREE.MeshStandardMaterial;
  runeStone: THREE.MeshStandardMaterial;
  woolRobe: THREE.MeshPhysicalMaterial;
  leatherBoot: THREE.MeshStandardMaterial;
  crispShirt: THREE.MeshPhysicalMaterial;
  glassRoof: THREE.MeshPhysicalMaterial;
  underwaterGlass: THREE.MeshStandardMaterial;
  restrictedGlow: THREE.MeshStandardMaterial;
  pensieveLiquid: THREE.MeshStandardMaterial;
  patternRug: THREE.MeshStandardMaterial;
  marbleFloor: THREE.MeshPhysicalMaterial;
  caveRock: THREE.MeshStandardMaterial;
  caveMoss: THREE.MeshStandardMaterial;
  dampRootBark: THREE.MeshStandardMaterial;
  snowCap: THREE.MeshPhysicalMaterial;
  houseColors: Record<
    HogwartsHouse,
    { primary: number; secondary: number; cssPrimary: string; cssSecondary: string }
  >;
  createScarfTexture: (house: HogwartsHouse) => THREE.CanvasTexture;
  createTieMaterial: (primaryHex: number, secondaryHex?: number) => THREE.MeshPhysicalMaterial;
  createBannerMaterial: (house: HogwartsHouse) => THREE.MeshPhysicalMaterial;
  createRoomSignMaterial: (title: string, floorLabel: string) => THREE.MeshStandardMaterial;
  createVillageSignMaterial: (title: string, subtitle: string, bgCss?: string, accentCss?: string) => THREE.MeshStandardMaterial;
  createPortraitMaterial: (seed: number) => THREE.MeshStandardMaterial;
  createLeatherBookMaterial: (colorHex: number) => THREE.MeshStandardMaterial;
  createWoolMaterial: (colorHex: number, sheenHex?: number) => THREE.MeshPhysicalMaterial;
  createKnitMaterial: (colorHex: number, sheenHex?: number) => THREE.MeshPhysicalMaterial;
  createSkinMaterial: (toneHex: number, freckles?: boolean) => THREE.MeshPhysicalMaterial;
  createEyeMaterial: (irisHex: number) => THREE.MeshPhysicalMaterial;
  createHairMaterial: (colorHex: number) => THREE.MeshPhysicalMaterial;
  updateWater: (elapsed: number) => void;
  dispose: () => void;
}

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function heightCanvasToNormalTexture(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  maxAniso: number,
  repeatX: number,
  repeatY: number,
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const srcData = srcCtx.getImageData(0, 0, w, h).data;

  const [outCanvas, outCtx] = makeCanvas(w);
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return srcData[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const len = Math.hypot(dx, dy, dz);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round(((dz / len) * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  const tex = new THREE.CanvasTexture(outCanvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  return tex;
}

function createAshlarStoneMaps(maxAniso: number): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const [c, ctx] = makeCanvas(size);
  const [hc, hctx] = makeCanvas(size);
  const [rc, rctx] = makeCanvas(size);

  // Recessed dark weathered mortar bed with subtle crevice AO shadow
  ctx.fillStyle = '#1b1b1c';
  ctx.fillRect(0, 0, size, size);
  hctx.fillStyle = '#181818';
  hctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#ececec';
  rctx.fillRect(0, 0, size, size);

  const rows = 8;
  const rowH = size / rows;

  for (let r = 0; r < rows; r++) {
    const cols = 4 + (r % 2);
    const colW = size / cols;
    const offset = (r % 2) * (colW * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * colW + offset;
      const y = r * rowH;
      const shade = 74 + ((r * 19 + col * 37) % 34);
      const warm = ((r * 7 + col * 13) % 16) - 6;

      // Subtle inner stone bevel & crevice AO edge darkening
      ctx.fillStyle = `rgb(${shade + warm - 10}, ${shade + warm - 14}, ${shade - 16})`;
      ctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);
      ctx.fillStyle = `rgb(${shade + warm + 7}, ${shade + warm + 2}, ${shade - 3})`;
      ctx.fillRect(x + 5, y + 5, colW - 10, rowH - 10);

      // Chisel & weathering gradient across each ashlar block
      const blockGrad = ctx.createLinearGradient(x, y, x, y + rowH);
      blockGrad.addColorStop(0, 'rgba(255, 245, 228, 0.08)');
      blockGrad.addColorStop(0.7, 'rgba(0, 0, 0, 0)');
      blockGrad.addColorStop(1, 'rgba(10, 12, 16, 0.18)');
      ctx.fillStyle = blockGrad;
      ctx.fillRect(x + 4, y + 4, colW - 8, rowH - 8);

      const hVal = 175 + ((r * 13 + col * 29) % 58);
      hctx.fillStyle = `rgb(${Math.max(60, hVal - 45)}, ${Math.max(60, hVal - 45)}, ${Math.max(60, hVal - 45)})`;
      hctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);
      hctx.fillStyle = `rgb(${hVal}, ${hVal}, ${hVal})`;
      hctx.fillRect(x + 5, y + 5, colW - 10, rowH - 10);

      const rVal = 176 + ((r * 11 + col * 17) % 58);
      rctx.fillStyle = `rgb(${rVal}, ${rVal}, ${rVal})`;
      rctx.fillRect(x + 3, y + 3, colW - 6, rowH - 6);
    }
  }

  // Water-streak vertical weathering & dampness veins across stone courses
  for (let i = 0; i < 42; i++) {
    const sx = Math.abs((Math.sin(i * 31.7) * 43758.5453) % 1) * size;
    const sy = Math.abs((Math.cos(i * 19.3) * 19341.217) % 1) * (size * 0.7);
    const sh = 42 + (i % 5) * 26;
    const sGrad = ctx.createLinearGradient(sx, sy, sx, sy + sh);
    sGrad.addColorStop(0, 'rgba(12, 16, 18, 0.24)');
    sGrad.addColorStop(1, 'rgba(12, 16, 18, 0)');
    ctx.fillStyle = sGrad;
    ctx.fillRect(sx, sy, 6 + (i % 8), sh);

    rctx.fillStyle = 'rgba(140, 140, 140, 0.32)';
    rctx.fillRect(sx, sy, 6 + (i % 8), sh * 0.75);
  }

  // Scottish Highland lichen, moss crevices, and mineral pitting
  for (let i = 0; i < 5200; i++) {
    const rx = Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1) * size;
    const ry = Math.abs((Math.sin(i * 78.233) * 23421.631) % 1) * size;
    if (i % 10 === 0) {
      ctx.fillStyle = i % 20 === 0 ? 'rgba(34, 68, 38, 0.36)' : 'rgba(88, 104, 62, 0.24)';
      ctx.fillRect(rx, ry, 5 + (i % 8), 4 + (i % 5));
      rctx.fillStyle = 'rgba(235, 235, 235, 0.48)';
      rctx.fillRect(rx, ry, 5 + (i % 7), 4 + (i % 5));
    } else {
      const dark = i % 3 === 0;
      ctx.fillStyle = dark ? 'rgba(10, 12, 15, 0.34)' : 'rgba(168, 160, 144, 0.2)';
      ctx.fillRect(rx, ry, 2 + (i % 3), 2 + (i % 2));
      hctx.fillStyle = dark ? 'rgba(48, 48, 48, 0.32)' : 'rgba(236, 236, 236, 0.22)';
      hctx.fillRect(rx, ry, 2, 2);
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);
  map.anisotropy = maxAniso;

  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3, 3);
  roughnessMap.anisotropy = maxAniso;

  const normalMap = heightCanvasToNormalTexture(hc, 3.1, maxAniso, 3, 3);

  return { map, normalMap, roughnessMap };
}

function createWetCobbleMaps(maxAniso: number): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const [c, ctx] = makeCanvas(size);
  const [hc, hctx] = makeCanvas(size);
  const [rc, rctx] = makeCanvas(size);

  // Dark damp mortar seams
  ctx.fillStyle = '#12161e';
  ctx.fillRect(0, 0, size, size);
  hctx.fillStyle = '#202020';
  hctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#282828';
  rctx.fillRect(0, 0, size, size);

  // Worn interlocking Courtyard Flagstones (varied widths per row for realistic masonry)
  const rows = 8;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    let x = -((r * 47) % 72);
    let col = 0;
    while (x < size) {
      const w = 52 + ((r * 31 + col * 53) % 58);
      const v = 50 + ((r * 23 + col * 41) % 30);
      const mossTint = (r + col) % 7 === 0 ? 7 : 0;

      ctx.fillStyle = `rgb(${v + 1}, ${v + 5 + mossTint}, ${v + 11})`;
      ctx.beginPath();
      ctx.roundRect(x + 2, r * rowH + 2, w - 5, rowH - 5, 5);
      ctx.fill();

      // Subtle stone wear highlight
      ctx.fillStyle = 'rgba(180, 195, 220, 0.05)';
      ctx.beginPath();
      ctx.roundRect(x + 6, r * rowH + 6, w - 13, rowH - 13, 4);
      ctx.fill();

      const hv = 178 + ((r * 17 + col * 31) % 56);
      hctx.fillStyle = `rgb(${hv}, ${hv}, ${hv})`;
      hctx.beginPath();
      hctx.roundRect(x + 3, r * rowH + 3, w - 7, rowH - 7, 5);
      hctx.fill();

      const rv = 115 + ((r * 29 + col * 19) % 105);
      rctx.fillStyle = `rgb(${rv}, ${rv}, ${rv})`;
      rctx.beginPath();
      rctx.roundRect(x + 2, r * rowH + 2, w - 5, rowH - 5, 5);
      rctx.fill();

      x += w;
      col += 1;
    }
  }

  // Mossy joint specks
  for (let i = 0; i < 950; i++) {
    const mx = Math.abs((Math.sin(i * 41.3) * 23819.1) % 1) * size;
    const my = Math.abs((Math.sin(i * 17.7) * 51823.7) % 1) * size;
    ctx.fillStyle = i % 5 === 0 ? 'rgba(34, 66, 40, 0.35)' : 'rgba(10, 12, 16, 0.25)';
    ctx.fillRect(mx, my, 3, 3);
  }

  // Scottish Highland Rain Puddle Pools (smooth mirror centers, damped flat normal inside puddle)
  const puddles = [
    { x: 138, y: 150, rx: 102, ry: 72 },
    { x: 368, y: 342, rx: 118, ry: 82 },
    { x: 252, y: 428, rx: 86, ry: 58 },
  ];
  for (const p of puddles) {
    const grad = rctx.createRadialGradient(p.x, p.y, 8, p.x, p.y, p.rx);
    grad.addColorStop(0, '#070707');
    grad.addColorStop(0.68, '#191919');
    grad.addColorStop(1, 'rgba(60,60,60,0)');
    rctx.fillStyle = grad;
    rctx.beginPath();
    rctx.ellipse(p.x, p.y, p.rx, p.ry, 0.3, 0, Math.PI * 2);
    rctx.fill();

    // Slightly darken wet stone beneath puddle for realistic damp albedo
    const wetDark = ctx.createRadialGradient(p.x, p.y, 6, p.x, p.y, p.rx);
    wetDark.addColorStop(0, 'rgba(8, 12, 20, 0.42)');
    wetDark.addColorStop(1, 'rgba(8, 12, 20, 0)');
    ctx.fillStyle = wetDark;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.rx, p.ry, 0.3, 0, Math.PI * 2);
    ctx.fill();

    hctx.fillStyle = 'rgba(210, 210, 210, 0.85)';
    hctx.beginPath();
    hctx.ellipse(p.x, p.y, p.rx * 0.86, p.ry * 0.86, 0.3, 0, Math.PI * 2);
    hctx.fill();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(9, 7);
  map.anisotropy = maxAniso;

  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(9, 7);
  roughnessMap.anisotropy = maxAniso;

  const normalMap = heightCanvasToNormalTexture(hc, 2.45, maxAniso, 9, 7);
  return { map, normalMap, roughnessMap };
}

function createTerrainDetailMaps(maxAniso: number): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const [c, ctx] = makeCanvas(size);
  const [hc, hctx] = makeCanvas(size);
  const [rc, rctx] = makeCanvas(size);

  ctx.fillStyle = '#c4c8bf';
  ctx.fillRect(0, 0, size, size);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, size, size);
  rcFill();

  function rcFill() {
    rctx.fillStyle = '#dcdcdc';
    rctx.fillRect(0, 0, size, size);
  }

  for (let i = 0; i < 8200; i++) {
    const x = Math.abs((Math.sin(i * 19.31) * 43758.5453) % 1) * size;
    const y = Math.abs((Math.sin(i * 63.71) * 19341.217) % 1) * size;
    const w = 1.5 + (i % 5);
    const h = 2.5 + ((i * 3) % 7);
    const bright = 165 + ((i * 29) % 75);
    ctx.fillStyle = `rgb(${bright - 8}, ${bright + 5}, ${bright - 6})`;
    ctx.fillRect(x, y, w, h);

    const hv = 72 + ((i * 37) % 150);
    hctx.fillStyle = `rgb(${hv}, ${hv}, ${hv})`;
    hctx.fillRect(x, y, w, h);

    const rv = 185 + ((i * 17) % 60);
    rctx.fillStyle = `rgb(${rv}, ${rv}, ${rv})`;
    rctx.fillRect(x, y, w, h);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(38, 38);
  map.anisotropy = maxAniso;

  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(38, 38);
  roughnessMap.anisotropy = maxAniso;

  const normalMap = heightCanvasToNormalTexture(hc, 2.05, maxAniso, 38, 38);
  return { map, normalMap, roughnessMap };
}

function createSlateRoofMap(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size);
  ctx.fillStyle = '#182030';
  ctx.fillRect(0, 0, size, size);

  const rows = 10;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 8;
    const colW = size / cols;
    const offset = (r % 2) * (colW * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * colW + offset;
      const y = r * rowH;
      const v = 28 + ((r * 11 + col * 19) % 18);
      ctx.fillStyle = `rgb(${v}, ${v + 8}, ${v + 22})`;
      ctx.fillRect(x + 1, y + 1, colW - 2, rowH - 2);
      ctx.fillStyle = 'rgba(6, 9, 15, 0.58)';
      ctx.fillRect(x, y + rowH - 2, colW, 2);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  tex.anisotropy = maxAniso;
  return tex;
}

function createGothicStainedGlassMap(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size);

  const grad = ctx.createRadialGradient(size / 2, size * 0.42, 14, size / 2, size / 2, size * 0.72);
  grad.addColorStop(0, '#ffefc2');
  grad.addColorStop(0.45, '#f59e0b');
  grad.addColorStop(0.82, '#9a3412');
  grad.addColorStop(1, '#3b1710');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle colored rose/lancet jewel panes in upper tracery
  ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
  ctx.beginPath();
  ctx.arc(size / 2, 62, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(220, 38, 38, 0.18)';
  ctx.beginPath();
  ctx.arc(size * 0.3, 108, 16, 0, Math.PI * 2);
  ctx.arc(size * 0.7, 108, 16, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#121014';
  ctx.lineWidth = 9;
  for (let x = 0; x <= size; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
  }
  for (let y = 0; y <= size; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(24, size);
  ctx.lineTo(24, 96);
  ctx.quadraticCurveTo(24, 24, size / 2, 14);
  ctx.quadraticCurveTo(size - 24, 24, size - 24, 96);
  ctx.lineTo(size - 24, size);
  ctx.stroke();

  // Diamond lead cames
  ctx.lineWidth = 2.4;
  for (let i = -size; i < size * 2; i += 24) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i, size);
    ctx.lineTo(i + size, 0);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createClockDialTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const [c, ctx] = makeCanvas(size);
  const cx = size / 2;
  const cy = size / 2;

  const grad = ctx.createRadialGradient(cx, cy, 24, cx, cy, 240);
  grad.addColorStop(0, '#fdf0cb');
  grad.addColorStop(0.76, '#dcb974');
  grad.addColorStop(1, '#7c5d2a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#241a10';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, 224, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 162, 0, Math.PI * 2);
  ctx.stroke();

  // Astronomical inner ring markings
  const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  ctx.fillStyle = '#1b140c';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6 - Math.PI / 2;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * 192, cy + Math.sin(a) * 192);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillText(numerals[i], 0, 0);
    ctx.restore();
  }

  for (let m = 0; m < 60; m++) {
    const a = (m * Math.PI) / 30;
    const r0 = m % 5 === 0 ? 152 : 156;
    ctx.lineWidth = m % 5 === 0 ? 3.5 : 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * 162, cy + Math.sin(a) * 162);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createWoolMaps(maxAniso: number): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} {
  const size = 256;
  const [c, ctx] = makeCanvas(size);
  const [hc, hctx] = makeCanvas(size);
  ctx.fillStyle = '#dcdce2';
  ctx.fillRect(0, 0, size, size);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const herring = ((x + (y % 16 < 8 ? y : -y)) % 8 === 0) ? 20 : 0;
      const noise = (x * 7 + y * 13) % 20;
      const v = 202 + herring + noise;
      ctx.fillStyle = `rgb(${v}, ${v}, ${v + 4})`;
      ctx.fillRect(x, y, 2, 2);

      const hv = 96 + (herring + noise) * 3;
      hctx.fillStyle = `rgb(${hv}, ${hv}, ${hv})`;
      hctx.fillRect(x, y, 2, 2);
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(6, 6);
  map.anisotropy = maxAniso;

  const normalMap = heightCanvasToNormalTexture(hc, 1.55, maxAniso, 6, 6);
  return { map, normalMap };
}

function createOakWoodMaps(maxAniso: number): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const [c, ctx] = makeCanvas(size);
  const [hc, hctx] = makeCanvas(size);
  const [rc, rctx] = makeCanvas(size);

  ctx.fillStyle = '#3b2517';
  ctx.fillRect(0, 0, size, size);
  hctx.fillStyle = '#8c8c8c';
  hctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#9a9a9a';
  rctx.fillRect(0, 0, size, size);

  const planks = 6;
  const plankH = size / planks;
  for (let p = 0; p < planks; p++) {
    const py = p * plankH;
    const tone = (p * 17) % 14;
    ctx.fillStyle = `rgb(${54 + tone}, ${34 + Math.floor(tone * 0.7)}, ${22 + Math.floor(tone * 0.4)})`;
    ctx.fillRect(0, py + 2, size, plankH - 3);

    // Deep bevel seam between aged oak planks
    ctx.fillStyle = '#170d07';
    ctx.fillRect(0, py, size, 3);
    hctx.fillStyle = '#202020';
    hctx.fillRect(0, py, size, 3);
    rctx.fillStyle = '#dfdfdf';
    rctx.fillRect(0, py, size, 3);

    // Fine wood grain fibers along plank
    for (let g = 0; g < 38; g++) {
      const gy = py + 4 + ((g * plankH) / 40);
      const dark = g % 2 === 0;
      ctx.fillStyle = dark ? 'rgba(20, 11, 5, 0.34)' : 'rgba(112, 74, 44, 0.22)';
      ctx.fillRect(0, gy, size, 1.5 + (g % 2));
      hctx.fillStyle = dark ? 'rgba(95, 95, 95, 0.45)' : 'rgba(175, 175, 175, 0.35)';
      hctx.fillRect(0, gy, size, 1.5);
    }

    // Occasional wood knot
    const kx = 80 + ((p * 137) % (size - 160));
    const ky = py + plankH * 0.5;
    ctx.fillStyle = 'rgba(22, 12, 7, 0.55)';
    ctx.beginPath();
    ctx.ellipse(kx, ky, 14, 7, 0.08, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.anisotropy = maxAniso;

  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 2);
  roughnessMap.anisotropy = maxAniso;

  const normalMap = heightCanvasToNormalTexture(hc, 2.2, maxAniso, 2, 2);
  return { map, normalMap, roughnessMap };
}

function createHammeredMetalMaps(maxAniso: number): {
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 256;
  const [hc, hctx] = makeCanvas(size);
  const [rc, rctx] = makeCanvas(size);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#5c5c5c';
  rctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 650; i++) {
    const x = Math.abs((Math.sin(i * 23.17) * 43758.5453) % 1) * size;
    const y = Math.abs((Math.cos(i * 41.89) * 19341.217) % 1) * size;
    const r = 4 + (i % 7);
    const hv = 104 + (i % 52);
    hctx.fillStyle = `rgba(${hv}, ${hv}, ${hv}, 0.45)`;
    hctx.beginPath();
    hctx.arc(x, y, r, 0, Math.PI * 2);
    hctx.fill();

    const rv = 70 + (i % 75);
    rctx.fillStyle = `rgba(${rv}, ${rv}, ${rv}, 0.35)`;
    rctx.beginPath();
    rctx.arc(x, y, r, 0, Math.PI * 2);
    rctx.fill();
  }
  for (let y = 0; y < size; y += 2) {
    hctx.fillStyle = y % 4 === 0 ? 'rgba(155,155,155,0.16)' : 'rgba(105,105,105,0.16)';
    hctx.fillRect(0, y, size, 1);
  }

  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3, 3);
  roughnessMap.anisotropy = maxAniso;

  const normalMap = heightCanvasToNormalTexture(hc, 1.4, maxAniso, 3, 3);
  return { normalMap, roughnessMap };
}

function createSkinMaps(
  toneHex: number,
  freckles: boolean,
  maxAniso: number,
): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } {
  const size = 256;
  const [c, ctx] = makeCanvas(size);
  const [hc, hctx] = makeCanvas(size);

  const base = new THREE.Color(toneHex);
  const r = Math.round(base.r * 255);
  const g = Math.round(base.g * 255);
  const b = Math.round(base.b * 255);

  ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
  ctx.fillRect(0, 0, size, size);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, size, size);

  // Warm cheek & nose-bridge subsurface blush gradients on face UV
  const blush = ctx.createRadialGradient(size * 0.5, size * 0.56, 8, size * 0.5, size * 0.56, size * 0.34);
  blush.addColorStop(0, `rgba(${Math.min(255, r + 26)}, ${Math.max(0, g - 16)}, ${Math.max(0, b - 18)}, 0.38)`);
  blush.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = blush;
  ctx.fillRect(0, 0, size, size);

  // Micro skin pores & optional freckles
  for (let i = 0; i < 2200; i++) {
    const px = Math.abs((Math.sin(i * 17.31) * 43758.5453) % 1) * size;
    const py = Math.abs((Math.sin(i * 49.17) * 19341.217) % 1) * size;
    const dark = i % 2 === 0;
    ctx.fillStyle = dark ? 'rgba(80, 40, 28, 0.055)' : 'rgba(255, 238, 224, 0.065)';
    ctx.fillRect(px, py, 2, 2);

    const hv = dark ? 114 : 142;
    hctx.fillStyle = `rgb(${hv}, ${hv}, ${hv})`;
    hctx.fillRect(px, py, 1.5, 1.5);
  }

  if (freckles) {
    ctx.fillStyle = 'rgba(138, 72, 42, 0.34)';
    for (let i = 0; i < 65; i++) {
      const fx = size * 0.3 + ((i * 29) % (size * 0.4));
      const fy = size * 0.44 + ((i * 17) % (size * 0.16));
      ctx.beginPath();
      ctx.arc(fx, fy, 1.3 + (i % 2) * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAniso;

  const normalMap = heightCanvasToNormalTexture(hc, 0.45, maxAniso, 1, 1);
  return { map, normalMap };
}

function createIrisTexture(irisHex: number, maxAniso: number): THREE.CanvasTexture {
  const size = 128;
  const [c, ctx] = makeCanvas(size);

  // Sclera white-ivory
  const sclera = ctx.createRadialGradient(size / 2, size / 2, 18, size / 2, size / 2, size * 0.5);
  sclera.addColorStop(0, '#f7f5f2');
  sclera.addColorStop(0.72, '#ebe5de');
  sclera.addColorStop(1, '#cbbdb6');
  ctx.fillStyle = sclera;
  ctx.fillRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;
  const irisCol = new THREE.Color(irisHex);
  const irisStr = `rgb(${Math.round(irisCol.r * 255)}, ${Math.round(irisCol.g * 255)}, ${Math.round(irisCol.b * 255)})`;

  // Dark limbal outer ring
  ctx.beginPath();
  ctx.arc(cx, cy, 34, 0, Math.PI * 2);
  ctx.fillStyle = '#0d1118';
  ctx.fill();

  // Colored iris
  ctx.beginPath();
  ctx.arc(cx, cy, 31, 0, Math.PI * 2);
  ctx.fillStyle = irisStr;
  ctx.fill();

  // Radial iris fibers
  ctx.strokeStyle = 'rgba(255, 245, 220, 0.28)';
  ctx.lineWidth = 1.4;
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 18) {
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 14, cy + Math.sin(a) * 14);
    ctx.lineTo(cx + Math.cos(a) * 30, cy + Math.sin(a) * 30);
    ctx.stroke();
  }

  // Deep pupil
  ctx.beginPath();
  ctx.arc(cx, cy, 13.5, 0, Math.PI * 2);
  ctx.fillStyle = '#050608';
  ctx.fill();

  // Crisp subtle eye glint
  ctx.beginPath();
  ctx.arc(cx - 8, cy - 8, 4.2, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createTreeBarkMaps(maxAniso: number) {
  const [c, ctx] = makeCanvas(256);
  const [hc, hctx] = makeCanvas(256);
  ctx.fillStyle = '#2c2219';
  ctx.fillRect(0, 0, 256, 256);
  hctx.fillStyle = '#606060';
  hctx.fillRect(0, 0, 256, 256);

  // Deep vertical furrowed oak bark ridges + knotty horizontal plates
  for (let i = 0; i < 620; i++) {
    const x = Math.abs((Math.sin(i * 19.31) * 43758.5453) % 1) * 256;
    const y = Math.abs((Math.cos(i * 41.17) * 19341.217) % 1) * 256;
    const w = 1.6 + (i % 4) * 1.1;
    const h = 14 + (i % 7) * 7;
    const dark = i % 5 < 2;
    ctx.fillStyle = dark ? '#16100b' : i % 3 === 0 ? '#3f3124' : '#31251b';
    ctx.fillRect(x, y, w, h);
    hctx.fillStyle = dark ? '#1c1c1c' : '#b8b8b8';
    hctx.fillRect(x, y, w, h);
  }
  // Highland woodland moss & silver lichen patches on weathered bark
  for (let i = 0; i < 95; i++) {
    const x = Math.abs((Math.sin(i * 73.1) * 12981.3) % 1) * 256;
    const y = Math.abs((Math.cos(i * 53.7) * 24119.7) % 1) * 256;
    ctx.fillStyle = i % 4 === 0 ? 'rgba(92, 110, 88, 0.28)' : 'rgba(34, 64, 38, 0.42)';
    ctx.beginPath();
    ctx.ellipse(x, y, 4 + (i % 6) * 1.4, 3 + (i % 5) * 1.8, (i % 3) * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 4);
  map.anisotropy = maxAniso;
  const normalMap = heightCanvasToNormalTexture(hc, 3.6, maxAniso, 2, 4);
  return { map, normalMap };
}

function createForestCanopyMaps(maxAniso: number) {
  const size = 256;
  const [c, ctx] = makeCanvas(size);
  const [hc, hctx] = makeCanvas(size);
  ctx.fillStyle = '#5c6b54';
  ctx.fillRect(0, 0, size, size);
  hctx.fillStyle = '#505050';
  hctx.fillRect(0, 0, size, size);

  // Neutral-green leaf spray clusters so per-instance color tinting produces deep natural woodland variation
  for (let i = 0; i < 950; i++) {
    const x = Math.abs((Math.sin(i * 31.7) * 43758.5453) % 1) * size;
    const y = Math.abs((Math.cos(i * 47.3) * 19341.217) % 1) * size;
    const rx = 5 + (i % 5) * 2.2;
    const ry = 3 + ((i * 3) % 4) * 1.5;
    const shade = 82 + (i % 7) * 14;
    ctx.fillStyle = `rgb(${Math.round(shade * 0.82)}, ${shade}, ${Math.round(shade * 0.76)})`;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, (i * 0.77) % Math.PI, 0, Math.PI * 2);
    ctx.fill();

    const hv = 75 + (i % 9) * 18;
    hctx.fillStyle = `rgb(${hv}, ${hv}, ${hv})`;
    hctx.beginPath();
    hctx.ellipse(x, y, rx, ry, (i * 0.77) % Math.PI, 0, Math.PI * 2);
    hctx.fill();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);
  map.anisotropy = maxAniso;
  const normalMap = heightCanvasToNormalTexture(hc, 2.2, maxAniso, 3, 3);
  return { map, normalMap };
}

function createWaterRippleNormalMap(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const [, ] = makeCanvas(size);
  const [hc, hctx] = makeCanvas(size);
  const img = hctx.createImageData(size, size);
  const d = img.data;
  const tau = Math.PI * 2;
  for (let y = 0; y < size; y++) {
    const ny = (y / size) * tau;
    for (let x = 0; x < size; x++) {
      const nx = (x / size) * tau;
      // Seamless multi-wave Scottish loch ripple heightfield
      const w1 = Math.sin(nx * 2.0 + ny * 1.0) * 0.34;
      const w2 = Math.cos(nx * 3.0 - ny * 4.0) * 0.24;
      const w3 = Math.sin(nx * 6.0 + ny * 5.0) * 0.18;
      const w4 = Math.cos(nx * 9.0 - ny * 7.0) * 0.12;
      const v = Math.max(0, Math.min(255, Math.round((0.5 + (w1 + w2 + w3 + w4) * 0.45) * 255)));
      const idx = (y * size + x) * 4;
      d[idx] = v;
      d[idx + 1] = v;
      d[idx + 2] = v;
      d[idx + 3] = 255;
    }
  }
  hctx.putImageData(img, 0, 0);
  return heightCanvasToNormalTexture(hc, 1.35, maxAniso, 16, 13);
}

function createBookShelfMap(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256);
  ctx.fillStyle = '#1b130e';
  ctx.fillRect(0, 0, 256, 256);

  const spineColors = ['#5c191e', '#1a3829', '#1e355e', '#61431b', '#3b2442', '#473022', '#26323d'];
  const shelfRows = 4;
  const rowH = 256 / shelfRows;
  for (let r = 0; r < shelfRows; r++) {
    const baseY = r * rowH;
    // Wooden shelf plank
    ctx.fillStyle = '#332216';
    ctx.fillRect(0, baseY + rowH - 8, 256, 8);
    let x = 2;
    while (x < 252) {
      const bw = 6 + Math.floor(Math.random() * 7);
      const bh = rowH - 12 - Math.floor(Math.random() * 10);
      ctx.fillStyle = spineColors[Math.floor(Math.random() * spineColors.length)];
      ctx.fillRect(x, baseY + rowH - 8 - bh, bw, bh);
      // Gilded spine banding
      if (Math.random() > 0.35) {
        ctx.fillStyle = '#b8943d';
        ctx.fillRect(x + 1, baseY + rowH - 8 - bh + 5, bw - 2, 2);
        ctx.fillRect(x + 1, baseY + rowH - 15, bw - 2, 2);
      }
      x += bw + 1;
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function createCarpetRunnerMap(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256);
  ctx.fillStyle = '#4c1116';
  ctx.fillRect(0, 0, 256, 256);

  // Woven fiber noise
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,215,150,0.04)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  // Ornate gold border trim
  ctx.fillStyle = '#a37b2c';
  ctx.fillRect(10, 0, 6, 256);
  ctx.fillRect(240, 0, 6, 256);
  ctx.fillStyle = '#731920';
  ctx.fillRect(22, 0, 4, 256);
  ctx.fillRect(230, 0, 4, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 5);
  tex.anisotropy = maxAniso;
  return tex;
}

function createPatternRugMap(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256);
  ctx.fillStyle = '#3c1424';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#c9a24d';
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 14, 228, 228);
  ctx.strokeStyle = '#7e22ce';
  ctx.lineWidth = 5;
  ctx.strokeRect(28, 28, 200, 200);
  // Central concentric medallion
  for (let r = 80; r >= 20; r -= 20) {
    ctx.beginPath();
    ctx.arc(128, 128, r, 0, Math.PI * 2);
    ctx.strokeStyle = r === 60 ? '#d4af37' : '#9f1239';
    ctx.lineWidth = 5;
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createMarbleMaps(maxAniso: number): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const [c, ctx] = makeCanvas(size);
  const [hc, hctx] = makeCanvas(size);
  const [rc, rctx] = makeCanvas(size);

  ctx.fillStyle = '#151923';
  ctx.fillRect(0, 0, size, size);
  hctx.fillStyle = '#383838';
  hctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#d4d4d4';
  rctx.fillRect(0, 0, size, size);

  const tiles = 4;
  const step = size / tiles;
  for (let y = 0; y < tiles; y++) {
    for (let x = 0; x < tiles; x++) {
      const checker = (x + y) % 2 === 0;
      ctx.fillStyle = checker ? '#262d3d' : '#191e2a';
      ctx.fillRect(x * step + 3, y * step + 3, step - 6, step - 6);

      hctx.fillStyle = '#dcdcdc';
      hctx.fillRect(x * step + 4, y * step + 4, step - 8, step - 8);

      const rv = checker ? 64 : 82;
      rctx.fillStyle = `rgb(${rv}, ${rv}, ${rv})`;
      rctx.fillRect(x * step + 3, y * step + 3, step - 6, step - 6);
    }
  }

  // Organic mineral marble veining (gold & quartz veins)
  for (let i = 0; i < 36; i++) {
    const sx = Math.abs((Math.sin(i * 17.3) * 43758.5453) % 1) * size;
    const sy = Math.abs((Math.cos(i * 29.1) * 19341.217) % 1) * size;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(212, 175, 55, 0.16)' : 'rgba(175, 192, 224, 0.12)';
    ctx.lineWidth = 1.2 + (i % 3) * 0.8;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(
      sx + Math.sin(i * 2.1) * 65,
      sy + Math.cos(i * 1.7) * 65,
      sx + Math.cos(i * 3.3) * 120,
      sy + Math.sin(i * 2.9) * 120,
    );
    ctx.stroke();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);
  map.anisotropy = maxAniso;

  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3, 3);
  roughnessMap.anisotropy = maxAniso;

  const normalMap = heightCanvasToNormalTexture(hc, 1.8, maxAniso, 3, 3);
  return { map, normalMap, roughnessMap };
}

export function createMaterialLibrary(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
): WizardingMaterialLibrary {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];

  const stone = createAshlarStoneMaps(maxAniso);
  const cobble = createWetCobbleMaps(maxAniso);
  const terrainDetail = createTerrainDetailMaps(maxAniso);
  const slateMap = createSlateRoofMap(maxAniso);
  const windowMap = createGothicStainedGlassMap(maxAniso);
  const clockDialMap = createClockDialTexture(maxAniso);
  const oakWoodMaps = createOakWoodMaps(maxAniso);
  const metalMaps = createHammeredMetalMaps(maxAniso);
  const wool = createWoolMaps(maxAniso);
  const bark = createTreeBarkMaps(maxAniso);
  const bookShelfMap = createBookShelfMap(maxAniso);
  const carpetMap = createCarpetRunnerMap(maxAniso);
  const canopyMaps = createForestCanopyMaps(maxAniso);
  const waterRippleNormal = createWaterRippleNormalMap(maxAniso);

  textures.push(
    stone.map,
    stone.normalMap,
    stone.roughnessMap,
    cobble.map,
    cobble.normalMap,
    cobble.roughnessMap,
    terrainDetail.map,
    terrainDetail.normalMap,
    terrainDetail.roughnessMap,
    slateMap,
    windowMap,
    clockDialMap,
    oakWoodMaps.map,
    oakWoodMaps.normalMap,
    oakWoodMaps.roughnessMap,
    metalMaps.normalMap,
    metalMaps.roughnessMap,
    wool.map,
    wool.normalMap,
    bark.map,
    bark.normalMap,
    bookShelfMap,
    carpetMap,
    canopyMaps.map,
    canopyMaps.normalMap,
    waterRippleNormal,
  );

  const castleStone = new THREE.MeshStandardMaterial({
    map: stone.map,
    normalMap: stone.normalMap,
    normalScale: new THREE.Vector2(1.45, 1.45),
    roughnessMap: stone.roughnessMap,
    roughness: 1.0,
    metalness: 0.04,
  });

  const castleStoneTrim = new THREE.MeshStandardMaterial({
    color: 0x746e66,
    normalMap: stone.normalMap,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughnessMap: stone.roughnessMap,
    roughness: 0.78,
    metalness: 0.08,
  });

  // Subtle darkened crevice/plinth stone for architectural corner AO grounding
  const creviceAoStone = new THREE.MeshStandardMaterial({
    color: 0x26282e,
    normalMap: stone.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.94,
    metalness: 0.02,
  });

  const slateRoof = new THREE.MeshStandardMaterial({
    map: slateMap,
    normalMap: stone.normalMap,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughness: 0.44,
    metalness: 0.22,
  });

  const stainedGlass = new THREE.MeshStandardMaterial({
    map: windowMap,
    emissive: new THREE.Color(0xff9c38),
    emissiveMap: windowMap,
    emissiveIntensity: 0.96,
    roughness: 0.28,
    metalness: 0.1,
  });

  const clockDial = new THREE.MeshStandardMaterial({
    map: clockDialMap,
    emissive: new THREE.Color(0xffb450),
    emissiveMap: clockDialMap,
    emissiveIntensity: 0.58,
    roughness: 0.42,
    metalness: 0.18,
  });

  const courtyardCobble = new THREE.MeshPhysicalMaterial({
    map: cobble.map,
    normalMap: cobble.normalMap,
    normalScale: new THREE.Vector2(1.28, 1.28),
    roughnessMap: cobble.roughnessMap,
    roughness: 1.0,
    metalness: 0.08,
    clearcoat: 0.48,
    clearcoatRoughness: 0.18,
    envMapIntensity: 0.68,
  });

  const interiorStoneFloor = new THREE.MeshPhysicalMaterial({
    color: 0x565a66,
    map: cobble.map,
    normalMap: cobble.normalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: cobble.roughnessMap,
    roughness: 0.92,
    metalness: 0.04,
    clearcoat: 0.12,
    clearcoatRoughness: 0.42,
    envMapIntensity: 0.34,
  });

  const terrainSurface = new THREE.MeshStandardMaterial({
    map: terrainDetail.map,
    normalMap: terrainDetail.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: terrainDetail.roughnessMap,
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.02,
  });

  const oakWood = new THREE.MeshStandardMaterial({
    map: oakWoodMaps.map,
    normalMap: oakWoodMaps.normalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: oakWoodMaps.roughnessMap,
    roughness: 0.72,
    metalness: 0.05,
  });

  const treeBark = new THREE.MeshStandardMaterial({
    map: bark.map,
    normalMap: bark.normalMap,
    normalScale: new THREE.Vector2(1.55, 1.55),
    roughness: 0.94,
    metalness: 0.02,
    envMapIntensity: 0.25,
  });

  const forestCanopy = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: canopyMaps.map,
    normalMap: canopyMaps.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughness: 0.89,
    metalness: 0.01,
    envMapIntensity: 0.22,
  });

  const bookShelf = new THREE.MeshStandardMaterial({
    map: bookShelfMap,
    roughness: 0.72,
    metalness: 0.08,
  });

  const carpetRunner = new THREE.MeshStandardMaterial({
    map: carpetMap,
    normalMap: wool.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.94,
    metalness: 0.02,
  });

  const createWoolMaterial = (colorHex: number, sheenHex = 0x5c6b8e) => {
    const m = new THREE.MeshPhysicalMaterial({
      color: colorHex,
      map: wool.map,
      normalMap: wool.normalMap,
      normalScale: new THREE.Vector2(0.62, 0.62),
      roughness: 0.86,
      metalness: 0.02,
      sheen: 0.72,
      sheenRoughness: 0.68,
      sheenColor: new THREE.Color(sheenHex),
    });
    materials.push(m);
    return m;
  };

  const woolRobe = createWoolMaterial(0x1b1e29, 0x62739c);

  const leatherBoot = new THREE.MeshStandardMaterial({
    color: 0x1a1412,
    roughness: 0.36,
    metalness: 0.12,
  });

  const crispShirt = new THREE.MeshPhysicalMaterial({
    color: 0xe9e6de,
    roughness: 0.72,
    metalness: 0.0,
    sheen: 0.45,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color(0xffffff),
  });

  const createSkinMaterial = (toneHex: number, freckles = false) => {
    const maps = createSkinMaps(toneHex, freckles, maxAniso);
    textures.push(maps.map, maps.normalMap);
    const m = new THREE.MeshPhysicalMaterial({
      map: maps.map,
      normalMap: maps.normalMap,
      normalScale: new THREE.Vector2(0.4, 0.4),
      roughness: 0.48,
      metalness: 0.0,
      clearcoat: 0.12,
      clearcoatRoughness: 0.56,
      sheen: 0.42,
      sheenRoughness: 0.65,
      sheenColor: new THREE.Color(0xffbfa3),
    });
    materials.push(m);
    return m;
  };

  const createEyeMaterial = (irisHex: number) => {
    const tex = createIrisTexture(irisHex, maxAniso);
    textures.push(tex);
    const m = new THREE.MeshPhysicalMaterial({
      map: tex,
      roughness: 0.08,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.4,
    });
    materials.push(m);
    return m;
  };

  const brushedBrass = new THREE.MeshPhysicalMaterial({
    color: 0xe0bc54,
    normalMap: metalMaps.normalMap,
    normalScale: new THREE.Vector2(0.24, 0.24),
    roughnessMap: metalMaps.roughnessMap,
    metalness: 0.94,
    roughness: 0.23,
    anisotropy: 0.85,
    clearcoat: 0.52,
    envMapIntensity: 1.25,
  });

  const ironMetal = new THREE.MeshStandardMaterial({
    color: 0x252a33,
    normalMap: metalMaps.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: metalMaps.roughnessMap,
    metalness: 0.88,
    roughness: 0.38,
    envMapIntensity: 0.95,
  });

  const potionGlass = new THREE.MeshPhysicalMaterial({
    color: 0xe6f4ff,
    roughness: 0.06,
    metalness: 0.0,
    transmission: isSoftwareGl ? 0 : 0.88,
    transparent: true,
    opacity: isSoftwareGl ? 0.44 : 1.0,
    ior: 1.5,
    thickness: 0.28,
    reflectivity: 0.92,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.35,
    depthWrite: !isSoftwareGl,
  });

  const waxCandle = new THREE.MeshPhysicalMaterial({
    color: 0xf6ebd2,
    roughness: 0.44,
    metalness: 0.0,
    sheen: 0.45,
    sheenColor: new THREE.Color(0xffdfa8),
    clearcoat: 0.22,
    clearcoatRoughness: 0.35,
  });

  const porcelainGlaze = new THREE.MeshPhysicalMaterial({
    color: 0xece7dc,
    roughness: 0.16,
    metalness: 0.02,
    clearcoat: 0.92,
    clearcoatRoughness: 0.08,
    envMapIntensity: 0.85,
  });

  const corkStopper = new THREE.MeshStandardMaterial({
    color: 0x8b6542,
    normalMap: bark.normalMap,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.92,
    metalness: 0.0,
  });

  const [parchCanvas, parchCtx] = makeCanvas(256);
  parchCtx.fillStyle = '#dec99f';
  parchCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 650; i++) {
    parchCtx.fillStyle = i % 2 === 0 ? 'rgba(95, 65, 32, 0.08)' : 'rgba(255, 248, 226, 0.08)';
    parchCtx.fillRect(Math.random() * 256, Math.random() * 256, 4 + Math.random() * 8, 2);
  }
  parchCtx.strokeStyle = 'rgba(46, 30, 18, 0.45)';
  parchCtx.lineWidth = 2;
  for (let row = 28; row < 230; row += 16) {
    parchCtx.beginPath();
    parchCtx.moveTo(26, row);
    parchCtx.lineTo(190 + Math.sin(row) * 34, row + Math.cos(row) * 1.5);
    parchCtx.stroke();
  }
  const agedParchTex = new THREE.CanvasTexture(parchCanvas);
  agedParchTex.colorSpace = THREE.SRGBColorSpace;
  agedParchTex.anisotropy = maxAniso;
  textures.push(agedParchTex);

  const agedParchment = new THREE.MeshStandardMaterial({
    map: agedParchTex,
    roughness: 0.85,
    metalness: 0.0,
  });

  const [shCanvas, shCtx] = makeCanvas(128);
  const shGrad = shCtx.createRadialGradient(64, 64, 4, 64, 64, 60);
  shGrad.addColorStop(0, 'rgba(0, 0, 0, 0.62)');
  shGrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
  shGrad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadowTex = new THREE.CanvasTexture(shCanvas);
  textures.push(contactShadowTex);

  const contactShadow = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    depthWrite: false,
  });

  // Botanical Leaf Texture (Herbology Greenhouse plants, Mandrakes & hanging ivy)
  const [leafCanvas, leafCtx] = makeCanvas(256);
  const leafGrad = leafCtx.createLinearGradient(0, 0, 256, 256);
  leafGrad.addColorStop(0, '#1f4d2b');
  leafGrad.addColorStop(0.5, '#2f723d');
  leafGrad.addColorStop(1, '#1a3f24');
  leafCtx.fillStyle = leafGrad;
  leafCtx.fillRect(0, 0, 256, 256);
  leafCtx.strokeStyle = 'rgba(165, 224, 140, 0.42)';
  leafCtx.lineWidth = 4;
  leafCtx.beginPath();
  leafCtx.moveTo(128, 250);
  leafCtx.lineTo(128, 12);
  leafCtx.stroke();
  leafCtx.lineWidth = 2;
  for (let v = 35; v <= 220; v += 28) {
    leafCtx.beginPath();
    leafCtx.moveTo(128, v);
    leafCtx.quadraticCurveTo(85, v - 14, 24, v - 32);
    leafCtx.moveTo(128, v);
    leafCtx.quadraticCurveTo(171, v - 14, 232, v - 32);
    leafCtx.stroke();
  }
  const leafTex = new THREE.CanvasTexture(leafCanvas);
  leafTex.colorSpace = THREE.SRGBColorSpace;
  leafTex.anisotropy = maxAniso;
  textures.push(leafTex);

  const botanicalLeaf = new THREE.MeshStandardMaterial({
    map: leafTex,
    roughness: 0.48,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  // Venomous Tentacula Crimson-Emerald Veined Material
  const [tentCanvas, tentCtx] = makeCanvas(256);
  const tentGrad = tentCtx.createLinearGradient(0, 0, 0, 256);
  tentGrad.addColorStop(0, '#5f1024');
  tentGrad.addColorStop(0.55, '#2b4d2e');
  tentGrad.addColorStop(1, '#182b1e');
  tentCtx.fillStyle = tentGrad;
  tentCtx.fillRect(0, 0, 256, 256);
  tentCtx.strokeStyle = 'rgba(225, 78, 108, 0.55)';
  tentCtx.lineWidth = 3;
  for (let i = 0; i < 16; i++) {
    tentCtx.beginPath();
    tentCtx.moveTo(i * 16, 256);
    tentCtx.bezierCurveTo(i * 16 + 10, 170, i * 16 - 10, 90, i * 16 + 4, 0);
    tentCtx.stroke();
  }
  const tentTex = new THREE.CanvasTexture(tentCanvas);
  tentTex.colorSpace = THREE.SRGBColorSpace;
  tentTex.anisotropy = maxAniso;
  textures.push(tentTex);

  const tentaculaFlesh = new THREE.MeshStandardMaterial({
    map: tentTex,
    roughness: 0.42,
    metalness: 0.06,
    side: THREE.DoubleSide,
  });

  const terracottaPot = new THREE.MeshStandardMaterial({
    color: 0x9c5334,
    normalMap: stone.normalMap,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughness: 0.84,
    metalness: 0.02,
  });

  const pottingSoil = new THREE.MeshStandardMaterial({
    color: 0x261a12,
    normalMap: terrainDetail.normalMap,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.96,
    metalness: 0.0,
  });

  // Potions Dungeon Illustrated Slate Chalkboard
  const [chalkC, chalkCtx] = makeCanvas(512);
  chalkCtx.fillStyle = '#15201c';
  chalkCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) {
    chalkCtx.fillStyle = 'rgba(210, 225, 215, 0.025)';
    chalkCtx.fillRect(Math.random() * 512, Math.random() * 512, 8, 3);
  }
  chalkCtx.strokeStyle = 'rgba(232, 236, 222, 0.72)';
  chalkCtx.lineWidth = 3;
  chalkCtx.strokeRect(18, 18, 476, 476);
  chalkCtx.fillStyle = '#e8ecde';
  chalkCtx.font = 'bold 26px Georgia, serif';
  chalkCtx.textAlign = 'center';
  chalkCtx.fillText('ADVANCED POTION-MAKING', 256, 64);
  chalkCtx.strokeStyle = 'rgba(212, 175, 55, 0.65)';
  chalkCtx.beginPath();
  chalkCtx.moveTo(64, 80);
  chalkCtx.lineTo(448, 80);
  chalkCtx.stroke();
  chalkCtx.textAlign = 'left';
  chalkCtx.font = '19px Georgia, serif';
  chalkCtx.fillStyle = '#d4e2d8';
  chalkCtx.fillText('1. Wiggenweld: Dittany + Mandrake Root', 44, 134);
  chalkCtx.fillText('2. Felix Felicis: Stir 3x clockwise', 44, 174);
  chalkCtx.fillText('3. Invisibility: Add Fluxweed & Moonstone', 44, 214);
  chalkCtx.fillText('   Simmer until silver vapour rises.', 44, 250);
  // Cauldron & Flask chalk schematic
  chalkCtx.strokeStyle = 'rgba(195, 225, 210, 0.78)';
  chalkCtx.lineWidth = 3;
  chalkCtx.beginPath();
  chalkCtx.arc(145, 375, 56, 0, Math.PI * 2);
  chalkCtx.stroke();
  chalkCtx.beginPath();
  chalkCtx.moveTo(100, 326);
  chalkCtx.lineTo(190, 326);
  chalkCtx.stroke();
  chalkCtx.beginPath();
  chalkCtx.arc(365, 392, 42, 0, Math.PI * 2);
  chalkCtx.stroke();
  chalkCtx.strokeRect(350, 315, 30, 38);
  chalkCtx.fillStyle = '#a7f3d0';
  chalkCtx.font = 'italic 17px Georgia, serif';
  chalkCtx.fillText('Counter-clockwise x2 ->', 210, 380);
  const chalkTex = new THREE.CanvasTexture(chalkC);
  chalkTex.colorSpace = THREE.SRGBColorSpace;
  chalkTex.anisotropy = maxAniso;
  textures.push(chalkTex);

  const potionsChalkboard = new THREE.MeshStandardMaterial({
    map: chalkTex,
    roughness: 0.9,
    metalness: 0.02,
  });

  // Hogwarts Washroom Victorian Checkered Stone & Emerald Tile Floor
  const [tileC, tileCtx] = makeCanvas(512);
  const sq = 64;
  for (let ty = 0; ty < 8; ty++) {
    for (let tx = 0; tx < 8; tx++) {
      const even = (tx + ty) % 2 === 0;
      tileCtx.fillStyle = even ? '#1c2b27' : '#d6d0c0';
      tileCtx.fillRect(tx * sq, ty * sq, sq, sq);
      tileCtx.strokeStyle = 'rgba(20, 24, 22, 0.55)';
      tileCtx.lineWidth = 3;
      tileCtx.strokeRect(tx * sq, ty * sq, sq, sq);
    }
  }
  const tileTex = new THREE.CanvasTexture(tileC);
  tileTex.wrapS = THREE.RepeatWrapping;
  tileTex.wrapT = THREE.RepeatWrapping;
  tileTex.repeat.set(4, 4);
  tileTex.colorSpace = THREE.SRGBColorSpace;
  tileTex.anisotropy = maxAniso;
  textures.push(tileTex);

  const washroomTile = new THREE.MeshPhysicalMaterial({
    map: tileTex,
    roughness: 0.24,
    metalness: 0.05,
    clearcoat: 0.78,
    clearcoatRoughness: 0.14,
    envMapIntensity: 0.75,
  });

  const chromeMetal = new THREE.MeshPhysicalMaterial({
    color: 0xdbe3eb,
    normalMap: metalMaps.normalMap,
    normalScale: new THREE.Vector2(0.14, 0.14),
    metalness: 0.96,
    roughness: 0.14,
    clearcoat: 0.85,
    envMapIntensity: 1.35,
  });

  const washroomWater = new THREE.MeshPhysicalMaterial({
    color: 0x7dd3fc,
    roughness: 0.08,
    metalness: 0.05,
    transparent: true,
    opacity: 0.76,
    clearcoat: 1.0,
    envMapIntensity: 1.2,
  });

  // Leaded Diamond-Pane Frosted Gothic Window for Washroom
  const [leadC, leadCtx] = makeCanvas(256);
  leadCtx.fillStyle = '#334d5c';
  leadCtx.fillRect(0, 0, 256, 256);
  const wGrad = leadCtx.createRadialGradient(128, 128, 12, 128, 128, 150);
  wGrad.addColorStop(0, 'rgba(186, 225, 248, 0.92)');
  wGrad.addColorStop(0.65, 'rgba(116, 165, 196, 0.75)');
  wGrad.addColorStop(1, 'rgba(56, 86, 108, 0.85)');
  leadCtx.fillStyle = wGrad;
  leadCtx.fillRect(0, 0, 256, 256);
  leadCtx.strokeStyle = '#181c22';
  leadCtx.lineWidth = 4;
  for (let i = -256; i < 512; i += 32) {
    leadCtx.beginPath();
    leadCtx.moveTo(i, 0);
    leadCtx.lineTo(i + 256, 256);
    leadCtx.moveTo(i + 256, 0);
    leadCtx.lineTo(i, 256);
    leadCtx.stroke();
  }
  const leadTex = new THREE.CanvasTexture(leadC);
  leadTex.colorSpace = THREE.SRGBColorSpace;
  textures.push(leadTex);

  const leadedFrostedGlass = new THREE.MeshStandardMaterial({
    map: leadTex,
    emissive: 0x6ea8cc,
    emissiveMap: leadTex,
    emissiveIntensity: 0.42,
    roughness: 0.25,
    metalness: 0.1,
  });

  const createHairMaterial = (colorHex: number) => {
    const size = 256;
    const [hc, hctx] = makeCanvas(size);
    const [hhc, hhctx] = makeCanvas(size);
    const base = new THREE.Color(colorHex);
    const r = Math.round(base.r * 255);
    const g = Math.round(base.g * 255);
    const b = Math.round(base.b * 255);

    hctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    hctx.fillRect(0, 0, size, size);
    hhctx.fillStyle = '#808080';
    hhctx.fillRect(0, 0, size, size);

    // Rich vertical root-to-tip & multi-strand fiber variation
    for (let sx = 0; sx < size; sx += 2) {
      const wave = Math.sin(sx * 0.42) * 0.5 + Math.cos(sx * 1.15) * 0.5;
      const highlight = Math.max(0, wave) * 0.24;
      const shadow = Math.max(0, -wave) * 0.34;
      hctx.fillStyle =
        highlight > 0.05
          ? `rgba(255, 244, 224, ${highlight})`
          : `rgba(8, 6, 5, ${shadow})`;
      hctx.fillRect(sx, 0, 1.8, size);

      const hv = Math.round(128 + wave * 64);
      hhctx.fillStyle = `rgb(${hv}, ${hv}, ${hv})`;
      hhctx.fillRect(sx, 0, 1.8, size);
    }

    // Fine wispy strand highlights
    for (let i = 0; i < 180; i++) {
      const sx = ((i * 37) % size);
      const sy = ((i * 53) % (size * 0.5));
      hctx.fillStyle = i % 3 === 0 ? 'rgba(255, 248, 232, 0.14)' : 'rgba(0, 0, 0, 0.16)';
      hctx.fillRect(sx, sy, 1.2, 60 + (i % 90));
    }

    const htex = new THREE.CanvasTexture(hc);
    htex.colorSpace = THREE.SRGBColorSpace;
    htex.wrapS = THREE.RepeatWrapping;
    htex.wrapT = THREE.RepeatWrapping;
    htex.repeat.set(2, 1);
    htex.anisotropy = maxAniso;

    const hNorm = heightCanvasToNormalTexture(hhc, 1.65, maxAniso, 2, 1);
    textures.push(htex, hNorm);

    const mat = new THREE.MeshPhysicalMaterial({
      map: htex,
      normalMap: hNorm,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.42,
      metalness: 0.03,
      sheen: 0.72,
      sheenRoughness: 0.34,
      sheenColor: new THREE.Color(0xfff4e0),
      side: THREE.DoubleSide,
    });
    materials.push(mat);
    return mat;
  };

  const createKnitMaterial = (colorHex: number, sheenHex = 0x5c6b8e) => {
    const m = new THREE.MeshPhysicalMaterial({
      color: colorHex,
      map: wool.map,
      normalMap: wool.normalMap,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughness: 0.9,
      metalness: 0.0,
      sheen: 0.82,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color(sheenHex),
    });
    materials.push(m);
    return m;
  };

  const createLeatherBookMaterial = (colorHex: number) => {
    const [lc, lctx] = makeCanvas(256);
    const c = new THREE.Color(colorHex);
    lctx.fillStyle = `rgb(${Math.round(c.r * 255)}, ${Math.round(c.g * 255)}, ${Math.round(c.b * 255)})`;
    lctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 500; i++) {
      lctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.12)' : 'rgba(255,235,205,0.06)';
      lctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
    }
    lctx.strokeStyle = '#d4af37';
    lctx.lineWidth = 8;
    lctx.strokeRect(14, 14, 228, 228);
    lctx.lineWidth = 3;
    lctx.strokeRect(28, 28, 200, 200);
    const tex = new THREE.CanvasTexture(lc);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    textures.push(tex);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      normalMap: oakWoodMaps.normalMap,
      normalScale: new THREE.Vector2(0.22, 0.22),
      roughness: 0.56,
      metalness: 0.14,
    });
    materials.push(mat);
    return mat;
  };

  const waterUniforms = {
    uTime: { value: 0 },
  };

  // Moody dark Scottish Black Lake water — zero clearcoat/mirror studio white glare!
  const water = new THREE.MeshStandardMaterial({
    color: 0x050e17,
    normalMap: waterRippleNormal,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughness: 0.36,
    metalness: 0.1,
    envMapIntensity: 0.14,
    transparent: true,
    opacity: 0.94,
  });

  water.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waterUniforms.uTime;
    shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      float w1 = sin(position.x * 0.28 + uTime * 1.1) * 0.055;
      float w2 = cos(position.y * 0.34 - uTime * 0.9) * 0.048;
      float w3 = sin((position.x + position.y) * 0.55 + uTime * 1.45) * 0.025;
      transformed.z += w1 + w2 + w3;
      `,
    );
    shader.fragmentShader = `uniform float uTime;\n${shader.fragmentShader}`.replace(
      '#include <dithering_fragment>',
      `
      // Subtle nocturnal twilight sky/moon Fresnel sheen capped below bloom threshold
      float lochFresnel = pow(1.0 - clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0), 2.8);
      vec3 twilightSheen = vec3(0.055, 0.115, 0.195) * lochFresnel * 0.72;
      gl_FragColor.rgb = min(gl_FragColor.rgb + twilightSheen, vec3(0.45, 0.54, 0.68));
      #include <dithering_fragment>
      `,
    );
  };

  const pumpkin = new THREE.MeshStandardMaterial({
    color: 0xd96b1f,
    roughness: 0.56,
    metalness: 0.02,
  });

  const parchment = new THREE.MeshStandardMaterial({
    color: 0xd9c79e,
    roughness: 0.86,
    metalness: 0.0,
  });

  const runeStone = new THREE.MeshStandardMaterial({
    color: 0x2c3e58,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.45,
    roughness: 0.34,
  });

  const houseColors: WizardingMaterialLibrary['houseColors'] = {
    Gryffindor: { primary: 0x911d24, secondary: 0xd4af37, cssPrimary: '#911d24', cssSecondary: '#d4af37' },
    Slytherin: { primary: 0x165938, secondary: 0xb7c7c2, cssPrimary: '#165938', cssSecondary: '#b7c7c2' },
    Ravenclaw: { primary: 0x1e3f78, secondary: 0xc99b52, cssPrimary: '#1e3f78', cssSecondary: '#c99b52' },
    Hufflepuff: { primary: 0xc99518, secondary: 0x22201d, cssPrimary: '#c99518', cssSecondary: '#22201d' },
  };

  const createScarfTexture = (house: HogwartsHouse) => {
    const hc = houseColors[house] ?? houseColors.Gryffindor;
    const [sc, sctx] = makeCanvas(128);
    sctx.fillStyle = hc.cssPrimary;
    sctx.fillRect(0, 0, 128, 128);
    sctx.fillStyle = hc.cssSecondary;
    for (let y = 8; y < 128; y += 32) {
      sctx.fillRect(0, y, 128, 8);
    }
    const tex = new THREE.CanvasTexture(sc);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = maxAniso;
    textures.push(tex);
    return tex;
  };

  const createBannerMaterial = (house: HogwartsHouse) => {
    const hc = houseColors[house] ?? houseColors.Gryffindor;
    const [bc, bctx] = makeCanvas(256);
    const [ac, actx] = makeCanvas(256);

    bctx.fillStyle = hc.cssPrimary;
    bctx.fillRect(0, 0, 256, 256);

    // Subtle vertical woven House stripes & gold borders
    bctx.fillStyle = hc.cssSecondary;
    bctx.fillRect(14, 0, 10, 256);
    bctx.fillRect(232, 0, 10, 256);
    bctx.fillRect(92, 0, 14, 256);
    bctx.fillRect(150, 0, 14, 256);

    // Heraldic crest diamond medallion in center
    bctx.fillStyle = '#0e1118';
    bctx.beginPath();
    bctx.moveTo(128, 62);
    bctx.lineTo(176, 114);
    bctx.lineTo(128, 166);
    bctx.lineTo(80, 114);
    bctx.closePath();
    bctx.fill();
    bctx.lineWidth = 6;
    bctx.strokeStyle = hc.cssSecondary;
    bctx.stroke();

    // Inner gold emblem geometric sigil
    bctx.fillStyle = hc.cssSecondary;
    bctx.beginPath();
    bctx.arc(128, 114, 20, 0, Math.PI * 2);
    bctx.fill();

    // Tattered & weathered bottom swallowtail alpha mask
    actx.fillStyle = '#ffffff';
    actx.fillRect(0, 0, 256, 212);
    actx.fillStyle = '#000000';
    actx.fillRect(0, 212, 256, 44);
    actx.fillStyle = '#ffffff';
    actx.beginPath();
    actx.moveTo(0, 212);
    actx.lineTo(0, 252);
    actx.lineTo(64, 232);
    actx.lineTo(128, 254);
    actx.lineTo(192, 230);
    actx.lineTo(256, 250);
    actx.lineTo(256, 212);
    actx.closePath();
    actx.fill();

    const map = new THREE.CanvasTexture(bc);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = maxAniso;
    const alphaMap = new THREE.CanvasTexture(ac);
    textures.push(map, alphaMap);

    const mat = new THREE.MeshPhysicalMaterial({
      map,
      alphaMap,
      alphaTest: 0.45,
      normalMap: wool.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.86,
      metalness: 0.04,
      sheen: 0.7,
      sheenRoughness: 0.65,
      sheenColor: new THREE.Color(hc.secondary),
      side: THREE.DoubleSide,
    });
    materials.push(mat);
    return mat;
  };

  const patternRugMap = createPatternRugMap(maxAniso);
  const marbleMaps = createMarbleMaps(maxAniso);
  textures.push(patternRugMap, marbleMaps.map, marbleMaps.normalMap, marbleMaps.roughnessMap);

  const glassRoof = new THREE.MeshPhysicalMaterial({
    color: 0xa5d8ff,
    roughness: 0.14,
    metalness: 0.08,
    transparent: true,
    opacity: 0.42,
    clearcoat: 1.0,
    side: THREE.DoubleSide,
  });

  const underwaterGlass = new THREE.MeshStandardMaterial({
    color: 0x0d4f3c,
    emissive: 0x10b981,
    emissiveIntensity: 0.72,
    roughness: 0.2,
    metalness: 0.1,
  });

  const restrictedGlow = new THREE.MeshStandardMaterial({
    color: 0x3b0764,
    emissive: 0x7c3aed,
    emissiveIntensity: 1.1,
    roughness: 0.35,
  });

  const pensieveLiquid = new THREE.MeshStandardMaterial({
    color: 0xc7d2fe,
    emissive: 0x818cf8,
    emissiveIntensity: 1.4,
    roughness: 0.12,
    metalness: 0.3,
  });

  const patternRug = new THREE.MeshStandardMaterial({
    map: patternRugMap,
    normalMap: wool.normalMap,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughness: 0.92,
  });

  const marbleFloor = new THREE.MeshPhysicalMaterial({
    map: marbleMaps.map,
    normalMap: marbleMaps.normalMap,
    normalScale: new THREE.Vector2(0.48, 0.48),
    roughnessMap: marbleMaps.roughnessMap,
    roughness: 0.62,
    metalness: 0.08,
    clearcoat: 0.28,
    clearcoatRoughness: 0.3,
    envMapIntensity: 0.38,
  });

  const createRoomSignMaterial = (title: string, floorLabel: string) => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#0e131e';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#c9a24d';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 496, 112);

    ctx.fillStyle = '#c9a24d';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(`HOGWARTS CASTLE · ${floorLabel}`, 256, 38);

    ctx.fillStyle = '#f8efd4';
    ctx.font = 'bold 29px Georgia, serif';
    ctx.fillText(title, 256, 86);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    textures.push(tex);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: new THREE.Color(0xc9a24d),
      emissiveMap: tex,
      emissiveIntensity: 0.34,
      roughness: 0.45,
      metalness: 0.25,
    });
    materials.push(mat);
    return mat;
  };

  const createPortraitMaterial = (seed: number) => {
    const [pc, pctx] = makeCanvas(256);
    const bgPalettes = ['#3b1622', '#172a3a', '#263829', '#3a2a18'];
    pctx.fillStyle = bgPalettes[seed % bgPalettes.length];
    pctx.fillRect(0, 0, 256, 256);

    // Gilded wooden picture frame
    pctx.strokeStyle = '#c9a24d';
    pctx.lineWidth = 18;
    pctx.strokeRect(9, 9, 238, 238);

    // Stylized wizard figure silhouette + face oval
    pctx.fillStyle = '#18141c';
    pctx.beginPath();
    pctx.ellipse(128, 210, 68, 72, 0, 0, Math.PI * 2);
    pctx.fill();

    pctx.fillStyle = '#dfb89b';
    pctx.beginPath();
    pctx.ellipse(128, 108, 30, 38, 0, 0, Math.PI * 2);
    pctx.fill();

    // Wizard hat / wig silhouette
    pctx.fillStyle = seed % 2 === 0 ? '#2b1b3d' : '#cbd5e1';
    pctx.beginPath();
    pctx.arc(128, 76, 34, Math.PI, 0);
    pctx.fill();

    const tex = new THREE.CanvasTexture(pc);
    tex.colorSpace = THREE.SRGBColorSpace;
    textures.push(tex);
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 });
    materials.push(mat);
    return mat;
  };

  // Stripped woven Hogwarts House Tie material
  const createTieMaterial = (primaryHex: number, secondaryHex = 0xd4af37) => {
    const [tc, tctx] = makeCanvas(128);
    const c1 = new THREE.Color(primaryHex);
    const c2 = new THREE.Color(secondaryHex);
    tctx.fillStyle = `rgb(${Math.round(c1.r * 255)}, ${Math.round(c1.g * 255)}, ${Math.round(c1.b * 255)})`;
    tctx.fillRect(0, 0, 128, 128);

    tctx.strokeStyle = `rgb(${Math.round(c2.r * 255)}, ${Math.round(c2.g * 255)}, ${Math.round(c2.b * 255)})`;
    tctx.lineWidth = 7;
    for (let i = -128; i < 256; i += 28) {
      tctx.beginPath();
      tctx.moveTo(i, 0);
      tctx.lineTo(i + 128, 128);
      tctx.stroke();
    }

    const tex = new THREE.CanvasTexture(tc);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = maxAniso;
    textures.push(tex);
    const m = new THREE.MeshPhysicalMaterial({
      map: tex,
      normalMap: wool.normalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.56,
      sheen: 0.5,
      sheenColor: c2,
    });
    materials.push(m);
    return m;
  };

  // Subterranean Jagged Bedrock & Damp Cavern Stone Maps
  const [crC, crCtx] = makeCanvas(512);
  const [crHC, crHCtx] = makeCanvas(512);
  const [crRC, crRCtx] = makeCanvas(512);
  crCtx.fillStyle = '#24272c';
  crCtx.fillRect(0, 0, 512, 512);
  crHCtx.fillStyle = '#606060';
  crHCtx.fillRect(0, 0, 512, 512);
  crRCtx.fillStyle = '#c8c8c8';
  crRCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 320; i++) {
    const x = Math.abs((Math.sin(i * 19.7) * 43758.5453) % 1) * 512;
    const y = Math.abs((Math.cos(i * 31.3) * 19341.217) % 1) * 512;
    const rw = 22 + (i % 48);
    const rh = 10 + (i % 24);
    const shade = 26 + ((i * 17) % 34);
    const moss = i % 7 === 0 ? 10 : 0;
    crCtx.fillStyle = `rgb(${shade}, ${shade + 2 + moss}, ${shade + 4})`;
    crCtx.beginPath();
    crCtx.ellipse(x, y, rw * 0.5, rh * 0.5, (i % 5) * 0.22, 0, Math.PI * 2);
    crCtx.fill();

    const hv = 85 + ((i * 23) % 140);
    crHCtx.fillStyle = `rgb(${hv}, ${hv}, ${hv})`;
    crHCtx.beginPath();
    crHCtx.ellipse(x, y, rw * 0.48, rh * 0.48, (i % 5) * 0.22, 0, Math.PI * 2);
    crHCtx.fill();

    const rv = i % 4 === 0 ? 92 : 188;
    crRCtx.fillStyle = `rgb(${rv}, ${rv}, ${rv})`;
    crRCtx.fillRect(x - rw * 0.3, y - rh * 0.3, rw * 0.6, rh * 0.6);
  }
  // Damp cavern cracks & dark mineral strata seams
  crCtx.strokeStyle = 'rgba(8, 10, 12, 0.65)';
  crHCtx.strokeStyle = 'rgba(18, 18, 18, 0.8)';
  for (let k = 0; k < 44; k++) {
    const sx = (k * 67) % 512;
    const sy = (k * 43) % 512;
    crCtx.lineWidth = 2 + (k % 3);
    crCtx.beginPath();
    crCtx.moveTo(sx, sy);
    crCtx.lineTo(sx + 65, sy + Math.sin(k) * 28);
    crCtx.stroke();
    crHCtx.lineWidth = 3;
    crHCtx.beginPath();
    crHCtx.moveTo(sx, sy);
    crHCtx.lineTo(sx + 65, sy + Math.sin(k) * 28);
    crHCtx.stroke();
  }

  const crMap = new THREE.CanvasTexture(crC);
  crMap.colorSpace = THREE.SRGBColorSpace;
  crMap.wrapS = THREE.RepeatWrapping;
  crMap.wrapT = THREE.RepeatWrapping;
  crMap.repeat.set(3, 3);
  crMap.anisotropy = maxAniso;
  const crRough = new THREE.CanvasTexture(crRC);
  crRough.wrapS = THREE.RepeatWrapping;
  crRough.wrapT = THREE.RepeatWrapping;
  crRough.repeat.set(3, 3);
  const crNorm = heightCanvasToNormalTexture(crHC, 3.4, maxAniso, 3, 3);
  textures.push(crMap, crRough, crNorm);

  const caveRock = new THREE.MeshStandardMaterial({
    map: crMap,
    normalMap: crNorm,
    normalScale: new THREE.Vector2(1.85, 1.85),
    roughnessMap: crRough,
    roughness: 0.92,
    metalness: 0.04,
    vertexColors: true,
    side: THREE.DoubleSide,
  });

  const caveMoss = new THREE.MeshStandardMaterial({
    color: 0x254026,
    normalMap: crNorm,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughness: 0.96,
    metalness: 0.01,
  });

  const dampRootBark = new THREE.MeshStandardMaterial({
    color: 0x4a2f1d,
    map: bark.map,
    normalMap: bark.normalMap,
    normalScale: new THREE.Vector2(1.8, 1.8),
    roughness: 0.91,
    metalness: 0.02,
  });

  const snowCap = new THREE.MeshPhysicalMaterial({
    color: 0xd9e3ef,
    normalMap: terrainDetail.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.72,
    metalness: 0.02,
    clearcoat: 0.25,
    clearcoatRoughness: 0.5,
  });

  const createVillageSignMaterial = (
    title: string,
    subtitle: string,
    bgCss = '#1c140f',
    accentCss = '#e3be6c',
  ) => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 160;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = bgCss;
    ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = accentCss;
    ctx.lineWidth = 7;
    ctx.strokeRect(8, 8, 496, 144);
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 18, 476, 124);

    ctx.fillStyle = accentCss;
    ctx.font = 'bold 38px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 256, 62);

    ctx.fillStyle = '#f1e7d2';
    ctx.font = 'italic 22px Georgia, serif';
    ctx.fillText(subtitle, 256, 110);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    textures.push(tex);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: new THREE.Color(accentCss),
      emissiveMap: tex,
      emissiveIntensity: 0.26,
      roughness: 0.58,
      metalness: 0.14,
    });
    materials.push(mat);
    return mat;
  };

  materials.push(
    castleStone,
    castleStoneTrim,
    creviceAoStone,
    slateRoof,
    stainedGlass,
    clockDial,
    courtyardCobble,
    interiorStoneFloor,
    terrainSurface,
    oakWood,
    treeBark,
    bookShelf,
    carpetRunner,
    leatherBoot,
    crispShirt,
    brushedBrass,
    ironMetal,
    potionGlass,
    waxCandle,
    porcelainGlaze,
    corkStopper,
    agedParchment,
    contactShadow,
    botanicalLeaf,
    tentaculaFlesh,
    terracottaPot,
    pottingSoil,
    potionsChalkboard,
    washroomTile,
    chromeMetal,
    washroomWater,
    leadedFrostedGlass,
    water,
    forestCanopy,
    pumpkin,
    parchment,
    runeStone,
    glassRoof,
    underwaterGlass,
    restrictedGlow,
    pensieveLiquid,
    patternRug,
    marbleFloor,
    caveRock,
    caveMoss,
    dampRootBark,
    snowCap,
  );

  return {
    castleStone,
    castleStoneTrim,
    creviceAoStone,
    slateRoof,
    stainedGlass,
    clockDial,
    courtyardCobble,
    interiorStoneFloor,
    terrainSurface,
    oakWood,
    treeBark,
    forestCanopy,
    bookShelf,
    carpetRunner,
    brushedBrass,
    ironMetal,
    potionGlass,
    waxCandle,
    porcelainGlaze,
    corkStopper,
    agedParchment,
    contactShadow,
    botanicalLeaf,
    tentaculaFlesh,
    terracottaPot,
    pottingSoil,
    potionsChalkboard,
    washroomTile,
    chromeMetal,
    washroomWater,
    leadedFrostedGlass,
    water,
    pumpkin,
    parchment,
    runeStone,
    woolRobe,
    leatherBoot,
    crispShirt,
    glassRoof,
    underwaterGlass,
    restrictedGlow,
    pensieveLiquid,
    patternRug,
    marbleFloor,
    caveRock,
    caveMoss,
    dampRootBark,
    snowCap,
    houseColors,
    createScarfTexture,
    createTieMaterial,
    createBannerMaterial,
    createRoomSignMaterial,
    createVillageSignMaterial,
    createPortraitMaterial,
    createLeatherBookMaterial,
    createWoolMaterial,
    createKnitMaterial,
    createSkinMaterial,
    createEyeMaterial,
    createHairMaterial,
    updateWater(elapsed: number) {
      waterUniforms.uTime.value = elapsed;
      waterRippleNormal.offset.set(elapsed * 0.012, elapsed * 0.008);
    },
    dispose() {
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
