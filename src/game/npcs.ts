import * as THREE from 'three';
import { NPC_PROFILES, type NpcProfile } from '../types/game';
import {
  buildHumanoidRig,
  updateHumanoidBlinkAndBreathing,
  type HumanoidCharacterSpec,
  type HumanoidRig,
} from './characterRig';
import { FLOOR_1_Y, FLOOR_2_Y, FLOOR_4_Y } from './castleLayout';
import type { WizardingMaterialLibrary } from './materials';
import { groundHeightAt } from './terrain';

export interface WorldNpc {
  profile: NpcProfile;
  group: THREE.Group;
  position: THREE.Vector3;
  baseY: number;
  isSpirit: boolean;
  rig: HumanoidRig;
  ectoplasmPoints?: THREE.Points;
}

const NPC_PLACEMENTS: Record<
  string,
  { x: number; z: number; rotY: number; floorY?: number }
> = {
  dumbledore: { x: 0.0, z: -8.8, rotY: 0.0, floorY: FLOOR_1_Y }, // Inside Great Hall at High Table Lectern
  nick: { x: 0.0, z: -2.2, rotY: 0.0, floorY: FLOOR_1_Y }, // Floating along Great Hall center aisle
  myrtle: { x: -25.5, z: -19.1, rotY: 0.35, floorY: FLOOR_1_Y }, // Haunting 1F Hogwarts Washroom & Toilets around octagonal island
  mcgonagall: { x: -3.5, z: 14.0, rotY: 0.25 }, // Great Hall Courtyard Steps
  ron: { x: 3.8, z: 14.5, rotY: -0.3 }, // Great Hall Entrance Archway
  hermione: { x: -6.5, z: 22.0, rotY: 0.7 }, // Viaduct Courtyard Cloister
  draco: { x: 13.5, z: 24.0, rotY: -0.9 }, // Right Courtyard Tower
  hagrid: { x: -39.0, z: 36.5, rotY: 0.7 }, // Hagrid's Hut
  snape: { x: -25.5, z: -5.2, rotY: 0.0, floorY: FLOOR_2_Y }, // Inside 2F Potions Classroom
  lupin: { x: 25.5, z: -5.2, rotY: 0.0, floorY: FLOOR_2_Y }, // Inside 2F Defense Against the Dark Arts Classroom
  sprout: { x: 42.5, z: -22.5, rotY: 0.25, floorY: FLOOR_4_Y }, // Inside 4F Herbology Greenhouse
  rosmerta: { x: 53.8, z: 75.8, rotY: -0.45 }, // Outside The Three Broomsticks in Hogsmeade
  flume: { x: 65.8, z: 82.6, rotY: -2.4 }, // Outside Honeydukes Sweetshop in Hogsmeade
};

function createEctoplasmSpriteTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(224, 247, 255, 0.95)');
  grad.addColorStop(0.42, 'rgba(125, 211, 252, 0.55)');
  grad.addColorStop(1, 'rgba(56, 189, 248, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function getCharacterSpec(profile: NpcProfile, mats: WizardingMaterialLibrary): HumanoidCharacterSpec {
  const scarfGryff = new THREE.MeshPhysicalMaterial({
    map: mats.createScarfTexture('Gryffindor'),
    roughness: 0.84,
    sheen: 0.65,
  });

  switch (profile.id) {
    case 'dumbledore':
      return {
        id: profile.id,
        robeColor: 0x3a244f,
        vestColor: 0x241736,
        accentColor: 0xd4af37,
        skinTone: 0xdfbaa2,
        irisColor: 0x60a5fa,
        hairColor: 0xe7eaef,
        hairStyle: 'wizard_long',
        glasses: 'halfmoon',
        beard: 'long_silver',
        hat: 'pointed_wizard',
        withWand: true,
      };
    case 'mcgonagall':
      return {
        id: profile.id,
        robeColor: 0x163d2d,
        vestColor: 0x13261f,
        accentColor: 0xc9a24d,
        skinTone: 0xe3bca3,
        irisColor: 0x3b6e52,
        hairColor: 0x52525b,
        hairStyle: 'chignon_hat',
        hat: 'witch_tilted',
        withWand: true,
      };
    case 'hagrid':
      return {
        id: profile.id,
        robeColor: 0x3e271b,
        vestColor: 0x2a1b13,
        accentColor: 0x8d6340,
        skinTone: 0xd79f7f,
        irisColor: 0x3f2a1d,
        hairColor: 0x281a14,
        hairStyle: 'shaggy_mane',
        beard: 'bushy_dark',
        buildScale: 1.36,
        widthScale: 1.24,
      };
    case 'hermione':
      return {
        id: profile.id,
        robeColor: 0x1a1c26,
        vestColor: 0x2a2d3a,
        accentColor: 0x911d24,
        skinTone: 0xe5baa1,
        irisColor: 0x714423,
        hairColor: 0x573421,
        hairStyle: 'long_wavy',
        scarfMat: scarfGryff,
        isStudentUniform: true,
        withWand: true,
      };
    case 'ron':
      return {
        id: profile.id,
        robeColor: 0x1b1d27,
        vestColor: 0x421d20,
        accentColor: 0xd4af37,
        skinTone: 0xe8bea6,
        irisColor: 0x4c85a6,
        hairColor: 0xb8461d,
        hairStyle: 'tousled',
        scarfMat: scarfGryff,
        freckles: true,
        isStudentUniform: true,
        withWand: true,
      };
    case 'draco':
      return {
        id: profile.id,
        robeColor: 0x131b1a,
        vestColor: 0x1c2524,
        accentColor: 0x1f6e4b,
        skinTone: 0xebd0c0,
        irisColor: 0x7c90a0,
        hairColor: 0xeadfb4,
        hairStyle: 'slicked',
        isStudentUniform: true,
        withWand: true,
      };
    case 'snape':
      return {
        id: profile.id,
        robeColor: 0x0d0f14,
        vestColor: 0x14161e,
        accentColor: 0x1b4d37,
        skinTone: 0xe6cbb9,
        irisColor: 0x161414,
        hairColor: 0x121215,
        hairStyle: 'wizard_long',
        withWand: true,
      };
    case 'lupin':
      return {
        id: profile.id,
        robeColor: 0x3b2f26,
        vestColor: 0x524032,
        accentColor: 0xa17440,
        skinTone: 0xdfbaa0,
        irisColor: 0x8c6239,
        hairColor: 0x735238,
        hairStyle: 'tousled',
        beard: 'tudor_goatee',
        withWand: true,
      };
    case 'sprout':
      return {
        id: profile.id,
        robeColor: 0x4b3a24,
        vestColor: 0x344e2e,
        accentColor: 0xd9a426,
        skinTone: 0xe4bca2,
        irisColor: 0x4b7f52,
        hairColor: 0x7a6554,
        hairStyle: 'braided_twin',
        hat: 'herbology_wide',
        widthScale: 1.08,
        withWand: true,
      };
    case 'rosmerta':
      return {
        id: profile.id,
        robeColor: 0x4c1d2c,
        vestColor: 0x723143,
        accentColor: 0xd4a359,
        tieSecondaryColor: 0xf4e4c1,
        skinTone: 0xe6baa2,
        irisColor: 0x3b7a68,
        hairColor: 0x8c4a27,
        hairStyle: 'long_wavy',
        withWand: true,
      };
    case 'flume':
      return {
        id: profile.id,
        robeColor: 0x1f4d3a,
        vestColor: 0x542b3c,
        accentColor: 0xe879a8,
        tieSecondaryColor: 0xfde68a,
        skinTone: 0xe3b89c,
        irisColor: 0x5e4328,
        hairColor: 0x4a3b32,
        hairStyle: 'tousled',
        glasses: 'round',
        beard: 'tudor_goatee',
        widthScale: 1.08,
        withWand: true,
      };
    case 'myrtle':
      return {
        id: profile.id,
        robeColor: 0x7dd3fc,
        accentColor: 0xe0f2fe,
        skinTone: 0xbfe4ff,
        irisColor: 0x7dd3fc,
        hairColor: 0x9bd4ff,
        hairStyle: 'braided_twin',
        glasses: 'round',
        isSpirit: true,
        sorrowful: true,
        ghostShader: true,
        isFemaleDress: true,
        buildScale: 0.92,
        widthScale: 0.94,
      };
    case 'nick':
    default:
      return {
        id: profile.id,
        robeColor: 0x9bd4ff,
        accentColor: 0xdcf4ff,
        skinTone: 0xa5d8ff,
        irisColor: 0x93c5fd,
        hairColor: 0xbfe4ff,
        hairStyle: 'tudor_beret',
        beard: 'tudor_goatee',
        hat: 'tudor_beret',
        isSpirit: true,
        ghostShader: true,
      };
  }
}

export function spawnHogwartsNpcs(
  scene: THREE.Scene,
  mats: WizardingMaterialLibrary,
): WorldNpc[] {
  const list: WorldNpc[] = [];
  let sharedEctoplasmTex: THREE.CanvasTexture | null = null;

  for (const profile of Object.values(NPC_PROFILES)) {
    const placement = NPC_PLACEMENTS[profile.id];
    if (!placement) continue;

    const surfaceY = placement.floorY ?? groundHeightAt(placement.x, placement.z);
    const baseY = surfaceY + (profile.house === 'Spirit' ? 0.38 : 0);
    const rig = buildHumanoidRig(getCharacterSpec(profile, mats), mats);
    rig.root.position.set(placement.x, baseY, placement.z);
    rig.root.rotation.y = placement.rotY;

    let ectoplasmPoints: THREE.Points | undefined;
    if (profile.id === 'myrtle') {
      const ghostLight = new THREE.PointLight(0x7dd3fc, 6.4, 11.5, 1.65);
      ghostLight.position.set(0, 1.15, 0.22);
      rig.root.add(ghostLight);

      if (!sharedEctoplasmTex) {
        sharedEctoplasmTex = createEctoplasmSpriteTexture();
      }
      const count = 34;
      const positions = new Float32Array(count * 3);
      for (let k = 0; k < count; k++) {
        const angle = (k / count) * Math.PI * 2 * 3;
        const radius = 0.28 + (k % 5) * 0.11;
        positions[k * 3] = Math.cos(angle) * radius;
        positions[k * 3 + 1] = 0.14 + (k / count) * 1.48;
        positions[k * 3 + 2] = Math.sin(angle) * radius;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const pMat = new THREE.PointsMaterial({
        map: sharedEctoplasmTex,
        color: 0xbaf0ff,
        size: 0.26,
        transparent: true,
        opacity: 0.56,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      ectoplasmPoints = new THREE.Points(geo, pMat);
      rig.root.add(ectoplasmPoints);
    }

    scene.add(rig.root);

    list.push({
      profile,
      group: rig.root,
      position: new THREE.Vector3(placement.x, baseY, placement.z),
      baseY,
      isSpirit: profile.house === 'Spirit',
      rig,
      ectoplasmPoints,
    });
  }

  return list;
}

export function updateNpcs(
  npcs: WorldNpc[],
  elapsed: number,
  playerPos: THREE.Vector3,
  dt: number,
  talkingNpcId: string | null,
) {
  for (let i = 0; i < npcs.length; i++) {
    const npc = npcs[i];
    const isTalking = talkingNpcId === npc.profile.id;
    const isMyrtle = npc.profile.id === 'myrtle';

    if (npc.isSpirit) {
      npc.group.position.y = npc.baseY + Math.sin(elapsed * 1.9 + i) * (isMyrtle ? 0.23 : 0.28);
    } else {
      npc.group.position.y = npc.baseY;
    }

    if (npc.rig.ghostUniforms) {
      npc.rig.ghostUniforms.uTime.value = elapsed;
      npc.rig.ghostUniforms.uOriginY.value = npc.group.position.y;
    }

    // Moaning Myrtle glides gracefully in an orbit around the octagonal washbasin island
    if (isMyrtle) {
      if (!isTalking) {
        const orbitAng = elapsed * 0.34;
        const targetX = -25.5 + Math.cos(orbitAng) * 3.05;
        const targetZ = -22.1 + Math.sin(orbitAng) * 2.85;
        npc.group.position.x = THREE.MathUtils.damp(npc.group.position.x, targetX, 2.2, dt);
        npc.group.position.z = THREE.MathUtils.damp(npc.group.position.z, targetZ, 2.2, dt);
      }
      npc.position.copy(npc.group.position);

      if (npc.ectoplasmPoints) {
        npc.ectoplasmPoints.rotation.y = elapsed * 0.48;
        npc.ectoplasmPoints.position.y = Math.sin(elapsed * 1.7) * 0.08;
      }
    }

    updateHumanoidBlinkAndBreathing(npc.rig, elapsed, dt, i * 1.9, isTalking);

    // Expressive upper-arm & forearm gestures
    if (isTalking) {
      npc.rig.rightArmPivot.rotation.x = THREE.MathUtils.damp(
        npc.rig.rightArmPivot.rotation.x,
        -0.42 + Math.sin(elapsed * 3.8) * 0.16,
        8,
        dt,
      );
      npc.rig.rightForearmPivot.rotation.x = THREE.MathUtils.damp(
        npc.rig.rightForearmPivot.rotation.x,
        -0.55 + Math.cos(elapsed * 4.6) * 0.2,
        8,
        dt,
      );
      npc.rig.leftArmPivot.rotation.x = THREE.MathUtils.damp(
        npc.rig.leftArmPivot.rotation.x,
        -0.18 + Math.cos(elapsed * 2.9) * 0.08,
        7,
        dt,
      );
      npc.rig.leftForearmPivot.rotation.x = THREE.MathUtils.damp(
        npc.rig.leftForearmPivot.rotation.x,
        -0.42,
        7,
        dt,
      );
      npc.rig.rightArmPivot.rotation.z = THREE.MathUtils.damp(npc.rig.rightArmPivot.rotation.z, 0.06, 7, dt);
      npc.rig.leftArmPivot.rotation.z = THREE.MathUtils.damp(npc.rig.leftArmPivot.rotation.z, -0.06, 7, dt);
      npc.rig.chestGroup.rotation.z = THREE.MathUtils.damp(npc.rig.chestGroup.rotation.z, 0, 7, dt);
      npc.rig.headPivot.rotation.x = Math.sin(elapsed * 2.8) * 0.06;
    } else if (isMyrtle) {
      // Cycle continuously between sobbing in hands, throwing arms up in dramatic frustration, & stall peeking
      const phase = elapsed % 15;
      let targetRArmX = -0.25;
      let targetRForeX = -0.45;
      let targetLArmX = -0.25;
      let targetLForeX = -0.45;
      let targetArmZ = 0.08;
      let targetHeadX = 0.12;
      let targetChestZ = 0;

      if (phase < 5.5) {
        // Sobbing with hands covering face & trembling shoulders
        targetRArmX = -1.28 + Math.sin(elapsed * 9.5) * 0.04;
        targetLArmX = -1.28 + Math.cos(elapsed * 9.5) * 0.04;
        targetRForeX = -1.38;
        targetLForeX = -1.38;
        targetArmZ = -0.18;
        targetHeadX = 0.32 + Math.sin(elapsed * 12.0) * 0.04;
        targetChestZ = Math.sin(elapsed * 14.5) * 0.042;
        npc.rig.jawGroup.rotation.x = 0.04 + Math.abs(Math.sin(elapsed * 8.2)) * 0.08;
      } else if (phase < 9.5) {
        // Dramatic ghostly frustration: throwing arms skyward & wailing
        targetRArmX = -2.18 + Math.sin(elapsed * 5.8) * 0.14;
        targetLArmX = -2.15 + Math.cos(elapsed * 5.6) * 0.14;
        targetRForeX = -0.34;
        targetLForeX = -0.34;
        targetArmZ = 0.42;
        targetHeadX = -0.24 + Math.sin(elapsed * 4.5) * 0.05;
        targetChestZ = Math.sin(elapsed * 3.1) * 0.05;
        npc.rig.jawGroup.rotation.x = 0.17 + Math.sin(elapsed * 9.0) * 0.06;
      } else {
        // Peeking timidly out near stall / sink basin
        targetRArmX = -0.82;
        targetRForeX = -1.12;
        targetLArmX = 0.18 + Math.sin(elapsed * 2.1) * 0.08;
        targetLForeX = -0.28;
        targetArmZ = 0.12;
        targetHeadX = 0.1;
        targetChestZ = Math.sin(elapsed * 1.35) * 0.095;
      }

      npc.rig.rightArmPivot.rotation.x = THREE.MathUtils.damp(npc.rig.rightArmPivot.rotation.x, targetRArmX, 6, dt);
      npc.rig.rightForearmPivot.rotation.x = THREE.MathUtils.damp(npc.rig.rightForearmPivot.rotation.x, targetRForeX, 6, dt);
      npc.rig.leftArmPivot.rotation.x = THREE.MathUtils.damp(npc.rig.leftArmPivot.rotation.x, targetLArmX, 6, dt);
      npc.rig.leftForearmPivot.rotation.x = THREE.MathUtils.damp(npc.rig.leftForearmPivot.rotation.x, targetLForeX, 6, dt);
      npc.rig.rightArmPivot.rotation.z = THREE.MathUtils.damp(npc.rig.rightArmPivot.rotation.z, targetArmZ, 6, dt);
      npc.rig.leftArmPivot.rotation.z = THREE.MathUtils.damp(npc.rig.leftArmPivot.rotation.z, -targetArmZ, 6, dt);
      npc.rig.chestGroup.rotation.z = THREE.MathUtils.damp(npc.rig.chestGroup.rotation.z, targetChestZ, 6, dt);
      npc.rig.headPivot.rotation.x = THREE.MathUtils.damp(npc.rig.headPivot.rotation.x, targetHeadX, 6, dt);
    } else {
      npc.rig.rightArmPivot.rotation.x = THREE.MathUtils.damp(npc.rig.rightArmPivot.rotation.x, -0.04, 8, dt);
      npc.rig.rightForearmPivot.rotation.x = THREE.MathUtils.damp(npc.rig.rightForearmPivot.rotation.x, -0.22, 8, dt);
      npc.rig.leftArmPivot.rotation.x = THREE.MathUtils.damp(npc.rig.leftArmPivot.rotation.x, 0.03, 8, dt);
      npc.rig.leftForearmPivot.rotation.x = THREE.MathUtils.damp(npc.rig.leftForearmPivot.rotation.x, -0.18, 8, dt);
      npc.rig.rightArmPivot.rotation.z = THREE.MathUtils.damp(npc.rig.rightArmPivot.rotation.z, 0, 8, dt);
      npc.rig.leftArmPivot.rotation.z = THREE.MathUtils.damp(npc.rig.leftArmPivot.rotation.z, 0, 8, dt);
      npc.rig.chestGroup.rotation.z = THREE.MathUtils.damp(npc.rig.chestGroup.rotation.z, 0, 8, dt);
      npc.rig.headPivot.rotation.x = THREE.MathUtils.damp(npc.rig.headPivot.rotation.x, 0, 8, dt);
    }

    const distSq = npc.position.distanceToSquared(playerPos);
    if (distSq < 81 || isTalking) {
      const targetYaw = Math.atan2(playerPos.x - npc.position.x, playerPos.z - npc.position.z);
      let diff = targetYaw - npc.group.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      npc.group.rotation.y += diff * Math.min(1, dt * 6);
    } else if (isMyrtle) {
      // Face gracefully along her gentle Washroom haunting orbit around the octagonal island
      const orbitAng = elapsed * 0.34;
      const dx = -Math.sin(orbitAng) * 3.05;
      const dz = Math.cos(orbitAng) * 2.85;
      const driftYaw = Math.atan2(dx, dz);
      let diff = driftYaw - npc.group.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      npc.group.rotation.y += diff * Math.min(1, dt * 3);
    }
  }
}
