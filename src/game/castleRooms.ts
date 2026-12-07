import * as THREE from 'three';
import {
  CASTLE_BASE_Y,
  CASTLE_FLOOR_SLABS,
  CASTLE_ROOMS,
  CASTLE_STAIRS,
  FLOOR_1_Y,
  FLOOR_2_Y,
  FLOOR_3_Y,
  FLOOR_4_Y,
  FLOOR_5_Y,
  FLOOR_ELEVATIONS,
  FLOOR_STORY_HEIGHT,
  LIFT_SHAFT,
  WASHROOM_HOLE,
  buildCastleBoxColliders,
  getCastleWallSegments,
  type BoxCollider,
  type CastleFloorNumber,
  type WallSegmentSpec,
} from './castleLayout';
import {
  makeArmorSuit,
  makeCarvedTable,
  makeCauldron,
  makeDinnerPlate,
  makeEnchantingTable,
  makeGlowingHerbCluster,
  makeGoldenGoblet,
  makeHangingVine,
  makeHogwartsLiftCabin,
  makeLeatherBook,
  makeLiftLandingGate,
  makeParchmentScroll,
  makePotionBottle,
  makePottedMandrake,
  makeRoundPedestalTable,
  makeSinkBasinUnit,
  makeToiletStall,
  makeUpholsteredArmchair,
  makeVenomousTentacula,
  makeWaxCandelabra,
  type CauldronHandle,
  type EnchantTableHandle,
  type LiftLandingGateHandle,
} from './castleProps';
import type { IngredientId } from '../types/game';
import type { WizardingMaterialLibrary } from './materials';
import { buildWashroomOctagonalIsland } from './chamberOfSecrets';

export interface CastleColliderEntry {
  x: number;
  z: number;
  radius: number;
  minY?: number;
  maxY?: number;
}

export interface CastleInteractiveSpec {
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
    | 'parsel_sink';
  label: string;
  x: number;
  y: number;
  z: number;
  mesh: THREE.Group;
  radius: number;
  lidMesh?: THREE.Mesh;
  ingredientId?: IngredientId;
  plantName?: string;
  crownMesh?: THREE.Object3D;
  streamMesh?: THREE.Object3D;
  doorPivot?: THREE.Object3D;
  liftFloor?: CastleFloorNumber;
}

export interface PooledRoomLight {
  light: THREE.PointLight;
  worldPos: THREE.Vector3;
  baseIntensity: number;
  flickerSpeed: number;
  phase: number;
}

export interface LiftRuntimeState {
  currentFloor: CastleFloorNumber;
  targetFloor: CastleFloorNumber;
  cabinY: number;
  cabinDeltaY: number;
  moving: boolean;
  doorsOpen: boolean;
  doorOpenAmount: number;
  phase: 'idle_open' | 'closing' | 'moving' | 'opening';
  arrivedFloorThisFrame: CastleFloorNumber | null;
}

export interface CastleBuildOutput {
  group: THREE.Group;
  boxColliders: BoxCollider[];
  circleColliders: CastleColliderEntry[];
  extraInteractives: CastleInteractiveSpec[];
  setMasterCauldronState: (liquidHex: number, bubblingBoost?: number) => void;
  getMasterCauldronPos: () => THREE.Vector3;
  requestLiftFloor: (floor: CastleFloorNumber) => boolean;
  getLiftState: () => LiftRuntimeState;
  getDynamicLiftBoxColliders: () => BoxCollider[];
  triggerWashroomSnakeSink: () => boolean;
  isWashroomSinkOpen: () => boolean;
  getWashroomSinkOpenProgress: () => number;
  update: (elapsed: number, dt: number, playerPos: THREE.Vector3) => void;
}

function createGothicArchGeo(width: number, height: number, depth: number): THREE.ExtrudeGeometry {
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
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
}

function addWallMeshFromSegment(
  parent: THREE.Group,
  s: WallSegmentSpec,
  mats: WizardingMaterialLibrary,
  archCache: Map<string, THREE.ExtrudeGeometry>,
) {
  const isHoriz = Math.abs(s.z2 - s.z1) < 0.05;
  const wallMat = s.balustradeOnly ? mats.castleStoneTrim : mats.castleStone;

  if (s.balustradeOnly) {
    const len = isHoriz ? Math.abs(s.x2 - s.x1) : Math.abs(s.z2 - s.z1);
    const cx = (s.x1 + s.x2) * 0.5;
    const cz = (s.z1 + s.z2) * 0.5;

    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(isHoriz ? len : s.thickness, 0.24, isHoriz ? s.thickness : len),
      mats.castleStoneTrim,
    );
    rail.position.set(cx, s.baseY + 1.18, cz);
    const curb = new THREE.Mesh(
      new THREE.BoxGeometry(isHoriz ? len : s.thickness, 0.24, isHoriz ? s.thickness : len),
      mats.creviceAoStone,
    );
    curb.position.set(cx, s.baseY + 0.12, cz);
    parent.add(rail, curb);

    const stepCount = Math.max(2, Math.floor(len / 1.8));
    const postGeo = new THREE.CylinderGeometry(0.11, 0.14, 0.96, 7);
    for (let i = 0; i <= stepCount; i++) {
      const t = i / stepCount;
      const px = THREE.MathUtils.lerp(s.x1, s.x2, t);
      const pz = THREE.MathUtils.lerp(s.z1, s.z2, t);
      const post = new THREE.Mesh(postGeo, mats.castleStoneTrim);
      post.position.set(px, s.baseY + 0.62, pz);
      parent.add(post);
    }
    return;
  }

  const start = isHoriz ? Math.min(s.x1, s.x2) : Math.min(s.z1, s.z2);
  const end = isHoriz ? Math.max(s.x1, s.x2) : Math.max(s.z1, s.z2);
  const ops = [...(s.openings ?? [])].sort((a, b) => a.center - b.center);
  let cursor = start;

  const addBlock = (a: number, b: number, minY: number, h: number) => {
    const span = b - a;
    if (span <= 0.12 || h <= 0.1) return;
    const mid = (a + b) * 0.5;
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(isHoriz ? span : s.thickness, h, isHoriz ? s.thickness : span),
      wallMat,
    );
    mesh.position.set(isHoriz ? mid : s.x1, minY + h * 0.5, isHoriz ? s.z1 : mid);
    mesh.receiveShadow = true;
    parent.add(mesh);
  };

  for (const op of ops) {
    const opMin = op.center - op.width * 0.5;
    const opMax = op.center + op.width * 0.5;
    addBlock(cursor, opMin, s.baseY, s.height);
    const lintelH = s.height - op.height;
    if (lintelH > 0.12) {
      addBlock(opMin, opMax, s.baseY + op.height, lintelH);
    }
    if (op.arch) {
      const key = `${op.width.toFixed(1)}_${op.height.toFixed(1)}_${s.thickness.toFixed(1)}`;
      let archGeo = archCache.get(key);
      if (!archGeo) {
        archGeo = createGothicArchGeo(op.width + 0.5, op.height + 0.35, s.thickness + 0.25);
        archCache.set(key, archGeo);
      }
      const archMesh = new THREE.Mesh(archGeo, mats.castleStoneTrim);
      if (isHoriz) {
        archMesh.position.set(op.center, s.baseY, s.z1 - (s.thickness + 0.25) * 0.5);
      } else {
        archMesh.rotation.y = Math.PI / 2;
        archMesh.position.set(s.x1 - (s.thickness + 0.25) * 0.5, s.baseY, op.center);
      }
      parent.add(archMesh);
    }
    cursor = Math.max(cursor, opMax);
  }
  addBlock(cursor, end, s.baseY, s.height);
}

export function buildCastle3FloorComplex(
  mats: WizardingMaterialLibrary,
  isSoftwareGl: boolean,
  moonRayMat: THREE.ShaderMaterial,
): CastleBuildOutput {
  const group = new THREE.Group();
  const circleColliders: CastleColliderEntry[] = [];
  const extraInteractives: CastleInteractiveSpec[] = [];
  const pooledLights: PooledRoomLight[] = [];
  const washroomIsland = buildWashroomOctagonalIsland(mats, isSoftwareGl);

  const registerRoomLight = (
    x: number,
    y: number,
    z: number,
    colorHex: number,
    intensity: number,
    distance: number,
    flickerSpeed = 0,
  ) => {
    const light = new THREE.PointLight(colorHex, 0, distance, 1.55);
    light.position.set(x, y, z);
    group.add(light);
    pooledLights.push({
      light,
      worldPos: new THREE.Vector3(x, y, z),
      baseIntensity: intensity,
      flickerSpeed,
      phase: pooledLights.length * 1.37,
    });
  };

  const addFurnCollider = (x: number, floorY: number, z: number, radius: number) => {
    circleColliders.push({
      x,
      z,
      radius,
      minY: floorY - 0.5,
      maxY: floorY + 4.8,
    });
  };

  // -------------------------------------------------------------------------
  // 1. WALKABLE 5-FLOOR SLABS & STEPPED SLATE MANSARD ROOFS
  // -------------------------------------------------------------------------
  for (const slab of CASTLE_FLOOR_SLABS) {
    const w = slab.maxX - slab.minX;
    const d = slab.maxZ - slab.minZ;
    const cx = (slab.minX + slab.maxX) * 0.5;
    const cz = (slab.minZ + slab.maxZ) * 0.5;
    const mat =
      slab.isOutdoorBalcony
        ? mats.courtyardCobble
        : slab.id.includes('headmaster') || slab.id.includes('stair')
          ? mats.marbleFloor
          : mats.interiorStoneFloor;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, slab.thickness, d), mat);
    mesh.position.set(cx, slab.topY - slab.thickness * 0.5, cz);
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // Stepped Slate Mansard Roofs capping each wing cleanly at its topmost story!
  const roofBlocks: Array<{ x: number; z: number; w: number; d: number; y: number }> = [
    // West Outer Wing (Slytherin & Hufflepuff end at 3F)
    { x: -42.2, z: -10.0, w: 18.2, d: 40.8, y: FLOOR_3_Y + FLOOR_STORY_HEIGHT - 0.3 },
    // West Front Wing (4F Champions Gallery)
    { x: -25.5, z: -0.5, w: 16.8, d: 19.6, y: FLOOR_4_Y + FLOOR_STORY_HEIGHT - 0.3 },
    // West Back Wing (5F Divination + West Spine)
    { x: -24.2, z: -22.5, w: 19.4, d: 18.4, y: FLOOR_5_Y + FLOOR_STORY_HEIGHT - 0.3 },
    // North Center Wing (5F Headmaster's Office + North Gallery + Lift Shaft Crown)
    { x: 0.0, z: -25.0, w: 23.8, d: 23.6, y: FLOOR_5_Y + FLOOR_STORY_HEIGHT - 0.3 },
    // East Front Wing (5F Grand Tower Gallery & Owlery Lookout)
    { x: 34.2, z: -0.5, w: 34.4, d: 19.8, y: FLOOR_5_Y + FLOOR_STORY_HEIGHT - 0.3 },
    // East Conservatory Bridge (4F between East Spine and Greenhouse)
    { x: 25.5, z: -22.5, w: 16.4, d: 17.6, y: FLOOR_4_Y + FLOOR_STORY_HEIGHT - 0.3 },
    // West & East Grand Stairwell Vault Roofs above 5F
    { x: -14.5, z: -22.5, w: 6.4, d: 18.6, y: FLOOR_5_Y + FLOOR_STORY_HEIGHT + 0.9 },
    { x: 14.5, z: -22.5, w: 6.4, d: 18.6, y: FLOOR_5_Y + FLOOR_STORY_HEIGHT + 0.9 },
  ];
  for (const rb of roofBlocks) {
    // Skip opaque roof ceiling above 5F Astronomy open sky (x: 17.5..33.5, z: -31..-14 at y > FLOOR_5_Y)
    const ceil = new THREE.Mesh(new THREE.BoxGeometry(rb.w, 0.55, rb.d), mats.interiorStoneFloor);
    ceil.position.set(rb.x, rb.y, rb.z);
    group.add(ceil);

    const slateCap = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(rb.w, rb.d) * 0.55, 5.2, 4),
      mats.slateRoof,
    );
    slateCap.rotation.y = Math.PI / 4;
    slateCap.scale.set(rb.w / Math.max(rb.w, rb.d), 1, rb.d / Math.max(rb.w, rb.d));
    slateCap.position.set(rb.x, rb.y + 2.8, rb.z);
    slateCap.castShadow = !isSoftwareGl;
    group.add(slateCap);
  }

  // -------------------------------------------------------------------------
  // 2. ARCHITECTURAL WALLS, GOTHIC ARCHWAYS, FACADE LANCET WINDOWS & COLLIDERS
  // -------------------------------------------------------------------------
  const segments = getCastleWallSegments();
  const boxColliders = buildCastleBoxColliders(segments);
  const archCache = new Map<string, THREE.ExtrudeGeometry>();
  for (const seg of segments) {
    addWallMeshFromSegment(group, seg, mats, archCache);
  }

  // Great Hall Pitched Slate Roof & Hammerbeam Trusses
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-12.6, 0);
  roofShape.lineTo(0, 9.8);
  roofShape.lineTo(12.6, 0);
  roofShape.closePath();
  const ghRoofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 22.8,
    bevelEnabled: true,
    bevelThickness: 0.22,
    bevelSize: 0.18,
    bevelSegments: 2,
  });
  ghRoofGeo.translate(0, CASTLE_BASE_Y + 15.8, -13.4);
  const ghRoof = new THREE.Mesh(ghRoofGeo, mats.slateRoof);
  ghRoof.castShadow = !isSoftwareGl;
  group.add(ghRoof);

  const skyCeilingPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 20),
    new THREE.MeshBasicMaterial({ color: 0x091022, side: THREE.DoubleSide }),
  );
  skyCeilingPanel.rotation.x = Math.PI / 2;
  skyCeilingPanel.position.set(0, CASTLE_BASE_Y + 15.5, -2);
  group.add(skyCeilingPanel);

  const trussBraceGeo = new THREE.BoxGeometry(0.42, 4.6, 0.44);
  for (let bz = -9.5; bz <= 5.5; bz += 5) {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(22.0, 0.46, 0.5), mats.oakWood);
    tie.position.set(0, CASTLE_BASE_Y + 15.0, bz);
    const kingPost = new THREE.Mesh(new THREE.BoxGeometry(0.46, 2.2, 0.46), mats.oakWood);
    kingPost.position.set(0, CASTLE_BASE_Y + 16.0, bz);
    group.add(tie, kingPost);

    for (const sx of [-1, 1]) {
      const brace = new THREE.Mesh(trussBraceGeo, mats.oakWood);
      brace.position.set(sx * 9.2, CASTLE_BASE_Y + 13.4, bz);
      brace.rotation.z = sx * -0.52;
      const corbel = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.9, 0.65), mats.castleStoneTrim);
      corbel.position.set(sx * 10.9, CASTLE_BASE_Y + 11.4, bz);
      group.add(brace, corbel);
    }
  }

  for (const sx of [-1, 1]) {
    for (const pz of [-9.5, -4.5, 0.5, 5.5]) {
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.62, 13.5, 0.72), mats.castleStoneTrim);
      pilaster.position.set(sx * 11.0, FLOOR_1_Y + 6.75, pz);
      pilaster.receiveShadow = true;
      const ironBracket = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.16), mats.ironMetal);
      ironBracket.position.set(sx * 10.5, FLOOR_1_Y + 3.6, pz);
      const sconceOrb = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xffd166 }),
      );
      sconceOrb.position.set(sx * 10.35, FLOOR_1_Y + 3.85, pz);
      group.add(pilaster, ironBracket, sconceOrb);
    }
  }

  const warmRayMat = moonRayMat.clone();
  warmRayMat.uniforms = {
    uColor: { value: new THREE.Color(0xffb85c) },
    uStrength: { value: 0.055 },
  };
  for (const sx of [-1, 1]) {
    for (const wz of [-7.0, 2.5]) {
      const shaft = new THREE.Mesh(new THREE.ConeGeometry(2.6, 13.5, 14, 1, true), warmRayMat);
      shaft.position.set(sx * 6.5, FLOOR_1_Y + 6.8, wz);
      shaft.rotation.z = sx * 0.45;
      group.add(shaft);
    }
  }

  // Sculpted Gothic Rose Window above Great Hall Portal
  const roseGroup = new THREE.Group();
  const roseFrame = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.24, 10, 28), mats.castleStoneTrim);
  const roseInnerRing = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.1, 8, 22), mats.castleStoneTrim);
  const rosePane = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.35, 0.22, 24), mats.stainedGlass);
  rosePane.rotation.x = Math.PI / 2;
  roseGroup.add(roseFrame, roseInnerRing, rosePane);
  const spokeGeo = new THREE.BoxGeometry(0.12, 4.7, 0.28);
  for (let i = 0; i < 4; i++) {
    const spoke = new THREE.Mesh(spokeGeo, mats.castleStoneTrim);
    spoke.rotation.z = (i * Math.PI) / 4;
    roseGroup.add(spoke);
  }
  roseGroup.position.set(0, CASTLE_BASE_Y + 11.4, 9.45);
  group.add(roseGroup);

  // Horizontal Stringcourses & Full-Height Stone Buttresses across all 5 Floors
  for (const scY of [FLOOR_2_Y - 0.12, FLOOR_3_Y - 0.12, FLOOR_4_Y - 0.12, FLOOR_5_Y - 0.12]) {
    const spanW = scY >= FLOOR_5_Y - 0.5 ? 36.0 : scY >= FLOOR_4_Y - 0.5 ? 69.5 : 102.0;
    const stringcourse = new THREE.Mesh(new THREE.BoxGeometry(spanW, 0.34, 0.45), mats.castleStoneTrim);
    stringcourse.position.set(scY >= FLOOR_5_Y - 0.5 ? 33.5 : 0, scY, 9.3);
    group.add(stringcourse);
  }
  for (const bx of [-50.6, -33.6, -17.6, -11.5, 11.5, 17.6, 33.6, 50.6]) {
    const buttressH = bx < -34 ? 20.4 : bx > 16 ? 33.8 : 27.1;
    const buttress = new THREE.Mesh(new THREE.BoxGeometry(0.95, buttressH, 0.95), mats.castleStoneTrim);
    buttress.position.set(bx, CASTLE_BASE_Y + buttressH * 0.5, 9.45);
    buttress.castShadow = !isSoftwareGl;
    buttress.receiveShadow = true;
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.4, 1.3), mats.creviceAoStone);
    plinth.position.set(bx, CASTLE_BASE_Y + 0.7, 9.45);
    group.add(buttress, plinth);
  }

  const createLancetWindow = () => {
    const wg = new THREE.Group();
    const pane = new THREE.Mesh(new THREE.BoxGeometry(1.62, 3.1, 0.16), mats.stainedGlass);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.28, 0.45), mats.castleStoneTrim);
    sill.position.y = -1.65;
    const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.15, 0.3), mats.castleStoneTrim);
    const transomH = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.14, 0.3), mats.castleStoneTrim);
    transomH.position.y = 0.42;
    const jamL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.25, 0.38), mats.castleStoneTrim);
    jamL.position.x = -0.9;
    const jamR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.25, 0.38), mats.castleStoneTrim);
    jamR.position.x = 0.9;
    const hood = new THREE.Mesh(
      new THREE.CylinderGeometry(1.02, 1.02, 0.38, 12, 1, false, 0, Math.PI),
      mats.castleStoneTrim,
    );
    hood.rotation.z = Math.PI / 2;
    hood.rotation.y = Math.PI / 2;
    hood.position.y = 1.55;
    wg.add(pane, sill, mullionV, transomH, jamL, jamR, hood);
    return wg;
  };

  for (const fl of [1, 2, 3, 4, 5] as const) {
    const flY = FLOOR_ELEVATIONS[fl];
    for (const wx of [-46, -38, -29, -21, 21, 29, 38, 46]) {
      if (wx < -34 && fl > 3) continue;
      if (fl === 5 && wx < 0) continue;
      if (wx > 34 && fl === 1 && wx === 42) continue;
      const win = createLancetWindow();
      win.position.set(wx, flY + 2.75, 9.35);
      group.add(win);
    }
  }

  // -------------------------------------------------------------------------
  // 3. 8 WALKABLE GRAND MARBLE STAIRCASES (1F <-> 2F <-> 3F <-> 4F <-> 5F)
  // -------------------------------------------------------------------------
  const treadMat = mats.marbleFloor;
  const railMat = mats.castleStoneTrim;
  for (const st of CASTLE_STAIRS) {
    const width = st.maxX - st.minX;
    const cx = (st.minX + st.maxX) * 0.5;
    const runZ = st.endZ - st.startZ;
    const riseY = st.endY - st.startY;
    const stepD = Math.abs(runZ) / st.stepCount + 0.14;
    const stepH = riseY / st.stepCount + 0.12;
    const stepGeo = new THREE.BoxGeometry(width - 0.1, stepH, stepD);

    for (let i = 0; i < st.stepCount; i++) {
      const t = (i + 0.5) / st.stepCount;
      const sz = st.startZ + runZ * t;
      const sy = st.startY + riseY * t - stepH * 0.45;
      const tread = new THREE.Mesh(stepGeo, treadMat);
      tread.position.set(cx, sy, sz);
      tread.receiveShadow = true;
      group.add(tread);
    }

    const slopeLen = Math.hypot(runZ, riseY);
    const slopeAngle = Math.atan2(riseY, Math.abs(runZ));
    for (const sideX of [st.minX + 0.08, st.maxX - 0.08]) {
      const stringer = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.9, slopeLen), railMat);
      stringer.position.set(sideX, (st.startY + st.endY) * 0.5 + 0.45, (st.startZ + st.endZ) * 0.5);
      stringer.rotation.x = slopeAngle;
      group.add(stringer);
    }
  }

  // -------------------------------------------------------------------------
  // 4. 5-STORY HOGWARTS GRAND ELEVATOR / LIFT (CABIN + GUIDE RAILS + 5 GATES)
  // -------------------------------------------------------------------------
  const liftCabin = makeHogwartsLiftCabin(mats);
  liftCabin.group.position.set(LIFT_SHAFT.centerX, FLOOR_1_Y, LIFT_SHAFT.centerZ);
  group.add(liftCabin.group);

  // Full-height iron guide rails inside shaft
  const shaftTotalH = FLOOR_5_Y - CASTLE_BASE_Y + FLOOR_STORY_HEIGHT;
  for (const rx of [LIFT_SHAFT.minX + 0.22, LIFT_SHAFT.maxX - 0.22]) {
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, shaftTotalH, 0.14),
      mats.ironMetal,
    );
    rail.position.set(rx, CASTLE_BASE_Y + shaftTotalH * 0.5, LIFT_SHAFT.centerZ);
    group.add(rail);
  }

  // 5 Per-Floor Outer Landing Gates + Call Buttons
  const landingGates: Record<CastleFloorNumber, LiftLandingGateHandle> = {} as Record<
    CastleFloorNumber,
    LiftLandingGateHandle
  >;
  for (const fl of [1, 2, 3, 4, 5] as const) {
    const flY = FLOOR_ELEVATIONS[fl];
    const gate = makeLiftLandingGate(mats, fl);
    gate.group.position.set(LIFT_SHAFT.centerX, flY, LIFT_SHAFT.entryZ);
    group.add(gate.group);
    landingGates[fl] = gate;

    extraInteractives.push({
      id: `lift-call-${fl}`,
      kind: 'lift_call',
      label: `Hogwarts Grand Lift (${fl}F)`,
      x: LIFT_SHAFT.centerX + 1.65,
      y: flY + 1.35,
      z: LIFT_SHAFT.entryZ + 0.55,
      mesh: gate.group,
      radius: 2.8,
      liftFloor: fl,
    });
  }

  const liftState: LiftRuntimeState = {
    currentFloor: 1,
    targetFloor: 1,
    cabinY: FLOOR_1_Y,
    cabinDeltaY: 0,
    moving: false,
    doorsOpen: true,
    doorOpenAmount: 1,
    phase: 'idle_open',
    arrivedFloorThisFrame: null,
  };
  let liftMoveStartY = FLOOR_1_Y;
  let liftMoveTargetY = FLOOR_1_Y;
  let liftMoveElapsed = 0;
  let liftMoveDuration = 0;

  // -------------------------------------------------------------------------
  // 5. ENGRAVED DOORWAY NAMEPLATES ABOVE ALL 24 ROOMS
  // -------------------------------------------------------------------------
  const signGeo = new THREE.BoxGeometry(3.4, 0.85, 0.14);
  for (const room of CASTLE_ROOMS) {
    const signMat = mats.createRoomSignMaterial(room.name, room.floorLabel);
    const sign = new THREE.Mesh(signGeo, signMat);
    sign.position.set(room.signPos[0], room.signPos[1], room.signPos[2]);
    sign.rotation.y = room.signRotY;
    group.add(sign);
  }

  // Animated prop handles
  const floatingBooks: Array<{ mesh: THREE.Group; baseY: number; phase: number }> = [];
  const cauldrons: CauldronHandle[] = [];
  let masterCauldron: CauldronHandle | null = null;
  let enchantTable: EnchantTableHandle | null = null;
  const masterCauldronPos = new THREE.Vector3(-25.5, FLOOR_2_Y + 0.9, -1.5);
  const charmsFloaters: Array<{ mesh: THREE.Object3D; baseY: number; phase: number }> = [];
  const owlMeshes: Array<{ mesh: THREE.Group; baseYaw: number; phase: number }> = [];
  const hangingVines: Array<{ mesh: THREE.Group; phase: number }> = [];
  const washroomRipples: Array<{ mesh: THREE.Mesh; phase: number }> = [];
  let fawkesGroup: THREE.Group | null = null;
  let pensieveDisc: THREE.Mesh | null = null;
  let orreryInner: THREE.Group | null = null;

  // =========================================================================
  // FURNISHING ALL 5 FLOORS (1F .. 5F) WITH REALISTIC PBR OBJECTS
  // =========================================================================

  // ==================== FLOOR 1 (GROUND FLOOR, y = 2.32) ====================
  // 1F GREAT HALL (x:-11.5..11.5, z:-13..9)
  const ghOriginZ = -2.0;
  const ghRunner = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.04, 18.6), mats.carpetRunner);
  ghRunner.position.set(0, FLOOR_1_Y + 0.02, ghOriginZ + 0.4);
  ghRunner.receiveShadow = true;
  group.add(ghRunner);

  for (const tx of [-8.2, -4.4, 4.4, 8.2]) {
    const table = makeCarvedTable(mats, 1.5, 0.92, 9.6, isSoftwareGl);
    table.position.set(tx, FLOOR_1_Y, ghOriginZ + 0.8);
    group.add(table);

    for (const bxOff of [-0.98, 0.98]) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 9.2), mats.oakWood);
      bench.position.set(tx + bxOff, FLOOR_1_Y + 0.44, ghOriginZ + 0.8);
      group.add(bench);
      for (const legZ of [-3.6, 0.0, 3.6]) {
        const bLeg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.14), mats.oakWood);
        bLeg.position.set(tx + bxOff, FLOOR_1_Y + 0.21, ghOriginZ + 0.8 + legZ);
        group.add(bLeg);
      }
    }
    for (let gz = -2.8; gz <= 4.4; gz += 2.4) {
      const goblet = makeGoldenGoblet(mats);
      goblet.position.set(tx + (gz % 2 === 0 ? 0.28 : -0.28), FLOOR_1_Y + 0.92, ghOriginZ + gz);
      group.add(goblet);
      const plate = makeDinnerPlate(mats);
      plate.position.set(tx + (gz % 2 === 0 ? -0.34 : 0.34), FLOOR_1_Y + 0.92, ghOriginZ + gz);
      group.add(plate);
    }
    const candelabra = makeWaxCandelabra(mats, 3);
    candelabra.position.set(tx, FLOOR_1_Y + 0.92, ghOriginZ + 0.8);
    group.add(candelabra);
    for (let cz = -2.5; cz <= 4.5; cz += 3.5) {
      addFurnCollider(tx, FLOOR_1_Y, ghOriginZ + cz, 0.95);
    }
  }
  const highTable = makeCarvedTable(mats, 12.2, 1.0, 1.4, isSoftwareGl);
  highTable.position.set(0, FLOOR_1_Y, -10.8);
  const htCandelabraL = makeWaxCandelabra(mats, 3);
  htCandelabraL.position.set(-3.6, FLOOR_1_Y + 1.0, -10.8);
  const htCandelabraR = makeWaxCandelabra(mats, 3);
  htCandelabraR.position.set(3.6, FLOOR_1_Y + 1.0, -10.8);
  const htBook = makeLeatherBook(mats, 0x5c191e, true);
  htBook.position.set(0, FLOOR_1_Y + 1.0, -10.7);
  const lectern = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 1.38, 12), mats.brushedBrass);
  lectern.position.set(0, FLOOR_1_Y + 0.69, -9.8);
  group.add(highTable, htCandelabraL, htCandelabraR, htBook, lectern);
  for (let hx = -4.5; hx <= 4.5; hx += 3.0) addFurnCollider(hx, FLOOR_1_Y, -10.8, 0.9);

  for (const hg of [
    { x: -9.8, col: 0xef4444 },
    { x: -8.4, col: 0xfacc15 },
    { x: 8.4, col: 0x3b82f6 },
    { x: 9.8, col: 0x22c55e },
  ]) {
    const frame = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 3.2, 10, 1, true), mats.brushedBrass);
    frame.position.set(hg.x, FLOOR_1_Y + 1.8, -11.6);
    const gemCore = new THREE.Mesh(
      new THREE.ConeGeometry(0.3, 1.4, 10),
      new THREE.MeshStandardMaterial({ color: hg.col, emissive: hg.col, emissiveIntensity: 1.2, roughness: 0.2 }),
    );
    gemCore.position.set(hg.x, FLOOR_1_Y + 1.1, -11.6);
    group.add(frame, gemCore);
  }
  const ghHearth = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.6, 0.8), mats.castleStoneTrim);
  ghHearth.position.set(0, FLOOR_1_Y + 1.6, -12.0);
  const ghFire = new THREE.Mesh(
    new THREE.ConeGeometry(0.85, 1.65, 8),
    new THREE.MeshStandardMaterial({ color: 0xff8c2b, emissive: 0xff5400, emissiveIntensity: 2.0 }),
  );
  ghFire.position.set(0, FLOOR_1_Y + 1.0, -11.7);
  group.add(ghHearth, ghFire);
  registerRoomLight(0, FLOOR_1_Y + 9.5, -1.5, 0xffb85c, 18, 30, 5.2);
  registerRoomLight(0, FLOOR_1_Y + 4.8, -9.5, 0xffa43d, 11, 20, 4.5);

  // 1F VIADUCT ENTRANCE HALL (x:-33.5..-17.5, z:-10..9)
  {
    const runner = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.04, 16.5), mats.carpetRunner);
    runner.position.set(-25.5, FLOOR_1_Y + 0.02, -0.5);
    group.add(runner);
    for (const [cx, cz] of [
      [-30.5, -5.5],
      [-20.5, -5.5],
      [-30.5, 4.5],
      [-20.5, 4.5],
    ]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 5.8, 12), mats.marbleFloor);
      pillar.position.set(cx, FLOOR_1_Y + 2.9, cz);
      group.add(pillar);
      addFurnCollider(cx, FLOOR_1_Y, cz, 0.58);
    }
    const receptionTbl = makeRoundPedestalTable(mats, 1.1, 0.85);
    receptionTbl.position.set(-25.5, FLOOR_1_Y, -0.5);
    const candelabra = makeWaxCandelabra(mats, 3);
    candelabra.position.set(-25.5, FLOOR_1_Y + 0.85, -0.5);
    group.add(receptionTbl, candelabra);
    addFurnCollider(-25.5, FLOOR_1_Y, -0.5, 1.0);
    registerRoomLight(-25.5, FLOOR_1_Y + 5.0, -0.5, 0xffd28a, 13, 22);
  }

  // 1F HOGWARTS WASHROOM & TOILETS (x:-33.5..-17.5, z:-31..-14)
  {
    const washParts = [
      { minX: -33.1, maxX: WASHROOM_HOLE.minX, minZ: -30.6, maxZ: -14.4 },
      { minX: WASHROOM_HOLE.maxX, maxX: -17.9, minZ: -30.6, maxZ: -14.4 },
      { minX: WASHROOM_HOLE.minX, maxX: WASHROOM_HOLE.maxX, minZ: -30.6, maxZ: WASHROOM_HOLE.minZ },
      { minX: WASHROOM_HOLE.minX, maxX: WASHROOM_HOLE.maxX, minZ: WASHROOM_HOLE.maxZ, maxZ: -14.4 },
    ];
    for (const wp of washParts) {
      const washTilePart = new THREE.Mesh(
        new THREE.BoxGeometry(wp.maxX - wp.minX, 0.04, wp.maxZ - wp.minZ),
        mats.washroomTile,
      );
      washTilePart.position.set((wp.minX + wp.maxX) * 0.5, FLOOR_1_Y + 0.02, (wp.minZ + wp.maxZ) * 0.5);
      washTilePart.receiveShadow = true;
      group.add(washTilePart);
    }

    for (const wx of [-29.8, -25.5, -21.2]) {
      const winGroup = new THREE.Group();
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 4.1), mats.leadedFrostedGlass);
      const mullionL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 4.35, 0.28), mats.castleStoneTrim);
      mullionL.position.x = -1.2;
      const mullionR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 4.35, 0.28), mats.castleStoneTrim);
      mullionR.position.x = 1.2;
      const transom = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 0.28), mats.castleStoneTrim);
      transom.position.y = 0.55;
      const sill = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.22, 0.42), mats.castleStoneTrim);
      sill.position.y = -2.15;
      winGroup.add(pane, mullionL, mullionR, transom, sill);
      winGroup.position.set(wx, FLOOR_1_Y + 3.45, -30.48);
      group.add(winGroup);
    }

    for (const [cx, cz] of [
      [-28.4, -18.0],
      [-22.6, -18.0],
      [-28.4, -26.2],
      [-22.6, -26.2],
    ]) {
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.45, 0.86), mats.castleStoneTrim);
      plinth.position.set(cx, FLOOR_1_Y + 0.225, cz);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 5.4, 12), mats.marbleFloor);
      shaft.position.set(cx, FLOOR_1_Y + 3.1, cz);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.35, 0.88), mats.castleStoneTrim);
      cap.position.set(cx, FLOOR_1_Y + 5.9, cz);
      group.add(plinth, shaft, cap);
      addFurnCollider(cx, FLOOR_1_Y, cz, 0.48);
    }

    [-18.8, -22.5, -26.2].forEach((sz, idx) => {
      const sink = makeSinkBasinUnit(mats);
      sink.group.position.set(-18.35, FLOOR_1_Y, sz);
      sink.group.rotation.y = -Math.PI / 2;
      group.add(sink.group);
      washroomRipples.push({ mesh: sink.rippleMesh, phase: idx * 1.15 });
      addFurnCollider(-18.35, FLOOR_1_Y, sz, 0.72);
      extraInteractives.push({
        id: `washroom-faucet-${idx}`,
        kind: 'faucet',
        label: 'Sink Faucet',
        x: -18.6,
        y: FLOOR_1_Y + 1.15,
        z: sz,
        mesh: sink.group,
        radius: 2.0,
        streamMesh: sink.streamMesh,
      });
    });

    [-18.8, -22.5, -26.2].forEach((tz, idx) => {
      const stall = makeToiletStall(mats);
      stall.group.position.set(-31.85, FLOOR_1_Y, tz);
      stall.group.rotation.y = Math.PI / 2;
      group.add(stall.group);
      addFurnCollider(-32.25, FLOOR_1_Y, tz, 0.9);
      extraInteractives.push({
        id: `washroom-stall-${idx}`,
        kind: 'stall_door',
        label: 'Oak Stall Door',
        x: -30.65,
        y: FLOOR_1_Y + 1.2,
        z: tz,
        mesh: stall.group,
        radius: 2.2,
        doorPivot: stall.doorPivot,
      });
    });
    group.add(washroomIsland.group);
    addFurnCollider(-25.5, FLOOR_1_Y, -22.1, 1.88);
    extraInteractives.push({
      id: 'washroom-snake-sink',
      kind: 'parsel_sink',
      label: 'Snake-Engraved Brass Sink',
      x: washroomIsland.sinkInteractivePos.x,
      y: washroomIsland.sinkInteractivePos.y,
      z: washroomIsland.sinkInteractivePos.z,
      mesh: washroomIsland.group,
      radius: 3.1,
    });
    registerRoomLight(-25.5, FLOOR_1_Y + 5.2, -22.5, 0xa5d8ff, 14, 24);
  }

  // 1F HOSPITAL WING (x:17.5..33.5, z:-10..9)
  {
    const linenMat = mats.crispShirt;
    for (const bx of [21.2, 25.5, 29.8]) {
      for (const bz of [-4.5, 3.5]) {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.5, 3.1), mats.ironMetal);
        frame.position.set(bx, FLOOR_1_Y + 0.35, bz);
        const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.34, 2.9), linenMat);
        mattress.position.set(bx, FLOOR_1_Y + 0.68, bz);
        const pillow = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.18, 0.55), linenMat);
        pillow.position.set(bx, FLOOR_1_Y + 0.9, bz - 1.0);
        const bedside = makeCarvedTable(mats, 0.65, 0.68, 0.65, isSoftwareGl);
        bedside.position.set(bx + 1.25, FLOOR_1_Y, bz - 0.9);
        const healVial = makePotionBottle(mats, 0xdc2626, 'vial');
        healVial.position.set(bx + 1.25, FLOOR_1_Y + 0.68, bz - 0.9);
        group.add(frame, mattress, pillow, bedside, healVial);
        addFurnCollider(bx, FLOOR_1_Y, bz, 1.2);
      }
    }
    const medCabinet = new THREE.Mesh(new THREE.BoxGeometry(3.8, 3.8, 0.8), mats.oakWood);
    medCabinet.position.set(25.5, FLOOR_1_Y + 1.9, -9.2);
    group.add(medCabinet);
    registerRoomLight(25.5, FLOOR_1_Y + 5.0, -0.5, 0xe0f2fe, 13, 24);
  }

  // 1F COURTYARD CLOISTER ACCESS (x:33.5..51, z:-10..9)
  {
    for (const ax of [37.5, 47.0]) {
      const armor = makeArmorSuit(mats);
      armor.position.set(ax, FLOOR_1_Y, -7.8);
      group.add(armor);
      addFurnCollider(ax, FLOOR_1_Y, -7.8, 0.65);
    }
    const bench = makeCarvedTable(mats, 4.2, 0.55, 1.1, isSoftwareGl);
    bench.position.set(42.2, FLOOR_1_Y, -7.4);
    const brazierPed = makeRoundPedestalTable(mats, 0.75, 0.95);
    brazierPed.position.set(42.2, FLOOR_1_Y, 0.0);
    const candelabra = makeWaxCandelabra(mats, 3);
    candelabra.position.set(42.2, FLOOR_1_Y + 0.95, 0.0);
    group.add(bench, brazierPed, candelabra);
    addFurnCollider(42.2, FLOOR_1_Y, 0.0, 0.85);
    registerRoomLight(42.2, FLOOR_1_Y + 5.0, -0.5, 0xffcc77, 13, 22);
  }

  // 1F FOUNDERS NORTH CLOISTER (x:-11.5..11.5, z:-36.5..-19.2)
  {
    for (const [cx, cz] of [
      [-6.5, -24.5],
      [6.5, -24.5],
      [-6.5, -31.5],
      [6.5, -31.5],
    ]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 5.8, 12), mats.castleStoneTrim);
      col.position.set(cx, FLOOR_1_Y + 2.9, cz);
      group.add(col);
      addFurnCollider(cx, FLOOR_1_Y, cz, 0.6);
    }
    const founderPed = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.35, 1.8), mats.marbleFloor);
    founderPed.position.set(0, FLOOR_1_Y + 0.68, -28.0);
    const founderBook = makeLeatherBook(mats, 0x7c2d12, true);
    founderBook.scale.setScalar(1.3);
    founderBook.position.set(0, FLOOR_1_Y + 1.35, -28.0);
    group.add(founderPed, founderBook);
    addFurnCollider(0, FLOOR_1_Y, -28.0, 1.25);
    registerRoomLight(0, FLOOR_1_Y + 5.0, -28.0, 0xffc878, 13, 24);
  }

  // ==================== FLOOR 2 (y = 9.00) ====================
  // 2F POTIONS CLASSROOM (x:-33.5..-17.5, z:-10..9)
  {
    for (const vz of [-6.8, -2.4, 2.2, 6.6]) {
      const vaultRib = new THREE.Mesh(
        new THREE.TorusGeometry(7.7, 0.22, 8, 20, Math.PI),
        mats.creviceAoStone,
      );
      vaultRib.position.set(-25.5, FLOOR_2_Y + 2.2, vz);
      group.add(vaultRib);
    }
    const potChalkFrame = new THREE.Mesh(new THREE.BoxGeometry(5.1, 2.55, 0.14), mats.oakWood);
    potChalkFrame.position.set(-25.5, FLOOR_2_Y + 2.85, -9.52);
    const potChalkSlate = new THREE.Mesh(new THREE.PlaneGeometry(4.75, 2.22), mats.potionsChalkboard);
    potChalkSlate.position.set(-25.5, FLOOR_2_Y + 2.85, -9.43);
    group.add(potChalkFrame, potChalkSlate);

    const phialColors = [0x10b981, 0xf59e0b, 0x38bdf8, 0xc084fc, 0xef4444];
    const shelfPlacements: Array<{ x: number; z: number; faceRight: boolean }> = [
      { x: -32.85, z: -6.0, faceRight: true },
      { x: -32.85, z: -1.5, faceRight: true },
      { x: -32.85, z: 3.0, faceRight: true },
      { x: -18.15, z: -5.8, faceRight: false },
      { x: -18.15, z: 5.2, faceRight: false },
    ];
    shelfPlacements.forEach((sp, sIdx) => {
      const dir = sp.faceRight ? 1 : -1;
      const backboard = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.8, 3.2), mats.oakWood);
      backboard.position.set(sp.x, FLOOR_2_Y + 1.9, sp.z);
      group.add(backboard);
      for (const sideOff of [-1.52, 1.52]) {
        const upright = new THREE.Mesh(new THREE.BoxGeometry(0.75, 3.8, 0.14), mats.oakWood);
        upright.position.set(sp.x + dir * 0.35, FLOOR_2_Y + 1.9, sp.z + sideOff);
        group.add(upright);
      }
      for (let r = 0; r < 3; r++) {
        const shelfY = FLOOR_2_Y + 0.72 + r * 1.1;
        const plank = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.08, 3.16), mats.oakWood);
        plank.position.set(sp.x + dir * 0.35, shelfY - 0.04, sp.z);
        group.add(plank);
        for (let b = 0; b < 4; b++) {
          const col = phialColors[(sIdx + r + b) % phialColors.length];
          const bottle = makePotionBottle(mats, col, (b + r) % 2 === 0 ? 'flask' : 'vial');
          bottle.position.set(sp.x + dir * 0.47, shelfY, sp.z - 0.96 + b * 0.64);
          group.add(bottle);
        }
      }
    });

    for (const [bx, bz, pCol] of [
      [-29.2, -1.5, 0x10b981],
      [-21.8, -1.5, 0x38bdf8],
      [-29.2, 3.5, 0xf59e0b],
      [-21.8, 3.5, 0xc084fc],
    ] as Array<[number, number, number]>) {
      const bench = makeCarvedTable(mats, 2.4, 0.92, 1.25, isSoftwareGl);
      bench.position.set(bx, FLOOR_2_Y, bz);
      const potCauldron = makeCauldron(mats, pCol, 0.68);
      potCauldron.group.position.set(bx, FLOOR_2_Y + 0.92, bz);
      const sideVial = makePotionBottle(mats, pCol, 'vial');
      sideVial.position.set(bx + 0.78, FLOOR_2_Y + 0.92, bz + 0.25);
      const sideBook = makeLeatherBook(mats, 0x164e38, false);
      sideBook.position.set(bx - 0.76, FLOOR_2_Y + 0.92, bz + 0.18);
      group.add(bench, potCauldron.group, sideVial, sideBook);
      cauldrons.push(potCauldron);
      addFurnCollider(bx, FLOOR_2_Y, bz, 1.1);
    }

    const masterPedestal = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.22, 0.22, 16), mats.castleStoneTrim);
    masterPedestal.position.set(-25.5, FLOOR_2_Y + 0.11, -1.5);
    group.add(masterPedestal);
    masterCauldron = makeCauldron(mats, 0x10b981, 1.08);
    masterCauldron.group.position.set(-25.5, FLOOR_2_Y + 0.22, -1.5);
    group.add(masterCauldron.group);
    cauldrons.push(masterCauldron);
    addFurnCollider(-25.5, FLOOR_2_Y, -1.5, 1.05);
    extraInteractives.push({
      id: 'cauldron-potions-2f',
      kind: 'cauldron',
      label: 'Master Brewing Cauldron',
      x: -25.5,
      y: FLOOR_2_Y + 1.0,
      z: -1.5,
      mesh: masterCauldron.group,
      radius: 2.2,
    });

    const snapeDesk = makeCarvedTable(mats, 3.8, 1.0, 1.25, isSoftwareGl);
    snapeDesk.position.set(-25.5, FLOOR_2_Y, -7.2);
    const snapeBook = makeLeatherBook(mats, 0x14161e, true);
    snapeBook.position.set(-25.5, FLOOR_2_Y + 1.0, -7.2);
    const snapeCandle = makeWaxCandelabra(mats, 1);
    snapeCandle.position.set(-26.8, FLOOR_2_Y + 1.0, -7.3);
    const snapeFlask = makePotionBottle(mats, 0xf59e0b, 'flask');
    snapeFlask.position.set(-24.2, FLOOR_2_Y + 1.0, -7.1);
    group.add(snapeDesk, snapeBook, snapeCandle, snapeFlask);
    addFurnCollider(-25.5, FLOOR_2_Y, -7.2, 1.2);
    registerRoomLight(-25.5, FLOOR_2_Y + 5.2, -1.0, 0x34d399, 14, 24, 2.8);
  }

  // 2F CHARMS CLASSROOM (x:-33.5..-17.5, z:-31..-14)
  {
    for (const [dx, dz] of [
      [-29.0, -25.5],
      [-22.0, -25.5],
      [-29.0, -20.5],
      [-22.0, -20.5],
    ]) {
      const desk = makeCarvedTable(mats, 2.3, 0.88, 1.05, isSoftwareGl);
      desk.position.set(dx, FLOOR_2_Y, dz);
      const book = makeLeatherBook(mats, 0x1e3a8a, true);
      book.position.set(dx - 0.35, FLOOR_2_Y + 0.88, dz);
      group.add(desk, book);
      addFurnCollider(dx, FLOOR_2_Y, dz, 0.95);
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 12, 12),
        new THREE.MeshStandardMaterial({ color: 0x5eead4, emissive: 0x14b8a6, emissiveIntensity: 1.4 }),
      );
      const baseY = FLOOR_2_Y + 1.65;
      orb.position.set(dx + 0.35, baseY, dz);
      group.add(orb);
      charmsFloaters.push({ mesh: orb, baseY, phase: dx + dz });
    }
    const charmsPodium = makeCarvedTable(mats, 3.2, 1.05, 1.1, isSoftwareGl);
    charmsPodium.position.set(-25.5, FLOOR_2_Y, -29.0);
    const charmsCandle = makeWaxCandelabra(mats, 3);
    charmsCandle.position.set(-24.4, FLOOR_2_Y + 1.05, -29.0);
    group.add(charmsPodium, charmsCandle);
    addFurnCollider(-25.5, FLOOR_2_Y, -29.0, 1.1);
    registerRoomLight(-25.5, FLOOR_2_Y + 5.0, -22.5, 0x7dd3fc, 13, 22);
  }

  // 2F TRANSFIGURATION CLASSROOM (x:-11.5..11.5, z:-36.5..-19.2)
  {
    const transBoard = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 2.5, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x1a2621, roughness: 0.9 }),
    );
    transBoard.position.set(0, FLOOR_2_Y + 2.6, -35.8);
    const transDesk = makeCarvedTable(mats, 3.6, 1.0, 1.2, isSoftwareGl);
    transDesk.position.set(0, FLOOR_2_Y, -32.8);
    group.add(transBoard, transDesk);
    addFurnCollider(0, FLOOR_2_Y, -32.8, 1.15);

    for (const [dx, dz] of [
      [-5.2, -28.0],
      [5.2, -28.0],
      [-5.2, -23.5],
      [5.2, -23.5],
    ]) {
      const desk = makeCarvedTable(mats, 2.4, 0.88, 1.05, isSoftwareGl);
      desk.position.set(dx, FLOOR_2_Y, dz);
      const cage = new THREE.Mesh(
        new THREE.CylinderGeometry(0.26, 0.26, 0.52, 8),
        new THREE.MeshStandardMaterial({ color: 0xd9b543, wireframe: true }),
      );
      cage.position.set(dx - 0.5, FLOOR_2_Y + 1.14, dz);
      const goblet = makeGoldenGoblet(mats);
      goblet.position.set(dx + 0.5, FLOOR_2_Y + 0.88, dz);
      const tBook = makeLeatherBook(mats, 0x165938, false);
      tBook.position.set(dx, FLOOR_2_Y + 0.88, dz + 0.14);
      group.add(desk, cage, goblet, tBook);
      addFurnCollider(dx, FLOOR_2_Y, dz, 0.95);
    }
    registerRoomLight(0, FLOOR_2_Y + 5.0, -27.5, 0xffc675, 14, 24);
  }

  // 2F DEFENCE AGAINST THE DARK ARTS (x:17.5..33.5, z:-10..9)
  {
    const galleryDeck = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.3, 14), mats.oakWood);
    galleryDeck.position.set(32.0, FLOOR_2_Y + 4.1, -0.5);
    group.add(galleryDeck);
    for (let rib = -2.2; rib <= 2.2; rib += 0.9) {
      const boneArch = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.08, 6, 14, Math.PI), mats.parchment);
      boneArch.rotation.z = Math.PI;
      boneArch.position.set(25.5, FLOOR_2_Y + 5.6, rib);
      group.add(boneArch);
    }
    const dadaBoard = new THREE.Mesh(
      new THREE.BoxGeometry(4.8, 2.4, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x16211c, roughness: 0.92 }),
    );
    dadaBoard.position.set(25.5, FLOOR_2_Y + 2.4, -9.4);
    const lupinLectern = makeCarvedTable(mats, 2.6, 1.02, 1.05, isSoftwareGl);
    lupinLectern.position.set(25.5, FLOOR_2_Y, -7.2);
    const lupinBook = makeLeatherBook(mats, 0x3b2442, true);
    lupinBook.position.set(25.2, FLOOR_2_Y + 1.02, -7.2);
    const lupinCandle = makeWaxCandelabra(mats, 1);
    lupinCandle.position.set(26.2, FLOOR_2_Y + 1.02, -7.2);
    group.add(dadaBoard, lupinLectern, lupinBook, lupinCandle);
    addFurnCollider(25.5, FLOOR_2_Y, -7.2, 1.15);

    for (const [dx, dz] of [
      [21.5, -1.0],
      [29.0, -1.0],
      [21.5, 3.6],
      [29.0, 3.6],
    ]) {
      const desk = makeCarvedTable(mats, 2.35, 0.88, 1.05, isSoftwareGl);
      desk.position.set(dx, FLOOR_2_Y, dz);
      const book = makeLeatherBook(mats, 0x5c191e, true);
      book.position.set(dx - 0.35, FLOOR_2_Y + 0.88, dz);
      const scroll = makeParchmentScroll(mats);
      scroll.position.set(dx + 0.48, FLOOR_2_Y + 0.88, dz + 0.12);
      scroll.rotation.y = 0.4;
      group.add(desk, book, scroll);
      addFurnCollider(dx, FLOOR_2_Y, dz, 0.95);
    }
    registerRoomLight(25.5, FLOOR_2_Y + 5.2, -0.5, 0xffb85c, 13, 22, 2.5);
  }

  // 2F ARCANE STUDY ANNEX (x:17.5..33.5, z:-31..-14)
  {
    for (const sx of [18.5, 32.5]) {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.0, 4.8, 12.0), mats.bookShelf);
      shelf.position.set(sx, FLOOR_2_Y + 2.4, -22.5);
      group.add(shelf);
    }
    for (const lx of [22.5, 28.5]) {
      const tbl = makeCarvedTable(mats, 1.8, 0.9, 4.8, isSoftwareGl);
      tbl.position.set(lx, FLOOR_2_Y, -22.5);
      const b = makeLeatherBook(mats, 0x3b2442, true);
      b.position.set(lx, FLOOR_2_Y + 0.9, -22.5);
      const c = makeWaxCandelabra(mats, 3);
      c.position.set(lx, FLOOR_2_Y + 0.9, -24.0);
      group.add(tbl, b, c);
      addFurnCollider(lx, FLOOR_2_Y, -22.5, 1.15);
    }
    registerRoomLight(25.5, FLOOR_2_Y + 5.0, -22.5, 0xfcd34d, 13, 22);
  }

  // ==================== FLOOR 3 (y = 15.70) ====================
  // 3F HISTORY OF MAGIC CLASSROOM (x:-33.5..-17.5, z:-10..9)
  {
    for (const ax of [-31.0, -27.5, -23.5, -20.0]) {
      const armorGroup = makeArmorSuit(mats);
      armorGroup.position.set(ax, FLOOR_3_Y, -8.5);
      group.add(armorGroup);
    }
    const binnsPodium = makeCarvedTable(mats, 2.6, 1.12, 1.1, isSoftwareGl);
    binnsPodium.position.set(-25.5, FLOOR_3_Y, -5.8);
    const binnsScroll = makeParchmentScroll(mats);
    binnsScroll.position.set(-25.2, FLOOR_3_Y + 1.12, -5.8);
    const binnsBook = makeLeatherBook(mats, 0x473022, false);
    binnsBook.position.set(-26.0, FLOOR_3_Y + 1.12, -5.8);
    group.add(binnsPodium, binnsScroll, binnsBook);
    addFurnCollider(-25.5, FLOOR_3_Y, -5.8, 1.0);
    for (const [dx, dz] of [
      [-28.5, 0.5],
      [-22.5, 0.5],
      [-28.5, 4.2],
      [-22.5, 4.2],
    ]) {
      const desk = makeCarvedTable(mats, 2.3, 0.88, 1.05, isSoftwareGl);
      desk.position.set(dx, FLOOR_3_Y, dz);
      const scroll = makeParchmentScroll(mats);
      scroll.position.set(dx, FLOOR_3_Y + 0.88, dz);
      group.add(desk, scroll);
      addFurnCollider(dx, FLOOR_3_Y, dz, 0.9);
    }
    registerRoomLight(-25.5, FLOOR_3_Y + 5.0, -0.5, 0xffd48a, 12, 22);
  }

  // 3F GRYFFINDOR COMMON ROOM (x:-33.5..-17.5, z:-31..-14)
  {
    const gryfRug = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.04, 8.5), mats.carpetRunner);
    gryfRug.position.set(-25.5, FLOOR_3_Y + 0.02, -22.5);
    group.add(gryfRug);
    const gryfHearth = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.2, 0.85), mats.castleStoneTrim);
    gryfHearth.position.set(-25.5, FLOOR_3_Y + 1.6, -30.4);
    const gryfFire = new THREE.Mesh(
      new THREE.ConeGeometry(0.7, 1.5, 8),
      new THREE.MeshStandardMaterial({ color: 0xff7b29, emissive: 0xff5400, emissiveIntensity: 2.1 }),
    );
    gryfFire.position.set(-25.5, FLOOR_3_Y + 0.9, -29.9);
    group.add(gryfHearth, gryfFire);

    const gryfMat = mats.createWoolMaterial(0x911d24, 0xd4af37);
    for (const [ax, az, rot] of [
      [-28.5, -24.5, 0.9],
      [-28.5, -20.0, 2.2],
      [-22.5, -24.5, -0.9],
      [-22.5, -20.0, -2.2],
    ]) {
      const chair = makeUpholsteredArmchair(mats, gryfMat);
      chair.position.set(ax, FLOOR_3_Y, az);
      chair.rotation.y = rot;
      group.add(chair);
      addFurnCollider(ax, FLOOR_3_Y, az, 0.9);
    }
    const gryfTbl = makeRoundPedestalTable(mats, 0.95, 0.68);
    gryfTbl.position.set(-25.5, FLOOR_3_Y, -22.2);
    const gryfGoblet = makeGoldenGoblet(mats);
    gryfGoblet.position.set(-25.3, FLOOR_3_Y + 0.68, -22.1);
    const gryfCandle = makeWaxCandelabra(mats, 1);
    gryfCandle.position.set(-25.7, FLOOR_3_Y + 0.68, -22.3);
    group.add(gryfTbl, gryfGoblet, gryfCandle);
    for (let p = 0; p < 3; p++) {
      const portrait = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.4, 0.12), mats.createPortraitMaterial(p));
      portrait.position.set(-29.5 + p * 4.0, FLOOR_3_Y + 3.2, -14.5);
      group.add(portrait);
    }
    registerRoomLight(-25.5, FLOOR_3_Y + 4.8, -22.5, 0xff9d47, 15, 24, 4.2);
  }

  // 3F SLYTHERIN COMMON ROOM (x:-51..-33.5, z:-10..9)
  {
    for (const wz of [-5.5, 0.0, 5.5]) {
      const lakeWin = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.8, 2.8), mats.underwaterGlass);
      lakeWin.position.set(-50.5, FLOOR_3_Y + 2.8, wz);
      group.add(lakeWin);
    }
    const slyMat = mats.createWoolMaterial(0x12472d, 0x34d399);
    for (const [ax, az, rot] of [
      [-45.0, -3.5, 0.4],
      [-39.5, -3.5, -0.4],
      [-45.0, 3.5, 2.7],
      [-39.5, 3.5, -2.7],
    ]) {
      const chair = makeUpholsteredArmchair(mats, slyMat);
      chair.position.set(ax, FLOOR_3_Y, az);
      chair.rotation.y = rot;
      group.add(chair);
      addFurnCollider(ax, FLOOR_3_Y, az, 0.85);
    }
    const slyTable = makeRoundPedestalTable(mats, 1.15, 0.72);
    slyTable.position.set(-42.2, FLOOR_3_Y, 0.0);
    const slyGoblet = makeGoldenGoblet(mats);
    slyGoblet.position.set(-41.8, FLOOR_3_Y + 0.72, 0.15);
    const slyBook = makeLeatherBook(mats, 0x12472d, false);
    slyBook.position.set(-42.5, FLOOR_3_Y + 0.72, -0.15);
    const slyFire = new THREE.Mesh(
      new THREE.ConeGeometry(0.65, 1.4, 8),
      new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 2.0 }),
    );
    slyFire.position.set(-42.2, FLOOR_3_Y + 0.9, 8.1);
    const slyHearth = new THREE.Mesh(new THREE.BoxGeometry(3.6, 3.0, 0.7), mats.castleStoneTrim);
    slyHearth.position.set(-42.2, FLOOR_3_Y + 1.5, 8.5);
    group.add(slyTable, slyGoblet, slyBook, slyHearth, slyFire);
    addFurnCollider(-42.2, FLOOR_3_Y, 0.0, 1.0);
    registerRoomLight(-42.5, FLOOR_3_Y + 4.8, 0.0, 0x10b981, 14, 24, 2.1);
  }

  // 3F HUFFLEPUFF COMMON ROOM (x:-51..-33.5, z:-31..-14)
  {
    const hufBarrelFrame = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.35, 10, 20), mats.oakWood);
    hufBarrelFrame.position.set(-42.2, FLOOR_3_Y + 2.2, -14.1);
    group.add(hufBarrelFrame);
    const hufMat = mats.createWoolMaterial(0xb47b14, 0xfde047);
    for (const [ax, az, rot] of [
      [-46.0, -25.0, 0.5],
      [-38.5, -25.0, -0.5],
      [-46.0, -20.0, 2.2],
    ]) {
      const armchair = makeUpholsteredArmchair(mats, hufMat);
      armchair.position.set(ax, FLOOR_3_Y, az);
      armchair.rotation.y = rot;
      group.add(armchair);
      addFurnCollider(ax, FLOOR_3_Y, az, 0.95);
    }
    const plantLeafMat = new THREE.MeshStandardMaterial({ color: 0x2d6a3e, roughness: 0.75 });
    for (const [px, pz] of [
      [-49.0, -28.0],
      [-35.5, -28.0],
      [-49.0, -16.5],
    ]) {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.32, 0.7, 12), mats.pumpkin);
      pot.position.set(px, FLOOR_3_Y + 0.35, pz);
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 1), plantLeafMat);
      bush.position.set(px, FLOOR_3_Y + 1.05, pz);
      group.add(pot, bush);
    }
    const hufHearth = new THREE.Mesh(new THREE.BoxGeometry(3.8, 3.0, 0.75), mats.castleStoneTrim);
    hufHearth.position.set(-42.2, FLOOR_3_Y + 1.5, -30.4);
    const hufFire = new THREE.Mesh(
      new THREE.ConeGeometry(0.65, 1.35, 8),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 2.0 }),
    );
    hufFire.position.set(-42.2, FLOOR_3_Y + 0.85, -30.0);
    group.add(hufHearth, hufFire);
    registerRoomLight(-42.2, FLOOR_3_Y + 4.8, -22.5, 0xffbe55, 14, 24, 3.6);
  }

  // 3F RAVENCLAW COMMON ROOM (x:-11.5..11.5, z:-36.5..-19.2)
  {
    const ravBlueMat = mats.createWoolMaterial(0x1e3a8a, 0xc99b52);
    for (const [px, pz] of [
      [-7.0, -24.5],
      [7.0, -24.5],
      [-7.0, -32.5],
      [7.0, -32.5],
    ]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 5.8, 12), mats.marbleFloor);
      col.position.set(px, FLOOR_3_Y + 2.9, pz);
      group.add(col);
      addFurnCollider(px, FLOOR_3_Y, pz, 0.6);
    }
    const eaglePlinth = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.8, 2.0), mats.marbleFloor);
    eaglePlinth.position.set(0, FLOOR_3_Y + 0.9, -33.2);
    const eagleBody = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.7, 9), mats.brushedBrass);
    eagleBody.position.set(0, FLOOR_3_Y + 2.6, -33.2);
    const eagleWingL = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.18, 0.55), mats.brushedBrass);
    eagleWingL.position.set(-0.8, FLOOR_3_Y + 2.75, -33.2);
    eagleWingL.rotation.z = 0.42;
    const eagleWingR = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.18, 0.55), mats.brushedBrass);
    eagleWingR.position.set(0.8, FLOOR_3_Y + 2.75, -33.2);
    eagleWingR.rotation.z = -0.42;
    group.add(eaglePlinth, eagleBody, eagleWingL, eagleWingR);
    addFurnCollider(0, FLOOR_3_Y, -33.2, 1.25);

    for (const ax of [-3.4, 3.4]) {
      const chair = makeUpholsteredArmchair(mats, ravBlueMat);
      chair.position.set(ax, FLOOR_3_Y, -26.5);
      chair.rotation.y = ax < 0 ? 0.6 : -0.6;
      group.add(chair);
      addFurnCollider(ax, FLOOR_3_Y, -26.5, 0.9);
    }
    const ravTable = makeRoundPedestalTable(mats, 0.9, 0.68);
    ravTable.position.set(0, FLOOR_3_Y, -26.5);
    const ravBook = makeLeatherBook(mats, 0x1e3f78, true);
    ravBook.position.set(0, FLOOR_3_Y + 0.68, -26.5);
    group.add(ravTable, ravBook);
    registerRoomLight(0, FLOOR_3_Y + 5.0, -28.0, 0x93c5fd, 14, 24);
  }

  // 3F HOGWARTS LIBRARY (x:17.5..33.5, z:-10..9)
  {
    for (let bk = -7.0; bk <= 6.0; bk += 4.2) {
      const shelfL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 5.2, 3.2), mats.bookShelf);
      shelfL.position.set(18.4, FLOOR_3_Y + 2.6, bk);
      const shelfR = new THREE.Mesh(new THREE.BoxGeometry(0.9, 5.2, 3.2), mats.bookShelf);
      shelfR.position.set(32.6, FLOOR_3_Y + 2.6, bk);
      group.add(shelfL, shelfR);
    }
    for (const lx of [22.2, 28.8]) {
      const tbl = makeCarvedTable(mats, 1.7, 0.9, 5.6, isSoftwareGl);
      tbl.position.set(lx, FLOOR_3_Y, -0.5);
      const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.14, 0.38, 10), mats.brushedBrass);
      lampStem.position.set(lx, FLOOR_3_Y + 1.09, -0.5);
      const lamp = new THREE.Mesh(
        new THREE.ConeGeometry(0.28, 0.25, 12),
        new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 1.3 }),
      );
      lamp.position.set(lx, FLOOR_3_Y + 1.32, -0.5);
      const libBook1 = makeLeatherBook(mats, 0x1e355e, true);
      libBook1.position.set(lx, FLOOR_3_Y + 0.9, -2.0);
      const libScroll = makeParchmentScroll(mats);
      libScroll.position.set(lx + 0.3, FLOOR_3_Y + 0.9, 0.8);
      const libCandle = makeWaxCandelabra(mats, 1);
      libCandle.position.set(lx - 0.35, FLOOR_3_Y + 0.9, 1.0);
      group.add(tbl, lampStem, lamp, libBook1, libScroll, libCandle);
      addFurnCollider(lx, FLOOR_3_Y, -2.0, 1.05);
      addFurnCollider(lx, FLOOR_3_Y, 1.0, 1.05);
    }
    for (let b = 0; b < 5; b++) {
      const bg = makeLeatherBook(mats, b % 2 === 0 ? 0x5c191e : 0x1a3829, true);
      const by = FLOOR_3_Y + 3.6 + (b % 3) * 0.65;
      bg.position.set(22 + (b % 3) * 3.2, by, -4.0 + Math.floor(b / 3) * 4.5);
      group.add(bg);
      floatingBooks.push({ mesh: bg, baseY: by, phase: b * 1.1 });
    }
    registerRoomLight(25.5, FLOOR_3_Y + 5.0, -0.5, 0xffcb78, 13, 22);
  }

  // 3F RESTRICTED SECTION (x:17.5..33.5, z:-31..-14)
  {
    for (let bk = -28.0; bk <= -17.5; bk += 4.0) {
      for (const sx of [18.5, 32.5]) {
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.0, 5.2, 3.4), mats.bookShelf);
        shelf.position.set(sx, FLOOR_3_Y + 2.6, bk);
        const chain = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.06, 6, 12), mats.ironMetal);
        chain.position.set(sx + (sx < 25 ? 0.52 : -0.52), FLOOR_3_Y + 2.2, bk);
        chain.rotation.y = Math.PI / 2;
        group.add(shelf, chain);
      }
    }
    const restPedestal = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 1.6), mats.creviceAoStone);
    restPedestal.position.set(25.5, FLOOR_3_Y + 0.55, -24.5);
    const restTome = makeLeatherBook(mats, 0x3b0764, true);
    restTome.scale.setScalar(1.4);
    restTome.position.set(25.5, FLOOR_3_Y + 1.1, -24.5);
    const restRune = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.025, 8, 22), mats.restrictedGlow);
    restRune.rotation.x = Math.PI / 2;
    restRune.position.set(25.5, FLOOR_3_Y + 1.12, -24.5);
    group.add(restPedestal, restTome, restRune);
    addFurnCollider(25.5, FLOOR_3_Y, -24.5, 1.1);
    registerRoomLight(25.5, FLOOR_3_Y + 4.8, -22.5, 0x8b5cf6, 14, 24, 1.8);
  }

  // ==================== FLOOR 4 (y = 22.40) ====================
  // 4F CHAMPIONS TAPESTRY GALLERY (x:-33.5..-17.5, z:-10..9)
  {
    for (const ax of [-30.0, -21.0]) {
      const armor = makeArmorSuit(mats);
      armor.position.set(ax, FLOOR_4_Y, -8.0);
      group.add(armor);
      addFurnCollider(ax, FLOOR_4_Y, -8.0, 0.6);
    }
    const champRunner = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.04, 15.8), mats.carpetRunner);
    champRunner.position.set(-25.5, FLOOR_4_Y + 0.02, -0.5);
    group.add(champRunner);
    for (let p = 0; p < 3; p++) {
      const portrait = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.4, 0.12), mats.createPortraitMaterial(p));
      portrait.position.set(-29.5 + p * 4.0, FLOOR_4_Y + 3.2, -9.4);
      group.add(portrait);
    }
    registerRoomLight(-25.5, FLOOR_4_Y + 5.0, -0.5, 0xffd166, 13, 22);
  }

  // 4F ROOM OF REQUIREMENT (x:-11.5..11.5, z:-36.5..-19.2)
  {
    for (const [px, pz, w, h, d] of [
      [-8.5, -33.0, 2.2, 3.2, 2.2],
      [-6.0, -33.6, 1.8, 2.1, 1.6],
      [8.2, -32.4, 2.4, 3.5, 2.0],
      [5.8, -33.8, 1.7, 2.4, 1.8],
      [-8.8, -25.2, 1.8, 2.0, 2.4],
      [8.6, -25.8, 2.0, 2.2, 2.2],
    ]) {
      const trunk = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats.oakWood);
      trunk.position.set(px, FLOOR_4_Y + h * 0.5, pz);
      group.add(trunk);
      addFurnCollider(px, FLOOR_4_Y, pz, Math.max(w, d) * 0.55);
    }
    const mirrorFrame = new THREE.Mesh(new THREE.BoxGeometry(3.2, 4.8, 0.36), mats.brushedBrass);
    mirrorFrame.position.set(0, FLOOR_4_Y + 2.4, -35.2);
    const mirrorGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.9), mats.pensieveLiquid);
    mirrorGlass.position.set(0, FLOOR_4_Y + 2.4, -34.98);
    group.add(mirrorFrame, mirrorGlass);

    const cg = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.85, 1.0), mats.oakWood);
    base.position.y = 0.42;
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.36, 1.04), mats.brushedBrass);
    lid.position.y = 1.02;
    cg.add(base, lid);
    cg.position.set(0, FLOOR_4_Y, -28.0);
    group.add(cg);
    extraInteractives.push({
      id: 'chest-ror-4f',
      kind: 'chest',
      label: 'Room of Requirement Relic Chest (Cast Alohomora [5])',
      x: 0,
      y: FLOOR_4_Y + 0.7,
      z: -28.0,
      mesh: cg,
      radius: 1.6,
      lidMesh: lid,
    });

    enchantTable = makeEnchantingTable(mats);
    enchantTable.group.position.set(4.8, FLOOR_4_Y, -27.2);
    group.add(enchantTable.group);
    addFurnCollider(4.8, FLOOR_4_Y, -27.2, 1.25);
    extraInteractives.push({
      id: 'enchant-ror-4f',
      kind: 'enchant_table',
      label: 'Enchanting & Artifact Table',
      x: 4.8,
      y: FLOOR_4_Y + 1.1,
      z: -27.2,
      mesh: enchantTable.group,
      radius: 2.3,
    });
    registerRoomLight(0, FLOOR_4_Y + 5.0, -28.0, 0xfde68a, 14, 24);
  }

  // 4F TROPHY & DUELLING HALL (x:17.5..33.5, z:-10..9)
  {
    const duelRing = new THREE.Mesh(
      new THREE.RingGeometry(3.2, 3.65, 28),
      new THREE.MeshStandardMaterial({ color: 0xd4af37, emissive: 0xd4af37, emissiveIntensity: 0.9, side: THREE.DoubleSide }),
    );
    duelRing.rotation.x = -Math.PI / 2;
    duelRing.position.set(25.5, FLOOR_4_Y + 0.04, 1.2);
    group.add(duelRing);

    for (const tx of [20.5, 23.8, 27.2, 30.5]) {
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 1.3, 12), mats.marbleFloor);
      ped.position.set(tx, FLOOR_4_Y + 0.65, -7.5);
      const cup = makeGoldenGoblet(mats);
      cup.scale.setScalar(2.1);
      cup.position.set(tx, FLOOR_4_Y + 1.3, -7.5);
      group.add(ped, cup);
      addFurnCollider(tx, FLOOR_4_Y, -7.5, 0.6);
    }

    const tg = new THREE.Group();
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.25, 2.2, 10), mats.oakWood);
    stand.position.y = 1.1;
    const shield = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 0.95, 0.22, 18),
      new THREE.MeshStandardMaterial({ color: 0x991b1b, emissive: 0xef4444, emissiveIntensity: 0.8 }),
    );
    shield.rotation.x = Math.PI / 2;
    shield.position.y = 2.0;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.07, 8, 20), mats.brushedBrass);
    ring.position.set(0, 2.0, 0.12);
    tg.add(stand, shield, ring);
    tg.position.set(25.5, FLOOR_4_Y, 6.2);
    group.add(tg);
    extraInteractives.push({
      id: 'target-hall-4f',
      kind: 'target',
      label: 'Trophy Hall Duelling Target (Cast Expelliarmus [4])',
      x: 25.5,
      y: FLOOR_4_Y + 2.0,
      z: 6.2,
      mesh: tg,
      radius: 1.5,
    });
    registerRoomLight(25.5, FLOOR_4_Y + 5.2, -0.5, 0xffd166, 14, 24);
  }

  // 4F HERBOLOGY CONSERVATORY BRIDGE (x:17.5..33.5, z:-31..-14)
  {
    const bridgeSkylight = new THREE.Mesh(new THREE.PlaneGeometry(13.2, 9.5), mats.glassRoof);
    bridgeSkylight.rotation.x = Math.PI / 2;
    bridgeSkylight.position.set(25.5, FLOOR_4_Y + 6.0, -22.5);
    group.add(bridgeSkylight);
    for (const [px, pz] of [
      [20.2, -26.5],
      [30.8, -26.5],
      [20.2, -18.5],
      [30.8, -18.5],
    ]) {
      const mandrake = makePottedMandrake(mats);
      mandrake.group.position.set(px, FLOOR_4_Y, pz);
      mandrake.group.scale.setScalar(1.3);
      group.add(mandrake.group);
      addFurnCollider(px, FLOOR_4_Y, pz, 0.6);
    }
    registerRoomLight(25.5, FLOOR_4_Y + 5.0, -22.5, 0xfef08a, 14, 22);
  }

  // 4F HERBOLOGY GREENHOUSE (x:33.5..52, z:-31..-14, CURVED GLASS CONSERVATORY!)
  {
    const ghVault = new THREE.Mesh(
      new THREE.CylinderGeometry(8.6, 8.6, 18.5, 16, 1, true, 0, Math.PI),
      mats.glassRoof,
    );
    ghVault.rotation.z = Math.PI / 2;
    ghVault.position.set(42.7, FLOOR_4_Y + 6.4, -22.5);
    group.add(ghVault);

    for (const gx of [34.5, 37.8, 41.1, 44.4, 47.7, 51.0]) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(8.5, 0.14, 6, 20, Math.PI), mats.ironMetal);
      rib.rotation.y = Math.PI / 2;
      rib.position.set(gx, FLOOR_4_Y + 6.4, -22.5);
      group.add(rib);
    }
    for (const pAng of [0.35, 0.78, 1.25, 1.89, 2.36, 2.79]) {
      const purlin = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 18.2, 6), mats.ironMetal);
      purlin.rotation.z = Math.PI / 2;
      purlin.position.set(42.7, FLOOR_4_Y + 6.4 + Math.sin(pAng) * 8.45, -22.5 + Math.cos(pAng) * 8.45);
      group.add(purlin);
    }
    for (const wz of [-27.2, -22.5, -17.8]) {
      const glassPane = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 4.4), mats.glassRoof);
      glassPane.rotation.y = -Math.PI / 2;
      glassPane.position.set(51.45, FLOOR_4_Y + 3.2, wz);
      group.add(glassPane);
    }

    const sunShaftMat = moonRayMat.clone();
    sunShaftMat.uniforms = {
      uColor: { value: new THREE.Color(0xffe19c) },
      uStrength: { value: 0.12 },
    };
    for (const [rx, rz] of [
      [39.8, -22.5],
      [45.6, -22.5],
    ]) {
      const sunShaft = new THREE.Mesh(new THREE.ConeGeometry(4.1, 11.2, 16, 1, true), sunShaftMat);
      sunShaft.position.set(rx, FLOOR_4_Y + 5.6, rz);
      sunShaft.rotation.z = 0.09;
      group.add(sunShaft);
    }

    for (const [vx, vz, len, ph] of [
      [37.8, -26.2, 2.3, 0.4],
      [41.1, -18.5, 2.1, 1.3],
      [44.4, -26.0, 2.4, 2.1],
      [47.7, -19.0, 2.2, 2.9],
      [41.1, -24.5, 1.8, 3.6],
      [44.4, -20.2, 1.9, 4.2],
    ]) {
      const vine = makeHangingVine(mats, len);
      vine.position.set(vx, FLOOR_4_Y + 8.6, vz);
      group.add(vine);
      hangingVines.push({ mesh: vine, phase: ph });
    }

    const northBedFrame = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.62, 1.7), mats.castleStoneTrim);
    northBedFrame.position.set(42.7, FLOOR_4_Y + 0.31, -29.8);
    const northBedSoil = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.14, 1.35), mats.pottingSoil);
    northBedSoil.position.set(42.7, FLOOR_4_Y + 0.62, -29.8);
    group.add(northBedFrame, northBedSoil);
    addFurnCollider(42.7, FLOOR_4_Y, -29.8, 1.3);

    const benchSpecs: Array<{
      bx: number;
      bz: number;
      plants: Array<{
        offX: number;
        kind: 'tentacula' | 'mandrake' | 'fluxweed' | 'dittany';
        plantName: string;
        ingredientId: IngredientId;
      }>;
    }> = [
      {
        bx: 37.6,
        bz: -26.2,
        plants: [
          { offX: -0.95, kind: 'mandrake', plantName: 'Potted Mandrake', ingredientId: 'mandrake_root' },
          { offX: 0.95, kind: 'tentacula', plantName: 'Venomous Tentacula', ingredientId: 'tentacula_leaf' },
        ],
      },
      {
        bx: 47.4,
        bz: -26.2,
        plants: [
          { offX: -0.95, kind: 'fluxweed', plantName: 'Luminous Fluxweed', ingredientId: 'fluxweed' },
          { offX: 0.95, kind: 'dittany', plantName: 'Essence of Dittany', ingredientId: 'dittany' },
        ],
      },
      {
        bx: 37.6,
        bz: -18.8,
        plants: [
          { offX: -0.95, kind: 'dittany', plantName: 'Essence of Dittany', ingredientId: 'dittany' },
          { offX: 0.95, kind: 'mandrake', plantName: 'Potted Mandrake', ingredientId: 'mandrake_root' },
        ],
      },
      {
        bx: 47.4,
        bz: -18.8,
        plants: [
          { offX: -0.95, kind: 'tentacula', plantName: 'Venomous Tentacula', ingredientId: 'tentacula_leaf' },
          { offX: 0.95, kind: 'fluxweed', plantName: 'Luminous Fluxweed', ingredientId: 'fluxweed' },
        ],
      },
    ];

    let plantIdx = 0;
    for (const bSpec of benchSpecs) {
      const bench = makeCarvedTable(mats, 3.3, 0.88, 1.55, isSoftwareGl);
      bench.position.set(bSpec.bx, FLOOR_4_Y, bSpec.bz);
      group.add(bench);
      addFurnCollider(bSpec.bx, FLOOR_4_Y, bSpec.bz, 1.3);

      for (const pSpec of bSpec.plants) {
        const plantHandle =
          pSpec.kind === 'tentacula'
            ? makeVenomousTentacula(mats)
            : pSpec.kind === 'mandrake'
              ? makePottedMandrake(mats)
              : pSpec.kind === 'fluxweed'
                ? makeGlowingHerbCluster(mats, 0x38bdf8, 'fluxweed')
                : makeGlowingHerbCluster(mats, 0xef4444, 'dittany');

        const px = bSpec.bx + pSpec.offX;
        const py = FLOOR_4_Y + 0.88;
        plantHandle.group.position.set(px, py, bSpec.bz);
        group.add(plantHandle.group);
        extraInteractives.push({
          id: `greenhouse-plant-${plantIdx++}`,
          kind: 'plant',
          label: `Pick ${pSpec.plantName}`,
          plantName: pSpec.plantName,
          ingredientId: pSpec.ingredientId,
          x: px,
          y: py + 0.4,
          z: bSpec.bz,
          mesh: plantHandle.group,
          radius: 1.9,
          crownMesh: plantHandle.crownMesh,
        });
      }
    }

    for (const [fx, fKind] of [
      [37.2, 'mandrake'],
      [40.8, 'dittany'],
      [44.6, 'fluxweed'],
      [48.2, 'tentacula'],
    ] as const) {
      const h =
        fKind === 'tentacula'
          ? makeVenomousTentacula(mats)
          : fKind === 'mandrake'
            ? makePottedMandrake(mats)
            : fKind === 'fluxweed'
              ? makeGlowingHerbCluster(mats, 0x38bdf8, 'fluxweed')
              : makeGlowingHerbCluster(mats, 0xef4444, 'dittany');
      h.group.position.set(fx, FLOOR_4_Y + 0.65, -29.8);
      h.group.scale.setScalar(1.15);
      group.add(h.group);
    }
    registerRoomLight(42.5, FLOOR_4_Y + 5.6, -22.5, 0xffe4a8, 16, 26);
  }

  // ==================== FLOOR 5 (TOP TOWER LEVEL, y = 29.10) ====================
  // 5F DIVINATION TOWER ROOM (x:-33.5..-17.5, z:-31..-14)
  {
    const divRug = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.6, 0.05, 24), mats.patternRug);
    divRug.position.set(-25.5, FLOOR_5_Y + 0.03, -22.5);
    group.add(divRug);

    const crystalMat = new THREE.MeshPhysicalMaterial({
      color: 0xe9d5ff,
      emissive: 0xa855f7,
      emissiveIntensity: 1.25,
      roughness: 0.06,
      clearcoat: 1.0,
    });
    for (const [tx, tz] of [
      [-29.0, -25.5],
      [-22.0, -25.5],
      [-29.0, -19.5],
      [-22.0, -19.5],
    ]) {
      const teaTbl = makeRoundPedestalTable(mats, 0.95, 0.82);
      teaTbl.position.set(tx, FLOOR_5_Y, tz);
      const cStand = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.1, 12), mats.brushedBrass);
      cStand.position.set(tx, FLOOR_5_Y + 0.87, tz);
      const crystal = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 14), crystalMat);
      crystal.position.set(tx, FLOOR_5_Y + 1.14, tz);
      const teacup = makeGoldenGoblet(mats);
      teacup.scale.setScalar(0.65);
      teacup.position.set(tx + 0.45, FLOOR_5_Y + 0.82, tz + 0.22);
      group.add(teaTbl, cStand, crystal, teacup);
      addFurnCollider(tx, FLOOR_5_Y, tz, 0.95);
    }
    registerRoomLight(-25.5, FLOOR_5_Y + 4.8, -22.5, 0xc084fc, 13, 22, 2.2);
  }

  // 5F HEADMASTER'S OFFICE (x:-11.5..11.5, z:-36.5..-19.2)
  {
    const pensieveRim = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.8, 1.15, 18), mats.castleStoneTrim);
    pensieveRim.position.set(-5.8, FLOOR_5_Y + 0.58, -28.0);
    pensieveDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.12, 18), mats.pensieveLiquid);
    pensieveDisc.position.set(-5.8, FLOOR_5_Y + 1.12, -28.0);
    group.add(pensieveRim, pensieveDisc);
    addFurnCollider(-5.8, FLOOR_5_Y, -28.0, 1.15);

    const perchStem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.25, 1.9, 10), mats.brushedBrass);
    perchStem.position.set(6.2, FLOOR_5_Y + 0.95, -28.0);
    const perchBar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.1, 8), mats.brushedBrass);
    perchBar.rotation.z = Math.PI / 2;
    perchBar.position.set(6.2, FLOOR_5_Y + 1.9, -28.0);
    group.add(perchStem, perchBar);

    fawkesGroup = new THREE.Group();
    const fawkesMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xf97316,
      emissiveIntensity: 1.35,
      roughness: 0.35,
    });
    const fBody = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.72, 10), fawkesMat);
    fBody.rotation.x = Math.PI;
    const fTail = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.95, 8), mats.brushedBrass);
    fTail.position.set(0, -0.65, -0.2);
    fTail.rotation.x = 0.5;
    fawkesGroup.add(fBody, fTail);
    fawkesGroup.position.set(6.2, FLOOR_5_Y + 2.25, -28.0);
    group.add(fawkesGroup);
    addFurnCollider(6.2, FLOOR_5_Y, -28.0, 0.8);

    const headDesk = makeCarvedTable(mats, 4.4, 1.05, 1.5, isSoftwareGl);
    headDesk.position.set(0, FLOOR_5_Y, -33.0);
    const headBook = makeLeatherBook(mats, 0x31234a, true);
    headBook.position.set(-0.2, FLOOR_5_Y + 1.05, -32.9);
    const headCandle = makeWaxCandelabra(mats, 3);
    headCandle.position.set(1.4, FLOOR_5_Y + 1.05, -33.0);
    const headScroll = makeParchmentScroll(mats);
    headScroll.position.set(-1.35, FLOOR_5_Y + 1.05, -32.9);
    const headVial = makePotionBottle(mats, 0xf59e0b, 'flask');
    headVial.position.set(-1.7, FLOOR_5_Y + 1.05, -33.2);
    group.add(headDesk, headBook, headCandle, headScroll, headVial);
    addFurnCollider(0, FLOOR_5_Y, -33.0, 1.4);
    registerRoomLight(0, FLOOR_5_Y + 5.0, -28.0, 0xffc66e, 15, 24, 3.0);
  }

  // 5F GRAND TOWER GALLERY (x:17.5..33.5, z:-10..9)
  {
    const galRunner = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.04, 15.0), mats.carpetRunner);
    galRunner.position.set(25.5, FLOOR_5_Y + 0.02, -0.5);
    group.add(galRunner);
    for (const [px, pz] of [
      [20.5, -5.5],
      [30.5, -5.5],
      [20.5, 4.5],
      [30.5, 4.5],
    ]) {
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 1.2, 10), mats.marbleFloor);
      ped.position.set(px, FLOOR_5_Y + 0.6, pz);
      const goblet = makeGoldenGoblet(mats);
      goblet.scale.setScalar(1.6);
      goblet.position.set(px, FLOOR_5_Y + 1.2, pz);
      group.add(ped, goblet);
      addFurnCollider(px, FLOOR_5_Y, pz, 0.65);
    }
    registerRoomLight(25.5, FLOOR_5_Y + 5.0, -0.5, 0x93c5fd, 13, 22);
  }

  // 5F ASTRONOMY TOWER OBSERVATORY (x:17.5..33.5, z:-31..-14, OPEN SKY!)
  {
    for (const [tx, tz, yaw] of [
      [20.8, -26.5, 0.4],
      [25.5, -28.0, 0.0],
      [30.2, -26.5, -0.4],
    ]) {
      const tripod = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.55, 1.4, 3), mats.oakWood);
      tripod.position.set(tx, FLOOR_5_Y + 0.7, tz);
      const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 2.1, 12), mats.brushedBrass);
      scope.position.set(tx, FLOOR_5_Y + 1.65, tz);
      scope.rotation.x = Math.PI / 3;
      scope.rotation.y = yaw;
      group.add(tripod, scope);
      addFurnCollider(tx, FLOOR_5_Y, tz, 0.75);
    }
    orreryInner = new THREE.Group();
    orreryInner.position.set(25.5, FLOOR_5_Y + 5.2, -22.5);
    const oRing1 = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.12, 8, 32), mats.brushedBrass);
    const oRing2 = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.1, 8, 28), mats.brushedBrass);
    oRing2.rotation.x = Math.PI / 3;
    const oSun = new THREE.Mesh(
      new THREE.SphereGeometry(0.65, 14, 12),
      new THREE.MeshStandardMaterial({ color: 0xffe49e, emissive: 0xffb703, emissiveIntensity: 1.7 }),
    );
    orreryInner.add(oRing1, oRing2, oSun);
    group.add(orreryInner);
    registerRoomLight(25.5, FLOOR_5_Y + 4.8, -22.5, 0xfde68a, 13, 24);
  }

  // 5F OWLERY LOOKOUT (x:33.5..51, z:-10..9)
  {
    const owlRingPerch = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, 0.28, 18, 1, true), mats.castleStoneTrim);
    owlRingPerch.position.set(42.2, FLOOR_5_Y + 2.4, -0.5);
    const owlPost = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 3.8, 10), mats.castleStoneTrim);
    owlPost.position.set(42.2, FLOOR_5_Y + 1.9, -0.5);
    group.add(owlRingPerch, owlPost);
    addFurnCollider(42.2, FLOOR_5_Y, -0.5, 0.8);

    const snowyOwlMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.75 });
    const tawnyOwlMat = new THREE.MeshStandardMaterial({ color: 0x7c5338, roughness: 0.8 });
    for (let oi = 0; oi < 8; oi++) {
      const ang = (oi / 8) * Math.PI * 2;
      const og = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.24, 5, 8), oi % 2 === 0 ? snowyOwlMat : tawnyOwlMat);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), oi % 2 === 0 ? snowyOwlMat : tawnyOwlMat);
      head.position.y = 0.24;
      og.add(body, head);
      og.position.set(42.2 + Math.cos(ang) * 3.15, FLOOR_5_Y + 2.8, -0.5 + Math.sin(ang) * 3.15);
      og.rotation.y = -ang + Math.PI / 2;
      group.add(og);
      owlMeshes.push({ mesh: og, baseYaw: og.rotation.y, phase: oi * 1.1 });
    }
    registerRoomLight(42.2, FLOOR_5_Y + 4.8, -0.5, 0xdbeafe, 12, 24);
  }

  // Helper to update Lift Door & Gate visuals + state machine
  const syncLiftDoorMeshes = () => {
    const cabinOpenOffset = liftState.doorOpenAmount * 1.25;
    liftCabin.doorLeft.position.x = -0.02 - cabinOpenOffset;
    liftCabin.doorRight.position.x = 0.02 + cabinOpenOffset;
    liftCabin.setDialFloor(liftState.currentFloor, liftState.targetFloor, liftState.moving);

    for (const fl of [1, 2, 3, 4, 5] as const) {
      const gate = landingGates[fl];
      gate.setIndicator(liftState.currentFloor, liftState.moving);
      const isDockOpen = liftState.currentFloor === fl && !liftState.moving;
      const gateOffset = isDockOpen ? liftState.doorOpenAmount * 1.22 : 0;
      gate.gateLeft.position.x = -0.01 - gateOffset;
      gate.gateRight.position.x = 0.01 + gateOffset;

      if (liftState.targetFloor === fl && liftState.moving) {
        gate.callOrbMat.emissive.setHex(0x38bdf8);
        gate.callOrbMat.emissiveIntensity = 2.2;
      } else if (liftState.currentFloor === fl && liftState.phase === 'idle_open') {
        gate.callOrbMat.emissive.setHex(0x4ade80);
        gate.callOrbMat.emissiveIntensity = 1.6;
      } else {
        gate.callOrbMat.emissive.setHex(0xf59e0b);
        gate.callOrbMat.emissiveIntensity = 1.1;
      }
    }
  };
  syncLiftDoorMeshes();

  return {
    group,
    boxColliders,
    circleColliders,
    extraInteractives,
    triggerWashroomSnakeSink() {
      return washroomIsland.triggerOpenSink();
    },
    isWashroomSinkOpen() {
      return washroomIsland.isSinkOpen();
    },
    getWashroomSinkOpenProgress() {
      return washroomIsland.getSinkOpenProgress();
    },
    setMasterCauldronState(liquidHex: number, bubblingBoost = 2.0) {
      masterCauldron?.setColor(liquidHex, bubblingBoost);
    },
    getMasterCauldronPos() {
      return masterCauldronPos.clone();
    },
    requestLiftFloor(floor: CastleFloorNumber): boolean {
      const targetY = FLOOR_ELEVATIONS[floor];
      if (
        floor === liftState.currentFloor &&
        Math.abs(liftState.cabinY - targetY) < 0.05 &&
        liftState.phase === 'idle_open'
      ) {
        return false;
      }
      liftState.targetFloor = floor;
      if (Math.abs(liftState.cabinY - targetY) < 0.05) {
        liftState.cabinY = targetY;
        liftState.currentFloor = floor;
        liftState.moving = false;
        liftState.phase = 'opening';
        return true;
      }
      liftMoveStartY = liftState.cabinY;
      liftMoveTargetY = targetY;
      liftMoveElapsed = 0;
      liftMoveDuration = Math.max(0.85, Math.abs(liftMoveTargetY - liftMoveStartY) / 7.2);
      liftState.moving = true;
      liftState.phase = liftState.doorOpenAmount > 0.05 ? 'closing' : 'moving';
      return true;
    },
    getLiftState(): LiftRuntimeState {
      return { ...liftState };
    },
    getDynamicLiftBoxColliders(): BoxCollider[] {
      const dynamicBoxes: BoxCollider[] = [];
      for (const fl of [1, 2, 3, 4, 5] as const) {
        const isPassable =
          liftState.currentFloor === fl &&
          !liftState.moving &&
          liftState.doorOpenAmount > 0.72;
        if (!isPassable) {
          const flY = fl === 1 ? CASTLE_BASE_Y : FLOOR_ELEVATIONS[fl];
          dynamicBoxes.push({
            minX: LIFT_SHAFT.minX + 0.1,
            maxX: LIFT_SHAFT.maxX - 0.1,
            minZ: LIFT_SHAFT.entryZ - 0.25,
            maxZ: LIFT_SHAFT.entryZ + 0.22,
            minY: flY,
            maxY: flY + 3.8,
          });
        }
      }
      return dynamicBoxes;
    },
    update(elapsed: number, dt: number, playerPos: THREE.Vector3) {
      // Update 5-story Hogwarts Lift animation & state machine
      const prevY = liftState.cabinY;
      liftState.arrivedFloorThisFrame = null;

      if (liftState.phase === 'closing') {
        liftState.doorOpenAmount = Math.max(0, liftState.doorOpenAmount - dt * 2.6);
        liftState.doorsOpen = false;
        if (liftState.doorOpenAmount <= 0.001) {
          liftState.doorOpenAmount = 0;
          liftState.phase = 'moving';
          liftMoveElapsed = 0;
          liftMoveStartY = liftState.cabinY;
        }
      } else if (liftState.phase === 'moving') {
        liftMoveElapsed = Math.min(liftMoveDuration, liftMoveElapsed + dt);
        const rawT = liftMoveDuration > 0 ? liftMoveElapsed / liftMoveDuration : 1;
        // Smoothstep ease-in-out curve for luxury vertical travel
        const easedT = rawT * rawT * (3 - 2 * rawT);
        liftState.cabinY = THREE.MathUtils.lerp(liftMoveStartY, liftMoveTargetY, easedT);

        // Determine nearest floor for live brass dial updates
        let closestFl: CastleFloorNumber = 1;
        let closestDist = Infinity;
        for (const fl of [1, 2, 3, 4, 5] as const) {
          const d = Math.abs(liftState.cabinY - FLOOR_ELEVATIONS[fl]);
          if (d < closestDist) {
            closestDist = d;
            closestFl = fl;
          }
        }
        liftState.currentFloor = closestFl;

        if (rawT >= 1) {
          liftState.cabinY = liftMoveTargetY;
          liftState.currentFloor = liftState.targetFloor;
          liftState.moving = false;
          liftState.phase = 'opening';
          liftState.arrivedFloorThisFrame = liftState.currentFloor;
        }
      } else if (liftState.phase === 'opening') {
        liftState.doorOpenAmount = Math.min(1, liftState.doorOpenAmount + dt * 2.2);
        if (liftState.doorOpenAmount >= 0.999) {
          liftState.doorOpenAmount = 1;
          liftState.doorsOpen = true;
          liftState.phase = 'idle_open';
        }
      }

      liftState.cabinDeltaY = liftState.cabinY - prevY;
      liftCabin.group.position.y = liftState.cabinY;
      syncLiftDoorMeshes();

      washroomIsland.update(elapsed, dt);

      for (const fb of floatingBooks) {
        fb.mesh.position.y = fb.baseY + Math.sin(elapsed * 1.5 + fb.phase) * 0.22;
        fb.mesh.rotation.y = Math.sin(elapsed * 0.6 + fb.phase) * 0.3;
      }
      for (const ch of cauldrons) {
        ch.update(elapsed);
      }
      enchantTable?.update(elapsed);
      for (const cf of charmsFloaters) {
        cf.mesh.position.y = cf.baseY + Math.sin(elapsed * 2.1 + cf.phase) * 0.32;
      }
      for (const ow of owlMeshes) {
        ow.mesh.rotation.y = ow.baseYaw + Math.sin(elapsed * 1.2 + ow.phase) * 0.4;
      }
      for (const hv of hangingVines) {
        hv.mesh.rotation.z = Math.sin(elapsed * 1.1 + hv.phase) * 0.04;
      }
      if (fawkesGroup) {
        fawkesGroup.position.y = FLOOR_5_Y + 2.25 + Math.sin(elapsed * 2.6) * 0.08;
      }
      if (pensieveDisc) {
        pensieveDisc.rotation.y = elapsed * 0.45;
      }
      if (orreryInner) {
        orreryInner.rotation.y = elapsed * 0.42;
      }
      for (const wr of washroomRipples) {
        const t = ((elapsed * 0.55 + wr.phase) % 1 + 1) % 1;
        const s = 0.55 + t * 2.15;
        wr.mesh.scale.set(s, s, 1);
        const mat = wr.mesh.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.sin(t * Math.PI) * 0.36;
      }

      // Dynamic Proximity Light Pooling across all 5 floors
      const maxActive = isSoftwareGl ? 4 : 7;
      const scored = pooledLights
        .map((pl) => ({ pl, distSq: pl.worldPos.distanceToSquared(playerPos) }))
        .sort((a, b) => a.distSq - b.distSq);

      for (let i = 0; i < scored.length; i++) {
        const { pl, distSq } = scored[i];
        if (i < maxActive && distSq < 1500) {
          const fade = Math.max(0, 1 - Math.sqrt(distSq) / 38);
          const flicker = pl.flickerSpeed > 0 ? 1 + Math.sin(elapsed * pl.flickerSpeed + pl.phase) * 0.09 : 1;
          pl.light.intensity = pl.baseIntensity * fade * flicker;
        } else {
          pl.light.intensity = 0;
        }
      }
    },
  };
}
