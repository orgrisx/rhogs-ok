import * as THREE from 'three';
import type { WizardingMaterialLibrary } from './materials';

export type CharacterHairStyle =
  | 'tousled'
  | 'long_wavy'
  | 'braided_twin'
  | 'slicked'
  | 'wizard_long'
  | 'chignon_hat'
  | 'shaggy_mane'
  | 'tudor_beret';

export interface HumanoidCharacterSpec {
  id: string;
  robeColor: number;
  vestColor?: number;
  accentColor: number;
  tieSecondaryColor?: number;
  skinTone: number;
  irisColor: number;
  hairColor: number;
  hairStyle: CharacterHairStyle;
  scarfMat?: THREE.Material;
  robeMat?: THREE.Material;
  freckles?: boolean;
  glasses?: 'round' | 'halfmoon';
  beard?: 'long_silver' | 'bushy_dark' | 'tudor_goatee';
  hat?: 'pointed_wizard' | 'witch_tilted' | 'tudor_beret' | 'herbology_wide';
  isSpirit?: boolean;
  sorrowful?: boolean;
  ghostShader?: boolean;
  isFemaleDress?: boolean;
  isStudentUniform?: boolean;
  buildScale?: number;
  widthScale?: number;
  withWand?: boolean;
}

export interface HumanoidRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  chestGroup: THREE.Group;
  headPivot: THREE.Group;
  jawGroup: THREE.Group;
  eyelidL: THREE.Mesh;
  eyelidR: THREE.Mesh;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftForearmPivot: THREE.Group;
  rightForearmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftShinPivot: THREE.Group;
  rightShinPivot: THREE.Group;
  capePivot: THREE.Group;
  scarfTailPivot: THREE.Group;
  wandTipAnchor: THREE.Object3D;
  robeMaterial: THREE.Material;
  vestMaterial: THREE.Material;
  skinMaterial: THREE.Material;
  hairMaterial: THREE.Material;
  isSpirit: boolean;
  sorrowful: boolean;
  blinkTimer: number;
  ghostUniforms?: {
    uTime: { value: number };
    uOriginY: { value: number };
  };
}

function gaussian2(dx: number, dy: number, sx: number, sy: number): number {
  return Math.exp(-((dx * dx) / (2 * sx * sx) + (dy * dy) / (2 * sy * sy)));
}

function createEtherealGhostMaterial(): {
  material: THREE.ShaderMaterial;
  uniforms: { uTime: { value: number }; uOriginY: { value: number } };
} {
  const uniforms = {
    uTime: { value: 0 },
    uOriginY: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOriginY;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;

      void main() {
        vec3 N = normalize(vNormalW);
        if (!gl_FrontFacing) N = -N;
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 2.05);

        float waveA = sin(vWorldPos.y * 15.0 - uTime * 2.5 + sin(vWorldPos.x * 8.0 + uTime * 1.4));
        float waveB = cos(vWorldPos.y * 9.5 + vWorldPos.z * 7.0 - uTime * 1.85);
        float shimmer = 0.5 + 0.5 * (0.6 * waveA + 0.4 * waveB);
        float pulse = 0.92 + 0.08 * sin(uTime * 2.1);

        // Soft pale cyan-silver ectoplasmic palette
        vec3 coreColor = vec3(0.45, 0.80, 0.97);
        vec3 rimColor = vec3(0.90, 0.98, 1.0);
        vec3 col = mix(coreColor, rimColor, clamp(fresnel * 0.9 + shimmer * 0.25, 0.0, 1.0));
        col *= (0.98 + fresnel * 0.72) * pulse;

        // Dissolve bottom hem of robes organically into mist
        float mistEdge = 0.055 * sin(vWorldPos.x * 11.0 + uTime * 2.3) + 0.045 * cos(vWorldPos.z * 11.0 - uTime * 1.9);
        float relY = (vWorldPos.y - uOriginY) + mistEdge;
        float hemFade = smoothstep(0.08, 0.58, relY);

        float alpha = (mix(0.18, 0.78, fresnel) + shimmer * 0.07) * hemFade;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.86));
      }
    `,
  });
  return { material, uniforms };
}

/**
 * Builds a single continuous sculpted human head mesh with brow ridge,
 * eye orbital sockets, cheekbones, nasal bridge & tip, philtrum, lips,
 * jawline, and tapered chin, plus subtle vertex-color skin shading.
 */
function createSculptedHeadGeometry(isSpirit: boolean, sorrowful = false): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.114, 38, 32);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Base human cranium proportions
    x *= 0.89;
    y *= 1.15;
    z *= 1.03;

    // Gentle temple narrowing above eye level
    if (y > -0.01 && z > -0.02) {
      const templeMask = Math.max(0, 1 - Math.abs(y - 0.03) / 0.07) * Math.max(0, (Math.abs(x) - 0.065) / 0.04);
      x -= Math.sign(x) * templeMask * 0.012;
    }

    // Jawline & tapered chin sculpture below cheekbones
    if (y < -0.01) {
      const jawT = THREE.MathUtils.clamp((-0.01 - y) / 0.125, 0, 1);
      // Taper sides into defined jaw contour
      x *= 1.0 - jawT * 0.34;
      if (z < 0) {
        // Tuck underside of skull behind jaw cleanly
        z *= 1.0 - jawT * 0.42;
      } else {
        // Pull chin subtly forward and sharpen mandibular ridge
        const chinCenter = Math.exp(-(x * x) / (2 * 0.032 * 0.032));
        z += jawT * 0.022 * chinCenter;
        y -= jawT * 0.012 * chinCenter;
      }
    }

    // Face features only on anterior hemisphere (z > 0.02)
    let rShade = 1.0;
    let gShade = 1.0;
    let bShade = 1.0;

    if (z > 0.02) {
      // 1. Orbital Eye Sockets (recess cleanly so eyeballs sit naturally inside head)
      const eyeL = gaussian2(x + 0.037, y - 0.014, 0.017, 0.013);
      const eyeR = gaussian2(x - 0.037, y - 0.014, 0.017, 0.013);
      const socket = Math.max(eyeL, eyeR);
      z -= socket * 0.018;

      // 2. Subtle Brow Ridge above eyes
      const brow =
        gaussian2(x + 0.036, y - 0.038, 0.021, 0.008) +
        gaussian2(x - 0.036, y - 0.038, 0.021, 0.008) +
        gaussian2(x, y - 0.034, 0.018, 0.007) * 0.55;
      z += brow * 0.0075;

      // 3. Cheekbones (Zygomatic projection)
      const cheek =
        gaussian2(x + 0.052, y + 0.016, 0.022, 0.018) +
        gaussian2(x - 0.052, y + 0.016, 0.022, 0.018);
      z += cheek * 0.0095;
      x += Math.sign(x) * cheek * 0.003;

      // 4. Sculpted Nose Bridge, Tip & Nostril Wings
      const bridge = gaussian2(x, y - 0.004, 0.0095, 0.024);
      const tip = gaussian2(x, y + 0.024, 0.011, 0.0095);
      const nostrils =
        gaussian2(x + 0.013, y + 0.028, 0.0065, 0.0065) +
        gaussian2(x - 0.013, y + 0.028, 0.0065, 0.0065);
      z += bridge * 0.018 + tip * 0.021 + nostrils * 0.007;

      // 5. Philtrum groove & contoured Upper/Lower Lips
      const philtrum = gaussian2(x, y + 0.04, 0.0055, 0.007);
      const upperLip =
        gaussian2(x - 0.008, y + 0.051, 0.011, 0.0045) +
        gaussian2(x + 0.008, y + 0.051, 0.011, 0.0045);
      const lowerLip = gaussian2(x, y + 0.062, 0.014, 0.0055);
      const mouthSeam = gaussian2(x, y + 0.0565, 0.018, 0.0022);
      z += upperLip * 0.006 + lowerLip * 0.0065 - philtrum * 0.0025 - mouthSeam * 0.0038;

      if (sorrowful) {
        const cornerDroop =
          gaussian2(x + 0.018, y + 0.062, 0.009, 0.006) +
          gaussian2(x - 0.018, y + 0.062, 0.009, 0.006);
        y -= cornerDroop * 0.0045;
        z -= cornerDroop * 0.002;
      }

      // Subtle natural facial vertex shading (orbital depth, rosy cheeks, natural lips)
      if (!isSpirit) {
        const lipMask = THREE.MathUtils.clamp(upperLip * 0.85 + lowerLip * 0.9, 0, 1);
        const blush = THREE.MathUtils.clamp(cheek * 0.48 + tip * 0.2, 0, 0.55);
        const ao = THREE.MathUtils.clamp(socket * 0.24 + mouthSeam * 0.35 + nostrils * 0.14, 0, 0.45);

        rShade = 1.0 + blush * 0.06 - ao * 0.24;
        gShade = 1.0 - blush * 0.09 - lipMask * 0.28 - ao * 0.28;
        bShade = 1.0 - blush * 0.1 - lipMask * 0.26 - ao * 0.26;
      }
    }

    pos.setXYZ(i, x, y, z);
    colors[i * 3] = THREE.MathUtils.clamp(rShade, 0.52, 1.08);
    colors[i * 3 + 1] = THREE.MathUtils.clamp(gShade, 0.42, 1.05);
    colors[i * 3 + 2] = THREE.MathUtils.clamp(bShade, 0.42, 1.05);
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a curved, tapered ribbon-lock mesh for realistic layered hair strands
 * (eliminates solid painted caps and stiff cones).
 */
function createHairLockGeometry(
  points: THREE.Vector3[],
  baseHalfWidth: number,
  tipHalfWidth: number,
  thickness: number,
  segs = 10,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const upRef = new THREE.Vector3(0, 1, 0);
  const tan = new THREE.Vector3();
  const side = new THREE.Vector3();
  const norm = new THREE.Vector3();

  // 4 vertices around cross section per ring: left, top-arch, right, bottom-arch
  const ringCount = segs + 1;
  for (let i = 0; i < ringCount; i++) {
    const t = i / segs;
    const pt = curve.getPointAt(t);
    curve.getTangentAt(t, tan).normalize();

    side.crossVectors(tan, upRef);
    if (side.lengthSq() < 1e-4) {
      side.set(1, 0, 0);
    } else {
      side.normalize();
    }
    norm.crossVectors(side, tan).normalize();

    // Smooth taper at root and tip
    const widthCurve = Math.sin(Math.min(1, t * 3.2) * (Math.PI / 2)) * (1 - Math.pow(t, 1.65) * 0.85);
    const hw = THREE.MathUtils.lerp(baseHalfWidth, tipHalfWidth, t) * Math.max(0.18, widthCurve);
    const ht = thickness * (1 - t * 0.68);

    const v0x = pt.x - side.x * hw;
    const v0y = pt.y - side.y * hw;
    const v0z = pt.z - side.z * hw;

    const v1x = pt.x + norm.x * ht;
    const v1y = pt.y + norm.y * ht;
    const v1z = pt.z + norm.z * ht;

    const v2x = pt.x + side.x * hw;
    const v2y = pt.y + side.y * hw;
    const v2z = pt.z + side.z * hw;

    const v3x = pt.x - norm.x * ht * 0.65;
    const v3y = pt.y - norm.y * ht * 0.65;
    const v3z = pt.z - norm.z * ht * 0.65;

    positions.push(v0x, v0y, v0z, v1x, v1y, v1z, v2x, v2y, v2z, v3x, v3y, v3z);
    uvs.push(0, t, 0.5, t, 1, t, 0.5, t);
  }

  for (let i = 0; i < segs; i++) {
    const b = i * 4;
    const n = (i + 1) * 4;
    for (let k = 0; k < 4; k++) {
      const kNext = (k + 1) % 4;
      indices.push(b + k, b + kNext, n + k);
      indices.push(b + kNext, n + kNext, n + k);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function addLayeredHairAndHeadwear(
  craniumGroup: THREE.Group,
  spec: HumanoidCharacterSpec,
  mats: WizardingMaterialLibrary,
  hairMat: THREE.Material,
  robeMat: THREE.Material,
  accentMat: THREE.Material,
  jawGroup: THREE.Group,
) {
  // Subtle close-fitting root under-cap slightly smaller than strand shells so zero scalp gaps appear
  const rootBase = new THREE.Mesh(
    new THREE.SphereGeometry(0.109, 18, 16, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat,
  );
  rootBase.scale.set(0.91, 1.12, 1.03);
  rootBase.position.set(0, 0.018, -0.012);
  craniumGroup.add(rootBase);

  const addLock = (pts: Array<[number, number, number]>, baseW: number, tipW: number, thick = 0.014) => {
    const vecs = pts.map(([px, py, pz]) => new THREE.Vector3(px, py, pz));
    const mesh = new THREE.Mesh(createHairLockGeometry(vecs, baseW, tipW, thick, 9), hairMat);
    mesh.castShadow = !spec.isSpirit;
    craniumGroup.add(mesh);
  };

  if (spec.hairStyle === 'tousled') {
    // Swept tousled crown + layered side locks + textured forehead fringe (no solid cones!)
    for (let i = -3; i <= 3; i++) {
      const u = i / 3;
      const sx = u * 0.072;
      const sweep = (i % 2 === 0 ? 1 : -1) * 0.016 + u * 0.025;
      addLock(
        [
          [sx * 0.4, 0.125, -0.01],
          [sx * 0.85 + sweep * 0.4, 0.118, 0.065],
          [sx + sweep, 0.068 - Math.abs(u) * 0.012, 0.104 - Math.abs(u) * 0.012],
          [sx + sweep * 1.25, 0.036 - Math.abs(u) * 0.015, 0.106 - Math.abs(u) * 0.016],
        ],
        0.024,
        0.007,
        0.013,
      );
    }
    // Layered crown & back nape locks sweeping naturally down behind ears
    for (let i = 0; i < 11; i++) {
      const a = Math.PI * 0.2 + (i / 10) * Math.PI * 1.6;
      const rx = Math.sin(a) * 0.105;
      const rz = Math.cos(a) * 0.112;
      if (rz > 0.045) continue;
      addLock(
        [
          [rx * 0.35, 0.126, rz * 0.35],
          [rx * 0.96, 0.082, rz * 0.96],
          [rx * 1.07, 0.005, rz * 1.06],
          [rx * 1.02, -0.075, rz * 1.04],
        ],
        0.03,
        0.011,
        0.016,
      );
    }
  } else if (spec.hairStyle === 'long_wavy') {
    // Center-parted flowing layered wavy hair cascading over shoulders
    for (const sx of [-1, 1]) {
      for (let k = 0; k < 5; k++) {
        const zOff = 0.055 - k * 0.038;
        const xSpread = 0.098 + Math.sin(k * 0.9) * 0.012;
        addLock(
          [
            [sx * 0.014, 0.132, 0.015 - k * 0.014],
            [sx * (xSpread * 0.85), 0.088, zOff + 0.012],
            [sx * (xSpread + 0.014), -0.01, zOff - 0.01],
            [sx * (xSpread + 0.024), -0.14 - k * 0.018, zOff - 0.022],
            [sx * (xSpread + 0.012), -0.24 - k * 0.014, zOff - 0.008],
          ],
          0.034,
          0.012,
          0.017,
        );
      }
    }
    for (let b = -2; b <= 2; b++) {
      addLock(
        [
          [b * 0.022, 0.122, -0.025],
          [b * 0.045, 0.045, -0.115],
          [b * 0.052, -0.095, -0.128],
          [b * 0.048, -0.245, -0.116],
        ],
        0.038,
        0.016,
        0.018,
      );
    }
  } else if (spec.hairStyle === 'slicked') {
    // Sleek parted locks combed smoothly back with refined side taper
    for (let i = -4; i <= 4; i++) {
      const u = i / 4;
      addLock(
        [
          [u * 0.068, 0.098, 0.072 - Math.abs(u) * 0.022],
          [u * 0.085, 0.126, 0.012],
          [u * 0.092, 0.088, -0.075],
          [u * 0.082, -0.015, -0.11],
        ],
        0.025,
        0.01,
        0.013,
      );
    }
  } else if (spec.hairStyle === 'wizard_long') {
    for (let i = 0; i < 12; i++) {
      const a = Math.PI * 0.15 + (i / 11) * Math.PI * 1.7;
      const rx = Math.sin(a) * 0.108;
      const rz = Math.cos(a) * 0.112;
      if (rz > 0.05) continue;
      addLock(
        [
          [rx * 0.3, 0.128, rz * 0.3],
          [rx * 0.98, 0.07, rz * 0.98],
          [rx * 1.08, -0.06, rz * 1.06],
          [rx * 1.12, -0.25, rz * 1.04],
        ],
        0.034,
        0.014,
        0.016,
      );
    }
  } else if (spec.hairStyle === 'braided_twin') {
    for (const sx of [-1, 1]) {
      addLock(
        [
          [sx * 0.012, 0.128, 0.018],
          [sx * 0.096, 0.075, 0.022],
          [sx * 0.11, -0.03, 0.032],
          [sx * 0.12, -0.185, 0.042],
        ],
        0.034,
        0.015,
        0.018,
      );
      for (let seg = 0; seg < 4; seg++) {
        const bead = new THREE.Mesh(new THREE.SphereGeometry(0.028 - seg * 0.0025, 10, 10), hairMat);
        bead.position.set(sx * (0.104 + seg * 0.005), -0.04 - seg * 0.048, 0.028 + seg * 0.008);
        craniumGroup.add(bead);
      }
      // Ribbon tie at bottom of each braided pigtail
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.005, 6, 12), accentMat);
      tie.position.set(sx * 0.12, -0.21, 0.056);
      tie.rotation.x = Math.PI / 2;
      craniumGroup.add(tie);
    }
  } else if (spec.hairStyle === 'chignon_hat') {
    for (let i = -3; i <= 3; i++) {
      addLock(
        [
          [i * 0.022, 0.12, 0.04],
          [i * 0.028, 0.09, -0.04],
          [i * 0.016, 0.0, -0.115],
        ],
        0.026,
        0.012,
        0.014,
      );
    }
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.056, 14, 12), hairMat);
    bun.position.set(0, -0.01, -0.118);
    craniumGroup.add(bun);
  } else if (spec.hairStyle === 'shaggy_mane') {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const rx = Math.cos(a) * 0.112;
      const rz = Math.sin(a) * 0.112;
      if (rz > 0.055) continue;
      addLock(
        [
          [rx * 0.35, 0.128, rz * 0.35],
          [rx * 1.06, 0.065, rz * 1.06],
          [rx * 1.24, -0.045, rz * 1.2],
          [rx * 1.18, -0.165, rz * 1.14],
        ],
        0.042,
        0.016,
        0.022,
      );
    }
  }

  // Facial Hair (Beards / Tudor Goatee)
  if (spec.beard === 'long_silver') {
    addLock(
      [
        [-0.048, -0.042, 0.095],
        [0, -0.036, 0.116],
        [0.048, -0.042, 0.095],
      ],
      0.014,
      0.014,
      0.01,
    );
    for (let b = -2; b <= 2; b++) {
      addLock(
        [
          [b * 0.018, -0.065, 0.088],
          [b * 0.022, -0.15, 0.092],
          [b * 0.012, -0.26, 0.084],
          [0, -0.35, 0.075],
        ],
        0.024,
        0.008,
        0.016,
      );
    }
    const beardClasp = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.03, 10), mats.brushedBrass);
    beardClasp.position.set(0, -0.25, 0.088);
    jawGroup.add(beardClasp);
  } else if (spec.beard === 'bushy_dark') {
    for (let b = -3; b <= 3; b++) {
      addLock(
        [
          [b * 0.022, -0.03, 0.075],
          [b * 0.028, -0.12, 0.095],
          [b * 0.02, -0.22, 0.078],
        ],
        0.032,
        0.014,
        0.022,
      );
    }
  } else if (spec.beard === 'tudor_goatee') {
    const goatee = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.072, 10), hairMat);
    goatee.rotation.x = Math.PI;
    goatee.position.set(0, -0.08, 0.078);
    jawGroup.add(goatee);
  }

  // Headwear
  if (spec.hat === 'pointed_wizard' || spec.hat === 'witch_tilted') {
    const hatGroup = new THREE.Group();
    const hatPts = [
      new THREE.Vector2(0.245, 0.0),
      new THREE.Vector2(0.225, 0.014),
      new THREE.Vector2(0.132, 0.024),
      new THREE.Vector2(0.124, 0.06),
      new THREE.Vector2(0.082, 0.16),
      new THREE.Vector2(0.036, 0.27),
      new THREE.Vector2(0.006, 0.34),
    ];
    const hatMesh = new THREE.Mesh(new THREE.LatheGeometry(hatPts, 24), robeMat);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.132, 0.032, 20), accentMat);
    band.position.y = 0.036;
    hatGroup.add(hatMesh, band);
    hatGroup.position.set(0, 0.108, -0.012);
    hatGroup.rotation.x = -0.12;
    if (spec.hat === 'witch_tilted') hatGroup.rotation.z = 0.08;
    craniumGroup.add(hatGroup);
  } else if (spec.hat === 'tudor_beret') {
    const beret = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.118, 0.065, 20), robeMat);
    beret.position.set(0.02, 0.118, -0.01);
    beret.rotation.z = -0.18;
    const feather = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.16, 4, 8), accentMat);
    feather.position.set(0.13, 0.17, -0.04);
    feather.rotation.z = -0.85;
    craniumGroup.add(beret, feather);
  } else if (spec.hat === 'herbology_wide') {
    const hatGroup = new THREE.Group();
    const hatPts = [
      new THREE.Vector2(0.295, 0.0),
      new THREE.Vector2(0.25, 0.014),
      new THREE.Vector2(0.135, 0.028),
      new THREE.Vector2(0.126, 0.095),
      new THREE.Vector2(0.088, 0.165),
      new THREE.Vector2(0.0, 0.175),
    ];
    const hatMesh = new THREE.Mesh(new THREE.LatheGeometry(hatPts, 24), robeMat);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.138, 0.034, 20), accentMat);
    band.position.y = 0.038;
    const leafSprig = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.12), mats.botanicalLeaf);
    leafSprig.position.set(0.14, 0.065, 0.04);
    leafSprig.rotation.set(0.2, 0.4, -0.5);
    hatGroup.add(hatMesh, band, leafSprig);
    hatGroup.position.set(0, 0.102, -0.01);
    hatGroup.rotation.x = -0.08;
    hatGroup.rotation.z = -0.06;
    craniumGroup.add(hatGroup);
  }
}

function addFaceAndHead(
  spec: HumanoidCharacterSpec,
  mats: WizardingMaterialLibrary,
  skinMat: THREE.Material,
  hairMat: THREE.Material,
  robeMat: THREE.Material,
  accentMat: THREE.Material,
): {
  headPivot: THREE.Group;
  jawGroup: THREE.Group;
  eyelidL: THREE.Mesh;
  eyelidR: THREE.Mesh;
} {
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.535, 0);

  // Vertex-colored face skin material so lips, blush & orbital depth blend continuously
  const headSkinMat = spec.isSpirit
    ? skinMat
    : (() => {
        const clone = (skinMat as THREE.MeshPhysicalMaterial).clone();
        clone.vertexColors = true;
        return clone;
      })();

  // Sculpted Anatomical Neck with gentle sternocleidomastoid taper
  const neckPts = [
    new THREE.Vector2(0.072, 0.0),
    new THREE.Vector2(0.062, 0.05),
    new THREE.Vector2(0.056, 0.1),
    new THREE.Vector2(0.058, 0.135),
  ];
  const neck = new THREE.Mesh(new THREE.LatheGeometry(neckPts, 16), skinMat);
  neck.position.set(0, -0.01, -0.012);
  neck.castShadow = !spec.isSpirit;
  headPivot.add(neck);

  // Continuous Sculpted Human Head & Face Mesh
  const craniumGroup = new THREE.Group();
  craniumGroup.position.set(0, 0.195, 0.01);

  const sculptedHead = new THREE.Mesh(
    createSculptedHeadGeometry(Boolean(spec.isSpirit), Boolean(spec.sorrowful)),
    headSkinMat,
  );
  sculptedHead.castShadow = !spec.isSpirit;
  sculptedHead.receiveShadow = !spec.isSpirit;
  craniumGroup.add(sculptedHead);

  // Subtle jaw pivot anchor for subtle speech articulation
  const jawGroup = new THREE.Group();
  jawGroup.position.set(0, -0.042, 0.02);
  craniumGroup.add(jawGroup);

  // Sculpted Anatomical Ears (outer helix + inner lobe contour)
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), skinMat);
    ear.scale.set(0.34, 1.16, 0.68);
    ear.position.set(sx * 0.101, -0.008, -0.002);
    ear.rotation.y = sx * 0.22;
    craniumGroup.add(ear);
  }

  // Recessed Eyes, Contoured Eyelids & Natural Feathered Eyebrows
  const ghostEyeMat = spec.isSpirit
    ? new THREE.MeshPhysicalMaterial({
        color: 0xdcf4ff,
        emissive: 0x7dd3fc,
        emissiveIntensity: 0.9,
        transparent: true,
        opacity: 0.72,
        roughness: 0.12,
      })
    : null;
  const eyeMat = ghostEyeMat ?? mats.createEyeMaterial(spec.irisColor);
  const lidGeo = new THREE.SphereGeometry(0.0205, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.52);

  const eyelidL = new THREE.Mesh(lidGeo, skinMat);
  const eyelidR = new THREE.Mesh(lidGeo, skinMat);

  const tearMat = spec.sorrowful
    ? new THREE.MeshPhysicalMaterial({
        color: 0xe0f2fe,
        emissive: 0xbae6fd,
        emissiveIntensity: 0.95,
        transparent: true,
        opacity: 0.78,
        roughness: 0.05,
        clearcoat: 1.0,
      })
    : null;

  for (const { sx, lid } of [
    { sx: -1, lid: eyelidL },
    { sx: 1, lid: eyelidR },
  ]) {
    const eyeBall = new THREE.Mesh(new THREE.SphereGeometry(0.0185, 16, 16), eyeMat);
    eyeBall.rotation.y = -Math.PI / 2;
    eyeBall.position.set(sx * 0.037, 0.014, 0.088);
    craniumGroup.add(eyeBall);

    // Subtle upper lash contour framing the eye socket
    const lashCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.022, 0.018, 0.101),
      new THREE.Vector3(sx * 0.037, 0.024, 0.106),
      new THREE.Vector3(sx * 0.052, 0.017, 0.098),
    ]);
    const lash = new THREE.Mesh(
      new THREE.TubeGeometry(lashCurve, 6, 0.0022, 5, false),
      spec.isSpirit ? skinMat : hairMat,
    );
    craniumGroup.add(lash);

    lid.position.set(sx * 0.037, 0.014, 0.088);
    lid.rotation.x = spec.sorrowful ? -0.28 : -0.5;
    craniumGroup.add(lid);

    // Arched anatomical eyebrow (upturned inner corners when sorrowful)
    const innerBrowOffset = spec.sorrowful ? 0.0075 : spec.id === 'draco' ? -0.003 : 0;
    const outerBrowOffset = spec.sorrowful ? -0.0055 : spec.id === 'draco' ? 0.005 : 0;
    const browCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.019, 0.038 + innerBrowOffset, 0.104),
      new THREE.Vector3(sx * 0.038, 0.043 + (spec.sorrowful ? 0.001 : 0), 0.102),
      new THREE.Vector3(sx * 0.056, 0.036 + outerBrowOffset, 0.092),
    ]);
    const brow = new THREE.Mesh(new THREE.TubeGeometry(browCurve, 7, 0.0042, 6, false), hairMat);
    craniumGroup.add(brow);

    // Glistening ghostly tear streaks beneath eyes
    if (tearMat) {
      const tearCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 0.035, 0.004, 0.103),
        new THREE.Vector3(sx * 0.039, -0.014, 0.105),
        new THREE.Vector3(sx * 0.042, -0.031, 0.101),
      ]);
      const tear = new THREE.Mesh(new THREE.TubeGeometry(tearCurve, 6, 0.0024, 6, false), tearMat);
      craniumGroup.add(tear);
    }
  }

  // Well-Fitted Round / Half-Moon Wire Spectacles with Temple Arms to the Ears
  if (spec.glasses) {
    const rimRadius = spec.glasses === 'halfmoon' ? 0.02 : 0.024;
    const rimGeo = new THREE.TorusGeometry(rimRadius, 0.0022, 8, 22);
    const frameMat = spec.isSpirit
      ? new THREE.MeshPhysicalMaterial({
          color: 0xdcf4ff,
          emissive: 0x7dd3fc,
          emissiveIntensity: 0.45,
          metalness: 0.7,
          roughness: 0.18,
          transparent: true,
          opacity: 0.82,
        })
      : mats.brushedBrass;
    const lensMat = new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      roughness: 0.04,
      metalness: 0.05,
      transparent: true,
      opacity: 0.2,
      clearcoat: 1.0,
    });
    const lensGeo = new THREE.CircleGeometry(rimRadius * 0.94, 18);
    const yOff = spec.glasses === 'halfmoon' ? 0.006 : 0.013;

    for (const sx of [-1, 1]) {
      const rim = new THREE.Mesh(rimGeo, frameMat);
      rim.position.set(sx * 0.038, yOff, 0.114);
      rim.rotation.y = sx * 0.1;
      craniumGroup.add(rim);

      const lens = new THREE.Mesh(lensGeo, lensMat);
      lens.position.set(sx * 0.038, yOff, 0.114);
      lens.rotation.y = sx * 0.1;
      craniumGroup.add(lens);

      // Slender temple arm curving back cleanly to the ear
      const armCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 0.061, yOff + 0.003, 0.11),
        new THREE.Vector3(sx * 0.094, yOff + 0.004, 0.06),
        new THREE.Vector3(sx * 0.1, 0.002, -0.004),
      ]);
      const arm = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 6, 0.0018, 5, false), frameMat);
      craniumGroup.add(arm);
    }

    const bridgeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.015, yOff + 0.002, 0.115),
      new THREE.Vector3(0, yOff + 0.007, 0.118),
      new THREE.Vector3(0.015, yOff + 0.002, 0.115),
    ]);
    const bridge = new THREE.Mesh(new THREE.TubeGeometry(bridgeCurve, 5, 0.0018, 5, false), frameMat);
    craniumGroup.add(bridge);
  }

  addLayeredHairAndHeadwear(craniumGroup, spec, mats, hairMat, robeMat, accentMat, jawGroup);

  headPivot.add(craniumGroup);
  return { headPivot, jawGroup, eyelidL, eyelidR };
}

export function buildHumanoidRig(
  spec: HumanoidCharacterSpec,
  mats: WizardingMaterialLibrary,
): HumanoidRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  const chestGroup = new THREE.Group();
  const scale = spec.buildScale ?? 1.0;
  const wScale = spec.widthScale ?? 1.0;

  const isSpirit = Boolean(spec.isSpirit);
  const ghostSetup = spec.ghostShader ? createEtherealGhostMaterial() : null;

  const robeMaterial: THREE.Material = ghostSetup
    ? ghostSetup.material
    : isSpirit
      ? new THREE.MeshPhysicalMaterial({
          color: 0x99d6ff,
          emissive: 0x38bdf8,
          emissiveIntensity: 0.72,
          transparent: true,
          opacity: 0.62,
          roughness: 0.25,
          clearcoat: 0.6,
        })
      : spec.robeMat
        ? (spec.robeMat as THREE.MeshPhysicalMaterial)
        : mats.createWoolMaterial(spec.robeColor, 0x5c6e91);

  const vestMat: THREE.Material = isSpirit
    ? robeMaterial
    : spec.isStudentUniform
      ? mats.createKnitMaterial(spec.vestColor ?? 0x262936, 0x4b556d)
      : mats.createWoolMaterial(spec.vestColor ?? 0x262936, 0x454e66);

  const accentMat: THREE.Material = isSpirit
    ? robeMaterial
    : mats.createTieMaterial(spec.accentColor, spec.tieSecondaryColor ?? 0xd4af37);

  const skinMat: THREE.Material = isSpirit
    ? robeMaterial
    : mats.createSkinMaterial(spec.skinTone, Boolean(spec.freckles));

  const hairMat: THREE.Material = isSpirit ? robeMaterial : mats.createHairMaterial(spec.hairColor);

  const bootMat: THREE.Material = isSpirit ? robeMaterial : mats.leatherBoot;
  const shirtMat: THREE.Material = isSpirit ? robeMaterial : mats.crispShirt;

  // -------------------------------------------------------------------------
  // 1. ANATOMICAL LEGS WITH KNEE ARTICULATION, TROUSER TAPER & LEATHER SHOES
  // -------------------------------------------------------------------------
  const leftLegPivot = new THREE.Group();
  const rightLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.098 * wScale, 0.87, 0);
  rightLegPivot.position.set(0.098 * wScale, 0.87, 0);

  const trouserMat = isSpirit
    ? robeMaterial
    : mats.createWoolMaterial(spec.isStudentUniform ? 0x1e222b : spec.vestColor ?? 0x23262e, 0x3b4252);

  // Sculpted thigh trouser profile (hip -> quad curve -> knee)
  const thighPts = [
    new THREE.Vector2(0.078 * wScale, 0.02),
    new THREE.Vector2(0.081 * wScale, -0.09),
    new THREE.Vector2(0.072 * wScale, -0.24),
    new THREE.Vector2(0.058 * wScale, -0.39),
    new THREE.Vector2(0.054 * wScale, -0.44),
  ];
  const thighGeo = new THREE.LatheGeometry(thighPts, 16);
  thighGeo.scale(0.95, 1, 1.05);

  // Sculpted calf trouser profile (knee -> calf muscle -> trouser cuff)
  const calfPts = [
    new THREE.Vector2(0.056 * wScale, 0.02),
    new THREE.Vector2(0.062 * wScale, -0.1),
    new THREE.Vector2(0.052 * wScale, -0.24),
    new THREE.Vector2(0.048 * wScale, -0.34),
    new THREE.Vector2(0.054 * wScale, -0.35),
  ];
  const calfGeo = new THREE.LatheGeometry(calfPts, 16);

  // Multi-part Leather Shoe (ankle collar + sculpted vamp + stitched sole & heel)
  const shoeCollarGeo = new THREE.CylinderGeometry(0.044 * wScale, 0.047 * wScale, 0.085, 14);
  shoeCollarGeo.translate(0, -0.365, 0);
  const shoeVampGeo = new THREE.CapsuleGeometry(0.046 * wScale, 0.13, 6, 14);
  shoeVampGeo.rotateX(Math.PI / 2);
  shoeVampGeo.scale(0.96, 0.68, 1.04);
  shoeVampGeo.translate(0, -0.405, 0.048);
  const shoeSoleGeo = new THREE.BoxGeometry(0.092 * wScale, 0.022, 0.23);
  shoeSoleGeo.translate(0, -0.428, 0.048);

  const leftShinPivot = new THREE.Group();
  leftShinPivot.position.set(0, -0.43, 0);
  const rightShinPivot = new THREE.Group();
  rightShinPivot.position.set(0, -0.43, 0);

  if (!(isSpirit && spec.isFemaleDress)) {
    for (const [legPivot, shinPivot] of [
      [leftLegPivot, leftShinPivot],
      [rightLegPivot, rightShinPivot],
    ] as Array<[THREE.Group, THREE.Group]>) {
      const thigh = new THREE.Mesh(thighGeo, trouserMat);
      const calf = new THREE.Mesh(calfGeo, trouserMat);
      const collar = new THREE.Mesh(shoeCollarGeo, bootMat);
      const vamp = new THREE.Mesh(shoeVampGeo, bootMat);
      const sole = new THREE.Mesh(shoeSoleGeo, mats.creviceAoStone);
      thigh.castShadow = !isSpirit;
      calf.castShadow = !isSpirit;
      vamp.castShadow = !isSpirit;
      shinPivot.add(calf, collar, vamp, sole);
      legPivot.add(thigh, shinPivot);
    }
  }
  bodyPivot.add(leftLegPivot, rightLegPivot);

  // -------------------------------------------------------------------------
  // 2. TAILORED LAYERED TORSO: SHIRT + STRIPED TIE + KNIT SWEATER + OPEN ROBE
  // -------------------------------------------------------------------------
  chestGroup.position.set(0, 0.87, 0);

  // Sculpted Anatomical Torso (pelvis -> waist taper -> ribcage -> broad shoulder slope)
  const torsoPts = [
    new THREE.Vector2(0.145 * wScale, -0.02),
    new THREE.Vector2(0.162 * wScale, 0.08),
    new THREE.Vector2(0.146 * wScale, 0.21),
    new THREE.Vector2(0.172 * wScale, 0.38),
    new THREE.Vector2(0.188 * wScale, 0.52),
    new THREE.Vector2(0.135 * wScale, 0.61),
    new THREE.Vector2(0.078 * wScale, 0.65),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 20);
  torsoGeo.scale(1.1, 1, 0.75);
  const torsoMesh = new THREE.Mesh(torsoGeo, vestMat);
  torsoMesh.castShadow = !isSpirit;
  torsoMesh.receiveShadow = true;
  chestGroup.add(torsoMesh);

  // Crisp White Shirt V-Bib + Folded Collar Points + Diagonal-Striped House Tie
  if (spec.id === 'nick') {
    const ruff = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.034, 10, 22), accentMat);
    ruff.rotation.x = Math.PI / 2;
    ruff.position.set(0, 0.635, 0.01);
    chestGroup.add(ruff);
  } else {
    // Crisp shirt V-front inset inside knitted sweater V-neck
    const shirtFront = new THREE.Mesh(new THREE.ConeGeometry(0.082, 0.22, 4), shirtMat);
    shirtFront.rotation.z = Math.PI;
    shirtFront.rotation.y = Math.PI / 4;
    shirtFront.scale.set(1.0, 1.0, 0.32);
    shirtFront.position.set(0, 0.555, 0.125);
    chestGroup.add(shirtFront);

    // Sweater V-neck ribbed trim
    for (const sx of [-1, 1]) {
      const vTrim = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.14, 4, 8), vestMat);
      vTrim.position.set(sx * 0.042, 0.57, 0.134);
      vTrim.rotation.z = sx * -0.42;
      vTrim.rotation.x = -0.16;
      chestGroup.add(vTrim);

      const collarPoint = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.068, 4), shirtMat);
      collarPoint.scale.set(1.18, 1, 0.34);
      collarPoint.position.set(sx * 0.04, 0.598, 0.118);
      collarPoint.rotation.z = sx * 2.58;
      collarPoint.rotation.x = -0.2;
      chestGroup.add(collarPoint);
    }

    const collarBand = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.098, 0.065, 16), shirtMat);
    collarBand.position.set(0, 0.635, 0.008);
    chestGroup.add(collarBand);

    // Striped House Tie (Windsor knot + contoured woven blade)
    const tieKnot = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), accentMat);
    tieKnot.scale.set(1.05, 0.88, 0.62);
    tieKnot.position.set(0, 0.588, 0.138);

    const tieShape = new THREE.Shape();
    tieShape.moveTo(-0.014, 0);
    tieShape.lineTo(0.014, 0);
    tieShape.lineTo(0.028, -0.21);
    tieShape.lineTo(0, -0.25);
    tieShape.lineTo(-0.028, -0.21);
    tieShape.closePath();
    const tieGeo = new THREE.ExtrudeGeometry(tieShape, {
      depth: 0.009,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.002,
      bevelSegments: 2,
    });
    const tieBlade = new THREE.Mesh(tieGeo, accentMat);
    tieBlade.position.set(0, 0.58, 0.137);
    tieBlade.rotation.x = -0.05;
    chestGroup.add(tieKnot, tieBlade);
  }

  // Tailored Open Outer Hogwarts Robe (Folded Draped Front Panels + Natural Skirt Folds)
  const standingCollar = new THREE.Mesh(
    new THREE.TorusGeometry(0.112 * wScale, 0.021, 8, 18, Math.PI * 1.38),
    robeMaterial,
  );
  standingCollar.rotation.x = Math.PI / 2;
  standingCollar.rotation.z = Math.PI * 0.81;
  standingCollar.position.set(0, 0.618, -0.012);
  chestGroup.add(standingCollar);

  // Draped pleated front robe panels with subtle fabric folds (left & right parted cleanly)
  for (const sx of [-1, 1]) {
    const panelGeo = new THREE.PlaneGeometry(0.26 * wScale, 0.94, 8, 14);
    const pPos = panelGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pPos.count; i++) {
      const px = pPos.getX(i); // -0.13..0.13
      const py = pPos.getY(i); // -0.47..0.47
      const yNorm = (0.47 - py) / 0.94; // 0 shoulder, 1 hem
      const uSide = (px / (0.13 * wScale)) * sx; // -1 inner lapel edge, +1 outer side seam
      const wrapAngle = THREE.MathUtils.lerp(0.28, 1.48, (uSide + 1) * 0.5);
      const radiusX = (0.185 + yNorm * 0.115) * wScale;
      const radiusZ = 0.145 + yNorm * 0.095;
      const fold = Math.sin(uSide * Math.PI * 2.5 + yNorm * 2.0) * 0.014 * yNorm;

      const worldX = sx * Math.sin(wrapAngle) * (radiusX + fold);
      const worldZ = Math.cos(wrapAngle) * (radiusZ + fold);
      pPos.setXYZ(i, worldX, py + 0.14, worldZ);
    }
    panelGeo.computeVertexNormals();
    const panelMesh = new THREE.Mesh(panelGeo, robeMaterial);
    panelMesh.material.side = THREE.DoubleSide;
    panelMesh.castShadow = !isSpirit;
    chestGroup.add(panelMesh);

    const lapel = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.36, 5, 10), robeMaterial);
    lapel.scale.set(1.15, 1, 0.38);
    lapel.position.set(sx * 0.088 * wScale, 0.43, 0.142);
    lapel.rotation.z = sx * 0.18;
    lapel.rotation.y = sx * -0.25;
    chestGroup.add(lapel);
  }

  // Flowing pleated full school dress skirt (360-degree pleated silhouette dissolving into mist at hem)
  if (spec.isFemaleDress) {
    const skirtGeo = new THREE.CylinderGeometry(0.16 * wScale, 0.42 * wScale, 0.92, 32, 12, true);
    const sPos = skirtGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < sPos.count; i++) {
      const x = sPos.getX(i);
      const y = sPos.getY(i); // -0.46 .. +0.46
      const z = sPos.getZ(i);
      const yNorm = (0.46 - y) / 0.92; // 0 waist, 1 bottom hem
      const angle = Math.atan2(z, x);
      const pleat = Math.sin(angle * 16.0) * 0.022 * yNorm + Math.cos(angle * 7.0) * 0.012 * yNorm;
      const r = Math.hypot(x, z);
      if (r > 0.001) {
        const scaleR = (r + pleat) / r;
        sPos.setXYZ(i, x * scaleR, y, z * scaleR * 0.86);
      }
    }
    skirtGeo.computeVertexNormals();
    const skirtMesh = new THREE.Mesh(skirtGeo, robeMaterial);
    skirtMesh.position.set(0, -0.26, -0.01);
    skirtMesh.castShadow = !isSpirit;
    chestGroup.add(skirtMesh);
  }

  // Leather Belt & Brushed Brass Buckle (omitted on ethereal translucent spirit shader)
  if (!ghostSetup) {
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.155 * wScale, 0.158 * wScale, 0.038, 18), bootMat);
    belt.scale.set(1.11, 1, 0.76);
    belt.position.y = 0.16;
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.044, 0.022), mats.brushedBrass);
    buckle.position.set(0, 0.16, 0.125);
    chestGroup.add(belt, buckle);
  }

  // Optional Striped Hogwarts House Scarf
  const scarfTailPivot = new THREE.Group();
  if (spec.scarfMat) {
    const scarfCollar = new THREE.Mesh(new THREE.TorusGeometry(0.128 * wScale, 0.042, 10, 20), spec.scarfMat);
    scarfCollar.rotation.x = Math.PI / 2;
    scarfCollar.position.set(0, 0.622, 0.01);
    chestGroup.add(scarfCollar);

    const scarfFront = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.3, 4, 8), spec.scarfMat);
    scarfFront.scale.set(1.15, 1, 0.38);
    scarfFront.position.set(0.072 * wScale, 0.44, 0.15);
    scarfFront.rotation.z = -0.05;
    chestGroup.add(scarfFront);

    const scarfBack = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.42, 4, 8), spec.scarfMat);
    scarfBack.scale.set(1.15, 1, 0.35);
    scarfBack.position.set(0, -0.24, 0);
    scarfTailPivot.position.set(-0.06 * wScale, 0.61, -0.14);
    scarfTailPivot.add(scarfBack);
    chestGroup.add(scarfTailPivot);
  }

  // Flowing Pleated Back Robe / Cape (wrapping cleanly behind shoulders & arms)
  const capePivot = new THREE.Group();
  const capeGeo = new THREE.PlaneGeometry(0.72 * wScale, 1.06, 14, 16);
  const cPos = capeGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < cPos.count; i++) {
    const x = cPos.getX(i);
    const y = cPos.getY(i);
    const yNorm = (0.53 - y) / 1.06;
    const flare = 0.58 + yNorm * 0.58;
    const arcCurve = Math.pow(Math.abs(x / (0.36 * wScale)), 1.6) * 0.075;
    const pleatZ = Math.sin((x / (0.36 * wScale)) * Math.PI * 4.0) * 0.034 * yNorm;
    const curveBack = -0.045 * yNorm * yNorm;
    cPos.setXYZ(i, x * flare, y - 0.53, pleatZ + curveBack + arcCurve);
  }
  capeGeo.computeVertexNormals();
  const capeMesh = new THREE.Mesh(capeGeo, robeMaterial);
  capeMesh.material.side = THREE.DoubleSide;
  capeMesh.castShadow = !isSpirit;
  capePivot.position.set(0, 0.605, -0.132);
  capePivot.rotation.x = 0.07;
  capePivot.add(capeMesh);
  chestGroup.add(capePivot);

  // -------------------------------------------------------------------------
  // 3. TAILORED SLEEVES, FOREARMS & ARTICULATED 5-PART HANDS
  // -------------------------------------------------------------------------
  const leftArmPivot = new THREE.Group();
  const rightArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.22 * wScale, 0.555, 0);
  rightArmPivot.position.set(0.22 * wScale, 0.555, 0);

  // Sculpted upper sleeve with shoulder cap & gentle elbow taper
  const upperSleevePts = [
    new THREE.Vector2(0.062 * wScale, 0.015),
    new THREE.Vector2(0.064 * wScale, -0.07),
    new THREE.Vector2(0.056 * wScale, -0.16),
    new THREE.Vector2(0.05 * wScale, -0.26),
  ];
  const upperSleeveGeo = new THREE.LatheGeometry(upperSleevePts, 14);

  // Flared wizard sleeve forearm + crisp white shirt cuff
  const forearmSleevePts = [
    new THREE.Vector2(0.049 * wScale, 0.015),
    new THREE.Vector2(0.046 * wScale, -0.09),
    new THREE.Vector2(0.052 * wScale, -0.18),
    new THREE.Vector2(0.058 * wScale, -0.235),
    new THREE.Vector2(0.041 * wScale, -0.24),
  ];
  const forearmSleeveGeo = new THREE.LatheGeometry(forearmSleevePts, 14);

  const cuffGeo = new THREE.CylinderGeometry(0.039 * wScale, 0.036 * wScale, 0.028, 12);
  cuffGeo.translate(0, -0.248, 0);

  const wristGeo = new THREE.CylinderGeometry(0.026 * wScale, 0.028 * wScale, 0.026, 10);
  wristGeo.translate(0, -0.264, 0);

  const palmGeo = new THREE.BoxGeometry(0.044 * wScale, 0.052, 0.026);
  palmGeo.translate(0, -0.288, 0.004);
  const thumbGeo = new THREE.CapsuleGeometry(0.0085, 0.024, 4, 8);
  thumbGeo.rotateX(0.45);
  thumbGeo.translate(0, -0.282, 0.024);
  const fingerClusterGeo = new THREE.CapsuleGeometry(0.011, 0.034, 4, 8);
  fingerClusterGeo.scale(1.35, 1.0, 0.72);
  fingerClusterGeo.rotateX(0.55);
  fingerClusterGeo.translate(0, -0.314, 0.012);

  const shoulderCapGeo = new THREE.SphereGeometry(0.062 * wScale, 12, 12);
  const elbowCapGeo = new THREE.SphereGeometry(0.048 * wScale, 10, 10);

  const leftForearmPivot = new THREE.Group();
  leftForearmPivot.position.set(0, -0.25, 0);
  leftForearmPivot.add(
    new THREE.Mesh(elbowCapGeo, robeMaterial),
    new THREE.Mesh(forearmSleeveGeo, robeMaterial),
    new THREE.Mesh(cuffGeo, shirtMat),
    new THREE.Mesh(wristGeo, skinMat),
    new THREE.Mesh(palmGeo, skinMat),
    new THREE.Mesh(thumbGeo, skinMat),
    new THREE.Mesh(fingerClusterGeo, skinMat),
  );
  const lUpper = new THREE.Mesh(upperSleeveGeo, robeMaterial);
  lUpper.castShadow = !isSpirit;
  leftArmPivot.add(new THREE.Mesh(shoulderCapGeo, robeMaterial), lUpper, leftForearmPivot);

  const rightForearmPivot = new THREE.Group();
  rightForearmPivot.position.set(0, -0.25, 0);
  rightForearmPivot.add(
    new THREE.Mesh(elbowCapGeo, robeMaterial),
    new THREE.Mesh(forearmSleeveGeo, robeMaterial),
    new THREE.Mesh(cuffGeo, shirtMat),
    new THREE.Mesh(wristGeo, skinMat),
    new THREE.Mesh(palmGeo, skinMat),
    new THREE.Mesh(thumbGeo, skinMat),
    new THREE.Mesh(fingerClusterGeo, skinMat),
  );
  const rUpper = new THREE.Mesh(upperSleeveGeo, robeMaterial);
  rUpper.castShadow = !isSpirit;
  rightArmPivot.add(new THREE.Mesh(shoulderCapGeo, robeMaterial), rUpper, rightForearmPivot);

  const wandTipAnchor = new THREE.Object3D();
  wandTipAnchor.position.set(0, -0.305, 0.375);
  if (spec.withWand) {
    const wandPts = [
      new THREE.Vector2(0.012, 0),
      new THREE.Vector2(0.019, 0.042),
      new THREE.Vector2(0.011, 0.075),
      new THREE.Vector2(0.017, 0.11),
      new THREE.Vector2(0.009, 0.145),
      new THREE.Vector2(0.0045, 0.355),
    ];
    const wand = new THREE.Mesh(new THREE.LatheGeometry(wandPts, 10), mats.oakWood);
    wand.rotation.x = Math.PI / 2;
    wand.position.set(0, -0.305, 0.02);
    rightForearmPivot.add(wand);
  }
  rightForearmPivot.add(wandTipAnchor);

  chestGroup.add(leftArmPivot, rightArmPivot);
  bodyPivot.add(chestGroup);

  // -------------------------------------------------------------------------
  // 4. ANATOMICAL HEAD, FACE & LAYERED STRAND HAIR
  // -------------------------------------------------------------------------
  const { headPivot, jawGroup, eyelidL, eyelidR } = addFaceAndHead(
    spec,
    mats,
    skinMat,
    hairMat,
    robeMaterial,
    accentMat,
  );
  bodyPivot.add(headPivot);

  // Soft Feathered Grounding Contact Shadow
  if (!isSpirit) {
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.05 * wScale, 1.05 * wScale),
      mats.contactShadow,
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.018;
    root.add(contactShadow);
  }

  bodyPivot.scale.setScalar(scale);
  root.add(bodyPivot);

  return {
    root,
    bodyPivot,
    chestGroup,
    headPivot,
    jawGroup,
    eyelidL,
    eyelidR,
    leftArmPivot,
    rightArmPivot,
    leftForearmPivot,
    rightForearmPivot,
    leftLegPivot,
    rightLegPivot,
    leftShinPivot,
    rightShinPivot,
    capePivot,
    scarfTailPivot,
    wandTipAnchor,
    robeMaterial,
    vestMaterial: vestMat,
    skinMaterial: skinMat,
    hairMaterial: hairMat,
    isSpirit,
    sorrowful: Boolean(spec.sorrowful),
    blinkTimer: 1.5 + Math.random() * 2.5,
    ghostUniforms: ghostSetup?.uniforms,
  };
}

export function updateHumanoidBlinkAndBreathing(
  rig: HumanoidRig,
  elapsed: number,
  dt: number,
  seed = 0,
  isTalking = false,
) {
  // Subtle natural chest breathing
  const breath = Math.sin(elapsed * 2.1 + seed) * 0.015;
  rig.chestGroup.scale.set(1 + breath * 0.35, 1 + breath * 0.16, 1 + breath * 0.58);

  // Natural Eye Blinking every 3-5 seconds
  rig.blinkTimer -= dt;
  if (rig.blinkTimer <= -0.14) {
    rig.blinkTimer = 2.6 + (Math.sin(elapsed * 13.7 + seed) + 1) * 1.4;
  }
  const blinking = rig.blinkTimer <= 0 && rig.blinkTimer > -0.14;
  const blinkFactor = blinking ? Math.sin(((rig.blinkTimer + 0.14) / 0.14) * Math.PI) : 0;
  const restLid = rig.sorrowful ? -0.26 : -0.52;
  const lidAngle = THREE.MathUtils.lerp(restLid, 0.24, blinkFactor);
  rig.eyelidL.rotation.x = lidAngle;
  rig.eyelidR.rotation.x = lidAngle;

  // Expressive Jaw / Head motion
  if (isTalking) {
    rig.jawGroup.rotation.x = 0.05 + Math.abs(Math.sin(elapsed * 11.5 + seed)) * 0.1;
    rig.headPivot.rotation.z = Math.sin(elapsed * 1.9 + seed) * 0.042;
    rig.headPivot.rotation.y = THREE.MathUtils.damp(rig.headPivot.rotation.y, 0, 8, dt);
  } else {
    rig.jawGroup.rotation.x = THREE.MathUtils.damp(rig.jawGroup.rotation.x, 0, 12, dt);
    rig.headPivot.rotation.z = THREE.MathUtils.damp(rig.headPivot.rotation.z, 0, 8, dt);
    const idleGlance = Math.sin(elapsed * 0.52 + seed * 1.7) * 0.075;
    rig.headPivot.rotation.y = THREE.MathUtils.damp(rig.headPivot.rotation.y, idleGlance, 4, dt);
  }
}
