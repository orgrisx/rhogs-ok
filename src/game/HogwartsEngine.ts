import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import {
  CRAFT_GEAR,
  INGREDIENTS,
  LANDMARKS,
  POTION_RECIPES,
  SPELLS,
  type CraftGearId,
  type GamePhase,
  type HogwartsHouse,
  type IngredientId,
  type PlayerHudState,
  type PotionId,
  type QuestObjective,
  type SpellId,
} from '../types/game';
import { wizardingAudio } from './audio';
import {
  LIFT_SHAFT,
  WASHROOM_HOLE,
  FLOOR_1_Y,
  clampCameraInsideCastle,
  getCastleLocationName,
  isInsideLiftCabinFootprint,
  resolveCastleSurfaceY,
  type CastleFloorNumber,
} from './castleLayout';
import {
  CHAMBER_CHUTE_HOLE,
  CHAMBER_ENTRY_LANDING,
  CHAMBER_FLOOR_Y,
  WASHROOM_SINK_RETURN_LANDING,
  clampCameraInChamber,
  clampPlayerInChamber,
  isInsideChamber,
  resolveChamberFloorY,
} from './chamberOfSecrets';
import { createMaterialLibrary, type WizardingMaterialLibrary } from './materials';
import { spawnHogwartsNpcs, updateNpcs, type WorldNpc } from './npcs';
import { WizardPlayer } from './player';
import {
  FOREST_CAVE_MOUTH,
  HOGSMEADE_CELLAR_EXIT,
  SHAFT_BOTTOM_LANDING,
  TUNNEL_FLOOR_Y,
  WASHROOM_TOP_LANDING,
  clampCameraInTunnel,
  clampPlayerInTunnel,
  querySecretTunnel,
  resolveSecretPassageFloorY,
  type TunnelActionKind,
} from './secretPassage';
import { SpellManager } from './spells';
import { WATER_LEVEL, WORLD_RADIUS, getLocationName, groundHeightAt } from './terrain';
import { buildHogwartsWorld, type InteractiveProp, type WorldBuildResult } from './world';

const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _castOrigin = new THREE.Vector3();
const _castDir = new THREE.Vector3();
const _outdoorFogColor = new THREE.Color(0x11192b);
const _chamberFogColor = new THREE.Color(0x0b2220);

const FilmicGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    varying vec2 vUv;
    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = clamp(tex.rgb, 0.0, 1.0);

      // Cohesive Scottish Highlands twilight grading on clamped [0,1] sRGB
      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
      vec3 shadowTint = vec3(0.010, 0.014, 0.028);
      col += shadowTint * (1.0 - smoothstep(0.0, 0.30, lum));
      // Subtle midtone contrast S-curve without washing highlights
      col = mix(col, col * col * (3.0 - 2.0 * col), 0.14);
      col = mix(vec3(lum), col, 1.06);

      // Natural soft dark-fantasy vignette
      vec2 centered = vUv - 0.5;
      float vig = smoothstep(0.90, 0.26, dot(centered, centered));
      col *= mix(0.80, 1.0, vig);

      gl_FragColor = vec4(col, tex.a);
    }
  `,
};

const INITIAL_QUESTS: QuestObjective[] = [
  {
    id: 'q-courtyard',
    title: 'Light the Courtyard Braziers',
    detail: 'Cast Incendio (2) on 2 unlit iron braziers in the Viaduct Courtyard.',
    completed: false,
    progress: 0,
    target: 2,
  },
  {
    id: 'q-duel',
    title: 'Prove Your Wandwork',
    detail: 'Strike 2 Duelling Targets with Expelliarmus (4) or levitate a Monolith (3).',
    completed: false,
    progress: 0,
    target: 2,
  },
  {
    id: 'q-forest',
    title: 'Drive Back the Forbidden Forest Shadows',
    detail: 'Ride your broom (F) or walk west into the Forest and banish 2 Wraiths with Expecto Patronum (6).',
    completed: false,
    progress: 0,
    target: 2,
  },
];

export interface EngineCallbacks {
  onHudUpdate: (hud: PlayerHudState) => void;
  onTalkNpc: (npcId: string) => void;
  onInspectLore: (subject: string) => void;
  onOpenBrewing: () => void;
  onOpenEnchanting: () => void;
  onRecentAction: (summary: string) => void;
}

export class HogwartsEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: EngineCallbacks;
  private readonly isSoftwareGl: boolean;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly composer: EffectComposer | null = null;
  private readonly ssaoPass: SSAOPass | null = null;
  private readonly bloomPass: UnrealBloomPass | null = null;
  private readonly moonKey: THREE.DirectionalLight;
  private readonly mats: WizardingMaterialLibrary;
  private readonly world: WorldBuildResult;
  private readonly player: WizardPlayer;
  private readonly npcs: WorldNpc[];
  private readonly spellManager: SpellManager;
  private readonly fireflies: THREE.Points;
  private readonly castleMotes: THREE.Points;
  private readonly skyMaterial: THREE.ShaderMaterial;
  private readonly portraitKeyLight: THREE.PointLight;

  private readonly keys = new Set<string>();
  private readonly clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;

  private phase: GamePhase = 'title';
  private dialogueOpen = false;
  private talkingNpcId: string | null = null;
  private cameraYaw = Math.PI;
  private cameraPitch = 0.24;
  private cameraDist = 7.4;
  private draggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private hitstopTimer = 0;
  private shakeTimer = 0;
  private shakeStrength = 0;
  private spellCooldown = 0;
  private hudSyncTimer = 0;
  private toastTimer = 0;
  private nearbyInteractiveProp: InteractiveProp | null = null;
  private tunnelTransition: {
    action: TunnelActionKind | 'chamber_down' | 'chamber_up';
    elapsed: number;
    duration: number;
    fromPos: THREE.Vector3;
    targetPos: THREE.Vector3;
    startYaw: number;
    targetYaw: number;
    toast: string;
  } | null = null;

  private hudState: PlayerHudState = {
    playerName: 'Harry Evans',
    house: 'Gryffindor',
    housePoints: 120,
    health: 100,
    maxHealth: 100,
    focus: 100,
    maxFocus: 100,
    selectedSpell: 'expelliarmus',
    isFlying: false,
    isLumosActive: false,
    currentLocation: 'Hogwarts Great Hall & Courtyard',
    nearbyPrompt: null,
    nearbyNpcId: null,
    nearbyInteractableLabel: null,
    nearbyInteractableKind: null,
    inLiftCabin: false,
    liftCurrentFloor: 1,
    liftTargetFloor: 1,
    liftMoving: false,
    liftDoorsOpen: true,
    activeQuestIndex: 0,
    quests: INITIAL_QUESTS.map((q) => ({ ...q })),
    discoveredLandmarks: ['courtyard'],
    recentToast: null,
    pointerLocked: false,
    potions: { wiggenweld: 1, felix_felicis: 0, invisibility: 0 },
    ingredients: {
      dittany: 2,
      mandrake_root: 1,
      fluxweed: 1,
      tentacula_leaf: 1,
      lacewing: 3,
      boomslang: 2,
      moonstone: 2,
      phoenix_feather: 1,
      bicorn_horn: 2,
    },
    activeBuffs: { felixSeconds: 0, invisibilitySeconds: 0 },
    wandLevel: 1,
    craftedGear: [],
  };

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const skyColor = new THREE.Color(0x11192b);
    this.scene.background = skyColor;
    this.scene.fog = new THREE.FogExp2(0x11192b, 0.0049);

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(58, w / h, 0.25, 450);

    // Subtle reflections so stone/water/brass catch moonlight without studio white wash
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.18;
    pmrem.dispose();

    // Cold midnight moonlight + warm/cool bounce lighting
    const hemi = new THREE.HemisphereLight(0x7aa0e6, 0x161d17, 0.72);
    this.scene.add(hemi);

    const moonKey = new THREE.DirectionalLight(0xd6e6ff, 1.32);
    moonKey.position.set(52, 82, 44);
    moonKey.castShadow = !this.isSoftwareGl;
    moonKey.shadow.mapSize.set(2048, 2048);
    moonKey.shadow.camera.left = -56;
    moonKey.shadow.camera.right = 56;
    moonKey.shadow.camera.top = 56;
    moonKey.shadow.camera.bottom = -56;
    moonKey.shadow.camera.near = 5;
    moonKey.shadow.camera.far = 210;
    moonKey.shadow.bias = -0.00045;
    moonKey.shadow.normalBias = 0.022;
    moonKey.shadow.radius = 3.5;
    this.scene.add(moonKey);
    this.scene.add(moonKey.target);
    this.moonKey = moonKey;

    const warmRim = new THREE.DirectionalLight(0xffa956, 0.42);
    warmRim.position.set(-55, 36, -50);
    this.scene.add(warmRim);

    // Dynamic warm portrait fill light activated during face-to-face NPC conversations
    this.portraitKeyLight = new THREE.PointLight(0xffe1b8, 0, 9, 1.6);
    this.scene.add(this.portraitKeyLight);

    // Procedural materials + Hogwarts Open World
    this.mats = createMaterialLibrary(this.renderer, this.isSoftwareGl);
    this.world = buildHogwartsWorld(this.mats, this.isSoftwareGl);
    this.scene.add(this.world.root);

    // Procedural Twilight Sky Dome + Distant Mountain Ridges + Starfield + Fireflies
    const skyDome = this.createNightSkyDome();
    this.skyMaterial = skyDome.material as THREE.ShaderMaterial;
    this.scene.add(skyDome);
    this.scene.add(this.createMountainHorizonRing());
    this.scene.add(this.createStarfield());
    this.fireflies = this.createFireflies();
    this.scene.add(this.fireflies);
    this.castleMotes = this.createCastleDustMotes();
    this.scene.add(this.castleMotes);

    // Player & NPCs & Spells
    this.player = new WizardPlayer(this.mats, this.hudState.house);
    this.player.position.y = groundHeightAt(this.player.position.x, this.player.position.z);
    this.scene.add(this.player.group);

    this.npcs = spawnHogwartsNpcs(this.scene, this.mats);
    this.spellManager = new SpellManager(this.scene);

    // AAA Post-processing: RenderPass -> SSAO contact occlusion -> Tuned UnrealBloom -> OutputPass -> FilmicGrade
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));

      this.ssaoPass = new SSAOPass(this.scene, this.camera, w, h);
      this.ssaoPass.kernelRadius = 14;
      this.ssaoPass.minDistance = 0.0025;
      this.ssaoPass.maxDistance = 0.085;
      this.ssaoPass.output = SSAOPass.OUTPUT.Default;
      this.composer.addPass(this.ssaoPass);

      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.2, 0.45, 1.14);
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
      this.composer.addPass(new ShaderPass(FilmicGradeShader));
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitHud();
    this.tick();
  }

  private createNightSkyDome(): THREE.Mesh {
    const geo = new THREE.SphereGeometry(260, 36, 26);
    const moonDir = new THREE.Vector3(-42, 74, -56).normalize();
    const moonShadowDir = new THREE.Vector3(-39.5, 75.5, -55.2).normalize();
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uMoonDir: { value: moonDir },
        uMoonShadowDir: { value: moonShadowDir },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uMoonDir;
        uniform vec3 uMoonShadowDir;
        varying vec3 vDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise2(p);
            p = p * 2.04 + vec2(17.1, 31.7);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vDir);
          float h = clamp(dir.y, 0.0, 1.0);

          // Multi-stop dramatic Scottish twilight/dusk gradient matching horizon fog (#131b30)
          vec3 rimDusk = vec3(0.185, 0.118, 0.188);
          vec3 horizon = vec3(0.095, 0.132, 0.252);
          vec3 midSky = vec3(0.036, 0.062, 0.142);
          vec3 zenith = vec3(0.008, 0.014, 0.038);

          vec3 col = mix(rimDusk, horizon, smoothstep(0.0, 0.09, h));
          // Subtle western amber sunset dusk band along horizon
          float westGlow = pow(max(dot(normalize(vec3(dir.x, 0.0, dir.z)), normalize(vec3(-0.75, 0.0, -0.66))), 0.0), 2.4);
          col += vec3(0.16, 0.068, 0.038) * westGlow * (1.0 - smoothstep(0.0, 0.22, h));
          col = mix(col, midSky, smoothstep(0.09, 0.36, h));
          col = mix(col, zenith, pow(clamp((h - 0.18) / 0.82, 0.0, 1.0), 0.72));

          // Milky Way nebula band
          float bandCoord = dot(dir, normalize(vec3(0.62, 0.45, -0.64)));
          float milkyBand = exp(-bandCoord * bandCoord * 10.5) * smoothstep(0.06, 0.58, h);
          float nebulaWisp = fbm(dir.xz * 4.5 + vec2(0.0, dir.y * 3.0));
          col += vec3(0.11, 0.15, 0.30) * milkyBand * (0.42 + 0.58 * nebulaWisp);

          // Layered Volumetric Scottish Clouds (Moon silver-lining + faint twilight belly)
          float cloudMask = smoothstep(0.03, 0.22, h) * smoothstep(0.88, 0.28, h);
          vec2 cloudUv = dir.xz / (h + 0.18) * 1.45 + vec2(uTime * 0.0055, uTime * 0.0022);
          float cDensity = fbm(cloudUv);
          float cDetail = fbm(cloudUv * 2.3 - vec2(uTime * 0.003, 0.0));
          float combinedC = cDensity * 0.72 + cDetail * 0.28;
          float cloudAlpha = smoothstep(0.44, 0.74, combinedC) * cloudMask * 0.78;
          float moonScatter = pow(max(dot(dir, uMoonDir), 0.0), 3.0);
          vec3 cloudCore = vec3(0.048, 0.062, 0.112) + vec3(0.04, 0.02, 0.025) * westGlow;
          vec3 cloudEdge = vec3(0.34, 0.45, 0.68) * (0.45 + 0.85 * moonScatter);
          vec3 cloudCol = mix(cloudCore, cloudEdge, smoothstep(0.42, 0.72, 1.0 - combinedC + moonScatter * 0.38));
          col = mix(col, cloudCol, cloudAlpha);

          // Crisp Crescent Moon + atmospheric silver corona
          float moonDot = max(dot(dir, uMoonDir), 0.0);
          float shadowDot = max(dot(dir, uMoonShadowDir), 0.0);
          float moonDisc = smoothstep(0.9986, 0.9992, moonDot);
          float shadowCut = smoothstep(0.9987, 0.9993, shadowDot);
          float crescent = clamp(moonDisc - shadowCut, 0.0, 1.0);
          float moonHalo = pow(moonDot, 42.0) * 0.40 + pow(moonDot, 9.0) * 0.12;
          col += vec3(0.76, 0.87, 1.0) * moonHalo * (1.0 - cloudAlpha * 0.45);
          col = mix(col, vec3(0.97, 0.985, 1.0), crescent * (1.0 - cloudAlpha * 0.35));

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    return new THREE.Mesh(geo, mat);
  }

  private createMountainHorizonRing(): THREE.Group {
    const ridgeGroup = new THREE.Group();

    const highlandHash = (n: number) => {
      const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
      return s - Math.floor(s);
    };

    const buildHighlandRange = (
      innerRadius: number,
      outerRadius: number,
      peakHeight: number,
      valleyFloor: number,
      seed: number,
      fogColorHex: number,
      slopeColorHex: number,
      crestColorHex: number,
    ) => {
      const angularSegs = 180;
      const radialRows = 10;
      const pos: number[] = [];
      const uvs: number[] = [];
      const colors: number[] = [];
      const idx: number[] = [];

      const cFog = new THREE.Color(fogColorHex);
      const cSlope = new THREE.Color(slopeColorHex);
      const cCrest = new THREE.Color(crestColorHex);
      const tmp = new THREE.Color();

      for (let r = 0; r <= radialRows; r++) {
        const vT = r / radialRows;
        // Smooth radial mountain profile: rises from foothills -> broad peak -> tapers cleanly to outer horizon
        const profileCurve = Math.sin(Math.pow(vT, 0.78) * Math.PI * 0.92);
        const rad = THREE.MathUtils.lerp(innerRadius, outerRadius, vT);

        for (let i = 0; i <= angularSegs; i++) {
          const a = (i / angularSegs) * Math.PI * 2;
          // Multi-harmonic rolling Highland Munro & glen heightfield (NO sharp sawtooth triangles!)
          const h1 = 0.5 + 0.5 * Math.sin(a * 4.0 + seed);
          const h2 = 0.5 + 0.5 * Math.cos(a * 9.0 - seed * 1.4);
          const h3 = 0.5 + 0.5 * Math.sin(a * 17.0 + seed * 2.1 + vT * 2.4);
          const h4 = 0.5 + 0.5 * Math.cos(a * 31.0 - seed * 0.7 + vT * 4.2);

          const roundedMassif = Math.pow(h1 * 0.52 + h2 * 0.3 + h3 * 0.13 + h4 * 0.05, 1.35);
          const spurOffset = Math.sin(a * 11.0 + vT * 3.1 + seed) * 2.6 * (1 - vT * 0.5);
          const radialJagged = rad + spurOffset + (highlandHash(i * 1.3 + r * 7.1 + seed) - 0.5) * 1.8;
          const elev = THREE.MathUtils.lerp(valleyFloor, peakHeight * roundedMassif + 6.5, profileCurve);

          pos.push(Math.cos(a) * radialJagged, elev, Math.sin(a) * radialJagged);
          uvs.push((i / angularSegs) * 18, vT * 3);

          // Blend base mist -> heather/slate mid-slope -> moonlit granite ridge crest
          const mistBlend = Math.min(1, profileCurve * 1.25);
          tmp.copy(cFog).lerp(cSlope, mistBlend);
          if (profileCurve > 0.55) {
            const crestMix = ((profileCurve - 0.55) / 0.45) * (0.45 + roundedMassif * 0.55);
            tmp.lerp(cCrest, crestMix * 0.85);
          }
          colors.push(tmp.r, tmp.g, tmp.b);
        }
      }

      const stride = angularSegs + 1;
      for (let r = 0; r < radialRows; r++) {
        for (let i = 0; i < angularSegs; i++) {
          const a = r * stride + i;
          const b = a + 1;
          const c = (r + 1) * stride + i;
          const d = c + 1;
          idx.push(a, c, b, b, c, d);
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();

      const mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        normalMap: this.mats.terrainSurface.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughness: 0.96,
        metalness: 0.01,
        envMapIntensity: 0.12,
        side: THREE.DoubleSide,
      });
      return new THREE.Mesh(geo, mat);
    };

    ridgeGroup.add(
      buildHighlandRange(162, 198, 28, -9, 0.8, 0x11192b, 0x1d2738, 0x2f3e56),
      buildHighlandRange(190, 232, 42, -10, 2.6, 0x11192b, 0x172133, 0x26354d),
      buildHighlandRange(220, 255, 52, -11, 4.4, 0x11192b, 0x131c2c, 0x1e2b40),
    );
    return ridgeGroup;
  }

  private createStarfield(): THREE.Points {
    const count = 1100;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const palette = [
      new THREE.Color(0xdbeafe),
      new THREE.Color(0xfff7ed),
      new THREE.Color(0xfde68a),
    ];
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.14 + Math.random() * 0.86);
      const r = 212;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const c = palette[i % palette.length];
      const bright = 0.65 + Math.random() * 0.35;
      colors[i * 3] = c.r * bright;
      colors[i * 3 + 1] = c.g * bright;
      colors[i * 3 + 2] = c.b * bright;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return new THREE.Points(
      geo,
      new THREE.PointsMaterial({ vertexColors: true, size: 1.05, sizeAttenuation: true }),
    );
  }

  private createSoftParticleSprite(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,245,220,0.65)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createFireflies(): THREE.Points {
    const count = 240;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const warmAmber = new THREE.Color(0xffc966);
    const paleGold = new THREE.Color(0xd9f99d);
    const tmp = new THREE.Color();

    for (let i = 0; i < count; i++) {
      let fx: number;
      let fz: number;
      if (i < 165) {
        // Forbidden Forest understory & gnarled tree roots
        fx = -40 - Math.random() * 74;
        fz = -54 + Math.random() * 102;
      } else if (i < 215) {
        // Black Lake shoreline reeds & boathouse edge
        fx = -46 + Math.random() * 64;
        fz = 66 + Math.random() * 44;
      } else {
        // Courtyard gardens & Hagrid's clearing
        fx = -48 + Math.random() * 96;
        fz = 16 + Math.random() * 46;
      }
      positions[i * 3] = fx;
      positions[i * 3 + 1] = Math.max(groundHeightAt(fx, fz), WATER_LEVEL) + 0.7 + Math.random() * 3.8;
      positions[i * 3 + 2] = fz;

      tmp.copy(i % 4 === 0 ? paleGold : warmAmber);
      const b = 0.65 + Math.random() * 0.35;
      colors[i * 3] = tmp.r * b;
      colors[i * 3 + 1] = tmp.g * b;
      colors[i * 3 + 2] = tmp.b * b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        map: this.createSoftParticleSprite(),
        vertexColors: true,
        size: 0.44,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
  }

  private createCastleDustMotes(): THREE.Points {
    const count = 280;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 98;
      positions[i * 3 + 1] = 3.2 + Math.random() * 18.0;
      positions[i * 3 + 2] = -33 + Math.random() * 43;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        map: this.createSoftParticleSprite(),
        color: 0xffe6b3,
        size: 0.34,
        transparent: true,
        opacity: 0.58,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);

    const canvas = this.renderer.domElement;
    canvas.addEventListener('mousedown', this.handleMouseDown);
    canvas.addEventListener('contextmenu', this.handleContextMenu);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    canvas.addEventListener('wheel', this.handleWheel, { passive: true });
    canvas.addEventListener('webglcontextlost', this.handleContextLost);
  }

  private handleContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
  };

  private handleResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer?.setSize(w, h);
    this.ssaoPass?.setSize(w, h);
    this.bloomPass?.resolution.set(w, h);
  };

  private handleBlur = () => {
    this.keys.clear();
    this.draggingLook = false;
  };

  private handlePointerLockChange = () => {
    this.hudState.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHud();
  };

  private handleMouseDown = (e: MouseEvent) => {
    wizardingAudio.unlock();
    if (this.phase !== 'playing' || this.dialogueOpen) return;
    wizardingAudio.startAmbience();

    if (e.button === 0) {
      if (document.pointerLockElement !== this.renderer.domElement) {
        try {
          const lockPromise = this.renderer.domElement.requestPointerLock?.() as unknown as
            | Promise<void>
            | undefined;
          if (lockPromise && typeof lockPromise.catch === 'function') {
            lockPromise.catch(() => {});
          }
        } catch {
          // Iframes may block pointer lock; drag look still works seamlessly
        }
      }
      this.draggingLook = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.performSpellCast();
    } else if (e.button === 2) {
      this.draggingLook = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }
  };

  private handleMouseUp = () => {
    this.draggingLook = false;
  };

  private handleMouseMove = (e: MouseEvent) => {
    if (this.phase !== 'playing' || this.dialogueOpen) return;
    if (document.pointerLockElement === this.renderer.domElement) {
      this.cameraYaw -= e.movementX * 0.0028;
      this.cameraPitch = THREE.MathUtils.clamp(
        this.cameraPitch + e.movementY * 0.0024,
        -0.45,
        1.05,
      );
    } else if (this.draggingLook) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.cameraYaw -= dx * 0.0042;
      this.cameraPitch = THREE.MathUtils.clamp(this.cameraPitch + dy * 0.0036, -0.45, 1.05);
    }
  };

  private handleWheel = (e: WheelEvent) => {
    if (this.phase !== 'playing' || this.dialogueOpen) return;
    this.cameraDist = THREE.MathUtils.clamp(this.cameraDist + e.deltaY * 0.005, 3.6, 16.0);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    wizardingAudio.unlock();
    if (this.dialogueOpen) return;
    if (this.phase !== 'playing') return;
    wizardingAudio.startAmbience();

    this.keys.add(e.code);

    if (
      this.hudState.inLiftCabin &&
      (e.code === 'Digit1' ||
        e.code === 'Digit2' ||
        e.code === 'Digit3' ||
        e.code === 'Digit4' ||
        e.code === 'Digit5')
    ) {
      const floor = Number(e.code.replace('Digit', '')) as CastleFloorNumber;
      this.callLiftToFloor(floor);
      return;
    }

    if (e.code === 'Digit1') this.selectSpell('lumos');
    else if (e.code === 'Digit2') this.selectSpell('incendio');
    else if (e.code === 'Digit3') this.selectSpell('leviosa');
    else if (e.code === 'Digit4') this.selectSpell('expelliarmus');
    else if (e.code === 'Digit5') this.selectSpell('alohomora');
    else if (e.code === 'Digit6') this.selectSpell('patronum');
    else if (e.code === 'Digit7') this.usePotion('wiggenweld');
    else if (e.code === 'Digit8') this.usePotion('felix_felicis');
    else if (e.code === 'Digit9') this.usePotion('invisibility');
    else if (e.code === 'KeyQ') this.performSpellCast();
    else if (e.code === 'KeyF') this.toggleBroomstick();
    else if (e.code === 'KeyE') this.handleInteract();
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  public setPhase(phase: GamePhase) {
    this.phase = phase;
    if (phase !== 'playing') {
      this.keys.clear();
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      }
    } else {
      wizardingAudio.startAmbience();
    }
  }

  public setDialogueOpen(open: boolean) {
    this.dialogueOpen = open;
    if (open) {
      this.keys.clear();
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      }
    } else {
      this.talkingNpcId = null;
    }
  }

  public setTalkingNpcId(npcId: string | null) {
    this.talkingNpcId = npcId;
  }

  public setStudentIdentity(name: string, house: HogwartsHouse) {
    this.hudState.playerName = name;
    this.hudState.house = house;
    this.player.setHouseColors(this.mats, house);
    this.emitHud();
  }

  public adjustHousePoints(delta: number, reason?: string) {
    if (delta === 0) return;
    this.hudState.housePoints = Math.max(0, this.hudState.housePoints + delta);
    if (reason) {
      this.showToast(`${delta > 0 ? `+${delta}` : delta} House Points · ${reason}`);
    }
    this.emitHud();
  }

  public selectSpell(spell: SpellId) {
    this.hudState.selectedSpell = spell;
    if (spell === 'lumos') {
      const next = !this.player.isLumosActive;
      this.player.setLumos(next);
      this.hudState.isLumosActive = next;
      wizardingAudio.playSpell('lumos');
      this.showToast(next ? 'Lumos Maxima — Wand illuminated' : 'Nox — Wand extinguished');
    }
    this.emitHud();
  }

  public toggleBroomstick() {
    if (
      !this.player.isFlying &&
      (querySecretTunnel(this.player.position.x, this.player.position.z, this.player.position.y).inside ||
        isInsideChamber(this.player.position.x, this.player.position.z, this.player.position.y))
    ) {
      this.showToast('Subterranean cavern too low to mount a broomstick.');
      this.emitHud();
      return;
    }
    this.player.isFlying = !this.player.isFlying;
    this.hudState.isFlying = this.player.isFlying;
    wizardingAudio.playBroomToggle(this.player.isFlying);
    if (this.player.isFlying) {
      this.player.position.y += 1.6;
      this.player.isGrounded = false;
      this.showToast('Mounted Firebolt Broomstick · Space Ascend · C Descend');
    } else {
      this.showToast('Dismounted Broomstick');
    }
    this.emitHud();
  }

  public fastTravel(landmarkId: string) {
    const lm = LANDMARKS.find((l) => l.id === landmarkId);
    if (!lm) return;
    this.tunnelTransition = null;
    const gy = groundHeightAt(lm.position[0], lm.position[2]);
    const spawnY =
      lm.position[1] > 4 || lm.position[1] < -1.0
        ? lm.position[1]
        : Math.max(gy, lm.position[1], WATER_LEVEL + 0.5);
    this.player.position.set(lm.position[0], spawnY, lm.position[2]);
    this.player.velocity.set(0, 0, 0);
    this.player.isGrounded = true;
    this.player.isFlying = false;
    this.hudState.isFlying = false;
    const dx = lm.lookAt[0] - lm.position[0];
    const dz = lm.lookAt[2] - lm.position[2];
    this.cameraYaw = Math.atan2(-dx, -dz);
    this.player.yaw = this.cameraYaw + Math.PI;
    wizardingAudio.playDiscovery();
    this.showToast(`Apparated to ${lm.name}`);
    this.emitHud();
  }

  public callLiftToFloor(floor: CastleFloorNumber) {
    const started = this.world.requestLiftFloor(floor);
    const liftState = this.world.getLiftState();
    if (started) {
      wizardingAudio.playLiftChime(false);
      wizardingAudio.playLiftDoorSound(false);
      this.showToast(`Hogwarts Lift departing for Floor ${floor}F...`);
    } else if (liftState.currentFloor === floor && !liftState.moving) {
      this.showToast(`Hogwarts Lift is already at Floor ${floor}F`);
    }
    this.emitHud();
  }

  public previewCauldronLiquid(colorHex: number) {
    this.world.setMasterCauldronState(colorHex, 2.2);
    this.spellManager.spawnBurst(this.world.getMasterCauldronPos(), colorHex, 10, true);
    wizardingAudio.playImpact(false);
  }

  public brewPotion(recipeId: PotionId): boolean {
    const recipe = POTION_RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return false;
    for (const ing of recipe.ingredients) {
      if ((this.hudState.ingredients[ing] ?? 0) < 1) {
        this.showToast('Missing required ingredients for this brew.');
        this.emitHud();
        return false;
      }
    }
    for (const ing of recipe.ingredients) {
      this.hudState.ingredients[ing] = Math.max(0, (this.hudState.ingredients[ing] ?? 0) - 1);
    }
    this.hudState.potions[recipeId] = (this.hudState.potions[recipeId] ?? 0) + 1;
    const bonusPts = this.hudState.activeBuffs.felixSeconds > 0 ? 23 : 15;
    this.hudState.housePoints += bonusPts;

    this.player.triggerStirAnimation(1.8);
    this.world.setMasterCauldronState(recipe.liquidHex, 3.0);
    this.spellManager.spawnBurst(this.world.getMasterCauldronPos(), recipe.liquidHex, 28, true);
    wizardingAudio.playDiscovery();

    const msg = `Brewed ${recipe.name}! (+${bonusPts} House Points)`;
    this.showToast(msg);
    this.callbacks.onRecentAction(msg);
    this.emitHud();
    return true;
  }

  public usePotion(potionId: PotionId): boolean {
    if ((this.hudState.potions[potionId] ?? 0) <= 0) {
      const def = POTION_RECIPES.find((r) => r.id === potionId);
      this.showToast(`No ${def?.name ?? 'potion'} remaining — brew more in the Potions Dungeon.`);
      this.emitHud();
      return false;
    }

    this.hudState.potions[potionId] -= 1;
    wizardingAudio.playDiscovery();

    if (potionId === 'wiggenweld') {
      this.hudState.health = Math.min(this.hudState.maxHealth, this.hudState.health + 50);
      this.showToast('Drank Wiggenweld Potion · +50 Health restored');
    } else if (potionId === 'felix_felicis') {
      this.hudState.activeBuffs.felixSeconds = 25;
      this.player.setFelixAura(true);
      this.showToast('Drank Felix Felicis · Golden Luck active (25s)');
    } else if (potionId === 'invisibility') {
      this.hudState.activeBuffs.invisibilitySeconds = 20;
      this.player.setInvisibility(true);
      this.showToast('Drank Invisibility Draught · Stealth Cloak active (20s)');
    }
    this.emitHud();
    return true;
  }

  public upgradeWand(): boolean {
    if (this.hudState.wandLevel >= 3) return false;
    const cost = this.hudState.wandLevel === 1 ? 40 : 75;
    if (this.hudState.housePoints < cost) {
      this.showToast(`Need ${cost} House Points to upgrade wand.`);
      this.emitHud();
      return false;
    }
    this.hudState.housePoints -= cost;
    this.hudState.wandLevel += 1;
    wizardingAudio.playDiscovery();
    const msg = `Upgraded Wand Core to Tier ${this.hudState.wandLevel}!`;
    this.showToast(msg);
    this.callbacks.onRecentAction(msg);
    this.emitHud();
    return true;
  }

  public craftGear(gearId: CraftGearId): boolean {
    if (this.hudState.craftedGear.includes(gearId)) return false;
    const def = CRAFT_GEAR.find((g) => g.id === gearId);
    if (!def) return false;
    if (this.hudState.housePoints < def.costPoints) {
      this.showToast(`Need ${def.costPoints} House Points to enchant ${def.name}.`);
      this.emitHud();
      return false;
    }
    this.hudState.housePoints -= def.costPoints;
    this.hudState.craftedGear.push(gearId);
    if (gearId === 'shield_cloak') {
      this.hudState.maxHealth += 40;
      this.hudState.health = Math.min(this.hudState.maxHealth, this.hudState.health + 40);
    }
    wizardingAudio.playDiscovery();
    const msg = `Enchanted ${def.name} (${def.bonusLabel})`;
    this.showToast(msg);
    this.callbacks.onRecentAction(msg);
    this.emitHud();
    return true;
  }

  public performSpellCast() {
    if (this.spellCooldown > 0) return;
    const spell = this.hudState.selectedSpell;
    const def = SPELLS.find((s) => s.id === spell) ?? SPELLS[0];

    if (spell === 'lumos') {
      const next = !this.player.isLumosActive;
      this.player.setLumos(next);
      this.hudState.isLumosActive = next;
      wizardingAudio.playSpell('lumos');
      this.spellCooldown = def.cooldown;
      this.emitHud();
      return;
    }

    const focusCost = Math.max(0, def.focusCost - (this.hudState.wandLevel - 1) * 2);
    if (this.hudState.focus < focusCost) {
      this.showToast('Magical Focus recharging...');
      return;
    }

    this.hudState.focus = Math.max(0, this.hudState.focus - focusCost);
    this.spellCooldown = def.cooldown;

    // Orient player along camera aim
    this.player.yaw = this.cameraYaw + Math.PI;
    this.player.triggerCastAnimation();
    wizardingAudio.playSpell(spell);

    this.player.getWandWorldPosition(_castOrigin);
    this.camera.getWorldDirection(_castDir);
    // Slightly angle forward if aiming downward into ground
    _castDir.y = Math.max(-0.35, _castDir.y);
    _castDir.normalize();

    const powerScale =
      1 +
      (this.hudState.wandLevel - 1) * 0.28 +
      (this.hudState.activeBuffs.felixSeconds > 0 ? 0.3 : 0);

    this.spellManager.castSpell(
      spell,
      _castOrigin,
      _castDir,
      this.world.interactives,
      this.handleSpellHit,
      powerScale,
    );
    this.emitHud();
  }

  private handleSpellHit = (ev: {
    spell: SpellId;
    prop: InteractiveProp;
    pointsAwarded: number;
    message: string;
    heavy: boolean;
  }) => {
    let awarded = ev.pointsAwarded;
    if (awarded > 0) {
      if (this.hudState.activeBuffs.felixSeconds > 0) {
        awarded = Math.round(awarded * 1.5);
      }
      this.hudState.housePoints += awarded;
    }
    if (ev.heavy) {
      this.hitstopTimer = 0.045;
      this.shakeTimer = 0.24;
      this.shakeStrength = 0.18;
    }

    let foundIng: IngredientId | null = null;
    if (ev.pointsAwarded > 0) {
      if (ev.prop.kind === 'chest') foundIng = 'phoenix_feather';
      else if (ev.prop.kind === 'wraith') foundIng = 'moonstone';
      else if (ev.prop.kind === 'target') foundIng = 'bicorn_horn';
      else if (ev.prop.kind === 'monolith') foundIng = 'dittany';
      else if (ev.prop.kind === 'brazier') foundIng = 'lacewing';
    }
    let displayMsg = ev.message;
    if (ev.prop.kind === 'basilisk') {
      displayMsg = this.world.onBasiliskSpellHit(ev.spell);
    } else if (foundIng) {
      this.hudState.ingredients[foundIng] = (this.hudState.ingredients[foundIng] ?? 0) + 1;
      const ingName = INGREDIENTS.find((i) => i.id === foundIng)?.name ?? foundIng;
      displayMsg = `${ev.message} · +1 ${ingName}`;
    }

    this.showToast(displayMsg);
    this.callbacks.onRecentAction(displayMsg);

    // Update quest progress
    if (ev.prop.kind === 'brazier' && ev.spell === 'incendio') {
      this.advanceQuest('q-courtyard');
    } else if (
      (ev.prop.kind === 'target' && ev.spell === 'expelliarmus') ||
      (ev.prop.kind === 'monolith' && ev.spell === 'leviosa' && ev.prop.activated)
    ) {
      this.advanceQuest('q-duel');
    } else if (ev.prop.kind === 'wraith' && ev.spell === 'patronum') {
      this.advanceQuest('q-forest');
    }
    this.emitHud();
  };

  private advanceQuest(questId: string) {
    const q = this.hudState.quests.find((item) => item.id === questId);
    if (!q || q.completed) return;
    q.progress = Math.min(q.target, q.progress + 1);
    if (q.progress >= q.target) {
      q.completed = true;
      this.hudState.housePoints += 30;
      wizardingAudio.playDiscovery();
      this.showToast(`Quest Completed: ${q.title} (+30 House Points!)`);
      const nextIdx = this.hudState.quests.findIndex((item) => !item.completed);
      if (nextIdx >= 0) this.hudState.activeQuestIndex = nextIdx;
    }
  }

  private handleInteract() {
    if (this.hudState.nearbyNpcId) {
      this.callbacks.onTalkNpc(this.hudState.nearbyNpcId);
      return;
    }
    const prop = this.nearbyInteractiveProp;
    if (prop) {
      if (prop.kind === 'cauldron') {
        this.callbacks.onOpenBrewing();
        return;
      }
      if (prop.kind === 'enchant_table') {
        this.callbacks.onOpenEnchanting();
        return;
      }
      if (prop.kind === 'plant' && prop.ingredientId) {
        if (prop.activated) {
          const secs = Math.max(1, Math.ceil(prop.cooldownTimer ?? 0));
          this.showToast(`${prop.plantName ?? 'Magical Plant'} is regrowing (${secs}s)...`);
          this.emitHud();
          return;
        }
        prop.activated = true;
        prop.cooldownTimer = 18;
        if (prop.crownMesh) prop.crownMesh.scale.setScalar(0.12);
        this.player.triggerPickAnimation(0.65);
        wizardingAudio.playHerbPick();
        this.spellManager.spawnBurst(prop.position, 0x86efac, 18, true);

        const ingId = prop.ingredientId;
        this.hudState.ingredients[ingId] = (this.hudState.ingredients[ingId] ?? 0) + 1;
        const pts = this.hudState.activeBuffs.felixSeconds > 0 ? 8 : 5;
        this.hudState.housePoints += pts;

        const ingName = INGREDIENTS.find((i) => i.id === ingId)?.name ?? prop.plantName ?? ingId;
        const msg = `Harvested +1 ${ingName} (+${pts} House Points)`;
        this.showToast(msg);
        this.callbacks.onRecentAction(msg);
        this.emitHud();
        return;
      }
      if (prop.kind === 'faucet') {
        prop.activated = !prop.activated;
        wizardingAudio.playWaterSplash(prop.activated);
        this.showToast(
          prop.activated
            ? 'Turned on Washroom Sink Faucet'
            : 'Turned off Washroom Sink Faucet',
        );
        this.emitHud();
        return;
      }
      if (prop.kind === 'stall_door') {
        prop.activated = !prop.activated;
        wizardingAudio.playDoorCreak(prop.activated);
        this.emitHud();
        return;
      }
      if (prop.kind === 'lift_call' && prop.liftFloor) {
        this.callLiftToFloor(prop.liftFloor);
        return;
      }
      if (prop.kind === 'tunnel_portal' && prop.tunnelAction) {
        this.startTunnelTransition(prop.tunnelAction);
        return;
      }
      if (prop.kind === 'parsel_sink') {
        if (!this.world.isWashroomSinkOpen()) {
          this.world.triggerWashroomSnakeSink();
          const msg = 'Spoke Parseltongue — the snake-engraved sink slides open, revealing the Chamber of Secrets!';
          this.showToast(msg);
          this.callbacks.onRecentAction(msg);
          this.emitHud();
        } else if (this.world.getWashroomSinkOpenProgress() >= 0.38) {
          this.startTunnelTransition('chamber_down');
        } else {
          this.showToast('Stone chute opening...');
        }
        return;
      }
      if (prop.kind === 'chamber_portal') {
        this.startTunnelTransition('chamber_up');
        return;
      }
    }
    if (this.hudState.nearbyInteractableLabel) {
      this.callbacks.onInspectLore(this.hudState.nearbyInteractableLabel);
    }
  }

  private startTunnelTransition(action: TunnelActionKind | 'chamber_down' | 'chamber_up') {
    if (this.tunnelTransition) return;
    this.player.isFlying = false;
    this.hudState.isFlying = false;
    this.player.velocity.set(0, 0, 0);

    if (action === 'chamber_down') {
      wizardingAudio.playTunnelTransition(true);
      this.tunnelTransition = {
        action,
        elapsed: 0,
        duration: 1.15,
        fromPos: this.player.position.clone(),
        targetPos: new THREE.Vector3(
          CHAMBER_ENTRY_LANDING.x,
          CHAMBER_ENTRY_LANDING.y,
          CHAMBER_ENTRY_LANDING.z,
        ),
        startYaw: this.cameraYaw,
        targetYaw: CHAMBER_ENTRY_LANDING.yaw,
        toast: 'Slid down into the Chamber of Secrets',
      };
    } else if (action === 'chamber_up') {
      wizardingAudio.playTunnelTransition(false);
      this.tunnelTransition = {
        action,
        elapsed: 0,
        duration: 1.05,
        fromPos: this.player.position.clone(),
        targetPos: new THREE.Vector3(
          WASHROOM_SINK_RETURN_LANDING.x,
          WASHROOM_SINK_RETURN_LANDING.y,
          WASHROOM_SINK_RETURN_LANDING.z,
        ),
        startYaw: this.cameraYaw,
        targetYaw: WASHROOM_SINK_RETURN_LANDING.yaw,
        toast: 'Ascended back to Hogwarts Washroom & Toilets (1F)',
      };
    } else if (action === 'washroom_down') {
      wizardingAudio.playTunnelTransition(true);
      this.tunnelTransition = {
        action,
        elapsed: 0,
        duration: 0.9,
        fromPos: this.player.position.clone(),
        targetPos: new THREE.Vector3(SHAFT_BOTTOM_LANDING.x, SHAFT_BOTTOM_LANDING.y, SHAFT_BOTTOM_LANDING.z),
        startYaw: this.cameraYaw,
        targetYaw: SHAFT_BOTTOM_LANDING.yaw,
        toast: 'Descended into Secret Passage beneath Hogwarts Washroom',
      };
    } else if (action === 'washroom_up') {
      wizardingAudio.playTunnelTransition(false);
      this.tunnelTransition = {
        action,
        elapsed: 0,
        duration: 0.9,
        fromPos: this.player.position.clone(),
        targetPos: new THREE.Vector3(WASHROOM_TOP_LANDING.x, WASHROOM_TOP_LANDING.y, WASHROOM_TOP_LANDING.z),
        startYaw: this.cameraYaw,
        targetYaw: WASHROOM_TOP_LANDING.yaw,
        toast: 'Climbed up to Hogwarts Washroom & Toilets (1F)',
      };
    } else if (action === 'hogsmeade_in') {
      wizardingAudio.playTunnelTransition(true);
      const insideFloorY = resolveSecretPassageFloorY(
        HOGSMEADE_CELLAR_EXIT.x - 4.2,
        HOGSMEADE_CELLAR_EXIT.z,
        -2.0,
        -2.0,
      );
      this.tunnelTransition = {
        action,
        elapsed: 0,
        duration: 0.6,
        fromPos: this.player.position.clone(),
        targetPos: new THREE.Vector3(
          HOGSMEADE_CELLAR_EXIT.x - 4.2,
          insideFloorY,
          HOGSMEADE_CELLAR_EXIT.z,
        ),
        startYaw: this.cameraYaw,
        targetYaw: Math.PI * 0.5,
        toast: 'Descended Honeydukes Secret Cellar toward Hogwarts & Forbidden Forest',
      };
    } else {
      wizardingAudio.playTunnelTransition(true);
      const insideFloorY = resolveSecretPassageFloorY(FOREST_CAVE_MOUTH.x + 4.4, -24.1, -1.5, -1.5);
      this.tunnelTransition = {
        action,
        elapsed: 0,
        duration: 0.55,
        fromPos: this.player.position.clone(),
        targetPos: new THREE.Vector3(FOREST_CAVE_MOUTH.x + 4.4, insideFloorY, -24.1),
        startYaw: this.cameraYaw,
        targetYaw: -Math.PI * 0.5,
        toast: 'Entered Secret Passage toward Hogwarts Washroom & Hogsmeade',
      };
    }
  }

  private showToast(msg: string) {
    this.hudState.recentToast = msg;
    this.toastTimer = 3.6;
  }

  private emitHud() {
    this.callbacks.onHudUpdate({
      ...this.hudState,
      potions: { ...this.hudState.potions },
      ingredients: { ...this.hudState.ingredients },
      activeBuffs: { ...this.hudState.activeBuffs },
      craftedGear: [...this.hudState.craftedGear],
      quests: this.hudState.quests.map((q) => ({ ...q })),
    });
  }

  private tick = () => {
    if (this.disposed) return;

    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);
    const elapsed = this.clock.elapsedTime;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
    } else {
      this.updateSimulation(dt, elapsed);
    }

    if (this.composer && !this.isSoftwareGl) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!sync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateSimulation(dt: number, elapsed: number) {
    this.mats.updateWater(elapsed);
    this.skyMaterial.uniforms.uTime.value = elapsed;
    this.world.update(elapsed, dt, this.player.position);
    const liftState = this.world.getLiftState();
    if (liftState.arrivedFloorThisFrame) {
      wizardingAudio.playLiftChime(true);
      wizardingAudio.playLiftDoorSound(true);
      this.showToast(`Hogwarts Lift arrived at Floor ${liftState.arrivedFloorThisFrame}F`);
    }
    const liftBoxColliders = this.world.getDynamicLiftBoxColliders();
    updateNpcs(this.npcs, elapsed, this.player.position, dt, this.talkingNpcId);
    const myrtleNpc = this.npcs.find((n) => n.profile.id === 'myrtle');
    const ghostDist = myrtleNpc ? myrtleNpc.position.distanceTo(this.player.position) : 999;
    const sameFloorAsWashroom = Math.abs(this.player.position.y - FLOOR_1_Y) < 4.8;
    wizardingAudio.updateGhostWails(
      dt,
      ghostDist,
      sameFloorAsWashroom,
      this.phase === 'playing' && !this.talkingNpcId,
    );
    this.spellManager.update(
      dt,
      this.world.interactives,
      this.handleSpellHit,
      this.world.boxColliders,
    );

    // Smoothly transition subterranean fog toward emerald-teal while inside Chamber of Secrets
    if (this.scene.fog instanceof THREE.FogExp2) {
      const inDeepChamber = this.player.position.y < -11.0;
      const targetColor = inDeepChamber ? _chamberFogColor : _outdoorFogColor;
      const targetDensity = inDeepChamber ? 0.0145 : 0.0049;
      this.scene.fog.color.lerp(targetColor, Math.min(1, dt * 4.5));
      this.scene.fog.density = THREE.MathUtils.damp(this.scene.fog.density, targetDensity, 4.5, dt);
      if (this.scene.background instanceof THREE.Color) {
        this.scene.background.lerp(targetColor, Math.min(1, dt * 4.5));
      }
    }

    // Keep directional moonlight shadow frustum texel-snapped around player for razor-sharp shadows everywhere
    const snapX = Math.round(this.player.position.x / 2) * 2;
    const snapZ = Math.round(this.player.position.z / 2) * 2;
    this.moonKey.target.position.set(snapX, this.player.position.y, snapZ);
    this.moonKey.position.set(snapX + 52, this.player.position.y + 82, snapZ + 44);
    this.moonKey.target.updateMatrixWorld();

    // Subtle firefly & indoor dust mote drift
    this.fireflies.position.set(
      Math.sin(elapsed * 0.28) * 0.85,
      Math.sin(elapsed * 0.72) * 0.42,
      Math.cos(elapsed * 0.24) * 0.85,
    );
    this.castleMotes.position.y = Math.sin(elapsed * 0.45) * 0.25;
    this.castleMotes.position.x = Math.cos(elapsed * 0.22) * 0.3;

    if (this.phase === 'title' || this.phase === 'sorting') {
      // Sweeping atmospheric Title Screen orbit around Hogwarts Castle
      const orbitAngle = elapsed * 0.14;
      const radius = 56;
      this.camera.position.set(
        Math.sin(orbitAngle) * radius,
        19 + Math.sin(elapsed * 0.22) * 3.5,
        14 + Math.cos(orbitAngle) * radius,
      );
      this.camera.lookAt(0, 12, -4);
      return;
    }

    if (this.phase === 'paused') return;

    // Cooldown, Active Potion Buffs & Focus Regen
    if (this.spellCooldown > 0) this.spellCooldown = Math.max(0, this.spellCooldown - dt);
    const hasSignet = this.hudState.craftedGear.includes('arcane_signet');
    this.hudState.focus = Math.min(
      this.hudState.maxFocus,
      this.hudState.focus + dt * (hasSignet ? 18.15 : 11),
    );

    if (this.hudState.activeBuffs.felixSeconds > 0) {
      this.hudState.activeBuffs.felixSeconds = Math.max(0, this.hudState.activeBuffs.felixSeconds - dt);
      if (this.hudState.activeBuffs.felixSeconds === 0) {
        this.player.setFelixAura(false);
        this.showToast('Felix Felicis luck effect wore off.');
      }
    }
    if (this.hudState.activeBuffs.invisibilitySeconds > 0) {
      this.hudState.activeBuffs.invisibilitySeconds = Math.max(
        0,
        this.hudState.activeBuffs.invisibilitySeconds - dt,
      );
      if (this.hudState.activeBuffs.invisibilitySeconds === 0) {
        this.player.setInvisibility(false);
        this.showToast('Invisibility Draught faded.');
      }
    }

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.hudState.recentToast = null;
        this.emitHud();
      }
    }

    // Player Movement (when not typing in AI dialogue)
    let horizSpeed = 0;
    if (this.tunnelTransition) {
      const tr = this.tunnelTransition;
      tr.elapsed = Math.min(tr.duration, tr.elapsed + dt);
      const u = tr.elapsed / tr.duration;
      horizSpeed = 3.2;

      if (tr.action === 'chamber_down') {
        if (u < 0.22) {
          const k = THREE.MathUtils.smoothstep(u / 0.22, 0, 1);
          this.player.position.lerpVectors(
            tr.fromPos,
            _camTarget.set(CHAMBER_CHUTE_HOLE.x, FLOOR_1_Y + 0.15, CHAMBER_CHUTE_HOLE.z),
            k,
          );
        } else if (u < 0.78) {
          const k = THREE.MathUtils.smoothstep((u - 0.22) / 0.56, 0, 1);
          this.player.position.set(
            THREE.MathUtils.lerp(CHAMBER_CHUTE_HOLE.x, CHAMBER_ENTRY_LANDING.x, k),
            THREE.MathUtils.lerp(FLOOR_1_Y + 0.15, CHAMBER_FLOOR_Y + 0.6, k),
            THREE.MathUtils.lerp(CHAMBER_CHUTE_HOLE.z, CHAMBER_ENTRY_LANDING.z + 2.2, k),
          );
        } else {
          const k = THREE.MathUtils.smoothstep((u - 0.78) / 0.22, 0, 1);
          this.player.position.lerpVectors(
            _camTarget.set(CHAMBER_ENTRY_LANDING.x, CHAMBER_FLOOR_Y + 0.6, CHAMBER_ENTRY_LANDING.z + 2.2),
            tr.targetPos,
            k,
          );
        }
      } else if (tr.action === 'chamber_up') {
        if (u < 0.22) {
          const k = THREE.MathUtils.smoothstep(u / 0.22, 0, 1);
          this.player.position.lerpVectors(
            tr.fromPos,
            _camTarget.set(0, CHAMBER_FLOOR_Y + 1.2, -33.4),
            k,
          );
        } else if (u < 0.78) {
          const k = THREE.MathUtils.smoothstep((u - 0.22) / 0.56, 0, 1);
          this.player.position.set(
            THREE.MathUtils.lerp(0, CHAMBER_CHUTE_HOLE.x, k),
            THREE.MathUtils.lerp(CHAMBER_FLOOR_Y + 1.2, FLOOR_1_Y + 0.2, k),
            THREE.MathUtils.lerp(-33.4, CHAMBER_CHUTE_HOLE.z, k),
          );
        } else {
          const k = THREE.MathUtils.smoothstep((u - 0.78) / 0.22, 0, 1);
          this.player.position.lerpVectors(
            _camTarget.set(CHAMBER_CHUTE_HOLE.x, FLOOR_1_Y + 0.2, CHAMBER_CHUTE_HOLE.z),
            tr.targetPos,
            k,
          );
        }
      } else if (tr.action === 'washroom_down') {
        if (u < 0.24) {
          const k = THREE.MathUtils.smoothstep(u / 0.24, 0, 1);
          this.player.position.lerpVectors(
            tr.fromPos,
            _camTarget.set(WASHROOM_HOLE.centerX, FLOOR_1_Y + 0.12, WASHROOM_HOLE.centerZ),
            k,
          );
        } else if (u < 0.8) {
          const k = THREE.MathUtils.smoothstep((u - 0.24) / 0.56, 0, 1);
          this.player.position.set(
            WASHROOM_HOLE.centerX,
            THREE.MathUtils.lerp(FLOOR_1_Y + 0.12, TUNNEL_FLOOR_Y, k),
            WASHROOM_HOLE.centerZ,
          );
        } else {
          const k = THREE.MathUtils.smoothstep((u - 0.8) / 0.2, 0, 1);
          this.player.position.lerpVectors(
            _camTarget.set(WASHROOM_HOLE.centerX, TUNNEL_FLOOR_Y, WASHROOM_HOLE.centerZ),
            tr.targetPos,
            k,
          );
        }
      } else if (tr.action === 'washroom_up') {
        if (u < 0.2) {
          const k = THREE.MathUtils.smoothstep(u / 0.2, 0, 1);
          this.player.position.lerpVectors(
            tr.fromPos,
            _camTarget.set(WASHROOM_HOLE.centerX, TUNNEL_FLOOR_Y, WASHROOM_HOLE.centerZ),
            k,
          );
        } else if (u < 0.78) {
          const k = THREE.MathUtils.smoothstep((u - 0.2) / 0.58, 0, 1);
          this.player.position.set(
            WASHROOM_HOLE.centerX,
            THREE.MathUtils.lerp(TUNNEL_FLOOR_Y, FLOOR_1_Y + 0.25, k),
            WASHROOM_HOLE.centerZ,
          );
        } else {
          const k = THREE.MathUtils.smoothstep((u - 0.78) / 0.22, 0, 1);
          this.player.position.lerpVectors(
            _camTarget.set(WASHROOM_HOLE.centerX, FLOOR_1_Y + 0.25, WASHROOM_HOLE.centerZ),
            tr.targetPos,
            k,
          );
        }
      } else {
        const k = THREE.MathUtils.smoothstep(u, 0, 1);
        this.player.position.lerpVectors(tr.fromPos, tr.targetPos, k);
      }

      let yawDiff = tr.targetYaw - tr.startYaw;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      this.cameraYaw = tr.startYaw + yawDiff * THREE.MathUtils.smoothstep(u, 0, 1);
      this.player.yaw = this.cameraYaw + Math.PI;
      this.player.velocity.set(0, 0, 0);
      this.player.isGrounded = true;

      if (tr.elapsed >= tr.duration) {
        this.player.position.copy(tr.targetPos);
        this.showToast(tr.toast);
        this.tunnelTransition = null;
        this.emitHud();
      }
    } else if (!this.dialogueOpen) {
      _forward.set(-Math.sin(this.cameraYaw), 0, -Math.cos(this.cameraYaw)).normalize();
      _right.set(Math.cos(this.cameraYaw), 0, -Math.sin(this.cameraYaw)).normalize();

      let moveZ = 0;
      let moveX = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveZ += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveZ -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;

      const sprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
      const speedMult = this.hudState.craftedGear.includes('seekers_charm') ? 1.22 : 1.0;
      const baseSpeed =
        (this.player.isFlying ? (sprinting ? 28 : 18) : sprinting ? 12.5 : 7.5) * speedMult;

      const desiredVelX = (_forward.x * moveZ + _right.x * moveX) * baseSpeed;
      const desiredVelZ = (_forward.z * moveZ + _right.z * moveX) * baseSpeed;

      this.player.velocity.x = THREE.MathUtils.damp(this.player.velocity.x, desiredVelX, 10, dt);
      this.player.velocity.z = THREE.MathUtils.damp(this.player.velocity.z, desiredVelZ, 10, dt);

      horizSpeed = Math.hypot(this.player.velocity.x, this.player.velocity.z);
      if (horizSpeed > 0.35) {
        const targetYaw = Math.atan2(this.player.velocity.x, this.player.velocity.z);
        let diff = targetYaw - this.player.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.player.yaw += diff * Math.min(1, dt * 11);
      }

      if (this.player.isFlying) {
        let vy = 0;
        if (this.keys.has('Space')) vy += 11;
        if (this.keys.has('KeyC') || this.keys.has('ControlLeft')) vy -= 11;
        this.player.velocity.y = THREE.MathUtils.damp(this.player.velocity.y, vy, 7, dt);
      } else {
        if (this.keys.has('Space') && this.player.isGrounded) {
          this.player.velocity.y = 8.4;
          this.player.isGrounded = false;
        }
        this.player.velocity.y -= 21 * dt;
      }

      this.player.position.x += this.player.velocity.x * dt;
      this.player.position.y += this.player.velocity.y * dt;
      this.player.position.z += this.player.velocity.z * dt;

      // World boundary clamp
      const radial = Math.hypot(this.player.position.x, this.player.position.z);
      if (radial > WORLD_RADIUS - 14) {
        const scale = (WORLD_RADIUS - 14) / radial;
        this.player.position.x *= scale;
        this.player.position.z *= scale;
      }

      // Keep player riding smoothly inside Hogwarts Lift cabin during vertical transit
      const ridingLiftCabin =
        !this.player.isFlying &&
        isInsideLiftCabinFootprint(this.player.position.x, this.player.position.z) &&
        Math.abs(this.player.position.y - liftState.cabinY) < 2.35;
      if (ridingLiftCabin && liftState.cabinDeltaY !== 0) {
        this.player.position.y += liftState.cabinDeltaY;
      }

      // Multi-floor building, prop, lift shaft & castle wall colliders (2 iterations for smooth corners)
      if (!this.player.isFlying || this.player.position.y < 38) {
        const playerRad = 0.48;
        const resolveBoxList = (boxes: typeof this.world.boxColliders) => {
          const py = this.player.position.y;
          for (const box of boxes) {
            if (py + 1.55 <= box.minY || py >= box.maxY - 0.14) continue;
            const closestX = THREE.MathUtils.clamp(this.player.position.x, box.minX, box.maxX);
            const closestZ = THREE.MathUtils.clamp(this.player.position.z, box.minZ, box.maxZ);
            const dx = this.player.position.x - closestX;
            const dz = this.player.position.z - closestZ;
            const distSq = dx * dx + dz * dz;
            if (distSq < playerRad * playerRad) {
              if (distSq > 1e-6) {
                const dist = Math.sqrt(distSq);
                const push = playerRad - dist;
                this.player.position.x += (dx / dist) * push;
                this.player.position.z += (dz / dist) * push;
              } else {
                const dl = Math.abs(this.player.position.x - box.minX);
                const dr = Math.abs(box.maxX - this.player.position.x);
                const dtz = Math.abs(this.player.position.z - box.minZ);
                const db = Math.abs(box.maxZ - this.player.position.z);
                const m = Math.min(dl, dr, dtz, db);
                if (m === dl) this.player.position.x = box.minX - playerRad;
                else if (m === dr) this.player.position.x = box.maxX + playerRad;
                else if (m === dtz) this.player.position.z = box.minZ - playerRad;
                else this.player.position.z = box.maxZ + playerRad;
              }
            }
          }
        };

        for (let iter = 0; iter < 2; iter++) {
          const py = this.player.position.y;
          for (const col of this.world.colliders) {
            if (col.minY === undefined && py < -1.0) continue;
            if (col.minY !== undefined && py < col.minY - 1.5) continue;
            if (col.maxY !== undefined && py > col.maxY) continue;
            const dx = this.player.position.x - col.x;
            const dz = this.player.position.z - col.z;
            const dist = Math.hypot(dx, dz);
            const minDist = col.radius + 0.52;
            if (dist < minDist && dist > 0.001) {
              this.player.position.x = col.x + (dx / dist) * minDist;
              this.player.position.z = col.z + (dz / dist) * minDist;
            }
          }

          resolveBoxList(this.world.boxColliders);
          resolveBoxList(liftBoxColliders);
        }
      }

      if (!this.player.isFlying) {
        clampPlayerInTunnel(this.player.position);
        clampPlayerInChamber(this.player.position);
      }

      if (ridingLiftCabin && (liftState.moving || liftState.doorOpenAmount < 0.72)) {
        this.player.position.x = THREE.MathUtils.clamp(
          this.player.position.x,
          LIFT_SHAFT.minX + 0.58,
          LIFT_SHAFT.maxX - 0.58,
        );
        this.player.position.z = THREE.MathUtils.clamp(
          this.player.position.z,
          LIFT_SHAFT.minZ + 0.58,
          LIFT_SHAFT.maxZ - 0.52,
        );
      }

      // Multi-floor slab, stair ramp, lift cabin, underground tunnel, Chamber of Secrets & ground clamping
      const terrainY = Math.max(
        groundHeightAt(this.player.position.x, this.player.position.z),
        WATER_LEVEL + 0.25,
      );
      const castleFloorY = resolveCastleSurfaceY(
        this.player.position.x,
        this.player.position.z,
        this.player.position.y,
        terrainY,
        liftState.cabinY,
      );
      const tunnelFloorY = resolveSecretPassageFloorY(
        this.player.position.x,
        this.player.position.z,
        this.player.position.y,
        castleFloorY,
      );
      const floorY = resolveChamberFloorY(
        this.player.position.x,
        this.player.position.z,
        this.player.position.y,
        tunnelFloorY,
      );
      if (!this.player.isFlying) {
        if (ridingLiftCabin && liftState.moving) {
          this.player.position.y = liftState.cabinY;
          this.player.velocity.y = 0;
          this.player.isGrounded = true;
        } else if (this.player.position.y <= floorY) {
          this.player.position.y = floorY;
          this.player.velocity.y = 0;
          this.player.isGrounded = true;
        } else if (
          this.player.isGrounded &&
          this.player.velocity.y <= 0 &&
          this.player.position.y - floorY < 0.72
        ) {
          this.player.position.y = floorY;
          this.player.velocity.y = 0;
        } else {
          this.player.isGrounded = false;
        }
      } else {
        if (this.player.position.y <= floorY) {
          this.player.position.y = floorY;
          this.player.velocity.y = 0;
        } else if (this.player.position.y > 72) {
          this.player.position.y = 72;
        }
      }
    }

    this.player.updateVisuals(dt, horizSpeed, elapsed);

    const activeNpc = this.talkingNpcId
      ? this.npcs.find((n) => n.profile.id === this.talkingNpcId) ?? null
      : null;

    if (activeNpc) {
      // Face-to-face close-up dialogue camera framing on the speaking professor/friend
      const npcEyeHeight = activeNpc.profile.id === 'hagrid' ? 2.45 : 1.85;
      const toPlayerX = this.player.position.x - activeNpc.position.x;
      const toPlayerZ = this.player.position.z - activeNpc.position.z;
      const dist = Math.hypot(toPlayerX, toPlayerZ) || 1;
      const nx = toPlayerX / dist;
      const nz = toPlayerZ / dist;
      const sideX = -nz;
      const sideZ = nx;

      // Turn player toward NPC during conversation
      const faceNpcYaw = Math.atan2(-nx, -nz);
      this.player.yaw = faceNpcYaw;

      _camTarget.set(
        activeNpc.position.x,
        activeNpc.position.y + npcEyeHeight - 0.12,
        activeNpc.position.z,
      );
      _camDesired.set(
        activeNpc.position.x + nx * 2.55 + sideX * 0.42,
        activeNpc.position.y + npcEyeHeight + 0.08,
        activeNpc.position.z + nz * 2.55 + sideZ * 0.42,
      );

      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camDesired.x, 9, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camDesired.y, 9, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camDesired.z, 9, dt);
      this.camera.lookAt(_camTarget);

      // Subtle warm portrait key light off-axis so facial features, eyes & wool lapels pop
      this.portraitKeyLight.position.set(
        activeNpc.position.x + nx * 1.85 - sideX * 1.15,
        activeNpc.position.y + npcEyeHeight + 0.35,
        activeNpc.position.z + nz * 1.85 - sideZ * 1.15,
      );
      this.portraitKeyLight.intensity = THREE.MathUtils.damp(this.portraitKeyLight.intensity, 3.2, 8, dt);
    } else {
      this.portraitKeyLight.intensity = THREE.MathUtils.damp(this.portraitKeyLight.intensity, 0, 8, dt);
      // Smooth multi-floor third-person follow camera with castle & underground tunnel collision ray-marching
      const px = this.player.position.x;
      const py = this.player.position.y;
      const pz = this.player.position.z;
      const inChamber = !this.player.isFlying && isInsideChamber(px, pz, py);
      const inTunnel = !this.player.isFlying && !inChamber && querySecretTunnel(px, pz, py).inside;
      const castleLoc = !this.player.isFlying && !inTunnel && !inChamber ? getCastleLocationName(px, pz, py) : null;
      const insideCastleRoom = castleLoc !== null;
      const isTightSpace =
        insideCastleRoom &&
        (castleLoc.includes('Staircase') ||
          castleLoc.includes('Corridor') ||
          castleLoc.includes('Gallery') ||
          castleLoc.includes('Lift'));
      const effectiveDist = inTunnel
        ? Math.min(this.cameraDist, 3.05)
        : inChamber
          ? Math.min(this.cameraDist, 6.8)
          : isTightSpace
            ? Math.min(this.cameraDist, 3.65)
            : insideCastleRoom
              ? Math.min(this.cameraDist, 4.75)
              : this.cameraDist;
      const effectivePitch = inTunnel
        ? THREE.MathUtils.clamp(this.cameraPitch, -0.18, 0.36)
        : inChamber
          ? THREE.MathUtils.clamp(this.cameraPitch, -0.28, 0.58)
          : insideCastleRoom
            ? THREE.MathUtils.clamp(this.cameraPitch, -0.25, 0.52)
            : this.cameraPitch;

      _camTarget.set(px, py + 1.85, pz);
      const horizCam = Math.cos(effectivePitch) * effectiveDist;
      const vertCam = Math.sin(effectivePitch) * effectiveDist;
      const desiredX = _camTarget.x + Math.sin(this.cameraYaw) * horizCam;
      const desiredZ = _camTarget.z + Math.cos(this.cameraYaw) * horizCam;
      const camTerrainY = groundHeightAt(desiredX, desiredZ);
      const camCastleY = resolveCastleSurfaceY(desiredX, desiredZ, py, camTerrainY, liftState.cabinY);
      const camTunnelY = resolveSecretPassageFloorY(desiredX, desiredZ, py, camCastleY);
      const camFloorY = resolveChamberFloorY(desiredX, desiredZ, py, camTunnelY);
      _camDesired.set(
        desiredX,
        Math.max(camFloorY + 0.65, _camTarget.y + vertCam),
        desiredZ,
      );

      if (inChamber) {
        clampCameraInChamber(_camTarget, _camDesired, _camDesired);
      } else if (inTunnel) {
        clampCameraInTunnel(_camTarget, _camDesired, py, _camDesired);
      } else if (insideCastleRoom) {
        clampCameraInsideCastle(_camTarget, _camDesired, this.world.boxColliders, py, _camDesired);
      }

      if (this.shakeTimer > 0) {
        this.shakeTimer = Math.max(0, this.shakeTimer - dt);
        _camDesired.x += (Math.random() - 0.5) * this.shakeStrength;
        _camDesired.y += (Math.random() - 0.5) * this.shakeStrength;
      }

      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camDesired.x, 12, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camDesired.y, 12, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camDesired.z, 12, dt);
      this.camera.lookAt(_camTarget);
    }

    // Proximity check for NPCs, Runestones, and Landmarks
    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.14) {
      this.hudSyncTimer = 0;
      const loc = getLocationName(
        this.player.position.x,
        this.player.position.z,
        this.player.position.y,
      );
      this.hudState.currentLocation = loc;
      this.hudState.inLiftCabin =
        !this.player.isFlying &&
        isInsideLiftCabinFootprint(this.player.position.x, this.player.position.z) &&
        Math.abs(this.player.position.y - liftState.cabinY) < 2.5;
      this.hudState.liftCurrentFloor = liftState.currentFloor;
      this.hudState.liftTargetFloor = liftState.targetFloor;
      this.hudState.liftMoving = liftState.moving;
      this.hudState.liftDoorsOpen = liftState.doorsOpen;

      // Landmark discovery (floor-aware vertical tolerance)
      for (const lm of LANDMARKS) {
        if (
          !this.hudState.discoveredLandmarks.includes(lm.id) &&
          Math.hypot(this.player.position.x - lm.position[0], this.player.position.z - lm.position[2]) < 14 &&
          Math.abs(this.player.position.y - lm.position[1]) < 3.8
        ) {
          this.hudState.discoveredLandmarks.push(lm.id);
          this.hudState.housePoints += 10;
          wizardingAudio.playDiscovery();
          this.showToast(`Discovered ${lm.name} (+10 House Points)`);
        }
      }

      // Nearest NPC within 4.5m
      let nearestNpc: WorldNpc | null = null;
      let nearestDist = 4.6;
      for (const npc of this.npcs) {
        const d = npc.position.distanceTo(this.player.position);
        if (d < nearestDist) {
          nearestDist = d;
          nearestNpc = npc;
        }
      }

      if (nearestNpc) {
        this.hudState.nearbyNpcId = nearestNpc.profile.id;
        this.hudState.nearbyInteractableLabel = null;
        this.hudState.nearbyInteractableKind = null;
        this.nearbyInteractiveProp = null;
        this.hudState.nearbyPrompt =
          nearestNpc.profile.id === 'myrtle'
            ? `[E] Speak to Ghost · ${nearestNpc.profile.name}`
            : `[E] Speak with ${nearestNpc.profile.name}`;
      } else {
        this.hudState.nearbyNpcId = null;
        let hint: string | null = null;
        let loreTitle: string | null = null;
        let propKind: PlayerHudState['nearbyInteractableKind'] = null;
        let chosenProp: InteractiveProp | null = null;
        let bestDist = 5.5;
        for (const prop of this.world.interactives) {
          const d = prop.position.distanceTo(this.player.position);
          const maxRange =
            prop.kind === 'basilisk'
              ? 12.5
              : prop.kind === 'plant' ||
                  prop.kind === 'faucet' ||
                  prop.kind === 'stall_door' ||
                  prop.kind === 'lift_call' ||
                  prop.kind === 'tunnel_portal' ||
                  prop.kind === 'parsel_sink' ||
                  prop.kind === 'chamber_portal'
                ? Math.max(2.9, prop.radius)
                : bestDist;
          if (d < (prop.kind === 'basilisk' && !chosenProp ? maxRange : bestDist) && d < maxRange) {
            if (prop.kind === 'parsel_sink') {
              bestDist = d;
              loreTitle = prop.label;
              propKind = 'parsel_sink';
              chosenProp = prop;
              if (!this.world.isWashroomSinkOpen()) {
                hint = '[E] Speak Parseltongue / Open Chamber';
              } else if (this.world.getWashroomSinkOpenProgress() < 0.38) {
                hint = 'Snake Sink sliding open...';
              } else {
                hint = '[E] Descend into Chamber of Secrets';
              }
            } else if (prop.kind === 'chamber_portal') {
              bestDist = d;
              loreTitle = prop.label;
              propKind = 'chamber_portal';
              chosenProp = prop;
              hint = '[E] Return to Hogwarts Washroom (1F)';
            } else if (prop.kind === 'basilisk') {
              loreTitle = prop.label;
              propKind = 'basilisk';
              chosenProp = null;
              hint = 'Giant Basilisk of Slytherin · Cast [4] Expelliarmus or [2] Incendio!';
            } else if (prop.kind === 'cauldron') {
              bestDist = d;
              loreTitle = prop.label;
              propKind = 'cauldron';
              chosenProp = prop;
              hint = '[E] Brew Potions at Master Cauldron';
            } else if (prop.kind === 'enchant_table') {
              bestDist = d;
              loreTitle = prop.label;
              propKind = 'enchant_table';
              chosenProp = prop;
              hint = '[E] Open Enchanting & Artifact Table';
            } else if (prop.kind === 'plant') {
              bestDist = d;
              loreTitle = prop.plantName ?? prop.label;
              propKind = 'plant';
              chosenProp = prop;
              hint = prop.activated
                ? `${prop.plantName ?? 'Magical Plant'} (Regrowing ${Math.max(1, Math.ceil(prop.cooldownTimer ?? 0))}s)`
                : `[E] Pick ${prop.plantName ?? 'Magical Plant'}`;
            } else if (prop.kind === 'faucet') {
              bestDist = d;
              loreTitle = prop.label;
              propKind = 'faucet';
              chosenProp = prop;
              hint = prop.activated ? '[E] Turn Off Sink Faucet' : '[E] Turn On Sink Faucet';
            } else if (prop.kind === 'stall_door') {
              bestDist = d;
              loreTitle = prop.label;
              propKind = 'stall_door';
              chosenProp = prop;
              hint = prop.activated ? '[E] Close Stall Door' : '[E] Open Stall Door';
            } else if (prop.kind === 'lift_call' && prop.liftFloor) {
              bestDist = d;
              loreTitle = prop.label;
              propKind = 'lift_call';
              chosenProp = prop;
              if (liftState.targetFloor === prop.liftFloor && liftState.moving) {
                hint = `Hogwarts Lift arriving at Floor ${prop.liftFloor}F...`;
              } else if (liftState.currentFloor === prop.liftFloor && liftState.doorsOpen) {
                hint = `Lift Doors Open (${prop.liftFloor}F) — Step Inside Cabin`;
              } else {
                hint = `[E] Call Hogwarts Lift to Floor ${prop.liftFloor}F`;
              }
            } else if (prop.kind === 'tunnel_portal' && prop.tunnelAction) {
              bestDist = d;
              loreTitle = prop.label;
              propKind = 'tunnel_portal';
              chosenProp = prop;
              if (prop.tunnelAction === 'washroom_down') {
                hint = '[E] Enter Secret Tunnel (to Forbidden Forest & Hogsmeade)';
              } else if (prop.tunnelAction === 'washroom_up') {
                hint = '[E] Climb Iron Ladder to Hogwarts Washroom (1F)';
              } else if (prop.tunnelAction === 'hogsmeade_in') {
                hint = '[E] Enter Secret Cellar Passage to Hogwarts & Forbidden Forest (or Walk Inside)';
              } else {
                hint = '[E] Enter Secret Tunnel to Hogwarts & Hogsmeade (or Walk Inside)';
              }
            } else if (prop.kind === 'runestone') {
              bestDist = d;
              loreTitle = prop.label;
              propKind = 'runestone';
              chosenProp = prop;
              hint = `[E] Inspect ${prop.label}`;
            } else if (!prop.activated) {
              bestDist = d;
              loreTitle = null;
              propKind = null;
              chosenProp = null;
              hint = prop.label;
            }
          }
        }
        this.nearbyInteractiveProp = chosenProp;
        this.hudState.nearbyInteractableLabel = loreTitle;
        this.hudState.nearbyInteractableKind = propKind;
        this.hudState.nearbyPrompt = this.hudState.inLiftCabin
          ? liftState.moving
            ? `Hogwarts Lift ascending/descending to Floor ${liftState.targetFloor}F...`
            : hint ?? 'Inside Hogwarts Lift · Press [1]–[5] or click a floor below'
          : hint;
      }

      this.emitHud();
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('mousemove', this.handleMouseMove);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('mousedown', this.handleMouseDown);
    canvas.removeEventListener('contextmenu', this.handleContextMenu);
    canvas.removeEventListener('wheel', this.handleWheel);
    canvas.removeEventListener('webglcontextlost', this.handleContextLost);

    this.mats.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
