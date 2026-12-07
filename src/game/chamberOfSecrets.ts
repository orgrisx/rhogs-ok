import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { FLOOR_1_Y, type BoxCollider } from './castleLayout';
import type { WizardingMaterialLibrary } from './materials';
import type { SpellId } from '../types/game';
import { wizardingAudio } from './audio';

export const CHAMBER_FLOOR_Y = -22.0;
export const CHAMBER_WATER_Y = -22.26;
export const CHAMBER_CEILING_Y = -6.2;

export const WASHROOM_ISLAND_CENTER = {
  x: -25.5,
  y: FLOOR_1_Y,
  z: -22.1,
};

// Coordinates for descending & ascending between 1F Washroom snake sink and Chamber of Secrets
export const CHAMBER_ENTRY_LANDING = {
  x: 0,
  y: CHAMBER_FLOOR_Y,
  z: -37.2,
  yaw: 0, // Facing North (-Z) toward Salazar Slytherin monument & causeway
};

export const WASHROOM_SINK_RETURN_LANDING = {
  x: -25.5,
  y: FLOOR_1_Y,
  z: -18.7,
  yaw: 0,
};

export const CHAMBER_CHUTE_HOLE = {
  x: -25.5,
  y: FLOOR_1_Y,
  z: -20.55,
};

export interface WashroomOctagonalIslandHandle {
  group: THREE.Group;
  sinkInteractivePos: THREE.Vector3;
  chutePortalPos: THREE.Vector3;
  triggerOpenSink: () => boolean;
  isSinkOpen: () => boolean;
  getSinkOpenProgress: () => number;
  update: (elapsed: number, dt: number) => void;
}

export interface ChamberInteractiveSpec {
  id: string;
  kind: 'chamber_portal' | 'basilisk';
  label: string;
  position: THREE.Vector3;
  radius: number;
  mesh: THREE.Group;
}

export interface ChamberOfSecretsHandle {
  group: THREE.Group;
  boxColliders: BoxCollider[];
  interactives: ChamberInteractiveSpec[];
  onBasiliskSpellHit: (spell: SpellId) => string;
  setReflectorsActive: (active: boolean) => void;
  update: (elapsed: number, dt: number, playerPos: THREE.Vector3) => void;
}

function fbm2(x: number, z: number): number {
  let v = 0;
  v += Math.sin(x * 0.27 + z * 0.19) * 0.52;
  v += Math.cos(x * 0.53 - z * 0.41 + 1.3) * 0.28;
  v += Math.sin(x * 1.12 + z * 0.96 - 0.7) * 0.14;
  return v;
}

export function isInsideChamber(x: number, z: number, y: number): boolean {
  return y < -11.0 && x >= -19.5 && x <= 19.5 && z >= -120 && z <= -30;
}

export function resolveChamberFloorY(
  x: number,
  z: number,
  _footY: number,
  fallbackY: number,
): number {
  if (_footY > -11.0) return fallbackY;
  if (x >= -19.5 && x <= 19.5 && z >= -118 && z <= -31) {
    // Return stairs ascending at south vestibule (z = -34.4..-31.5)
    if (z > -34.4 && Math.abs(x) <= 2.8) {
      const t = THREE.MathUtils.clamp((z + 34.4) / 2.6, 0, 1);
      return CHAMBER_FLOOR_Y + t * 1.35;
    }
    // South vestibule, wet stone causeway, or circular Salazar dais
    if (
      (z > -39.6 && Math.abs(x) <= 4.6) ||
      Math.abs(x) <= 3.25 ||
      Math.hypot(x, z + 105.5) <= 6.85
    ) {
      return CHAMBER_FLOOR_Y;
    }
    // Shallow ankle-deep wading along flanking dark water edges
    return CHAMBER_WATER_Y - 0.16;
  }
  return fallbackY;
}

export function clampPlayerInChamber(pos: THREE.Vector3): void {
  if (pos.y > -11.0) return;

  pos.z = THREE.MathUtils.clamp(pos.z, -111.2, -32.2);

  // North circular Salazar Slytherin dais + smooth transition into causeway
  if (pos.z < -99.2) {
    const dz = pos.z + 105.5;
    const daisR = 6.25;
    const maxArcX = Math.sqrt(Math.max(0, daisR * daisR - dz * dz));
    const maxW = pos.z > -100.6 ? Math.max(3.95, maxArcX) : maxArcX;
    pos.x = THREE.MathUtils.clamp(pos.x, -maxW, maxW);
    return;
  }

  // South entrance vestibule & return stairs
  if (pos.z > -39.2) {
    pos.x = THREE.MathUtils.clamp(pos.x, -4.1, 4.1);
    return;
  }

  // Main causeway + shallow water edge (keeps clear of stone serpent pedestals at |x|=6.05)
  pos.x = THREE.MathUtils.clamp(pos.x, -3.95, 3.95);
}

export function clampCameraInChamber(
  _target: THREE.Vector3,
  desired: THREE.Vector3,
  out: THREE.Vector3,
): void {
  out.copy(desired);
  out.x = THREE.MathUtils.clamp(out.x, -15.2, 15.2);
  out.z = THREE.MathUtils.clamp(out.z, -111.6, -32.2);
  out.y = THREE.MathUtils.clamp(out.y, CHAMBER_FLOOR_Y + 0.65, CHAMBER_CEILING_Y - 1.5);
}

function createChamberReflectorShader(isPuddleOverlay: boolean) {
  return {
    name: isPuddleOverlay ? 'ChamberPuddleReflectorShader' : 'ChamberWaterReflectorShader',
    uniforms: {
      color: { value: null },
      tDiffuse: { value: null },
      textureMatrix: { value: null },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform mat4 textureMatrix;
      varying vec4 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = textureMatrix * vec4(position, 1.0);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: isPuddleOverlay
      ? /* glsl */ `
        uniform vec3 color;
        uniform sampler2D tDiffuse;
        uniform float uTime;
        varying vec4 vUv;
        varying vec3 vWorldPos;

        float hash2(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
            mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }
        float fbmPuddle(vec2 p) {
          return noise2(p) * 0.58 + noise2(p * 2.13 + 3.4) * 0.29 + noise2(p * 4.35 - 1.7) * 0.13;
        }

        void main() {
          float pNoise = fbmPuddle(vWorldPos.xz * vec2(0.46, 0.34) + vec2(1.7, -4.2));
          float puddleMask = smoothstep(0.51, 0.61, pNoise);
          if (puddleMask < 0.03) discard;

          vec2 ripple = vec2(
            sin(vWorldPos.z * 7.5 + uTime * 1.4) * 0.008,
            cos(vWorldPos.x * 7.5 - uTime * 1.1) * 0.008
          );
          vec4 projUv = vUv;
          projUv.xy += ripple * projUv.w * 0.45;
          vec4 refl = texture2DProj(tDiffuse, projUv);
          vec3 mixed = mix(vec3(0.03, 0.06, 0.065), refl.rgb * color, 0.72);
          float fresnelEdge = 0.42 + 0.38 * puddleMask;
          gl_FragColor = vec4(mixed, puddleMask * fresnelEdge);
        }
      `
      : /* glsl */ `
        uniform vec3 color;
        uniform sampler2D tDiffuse;
        uniform float uTime;
        varying vec4 vUv;
        varying vec3 vWorldPos;

        void main() {
          float w1 = sin(vWorldPos.x * 2.1 + vWorldPos.z * 1.3 + uTime * 1.55);
          float w2 = cos(vWorldPos.x * 3.4 - vWorldPos.z * 2.2 - uTime * 1.15);
          vec4 projUv = vUv;
          projUv.x += (w1 * 0.022 + w2 * 0.014) * projUv.w;
          projUv.y += (w2 * 0.018 - w1 * 0.012) * projUv.w;

          vec4 refl = texture2DProj(tDiffuse, projUv);
          vec3 deepObsidian = vec3(0.018, 0.045, 0.044);
          vec3 waterCol = mix(deepObsidian, refl.rgb * color, 0.68);
          float shimmer = max(0.0, w1 * w2) * 0.035;
          gl_FragColor = vec4(waterCol + vec3(0.04, 0.14, 0.12) * shimmer, 1.0);
        }
      `,
  };
}

/**
 * Builds the iconic ornate octagonal stone washbasin island inside 1F Hogwarts Washroom,
 * complete with a brass snake-engraved faucet on the south (+Z) sink that slides open
 * to expose the subterranean stone chute descending into the Chamber of Secrets.
 */
export function buildWashroomOctagonalIsland(
  mats: WizardingMaterialLibrary,
  isSoftwareGl: boolean,
): WashroomOctagonalIslandHandle {
  const group = new THREE.Group();
  const cx = WASHROOM_ISLAND_CENTER.x;
  const cy = WASHROOM_ISLAND_CENTER.y;
  const cz = WASHROOM_ISLAND_CENTER.z;
  group.position.set(cx, cy, cz);

  // Central octagonal stone pier + carved cornice + Gothic pinnacle
  const pierPlinth = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 1.04, 0.34, 8),
    mats.castleStoneTrim,
  );
  pierPlinth.position.y = 0.17;
  pierPlinth.rotation.y = Math.PI / 8;
  group.add(pierPlinth);

  const pierCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.84, 0.88, 3.25, 8),
    mats.castleStone,
  );
  pierCore.position.y = 1.9;
  pierCore.rotation.y = Math.PI / 8;
  pierCore.castShadow = !isSoftwareGl;
  pierCore.receiveShadow = true;
  group.add(pierCore);

  // Corner colonnettes around octagonal pier
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.095, 2.75, 8),
      mats.marbleFloor,
    );
    shaft.position.set(Math.sin(a) * 0.85, 1.9, Math.cos(a) * 0.85);
    group.add(shaft);
  }

  const pierCap = new THREE.Mesh(
    new THREE.CylinderGeometry(1.06, 0.86, 0.42, 8),
    mats.castleStoneTrim,
  );
  pierCap.position.y = 3.65;
  pierCap.rotation.y = Math.PI / 8;
  group.add(pierCap);

  const finialRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.68, 0.055, 8, 16),
    mats.brushedBrass,
  );
  finialRing.rotation.x = Math.PI / 2;
  finialRing.position.y = 3.92;
  group.add(finialRing);

  const brassOrbMat = new THREE.MeshPhysicalMaterial({
    color: 0xd4af37,
    metalness: 0.9,
    roughness: 0.22,
  });

  const sinkStoneMat = mats.castleStoneTrim;
  const mirrorMat = new THREE.MeshPhysicalMaterial({
    color: 0x7b98aa,
    metalness: 0.88,
    roughness: 0.12,
    clearcoat: 0.9,
  });

  // Helper building one individual wedge sink station around radius 1.38
  const makeStationUnit = (isSnakeFaucet: boolean): THREE.Group => {
    const unit = new THREE.Group();

    const counter = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.22, 0.72), sinkStoneMat);
    counter.position.set(0, 0.82, 1.38);
    counter.castShadow = !isSoftwareGl;
    counter.receiveShadow = true;

    const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.72, 0.56), mats.castleStone);
    pedestal.position.set(0, 0.36, 1.24);
    pedestal.receiveShadow = true;

    // Scalloped porcelain sink bowl
    const bowlOuter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.21, 0.2, 14),
      mats.porcelainGlaze,
    );
    bowlOuter.position.set(0, 0.88, 1.44);

    const waterDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.24, 14),
      mats.washroomWater,
    );
    waterDisc.rotation.x = -Math.PI / 2;
    waterDisc.position.set(0, 0.96, 1.44);

    // Ornate mirror set into octagonal stone face above the sink
    const mirrorFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 1.22, 0.08),
      isSnakeFaucet ? mats.brushedBrass : mats.castleStoneTrim,
    );
    mirrorFrame.position.set(0, 1.82, 0.9);
    const mirrorPane = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1.06), mirrorMat);
    mirrorPane.position.set(0, 1.82, 0.945);

    // Faucet tap
    const faucetMat = isSnakeFaucet ? brassOrbMat : mats.chromeMetal;
    const faucetStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.042, 0.24, 10),
      faucetMat,
    );
    faucetStem.position.set(0, 1.04, 1.15);

    const spoutCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.14, 1.15),
      new THREE.Vector3(0, 1.24, 1.24),
      new THREE.Vector3(0, 1.18, 1.36),
    ]);
    const spout = new THREE.Mesh(new THREE.TubeGeometry(spoutCurve, 10, 0.024, 8, false), faucetMat);

    for (const side of [-1, 1]) {
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.024, 0.07, 8), faucetMat);
      knob.position.set(side * 0.14, 0.98, 1.16);
      unit.add(knob);
    }

    if (isSnakeFaucet) {
      // Engraved brass serpent coiled prominently around the Parseltongue tap
      const coilCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.07, 0.96, 1.13),
        new THREE.Vector3(0.07, 1.02, 1.17),
        new THREE.Vector3(-0.06, 1.09, 1.14),
        new THREE.Vector3(0.055, 1.15, 1.19),
        new THREE.Vector3(0, 1.2, 1.26),
      ]);
      const snakeBody = new THREE.Mesh(
        new THREE.TubeGeometry(coilCurve, 18, 0.022, 8, false),
        brassOrbMat,
      );
      const snakeHead = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.1, 6), brassOrbMat);
      snakeHead.rotation.x = Math.PI * 0.48;
      snakeHead.position.set(0, 1.21, 1.31);

      const eyeMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
      for (const sx of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 6), eyeMat);
        eye.position.set(sx * 0.018, 1.225, 1.31);
        unit.add(eye);
      }

      const emblemHalo = new THREE.Mesh(
        new THREE.RingGeometry(0.09, 0.135, 16),
        new THREE.MeshBasicMaterial({
          color: 0x34d399,
          transparent: true,
          opacity: 0.45,
          side: THREE.DoubleSide,
        }),
      );
      emblemHalo.position.set(0, 1.08, 1.17);
      unit.add(snakeBody, snakeHead, emblemHalo);
    }

    unit.add(counter, pedestal, bowlOuter, waterDisc, mirrorFrame, mirrorPane, faucetStem, spout);
    return unit;
  };

  // Station 0 (angle 0 = +Z facing Washroom doorway) is the retracting Snake-Engraved Sink!
  const slidingSinkGroup = new THREE.Group();
  const snakeStation = makeStationUnit(true);
  slidingSinkGroup.add(snakeStation);
  group.add(slidingSinkGroup);

  // Remaining 7 octagonal stations (static around island)
  for (let i = 1; i < 8; i++) {
    const st = makeStationUnit(false);
    st.rotation.y = (i / 8) * Math.PI * 2;
    group.add(st);
  }

  // Hidden subterranean stone chute revealed when snake sink slides inward/open
  const chuteGroup = new THREE.Group();
  chuteGroup.position.set(0, 0, 1.55);

  const chuteRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.76, 0.11, 8, 18),
    mats.caveRock,
  );
  chuteRim.rotation.x = Math.PI / 2;
  chuteRim.position.y = 0.05;

  const chuteVoid = new THREE.Mesh(
    new THREE.CircleGeometry(0.72, 18),
    new THREE.MeshBasicMaterial({ color: 0x030706 }),
  );
  chuteVoid.rotation.x = -Math.PI / 2;
  chuteVoid.position.y = 0.032;

  // Visible carved descending wet masonry chute lip inside rim
  const chuteShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.72, 0.62, 1.1, 14, 1, true),
    mats.caveRock,
  );
  chuteShaft.position.y = -0.5;
  chuteShaft.material.side = THREE.DoubleSide;

  const chuteEmeraldGlow = new THREE.PointLight(0x10b981, 0, 7.5, 1.6);
  chuteEmeraldGlow.position.set(0, 0.35, 0.05);

  chuteGroup.add(chuteRim, chuteVoid, chuteShaft, chuteEmeraldGlow);
  chuteGroup.visible = false;
  group.add(chuteGroup);

  let sinkOpened = false;
  let openProgress = 0;

  return {
    group,
    sinkInteractivePos: new THREE.Vector3(cx, cy + 1.05, cz + 1.58),
    chutePortalPos: new THREE.Vector3(cx, cy + 0.6, cz + 1.58),
    triggerOpenSink() {
      if (sinkOpened) return false;
      sinkOpened = true;
      wizardingAudio.playParseltongueHiss();
      return true;
    },
    isSinkOpen() {
      return sinkOpened;
    },
    getSinkOpenProgress() {
      return openProgress;
    },
    update(elapsed: number, dt: number) {
      const target = sinkOpened ? 1 : 0;
      if (Math.abs(openProgress - target) > 0.001) {
        openProgress = THREE.MathUtils.damp(openProgress, target, 2.3, dt);
      } else {
        openProgress = target;
      }

      // Smoothly retract the snake-engraved sink pedestal inward/sideways & open the chute
      slidingSinkGroup.position.z = -openProgress * 0.92;
      slidingSinkGroup.position.x = openProgress * 0.85;
      slidingSinkGroup.rotation.y = openProgress * 0.48;
      slidingSinkGroup.position.y = -openProgress * 0.12;

      chuteGroup.visible = openProgress > 0.08;
      if (chuteGroup.visible) {
        chuteEmeraldGlow.intensity = (3.4 + Math.sin(elapsed * 3.1) * 0.65) * openProgress;
      }
    },
  };
}

/**
 * Builds one monumental carved stone serpent head emerging from the Chamber water.
 */
function makeMonumentalStoneSerpent(
  stoneMat: THREE.Material,
  trimMat: THREE.Material,
  aoMat: THREE.Material,
  side: -1 | 1,
  isSoftwareGl: boolean,
): THREE.Group {
  const g = new THREE.Group();

  // Submerged coiled stone plinth pedestal
  const basePlinth = new THREE.Mesh(
    new THREE.CylinderGeometry(1.55, 1.85, 2.2, 8),
    aoMat,
  );
  basePlinth.position.y = -0.35;
  basePlinth.receiveShadow = true;

  // Massive curving serpent neck arching up and inward toward the walkway
  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.3, 0),
    new THREE.Vector3(0, 2.2, -0.22),
    new THREE.Vector3(0, 4.15, 0.38),
    new THREE.Vector3(0, 5.15, 1.25),
  ]);
  const neckGeo = new THREE.TubeGeometry(neckCurve, 14, 0.82, 8, false);
  // Taper upper neck slightly and add rugged stone scale facets
  const pos = neckGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const py = pos.getY(i);
    const scale = 1.0 - THREE.MathUtils.clamp((py - 0.3) / 6.5, 0, 0.25);
    pos.setX(i, pos.getX(i) * scale * 1.08);
  }
  neckGeo.computeVertexNormals();
  const neckMesh = new THREE.Mesh(neckGeo, stoneMat);
  neckMesh.castShadow = !isSoftwareGl;
  neckMesh.receiveShadow = true;

  // Dorsal carved stone neck plates
  for (let s = 0; s < 5; s++) {
    const t = 0.2 + s * 0.16;
    const pt = neckCurve.getPoint(t);
    const plate = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.56, 4), trimMat);
    plate.position.set(pt.x, pt.y + 0.35, pt.z - 0.65);
    plate.rotation.x = -0.75;
    g.add(plate);
  }

  // Sculpted Giant Serpent Head (open jaws facing +Z local = inward toward causeway)
  const head = new THREE.Group();
  head.position.set(0, 5.25, 1.38);

  // Upper cranium & armored snout
  const cranium = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.85, 1.75), stoneMat);
  cranium.position.set(0, 0.32, 0.28);
  cranium.castShadow = !isSoftwareGl;

  const snout = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.6, 1.48), trimMat);
  snout.position.set(0, 0.24, 1.45);
  snout.rotation.x = 0.08;

  // Angular fierce brow ridges + deep dark stone eye sockets
  const eyeSocketMat = new THREE.MeshStandardMaterial({
    color: 0x0a1312,
    roughness: 0.92,
    emissive: 0x0a2e25,
    emissiveIntensity: 0.35,
  });
  for (const sx of [-1, 1]) {
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.24, 0.95), trimMat);
    brow.position.set(sx * 0.68, 0.62, 0.65);
    brow.rotation.z = sx * -0.24;
    brow.rotation.y = sx * 0.15;

    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), eyeSocketMat);
    socket.position.set(sx * 0.64, 0.42, 0.85);

    const hornRidge = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.82, 5), aoMat);
    hornRidge.position.set(sx * 0.66, 0.68, -0.35);
    hornRidge.rotation.x = -0.82;
    hornRidge.rotation.z = sx * -0.35;
    head.add(brow, socket, hornRidge);
  }

  // Hinged wide-open Lower Jaw
  const lowerJaw = new THREE.Group();
  lowerJaw.position.set(0, -0.1, 0.32);
  lowerJaw.rotation.x = 0.46; // Gaping open jaws!

  const jawBone = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.38, 1.88), stoneMat);
  jawBone.position.set(0, -0.14, 0.92);
  lowerJaw.add(jawBone);

  // Curved sharp stone fangs (upper + lower jaws)
  const fangMat = trimMat;
  for (const sx of [-1, 1]) {
    const upperFang = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.56, 6), fangMat);
    upperFang.rotation.x = Math.PI;
    upperFang.position.set(sx * 0.46, -0.18, 1.92);
    head.add(upperFang);

    const midTooth = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.32, 5), fangMat);
    midTooth.rotation.x = Math.PI;
    midTooth.position.set(sx * 0.48, -0.1, 1.42);
    head.add(midTooth);

    const lowerFang = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.42, 6), fangMat);
    lowerFang.position.set(sx * 0.4, 0.16, 1.65);
    lowerJaw.add(lowerFang);
  }

  // Curling carved stone tongue emerging inside open jaws
  const tongueCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.04, 0.65),
    new THREE.Vector3(0, -0.18, 1.35),
    new THREE.Vector3(0, -0.32, 1.98),
  ]);
  const stoneTongue = new THREE.Mesh(
    new THREE.TubeGeometry(tongueCurve, 8, 0.08, 6, false),
    aoMat,
  );
  head.add(stoneTongue, cranium, snout, lowerJaw);

  // Emerald torch sconce set at water pedestal base facing the walkway
  const sconce = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.16, 0.5, 6), aoMat);
  sconce.position.set(0, 0.95, 1.48);
  const sconceFlame = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.22, 1),
    new THREE.MeshBasicMaterial({ color: 0x34d399 }),
  );
  sconceFlame.position.set(0, 1.32, 1.48);

  g.add(basePlinth, neckMesh, head, sconce, sconceFlame);

  // Face inward toward the center causeway, slightly angled forward (+Z toward visitor)
  g.rotation.y = side === -1 ? Math.PI * 0.36 : -Math.PI * 0.36;
  return g;
}

/**
 * Builds the colossal Salazar Slytherin carved bearded wizard head emerging from the North cavern wall.
 */
function makeSalazarMonument(
  stoneMat: THREE.Material,
  trimMat: THREE.Material,
  aoMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();

  // Giant cranium & forehead cliff
  const cranium = new THREE.Mesh(new THREE.BoxGeometry(8.2, 6.2, 4.4), stoneMat);
  cranium.position.set(0, 10.6, 0);

  const browRidge = new THREE.Mesh(new THREE.BoxGeometry(7.8, 1.1, 2.2), trimMat);
  browRidge.position.set(0, 9.6, 2.1);

  // Deep gaunt cheek planes
  for (const sx of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.6, 2.6), stoneMat);
    cheek.position.set(sx * 2.5, 7.6, 1.5);
    cheek.rotation.y = sx * -0.25;

    const eyeHollow = new THREE.Mesh(
      new THREE.BoxGeometry(1.55, 0.85, 0.9),
      new THREE.MeshBasicMaterial({ color: 0x040b0a }),
    );
    eyeHollow.position.set(sx * 1.85, 8.75, 2.25);
    g.add(cheek, eyeHollow);
  }

  // Prominent straight sculpted wizard nose bridge
  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.75, 1.85), trimMat);
  nose.position.set(0, 7.85, 2.55);
  nose.rotation.x = -0.14;

  // Massive cascading ribbed stone beard flanking a dark hollow Basilisk cavern mouth
  for (let b = -3; b <= 3; b++) {
    if (Math.abs(b) <= 1) continue; // Leave center open for the Basilisk cavern mouth!
    const bx = b * 1.08;
    const h = 6.2 - Math.abs(b) * 0.55;
    const strand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.42, h, 7),
      b % 2 === 0 ? stoneMat : aoMat,
    );
    strand.position.set(bx, h * 0.5 + 0.1, 2.05 - Math.abs(b) * 0.16);
    g.add(strand);
  }

  // Sculpted mustache & arch lintel framing the dark circular mouth entrance
  for (const sx of [-1, 1]) {
    const mustache = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.78, 1.55), trimMat);
    mustache.position.set(sx * 1.45, 5.75, 2.3);
    mustache.rotation.z = sx * -0.22;
    g.add(mustache);
  }

  const mouthArch = new THREE.Mesh(
    new THREE.TorusGeometry(2.35, 0.55, 8, 18, Math.PI),
    aoMat,
  );
  mouthArch.position.set(0, 2.6, 2.05);

  const mouthAbyss = new THREE.Mesh(
    new THREE.CircleGeometry(2.3, 18),
    new THREE.MeshBasicMaterial({ color: 0x020605 }),
  );
  mouthAbyss.position.set(0, 2.45, 1.42);

  g.add(cranium, browRidge, nose, mouthArch, mouthAbyss);
  return g;
}

/**
 * Builds the living articulated Giant Basilisk Serpent with horned head, glowing yellow eyes,
 * hinged fanged jaw, forked tongue, dorsal scale crest, and 20-segment undulating body.
 */
function makeLivingBasilisk(isSoftwareGl: boolean) {
  const root = new THREE.Group();

  const scaleMat = new THREE.MeshPhysicalMaterial({
    color: 0x163826,
    roughness: 0.34,
    metalness: 0.18,
    clearcoat: 0.48,
    clearcoatRoughness: 0.28,
    emissive: 0x071d12,
    emissiveIntensity: 0.35,
  });
  const bellyMat = new THREE.MeshStandardMaterial({
    color: 0x2b3e28,
    roughness: 0.55,
    metalness: 0.08,
  });
  const crestMat = new THREE.MeshStandardMaterial({
    color: 0x0e2217,
    roughness: 0.48,
    metalness: 0.22,
  });
  const fangMat = new THREE.MeshStandardMaterial({
    color: 0xf4f1e6,
    roughness: 0.22,
    metalness: 0.05,
  });
  const eyeGlowMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0a0904 });
  const tongueMat = new THREE.MeshBasicMaterial({ color: 0xdc2626 });

  // Head assembly (local +Z is forward facing direction)
  const headGroup = new THREE.Group();
  const skull = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.72, 1.65), scaleMat);
  skull.position.set(0, 0.16, 0.2);
  skull.castShadow = !isSoftwareGl;

  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.52, 1.2), scaleMat);
  snout.position.set(0, 0.1, 1.32);

  for (const sx of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.78, 5), crestMat);
    horn.position.set(sx * 0.46, 0.56, -0.35);
    horn.rotation.x = -0.92;
    horn.rotation.z = sx * -0.28;

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.72), crestMat);
    brow.position.set(sx * 0.52, 0.44, 0.52);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), eyeGlowMat);
    eye.position.set(sx * 0.53, 0.24, 0.65);

    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, 0.08), pupilMat);
    slit.position.set(sx * 0.65, 0.24, 0.65);

    const fang = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.36, 6), fangMat);
    fang.rotation.x = Math.PI;
    fang.position.set(sx * 0.3, -0.18, 1.68);
    headGroup.add(horn, brow, eye, slit, fang);
  }

  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, -0.12, 0.1);
  const lowerJaw = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.28, 1.58), bellyMat);
  lowerJaw.position.set(0, -0.1, 0.88);
  jawPivot.add(lowerJaw);

  const tongueGroup = new THREE.Group();
  tongueGroup.position.set(0, -0.14, 1.72);
  const tongueBase = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.025, 0.75), tongueMat);
  tongueBase.position.z = 0.35;
  tongueGroup.add(tongueBase);
  for (const sx of [-1, 1]) {
    const fork = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.02, 0.32), tongueMat);
    fork.position.set(sx * 0.08, 0, 0.82);
    fork.rotation.y = sx * 0.38;
    tongueGroup.add(fork);
  }

  const eyeLight = new THREE.PointLight(0xfacc15, 6.2, 14, 1.5);
  eyeLight.position.set(0, 0.35, 1.45);

  headGroup.add(skull, snout, jawPivot, tongueGroup, eyeLight);
  root.add(headGroup);

  // 20 articulated scaled body segments tapering smoothly to tail tip
  const segments: THREE.Group[] = [];
  const segCount = 20;
  for (let i = 0; i < segCount; i++) {
    const t = i / (segCount - 1);
    const radius = THREE.MathUtils.lerp(0.64, 0.14, t);
    const segGroup = new THREE.Group();

    const bodyCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.94, radius, 1.52, 10),
      scaleMat,
    );
    bodyCyl.rotation.x = Math.PI / 2;
    bodyCyl.castShadow = !isSoftwareGl;

    const bellyPlate = new THREE.Mesh(
      new THREE.BoxGeometry(radius * 1.15, radius * 0.5, 1.38),
      bellyMat,
    );
    bellyPlate.position.y = -radius * 0.62;

    const dorsalSpine = new THREE.Mesh(
      new THREE.ConeGeometry(radius * 0.26, radius * 0.85, 4),
      crestMat,
    );
    dorsalSpine.position.y = radius * 1.1;
    dorsalSpine.rotation.x = -0.35;

    segGroup.add(bodyCyl, bellyPlate, dorsalSpine);
    root.add(segGroup);
    segments.push(segGroup);
  }

  return {
    root,
    headGroup,
    jawPivot,
    tongueGroup,
    scaleMat,
    eyeLight,
    segments,
  };
}

/**
 * Builds the Chamber of Secrets Main Hall (`y = -22.0`), flanking dark reflective water channels,
 * 12 towering carved stone serpent heads, wet flagstone causeway with puddle reflections,
 * colossal Salazar Slytherin monument, and interactive Giant Basilisk.
 */
export function buildChamberOfSecrets(
  mats: WizardingMaterialLibrary,
  isSoftwareGl: boolean,
  mistTex: THREE.CanvasTexture,
): ChamberOfSecretsHandle {
  const group = new THREE.Group();
  const boxColliders: BoxCollider[] = [];
  const interactives: ChamberInteractiveSpec[] = [];

  // Damp dark limestone & mossy carved stone materials tailored to the Chamber
  const wetStoneMat = mats.caveRock.clone();
  wetStoneMat.color.setHex(0x27312e);
  wetStoneMat.roughness = 0.42;
  wetStoneMat.metalness = 0.08;

  const carvedSerpentMat = mats.creviceAoStone.clone();
  carvedSerpentMat.color.setHex(0x36423d);
  carvedSerpentMat.roughness = 0.56;

  const serpentTrimMat = mats.castleStoneTrim.clone();
  serpentTrimMat.color.setHex(0x4c5852);
  serpentTrimMat.roughness = 0.48;

  const dampWalkwayMat = mats.interiorStoneFloor.clone();
  dampWalkwayMat.color.setHex(0x252d2b);
  dampWalkwayMat.roughness = 0.34;
  dampWalkwayMat.clearcoat = 0.42;
  dampWalkwayMat.clearcoatRoughness = 0.22;

  // 1. Subterranean Cavern Enclosure (Walls + Vaulted Ribbed Ceiling + Deep Pool Bed)
  const deepWaterBed = new THREE.Mesh(
    new THREE.PlaneGeometry(36, 92),
    new THREE.MeshStandardMaterial({ color: 0x030808, roughness: 0.95 }),
  );
  deepWaterBed.rotation.x = -Math.PI / 2;
  deepWaterBed.position.set(0, CHAMBER_WATER_Y - 1.25, -74);
  group.add(deepWaterBed);

  // Left, Right, North, South cavern walls
  const wallGeoSide = new THREE.BoxGeometry(2.4, 18.5, 92);
  for (const sx of [-1, 1]) {
    const wall = new THREE.Mesh(wallGeoSide, wetStoneMat);
    wall.position.set(sx * 16.8, CHAMBER_FLOOR_Y + 7.8, -74);
    wall.receiveShadow = true;
    group.add(wall);
  }
  const northWall = new THREE.Mesh(new THREE.BoxGeometry(36, 19.5, 4.0), wetStoneMat);
  northWall.position.set(0, CHAMBER_FLOOR_Y + 8.0, -117.5);
  const southWall = new THREE.Mesh(new THREE.BoxGeometry(36, 18.5, 3.0), wetStoneMat);
  southWall.position.set(0, CHAMBER_FLOOR_Y + 7.8, -30.5);
  group.add(northWall, southWall);

  // Ribbed dark cavern ceiling + vaulted Gothic stone ribs
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(36, 92), wetStoneMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, CHAMBER_CEILING_Y, -74);
  group.add(ceiling);

  for (let z = -39; z >= -108; z -= 11) {
    const ribArch = new THREE.Mesh(
      new THREE.TorusGeometry(15.6, 0.72, 7, 22, Math.PI),
      carvedSerpentMat,
    );
    ribArch.position.set(0, CHAMBER_FLOOR_Y + 1.2, z);
    group.add(ribArch);
  }

  // Displaced jagged stone stalactites hanging from vaulted cavern ceiling
  const baseStalactite = new THREE.ConeGeometry(0.45, 3.4, 7, 4);
  const stPos = baseStalactite.attributes.position;
  for (let i = 0; i < stPos.count; i++) {
    const vx = stPos.getX(i);
    const vy = stPos.getY(i);
    const vz = stPos.getZ(i);
    const j = fbm2(vx * 3.1 + vy * 1.4, vz * 3.1 - vy * 1.2);
    stPos.setXYZ(i, vx * (1 + j * 0.25), vy, vz * (1 + j * 0.25));
  }
  baseStalactite.computeVertexNormals();

  for (let i = 0; i < 42; i++) {
    const sx = ((i * 73) % 28) - 14;
    const sz = -36 - ((i * 37) % 74);
    const st = new THREE.Mesh(baseStalactite, carvedSerpentMat);
    st.rotation.x = Math.PI;
    const sScale = 0.65 + ((i * 19) % 10) * 0.11;
    st.scale.set(sScale * 0.85, sScale * 1.35, sScale * 0.85);
    st.position.set(sx, CHAMBER_CEILING_Y - 1.65 * sScale, sz);
    group.add(st);
  }

  // 2. Center Wet Stone Causeway + South Vestibule + Circular Front Dais
  const causeway = new THREE.Mesh(
    new THREE.BoxGeometry(6.4, 0.85, 75),
    dampWalkwayMat,
  );
  causeway.position.set(0, CHAMBER_FLOOR_Y - 0.425, -70.5);
  causeway.receiveShadow = true;
  group.add(causeway);

  // Carved stone curb ledges along the causeway edges
  for (const sx of [-1, 1]) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.96, 72), serpentTrimMat);
    curb.position.set(sx * 3.15, CHAMBER_FLOOR_Y - 0.4, -71.0);
    curb.receiveShadow = true;
    group.add(curb);
  }

  // South entry vestibule stone platform & return staircase
  const vestibule = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.9, 8.2), dampWalkwayMat);
  vestibule.position.set(0, CHAMBER_FLOOR_Y - 0.45, -35.8);
  vestibule.receiveShadow = true;
  group.add(vestibule);

  for (let s = 0; s < 5; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.28, 0.55), serpentTrimMat);
    step.position.set(0, CHAMBER_FLOOR_Y + 0.14 + s * 0.27, -34.2 + s * 0.52);
    step.receiveShadow = true;
    group.add(step);
  }

  // Iconic Round Seven-Snake Vault Doorway & Return Portal at z = -31.8
  const portalArch = new THREE.Mesh(
    new THREE.TorusGeometry(2.65, 0.48, 8, 24),
    serpentTrimMat,
  );
  portalArch.position.set(0, CHAMBER_FLOOR_Y + 2.6, -31.85);
  const portalBacking = new THREE.Mesh(
    new THREE.CircleGeometry(2.55, 24),
    new THREE.MeshStandardMaterial({ color: 0x161d1b, roughness: 0.72 }),
  );
  portalBacking.position.set(0, CHAMBER_FLOOR_Y + 2.6, -31.95);

  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2;
    const snakeEmblem = new THREE.Mesh(
      new THREE.TorusGeometry(0.34, 0.06, 6, 12, Math.PI * 1.45),
      mats.brushedBrass,
    );
    snakeEmblem.position.set(Math.cos(a) * 2.15, CHAMBER_FLOOR_Y + 2.6 + Math.sin(a) * 2.15, -31.68);
    snakeEmblem.rotation.z = a;
    group.add(snakeEmblem);
  }
  const returnAnchor = new THREE.Group();
  returnAnchor.position.set(0, CHAMBER_FLOOR_Y + 1.5, -33.2);
  group.add(portalArch, portalBacking, returnAnchor);

  interactives.push({
    id: 'chamber-return-washroom',
    kind: 'chamber_portal',
    label: 'Climb Stone Chute back to Hogwarts Washroom (1F)',
    position: new THREE.Vector3(0, CHAMBER_FLOOR_Y + 1.4, -33.4),
    radius: 3.1,
    mesh: returnAnchor,
  });

  // North Circular Salazar Dais
  const frontDais = new THREE.Mesh(
    new THREE.CylinderGeometry(6.8, 7.1, 0.85, 24),
    dampWalkwayMat,
  );
  frontDais.position.set(0, CHAMBER_FLOOR_Y - 0.425, -105.5);
  frontDais.receiveShadow = true;
  const daisRim = new THREE.Mesh(
    new THREE.TorusGeometry(6.85, 0.22, 8, 36),
    serpentTrimMat,
  );
  daisRim.rotation.x = Math.PI / 2;
  daisRim.position.set(0, CHAMBER_FLOOR_Y + 0.02, -105.5);
  group.add(frontDais, daisRim);

  // 3. Planar Water Reflections (Dark Flanking Pools + Rainwater Puddles across the Walkway)
  const reflSize = isSoftwareGl ? 256 : 512;

  const waterShader = createChamberReflectorShader(false);
  const waterReflector = new Reflector(new THREE.PlaneGeometry(31.2, 84), {
    clipBias: 0.003,
    textureWidth: reflSize,
    textureHeight: reflSize,
    color: 0x16443d,
    multisample: 0,
    shader: waterShader,
  });
  waterReflector.rotation.x = -Math.PI / 2;
  waterReflector.position.set(0, CHAMBER_WATER_Y, -74.5);
  waterReflector.visible = false; // Enabled only while inside Chamber for zero outdoor overhead
  group.add(waterReflector);

  const puddleShader = createChamberReflectorShader(true);
  const puddleReflector = new Reflector(new THREE.PlaneGeometry(6.1, 74), {
    clipBias: 0.002,
    textureWidth: reflSize,
    textureHeight: reflSize,
    color: 0x3b786d,
    multisample: 0,
    shader: puddleShader,
  });
  (puddleReflector.material as THREE.ShaderMaterial).transparent = true;
  (puddleReflector.material as THREE.ShaderMaterial).depthWrite = false;
  puddleReflector.rotation.x = -Math.PI / 2;
  puddleReflector.position.set(0, CHAMBER_FLOOR_Y + 0.022, -71.5);
  puddleReflector.visible = false;
  group.add(puddleReflector);

  // 4. Symmetrical Rows of Massive Carved Stone Serpent Heads (6 pairs = 12 statues)
  const serpentZs = [-44, -55, -66, -77, -88, -99];
  serpentZs.forEach((sz, idx) => {
    for (const side of [-1, 1] as const) {
      const statue = makeMonumentalStoneSerpent(
        carvedSerpentMat,
        serpentTrimMat,
        wetStoneMat,
        side,
        isSoftwareGl,
      );
      statue.position.set(side * 6.05, CHAMBER_WATER_Y - 0.15, sz);
      group.add(statue);
    }
    // Add crisp emerald sconce lights every second pair to stay comfortably inside WebGL light budget
    if (idx % 2 === 0) {
      const sconceLight = new THREE.PointLight(0x10b981, 16, 26, 1.55);
      sconceLight.position.set(0, CHAMBER_FLOOR_Y + 3.8, sz);
      group.add(sconceLight);
    }
  });

  // 5. Colossal Salazar Slytherin Carved Stone Wizard Face at Far End (z = -114)
  const salazar = makeSalazarMonument(carvedSerpentMat, serpentTrimMat, wetStoneMat);
  salazar.position.set(0, CHAMBER_FLOOR_Y - 0.3, -114.2);
  group.add(salazar);

  // Moody emerald up-light & cold moonlight shaft lighting on Salazar & North Dais
  const salazarEmeraldLight = new THREE.PointLight(0x14b88a, 28, 36, 1.45);
  salazarEmeraldLight.position.set(0, CHAMBER_FLOOR_Y + 2.4, -109.2);
  const salazarColdMoon = new THREE.PointLight(0x60a5fa, 18, 38, 1.45);
  salazarColdMoon.position.set(0, CHAMBER_CEILING_Y - 1.2, -104.5);
  const entryColdMoon = new THREE.PointLight(0x5eead4, 15, 28, 1.5);
  entryColdMoon.position.set(0, CHAMBER_FLOOR_Y + 6.5, -39.5);
  group.add(salazarEmeraldLight, salazarColdMoon, entryColdMoon);

  // 6. Drifting Subterranean Emerald-Teal Cavern Mist
  const mistCount = 120;
  const mistPositions = new Float32Array(mistCount * 3);
  const mistSeeds = new Float32Array(mistCount);
  for (let i = 0; i < mistCount; i++) {
    mistPositions[i * 3] = (Math.random() - 0.5) * 28;
    mistPositions[i * 3 + 1] = CHAMBER_WATER_Y + 0.35 + Math.random() * 1.9;
    mistPositions[i * 3 + 2] = -36 - Math.random() * 76;
    mistSeeds[i] = Math.random() * Math.PI * 2;
  }
  const mistGeo = new THREE.BufferGeometry();
  mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPositions, 3));
  const mistPoints = new THREE.Points(
    mistGeo,
    new THREE.PointsMaterial({
      map: mistTex,
      color: 0x34d399,
      size: 3.1,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    }),
  );
  group.add(mistPoints);

  // 7. Living Giant Animated Basilisk Serpent
  const basilisk = makeLivingBasilisk(isSoftwareGl);
  group.add(basilisk.root);

  const basiliskHitPos = new THREE.Vector3(0, CHAMBER_FLOOR_Y + 1.8, -94);
  interactives.push({
    id: 'chamber-basilisk',
    kind: 'basilisk',
    label: 'The Giant Basilisk of Slytherin (Cast Expelliarmus [4] or Incendio [2])',
    position: basiliskHitPos,
    radius: 2.8,
    mesh: basilisk.headGroup,
  });

  // Closed-loop sinuous subterranean patrol path: emerges from Salazar's cavern mouth,
  // weaves gracefully around the stone serpent columns & dark water pools, and circles back!
  const basiliskCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0, CHAMBER_FLOOR_Y + 1.15, -110.5),
      new THREE.Vector3(-8.4, CHAMBER_WATER_Y + 0.52, -96.0),
      new THREE.Vector3(-9.2, CHAMBER_WATER_Y + 0.25, -72.0),
      new THREE.Vector3(-7.6, CHAMBER_WATER_Y + 0.65, -49.5),
      new THREE.Vector3(0.0, CHAMBER_FLOOR_Y + 1.65, -45.5),
      new THREE.Vector3(8.2, CHAMBER_WATER_Y + 0.55, -52.0),
      new THREE.Vector3(9.4, CHAMBER_WATER_Y + 0.28, -75.0),
      new THREE.Vector3(8.1, CHAMBER_WATER_Y + 0.68, -98.0),
    ],
    true,
  );

  const _headPt = new THREE.Vector3();
  const _aheadPt = new THREE.Vector3();
  const _segPt = new THREE.Vector3();
  const _segAhead = new THREE.Vector3();

  let recoilTimer = 0;
  let hitFlashTimer = 0;
  let hissCooldown = 0;
  let patrolS = 0;

  return {
    group,
    boxColliders,
    interactives,
    setReflectorsActive(active: boolean) {
      waterReflector.visible = active;
      puddleReflector.visible = active;
    },
    onBasiliskSpellHit(spell: SpellId) {
      recoilTimer = 1.65;
      hitFlashTimer = 0.55;
      wizardingAudio.playBasiliskHiss();
      if (spell === 'incendio') {
        return 'Scorched the Giant Basilisk with Incendio! It recoils into the dark water! (+25 House Points)';
      }
      if (spell === 'expelliarmus') {
        return 'Blasted the Giant Basilisk back with Expelliarmus! (+25 House Points)';
      }
      return 'Staggered the Giant Basilisk with ancient magic! (+25 House Points)';
    },
    update(elapsed: number, dt: number, playerPos: THREE.Vector3) {
      const inChamber = playerPos.y < -11.0;
      waterReflector.visible = inChamber;
      puddleReflector.visible = inChamber;

      if (waterShader.uniforms.uTime) waterShader.uniforms.uTime.value = elapsed;
      if (puddleShader.uniforms.uTime) puddleShader.uniforms.uTime.value = elapsed;

      if (!inChamber) return;

      // Subtle atmospheric flicker on subterranean emerald sconces
      salazarEmeraldLight.intensity = 28 + Math.sin(elapsed * 3.1) * 3.2;

      // Drift low-lying emerald mist
      const mAttr = mistGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < mistCount; i++) {
        const s = mistSeeds[i];
        mAttr.setX(i, mAttr.getX(i) + Math.sin(elapsed * 0.42 + s) * dt * 0.35);
      }
      mAttr.needsUpdate = true;

      // Animate Giant Basilisk slithering smoothly along curve
      if (recoilTimer > 0) recoilTimer = Math.max(0, recoilTimer - dt);
      if (hitFlashTimer > 0) hitFlashTimer = Math.max(0, hitFlashTimer - dt);
      if (hissCooldown > 0) hissCooldown = Math.max(0, hissCooldown - dt);

      const speed = recoilTimer > 0 ? 0.012 : 0.028;
      patrolS = (patrolS + dt * speed) % 1;

      basiliskCurve.getPointAt(patrolS, _headPt);
      basiliskCurve.getPointAt((patrolS + 0.012) % 1, _aheadPt);

      const playerDist = playerPos.distanceTo(_headPt);
      const isRearing = recoilTimer > 0 || playerDist < 15.5;
      if (playerDist < 14.5 && hissCooldown <= 0) {
        hissCooldown = 8.5;
        wizardingAudio.playBasiliskHiss();
      }

      const rearLift = recoilTimer > 0
        ? Math.sin((recoilTimer / 1.65) * Math.PI) * 2.15
        : playerDist < 15.5
          ? (1 - playerDist / 15.5) * 1.35
          : 0;

      const slitherX = Math.sin(elapsed * 4.4) * 0.42;
      _headPt.x += slitherX;
      _headPt.y += rearLift + Math.sin(elapsed * 2.6) * 0.22;

      basilisk.headGroup.position.copy(_headPt);
      if (isRearing && recoilTimer <= 0) {
        basilisk.headGroup.lookAt(playerPos.x, Math.max(_headPt.y - 0.3, playerPos.y + 1.2), playerPos.z);
      } else {
        _aheadPt.y += rearLift * 0.65;
        basilisk.headGroup.lookAt(_aheadPt);
      }

      // Jaw gaping & forked tongue flicking
      const targetJaw = recoilTimer > 0 ? 0.68 : playerDist < 15.5 ? 0.52 + Math.sin(elapsed * 6.5) * 0.12 : 0.14 + Math.sin(elapsed * 2.1) * 0.08;
      basilisk.jawPivot.rotation.x = THREE.MathUtils.damp(basilisk.jawPivot.rotation.x, targetJaw, 9, dt);
      const flick = Math.max(0, Math.sin(elapsed * 6.8));
      basilisk.tongueGroup.scale.z = 0.25 + flick * 0.85;
      basilisk.tongueGroup.rotation.x = Math.sin(elapsed * 18) * 0.14;

      if (hitFlashTimer > 0) {
        basilisk.scaleMat.emissive.setHex(0x6ee7b7);
        basilisk.scaleMat.emissiveIntensity = 1.65 * (hitFlashTimer / 0.55);
      } else {
        basilisk.scaleMat.emissive.setHex(0x071d12);
        basilisk.scaleMat.emissiveIntensity = 0.35;
      }

      basiliskHitPos.copy(_headPt);

      // Update 20 articulated body segments trailing cleanly behind the head
      for (let i = 0; i < basilisk.segments.length; i++) {
        const sSeg = (((patrolS - (i + 1) * 0.0115) % 1) + 1) % 1;
        const sNext = (sSeg + 0.01) % 1;
        basiliskCurve.getPointAt(sSeg, _segPt);
        basiliskCurve.getPointAt(sNext, _segAhead);

        const wave = Math.sin(elapsed * 4.4 - (i + 1) * 0.58) * (0.45 + i * 0.035);
        _segPt.x += wave;
        if (i < 4) {
          _segPt.y += rearLift * (1 - (i + 1) * 0.22);
        }

        const seg = basilisk.segments[i];
        seg.position.copy(_segPt);
        seg.lookAt(_segAhead.x + wave * 0.75, _segAhead.y, _segAhead.z);
      }
    },
  };
}
