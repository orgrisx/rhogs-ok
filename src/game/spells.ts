import * as THREE from 'three';
import { SPELLS, type SpellId } from '../types/game';
import { wizardingAudio } from './audio';
import {
  resolveCastleCeilingY,
  resolveCastleSurfaceY,
  type BoxCollider,
} from './castleLayout';
import { resolveChamberFloorY } from './chamberOfSecrets';
import { groundHeightAt } from './terrain';
import type { InteractiveProp } from './world';

interface ActiveBolt {
  active: boolean;
  spell: SpellId;
  colorHex: number;
  group: THREE.Group;
  coreMesh: THREE.Mesh;
  haloMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  light: THREE.PointLight;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  life: number;
  trailTimer: number;
}

interface SparkParticle {
  active: boolean;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
  drag: number;
  baseScale: number;
  mesh: THREE.Mesh;
}

interface ImpactFlash {
  active: boolean;
  life: number;
  maxLife: number;
  peakIntensity: number;
  light: THREE.PointLight;
}

interface ImpactWave {
  active: boolean;
  life: number;
  maxLife: number;
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
}

export interface SpellHitEvent {
  spell: SpellId;
  prop: InteractiveProp;
  pointsAwarded: number;
  message: string;
  heavy: boolean;
}

const _tmpVec = new THREE.Vector3();

function createPlasmaCoreMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0xffffff) },
      uCoreColor: { value: new THREE.Color(0xfffbe6) },
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        float ripple = sin(position.x * 26.0 + uTime * 14.0) * cos(position.y * 26.0 - uTime * 11.0) * 0.016;
        vec3 displaced = position + normal * ripple;
        vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform vec3 uCoreColor;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;
      void main() {
        vec3 N = normalize(vNormalView);
        vec3 V = normalize(vViewPos);
        float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float swirl = 0.5 + 0.5 * sin(vLocalPos.x * 18.0 + uTime * 12.0 + cos(vLocalPos.z * 16.0 - uTime * 9.0));
        vec3 col = mix(uColor * (1.2 + swirl * 0.6), uCoreColor * 1.65, pow(ndotv, 1.65));
        float alpha = smoothstep(0.05, 0.95, ndotv * 0.9 + 0.25);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

function createFresnelShellMaterial(colorHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: 0.45 },
    },
    vertexShader: `
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;
      void main() {
        vec3 N = normalize(vNormalView);
        vec3 V = normalize(vViewPos);
        float rim = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 2.0);
        float bands = 0.65 + 0.35 * sin(vLocalPos.y * 14.0 - uTime * 10.0 + vLocalPos.x * 9.0);
        gl_FragColor = vec4(uColor * (1.25 + rim * 0.8), (rim * 0.85 + 0.12) * bands * uOpacity);
      }
    `,
  });
}

export class SpellManager {
  private readonly bolts: ActiveBolt[] = [];
  private readonly sparks: SparkParticle[] = [];
  private readonly impactFlashes: ImpactFlash[] = [];
  private readonly impactWaves: ImpactWave[] = [];
  private readonly shockwaveRing1: THREE.Mesh;
  private readonly shockwaveRing2: THREE.Mesh;
  private readonly patronusDome: THREE.Mesh;
  private readonly patronusMat: THREE.ShaderMaterial;
  private shockwaveLife = 0;
  private emberTimer = 0;
  private shaderTime = 0;

  constructor(scene: THREE.Scene) {
    const coreGeo = new THREE.SphereGeometry(0.18, 16, 16);
    const haloGeo = new THREE.SphereGeometry(0.4, 14, 14);
    const ringGeo = new THREE.TorusGeometry(0.42, 0.045, 8, 24);

    for (let i = 0; i < 12; i++) {
      const group = new THREE.Group();
      group.visible = false;

      const coreMat = createPlasmaCoreMaterial();
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);

      const haloMat = createFresnelShellMaterial(0xffffff);
      const haloMesh = new THREE.Mesh(haloGeo, haloMat);

      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);

      const light = new THREE.PointLight(0xffffff, 0, 18, 1.5);
      group.add(coreMesh, haloMesh, ringMesh, light);
      scene.add(group);

      this.bolts.push({
        active: false,
        spell: 'expelliarmus',
        colorHex: 0xffffff,
        group,
        coreMesh,
        haloMesh,
        ringMesh,
        light,
        position: new THREE.Vector3(),
        velocity: new THREE.Vector3(),
        life: 0,
        trailTimer: 0,
      });
    }

    const sparkGeo = new THREE.OctahedronGeometry(0.11, 0);
    for (let i = 0; i < 220; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffd166,
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(sparkGeo, mat);
      mesh.visible = false;
      scene.add(mesh);
      this.sparks.push({
        active: false,
        velocity: new THREE.Vector3(),
        life: 0,
        maxLife: 0.55,
        gravity: 10,
        drag: 1.8,
        baseScale: 1,
        mesh,
      });
    }

    for (let i = 0; i < 4; i++) {
      const light = new THREE.PointLight(0xffffff, 0, 16, 1.6);
      scene.add(light);
      this.impactFlashes.push({
        active: false,
        life: 0,
        maxLife: 0.34,
        peakIntensity: 18,
        light,
      });

      const waveMat = createFresnelShellMaterial(0xffffff);
      const waveMesh = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 14), waveMat);
      waveMesh.visible = false;
      scene.add(waveMesh);
      this.impactWaves.push({
        active: false,
        life: 0,
        maxLife: 0.36,
        mesh: waveMesh,
        material: waveMat,
      });
    }

    this.shockwaveRing1 = new THREE.Mesh(
      new THREE.TorusGeometry(1.0, 0.13, 10, 40),
      new THREE.MeshBasicMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.shockwaveRing1.rotation.x = Math.PI / 2;
    this.shockwaveRing1.visible = false;
    scene.add(this.shockwaveRing1);

    this.shockwaveRing2 = new THREE.Mesh(
      new THREE.TorusGeometry(1.0, 0.08, 8, 36),
      new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.shockwaveRing2.rotation.x = Math.PI / 2;
    this.shockwaveRing2.visible = false;
    scene.add(this.shockwaveRing2);

    this.patronusMat = createFresnelShellMaterial(0x93c5fd);
    this.patronusDome = new THREE.Mesh(
      new THREE.SphereGeometry(1.0, 26, 18),
      this.patronusMat,
    );
    this.patronusDome.visible = false;
    scene.add(this.patronusDome);
  }

  private triggerImpactWave(pos: THREE.Vector3, colorHex: number) {
    let slot = this.impactWaves.find((w) => !w.active);
    if (!slot) {
      slot = this.impactWaves.reduce((oldest, curr) => (curr.life < oldest.life ? curr : oldest));
    }
    slot.active = true;
    slot.maxLife = 0.36;
    slot.life = slot.maxLife;
    slot.mesh.position.copy(pos);
    slot.mesh.scale.setScalar(0.6);
    slot.mesh.visible = true;
    slot.material.uniforms.uColor.value.setHex(colorHex);
    slot.material.uniforms.uOpacity.value = 0.95;
  }

  private triggerImpactFlash(pos: THREE.Vector3, colorHex: number, intensity = 18) {
    let slot = this.impactFlashes.find((f) => !f.active);
    if (!slot) {
      slot = this.impactFlashes.reduce((oldest, curr) =>
        curr.life < oldest.life ? curr : oldest,
      );
    }
    slot.active = true;
    slot.maxLife = 0.34;
    slot.life = slot.maxLife;
    slot.peakIntensity = intensity;
    slot.light.position.copy(pos);
    slot.light.color.setHex(colorHex);
    slot.light.intensity = intensity;
  }

  public spawnBurst(pos: THREE.Vector3, colorHex: number, count = 14, upwardEmber = false) {
    let spawned = 0;
    for (const s of this.sparks) {
      if (s.active) continue;
      s.active = true;
      s.life = upwardEmber ? 0.85 + Math.random() * 0.65 : 0.44 + Math.random() * 0.38;
      s.maxLife = s.life;
      s.gravity = upwardEmber ? -2.4 : 9.5;
      s.drag = upwardEmber ? 0.9 : 2.1;
      s.baseScale = upwardEmber ? 0.8 + Math.random() * 0.6 : 0.75 + Math.random() * 0.85;
      s.mesh.position.copy(pos);
      s.mesh.scale.setScalar(s.baseScale);
      s.mesh.visible = true;
      (s.mesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = 1;
      if (upwardEmber) {
        s.velocity.set(
          (Math.random() - 0.5) * 1.6,
          1.5 + Math.random() * 2.4,
          (Math.random() - 0.5) * 1.6,
        );
      } else {
        const theta = Math.random() * Math.PI * 2;
        const speed = 2.8 + Math.random() * 7.2;
        s.velocity.set(
          Math.cos(theta) * speed,
          1.8 + Math.random() * 5.8,
          Math.sin(theta) * speed,
        );
      }
      spawned++;
      if (spawned >= count) break;
    }
  }

  public castSpell(
    spell: SpellId,
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    interactives: InteractiveProp[],
    onHit: (ev: SpellHitEvent) => void,
    powerScale = 1,
  ) {
    const def = SPELLS.find((s) => s.id === spell) ?? SPELLS[0];
    const colorHex = new THREE.Color(def.colorHex).getHex();

    if (spell === 'patronum') {
      this.shockwaveRing1.position.copy(origin);
      this.shockwaveRing1.scale.setScalar(0.5 * powerScale);
      this.shockwaveRing1.visible = true;

      this.shockwaveRing2.position.copy(origin);
      this.shockwaveRing2.scale.setScalar(0.35 * powerScale);
      this.shockwaveRing2.visible = true;

      this.patronusDome.position.copy(origin);
      this.patronusDome.scale.setScalar(0.5 * powerScale);
      this.patronusMat.uniforms.uOpacity.value = 0.85;
      this.patronusDome.visible = true;

      this.shockwaveLife = 0.85;
      this.triggerImpactFlash(origin, 0xbae6fd, 24 * powerScale);
      this.spawnBurst(origin, colorHex, Math.round(44 * Math.min(1.5, powerScale)), true);

      const patronusRange = 16.5 * Math.min(1.4, powerScale);
      for (const prop of interactives) {
        if (prop.kind === 'wraith' && !prop.activated) {
          if (prop.position.distanceTo(origin) < patronusRange) {
            prop.activated = true;
            prop.mesh.visible = false;
            this.spawnBurst(prop.position, 0xe0f2fe, 36);
            this.triggerImpactFlash(prop.position, 0xe0f2fe, 22);
            this.triggerImpactWave(prop.position, 0xe0f2fe);
            wizardingAudio.playImpact(true);
            onHit({
              spell,
              prop,
              pointsAwarded: 25,
              message: 'Banished a Shadow Wraith with Expecto Patronum! (+25 House Points)',
              heavy: true,
            });
          }
        }
      }
      return;
    }

    const bolt = this.bolts.find((b) => !b.active);
    if (!bolt) return;

    bolt.active = true;
    bolt.spell = spell;
    bolt.colorHex = colorHex;
    bolt.life = 1.65;
    bolt.trailTimer = 0;
    bolt.position.copy(origin);
    const baseSpeed = spell === 'expelliarmus' ? 46 : 34;
    bolt.velocity.copy(direction).normalize().multiplyScalar(baseSpeed * (1 + (powerScale - 1) * 0.22));
    bolt.group.position.copy(origin);
    bolt.group.scale.setScalar(powerScale);
    bolt.group.visible = true;

    const coreShader = bolt.coreMesh.material as THREE.ShaderMaterial;
    coreShader.uniforms.uColor.value.setHex(colorHex);
    coreShader.uniforms.uCoreColor.value.setHex(spell === 'incendio' ? 0xfff3b0 : 0xffffff);

    const haloShader = bolt.haloMesh.material as THREE.ShaderMaterial;
    haloShader.uniforms.uColor.value.setHex(colorHex);
    haloShader.uniforms.uOpacity.value = 0.72;

    (bolt.ringMesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex);

    bolt.light.color.setHex(colorHex);
    bolt.light.intensity = 20 * powerScale;
    this.spawnBurst(origin, colorHex, Math.round(12 * Math.min(1.6, powerScale)), spell === 'incendio');
  }

  public update(
    dt: number,
    interactives: InteractiveProp[],
    onHit: (ev: SpellHitEvent) => void,
    boxColliders: BoxCollider[] = [],
  ) {
    this.shaderTime += dt;

    // Emit floating embers from ignited braziers
    this.emberTimer += dt;
    if (this.emberTimer >= 0.16) {
      this.emberTimer = 0;
      for (const prop of interactives) {
        if (prop.kind === 'brazier' && prop.activated) {
          _tmpVec.set(
            prop.position.x + (Math.random() - 0.5) * 0.4,
            prop.position.y + 0.9,
            prop.position.z + (Math.random() - 0.5) * 0.4,
          );
          this.spawnBurst(_tmpVec, Math.random() > 0.4 ? 0xff7b29 : 0xffd166, 1, true);
        }
      }
    }

    if (this.shockwaveLife > 0) {
      this.shockwaveLife = Math.max(0, this.shockwaveLife - dt);
      const t = 1 - this.shockwaveLife / 0.85;
      this.shockwaveRing1.scale.setScalar(0.5 + t * 15);
      (this.shockwaveRing1.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.88;

      const t2 = Math.max(0, t - 0.12) / 0.88;
      this.shockwaveRing2.scale.setScalar(0.4 + t2 * 12);
      this.shockwaveRing2.rotation.z += dt * 2.5;
      (this.shockwaveRing2.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.72;

      this.patronusDome.scale.setScalar(0.6 + t * 14.2);
      this.patronusMat.uniforms.uTime.value = this.shaderTime;
      this.patronusMat.uniforms.uOpacity.value = (1 - t) * 0.85;

      if (this.shockwaveLife <= 0) {
        this.shockwaveRing1.visible = false;
        this.shockwaveRing2.visible = false;
        this.patronusDome.visible = false;
      }
    }

    for (const wave of this.impactWaves) {
      if (!wave.active) continue;
      wave.life = Math.max(0, wave.life - dt);
      if (wave.life <= 0) {
        wave.active = false;
        wave.mesh.visible = false;
      } else {
        const progress = 1 - wave.life / wave.maxLife;
        wave.mesh.scale.setScalar(0.6 + progress * 4.4);
        wave.material.uniforms.uTime.value = this.shaderTime;
        wave.material.uniforms.uOpacity.value = (1 - progress) * 0.9;
      }
    }

    for (const flash of this.impactFlashes) {
      if (!flash.active) continue;
      flash.life = Math.max(0, flash.life - dt);
      if (flash.life <= 0) {
        flash.active = false;
        flash.light.intensity = 0;
      } else {
        const ratio = flash.life / flash.maxLife;
        flash.light.intensity = flash.peakIntensity * ratio * ratio;
      }
    }

    for (const bolt of this.bolts) {
      if (!bolt.active) continue;
      bolt.life -= dt;
      bolt.trailTimer += dt;

      _tmpVec.copy(bolt.velocity).multiplyScalar(dt);
      bolt.position.add(_tmpVec);
      bolt.group.position.copy(bolt.position);
      bolt.ringMesh.rotation.x += dt * 11;
      bolt.ringMesh.rotation.y += dt * 9;
      bolt.haloMesh.scale.setScalar(0.95 + Math.sin(bolt.life * 28) * 0.14);
      (bolt.coreMesh.material as THREE.ShaderMaterial).uniforms.uTime.value = this.shaderTime;
      (bolt.haloMesh.material as THREE.ShaderMaterial).uniforms.uTime.value = this.shaderTime;
      bolt.light.intensity = 18 + Math.sin(this.shaderTime * 42 + bolt.life * 10) * 3.5;

      if (bolt.trailTimer >= 0.022) {
        bolt.trailTimer = 0;
        this.spawnBurst(bolt.position, bolt.colorHex, 2, bolt.spell === 'incendio');
      }

      const terrainY = groundHeightAt(bolt.position.x, bolt.position.z);
      const castleSurfaceY = resolveCastleSurfaceY(
        bolt.position.x,
        bolt.position.z,
        bolt.position.y,
        terrainY,
      );
      const surfaceY = resolveChamberFloorY(
        bolt.position.x,
        bolt.position.z,
        bolt.position.y,
        castleSurfaceY,
      );
      const ceilingY =
        bolt.position.y < -11.0
          ? -6.6
          : resolveCastleCeilingY(bolt.position.x, bolt.position.z, bolt.position.y);

      let collided =
        bolt.position.y <= surfaceY + 0.12 ||
        (ceilingY !== null && bolt.velocity.y > 0 && bolt.position.y >= ceilingY - 0.15) ||
        bolt.life <= 0;

      if (!collided && boxColliders.length > 0) {
        const bx = bolt.position.x;
        const by = bolt.position.y;
        const bz = bolt.position.z;
        for (const box of boxColliders) {
          if (
            bx >= box.minX - 0.18 &&
            bx <= box.maxX + 0.18 &&
            bz >= box.minZ - 0.18 &&
            bz <= box.maxZ + 0.18 &&
            by >= box.minY &&
            by <= box.maxY
          ) {
            collided = true;
            break;
          }
        }
      }

      for (const prop of interactives) {
        if (prop.kind === 'wraith' && prop.activated) continue;
        const dist = prop.position.distanceTo(bolt.position);
        if (dist <= prop.radius + 0.85) {
          collided = true;
          this.spawnBurst(prop.position, bolt.colorHex, 24, bolt.spell === 'incendio');
          this.triggerImpactFlash(prop.position, bolt.colorHex, 22);
          this.triggerImpactWave(prop.position, bolt.colorHex);

          if (prop.kind === 'brazier' && bolt.spell === 'incendio' && !prop.activated) {
            prop.activated = true;
            if (prop.light) prop.light.intensity = 17;
            wizardingAudio.playImpact(true);
            onHit({
              spell: bolt.spell,
              prop,
              pointsAwarded: 15,
              message: 'Ignited an ancient Courtyard Brazier! (+15 House Points)',
              heavy: true,
            });
          } else if (prop.kind === 'monolith' && bolt.spell === 'leviosa') {
            prop.activated = !prop.activated;
            wizardingAudio.playImpact(false);
            onHit({
              spell: bolt.spell,
              prop,
              pointsAwarded: prop.activated ? 15 : 0,
              message: prop.activated
                ? 'Levitated the Runic Monolith with Wingardium Leviosa! (+15 House Points)'
                : 'Lowered the Runic Monolith.',
              heavy: false,
            });
          } else if (prop.kind === 'chest' && bolt.spell === 'alohomora' && !prop.activated) {
            prop.activated = true;
            if (prop.lidMesh) {
              prop.lidMesh.rotation.x = -0.85;
              prop.lidMesh.position.y += 0.25;
              prop.lidMesh.position.z -= 0.22;
            }
            wizardingAudio.playDiscovery();
            onHit({
              spell: bolt.spell,
              prop,
              pointsAwarded: 20,
              message: 'Unlocked a Hogwarts Treasure Chest! (+20 House Points)',
              heavy: true,
            });
          } else if (prop.kind === 'target' && bolt.spell === 'expelliarmus') {
            prop.mesh.rotation.x = -0.65;
            const firstHit = !prop.activated;
            prop.activated = true;
            wizardingAudio.playImpact(true);
            onHit({
              spell: bolt.spell,
              prop,
              pointsAwarded: firstHit ? 15 : 5,
              message: firstHit
                ? 'Disarmed a Duelling Club Target! (+15 House Points)'
                : 'Direct hit on Duelling Target! (+5 House Points)',
              heavy: true,
            });
          } else if (prop.kind === 'basilisk') {
            wizardingAudio.playImpact(true);
            onHit({
              spell: bolt.spell,
              prop,
              pointsAwarded: 25,
              message: 'Struck the Giant Basilisk!',
              heavy: true,
            });
          } else if (prop.kind === 'wraith' && bolt.spell !== 'patronum') {
            wizardingAudio.playImpact(false);
            onHit({
              spell: bolt.spell,
              prop,
              pointsAwarded: 0,
              message: 'Shadow Wraiths resist ordinary bolts—cast Expecto Patronum (6)!',
              heavy: false,
            });
          } else {
            wizardingAudio.playImpact(false);
          }
          break;
        }
      }

      if (collided) {
        if (bolt.life > 0) {
          this.spawnBurst(bolt.position, bolt.colorHex, 16, bolt.spell === 'incendio');
          this.triggerImpactFlash(bolt.position, bolt.colorHex, 15);
          this.triggerImpactWave(bolt.position, bolt.colorHex);
        }
        bolt.active = false;
        bolt.group.visible = false;
        bolt.light.intensity = 0;
      }
    }

    for (const s of this.sparks) {
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }
      const damp = Math.max(0, 1 - s.drag * dt);
      s.velocity.x *= damp;
      s.velocity.z *= damp;
      s.velocity.y -= s.gravity * dt;
      _tmpVec.copy(s.velocity).multiplyScalar(dt);
      s.mesh.position.add(_tmpVec);
      s.mesh.rotation.x += dt * 7;
      s.mesh.rotation.y += dt * 6;
      const ratio = s.life / s.maxLife;
      s.mesh.scale.setScalar(s.baseScale * (0.35 + ratio * 0.75));
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = ratio;
    }
  }
}
