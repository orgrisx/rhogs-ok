import * as THREE from 'three';
import {
  FLOOR_2_Y,
  FLOOR_3_Y,
  type BoxCollider,
  type CastleFloorNumber,
} from './castleLayout';
import { buildCastle3FloorComplex, type LiftRuntimeState } from './castleRooms';
import { buildHumanoidRig, updateHumanoidBlinkAndBreathing } from './characterRig';
import type { IngredientId, SpellId } from '../types/game';
import type { WizardingMaterialLibrary } from './materials';
import { buildChamberOfSecrets } from './chamberOfSecrets';
import { buildSecretPassage, type TunnelActionKind } from './secretPassage';
import { WATER_LEVEL, groundHeightAt } from './terrain';
import { buildForbiddenForest } from './forestBuilder';

export interface WorldCollider {
  x: number;
  z: number;
  radius: number;
  minY?: number;
  maxY?: number;
}

export interface InteractiveProp {
  id: string;
  kind:
    | 'brazier'
    | 'monolith'
    | 'chest'
    | 'target'
    | 'wraith'
    | 'runestone'
    | 'cauldron'
    | 'enchant_table'
    | 'plant'
    | 'faucet'
    | 'stall_door'
    | 'lift_call'
    | 'tunnel_portal'
    | 'parsel_sink'
    | 'chamber_portal'
    | 'basilisk';
  label: string;
  mesh: THREE.Group;
  position: THREE.Vector3;
  baseY: number;
  radius: number;
  activated: boolean;
  hoverVelocity: number;
  flameMesh?: THREE.Mesh;
  lidMesh?: THREE.Mesh;
  light?: THREE.PointLight;
  wraithPhase?: number;
  ingredientId?: IngredientId;
  plantName?: string;
  cooldownTimer?: number;
  crownMesh?: THREE.Object3D;
  streamMesh?: THREE.Object3D;
  doorPivot?: THREE.Object3D;
  liftFloor?: CastleFloorNumber;
  tunnelAction?: TunnelActionKind;
}

export interface WorldBuildResult {
  root: THREE.Group;
  colliders: WorldCollider[];
  boxColliders: BoxCollider[];
  interactives: InteractiveProp[];
  setMasterCauldronState: (liquidHex: number, bubblingBoost?: number) => void;
  getMasterCauldronPos: () => THREE.Vector3;
  requestLiftFloor: (floor: CastleFloorNumber) => boolean;
  getLiftState: () => LiftRuntimeState;
  getDynamicLiftBoxColliders: () => BoxCollider[];
  triggerWashroomSnakeSink: () => boolean;
  isWashroomSinkOpen: () => boolean;
  getWashroomSinkOpenProgress: () => number;
  onBasiliskSpellHit: (spell: SpellId) => string;
  update: (elapsed: number, dt: number, playerPos?: THREE.Vector3) => void;
}

function createGothicArchGeometry(width: number, height: number, depth: number): THREE.ExtrudeGeometry {
  const hw = width * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(-hw, height);
  shape.lineTo(hw, height);
  shape.lineTo(hw, 0);
  shape.lineTo(hw * 0.66, 0);
  shape.lineTo(hw * 0.66, height * 0.58);
  shape.quadraticCurveTo(hw * 0.64, height * 0.84, 0, height * 0.9);
  shape.quadraticCurveTo(-hw * 0.64, height * 0.84, -hw * 0.66, height * 0.58);
  shape.lineTo(-hw * 0.66, 0);
  shape.closePath();

  return new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
}

function makeGargoyle(mats: WizardingMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.42, 1.15), mats.creviceAoStone);
  base.position.y = 0.21;
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.78, 0.72), mats.castleStoneTrim);
  torso.position.set(0, 0.72, 0.08);
  torso.rotation.x = 0.28;
  const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), mats.castleStoneTrim);
  head.position.set(0, 1.18, 0.36);
  const wingGeo = new THREE.ConeGeometry(0.45, 1.05, 4);
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(wingGeo, mats.castleStone);
    wing.position.set(side * 0.42, 0.96, -0.2);
    wing.rotation.z = side * -0.58;
    wing.rotation.x = -0.35;
    g.add(wing);

    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34, 5), mats.castleStoneTrim);
    horn.position.set(side * 0.16, 1.44, 0.34);
    horn.rotation.z = side * -0.32;
    g.add(horn);
  }
  g.add(base, torso, head);
  return g;
}

function makeTower(
  mats: WizardingMaterialLibrary,
  radius: number,
  height: number,
  spireHeight: number,
  withWindows = true,
): THREE.Group {
  const g = new THREE.Group();

  // 1. Stepped chamfered stone plinth base + crevice AO collar
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.12, radius * 1.28, 2.0, 16),
    mats.castleStoneTrim,
  );
  plinth.position.y = 1.0;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  g.add(plinth);

  const plinthAo = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.32, radius * 1.36, 0.28, 16),
    mats.creviceAoStone,
  );
  plinthAo.position.y = 0.14;
  g.add(plinthAo);

  // 2. Main stone shaft
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius * 1.06, height, 20),
    mats.castleStone,
  );
  shaft.position.y = 2.0 + height * 0.5;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  g.add(shaft);

  // 2b. Vertical Gothic stone buttress ribs + molded mid-shaft stringcourse belt
  const buttressCount = radius >= 4.0 ? 8 : 4;
  const buttressH = height * 0.72;
  const buttressGeo = new THREE.BoxGeometry(0.42, buttressH, 0.52);
  const buttressCapGeo = new THREE.ConeGeometry(0.36, 1.1, 4);
  for (let b = 0; b < buttressCount; b++) {
    const a = (b / buttressCount) * Math.PI * 2 + Math.PI / 8;
    const bx = Math.sin(a) * (radius * 1.03);
    const bz = Math.cos(a) * (radius * 1.03);
    const rib = new THREE.Mesh(buttressGeo, mats.castleStoneTrim);
    rib.position.set(bx, 2.0 + buttressH * 0.5, bz);
    rib.rotation.y = a;
    rib.castShadow = true;
    rib.receiveShadow = true;
    g.add(rib);

    const cap = new THREE.Mesh(buttressCapGeo, mats.castleStoneTrim);
    cap.position.set(bx, 2.0 + buttressH + 0.52, bz);
    cap.rotation.y = a + Math.PI / 4;
    g.add(cap);
  }

  const beltRing = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.09, radius * 1.09, 0.34, 20),
    mats.castleStoneTrim,
  );
  beltRing.position.y = 2.0 + height * 0.52;
  g.add(beltRing);

  // 3. Corbelled cornice collar + crenellated stone battlements
  const cornice = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.2, radius * 1.03, 1.25, 20),
    mats.castleStoneTrim,
  );
  cornice.position.y = 2.0 + height + 0.4;
  cornice.castShadow = true;
  g.add(cornice);

  const merlonCount = radius >= 4.0 ? 12 : 8;
  const merlonGeo = new THREE.BoxGeometry(0.72, 0.85, 0.42);
  for (let m = 0; m < merlonCount; m++) {
    const a = (m / merlonCount) * Math.PI * 2;
    const merlon = new THREE.Mesh(merlonGeo, mats.castleStoneTrim);
    merlon.position.set(
      Math.sin(a) * (radius * 1.14),
      2.0 + height + 1.38,
      Math.cos(a) * (radius * 1.14),
    );
    merlon.rotation.y = a;
    merlon.castShadow = true;
    g.add(merlon);
  }

  // 4. Corner turret pinnacles around high towers
  if (radius >= 3.4) {
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      const pinBase = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.44, 1.4, 8), mats.castleStoneTrim);
      pinBase.position.set(
        Math.cos(a) * radius * 1.1,
        2.0 + height + 1.3,
        Math.sin(a) * radius * 1.1,
      );
      const pin = new THREE.Mesh(new THREE.ConeGeometry(0.48, 2.9, 8), mats.slateRoof);
      pin.position.set(
        Math.cos(a) * radius * 1.1,
        2.0 + height + 3.4,
        Math.sin(a) * radius * 1.1,
      );
      g.add(pinBase, pin);
    }
  }

  // 5. Steep conical slate roof spire
  const spire = new THREE.Mesh(
    new THREE.ConeGeometry(radius * 1.22, spireHeight, 20),
    mats.slateRoof,
  );
  spire.position.y = 2.0 + height + 0.9 + spireHeight * 0.5;
  spire.castShadow = true;
  g.add(spire);

  // 6. Ornate brass finial
  const finial = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.14, 1.8, 8),
    mats.brushedBrass,
  );
  finial.position.y = 2.0 + height + 0.9 + spireHeight + 0.8;
  const finialOrb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), mats.brushedBrass);
  finialOrb.position.y = 2.0 + height + 0.9 + spireHeight + 0.35;
  g.add(finial, finialOrb);

  // 7. Recessed stone-framed Gothic lancet windows + arrow-slit embrasures
  if (withWindows) {
    const winW = radius * 0.32;
    const winH = Math.min(2.85, height * 0.24);
    const paneGeo = new THREE.PlaneGeometry(winW, winH);
    const jambGeo = new THREE.BoxGeometry(0.16, winH + 0.2, 0.28);
    const sillGeo = new THREE.BoxGeometry(winW + 0.42, 0.18, 0.34);
    const mullionGeo = new THREE.BoxGeometry(0.09, winH, 0.14);
    const slitMat = new THREE.MeshStandardMaterial({
      color: 0x090b10,
      roughness: 0.9,
      metalness: 0.15,
    });
    const slitGeo = new THREE.BoxGeometry(0.24, 1.85, 0.24);
    const crossSlitGeo = new THREE.BoxGeometry(0.7, 0.18, 0.24);

    const levels = height > 18 ? [0.44, 0.74] : [0.6];
    for (const lv of levels) {
      for (let i = 0; i < 4; i++) {
        const angle = (i * Math.PI) / 2;
        const winGroup = new THREE.Group();
        const pane = new THREE.Mesh(paneGeo, mats.stainedGlass);
        pane.position.z = 0.04;
        const leftJamb = new THREE.Mesh(jambGeo, mats.castleStoneTrim);
        leftJamb.position.set(-winW * 0.5 - 0.06, 0, 0.08);
        const rightJamb = new THREE.Mesh(jambGeo, mats.castleStoneTrim);
        rightJamb.position.set(winW * 0.5 + 0.06, 0, 0.08);
        const sill = new THREE.Mesh(sillGeo, mats.castleStoneTrim);
        sill.position.set(0, -winH * 0.5 - 0.08, 0.1);
        const hood = new THREE.Mesh(
          new THREE.ConeGeometry(winW * 0.66, 0.55, 4),
          mats.castleStoneTrim,
        );
        hood.rotation.y = Math.PI / 4;
        hood.scale.set(1, 1, 0.35);
        hood.position.set(0, winH * 0.5 + 0.22, 0.08);
        const mullion = new THREE.Mesh(mullionGeo, mats.castleStoneTrim);
        mullion.position.z = 0.08;
        winGroup.add(pane, leftJamb, rightJamb, sill, hood, mullion);
        winGroup.position.set(
          Math.sin(angle) * (radius * 1.01),
          2.0 + height * lv,
          Math.cos(angle) * (radius * 1.01),
        );
        winGroup.rotation.y = angle;
        g.add(winGroup);
      }
    }

    if (height >= 18) {
      for (const lv of [0.22, 0.58]) {
        for (let i = 0; i < 4; i++) {
          const angle = (i * Math.PI) / 2 + Math.PI / 4;
          const slitGroup = new THREE.Group();
          const v = new THREE.Mesh(slitGeo, slitMat);
          const h = new THREE.Mesh(crossSlitGeo, slitMat);
          h.position.y = 0.25;
          slitGroup.add(v, h);
          slitGroup.position.set(
            Math.sin(angle) * (radius * 1.02),
            2.0 + height * lv,
            Math.cos(angle) * (radius * 1.02),
          );
          slitGroup.rotation.y = angle;
          g.add(slitGroup);
        }
      }
    }
  }

  return g;
}

interface WallTorchEntry {
  flame: THREE.Mesh;
  light: THREE.PointLight | null;
  phase: number;
}

function makeWallBrazier(
  mats: WizardingMaterialLibrary,
  withLight: boolean,
  phase: number,
): { group: THREE.Group; entry: WallTorchEntry } {
  const g = new THREE.Group();

  const wallPlate = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.2, 0.16), mats.ironMetal);
  wallPlate.position.set(0, -0.35, 0.08);
  g.add(wallPlate);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 1.25), mats.ironMetal);
  arm.position.set(0, 0.0, 0.65);
  arm.rotation.x = -0.18;
  g.add(arm);

  const scrollBrace = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.06, 6, 12, Math.PI * 0.85),
    mats.ironMetal,
  );
  scrollBrace.rotation.y = Math.PI / 2;
  scrollBrace.position.set(0, -0.45, 0.45);
  g.add(scrollBrace);

  const basket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.36, 0.65, 10, 1, true),
    mats.ironMetal,
  );
  basket.position.set(0, 0.38, 1.18);
  g.add(basket);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.055, 6, 14), mats.ironMetal);
  rim.rotation.x = Math.PI / 2;
  rim.position.set(0, 0.7, 1.18);
  g.add(rim);

  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xff922b,
    emissive: 0xff5a00,
    emissiveIntensity: 2.1,
    roughness: 0.35,
  });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.45, 9), flameMat);
  flame.position.set(0, 1.24, 1.18);
  g.add(flame);

  let light: THREE.PointLight | null = null;
  if (withLight) {
    light = new THREE.PointLight(0xff8c33, 14, 22, 1.55);
    light.position.set(0, 1.5, 1.5);
    g.add(light);
  }

  return { group: g, entry: { flame, light, phase } };
}

export function buildHogwartsWorld(
  mats: WizardingMaterialLibrary,
  isSoftwareGl: boolean,
): WorldBuildResult {
  const root = new THREE.Group();
  const colliders: WorldCollider[] = [];
  const interactives: InteractiveProp[] = [];
  const wallTorches: WallTorchEntry[] = [];

  // -------------------------------------------------------------------------
  // 1. CONTINUOUS HIGHLAND TERRAIN MESH (350m x 350m, natural mountain ring)
  // -------------------------------------------------------------------------
  const terrainSize = 350;
  const segs = 128;
  const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, segs, segs);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const cGrass = new THREE.Color(0x2f4931);
  const cMoss = new THREE.Color(0x1e3022);
  const cLoam = new THREE.Color(0x1b1713);
  const cHeather = new THREE.Color(0x2b252c);
  const cRock = new THREE.Color(0x3a404c);
  const cShoreSlate = new THREE.Color(0x262b32);
  const cFrost = new THREE.Color(0x7c8e9e);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const vy = groundHeightAt(vx, vz);
    posAttr.setY(i, vy);

    if (vy < WATER_LEVEL + 0.65) {
      tmpColor.copy(cShoreSlate);
    } else if (vy > 6.2) {
      const t = Math.min(1, (vy - 6.2) / 14.5);
      tmpColor.copy(cHeather).lerp(cRock, t);
    } else if (vx < -34 && vz < 44) {
      // Rich loamy Forbidden Forest floor (moss, humus & dark pine needle duff)
      const forestMix = 0.5 + 0.5 * Math.sin(vx * 0.14 + vz * 0.12);
      const patchMix = 0.5 + 0.5 * Math.cos(vx * 0.23 - vz * 0.19);
      tmpColor.copy(cLoam).lerp(cMoss, forestMix * 0.65).lerp(cHeather, patchMix * 0.22);
    } else {
      const mix = 0.5 + 0.5 * Math.sin(vx * 0.08 + vz * 0.06);
      tmpColor.copy(cGrass).lerp(cMoss, mix * 0.55);
    }

    const hogsSnowDist = Math.hypot((vx - 63) / 30, (vz - 81) / 26);
    if (hogsSnowDist < 1.15 && vy > WATER_LEVEL + 0.6) {
      const snowMix = Math.max(0, 1 - hogsSnowDist / 1.15) * 0.72;
      tmpColor.lerp(cFrost, snowMix);
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMesh = new THREE.Mesh(terrainGeo, mats.terrainSurface);
  terrainMesh.receiveShadow = true;
  root.add(terrainMesh);

  // -------------------------------------------------------------------------
  // 2. THE BLACK LAKE (Dark moody Highland loch water + Boathouse)
  // -------------------------------------------------------------------------
  const lakeGeo = new THREE.PlaneGeometry(176, 140, 72, 72);
  const lakeMesh = new THREE.Mesh(lakeGeo, mats.water);
  lakeMesh.rotation.x = -Math.PI / 2;
  lakeMesh.position.set(-18, WATER_LEVEL, 112);
  lakeMesh.receiveShadow = true;
  root.add(lakeMesh);

  const boathouse = new THREE.Group();
  const dockY = WATER_LEVEL + 0.65;
  const dockDeck = new THREE.Mesh(new THREE.BoxGeometry(9, 0.35, 14), mats.oakWood);
  dockDeck.position.set(0, dockY, 0);
  dockDeck.castShadow = true;
  dockDeck.receiveShadow = true;
  boathouse.add(dockDeck);

  for (const px of [-4, 4]) {
    for (const pz of [-5.5, 0, 5.5]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 3.2, 8), mats.oakWood);
      post.position.set(px, dockY - 0.5, pz);
      boathouse.add(post);
    }
  }
  const boatPavilion = new THREE.Mesh(new THREE.ConeGeometry(5.6, 3.2, 4), mats.slateRoof);
  boatPavilion.rotation.y = Math.PI / 4;
  boatPavilion.position.set(0, dockY + 4.0, 2);
  boatPavilion.castShadow = true;
  boathouse.add(boatPavilion);

  const boatLantern = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 10, 10),
    new THREE.MeshStandardMaterial({
      color: 0xffd27d,
      emissive: 0xffa733,
      emissiveIntensity: 2.2,
    }),
  );
  boatLantern.position.set(0, dockY + 2.5, -5.8);
  boathouse.add(boatLantern);
  boathouse.position.set(-14, 0, 79);
  root.add(boathouse);

  // -------------------------------------------------------------------------
  // 3. MODERN HOGWARTS CASTLE, GREAT HALL, CLASSROOMS & GRAND LIBRARY
  // -------------------------------------------------------------------------
  const castleGroup = new THREE.Group();
  const castleY = groundHeightAt(0, 0);

  // Expansive Rain-Dampened Cobblestone Viaduct Courtyard Floor
  const courtFloor = new THREE.Mesh(new THREE.BoxGeometry(72, 0.35, 36), mats.courtyardCobble);
  courtFloor.position.set(0, castleY + 0.14, 25);
  courtFloor.receiveShadow = true;
  castleGroup.add(courtFloor);

  // Carved Stone Balustrade railing along South edge of Viaduct Courtyard
  for (let bx = -32; bx <= 32; bx += 2.6) {
    if (Math.abs(bx) < 5.2) continue;
    const baluster = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 1.15, 8), mats.castleStoneTrim);
    baluster.position.set(bx, castleY + 0.85, 42.2);
    baluster.castShadow = true;
    castleGroup.add(baluster);
  }
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(27.5, 0.26, 0.55), mats.castleStoneTrim);
    rail.position.set(side * 19.2, castleY + 1.48, 42.2);
    rail.castShadow = true;
    castleGroup.add(rail);
  }

  // Grand Viaduct Entrance Bridge leading South from Courtyard (z=42..68)
  const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.55, 26), mats.courtyardCobble);
  bridgeDeck.position.set(0, castleY + 0.02, 55);
  bridgeDeck.receiveShadow = true;
  bridgeDeck.castShadow = true;
  castleGroup.add(bridgeDeck);
  for (const side of [-1, 1]) {
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.15, 26), mats.castleStoneTrim);
    parapet.position.set(side * 5.0, castleY + 0.8, 55);
    parapet.castShadow = true;
    castleGroup.add(parapet);
    for (let bz = 44; bz <= 66; bz += 7) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.6, 1.1), mats.castleStoneTrim);
      pier.position.set(side * 5.0, castleY - 0.5, bz);
      castleGroup.add(pier);
      const capOrb = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 10, 10),
        new THREE.MeshStandardMaterial({
          color: 0xffd27d,
          emissive: 0xff9a2e,
          emissiveIntensity: 1.6,
        }),
      );
      capOrb.position.set(side * 5.0, castleY + 1.65, bz);
      castleGroup.add(capOrb);
    }
  }

  // Outer Gothic Pointed-Arch Cloister Colonnades with Ribbed Vaulting & Corner AO Plinths (x = ±34.5)
  const archGeo = createGothicArchGeometry(5.0, 7.6, 1.8);
  for (const sideX of [-34.5, 34.5]) {
    const aoSkirt = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.36, 30), mats.creviceAoStone);
    aoSkirt.position.set(sideX, castleY + 0.36, 22);
    castleGroup.add(aoSkirt);

    for (let az = 12; az <= 32; az += 6) {
      const arch = new THREE.Mesh(archGeo, mats.castleStone);
      arch.rotation.y = Math.PI / 2;
      arch.position.set(sideX - 0.9, castleY + 0.28, az + 2.5);
      arch.castShadow = true;
      arch.receiveShadow = true;
      castleGroup.add(arch);

      const vaultRib = new THREE.Mesh(
        new THREE.TorusGeometry(2.15, 0.14, 6, 14, Math.PI),
        mats.castleStoneTrim,
      );
      vaultRib.rotation.y = Math.PI / 2;
      vaultRib.position.set(sideX, castleY + 5.7, az);
      castleGroup.add(vaultRib);
    }
    const eave = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 28), mats.slateRoof);
    eave.position.set(sideX, castleY + 8.3, 22);
    eave.castShadow = true;
    castleGroup.add(eave);

    // Corner Carved Stone Gargoyles perched on Cloister ends
    const garg = makeGargoyle(mats);
    garg.position.set(sideX + (sideX > 0 ? -0.9 : 0.9), castleY + 8.5, 35.2);
    garg.rotation.y = sideX > 0 ? -0.45 : 0.45;
    castleGroup.add(garg);
  }

  // Gargoyles guarding South Balustrade Entry flanking Viaduct Bridge
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.2, 1.5), mats.castleStoneTrim);
    post.position.set(side * 5.6, castleY + 1.25, 42.2);
    post.castShadow = true;
    const gEntry = makeGargoyle(mats);
    gEntry.position.set(side * 5.6, castleY + 2.35, 42.2);
    gEntry.rotation.y = side * -0.2;
    castleGroup.add(post, gEntry);
  }

  // Carved Ancient Runes etched onto Courtyard Arch Piers
  const wallRuneCoords: Array<[number, number, number]> = [
    [-33.2, castleY + 3.2, 16],
    [33.2, castleY + 3.2, 16],
    [-33.2, castleY + 3.2, 28],
    [33.2, castleY + 3.2, 28],
  ];
  wallRuneCoords.forEach(([rx, ry, rz]) => {
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.35, 0.9), mats.runeStone);
    plaque.position.set(rx, ry, rz);
    castleGroup.add(plaque);
  });

  // Soft Fresnel-Attenuated Volumetric-Style God Rays (Zero hard cone edges!)
  const moonRayMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(0x88b8ff) },
      uStrength: { value: 0.085 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uStrength;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        float fadeY = smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.16, vUv.y);
        float fresnel = pow(abs(dot(normalize(vNormalView), normalize(vViewPos))), 2.1);
        float alpha = fadeY * fresnel * uStrength;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });

  for (const rp of [
    { x: 14, y: castleY + 8.5, z: 16, r: 4.5, h: 19 },
    { x: -14, y: castleY + 8.5, z: 20, r: 4.5, h: 19 },
    { x: 0, y: castleY + 11.0, z: 28, r: 5.2, h: 22 },
  ]) {
    const rayMesh = new THREE.Mesh(new THREE.ConeGeometry(rp.r, rp.h, 16, 1, true), moonRayMat);
    rayMesh.position.set(rp.x, rp.y, rp.z);
    rayMesh.rotation.z = 0.42;
    rayMesh.rotation.x = 0.18;
    castleGroup.add(rayMesh);
  }

  // -------------------------------------------------------------------------
  // EXPANDED 3-FLOOR HOGWARTS CASTLE & ALL 20 WALKABLE CLASSROOMS/ROOMS
  // -------------------------------------------------------------------------
  const castleComplex = buildCastle3FloorComplex(mats, isSoftwareGl, moonRayMat);
  castleGroup.add(castleComplex.group);
  for (const cc of castleComplex.circleColliders) {
    colliders.push(cc);
  }
  const boxColliders: BoxCollider[] = castleComplex.boxColliders;

  // Flanking Outer Bell Towers, Grand Clock Tower (North Spire), & Keep Turrets crowning 5-story Castle
  const leftTower = makeTower(mats, 4.4, 40, 11);
  leftTower.position.set(-55.5, castleY, -12.0);
  castleGroup.add(leftTower);
  colliders.push({ x: -55.5, z: -12.0, radius: 5.0, minY: -0.5, maxY: 60 });

  // Grand Hogwarts Clock Tower crowning North Spire (0, -40.5) facing South Courtyard above 5F roofs
  const clockTower = makeTower(mats, 4.8, 44, 12);
  clockTower.position.set(0, castleY, -40.5);
  const dialFrame = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.28, 24), mats.brushedBrass);
  dialFrame.rotation.x = Math.PI / 2;
  dialFrame.position.set(0, 40.5, 4.7);
  const dialFace = new THREE.Mesh(new THREE.CircleGeometry(2.3, 24), mats.clockDial);
  dialFace.position.set(0, 40.5, 4.86);
  const clockHourHand = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.15, 0.08), mats.ironMetal);
  clockHourHand.geometry.translate(0, 0.44, 0);
  clockHourHand.position.set(0, 40.5, 4.92);
  const clockMinHand = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.65, 0.08), mats.ironMetal);
  clockMinHand.geometry.translate(0, 0.68, 0);
  clockMinHand.position.set(0, 40.5, 4.95);
  clockTower.add(dialFrame, dialFace, clockHourHand, clockMinHand);
  castleGroup.add(clockTower);
  colliders.push({ x: 0, z: -40.5, radius: 5.4, minY: -0.5, maxY: 65 });

  // Courtyard Wall Braziers flanking Grand Entrance & Cloister Piers
  const bracketSpecs: Array<{
    x: number;
    y: number;
    z: number;
    rotY: number;
    withLight: boolean;
  }> = [
    { x: -12.2, y: castleY + 6.4, z: 12.2, rotY: 0.2, withLight: true },
    { x: 12.2, y: castleY + 6.4, z: 12.2, rotY: -0.2, withLight: true },
    { x: -20.5, y: castleY + 5.8, z: 9.6, rotY: 0, withLight: false },
    { x: 20.5, y: castleY + 5.8, z: 9.6, rotY: 0, withLight: false },
    { x: -33.6, y: castleY + 7.8, z: 22.0, rotY: Math.PI / 2, withLight: false },
    { x: 33.6, y: castleY + 7.8, z: 22.0, rotY: -Math.PI / 2, withLight: false },
  ];
  bracketSpecs.forEach((bs, idx) => {
    const { group, entry } = makeWallBrazier(mats, bs.withLight, idx * 1.3);
    group.position.set(bs.x, bs.y, bs.z);
    group.rotation.y = bs.rotY;
    castleGroup.add(group);
    wallTorches.push(entry);
  });

  // High Exterior Celestial Orrery Spire beside 5F Astronomy Observatory
  const astroTower = makeTower(mats, 4.6, 46, 12);
  astroTower.position.set(36.5, castleY, -35.5);
  castleGroup.add(astroTower);
  colliders.push({ x: 36.5, z: -35.5, radius: 5.2, minY: -0.5, maxY: 65 });

  const orreryGroup = new THREE.Group();
  orreryGroup.position.set(36.5, castleY + 51, -35.5);
  const orreryRing1 = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.14, 8, 32), mats.brushedBrass);
  const orreryRing2 = new THREE.Mesh(new THREE.TorusGeometry(3.0, 0.12, 8, 32), mats.brushedBrass);
  orreryRing2.rotation.x = Math.PI / 3;
  const orrerySun = new THREE.Mesh(
    new THREE.SphereGeometry(0.7, 12, 12),
    new THREE.MeshStandardMaterial({
      color: 0xffe49e,
      emissive: 0xffb703,
      emissiveIntensity: 1.5,
    }),
  );
  orreryGroup.add(orreryRing1, orreryRing2, orrerySun);
  castleGroup.add(orreryGroup);

  // Outer East & West Keep Turrets flanking the 5-Story Wings
  const eastKeep = makeTower(mats, 3.6, 36, 10.0);
  eastKeep.position.set(54.5, castleY, 11.5);
  castleGroup.add(eastKeep);
  colliders.push({ x: 54.5, z: 11.5, radius: 4.4, minY: -0.5, maxY: 60 });

  const westKeep = makeTower(mats, 3.6, 36, 10.0);
  westKeep.position.set(-54.5, castleY, 11.5);
  castleGroup.add(westKeep);
  colliders.push({ x: -54.5, z: 11.5, radius: 4.4, minY: -0.5, maxY: 60 });

  // Layered Distant Hogwarts Silhouette (North Ridge Bell Towers, Viaduct Aqueduct & Turrets in Atmospheric Haze)
  const bgCastleSpecs: Array<{ x: number; z: number; r: number; h: number; sh: number }> = [
    { x: -38, z: -48, r: 4.6, h: 30, sh: 12 },
    { x: 0, z: -58, r: 6.2, h: 42, sh: 15 },
    { x: 42, z: -50, r: 4.4, h: 28, sh: 11 },
    { x: -64, z: -58, r: 3.8, h: 24, sh: 9.5 },
    { x: 66, z: -56, r: 3.8, h: 26, sh: 10 },
  ];
  for (const bt of bgCastleSpecs) {
    const bgTower = makeTower(mats, bt.r, bt.h, bt.sh, true);
    bgTower.position.set(bt.x, groundHeightAt(bt.x, bt.z) - 0.8, bt.z);
    castleGroup.add(bgTower);
  }
  const distantAqueduct = new THREE.Group();
  const aqDeck = new THREE.Mesh(new THREE.BoxGeometry(82, 1.4, 3.6), mats.castleStoneTrim);
  aqDeck.position.set(0, 14.5, -52);
  distantAqueduct.add(aqDeck);
  const aqArchGeo = createGothicArchGeometry(10.5, 13.5, 3.2);
  for (let ax = -36; ax <= 36; ax += 12) {
    const aqArch = new THREE.Mesh(aqArchGeo, mats.castleStone);
    aqArch.position.set(ax, 1.0, -53.6);
    distantAqueduct.add(aqArch);
  }
  castleGroup.add(distantAqueduct);

  // Decorative Spiral Turret Staircase hugging the Outer West Keep Tower
  const stepGeo = new THREE.BoxGeometry(1.75, 0.36, 1.05);
  for (let s = 0; s < 28; s++) {
    const angle = s * 0.34;
    const step = new THREE.Mesh(stepGeo, mats.castleStoneTrim);
    step.position.set(
      -54.5 + Math.cos(angle) * 4.35,
      castleY + 0.6 + s * 0.56,
      11.5 + Math.sin(angle) * 4.35,
    );
    step.rotation.y = -angle;
    step.castShadow = true;
    step.receiveShadow = true;
    castleGroup.add(step);
  }

  // Courtyard Central Sculpted Basin Fountain & Armillary Astrolabe Monument
  const fountain = new THREE.Group();
  const fAo = new THREE.Mesh(new THREE.CylinderGeometry(4.35, 4.5, 0.16, 16), mats.creviceAoStone);
  fAo.position.y = 0.08;
  const basinProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(4.05, 0.0),
    new THREE.Vector2(4.05, 0.22),
    new THREE.Vector2(3.75, 0.38),
    new THREE.Vector2(3.72, 0.78),
    new THREE.Vector2(3.92, 0.92),
    new THREE.Vector2(3.68, 1.02),
    new THREE.Vector2(3.32, 0.98),
    new THREE.Vector2(3.26, 0.42),
    new THREE.Vector2(0.85, 0.36),
    new THREE.Vector2(0.0, 0.36),
  ];
  const fBase = new THREE.Mesh(new THREE.LatheGeometry(basinProfile, 16), mats.castleStoneTrim);
  fBase.castShadow = true;
  fBase.receiveShadow = true;
  const fWater = new THREE.Mesh(new THREE.CylinderGeometry(3.25, 3.25, 0.16, 20), mats.water);
  fWater.position.y = 0.76;

  const colProfile = [
    new THREE.Vector2(0.88, 0.36),
    new THREE.Vector2(0.76, 0.85),
    new THREE.Vector2(0.46, 1.15),
    new THREE.Vector2(0.42, 2.45),
    new THREE.Vector2(1.45, 2.75),
    new THREE.Vector2(1.52, 2.95),
    new THREE.Vector2(1.28, 2.98),
    new THREE.Vector2(0.32, 2.76),
    new THREE.Vector2(0.26, 3.65),
    new THREE.Vector2(0.0, 3.68),
  ];
  const fPillar = new THREE.Mesh(new THREE.LatheGeometry(colProfile, 16), mats.castleStone);
  fPillar.castShadow = true;
  fPillar.receiveShadow = true;
  const fUpperWater = new THREE.Mesh(new THREE.CylinderGeometry(1.24, 1.24, 0.08, 16), mats.water);
  fUpperWater.position.y = 2.86;

  const fOrb = new THREE.Mesh(new THREE.SphereGeometry(0.48, 18, 18), mats.brushedBrass);
  fOrb.position.y = 4.25;
  const fRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.045, 8, 28), mats.brushedBrass);
  fRing1.position.y = 4.25;
  fRing1.rotation.set(0.55, 0.35, 0);
  const fRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.038, 8, 24), mats.brushedBrass);
  fRing2.position.y = 4.25;
  fRing2.rotation.set(-0.45, 1.1, 0.4);
  fountain.add(fAo, fBase, fWater, fPillar, fUpperWater, fOrb, fRing1, fRing2);
  fountain.position.set(0, castleY + 0.25, 24);
  castleGroup.add(fountain);
  colliders.push({ x: 0, z: 24, radius: 4.1, minY: -0.5, maxY: 12 });

  // Woven Heraldic Tattered House Banners flanking Great Hall Rose Window (Vertex Cloth Ripple)
  const houseBannerDefs: Array<{ x: number; z: number; house: 'Gryffindor' | 'Hufflepuff' | 'Ravenclaw' | 'Slytherin' }> = [
    { x: -10.2, z: 9.45, house: 'Gryffindor' },
    { x: -6.2, z: 9.45, house: 'Hufflepuff' },
    { x: 6.2, z: 9.45, house: 'Ravenclaw' },
    { x: 10.2, z: 9.45, house: 'Slytherin' },
  ];
  const bannerMeshes: THREE.Mesh[] = [];
  for (const bd of houseBannerDefs) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.9, 6), mats.brushedBrass);
    pole.rotation.z = Math.PI / 2;
    pole.position.set(bd.x, castleY + 15.2, bd.z + 0.14);
    castleGroup.add(pole);

    const clothGeo = new THREE.PlaneGeometry(1.55, 4.4, 6, 12);
    const cloth = new THREE.Mesh(clothGeo, mats.createBannerMaterial(bd.house));
    cloth.position.set(bd.x, castleY + 12.9, bd.z + 0.22);
    castleGroup.add(cloth);
    bannerMeshes.push(cloth);
  }

  // Floating Enchanted Candles (Great Hall ceiling & Courtyard)
  const floatingCandles: Array<{ mesh: THREE.Group; baseY: number; phase: number }> = [];
  const candleStickGeo = new THREE.CylinderGeometry(0.06, 0.065, 0.55, 8);
  const candleMat = new THREE.MeshStandardMaterial({ color: 0xf4ecd8, roughness: 0.7 });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
  for (let i = 0; i < 40; i++) {
    const cg = new THREE.Group();
    const stick = new THREE.Mesh(candleStickGeo, candleMat);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), flameMat);
    tip.position.y = 0.34;
    cg.add(stick, tip);
    const insideHall = i < 22;
    const cx = insideHall ? (Math.random() - 0.5) * 18 : (Math.random() - 0.5) * 44;
    const cy = insideHall ? castleY + 8.5 + Math.random() * 5.2 : castleY + 7.2 + Math.random() * 6.5;
    const cz = insideHall ? -10.5 + Math.random() * 17.0 : 14.5 + Math.random() * 18;
    cg.position.set(cx, cy, cz);
    castleGroup.add(cg);
    floatingCandles.push({ mesh: cg, baseY: cy, phase: i * 0.9 });
  }

  // Calibrated Courtyard Entrance Torchlight
  const gateLight = new THREE.PointLight(0xffa940, 16, 32, 1.55);
  gateLight.position.set(0, castleY + 6.5, 13.5);
  castleGroup.add(gateLight);

  root.add(castleGroup);

  // -------------------------------------------------------------------------
  // 4. QUIDDITCH PITCH (East Valley: x = 84, z = 12)
  // -------------------------------------------------------------------------
  const quidGroup = new THREE.Group();
  const qx = 84;
  const qz = 12;
  const qy = groundHeightAt(qx, qz);

  const pitchTurf = new THREE.Mesh(
    new THREE.CylinderGeometry(32, 32, 0.25, 32),
    new THREE.MeshStandardMaterial({ color: 0x1b3d20, roughness: 0.92 }),
  );
  pitchTurf.scale.set(0.75, 1, 1.25);
  pitchTurf.position.set(qx, qy + 0.08, qz);
  pitchTurf.receiveShadow = true;
  quidGroup.add(pitchTurf);

  for (const endZ of [-28, 28]) {
    const hoopSpecs = [
      { ox: -5.5, h: 11 },
      { ox: 0, h: 15.5 },
      { ox: 5.5, h: 11 },
    ];
    for (const hs of hoopSpecs) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, hs.h, 8), mats.brushedBrass);
      pole.position.set(qx + hs.ox, qy + hs.h * 0.5, qz + endZ);
      pole.castShadow = true;
      quidGroup.add(pole);

      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.16, 10, 24), mats.brushedBrass);
      ring.position.set(qx + hs.ox, qy + hs.h + 2.0, qz + endZ);
      quidGroup.add(ring);
    }
  }

  const towerSpots = [
    { ox: -25, oz: -18, col: mats.houseColors.Gryffindor.primary },
    { ox: 25, oz: -18, col: mats.houseColors.Slytherin.primary },
    { ox: -25, oz: 18, col: mats.houseColors.Ravenclaw.primary },
    { ox: 25, oz: 18, col: mats.houseColors.Hufflepuff.primary },
  ];
  for (const ts of towerSpots) {
    const stand = new THREE.Group();
    const canopyClothMat = new THREE.MeshPhysicalMaterial({
      color: ts.col,
      roughness: 0.72,
      sheen: 0.65,
      sheenRoughness: 0.65,
    });
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.8, 6.0), mats.castleStoneTrim);
    plinth.position.y = 0.4;
    const base = new THREE.Mesh(new THREE.BoxGeometry(5.3, 8.6, 5.3), mats.oakWood);
    base.position.y = 5.0;
    base.castShadow = true;
    base.receiveShadow = true;

    // 4 Corner timber support posts & upper viewing gallery collar
    for (const px of [-2.7, 2.7]) {
      for (const pz of [-2.7, 2.7]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.42, 10.2, 0.42), mats.oakWood);
        post.position.set(px, 5.1, pz);
        post.castShadow = true;
        stand.add(post);
      }
    }
    const deckRim = new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.45, 6.1), mats.oakWood);
    deckRim.position.y = 9.4;
    const drape = new THREE.Mesh(new THREE.BoxGeometry(5.65, 1.35, 5.65), canopyClothMat);
    drape.position.y = 8.45;
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(4.5, 4.4, 4), canopyClothMat);
    canopy.rotation.y = Math.PI / 4;
    canopy.position.y = 12.1;
    canopy.castShadow = true;
    const spirePole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 1.8, 6), mats.brushedBrass);
    spirePole.position.y = 14.9;
    stand.add(plinth, base, deckRim, drape, canopy, spirePole);
    stand.position.set(qx + ts.ox, groundHeightAt(qx + ts.ox, qz + ts.oz), qz + ts.oz);
    quidGroup.add(stand);
    colliders.push({ x: qx + ts.ox, z: qz + ts.oz, radius: 3.7, minY: -1.5, maxY: 22 });
  }

  const snitchGroup = new THREE.Group();
  const snitchBody = new THREE.Mesh(
    new THREE.SphereGeometry(0.45, 14, 14),
    new THREE.MeshPhysicalMaterial({
      color: 0xffd700,
      metalness: 0.98,
      roughness: 0.1,
      emissive: 0xffb703,
      emissiveIntensity: 0.95,
    }),
  );
  const wingGeo = new THREE.BoxGeometry(1.4, 0.05, 0.35);
  const wingMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.3 });
  const snitchWingL = new THREE.Mesh(wingGeo, wingMat);
  snitchWingL.position.x = -0.9;
  const snitchWingR = new THREE.Mesh(wingGeo, wingMat);
  snitchWingR.position.x = 0.9;
  snitchGroup.add(snitchBody, snitchWingL, snitchWingR);
  quidGroup.add(snitchGroup);

  root.add(quidGroup);

  // -------------------------------------------------------------------------
  // 5. HAGRID'S STONE GAMEKEEPER HUT & PUMPKIN PATCH (x = -44, z = 30)
  // -------------------------------------------------------------------------
  const hagridGroup = new THREE.Group();
  const hx = -44;
  const hz = 30;
  const hy = groundHeightAt(hx, hz);

  const hutPlinth = new THREE.Mesh(new THREE.CylinderGeometry(5.15, 5.4, 0.7, 8), mats.castleStoneTrim);
  hutPlinth.position.y = 0.35;
  const hutBody = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.95, 4.7, 8), mats.castleStone);
  hutBody.position.y = 2.8;
  hutBody.castShadow = true;
  hutBody.receiveShadow = true;
  const hutRoof = new THREE.Mesh(new THREE.ConeGeometry(5.85, 4.5, 8), mats.slateRoof);
  hutRoof.position.y = 7.25;
  hutRoof.castShadow = true;

  // Heavy dark oak corner timber posts & roof eave collar
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.8, 0.28), mats.oakWood);
    beam.position.set(Math.sin(a) * 4.75, 2.8, Math.cos(a) * 4.75);
    beam.rotation.y = a;
    hagridGroup.add(beam);
  }
  const eaveRing = new THREE.Mesh(new THREE.CylinderGeometry(5.15, 5.25, 0.32, 8), mats.oakWood);
  eaveRing.position.y = 5.15;
  hagridGroup.add(eaveRing);

  const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.15, 4.2, 1.15), mats.castleStoneTrim);
  chimney.position.set(2.3, 6.8, -1.2);
  chimney.castShadow = true;
  const chimneyPot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.75, 8), mats.castleStoneTrim);
  chimneyPot.position.set(2.3, 9.25, -1.2);

  // Recessed mullioned cottage windows (Front-right & Front-left)
  for (const [wx, wz, rot] of [
    [2.1, 4.15, 0.45],
    [-2.1, 4.15, -0.45],
  ] as Array<[number, number, number]>) {
    const winGrp = new THREE.Group();
    const wFrame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.65, 0.28), mats.oakWood);
    const wGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.35), mats.stainedGlass);
    wGlass.position.z = 0.15;
    const wMullion = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.38, 0.08), mats.oakWood);
    wMullion.position.z = 0.17;
    const wTransom = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.08, 0.08), mats.oakWood);
    wTransom.position.z = 0.17;
    winGrp.add(wFrame, wGlass, wMullion, wTransom);
    winGrp.position.set(wx, 2.75, wz);
    winGrp.rotation.y = rot;
    hagridGroup.add(winGrp);
  }

  // Arched Oak Door + Iron Straps + Porch Lantern
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.05, 3.25, 0.36), mats.castleStoneTrim);
  doorFrame.position.set(0, 1.85, 4.6);
  const hutDoor = new THREE.Mesh(new THREE.BoxGeometry(1.65, 2.95, 0.25), mats.oakWood);
  hutDoor.position.set(0, 1.75, 4.74);
  const doorStrap = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.12, 0.08), mats.ironMetal);
  doorStrap.position.set(0, 2.25, 4.89);
  const doorStrap2 = doorStrap.clone();
  doorStrap2.position.y = 1.25;
  const porchLamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xffd27d, emissive: 0xff922b, emissiveIntensity: 2.1 }),
  );
  porchLamp.position.set(1.2, 3.1, 4.9);
  const porchLight = new THREE.PointLight(0xff9a3c, 11, 16, 1.6);
  porchLight.position.set(1.2, 3.1, 5.2);

  hagridGroup.add(
    hutPlinth,
    hutBody,
    hutRoof,
    chimney,
    chimneyPot,
    doorFrame,
    hutDoor,
    doorStrap,
    doorStrap2,
    porchLamp,
    porchLight,
  );
  hagridGroup.position.set(hx, hy, hz);
  root.add(hagridGroup);
  colliders.push({ x: hx, z: hz, radius: 5.4, minY: -1.0, maxY: 14 });

  const stemMat = new THREE.MeshStandardMaterial({ color: 0x3b4d25, roughness: 0.9 });
  for (let i = 0; i < 6; i++) {
    const px = hx + 6.5 + (i % 3) * 1.9;
    const pz = hz + 2.5 + Math.floor(i / 3) * 2.1;
    const py = groundHeightAt(px, pz);
    const pGrp = new THREE.Group();
    const pMesh = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 10), mats.pumpkin);
    pMesh.scale.set(1.16, 0.8, 1.16);
    pMesh.castShadow = true;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 0.34, 6), stemMat);
    stem.position.y = 0.52;
    stem.rotation.z = 0.18;
    pGrp.add(pMesh, stem);
    pGrp.position.set(px, py + 0.44, pz);
    root.add(pGrp);
  }

  // -------------------------------------------------------------------------
  // 6. WALKABLE HOGSMEADE VILLAGE (High Street, Three Broomsticks, Honeydukes & Shops)
  // -------------------------------------------------------------------------
  const hogsGroup = new THREE.Group();
  const hogsBaseY = groundHeightAt(62, 78);

  // Snow-dusted cobblestone High Street & Plaza slabs
  for (const [rx, rz, rw, rd, rotY] of [
    [52, 75.5, 22, 8.2, -0.14],
    [66, 80.5, 19, 9.4, -0.2],
    [69.5, 86.2, 8.5, 6.2, 0],
    [40, 72.5, 11, 5.4, -0.35],
  ] as Array<[number, number, number, number, number]>) {
    const cobbleSlab = new THREE.Mesh(
      new THREE.BoxGeometry(rw, 0.18, rd),
      mats.courtyardCobble,
    );
    cobbleSlab.position.set(rx, groundHeightAt(rx, rz) + 0.03, rz);
    cobbleSlab.rotation.y = rotY;
    cobbleSlab.receiveShadow = true;
    hogsGroup.add(cobbleSlab);
  }

  const lanternBulbMat = new THREE.MeshStandardMaterial({
    color: 0xffd78a,
    emissive: 0xff9a34,
    emissiveIntensity: 2.1,
    roughness: 0.2,
  });

  const buildVillageCottage = (opts: {
    x: number;
    z: number;
    w: number;
    d: number;
    h: number;
    rotY: number;
    wallMat: THREE.Material;
    signTitle: string;
    signSub: string;
    signBg: string;
    signAccent: string;
    withLight?: boolean;
    withAwning?: boolean;
    withBarrels?: boolean;
  }) => {
    const cg = new THREE.Group();
    const cy = groundHeightAt(opts.x, opts.z);

    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(opts.w + 0.45, 0.55, opts.d + 0.45),
      mats.creviceAoStone,
    );
    plinth.position.y = 0.26;
    const body = new THREE.Mesh(new THREE.BoxGeometry(opts.w, opts.h, opts.d), opts.wallMat);
    body.position.y = 0.5 + opts.h * 0.5;
    body.castShadow = !isSoftwareGl;
    body.receiveShadow = true;

    // Tudor corner timbers & horizontal bressummer beam
    for (const tx of [-opts.w * 0.49, opts.w * 0.49]) {
      for (const tz of [-opts.d * 0.49, opts.d * 0.49]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, opts.h + 0.1, 0.24), mats.oakWood);
        post.position.set(tx, 0.5 + opts.h * 0.5, tz);
        cg.add(post);
      }
    }
    const crossBeam = new THREE.Mesh(
      new THREE.BoxGeometry(opts.w + 0.22, 0.24, opts.d + 0.22),
      mats.oakWood,
    );
    crossBeam.position.y = 0.5 + opts.h * 0.64;

    // Crooked pitched gable roof + winter snow drift cap
    const rShape = new THREE.Shape();
    const rw = opts.w * 0.58;
    const rh = 2.95;
    rShape.moveTo(-rw, 0);
    rShape.lineTo(rw, 0);
    rShape.lineTo(0.18, rh);
    rShape.closePath();
    const rGeo = new THREE.ExtrudeGeometry(rShape, {
      depth: opts.d + 0.85,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 2,
    });
    rGeo.translate(0, 0, -(opts.d + 0.85) * 0.5);
    const roof = new THREE.Mesh(rGeo, mats.slateRoof);
    roof.position.y = 0.5 + opts.h;
    roof.castShadow = !isSoftwareGl;

    const snowShape = new THREE.Shape();
    snowShape.moveTo(-rw * 0.98, 0.12);
    snowShape.lineTo(0.18, rh + 0.16);
    snowShape.lineTo(rw * 0.98, 0.12);
    snowShape.lineTo(rw * 0.88, 0.02);
    snowShape.lineTo(0.18, rh - 0.04);
    snowShape.lineTo(-rw * 0.88, 0.02);
    snowShape.closePath();
    const snowGeo = new THREE.ExtrudeGeometry(snowShape, {
      depth: opts.d + 0.92,
      bevelEnabled: false,
    });
    snowGeo.translate(0, 0, -(opts.d + 0.92) * 0.5);
    const snowRoof = new THREE.Mesh(snowGeo, mats.snowCap);
    snowRoof.position.y = 0.5 + opts.h + 0.04;

    // Stone chimney & pot
    const chim = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.5, 0.95), mats.castleStoneTrim);
    chim.position.set(-opts.w * 0.28, 0.5 + opts.h + 1.9, -opts.d * 0.2);

    // Recessed Oak Shop Door & Glowing Display Windows on front (+Z)
    const frontZ = opts.d * 0.5;
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.38, 2.45, 0.2), mats.oakWood);
    door.position.set(-opts.w * 0.22, 1.55, frontZ + 0.04);
    const doorStep = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.25, 0.65), mats.castleStoneTrim);
    doorStep.position.set(-opts.w * 0.22, 0.14, frontZ + 0.28);

    const winW = Math.min(2.6, opts.w * 0.34);
    const winFrame = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.28, 1.8, 0.22), mats.oakWood);
    winFrame.position.set(opts.w * 0.2, 2.15, frontZ + 0.04);
    const winPane = new THREE.Mesh(new THREE.PlaneGeometry(winW, 1.48), mats.stainedGlass);
    winPane.position.set(opts.w * 0.2, 2.15, frontZ + 0.16);
    const winMull = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.52, 0.08), mats.oakWood);
    winMull.position.set(opts.w * 0.2, 2.15, frontZ + 0.18);

    // Painted Village Shop Signboard + Porch Lantern
    const signMat = mats.createVillageSignMaterial(
      opts.signTitle,
      opts.signSub,
      opts.signBg,
      opts.signAccent,
    );
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.78, 0.12), signMat);
    signBoard.position.set(0, 3.82, frontZ + 0.24);
    const lampGlow = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), lanternBulbMat);
    lampGlow.position.set(-opts.w * 0.22 + 0.95, 2.75, frontZ + 0.38);

    cg.add(
      plinth,
      body,
      crossBeam,
      roof,
      snowRoof,
      chim,
      door,
      doorStep,
      winFrame,
      winPane,
      winMull,
      signBoard,
      lampGlow,
    );

    if (opts.withLight && !isSoftwareGl) {
      const shopLight = new THREE.PointLight(0xffa448, 11.5, 17, 1.55);
      shopLight.position.set(0, 2.9, frontZ + 1.4);
      cg.add(shopLight);
    }

    if (opts.withAwning) {
      const awningMat = new THREE.MeshStandardMaterial({
        color: 0x9d2b57,
        roughness: 0.78,
      });
      const awning = new THREE.Mesh(new THREE.BoxGeometry(opts.w * 0.86, 0.14, 1.35), awningMat);
      awning.position.set(0, 3.15, frontZ + 0.62);
      awning.rotation.x = 0.34;
      const snowEdge = new THREE.Mesh(new THREE.BoxGeometry(opts.w * 0.84, 0.09, 0.85), mats.snowCap);
      snowEdge.position.set(0, 3.24, frontZ + 0.56);
      snowEdge.rotation.x = 0.34;
      cg.add(awning, snowEdge);

      // Glowing Candy Jar Props visible inside Honeydukes shopfront window
      const jarColors = [0xf472b6, 0x34d399, 0xfbbf24, 0x60a5fa];
      for (let j = 0; j < 4; j++) {
        const jar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.15, 0.36, 10),
          new THREE.MeshStandardMaterial({
            color: jarColors[j],
            emissive: jarColors[j],
            emissiveIntensity: 0.55,
            roughness: 0.18,
          }),
        );
        jar.position.set(opts.w * 0.2 - 0.65 + j * 0.42, 1.58, frontZ + 0.22);
        cg.add(jar);
      }
    }

    if (opts.withBarrels) {
      for (let b = 0; b < 3; b++) {
        const barrel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.34, 0.38, 0.82, 12),
          mats.oakWood,
        );
        barrel.position.set(-opts.w * 0.42 + b * 0.82, 0.42, frontZ + 0.58);
        const hoop = new THREE.Mesh(
          new THREE.TorusGeometry(0.36, 0.03, 6, 14),
          mats.ironMetal,
        );
        hoop.rotation.x = Math.PI / 2;
        hoop.position.set(-opts.w * 0.42 + b * 0.82, 0.56, frontZ + 0.58);
        cg.add(barrel, hoop);
      }
    }

    cg.position.set(opts.x, cy, opts.z);
    cg.rotation.y = opts.rotY;
    hogsGroup.add(cg);
  };

  // 1. The Three Broomsticks Inn (North-West of High Street)
  buildVillageCottage({
    x: 50.0,
    z: 68.0,
    w: 9.2,
    d: 6.2,
    h: 4.8,
    rotY: 0.0,
    wallMat: mats.castleStone,
    signTitle: 'THE THREE BROOMSTICKS',
    signSub: 'Finest Oak-Matured Butterbeer',
    signBg: '#23130e',
    signAccent: '#e6be6c',
    withLight: true,
    withBarrels: true,
  });
  boxColliders.push({ minX: 45.2, maxX: 54.8, minZ: 64.7, maxZ: 71.4, minY: 0, maxY: 8.5 });

  // 2. Zonko's Joke Shop (North-Center)
  buildVillageCottage({
    x: 62.5,
    z: 66.5,
    w: 7.2,
    d: 5.6,
    h: 4.5,
    rotY: 0.0,
    wallMat: mats.castleStoneTrim,
    signTitle: "ZONKO'S JOKE SHOP",
    signSub: 'Stink Pellets & Nose-Biting Teacups',
    signBg: '#281024',
    signAccent: '#f59e0b',
    withLight: false,
  });
  boxColliders.push({ minX: 58.7, maxX: 66.3, minZ: 63.5, maxZ: 69.5, minY: 0, maxY: 8.0 });

  // 3. Scrivenshaft's Quill Shop (North-East)
  buildVillageCottage({
    x: 74.5,
    z: 68.5,
    w: 7.0,
    d: 5.6,
    h: 4.4,
    rotY: 0.0,
    wallMat: mats.castleStone,
    signTitle: "SCRIVENSHAFT'S QUILLS",
    signSub: 'Self-Spelling Ink & Parchment',
    signBg: '#121c26',
    signAccent: '#d4af37',
    withLight: false,
  });
  boxColliders.push({ minX: 70.8, maxX: 78.2, minZ: 65.5, maxZ: 71.5, minY: 0, maxY: 8.0 });

  // 4. Honeydukes Sweetshop (East Plaza facing West/South-West, beside Secret Cellar steps)
  buildVillageCottage({
    x: 72.0,
    z: 78.5,
    w: 8.6,
    d: 6.0,
    h: 4.8,
    rotY: -0.35,
    wallMat: mats.castleStoneTrim,
    signTitle: 'HONEYDUKES',
    signSub: 'Chocolate Frogs & Fizzing Whizzbees',
    signBg: '#361327',
    signAccent: '#f9a8d4',
    withLight: true,
    withAwning: true,
  });
  boxColliders.push({ minX: 67.4, maxX: 76.6, minZ: 75.1, maxZ: 81.9, minY: 0, maxY: 8.5 });

  // 5. Gladrags Wizardwear (South-West side of High Street)
  buildVillageCottage({
    x: 47.0,
    z: 85.0,
    w: 7.0,
    d: 5.6,
    h: 4.4,
    rotY: Math.PI,
    wallMat: mats.castleStone,
    signTitle: 'GLADRAGS WIZARDWEAR',
    signSub: 'Enchanted Robes & Velvet Cloaks',
    signBg: '#18142b',
    signAccent: '#cbd5e1',
    withLight: false,
  });
  boxColliders.push({ minX: 43.3, maxX: 50.7, minZ: 82.0, maxZ: 88.0, minY: 0, maxY: 8.0 });

  // 6. Spintwitches Sporting Needs (South side, clear of Honeydukes cellar stairwell at x=62..69)
  buildVillageCottage({
    x: 56.5,
    z: 89.5,
    w: 6.6,
    d: 5.4,
    h: 4.3,
    rotY: Math.PI,
    wallMat: mats.castleStoneTrim,
    signTitle: 'SPINTWITCHES',
    signSub: 'Broom Polish & Quaffle Wax',
    signBg: '#142419',
    signAccent: '#e2c06d',
    withLight: false,
  });
  boxColliders.push({ minX: 53.0, maxX: 60.0, minZ: 86.6, maxZ: 92.4, minY: 0, maxY: 8.0 });

  // Wrought-Iron Hogsmeade High Street Lantern Posts
  for (const [lx, lz, lit] of [
    [43.5, 74.0, false],
    [57.2, 74.5, true],
    [64.5, 81.8, false],
    [72.5, 86.2, false],
  ] as Array<[number, number, boolean]>) {
    const ly = groundHeightAt(lx, lz);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 3.6, 8), mats.ironMetal);
    pole.position.set(lx, ly + 1.8, lz);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.55), mats.ironMetal);
    cap.position.set(lx, ly + 3.65, lz);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 10), lanternBulbMat);
    bulb.position.set(lx, ly + 3.4, lz);
    hogsGroup.add(pole, cap, bulb);
    if (lit) {
      const sl = new THREE.PointLight(0xffac4d, 12.5, 22, 1.5);
      sl.position.set(lx, ly + 3.4, lz);
      hogsGroup.add(sl);
    }
    colliders.push({ x: lx, z: lz, radius: 0.4, minY: -0.5, maxY: 8 });
  }

  // Timber Hogsmeade Village Archway Welcome Sign at West Lane Entrance
  const archX = 41.5;
  const archZ = 73.5;
  const archY = groundHeightAt(archX, archZ);
  for (const sz of [-2.8, 2.8]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.32, 4.4, 0.32), mats.oakWood);
    p.position.set(archX, archY + 2.2, archZ + sz);
    hogsGroup.add(p);
  }
  const archBeam = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 6.2), mats.oakWood);
  archBeam.position.set(archX, archY + 4.2, archZ);
  const welcomeSignMat = mats.createVillageSignMaterial(
    'HOGSMEADE VILLAGE',
    'All-Wizarding Village · Mind the Winter Chill',
    '#1c130d',
    '#e8c468',
  );
  const welcomePlaque = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.9, 3.6), welcomeSignMat);
  welcomePlaque.position.set(archX, archY + 4.65, archZ);
  hogsGroup.add(archBeam, welcomePlaque);

  void hogsBaseY;
  root.add(hogsGroup);

  // -------------------------------------------------------------------------
  // 7. DENSE GNARLED FORBIDDEN FOREST, SHORELINE CRAGS, FUNGI & REEDS
  // -------------------------------------------------------------------------
  buildForbiddenForest(root, colliders, mats, moonRayMat, isSoftwareGl);

  // Black Lake Shoreline Cattail Reeds + Stone Lantern Trail Markers
  const reedMat = new THREE.MeshStandardMaterial({ color: 0x243b22, roughness: 0.9 });
  for (let i = 0; i < 54; i++) {
    const rx = -42 + (i % 18) * 3.2 + Math.sin(i) * 1.1;
    const rz = 68 + Math.floor(i / 18) * 3.4;
    const ry = groundHeightAt(rx, rz);
    if (ry < WATER_LEVEL - 0.65 || ry > WATER_LEVEL + 1.8) continue;
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.048, 1.55 + (i % 3) * 0.25, 5), reedMat);
    stalk.position.set(rx, ry + 0.75, rz);
    stalk.rotation.z = (Math.sin(i * 2.1) * 0.14);
    stalk.rotation.x = (Math.cos(i * 1.7) * 0.1);
    root.add(stalk);
  }

  // Hogwarts Ground Stone Lantern Posts along paths to Hagrid's Hut, Boathouse & Hogsmeade
  const lanternCoords: Array<[number, number]> = [
    [-16, 48],
    [-30, 42],
    [-38, 34],
    [-10, 68],
    [16, 62],
    [34, 68],
    [48, 70],
  ];
  for (const [lx, lz] of lanternCoords) {
    const ly = groundHeightAt(lx, lz);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 3.1, 8), mats.ironMetal);
    post.position.set(lx, ly + 1.55, lz);
    const lanternHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 10, 10),
      new THREE.MeshStandardMaterial({
        color: 0xffd27d,
        emissive: 0xff9a2e,
        emissiveIntensity: 1.45,
      }),
    );
    lanternHead.position.set(lx, ly + 3.2, lz);
    root.add(post, lanternHead);
  }

  // Crimson-Leafed Magical Trees + Glowing Emerald-Cyan Crystal Clusters (West Courtyard Garden)
  const crimsonMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    emissive: 0x450a0a,
    emissiveIntensity: 0.42,
    roughness: 0.78,
  });
  const veinMat = new THREE.MeshStandardMaterial({
    color: 0x5eead4,
    emissive: 0x14b8a6,
    emissiveIntensity: 0.95,
  });
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: 0x6ee7b7,
    emissive: 0x10b981,
    emissiveIntensity: 0.88,
    roughness: 0.24,
    metalness: 0.1,
    transmission: 0.2,
  });

  const crimsonSpots: Array<[number, number, number]> = [
    [-40.5, 24, 1.05],
    [-44.5, 29, 0.94],
    [-41.5, 34, 0.88],
  ];
  for (const [cx, cz, sc] of crimsonSpots) {
    const cg = new THREE.Group();
    const cy = groundHeightAt(cx, cz);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.44, 3.4, 8), mats.treeBark);
    trunk.position.y = 1.7;
    trunk.castShadow = true;
    cg.add(trunk);

    const vein = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.4, 0.56), veinMat);
    vein.position.y = 1.4;
    cg.add(vein);

    for (const [ox, oy, oz, r] of [
      [0, 4.1, 0, 1.55],
      [-0.85, 3.6, 0.5, 1.1],
      [0.85, 3.7, -0.45, 1.15],
      [0.15, 4.9, 0.35, 1.0],
    ]) {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), crimsonMat);
      puff.position.set(ox, oy, oz);
      puff.castShadow = true;
      cg.add(puff);
    }

    cg.scale.setScalar(sc);
    cg.position.set(cx, cy, cz);
    root.add(cg);
    colliders.push({ x: cx, z: cz, radius: 1.2, minY: -0.5, maxY: 12 });
  }

  // Faceted Emerald Crystal Cluster between the crimson trees
  const crystalCluster = new THREE.Group();
  const crY = groundHeightAt(-42.5, 29.0);
  for (const [ox, oz, h, r, tiltX, tiltZ] of [
    [0, 0, 2.35, 0.72, 0.05, -0.04],
    [-0.82, 0.35, 1.55, 0.5, -0.22, 0.25],
    [0.85, -0.25, 1.4, 0.46, 0.18, -0.26],
    [-0.25, -0.78, 1.2, 0.4, -0.24, -0.15],
  ]) {
    const shard = new THREE.Mesh(new THREE.OctahedronGeometry(r, 0), crystalMat);
    shard.scale.set(1, h / (r * 2), 1);
    shard.position.set(ox, h * 0.45, oz);
    shard.rotation.set(tiltX, ox * 1.3, tiltZ);
    crystalCluster.add(shard);
  }
  const crystalLight = new THREE.PointLight(0x34d399, 10, 15, 1.6);
  crystalLight.position.set(0, 1.8, 0);
  crystalCluster.add(crystalLight);
  crystalCluster.position.set(-42.5, crY, 29.0);
  root.add(crystalCluster);

  // Fluttering Magical Fairies / Cornish Wisps orbiting towers & forest
  const fairies: Array<{
    group: THREE.Group;
    wingL: THREE.Mesh;
    wingR: THREE.Mesh;
    center: THREE.Vector3;
    radius: number;
    speed: number;
    phase: number;
  }> = [];
  const fairyBodyMat = new THREE.MeshBasicMaterial({ color: 0x93c5fd });
  const fairyWingMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });
  const fairyAnchors = [
    new THREE.Vector3(-8, castleY + 4.5, 24),
    new THREE.Vector3(10, castleY + 5.0, 20),
    new THREE.Vector3(-42, hy + 3.5, 36),
    new THREE.Vector3(-64, groundHeightAt(-64, -12) + 3.2, -12),
    new THREE.Vector3(-14, WATER_LEVEL + 2.8, 76),
  ];
  fairyAnchors.forEach((anchor, idx) => {
    const fg = new THREE.Group();
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), fairyBodyMat);
    const wL = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.16), fairyWingMat);
    wL.position.x = -0.18;
    const wR = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.16), fairyWingMat);
    wR.position.x = 0.18;
    fg.add(core, wL, wR);
    root.add(fg);
    fairies.push({
      group: fg,
      wingL: wL,
      wingR: wR,
      center: anchor,
      radius: 2.5 + idx * 0.6,
      speed: 0.9 + idx * 0.15,
      phase: idx * 1.4,
    });
  });

  // -------------------------------------------------------------------------
  // 8. LIVING WIZARDING WORLD: BROOM-FLYING STUDENT, DUELLIST & GROUND MIST
  // -------------------------------------------------------------------------
  const skyFlyer = new THREE.Group();
  const skyFlyerRig = buildHumanoidRig(
    {
      id: 'sky-flyer',
      robeColor: 0x132645,
      vestColor: 0x1e3a8a,
      accentColor: 0x94a3b8,
      skinTone: 0xd9a888,
      irisColor: 0x2c6b9e,
      hairColor: 0x2f1f14,
      hairStyle: 'tousled',
      isStudentUniform: true,
      buildScale: 0.94,
    },
    mats,
  );
  skyFlyerRig.root.position.set(0, -0.78, -0.05);
  skyFlyerRig.bodyPivot.rotation.x = 0.24;
  skyFlyerRig.leftLegPivot.rotation.set(0.32, 0, -0.18);
  skyFlyerRig.rightLegPivot.rotation.set(0.32, 0, 0.18);
  skyFlyerRig.leftShinPivot.rotation.x = 0.65;
  skyFlyerRig.rightShinPivot.rotation.x = 0.65;
  skyFlyerRig.leftArmPivot.rotation.set(-0.75, 0, 0.1);
  skyFlyerRig.rightArmPivot.rotation.set(-0.75, 0, -0.1);
  skyFlyerRig.leftForearmPivot.rotation.x = -0.35;
  skyFlyerRig.rightForearmPivot.rotation.x = -0.35;
  skyFlyerRig.capePivot.rotation.x = 0.58;

  const flyerBroom = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.048, 2.55, 10), mats.oakWood);
  flyerBroom.rotation.x = Math.PI / 2;
  const flyerBand = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.12, 10), mats.brushedBrass);
  flyerBand.rotation.x = Math.PI / 2;
  flyerBand.position.z = -1.0;
  const flyerTwigs = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.72, 10), mats.brushedBrass);
  flyerTwigs.rotation.x = -Math.PI / 2;
  flyerTwigs.position.z = -1.45;
  skyFlyer.add(skyFlyerRig.root, flyerBroom, flyerBand, flyerTwigs);
  root.add(skyFlyer);

  // Shimmering stardust wake behind the flying student
  const trailCount = 42;
  const trailPositions = new Float32Array(trailCount * 3);
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
  const flyerTrail = new THREE.Points(
    trailGeo,
    new THREE.PointsMaterial({
      color: 0xa5f3fc,
      size: 0.36,
      transparent: true,
      opacity: 0.75,
    }),
  );
  root.add(flyerTrail);

  // Autonomous spell-casting student near right courtyard firing warm Incendio blasts
  const casterGroup = new THREE.Group();
  const casterPos = new THREE.Vector3(14.5, groundHeightAt(14.5, 26), 26);
  const casterRig = buildHumanoidRig(
    {
      id: 'courtyard-duellist',
      robeColor: 0x151822,
      vestColor: 0x5c181e,
      accentColor: 0xd4af37,
      skinTone: 0xd39f7e,
      irisColor: 0x6b4a2b,
      hairColor: 0x3a2013,
      hairStyle: 'long_wavy',
      isStudentUniform: true,
      withWand: true,
      buildScale: 0.96,
    },
    mats,
  );
  casterGroup.add(casterRig.root);
  casterGroup.position.copy(casterPos);
  casterGroup.rotation.y = -0.35;
  root.add(casterGroup);
  colliders.push({ x: casterPos.x, z: casterPos.z, radius: 0.8, minY: -0.5, maxY: 6 });

  const demoFlameMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float flameWave = 0.55 + 0.45 * sin(vUv.y * 18.0 + uTime * 16.0 + sin(vUv.x * 12.0));
        float taper = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.1, vUv.y);
        vec3 col = mix(vec3(1.0, 0.36, 0.05), vec3(1.3, 0.88, 0.35), vUv.y * flameWave);
        gl_FragColor = vec4(col, taper * (0.45 + 0.5 * flameWave));
      }
    `,
  });
  const demoFlameBolt = new THREE.Mesh(
    new THREE.ConeGeometry(0.32, 3.2, 14, 1, true),
    demoFlameMat,
  );
  demoFlameBolt.rotation.x = Math.PI / 2;
  demoFlameBolt.position.set(0, 0, 1.55);
  casterRig.wandTipAnchor.add(demoFlameBolt);

  // Nocturnal drifting highland mist over Black Lake & Forbidden Forest borders
  const mistCanvas = document.createElement('canvas');
  mistCanvas.width = 64;
  mistCanvas.height = 64;
  const mistCtx = mistCanvas.getContext('2d')!;
  const mistGrad = mistCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  mistGrad.addColorStop(0, 'rgba(175, 205, 245, 0.34)');
  mistGrad.addColorStop(0.5, 'rgba(130, 165, 215, 0.12)');
  mistGrad.addColorStop(1, 'rgba(90, 125, 180, 0)');
  mistCtx.fillStyle = mistGrad;
  mistCtx.fillRect(0, 0, 64, 64);
  const mistTex = new THREE.CanvasTexture(mistCanvas);

  const mistCount = isSoftwareGl ? 85 : 195;
  const mistPositions = new Float32Array(mistCount * 3);
  const mistSeeds = new Float32Array(mistCount);
  for (let i = 0; i < mistCount; i++) {
    const isLakeMist = i % 3 === 0;
    const mx = isLakeMist ? -22 + (Math.random() - 0.5) * 104 : -76 + (Math.random() - 0.5) * 66;
    const mz = isLakeMist ? 96 + (Math.random() - 0.5) * 70 : -14 + (Math.random() - 0.5) * 98;
    const my = Math.max(groundHeightAt(mx, mz), WATER_LEVEL) + 0.45 + Math.random() * 2.1;
    mistPositions[i * 3] = mx;
    mistPositions[i * 3 + 1] = my;
    mistPositions[i * 3 + 2] = mz;
    mistSeeds[i] = Math.random() * Math.PI * 2;
  }
  const mistGeo = new THREE.BufferGeometry();
  mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPositions, 3));
  const groundMist = new THREE.Points(
    mistGeo,
    new THREE.PointsMaterial({
      map: mistTex,
      color: 0x7b98bd,
      size: 18.5,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    }),
  );
  root.add(groundMist);

  // Secret Underground Passage (1F Hogwarts Washroom -> Forbidden Forest Cave)
  const secretPassage = buildSecretPassage(mats, isSoftwareGl, mistTex);
  root.add(secretPassage.group);
  for (const sc of secretPassage.colliders) {
    colliders.push(sc);
  }
  for (const sb of secretPassage.boxColliders) {
    boxColliders.push(sb);
  }
  for (const si of secretPassage.interactives) {
    interactives.push({
      id: si.id,
      kind: 'tunnel_portal',
      label: si.label,
      mesh: si.mesh,
      position: new THREE.Vector3(si.x, si.y, si.z),
      baseY: si.y,
      radius: si.radius,
      activated: false,
      hoverVelocity: 0,
      tunnelAction: si.tunnelAction,
    });
  }

  // Chamber of Secrets (Subterranean Snake-Lined Water Hall beneath Hogwarts Washroom)
  const chamberOfSecrets = buildChamberOfSecrets(mats, isSoftwareGl, mistTex);
  root.add(chamberOfSecrets.group);
  for (const cb of chamberOfSecrets.boxColliders) {
    boxColliders.push(cb);
  }
  for (const ci of chamberOfSecrets.interactives) {
    interactives.push({
      id: ci.id,
      kind: ci.kind,
      label: ci.label,
      mesh: ci.mesh,
      position: ci.position, // Keep live reference so moving Basilisk head tracks dynamically
      baseY: ci.position.y,
      radius: ci.radius,
      activated: false,
      hoverVelocity: 0,
    });
  }

  // -------------------------------------------------------------------------
  // 9. INTERACTIVE MAGICAL PUZZLES, TARGETS & CREATURES
  // -------------------------------------------------------------------------

  // A. Ancient Wrought-Iron Tripod Braziers (Cast Incendio to ignite!)
  const brazierCoords: Array<[number, number]> = [
    [-7.5, 14],
    [7.5, 14],
    [-11, 29],
    [11, 29],
  ];
  const bowlPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.42, 0.08),
    new THREE.Vector2(0.92, 0.52),
    new THREE.Vector2(0.98, 0.64),
    new THREE.Vector2(0.84, 0.64),
    new THREE.Vector2(0.35, 0.2),
  ];
  const brazierBowlGeo = new THREE.LatheGeometry(bowlPts, 12);

  brazierCoords.forEach(([bx, bz], idx) => {
    const g = new THREE.Group();
    const by = groundHeightAt(bx, bz);

    for (let l = 0; l < 3; l++) {
      const a = (l * Math.PI * 2) / 3;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.15, 6), mats.ironMetal);
      leg.position.set(Math.cos(a) * 0.42, 0.55, Math.sin(a) * 0.42);
      leg.rotation.z = Math.cos(a) * 0.2;
      leg.rotation.x = -Math.sin(a) * 0.2;
      leg.castShadow = true;
      g.add(leg);
    }

    const bowl = new THREE.Mesh(brazierBowlGeo, mats.ironMetal);
    bowl.position.y = 0.85;
    bowl.castShadow = true;
    g.add(bowl);

    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.5, 1.45, 8),
      new THREE.MeshStandardMaterial({
        color: 0xff7b29,
        emissive: 0xff5500,
        emissiveIntensity: 2.8,
      }),
    );
    flame.position.y = 1.95;
    flame.visible = false;
    g.add(flame);

    const brazierLight = new THREE.PointLight(0xff8c33, 0, 22, 1.5);
    brazierLight.position.y = 2.2;
    g.add(brazierLight);

    g.position.set(bx, by, bz);
    root.add(g);

    interactives.push({
      id: `brazier-${idx}`,
      kind: 'brazier',
      label: 'Ancient Iron Brazier (Cast Incendio [2])',
      mesh: g,
      position: new THREE.Vector3(bx, by + 1.2, bz),
      baseY: by,
      radius: 1.6,
      activated: false,
      hoverVelocity: 0,
      flameMesh: flame,
      light: brazierLight,
    });
  });

  // B. Enchanted Levitation Monoliths (Cast Wingardium Leviosa!)
  const monolithCoords: Array<[number, number]> = [
    [-14, 22],
    [14, 22],
    [32, 34],
  ];
  monolithCoords.forEach(([mx, mz], idx) => {
    const g = new THREE.Group();
    const my = groundHeightAt(mx, mz);
    const stone = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), mats.castleStoneTrim);
    stone.scale.set(0.85, 1.5, 0.85);
    stone.position.y = 1.6;
    stone.castShadow = true;
    const runeBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.85, 0.08, 6, 16),
      new THREE.MeshStandardMaterial({
        color: 0x5eead4,
        emissive: 0x14b8a6,
        emissiveIntensity: 1.8,
      }),
    );
    runeBand.rotation.x = Math.PI / 2;
    runeBand.position.y = 1.6;
    g.add(stone, runeBand);
    g.position.set(mx, my, mz);
    root.add(g);

    interactives.push({
      id: `monolith-${idx}`,
      kind: 'monolith',
      label: 'Enchanted Runic Monolith (Cast Wingardium Leviosa [3])',
      mesh: g,
      position: new THREE.Vector3(mx, my + 1.6, mz),
      baseY: my,
      radius: 1.8,
      activated: false,
      hoverVelocity: 0,
    });
  });

  // C. Locked Hogwarts Chests (Cast Alohomora!)
  const chestCoords: Array<[number, number]> = [
    [20, 14.5],
    [-38, 37],
    [-12, 74],
    [57.0, 69.5],
  ];
  chestCoords.forEach(([cx, cz], idx) => {
    const g = new THREE.Group();
    const cy = groundHeightAt(cx, cz);
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.85, 1.0), mats.oakWood);
    base.position.y = 0.42;
    base.castShadow = true;
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.36, 1.04), mats.brushedBrass);
    lid.position.y = 1.02;
    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.14), mats.brushedBrass);
    lock.position.set(0, 0.8, 0.52);
    g.add(base, lid, lock);
    g.position.set(cx, cy, cz);
    root.add(g);

    interactives.push({
      id: `chest-${idx}`,
      kind: 'chest',
      label: 'Locked Hogwarts Chest (Cast Alohomora [5])',
      mesh: g,
      position: new THREE.Vector3(cx, cy + 0.7, cz),
      baseY: cy,
      radius: 1.6,
      activated: false,
      hoverVelocity: 0,
      lidMesh: lid,
    });
  });

  // D. Duelling Club Practice Targets (Cast Expelliarmus!)
  const targetCoords: Array<[number, number]> = [
    [28, 22],
    [34, 16],
    [29, 15],
  ];
  targetCoords.forEach(([tx, tz], idx) => {
    const g = new THREE.Group();
    const ty = groundHeightAt(tx, tz);
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.25, 2.2, 8), mats.oakWood);
    stand.position.y = 1.1;
    const shield = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 0.95, 0.22, 16),
      new THREE.MeshStandardMaterial({
        color: 0x991b1b,
        emissive: 0xef4444,
        emissiveIntensity: 0.7,
        roughness: 0.45,
      }),
    );
    shield.rotation.x = Math.PI / 2;
    shield.position.y = 2.0;
    shield.castShadow = true;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.07, 8, 18), mats.brushedBrass);
    ring.position.set(0, 2.0, 0.12);
    g.add(stand, shield, ring);
    g.position.set(tx, ty, tz);
    root.add(g);

    interactives.push({
      id: `target-${idx}`,
      kind: 'target',
      label: 'Duelling Target (Cast Expelliarmus [4])',
      mesh: g,
      position: new THREE.Vector3(tx, ty + 2.0, tz),
      baseY: ty,
      radius: 1.5,
      activated: false,
      hoverVelocity: 0,
    });
  });

  // E. Forbidden Forest Dementor Wraiths (Cast Expecto Patronum!)
  const wraithCoords: Array<[number, number]> = [
    [-64, -10],
    [-78, -24],
    [-70, -34],
  ];
  const wraithCloakGeo = new THREE.CylinderGeometry(0.32, 1.18, 3.65, 16, 6, true);
  const wPos = wraithCloakGeo.attributes.position;
  for (let i = 0; i < wPos.count; i++) {
    const x = wPos.getX(i);
    const y = wPos.getY(i);
    const z = wPos.getZ(i);
    const ang = Math.atan2(z, x);
    const t = Math.max(0, (1.825 - y) / 3.65); // 0 top, 1 hem
    const ripple = 1.0 + 0.16 * Math.sin(ang * 5.0 + y * 1.4) * t;
    const shred = y < -1.2 ? Math.sin(ang * 7.0) * 0.25 : 0;
    wPos.setXYZ(i, x * ripple, y + shred, z * ripple);
  }
  wraithCloakGeo.computeVertexNormals();

  const wraithAuraMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying vec2 vUv;
      void main() {
        vec3 N = normalize(vNormalView);
        vec3 V = normalize(vViewPos);
        float rim = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 2.3);
        float wisp = 0.55 + 0.45 * sin(vUv.y * 14.0 - uTime * 3.5 + vUv.x * 10.0);
        gl_FragColor = vec4(vec3(0.28, 0.72, 0.98) * 1.15, rim * wisp * 0.45);
      }
    `,
  });

  const wraithTatterMat = new THREE.MeshStandardMaterial({
    color: 0x090b12,
    roughness: 0.92,
    emissive: 0x162238,
    emissiveIntensity: 0.48,
    side: THREE.DoubleSide,
  });

  wraithCoords.forEach(([wx, wz], idx) => {
    const g = new THREE.Group();
    const wy = groundHeightAt(wx, wz);
    const cloak = new THREE.Mesh(wraithCloakGeo, wraithTatterMat);
    cloak.position.y = 2.25;

    const cowlHood = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.52, 0.85, 12, 1, true),
      wraithTatterMat,
    );
    cowlHood.position.y = 4.18;
    const faceVoid = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0x020306 }),
    );
    faceVoid.position.set(0, 4.02, 0.06);

    for (const sx of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.78, 4, 8), wraithTatterMat);
      arm.position.set(sx * 0.48, 3.25, 0.34);
      arm.rotation.set(-0.85, 0, sx * -0.25);
      g.add(arm);
    }

    const aura = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.45, 4.1, 14, 1, true), wraithAuraMat);
    aura.position.y = 2.4;
    g.add(cloak, cowlHood, faceVoid, aura);
    g.position.set(wx, wy, wz);
    root.add(g);

    interactives.push({
      id: `wraith-${idx}`,
      kind: 'wraith',
      label: 'Shadow Wraith (Cast Expecto Patronum [6])',
      mesh: g,
      position: new THREE.Vector3(wx, wy + 2.5, wz),
      baseY: wy,
      radius: 2.3,
      activated: false,
      hoverVelocity: 0,
      wraithPhase: idx * 2.1,
    });
  });

  // F. Ancient Lore Runestones & Classroom Lecterns across Grounds & Castle Floors (Inspect with E)
  const runeCoords: Array<[number, number, number, string]> = [
    [-11.5, groundHeightAt(-11.5, 14.5), 14.5, 'Founder Salazar & Rowena Sky-Orrery Tablet'],
    [-56, groundHeightAt(-56, 8), 8, 'Centaur Star-Chart Boundary Stone'],
    [16, groundHeightAt(16, 70), 70, 'Merpeople Accord of the Black Lake'],
    [-21, FLOOR_2_Y, -7.2, 'Half-Blood Prince Annotated Potions Compendium'],
    [19.5, FLOOR_2_Y, -6.5, 'Order of the Phoenix Patronus Grimoire'],
    [25.5, FLOOR_3_Y, -27.5, 'Restricted Section Astrolabe & Star Scrolls'],
  ];
  runeCoords.forEach(([rx, ry, rz, title], idx) => {
    const g = new THREE.Group();
    const slab = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.0, 0.45), mats.castleStoneTrim);
    slab.position.y = 1.0;
    slab.castShadow = true;
    const glyph = new THREE.Mesh(
      new THREE.RingGeometry(0.24, 0.36, 6),
      new THREE.MeshBasicMaterial({ color: 0x93c5fd, side: THREE.DoubleSide }),
    );
    glyph.position.set(0, 1.35, 0.25);
    g.add(slab, glyph);
    g.position.set(rx, ry, rz);
    root.add(g);

    interactives.push({
      id: `runestone-${idx}`,
      kind: 'runestone',
      label: title,
      mesh: g,
      position: new THREE.Vector3(rx, ry + 1.35, rz),
      baseY: ry,
      radius: 2.0,
      activated: false,
      hoverVelocity: 0,
    });
  });

  // Merge castle indoor interactives (Trophy Target, Chest, Cauldron, Enchant Table, Greenhouse Plants, Washroom Faucets & Stalls, Lift Call Buttons)
  for (const extra of castleComplex.extraInteractives) {
    interactives.push({
      id: extra.id,
      kind: extra.kind,
      label: extra.label,
      mesh: extra.mesh,
      position: new THREE.Vector3(extra.x, extra.y, extra.z),
      baseY: extra.y,
      radius: extra.radius,
      activated: false,
      hoverVelocity: 0,
      lidMesh: extra.lidMesh,
      ingredientId: extra.ingredientId,
      plantName: extra.plantName,
      cooldownTimer: 0,
      crownMesh: extra.crownMesh,
      streamMesh: extra.streamMesh,
      doorPivot: extra.doorPivot,
      liftFloor: extra.liftFloor,
    });
  }

  return {
    root,
    colliders,
    boxColliders,
    interactives,
    setMasterCauldronState: castleComplex.setMasterCauldronState,
    getMasterCauldronPos: castleComplex.getMasterCauldronPos,
    requestLiftFloor: castleComplex.requestLiftFloor,
    getLiftState: castleComplex.getLiftState,
    getDynamicLiftBoxColliders: castleComplex.getDynamicLiftBoxColliders,
    triggerWashroomSnakeSink: castleComplex.triggerWashroomSnakeSink,
    isWashroomSinkOpen: castleComplex.isWashroomSinkOpen,
    getWashroomSinkOpenProgress: castleComplex.getWashroomSinkOpenProgress,
    onBasiliskSpellHit: chamberOfSecrets.onBasiliskSpellHit,
    update(elapsed: number, dt: number, playerPos?: THREE.Vector3) {
      castleComplex.update(elapsed, dt, playerPos ?? casterPos);
      secretPassage.update(elapsed, dt);
      chamberOfSecrets.update(elapsed, dt, playerPos ?? casterPos);

      orreryGroup.rotation.y = elapsed * 0.35;
      orreryRing1.rotation.z = Math.sin(elapsed * 0.4) * 0.35;
      orreryRing2.rotation.y = elapsed * 0.7;

      clockHourHand.rotation.z = -elapsed * 0.04;
      clockMinHand.rotation.z = -elapsed * 0.48;

      bannerMeshes.forEach((b, idx) => {
        b.rotation.x = Math.sin(elapsed * 2.1 + idx) * 0.06;
        const pos = b.geometry.attributes.position as THREE.BufferAttribute;
        for (let vi = 0; vi < pos.count; vi++) {
          const yNorm = Math.max(0, (2.3 - pos.getY(vi)) / 4.6);
          const xCoord = pos.getX(vi);
          const ripple = Math.sin(elapsed * 3.4 + yNorm * 4.5 + xCoord * 1.4 + idx) * 0.14 * yNorm;
          pos.setZ(vi, ripple);
        }
        pos.needsUpdate = true;
      });

      for (const c of floatingCandles) {
        c.mesh.position.y = c.baseY + Math.sin(elapsed * 1.4 + c.phase) * 0.25;
      }

      for (const wt of wallTorches) {
        wt.flame.scale.set(
          1 + Math.sin(elapsed * 12 + wt.phase) * 0.14,
          1 + Math.cos(elapsed * 15 + wt.phase) * 0.2,
          1 + Math.sin(elapsed * 10 + wt.phase) * 0.14,
        );
        if (wt.light) {
          wt.light.intensity = 13 + Math.sin(elapsed * 11 + wt.phase) * 2.0;
        }
      }

      // Sky broom-rider figure-8 flight high above 5-floor roofs + stardust trail
      const fAngle = elapsed * 0.42;
      const fx = -20 + Math.cos(fAngle) * 18;
      const fz = 12 + Math.sin(fAngle * 2) * 10;
      const fy = castleY + 42.5 + Math.sin(fAngle * 1.5) * 3.2;
      const nextFx = -20 + Math.cos(fAngle + 0.05) * 18;
      const nextFz = 12 + Math.sin((fAngle + 0.05) * 2) * 10;
      skyFlyer.position.set(fx, fy, fz);
      skyFlyer.rotation.y = Math.atan2(nextFx - fx, nextFz - fz);
      skyFlyer.rotation.z = Math.sin(fAngle * 2) * 0.14;
      skyFlyerRig.capePivot.rotation.x = 0.52 + Math.sin(elapsed * 6.5) * 0.12;
      updateHumanoidBlinkAndBreathing(skyFlyerRig, elapsed, dt, 1.7, false);

      const tAttr = trailGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < trailCount; i++) {
        const backT = fAngle - i * 0.018;
        tAttr.setXYZ(
          i,
          -20 + Math.cos(backT) * 18 + Math.sin(elapsed * 3 + i) * 0.22,
          castleY + 42.5 + Math.sin(backT * 1.5) * 3.2 + Math.cos(elapsed * 2.5 + i) * 0.18,
          12 + Math.sin(backT * 2) * 10,
        );
      }
      tAttr.needsUpdate = true;

      // Courtyard wizard casting periodic Incendio bursts
      const castCycle = elapsed % 3.4;
      const castingActive = castCycle < 1.15;
      demoFlameBolt.visible = castingActive;
      casterRig.rightArmPivot.rotation.x = THREE.MathUtils.damp(
        casterRig.rightArmPivot.rotation.x,
        castingActive ? -1.18 : -0.32,
        11,
        dt,
      );
      casterRig.rightForearmPivot.rotation.x = THREE.MathUtils.damp(
        casterRig.rightForearmPivot.rotation.x,
        castingActive ? -0.35 : -0.25,
        11,
        dt,
      );
      casterRig.leftArmPivot.rotation.x = THREE.MathUtils.damp(
        casterRig.leftArmPivot.rotation.x,
        castingActive ? -0.25 : 0.08,
        8,
        dt,
      );
      updateHumanoidBlinkAndBreathing(casterRig, elapsed, dt, 4.2, false);
      demoFlameMat.uniforms.uTime.value = elapsed;
      wraithAuraMat.uniforms.uTime.value = elapsed;
      if (castingActive) {
        const pulse = Math.sin((castCycle / 1.15) * Math.PI);
        demoFlameBolt.scale.set(0.75 + pulse * 0.55, 0.65 + pulse * 0.65, 0.75 + pulse * 0.55);
      }

      // Gentle nocturnal drift on ground mist wisps
      const mistAttr = mistGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < mistCount; i++) {
        const seed = mistSeeds[i];
        mistAttr.setX(i, mistAttr.getX(i) + Math.sin(elapsed * 0.35 + seed) * dt * 0.45);
        mistAttr.setZ(i, mistAttr.getZ(i) + Math.cos(elapsed * 0.28 + seed) * dt * 0.35);
      }
      mistAttr.needsUpdate = true;

      for (const f of fairies) {
        const t = elapsed * f.speed + f.phase;
        f.group.position.set(
          f.center.x + Math.cos(t) * f.radius,
          f.center.y + Math.sin(t * 1.7) * 0.85,
          f.center.z + Math.sin(t * 0.8) * f.radius,
        );
        f.wingL.rotation.y = Math.sin(elapsed * 24 + f.phase) * 0.7;
        f.wingR.rotation.y = -Math.sin(elapsed * 24 + f.phase) * 0.7;
      }

      gateLight.intensity = 16 + Math.sin(elapsed * 7.5) * 1.8 + Math.cos(elapsed * 13.0) * 0.9;

      const snitchAngle = elapsed * 0.85;
      snitchGroup.position.set(
        qx + Math.sin(snitchAngle) * 18,
        qy + 13 + Math.sin(snitchAngle * 2.3) * 4.5,
        qz + Math.cos(snitchAngle * 0.7) * 24,
      );
      snitchWingL.rotation.z = Math.sin(elapsed * 26) * 0.55;
      snitchWingR.rotation.z = -Math.sin(elapsed * 26) * 0.55;

      for (const item of interactives) {
        if (item.kind === 'monolith') {
          if (item.activated) {
            const targetY = item.baseY + 3.4 + Math.sin(elapsed * 2.4) * 0.45;
            item.mesh.position.y = THREE.MathUtils.damp(item.mesh.position.y, targetY, 4.5, dt);
            item.mesh.rotation.y += dt * 1.4;
          } else {
            item.mesh.position.y = THREE.MathUtils.damp(item.mesh.position.y, item.baseY, 5, dt);
          }
          item.position.y = item.mesh.position.y + 1.6;
        } else if (item.kind === 'brazier' && item.flameMesh && item.activated) {
          item.flameMesh.visible = true;
          item.flameMesh.scale.set(
            1 + Math.sin(elapsed * 11) * 0.14,
            1 + Math.cos(elapsed * 14) * 0.2,
            1 + Math.sin(elapsed * 9) * 0.14,
          );
          if (item.light) {
            item.light.intensity = 17 + Math.sin(elapsed * 9 + item.baseY) * 2.5;
          }
        } else if (item.kind === 'wraith' && !item.activated) {
          const ph = item.wraithPhase ?? 0;
          item.mesh.position.y = item.baseY + Math.sin(elapsed * 1.7 + ph) * 0.7;
          item.mesh.rotation.y = elapsed * 0.6 + ph;
          item.position.y = item.mesh.position.y + 2.5;
        } else if (item.kind === 'target') {
          item.mesh.rotation.x = THREE.MathUtils.damp(item.mesh.rotation.x, 0, 7, dt);
        } else if (item.kind === 'plant') {
          if (item.cooldownTimer && item.cooldownTimer > 0) {
            item.cooldownTimer = Math.max(0, item.cooldownTimer - dt);
            if (item.cooldownTimer <= 0) {
              item.activated = false;
            }
            if (item.crownMesh) {
              const grow = item.cooldownTimer <= 3.0 ? 1 - item.cooldownTimer / 3.0 : 0;
              item.crownMesh.scale.setScalar(0.12 + grow * 0.88);
            }
          } else if (item.crownMesh) {
            item.crownMesh.scale.setScalar(1);
            item.crownMesh.rotation.y = Math.sin(elapsed * 1.2 + item.position.x) * 0.08;
          }
        } else if (item.kind === 'faucet' && item.streamMesh) {
          item.streamMesh.visible = item.activated;
          if (item.activated) {
            item.streamMesh.scale.set(
              1 + Math.sin(elapsed * 22) * 0.14,
              1,
              1 + Math.cos(elapsed * 19) * 0.14,
            );
          }
        } else if (item.kind === 'stall_door' && item.doorPivot) {
          const targetRot = item.activated ? -Math.PI * 0.48 : 0;
          item.doorPivot.rotation.y = THREE.MathUtils.damp(item.doorPivot.rotation.y, targetRot, 8, dt);
        }
      }
    },
  };
}
