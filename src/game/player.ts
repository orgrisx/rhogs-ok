import * as THREE from 'three';
import type { HogwartsHouse } from '../types/game';
import {
  buildHumanoidRig,
  updateHumanoidBlinkAndBreathing,
  type HumanoidRig,
} from './characterRig';
import type { WizardingMaterialLibrary } from './materials';

export class WizardPlayer {
  public readonly group = new THREE.Group();
  public readonly position = new THREE.Vector3(0, 2.2, 34);
  public readonly velocity = new THREE.Vector3();
  public yaw = Math.PI;
  public isGrounded = true;
  public isFlying = false;
  public isLumosActive = false;

  private readonly rig: HumanoidRig;
  private readonly scarfMat: THREE.MeshPhysicalMaterial;
  private readonly wandTipMesh: THREE.Mesh;
  private readonly wandAuraMesh: THREE.Mesh;
  private readonly lumosLight: THREE.PointLight;
  private readonly felixAuraLight: THREE.PointLight;
  private readonly felixRing: THREE.Mesh;
  private readonly broomGroup: THREE.Group;

  private walkPhase = 0;
  private castAnimTimer = 0;
  private stirAnimTimer = 0;
  private pickAnimTimer = 0;
  private isInvisible = false;
  private isFelixActive = false;

  constructor(mats: WizardingMaterialLibrary, house: HogwartsHouse) {
    const scarfTex = mats.createScarfTexture(house);
    this.scarfMat = new THREE.MeshPhysicalMaterial({
      map: scarfTex,
      roughness: 0.84,
      metalness: 0.02,
      sheen: 0.65,
      sheenRoughness: 0.72,
    });

    const hc = mats.houseColors[house] ?? mats.houseColors.Gryffindor;

    this.rig = buildHumanoidRig(
      {
        id: 'player',
        robeColor: 0x161924,
        vestColor: 0x262a38,
        accentColor: hc.primary,
        tieSecondaryColor: hc.secondary,
        skinTone: 0xe6baa0,
        irisColor: 0x2f855a, // Iconic emerald-green eyes
        hairColor: 0x1a1412,
        hairStyle: 'tousled',
        scarfMat: this.scarfMat,
        glasses: 'round',
        isStudentUniform: true,
        withWand: true,
      },
      mats,
    );

    // Attach Lumos wand glow & light directly to articulated wand tip anchor
    this.wandTipMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe }),
    );
    this.wandTipMesh.visible = false;
    this.rig.wandTipAnchor.add(this.wandTipMesh);

    this.wandAuraMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 12, 12),
      new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.36,
      }),
    );
    this.wandAuraMesh.visible = false;
    this.rig.wandTipAnchor.add(this.wandAuraMesh);

    this.lumosLight = new THREE.PointLight(0xdbeafe, 0, 32, 1.35);
    this.lumosLight.position.set(0, 0, 0.04);
    this.rig.wandTipAnchor.add(this.lumosLight);

    // Golden Felix Felicis luck aura around player
    this.felixAuraLight = new THREE.PointLight(0xfbbf24, 0, 7, 1.6);
    this.felixAuraLight.position.set(0, 1.25, 0);
    this.rig.root.add(this.felixAuraLight);

    this.felixRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.022, 8, 28),
      new THREE.MeshBasicMaterial({
        color: 0xfde68a,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.felixRing.rotation.x = Math.PI / 2;
    this.felixRing.position.set(0, 0.95, 0);
    this.felixRing.visible = false;
    this.rig.root.add(this.felixRing);

    // Carved Firebolt Broomstick (hidden until mounted with F)
    this.broomGroup = new THREE.Group();
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.052, 2.38, 12),
      mats.oakWood,
    );
    handle.rotation.x = Math.PI / 2;
    const brassBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.058, 0.058, 0.14, 14),
      mats.brushedBrass,
    );
    brassBand.rotation.x = Math.PI / 2;
    brassBand.position.z = -0.66;
    const bristles = new THREE.Mesh(
      new THREE.ConeGeometry(0.2, 0.92, 16),
      new THREE.MeshStandardMaterial({ color: 0x5c3e1e, roughness: 0.92 }),
    );
    bristles.rotation.x = -Math.PI / 2;
    bristles.position.z = -1.12;
    const bristleCollar = new THREE.Mesh(
      new THREE.TorusGeometry(0.095, 0.022, 8, 16),
      mats.brushedBrass,
    );
    bristleCollar.position.z = -0.82;
    this.broomGroup.add(handle, brassBand, bristleCollar, bristles);
    this.broomGroup.position.set(0, 0.72, 0);
    this.broomGroup.visible = false;
    this.rig.bodyPivot.add(this.broomGroup);

    this.group.add(this.rig.root);
    this.group.position.copy(this.position);
  }

  public setHouseColors(mats: WizardingMaterialLibrary, house: HogwartsHouse) {
    this.scarfMat.map = mats.createScarfTexture(house);
    this.scarfMat.needsUpdate = true;
  }

  public triggerCastAnimation() {
    this.castAnimTimer = 0.38;
  }

  public triggerStirAnimation(duration = 1.6) {
    this.stirAnimTimer = duration;
  }

  public triggerPickAnimation(duration = 0.65) {
    this.pickAnimTimer = duration;
  }

  public setInvisibility(active: boolean) {
    if (this.isInvisible === active) return;
    this.isInvisible = active;
    const opacity = active ? 0.25 : 1.0;
    const targets: THREE.Material[] = [
      this.rig.robeMaterial,
      this.rig.vestMaterial,
      this.rig.skinMaterial,
      this.rig.hairMaterial,
      this.scarfMat,
    ];
    for (const m of targets) {
      const mat = m as THREE.MeshPhysicalMaterial;
      mat.transparent = active;
      mat.opacity = opacity;
      mat.needsUpdate = true;
    }
  }

  public setFelixAura(active: boolean) {
    this.isFelixActive = active;
    this.felixRing.visible = active;
    this.felixAuraLight.intensity = active ? 6.5 : 0;
  }

  public setLumos(active: boolean) {
    this.isLumosActive = active;
    this.wandTipMesh.visible = active;
    this.wandAuraMesh.visible = active;
    this.lumosLight.intensity = active ? 28 : 0;
  }

  public getWandWorldPosition(out: THREE.Vector3): THREE.Vector3 {
    this.group.updateMatrixWorld(true);
    return this.rig.wandTipAnchor.getWorldPosition(out);
  }

  public updateVisuals(dt: number, horizontalSpeed: number, elapsed: number) {
    this.group.position.copy(this.position);
    this.group.rotation.y = this.yaw;

    this.broomGroup.visible = this.isFlying;

    if (this.castAnimTimer > 0) {
      this.castAnimTimer = Math.max(0, this.castAnimTimer - dt);
    }
    if (this.stirAnimTimer > 0) {
      this.stirAnimTimer = Math.max(0, this.stirAnimTimer - dt);
    }
    if (this.pickAnimTimer > 0) {
      this.pickAnimTimer = Math.max(0, this.pickAnimTimer - dt);
    }

    if (this.isFelixActive) {
      this.felixRing.rotation.z = elapsed * 2.2;
      this.felixRing.position.y = 0.95 + Math.sin(elapsed * 3.4) * 0.18;
      this.felixAuraLight.intensity = 6.5 + Math.sin(elapsed * 5.0) * 1.4;
    }

    if (this.isLumosActive) {
      const pulse = 1 + Math.sin(elapsed * 6.5) * 0.14;
      this.wandAuraMesh.scale.setScalar(pulse);
    }

    updateHumanoidBlinkAndBreathing(this.rig, elapsed, dt, 0.5, false);

    // Dynamic wool cape & scarf cloth sway + lateral breeze flutter
    const targetCapeAngle = this.isFlying
      ? 0.58 + Math.min(0.45, horizontalSpeed * 0.02)
      : 0.08 + Math.min(0.46, horizontalSpeed * 0.032) + Math.sin(elapsed * 2.5) * 0.032;
    this.rig.capePivot.rotation.x = THREE.MathUtils.damp(
      this.rig.capePivot.rotation.x,
      targetCapeAngle,
      8,
      dt,
    );
    this.rig.capePivot.rotation.z = Math.sin(elapsed * 3.1) * (0.025 + Math.min(0.06, horizontalSpeed * 0.005));
    this.rig.scarfTailPivot.rotation.x = THREE.MathUtils.damp(
      this.rig.scarfTailPivot.rotation.x,
      targetCapeAngle * 1.15,
      9,
      dt,
    );
    this.rig.scarfTailPivot.rotation.z = Math.cos(elapsed * 3.6) * (0.03 + Math.min(0.08, horizontalSpeed * 0.006));

    const castWave = this.castAnimTimer > 0 ? Math.sin((this.castAnimTimer / 0.38) * Math.PI) : 0;

    if (this.isFlying) {
      this.rig.bodyPivot.position.y = Math.sin(elapsed * 3.2) * 0.08;
      this.rig.bodyPivot.rotation.x = THREE.MathUtils.damp(
        this.rig.bodyPivot.rotation.x,
        Math.min(0.28, horizontalSpeed * 0.012),
        6,
        dt,
      );
      this.rig.chestGroup.rotation.y = THREE.MathUtils.damp(this.rig.chestGroup.rotation.y, 0, 8, dt);
      this.rig.leftLegPivot.rotation.x = 0.42;
      this.rig.rightLegPivot.rotation.x = 0.42;
      this.rig.leftShinPivot.rotation.x = 0.62;
      this.rig.rightShinPivot.rotation.x = 0.62;
      this.rig.leftArmPivot.rotation.x = -0.82;
      this.rig.leftForearmPivot.rotation.x = -0.35;
      this.rig.rightArmPivot.rotation.x = -0.82 - castWave * 0.55;
      this.rig.rightForearmPivot.rotation.x = -0.35 + castWave * 0.2;
      this.rig.rightArmPivot.rotation.y = THREE.MathUtils.damp(this.rig.rightArmPivot.rotation.y, 0, 10, dt);
    } else if (this.stirAnimTimer > 0 && horizontalSpeed < 0.5) {
      // Cauldron stirring animation
      const stirCycle = elapsed * 5.2;
      this.rig.rightArmPivot.rotation.x = THREE.MathUtils.damp(this.rig.rightArmPivot.rotation.x, -0.92, 10, dt);
      this.rig.rightArmPivot.rotation.y = Math.sin(stirCycle) * 0.34;
      this.rig.rightForearmPivot.rotation.x = THREE.MathUtils.damp(this.rig.rightForearmPivot.rotation.x, -0.46 + Math.cos(stirCycle) * 0.14, 10, dt);
      this.rig.chestGroup.rotation.y = Math.sin(stirCycle) * 0.09;
      this.rig.leftShinPivot.rotation.x = THREE.MathUtils.damp(this.rig.leftShinPivot.rotation.x, 0.06, 10, dt);
      this.rig.rightShinPivot.rotation.x = THREE.MathUtils.damp(this.rig.rightShinPivot.rotation.x, 0.06, 10, dt);
    } else if (this.pickAnimTimer > 0 && horizontalSpeed < 0.8) {
      // Gentle forward harvest bend & hand reach
      const pickWave = Math.sin((this.pickAnimTimer / 0.65) * Math.PI);
      this.rig.bodyPivot.rotation.x = THREE.MathUtils.damp(this.rig.bodyPivot.rotation.x, pickWave * 0.28, 12, dt);
      this.rig.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.rig.leftArmPivot.rotation.x, -0.95 * pickWave, 12, dt);
      this.rig.leftForearmPivot.rotation.x = THREE.MathUtils.damp(this.rig.leftForearmPivot.rotation.x, -0.35, 12, dt);
      this.rig.leftShinPivot.rotation.x = THREE.MathUtils.damp(this.rig.leftShinPivot.rotation.x, pickWave * 0.24, 12, dt);
      this.rig.rightShinPivot.rotation.x = THREE.MathUtils.damp(this.rig.rightShinPivot.rotation.x, pickWave * 0.18, 12, dt);
    } else {
      this.rig.rightArmPivot.rotation.y = THREE.MathUtils.damp(this.rig.rightArmPivot.rotation.y, 0, 10, dt);
      if (horizontalSpeed > 0.4) {
        this.walkPhase += dt * (4.8 + horizontalSpeed * 0.55);
        const swing = Math.sin(this.walkPhase) * Math.min(0.72, horizontalSpeed * 0.075);
        const strideBob = Math.abs(Math.sin(this.walkPhase)) * Math.min(0.042, horizontalSpeed * 0.0045);

        this.rig.bodyPivot.position.y = strideBob;
        this.rig.bodyPivot.rotation.x = THREE.MathUtils.damp(
          this.rig.bodyPivot.rotation.x,
          Math.min(0.09, horizontalSpeed * 0.007),
          8,
          dt,
        );
        this.rig.chestGroup.rotation.y = -swing * 0.14;
        this.rig.leftLegPivot.rotation.x = swing;
        this.rig.rightLegPivot.rotation.x = -swing;
        this.rig.leftShinPivot.rotation.x = Math.max(0, swing * 0.85 + Math.cos(this.walkPhase) * 0.18);
        this.rig.rightShinPivot.rotation.x = Math.max(0, -swing * 0.85 - Math.cos(this.walkPhase) * 0.18);
        this.rig.leftArmPivot.rotation.x = -swing * 0.65;
        this.rig.leftForearmPivot.rotation.x = -0.22 + Math.max(0, -swing) * 0.28;
        const baseRightArm = this.isLumosActive ? -0.9 : swing * 0.65;
        this.rig.rightArmPivot.rotation.x =
          castWave > 0 ? THREE.MathUtils.lerp(baseRightArm, -1.38, castWave) : baseRightArm;
        this.rig.rightForearmPivot.rotation.x =
          (this.isLumosActive ? -0.35 : -0.25) - castWave * 0.18;
      } else {
        this.rig.bodyPivot.position.y = THREE.MathUtils.damp(
          this.rig.bodyPivot.position.y,
          Math.sin(elapsed * 2.1) * 0.01,
          10,
          dt,
        );
        this.rig.bodyPivot.rotation.x = THREE.MathUtils.damp(this.rig.bodyPivot.rotation.x, 0, 8, dt);
        this.rig.chestGroup.rotation.y = THREE.MathUtils.damp(
          this.rig.chestGroup.rotation.y,
          castWave * -0.18,
          10,
          dt,
        );
        this.rig.leftLegPivot.rotation.x = THREE.MathUtils.damp(this.rig.leftLegPivot.rotation.x, 0, 10, dt);
        this.rig.rightLegPivot.rotation.x = THREE.MathUtils.damp(this.rig.rightLegPivot.rotation.x, 0, 10, dt);
        this.rig.leftShinPivot.rotation.x = THREE.MathUtils.damp(this.rig.leftShinPivot.rotation.x, 0, 10, dt);
        this.rig.rightShinPivot.rotation.x = THREE.MathUtils.damp(this.rig.rightShinPivot.rotation.x, 0, 10, dt);
        this.rig.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.rig.leftArmPivot.rotation.x, 0.04, 10, dt);
        this.rig.leftForearmPivot.rotation.x = THREE.MathUtils.damp(this.rig.leftForearmPivot.rotation.x, -0.18, 10, dt);
        const baseIdleArm = this.isLumosActive ? -0.95 : -0.12;
        const idleWandAngle = castWave > 0 ? THREE.MathUtils.lerp(baseIdleArm, -1.42, castWave) : baseIdleArm;
        this.rig.rightArmPivot.rotation.x = THREE.MathUtils.damp(
          this.rig.rightArmPivot.rotation.x,
          idleWandAngle,
          14,
          dt,
        );
        this.rig.rightForearmPivot.rotation.x = THREE.MathUtils.damp(
          this.rig.rightForearmPivot.rotation.x,
          -0.22 - castWave * 0.25,
          14,
          dt,
        );
      }
    }
  }
}
