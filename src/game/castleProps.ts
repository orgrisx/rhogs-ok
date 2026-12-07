import * as THREE from 'three';
import type { WizardingMaterialLibrary } from './materials';

export interface CauldronHandle {
  group: THREE.Group;
  liquidMesh: THREE.Mesh;
  liquidMaterial: THREE.ShaderMaterial;
  setColor: (hex: number, bubblingBoost?: number) => void;
  update: (elapsed: number) => void;
}

export interface EnchantTableHandle {
  group: THREE.Group;
  crystal: THREE.Mesh;
  ringOuter: THREE.Mesh;
  ringInner: THREE.Mesh;
  update: (elapsed: number) => void;
}

export interface PickablePlantHandle {
  group: THREE.Group;
  crownMesh: THREE.Group;
}

export interface SinkBasinHandle {
  group: THREE.Group;
  streamMesh: THREE.Group;
  rippleMesh: THREE.Mesh;
}

export interface ToiletStallHandle {
  group: THREE.Group;
  doorPivot: THREE.Group;
}

export interface HogwartsLiftCabinHandle {
  group: THREE.Group;
  doorLeft: THREE.Group;
  doorRight: THREE.Group;
  lanternLight: THREE.PointLight;
  setDialFloor: (currentFloor: number, targetFloor: number, moving: boolean) => void;
}

export interface LiftLandingGateHandle {
  group: THREE.Group;
  gateLeft: THREE.Group;
  gateRight: THREE.Group;
  callOrbMat: THREE.MeshStandardMaterial;
  setIndicator: (liftFloor: number, moving: boolean) => void;
}

function addShadowDisc(parent: THREE.Object3D, mats: WizardingMaterialLibrary, w: number, d: number, y = 0.012) {
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mats.contactShadow);
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = y;
  parent.add(sh);
}

export function makePotionBottle(
  mats: WizardingMaterialLibrary,
  liquidHex: number,
  style: 'flask' | 'vial' = 'flask',
): THREE.Group {
  const g = new THREE.Group();

  const glassPts =
    style === 'flask'
      ? [
          new THREE.Vector2(0.0, 0.0),
          new THREE.Vector2(0.11, 0.0),
          new THREE.Vector2(0.135, 0.06),
          new THREE.Vector2(0.13, 0.16),
          new THREE.Vector2(0.046, 0.24),
          new THREE.Vector2(0.042, 0.34),
          new THREE.Vector2(0.062, 0.365),
          new THREE.Vector2(0.044, 0.37),
        ]
      : [
          new THREE.Vector2(0.0, 0.0),
          new THREE.Vector2(0.072, 0.0),
          new THREE.Vector2(0.082, 0.05),
          new THREE.Vector2(0.078, 0.22),
          new THREE.Vector2(0.036, 0.27),
          new THREE.Vector2(0.035, 0.35),
          new THREE.Vector2(0.052, 0.37),
          new THREE.Vector2(0.036, 0.374),
        ];

  const liqPts =
    style === 'flask'
      ? [
          new THREE.Vector2(0.0, 0.014),
          new THREE.Vector2(0.095, 0.014),
          new THREE.Vector2(0.116, 0.065),
          new THREE.Vector2(0.108, 0.15),
          new THREE.Vector2(0.052, 0.21),
          new THREE.Vector2(0.0, 0.21),
        ]
      : [
          new THREE.Vector2(0.0, 0.012),
          new THREE.Vector2(0.062, 0.012),
          new THREE.Vector2(0.068, 0.05),
          new THREE.Vector2(0.065, 0.2),
          new THREE.Vector2(0.034, 0.23),
          new THREE.Vector2(0.0, 0.23),
        ];

  const liqMat = new THREE.MeshStandardMaterial({
    color: liquidHex,
    emissive: liquidHex,
    emissiveIntensity: 1.05,
    roughness: 0.18,
    metalness: 0.08,
  });
  const liqMesh = new THREE.Mesh(new THREE.LatheGeometry(liqPts, 14), liqMat);
  const glassMesh = new THREE.Mesh(new THREE.LatheGeometry(glassPts, 16), mats.potionGlass);
  glassMesh.renderOrder = 2;

  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(style === 'flask' ? 0.048 : 0.04, 0.008, 6, 14),
    mats.brushedBrass,
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.y = style === 'flask' ? 0.325 : 0.335;

  const cork = new THREE.Mesh(
    new THREE.CylinderGeometry(style === 'flask' ? 0.038 : 0.032, style === 'flask' ? 0.03 : 0.025, 0.065, 10),
    mats.corkStopper,
  );
  cork.position.y = style === 'flask' ? 0.385 : 0.39;

  addShadowDisc(g, mats, style === 'flask' ? 0.3 : 0.2, style === 'flask' ? 0.3 : 0.2, 0.004);
  g.add(liqMesh, glassMesh, collar, cork);
  return g;
}

export function makeGoldenGoblet(mats: WizardingMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.085, 0.0),
    new THREE.Vector2(0.075, 0.022),
    new THREE.Vector2(0.028, 0.045),
    new THREE.Vector2(0.022, 0.105),
    new THREE.Vector2(0.038, 0.125),
    new THREE.Vector2(0.024, 0.145),
    new THREE.Vector2(0.088, 0.2),
    new THREE.Vector2(0.108, 0.3),
    new THREE.Vector2(0.116, 0.325),
    new THREE.Vector2(0.102, 0.325),
    new THREE.Vector2(0.074, 0.205),
    new THREE.Vector2(0.0, 0.175),
  ];
  const goblet = new THREE.Mesh(new THREE.LatheGeometry(pts, 16), mats.brushedBrass);
  goblet.castShadow = true;
  addShadowDisc(g, mats, 0.22, 0.22, 0.004);
  g.add(goblet);
  return g;
}

export function makeDinnerPlate(mats: WizardingMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.15, 0.0),
    new THREE.Vector2(0.24, 0.032),
    new THREE.Vector2(0.245, 0.038),
    new THREE.Vector2(0.16, 0.015),
    new THREE.Vector2(0.0, 0.014),
  ];
  const plate = new THREE.Mesh(new THREE.LatheGeometry(pts, 18), mats.porcelainGlaze);
  const goldRim = new THREE.Mesh(new THREE.TorusGeometry(0.238, 0.007, 6, 20), mats.brushedBrass);
  goldRim.rotation.x = Math.PI / 2;
  goldRim.position.y = 0.035;
  addShadowDisc(g, mats, 0.52, 0.52, 0.003);
  g.add(plate, goldRim);
  return g;
}

export function makeWaxCandelabra(mats: WizardingMaterialLibrary, tapers = 3): THREE.Group {
  const g = new THREE.Group();
  const basePts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.16, 0.0),
    new THREE.Vector2(0.13, 0.04),
    new THREE.Vector2(0.045, 0.12),
    new THREE.Vector2(0.035, 0.38),
    new THREE.Vector2(0.075, 0.42),
    new THREE.Vector2(0.0, 0.43),
  ];
  const stand = new THREE.Mesh(new THREE.LatheGeometry(basePts, 14), mats.brushedBrass);
  g.add(stand);

  const offsets: Array<[number, number, number]> =
    tapers === 1
      ? [[0, 0.43, 0.26]]
      : [
          [0, 0.43, 0.28],
          [-0.18, 0.36, 0.22],
          [0.18, 0.36, 0.22],
        ];

  const wickMat = new THREE.MeshBasicMaterial({ color: 0x1a1412 });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });

  if (tapers > 1) {
    const cross = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.38, 8), mats.brushedBrass);
    cross.rotation.z = Math.PI / 2;
    cross.position.y = 0.34;
    g.add(cross);
  }

  for (const [ox, oy, h] of offsets) {
    const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, h, 10), mats.waxCandle);
    wax.position.set(ox, oy + h * 0.5, 0);
    const drip = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.009, 6, 10), mats.waxCandle);
    drip.rotation.x = Math.PI / 2;
    drip.position.set(ox, oy + h - 0.02, 0);
    const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.03, 5), wickMat);
    wick.position.set(ox, oy + h + 0.015, 0);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.085, 8), flameMat);
    flame.position.set(ox, oy + h + 0.065, 0);
    g.add(wax, drip, wick, flame);
  }

  addShadowDisc(g, mats, 0.36, 0.36, 0.004);
  return g;
}

export function makeCauldron(
  mats: WizardingMaterialLibrary,
  liquidHex: number,
  scale = 1.0,
): CauldronHandle {
  const g = new THREE.Group();
  const potPts = [
    new THREE.Vector2(0.0, 0.14),
    new THREE.Vector2(0.32, 0.16),
    new THREE.Vector2(0.56, 0.34),
    new THREE.Vector2(0.62, 0.58),
    new THREE.Vector2(0.54, 0.8),
    new THREE.Vector2(0.49, 0.92),
    new THREE.Vector2(0.58, 0.99),
    new THREE.Vector2(0.56, 1.04),
    new THREE.Vector2(0.46, 1.02),
    new THREE.Vector2(0.45, 0.88),
    new THREE.Vector2(0.52, 0.56),
    new THREE.Vector2(0.0, 0.24),
  ];
  const pot = new THREE.Mesh(new THREE.LatheGeometry(potPts, 20), mats.ironMetal);
  pot.castShadow = true;
  pot.receiveShadow = true;
  g.add(pot);

  // Three cast-iron tripod feet & side ring handles
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.045, 0.24, 8), mats.ironMetal);
    foot.position.set(Math.cos(a) * 0.38, 0.11, Math.sin(a) * 0.38);
    foot.rotation.z = Math.cos(a) * -0.18;
    foot.rotation.x = Math.sin(a) * 0.18;
    g.add(foot);
  }
  for (const sx of [-1, 1]) {
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 6, 14), mats.ironMetal);
    handle.rotation.y = Math.PI / 2;
    handle.position.set(sx * 0.61, 0.64, 0);
    g.add(handle);
  }

  // Animated swirling magical cauldron liquid surface
  const liquidMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(liquidHex) },
      uBubbling: { value: 1.0 },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uBubbling;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float dist = length(uv - 0.5) * 2.0;
        float wave = sin(dist * 14.0 - uTime * (3.2 + uBubbling * 3.0)) * 0.018 * uBubbling;
        p.z += wave * (1.0 - dist * 0.5);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uBubbling;
      varying vec2 vUv;
      void main() {
        vec2 c = (vUv - 0.5) * 2.0;
        float r = length(c);
        float ang = atan(c.y, c.x);
        float swirl = 0.5 + 0.5 * sin(r * 12.0 - uTime * (2.6 + uBubbling * 2.5) + ang * 3.0);
        float bubbles = smoothstep(0.74, 0.95, sin(c.x * 18.0 + uTime * 3.0) * cos(c.y * 18.0 - uTime * 2.4));
        vec3 baseCol = uColor * (0.65 + 0.55 * swirl);
        vec3 highlight = mix(baseCol, vec3(1.0, 0.96, 0.85), bubbles * 0.55);
        vec3 finalCol = highlight * (1.15 + 0.35 * (uBubbling - 1.0));
        gl_FragColor = vec4(finalCol, 1.0);
      }
    `,
  });

  const liquidMesh = new THREE.Mesh(new THREE.CircleGeometry(0.46, 24), liquidMaterial);
  liquidMesh.rotation.x = -Math.PI / 2;
  liquidMesh.position.y = 0.88;
  g.add(liquidMesh);

  addShadowDisc(g, mats, 1.35, 1.35, 0.008);
  g.scale.setScalar(scale);

  return {
    group: g,
    liquidMesh,
    liquidMaterial,
    setColor(hex: number, bubblingBoost = 1.8) {
      liquidMaterial.uniforms.uColor.value.setHex(hex);
      liquidMaterial.uniforms.uBubbling.value = bubblingBoost;
    },
    update(elapsed: number) {
      liquidMaterial.uniforms.uTime.value = elapsed;
      liquidMaterial.uniforms.uBubbling.value = THREE.MathUtils.lerp(
        liquidMaterial.uniforms.uBubbling.value,
        1.0,
        0.02,
      );
    },
  };
}

export function makeLeatherBook(
  mats: WizardingMaterialLibrary,
  coverHex = 0x5c191e,
  open = false,
): THREE.Group {
  const g = new THREE.Group();
  const coverMat = mats.createLeatherBookMaterial(coverHex);
  if (open) {
    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 8), coverMat);
    spine.rotation.x = Math.PI / 2;
    spine.position.y = 0.025;
    g.add(spine);
    for (const sx of [-1, 1]) {
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.022, 0.42), coverMat);
      board.position.set(sx * 0.145, 0.04, 0);
      board.rotation.z = sx * -0.16;
      const pages = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.038, 0.38), mats.agedParchment);
      pages.position.set(sx * 0.135, 0.068, 0);
      pages.rotation.z = sx * -0.18;
      g.add(board, pages);
    }
  } else {
    const cover = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.075, 0.44), coverMat);
    cover.position.y = 0.038;
    const pages = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.056, 0.4), mats.agedParchment);
    pages.position.set(0.014, 0.038, 0);
    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.44, 10), coverMat);
    spine.rotation.x = Math.PI / 2;
    spine.position.set(-0.155, 0.038, 0);
    g.add(cover, pages, spine);
  }
  addShadowDisc(g, mats, open ? 0.65 : 0.42, 0.54, 0.003);
  return g;
}

export function makeParchmentScroll(mats: WizardingMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.38, 12), mats.agedParchment);
  roll.rotation.z = Math.PI / 2;
  roll.position.y = 0.035;
  const ribbonMat = new THREE.MeshStandardMaterial({ color: 0x8b1e24, roughness: 0.65 });
  const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.007, 6, 14), ribbonMat);
  ribbon.rotation.y = Math.PI / 2;
  ribbon.position.y = 0.035;
  g.add(roll, ribbon);
  addShadowDisc(g, mats, 0.44, 0.14, 0.003);
  return g;
}

export function makeArmorSuit(mats: WizardingMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.22, 0.95), mats.castleStoneTrim);
  plinth.position.y = 0.11;
  g.add(plinth);

  for (const sx of [-1, 1]) {
    const greave = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.078, 0.78, 12), mats.ironMetal);
    greave.position.set(sx * 0.14, 0.62, 0);
    const sabaton = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.12, 4, 8), mats.ironMetal);
    sabaton.rotation.x = Math.PI / 2;
    sabaton.position.set(sx * 0.14, 0.26, 0.06);
    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), mats.ironMetal);
    pauldron.scale.set(1.1, 0.8, 1.0);
    pauldron.position.set(sx * 0.31, 1.56, 0);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.56, 10), mats.ironMetal);
    arm.position.set(sx * 0.33, 1.24, 0.02);
    g.add(greave, sabaton, pauldron, arm);
  }

  const cuirassPts = [
    new THREE.Vector2(0.18, 0.96),
    new THREE.Vector2(0.22, 1.15),
    new THREE.Vector2(0.28, 1.48),
    new THREE.Vector2(0.23, 1.65),
    new THREE.Vector2(0.11, 1.72),
  ];
  const cuirass = new THREE.Mesh(new THREE.LatheGeometry(cuirassPts, 14), mats.ironMetal);
  cuirass.scale.set(1.12, 1, 0.76);
  const breastTrim = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.015, 6, 16), mats.brushedBrass);
  breastTrim.rotation.x = Math.PI / 2;
  breastTrim.scale.set(1.12, 0.76, 1);
  breastTrim.position.y = 1.63;

  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 14), mats.ironMetal);
  helm.scale.set(0.92, 1.18, 1.02);
  helm.position.set(0, 1.9, 0.01);
  const visor = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.22, 4), mats.brushedBrass);
  visor.rotation.x = Math.PI / 2;
  visor.scale.set(1.0, 1, 0.55);
  visor.position.set(0, 1.88, 0.11);
  const crest = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.032, 0.22, 8), mats.brushedBrass);
  crest.position.set(0, 2.12, -0.02);

  g.add(cuirass, breastTrim, helm, visor, crest);
  addShadowDisc(g, mats, 1.25, 1.25, 0.008);
  return g;
}

export function makeCarvedTable(
  mats: WizardingMaterialLibrary,
  width: number,
  height: number,
  depth: number,
  isSoftwareGl = false,
): THREE.Group {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(width, 0.1, depth), mats.oakWood);
  top.position.y = height - 0.05;
  top.castShadow = !isSoftwareGl;
  top.receiveShadow = true;
  g.add(top);

  const apron = new THREE.Mesh(new THREE.BoxGeometry(width - 0.24, 0.14, depth - 0.22), mats.oakWood);
  apron.position.y = height - 0.16;
  g.add(apron);

  const legH = height - 0.1;
  const legGeo = new THREE.CylinderGeometry(0.065, 0.048, legH, 10);
  const lx = width * 0.5 - 0.16;
  const lz = depth * 0.5 - 0.16;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = new THREE.Mesh(legGeo, mats.oakWood);
      leg.position.set(sx * lx, legH * 0.5, sz * lz);
      leg.castShadow = !isSoftwareGl;
      g.add(leg);
    }
  }

  const stretcher = new THREE.Mesh(new THREE.BoxGeometry(width - 0.34, 0.06, 0.07), mats.oakWood);
  stretcher.position.y = 0.22;
  g.add(stretcher);

  addShadowDisc(g, mats, width + 0.35, depth + 0.35, 0.006);
  return g;
}

export function makeRoundPedestalTable(
  mats: WizardingMaterialLibrary,
  radius: number,
  height: number,
): THREE.Group {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.96, 0.09, 20), mats.oakWood);
  top.position.y = height - 0.045;
  top.receiveShadow = true;
  const colPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(radius * 0.52, 0.0),
    new THREE.Vector2(radius * 0.42, 0.09),
    new THREE.Vector2(0.13, 0.22),
    new THREE.Vector2(0.09, height * 0.55),
    new THREE.Vector2(0.15, height - 0.09),
    new THREE.Vector2(0.0, height - 0.09),
  ];
  const stem = new THREE.Mesh(new THREE.LatheGeometry(colPts, 16), mats.oakWood);
  addShadowDisc(g, mats, radius * 2.1, radius * 2.1, 0.006);
  g.add(top, stem);
  return g;
}

export function makeUpholsteredArmchair(
  mats: WizardingMaterialLibrary,
  fabricMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const legGeo = new THREE.CylinderGeometry(0.045, 0.032, 0.3, 8);
  for (const sx of [-0.52, 0.52]) {
    for (const sz of [-0.48, 0.48]) {
      const leg = new THREE.Mesh(legGeo, mats.oakWood);
      leg.position.set(sx, 0.15, sz);
      g.add(leg);
    }
  }
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.28, 1.1), fabricMat);
  seat.position.set(0, 0.42, 0.02);
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.68, 0.24), fabricMat);
  back.position.set(0, 0.84, -0.44);
  back.rotation.x = -0.08;
  for (const sx of [-0.55, 0.55]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.78, 6, 10), fabricMat);
    arm.rotation.x = Math.PI / 2;
    arm.position.set(sx, 0.64, 0.04);
    g.add(arm);
  }
  addShadowDisc(g, mats, 1.55, 1.55, 0.006);
  g.add(seat, back);
  return g;
}

export function makeEnchantingTable(mats: WizardingMaterialLibrary): EnchantTableHandle {
  const g = new THREE.Group();
  const desk = makeCarvedTable(mats, 2.2, 1.02, 1.25);
  g.add(desk);

  // Brass corner filigree studs
  for (const sx of [-0.95, 0.95]) {
    for (const sz of [-0.48, 0.48]) {
      const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.05, 8), mats.brushedBrass);
      stud.position.set(sx, 1.04, sz);
      g.add(stud);
    }
  }

  const openTome = makeLeatherBook(mats, 0x1e3a8a, true);
  openTome.position.set(-0.48, 1.02, 0.12);
  openTome.rotation.y = 0.24;
  g.add(openTome);

  // Floating arcane crystal & dual brass astrolabe rings
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: 0x93c5fd,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.45,
    roughness: 0.08,
    clearcoat: 1.0,
  });
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), crystalMat);
  crystal.scale.set(0.85, 1.45, 0.85);
  crystal.position.set(0.45, 1.62, -0.05);

  const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.018, 8, 24), mats.brushedBrass);
  ringOuter.position.copy(crystal.position);
  const ringInner = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.014, 8, 22), mats.brushedBrass);
  ringInner.position.copy(crystal.position);
  ringInner.rotation.x = Math.PI / 3;

  g.add(crystal, ringOuter, ringInner);

  return {
    group: g,
    crystal,
    ringOuter,
    ringInner,
    update(elapsed: number) {
      const bob = Math.sin(elapsed * 2.2) * 0.07;
      crystal.position.y = 1.62 + bob;
      crystal.rotation.y = elapsed * 0.9;
      ringOuter.position.y = crystal.position.y;
      ringInner.position.y = crystal.position.y;
      ringOuter.rotation.y = elapsed * 0.7;
      ringOuter.rotation.z = Math.sin(elapsed * 0.8) * 0.4;
      ringInner.rotation.x = elapsed * 1.1;
    },
  };
}

export function makeVenomousTentacula(mats: WizardingMaterialLibrary): PickablePlantHandle {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.28, 0.0),
        new THREE.Vector2(0.35, 0.36),
        new THREE.Vector2(0.41, 0.42),
        new THREE.Vector2(0.41, 0.5),
        new THREE.Vector2(0.32, 0.5),
        new THREE.Vector2(0.3, 0.42),
        new THREE.Vector2(0.0, 0.42),
      ],
      16,
    ),
    mats.terracottaPot,
  );
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.28, 0.06, 14), mats.pottingSoil);
  soil.position.y = 0.43;
  g.add(pot, soil);

  const crown = new THREE.Group();
  crown.position.y = 0.44;
  g.add(crown);

  // Bulbous purple-crimson calyx base
  const calyx = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), mats.tentaculaFlesh);
  calyx.scale.set(1.15, 0.85, 1.15);
  calyx.position.y = 0.08;
  crown.add(calyx);

  // Central snapping bud
  const pod = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 8), mats.tentaculaFlesh);
  pod.position.y = 0.3;
  crown.add(pod);

  // 6 curling thorny tendrils using TubeGeometry
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(ang) * 0.08, 0.08, Math.sin(ang) * 0.08),
      new THREE.Vector3(Math.cos(ang) * 0.28, 0.34 + (i % 2) * 0.08, Math.sin(ang) * 0.28),
      new THREE.Vector3(Math.cos(ang + 0.35) * 0.42, 0.58 + (i % 3) * 0.06, Math.sin(ang + 0.35) * 0.42),
      new THREE.Vector3(Math.cos(ang + 0.65) * 0.32, 0.72, Math.sin(ang + 0.65) * 0.32),
    ]);
    const tendril = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.036, 7, false), mats.tentaculaFlesh);
    crown.add(tendril);

    // Serrated leaf blade along tendril
    const leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.34, 2, 3), mats.botanicalLeaf);
    leaf.position.set(Math.cos(ang) * 0.26, 0.28, Math.sin(ang) * 0.26);
    leaf.rotation.set(0.5, -ang, 0.25);
    crown.add(leaf);
  }

  addShadowDisc(g, mats, 0.95, 0.95, 0.006);
  return { group: g, crownMesh: crown };
}

export function makePottedMandrake(mats: WizardingMaterialLibrary): PickablePlantHandle {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.22, 0.0),
        new THREE.Vector2(0.29, 0.34),
        new THREE.Vector2(0.34, 0.39),
        new THREE.Vector2(0.34, 0.45),
        new THREE.Vector2(0.25, 0.45),
        new THREE.Vector2(0.0, 0.4),
      ],
      14,
    ),
    mats.terracottaPot,
  );
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.23, 0.05, 12), mats.pottingSoil);
  soil.position.y = 0.41;
  g.add(pot, soil);

  const crown = new THREE.Group();
  crown.position.y = 0.42;
  g.add(crown);

  // Earthy Mandrake root head peeking above soil
  const rootMat = new THREE.MeshStandardMaterial({ color: 0x9c7b56, roughness: 0.85 });
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 10), rootMat);
  head.scale.set(1.0, 1.18, 0.92);
  head.position.y = 0.07;
  crown.add(head);

  // Rosette of broad arching botanical leaves
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const leafGeo = new THREE.PlaneGeometry(0.18, 0.42, 2, 4);
    const pos = leafGeo.attributes.position as THREE.BufferAttribute;
    for (let vi = 0; vi < pos.count; vi++) {
      const ly = pos.getY(vi) + 0.21;
      pos.setZ(vi, Math.pow(ly, 1.6) * 0.32);
    }
    leafGeo.computeVertexNormals();
    const leaf = new THREE.Mesh(leafGeo, mats.botanicalLeaf);
    leaf.position.set(Math.cos(ang) * 0.05, 0.14, Math.sin(ang) * 0.05);
    leaf.rotation.y = -ang + Math.PI / 2;
    leaf.rotation.x = 0.42 + (i % 2) * 0.18;
    crown.add(leaf);
  }

  addShadowDisc(g, mats, 0.78, 0.78, 0.006);
  return { group: g, crownMesh: crown };
}

export function makeGlowingHerbCluster(
  mats: WizardingMaterialLibrary,
  glowHex: number,
  style: 'fluxweed' | 'dittany',
): PickablePlantHandle {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.27, 0.2, 0.34, 12),
    style === 'dittany' ? mats.terracottaPot : mats.oakWood,
  );
  pot.position.y = 0.17;
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.04, 12), mats.pottingSoil);
  soil.position.y = 0.34;
  g.add(pot, soil);

  const crown = new THREE.Group();
  crown.position.y = 0.34;
  g.add(crown);

  const blossomMat = new THREE.MeshStandardMaterial({
    color: glowHex,
    emissive: glowHex,
    emissiveIntensity: 1.4,
    roughness: 0.25,
  });

  const count = style === 'fluxweed' ? 7 : 6;
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 + 0.2;
    const lean = 0.12 + (i % 2) * 0.1;
    const stemH = 0.32 + (i % 3) * 0.09;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.022, stemH, 6), mats.botanicalLeaf);
    stem.position.set(Math.cos(ang) * 0.07, stemH * 0.5, Math.sin(ang) * 0.07);
    stem.rotation.z = -Math.cos(ang) * lean;
    stem.rotation.x = Math.sin(ang) * lean;

    const leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.26), mats.botanicalLeaf);
    leaf.position.set(Math.cos(ang) * 0.13, stemH * 0.55, Math.sin(ang) * 0.13);
    leaf.rotation.set(0.4, -ang, 0.2);

    const bud = new THREE.Mesh(
      style === 'fluxweed' ? new THREE.OctahedronGeometry(0.055, 0) : new THREE.SphereGeometry(0.055, 8, 8),
      blossomMat,
    );
    bud.position.set(Math.cos(ang) * (0.07 + lean * 0.45), stemH + 0.02, Math.sin(ang) * (0.07 + lean * 0.45));
    crown.add(stem, leaf, bud);
  }

  addShadowDisc(g, mats, 0.72, 0.72, 0.006);
  return { group: g, crownMesh: crown };
}

export function makeHangingVine(mats: WizardingMaterialLibrary, length = 2.4): THREE.Group {
  const g = new THREE.Group();
  const vineCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.08, -length * 0.35, 0.05),
    new THREE.Vector3(-0.07, -length * 0.7, -0.04),
    new THREE.Vector3(0.03, -length, 0.02),
  ]);
  const stem = new THREE.Mesh(new THREE.TubeGeometry(vineCurve, 10, 0.022, 5, false), mats.botanicalLeaf);
  g.add(stem);
  const steps = Math.max(5, Math.floor(length * 3.5));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const p = vineCurve.getPoint(t);
    const leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.24), mats.botanicalLeaf);
    leaf.position.copy(p);
    leaf.rotation.set(0.35, i * 1.15, (i % 2 === 0 ? 1 : -1) * 0.45);
    g.add(leaf);
  }
  return g;
}

export function makeSinkBasinUnit(mats: WizardingMaterialLibrary): SinkBasinHandle {
  const g = new THREE.Group();

  // Carved stone washstand pedestal + marble top
  const pedestal = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.86, 0.76), mats.castleStoneTrim);
  pedestal.position.y = 0.43;
  const counter = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.08, 0.88), mats.marbleFloor);
  counter.position.y = 0.9;
  g.add(pedestal, counter);

  // Scalloped porcelain basin
  const basinGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.24, 0.0),
      new THREE.Vector2(0.39, 0.16),
      new THREE.Vector2(0.43, 0.24),
      new THREE.Vector2(0.37, 0.24),
      new THREE.Vector2(0.28, 0.07),
      new THREE.Vector2(0.0, 0.06),
    ],
    20,
  );
  const basin = new THREE.Mesh(basinGeo, mats.porcelainGlaze);
  basin.position.set(0, 0.93, 0.04);
  g.add(basin);

  // Reflective water surface inside basin
  const pool = new THREE.Mesh(new THREE.CircleGeometry(0.32, 18), mats.washroomWater);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0, 1.09, 0.04);
  g.add(pool);

  // Chrome gooseneck faucet + tap handles + mirror backing frame
  const tapPost = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 0.24, 10), mats.chromeMetal);
  tapPost.position.set(0, 1.08, -0.3);
  const spoutCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.18, -0.3),
    new THREE.Vector3(0, 1.32, -0.22),
    new THREE.Vector3(0, 1.28, -0.05),
    new THREE.Vector3(0, 1.2, -0.01),
  ]);
  const spout = new THREE.Mesh(new THREE.TubeGeometry(spoutCurve, 12, 0.022, 8, false), mats.chromeMetal);
  g.add(tapPost, spout);

  for (const sx of [-0.14, 0.14]) {
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.024, 0.07, 8), mats.chromeMetal);
    knob.position.set(sx, 0.98, -0.28);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.018, 0.02), mats.brushedBrass);
    bar.position.set(sx, 1.02, -0.28);
    g.add(knob, bar);
  }

  // Gilded Gothic wall mirror behind sink
  const mirrorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.55, 0.06), mats.brushedBrass);
  mirrorFrame.position.set(0, 2.02, -0.4);
  const mirrorGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.94, 1.36),
    new THREE.MeshPhysicalMaterial({
      color: 0xaec8dc,
      metalness: 0.92,
      roughness: 0.08,
      clearcoat: 1.0,
    }),
  );
  mirrorGlass.position.set(0, 2.02, -0.365);
  g.add(mirrorFrame, mirrorGlass);

  // Toggleable running water stream + basin ripple
  const streamGroup = new THREE.Group();
  const streamJet = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.16, 8), mats.washroomWater);
  streamJet.position.set(0, 1.13, -0.01);
  const splashRing = new THREE.Mesh(new THREE.RingGeometry(0.04, 0.14, 16), mats.washroomWater);
  splashRing.rotation.x = -Math.PI / 2;
  splashRing.position.set(0, 1.095, 0.02);
  streamGroup.add(streamJet, splashRing);
  streamGroup.visible = false;
  g.add(streamGroup);

  // Faint spectral water ripple ring inside basin water
  const rippleMat = new THREE.MeshBasicMaterial({
    color: 0xbaf0ff,
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const rippleMesh = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.105, 22), rippleMat);
  rippleMesh.rotation.x = -Math.PI / 2;
  rippleMesh.position.set(0, 1.094, 0.04);
  g.add(rippleMesh);

  addShadowDisc(g, mats, 1.55, 1.1, 0.006);
  return { group: g, streamMesh: streamGroup, rippleMesh };
}

export function makeToiletStall(mats: WizardingMaterialLibrary): ToiletStallHandle {
  const g = new THREE.Group();
  const width = 2.15;
  const depth = 2.35;
  const height = 2.65;

  // Oak privacy side panels + rear backplate + front stiles with brass fittings
  for (const sx of [-width * 0.5, width * 0.5]) {
    const sidePanel = new THREE.Mesh(new THREE.BoxGeometry(0.09, height, depth), mats.oakWood);
    sidePanel.position.set(sx, height * 0.5 + 0.12, 0);
    g.add(sidePanel);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), mats.brushedBrass);
    finial.position.set(sx, height + 0.18, depth * 0.5);
    g.add(finial);
  }
  const topTransom = new THREE.Mesh(new THREE.BoxGeometry(width + 0.1, 0.24, 0.1), mats.oakWood);
  topTransom.position.set(0, height + 0.02, depth * 0.5);
  g.add(topTransom);

  for (const sx of [-width * 0.42, width * 0.42]) {
    const stile = new THREE.Mesh(new THREE.BoxGeometry(0.26, height, 0.09), mats.oakWood);
    stile.position.set(sx, height * 0.5 + 0.12, depth * 0.5);
    g.add(stile);
  }

  // Porcelain toilet fixture inside stall
  const cistern = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.52, 0.24), mats.porcelainGlaze);
  cistern.position.set(0, 1.05, -depth * 0.5 + 0.24);
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.48, 8), mats.chromeMetal);
  pipe.position.set(0, 0.68, -depth * 0.5 + 0.26);
  const bowlGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.16, 0.0),
      new THREE.Vector2(0.14, 0.2),
      new THREE.Vector2(0.24, 0.36),
      new THREE.Vector2(0.25, 0.46),
      new THREE.Vector2(0.19, 0.46),
      new THREE.Vector2(0.0, 0.32),
    ],
    16,
  );
  const bowl = new THREE.Mesh(bowlGeo, mats.porcelainGlaze);
  bowl.position.set(0, 0.0, -depth * 0.5 + 0.58);
  const seat = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.035, 8, 18), mats.oakWood);
  seat.rotation.x = Math.PI / 2;
  seat.position.set(0, 0.48, -depth * 0.5 + 0.58);
  g.add(cistern, pipe, bowl, seat);

  // Hinged oak stall door
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-width * 0.31, 0.18, depth * 0.5);
  const doorWidth = width * 0.62;
  const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(doorWidth, height - 0.32, 0.07), mats.oakWood);
  doorLeaf.position.set(doorWidth * 0.5, (height - 0.32) * 0.5, 0);
  const latch = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.1), mats.brushedBrass);
  latch.position.set(doorWidth - 0.1, 1.1, 0.02);
  doorPivot.add(doorLeaf, latch);
  g.add(doorPivot);

  return { group: g, doorPivot };
}

function makeLiftDialTexture(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return { canvas, ctx, tex };
}

function drawLiftDial(
  ctx: CanvasRenderingContext2D,
  tex: THREE.CanvasTexture,
  currentFloor: number,
  targetFloor: number,
  moving: boolean,
  labelPrefix = 'FLOOR',
) {
  ctx.fillStyle = '#110f12';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#c9a24d';
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 246, 118);

  // Brass semicircle dial dots 1..5
  for (let f = 1; f <= 5; f++) {
    const x = 36 + (f - 1) * 46;
    const active = f === currentFloor;
    ctx.beginPath();
    ctx.arc(x, 38, active ? 13 : 9, 0, Math.PI * 2);
    ctx.fillStyle = active ? '#fbbf24' : f === targetFloor && moving ? '#38bdf8' : '#2a241d';
    ctx.fill();
    ctx.strokeStyle = '#c9a24d';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = active ? '#110f12' : '#e6d8bd';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(f), x, 39);
  }

  ctx.fillStyle = '#f5e1a8';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.textAlign = 'center';
  const arrow = moving ? (targetFloor > currentFloor ? ' ▲' : targetFloor < currentFloor ? ' ▼' : '') : '';
  ctx.fillText(`${labelPrefix} ${currentFloor}F${arrow}`, 128, 92);
  tex.needsUpdate = true;
}

export function makeHogwartsLiftCabin(mats: WizardingMaterialLibrary): HogwartsLiftCabinHandle {
  const g = new THREE.Group();
  const w = 3.1;
  const d = 2.75;
  const h = 3.65;

  // Dark carved oak & brass-inlaid walkable cabin platform (top strictly at y = 0)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(w, 0.24, d), mats.oakWood);
  deck.position.y = -0.12;
  deck.receiveShadow = true;
  const brassTrimFloor = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.08, d + 0.08), mats.brushedBrass);
  brassTrimFloor.position.y = -0.06;
  const rug = new THREE.Mesh(new THREE.BoxGeometry(w - 0.55, 0.025, d - 0.5), mats.carpetRunner);
  rug.position.y = 0.012;
  g.add(deck, brassTrimFloor, rug);

  // Corner wrought-iron & brass structural cage posts
  for (const sx of [-w * 0.48, w * 0.48]) {
    for (const sz of [-d * 0.48, d * 0.48]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, h, 8), mats.ironMetal);
      post.position.set(sx, h * 0.5, sz);
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.14, 10), mats.brushedBrass);
      collar.position.set(sx, 1.35, sz);
      g.add(post, collar);
    }
  }

  // Lower carved dark oak wainscoting panels (North, West, East)
  const backWainscot = new THREE.Mesh(new THREE.BoxGeometry(w - 0.12, 1.25, 0.1), mats.oakWood);
  backWainscot.position.set(0, 0.63, -d * 0.48);
  g.add(backWainscot);
  for (const sx of [-w * 0.48, w * 0.48]) {
    const sideWainscot = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.25, d - 0.12), mats.oakWood);
    sideWainscot.position.set(sx, 0.63, 0);
    g.add(sideWainscot);
  }

  // Upper wrought-iron filigree cage grilles (North, West, East)
  const railBarBack = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 0.09, 0.08), mats.brushedBrass);
  railBarBack.position.set(0, 1.28, -d * 0.48);
  g.add(railBarBack);
  for (let bx = -1.25; bx <= 1.25; bx += 0.25) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, h - 1.32, 6), mats.ironMetal);
    rod.position.set(bx, 1.3 + (h - 1.32) * 0.5, -d * 0.48);
    g.add(rod);
  }
  for (const sx of [-w * 0.48, w * 0.48]) {
    const sideBrass = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, d - 0.1), mats.brushedBrass);
    sideBrass.position.set(sx, 1.28, 0);
    g.add(sideBrass);
    for (let bz = -1.05; bz <= 1.05; bz += 0.26) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, h - 1.32, 6), mats.ironMetal);
      rod.position.set(sx, 1.3 + (h - 1.32) * 0.5, bz);
      g.add(rod);
    }
  }

  // Ornate cabin roof canopy + brass overhead cornice + pulley beam + warm hanging lantern
  const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.22, d + 0.12), mats.oakWood);
  roof.position.y = h;
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.12, d + 0.2), mats.brushedBrass);
  cornice.position.y = h - 0.14;
  const pulleyWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 16), mats.brushedBrass);
  pulleyWheel.rotation.z = Math.PI / 2;
  pulleyWheel.position.set(0, h + 0.36, 0);
  g.add(roof, cornice, pulleyWheel);

  // Brass hoisting cables extending up inside the shaft
  for (const cx of [-0.36, 0.36]) {
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 32, 6), mats.ironMetal);
    cable.position.set(cx, h + 16, -0.15);
    g.add(cable);
  }

  // Hanging brass lantern inside cabin ceiling
  const lanternChain = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.42, 6), mats.brushedBrass);
  lanternChain.position.set(0, h - 0.32, 0);
  const lanternCage = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.32, 8), mats.brushedBrass);
  lanternCage.position.set(0, h - 0.58, 0);
  const lanternCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xffdf9a }),
  );
  lanternCore.position.set(0, h - 0.58, 0);
  const lanternLight = new THREE.PointLight(0xffcb78, 13, 12, 1.5);
  lanternLight.position.set(0, h - 0.72, 0);
  g.add(lanternChain, lanternCage, lanternCore, lanternLight);

  // Interior brass floor dial panel mounted on North back wall (visible facing player)
  const dialCanvas = makeLiftDialTexture();
  drawLiftDial(dialCanvas.ctx, dialCanvas.tex, 1, 1, false, 'CABIN');
  const dialBacking = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.72, 0.08), mats.brushedBrass);
  dialBacking.position.set(0, 2.38, -d * 0.44);
  const dialFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.3, 0.62),
    new THREE.MeshBasicMaterial({ map: dialCanvas.tex }),
  );
  dialFace.position.set(0, 2.38, -d * 0.44 + 0.045);
  g.add(dialBacking, dialFace);

  // Brass wall button console inside cabin (right front jamb)
  const panelBox = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.76, 0.32), mats.brushedBrass);
  panelBox.position.set(w * 0.43, 1.35, d * 0.32);
  g.add(panelBox);
  for (let b = 0; b < 5; b++) {
    const btn = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xfde68a, emissive: 0xd97706, emissiveIntensity: 0.7 }),
    );
    btn.position.set(w * 0.36, 1.08 + b * 0.13, d * 0.32);
    g.add(btn);
  }

  // Sliding wrought-iron & brass cabin doors on South entry (z = +d * 0.47)
  const makeDoorHalf = (isRight: boolean) => {
    const dg = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.42, 3.05, 0.07), mats.brushedBrass);
    frame.position.set(isRight ? 0.71 : -0.71, 1.54, 0);
    const lowerPanel = new THREE.Mesh(new THREE.BoxGeometry(1.32, 1.15, 0.09), mats.oakWood);
    lowerPanel.position.set(isRight ? 0.71 : -0.71, 0.6, 0);
    dg.add(frame, lowerPanel);
    for (let bx = 0.22; bx <= 1.22; bx += 0.25) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.8, 6), mats.ironMetal);
      bar.position.set(isRight ? bx : -bx, 2.08, 0);
      dg.add(bar);
    }
    return dg;
  };
  const doorLeft = makeDoorHalf(false);
  doorLeft.position.set(-0.02, 0, d * 0.47);
  const doorRight = makeDoorHalf(true);
  doorRight.position.set(0.02, 0, d * 0.47);
  g.add(doorLeft, doorRight);

  let lastKey = '';
  return {
    group: g,
    doorLeft,
    doorRight,
    lanternLight,
    setDialFloor(currentFloor: number, targetFloor: number, moving: boolean) {
      const k = `${currentFloor}_${targetFloor}_${moving ? 1 : 0}`;
      if (k === lastKey) return;
      lastKey = k;
      drawLiftDial(dialCanvas.ctx, dialCanvas.tex, currentFloor, targetFloor, moving, 'CABIN');
    },
  };
}

export function makeLiftLandingGate(
  mats: WizardingMaterialLibrary,
  floorNum: number,
): LiftLandingGateHandle {
  const g = new THREE.Group();

  // Ornate brass doorway frame trimming the shaft opening
  const jambL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.6, 0.44), mats.brushedBrass);
  jambL.position.set(-1.32, 1.8, 0);
  const jambR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.6, 0.44), mats.brushedBrass);
  jambR.position.set(1.32, 1.8, 0);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.28, 0.48), mats.brushedBrass);
  lintel.position.set(0, 3.55, 0);
  g.add(jambL, jambR, lintel);

  // Overhead brass dial plaque showing current lift position
  const dialCanvas = makeLiftDialTexture();
  drawLiftDial(dialCanvas.ctx, dialCanvas.tex, 1, 1, false, `LIFT · ${floorNum}F ->`);
  const plaqueFrame = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.68, 0.1), mats.brushedBrass);
  plaqueFrame.position.set(0, 4.02, 0.26);
  const plaqueFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.44, 0.58),
    new THREE.MeshBasicMaterial({ map: dialCanvas.tex }),
  );
  plaqueFace.position.set(0, 4.02, 0.315);
  g.add(plaqueFrame, plaqueFace);

  // Sliding outer iron lattice gates (close flush when lift is on another floor!)
  const makeGateHalf = (isRight: boolean) => {
    const gg = new THREE.Group();
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.14, 0.08), mats.brushedBrass);
    topRail.position.set(isRight ? 0.63 : -0.63, 3.25, 0);
    const botRail = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.18, 0.08), mats.brushedBrass);
    botRail.position.set(isRight ? 0.63 : -0.63, 0.12, 0);
    gg.add(topRail, botRail);
    for (let bx = 0.14; bx <= 1.14; bx += 0.24) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 3.1, 6), mats.ironMetal);
      bar.position.set(isRight ? bx : -bx, 1.68, 0);
      gg.add(bar);
    }
    return gg;
  };
  const gateLeft = makeGateHalf(false);
  gateLeft.position.set(-0.01, 0, 0.02);
  const gateRight = makeGateHalf(true);
  gateRight.position.set(0.01, 0, 0.02);
  g.add(gateLeft, gateRight);

  // Illuminated brass call-button pedestal on right jamb (x = +1.78, z = +0.42)
  const btnPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 1.32, 10), mats.ironMetal);
  btnPost.position.set(1.78, 0.66, 0.42);
  const btnCap = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.24), mats.brushedBrass);
  btnCap.position.set(1.78, 1.34, 0.42);
  const callOrbMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });
  const callOrb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), callOrbMat);
  callOrb.position.set(1.78, 1.5, 0.42);
  g.add(btnPost, btnCap, callOrb);

  let lastKey = '';
  return {
    group: g,
    gateLeft,
    gateRight,
    callOrbMat,
    setIndicator(liftFloor: number, moving: boolean) {
      const k = `${liftFloor}_${moving ? 1 : 0}`;
      if (k === lastKey) return;
      lastKey = k;
      drawLiftDial(dialCanvas.ctx, dialCanvas.tex, liftFloor, liftFloor, moving, 'AT');
    },
  };
}

