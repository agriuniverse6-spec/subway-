import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CHARACTERS } from '../data/characters';
import {
  ActivePowerUpState,
  CharacterConfig,
  CharacterId,
  GameHudSnapshot,
  GamePhase,
  GraphicsQuality,
  PowerUpType,
  UpgradeLevels,
} from '../types/game';
import { soundEngine } from './audio';
import {
  animateRunnerRig,
  createBarrierGroup,
  createChaserGuard,
  createCoinMesh,
  createPowerUpGroup,
  createRunnerCharacter,
  createTrainCarGroup,
  RunnerAnimState,
  RunnerRig,
} from './models';
import { createProceduralTextures, ProceduralTextureSet } from './textures';

const LANE_X = [-3.1, 0, 3.1] as const;
const TRACK_SEG_LENGTH = 32;
const TRACK_SEG_COUNT = 7;
const TRAIN_LENGTH = 13.0;
const TRAIN_ROOF_Y = 3.32;
const RAMP_LENGTH = 6.2;

interface ActiveObstacle {
  id: number;
  kind: 'train' | 'low' | 'high' | 'wall';
  lane: number;
  z: number;
  length: number;
  hasRamp: boolean;
  isMoving: boolean;
  moveSpeed: number;
  mesh: THREE.Group;
  shattered: boolean;
}

interface ActiveCoin {
  id: number;
  lane: number;
  x: number;
  y: number;
  z: number;
  mesh: THREE.Mesh;
  collected: boolean;
  magnetized: boolean;
}

interface ActivePowerUpItem {
  id: number;
  type: PowerUpType;
  lane: number;
  y: number;
  z: number;
  mesh: THREE.Group;
  collected: boolean;
}

interface BurstParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

// Pre-allocated scratch math helpers (Zero GC in render loop)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();

export interface MetroEngineCallbacks {
  onHudUpdate: (snapshot: GameHudSnapshot) => void;
  onRunEnd: (result: {
    score: number;
    distance: number;
    coinsEarned: number;
    hoverboardsRemaining: number;
  }) => void;
}

export class MetroEngine {
  private container: HTMLElement;
  private callbacks: MetroEngineCallbacks;

  private isSoftwareGl: boolean;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private textures!: ProceduralTextureSet;
  private quality: GraphicsQuality = 'ultra';

  private frameId = 0;
  private destroyed = false;
  private lastTimestamp = 0;
  private elapsedTime = 0;

  // Lighting
  private sunLight!: THREE.DirectionalLight;

  // World Track & Skyline Segments
  private trackSegments: THREE.Group[] = [];

  // Player & Chaser
  private characterConfig: CharacterConfig = CHARACTERS[0];
  private runnerRig!: RunnerRig;
  private chaserGroup!: THREE.Group;
  private runnerAnimState: RunnerAnimState = {
    mode: 'menu',
    runCycle: 0,
    laneLean: 0,
    heightOffset: 0,
    abilityActive: false,
    shieldActive: false,
    ghostMode: false,
  };

  // Shared Collectible Geometries & Materials
  private coinGeo!: THREE.BufferGeometry;
  private coinMat!: THREE.MeshStandardMaterial;
  private particleGeo!: THREE.BufferGeometry;

  // Pooled/Active Entities
  private nextEntityId = 1;
  private obstacles: ActiveObstacle[] = [];
  private coins: ActiveCoin[] = [];
  private powerUpItems: ActivePowerUpItem[] = [];
  private particles: BurstParticle[] = [];

  // Game State
  private phase: GamePhase = 'menu';
  private upgrades: UpgradeLevels = { magnet: 1, jetpack: 1, multiplier: 1, sneakers: 1 };
  private totalCoinsBank = 0;
  private highScore = 0;
  private hoverboardStock = 3;

  // Run Dynamics
  private playerLane = 1;
  private playerX = 0;
  private playerY = 0;
  private verticalVel = 0;
  private isGrounded = true;
  private slideTimer = 0;
  private runCycle = 0;
  private baseSpeed = 19;
  private currentSpeed = 19;
  private distance = 0;
  private score = 0;
  private runCoins = 0;
  private comboCount = 0;
  private comboTimer = 0;
  private stumbleTimer = 0;
  private invulnTimer = 0;
  private shakeIntensity = 0;
  private spawnCursorZ = -58;
  private eventBanner: string | null = null;
  private eventBannerTimer = 0;

  // Ability & Powerups
  private shieldActive = false;
  private hoverboardActive = false;
  private hoverboardTimer = 0;
  private abilityActive = false;
  private abilityTimer = 0;
  private abilityCooldown = 0;
  private activePowerUps: Map<PowerUpType, { remaining: number; duration: number }> = new Map();

  // Touch Swipe Tracking
  private touchActive = false;
  private touchStartX = 0;
  private touchStartY = 0;
  private touchSwiped = false;
  private lastTapTime = 0;

  // Throttle HUD emits to ~20Hz to keep React ultra-fast
  private hudEmitAccum = 0;

  constructor(
    container: HTMLElement,
    callbacks: MetroEngineCallbacks,
    initial: {
      characterId: CharacterId;
      upgrades: UpgradeLevels;
      totalCoins: number;
      highScore: number;
      hoverboards: number;
      quality: GraphicsQuality;
    }
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.upgrades = { ...initial.upgrades };
    this.totalCoinsBank = initial.totalCoins;
    this.highScore = initial.highScore;
    this.hoverboardStock = initial.hoverboards;
    this.quality = initial.quality;

    this.isSoftwareGl = this.detectSoftwareWebGL();
    this.initRendererAndScene();
    this.buildTrackEnvironment();
    this.setCharacter(initial.characterId);
    this.setupChaser();
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.emitHud();
    this.lastTimestamp = performance.now();
    this.startLoop();
  }

  private detectSoftwareWebGL(): boolean {
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return false;
    }
  }

  private initRendererAndScene(): void {
    const width = Math.max(this.container.clientWidth, 320);
    const height = Math.max(this.container.clientHeight, 320);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.quality === 'ultra',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.applyQualitySettings();
    this.renderer.setSize(width, height);
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0c152b');
    this.scene.fog = new THREE.FogExp2('#0c152b', 0.0085);

    this.camera = new THREE.PerspectiveCamera(62, width / height, 0.1, 240);
    this.camera.position.set(0, 4.2, 7.6);
    this.camera.lookAt(0, 1.5, -12);

    // Mandatory studio environment map for crisp metallic PBR reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Warm/cool 3-point metropolitan sunset lighting rig
    const hemi = new THREE.HemisphereLight('#7dd3fc', '#1e293b', 1.15);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight('#fde68a', 2.2);
    this.sunLight.position.set(16, 26, 14);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 80;
    this.sunLight.shadow.camera.left = -16;
    this.sunLight.shadow.camera.right = 16;
    this.sunLight.shadow.camera.top = 24;
    this.sunLight.shadow.camera.bottom = -16;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);

    const rimLight = new THREE.DirectionalLight('#38bdf8', 0.85);
    rimLight.position.set(-12, 8, -22);
    this.scene.add(rimLight);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);

    // Shared coin & particle geometries
    this.coinGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.12, 18);
    this.coinMat = new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      emissive: '#d97706',
      emissiveIntensity: 0.35,
      roughness: 0.16,
      metalness: 0.92,
    });
    this.particleGeo = new THREE.BoxGeometry(0.2, 0.2, 0.2);

    // Distant twilight sky glow backdrop plane
    const skyGeo = new THREE.PlaneGeometry(320, 120);
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 16;
    skyCanvas.height = 256;
    const sctx = skyCanvas.getContext('2d')!;
    const grad = sctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#070b19');
    grad.addColorStop(0.55, '#172554');
    grad.addColorStop(0.85, '#3b2459');
    grad.addColorStop(1, '#ea580c');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 16, 256);
    const skyTex = new THREE.CanvasTexture(skyCanvas);
    skyTex.colorSpace = THREE.SRGBColorSpace;
    const skyMat = new THREE.MeshBasicMaterial({ map: skyTex, fog: false, depthWrite: false });
    const skyBackdrop = new THREE.Mesh(skyGeo, skyMat);
    skyBackdrop.position.set(0, 38, -185);
    this.scene.add(skyBackdrop);
  }

  private applyQualitySettings(): void {
    if (!this.renderer) return;
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
    } else {
      const cap = this.quality === 'ultra' ? 2 : 1.25;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, cap));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
  }

  private buildTrackEnvironment(): void {
    const trackMat = new THREE.MeshStandardMaterial({
      map: this.textures.trackBed,
      roughness: 0.85,
      metalness: 0.12,
    });
    const wallMat = new THREE.MeshStandardMaterial({
      map: this.textures.wall,
      roughness: 0.78,
      metalness: 0.15,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: '#334155',
      roughness: 0.4,
      metalness: 0.75,
    });
    const stripLightMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
    const sidewalkMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.88,
      metalness: 0.05,
    });

    for (let i = 0; i < TRACK_SEG_COUNT; i++) {
      const seg = new THREE.Group();

      // 3-lane track bed
      const bed = new THREE.Mesh(new THREE.PlaneGeometry(10.2, TRACK_SEG_LENGTH), trackMat);
      bed.rotation.x = -Math.PI / 2;
      bed.receiveShadow = true;
      seg.add(bed);

      // Outer platform shoulders (prevents void edges)
      [-11.1, 11.1].forEach((sx) => {
        const shoulder = new THREE.Mesh(new THREE.BoxGeometry(12, 0.35, TRACK_SEG_LENGTH), sidewalkMat);
        shoulder.position.set(sx, 0.17, 0);
        shoulder.receiveShadow = true;
        seg.add(shoulder);
      });

      // Retaining concrete walls on both sides
      [-5.55, 5.55].forEach((wx) => {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(0.7, 3.6, TRACK_SEG_LENGTH), wallMat);
        wall.position.set(wx, 1.8, 0);
        wall.receiveShadow = true;
        seg.add(wall);
      });

      // Overhead steel transit gantry arch per segment
      const gantry = new THREE.Group();
      gantry.position.set(0, 0, -TRACK_SEG_LENGTH / 2);
      [-5.45, 5.45].forEach((gx) => {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.6, 0.45), steelMat);
        pillar.position.set(gx, 3.8, 0);
        gantry.add(pillar);
      });
      const beam = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.45, 0.5), steelMat);
      beam.position.set(0, 7.6, 0);
      const neonBar = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.1, 0.14), stripLightMat);
      neonBar.position.set(0, 7.35, 0.22);
      gantry.add(beam, neonBar);
      seg.add(gantry);

      // Flanking city skyline towers
      [-1, 1].forEach((side) => {
        const count = 2;
        for (let b = 0; b < count; b++) {
          const bw = 6 + ((i * 3 + b * 5) % 5);
          const bh = 16 + ((i * 7 + b * 11 + (side > 0 ? 4 : 0)) % 22);
          const bd = 12;
          const facade =
            this.textures.buildingFacades[(i + b + (side > 0 ? 1 : 0)) % this.textures.buildingFacades.length];
          const bMat = new THREE.MeshStandardMaterial({
            map: facade,
            roughness: 0.45,
            metalness: 0.25,
          });
          const tower = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), bMat);
          tower.position.set(side * (10.5 + bw / 2), bh / 2, -8 + b * 15);
          seg.add(tower);
        }
      });

      seg.position.z = -i * TRACK_SEG_LENGTH + TRACK_SEG_LENGTH * 0.5;
      this.scene.add(seg);
      this.trackSegments.push(seg);
    }
  }

  private setupChaser(): void {
    this.chaserGroup = createChaserGuard();
    this.chaserGroup.position.set(0, 0, 3.6);
    this.chaserGroup.visible = false;
    this.scene.add(this.chaserGroup);
  }

  public setCharacter(id: CharacterId): void {
    const found = CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
    this.characterConfig = found;

    if (this.runnerRig) {
      this.scene.remove(this.runnerRig.root);
      this.runnerRig.materials.forEach((m) => m.dispose());
    }

    this.runnerRig = createRunnerCharacter(found, this.textures);
    this.runnerRig.root.position.set(this.playerX, this.playerY, 0);
    this.scene.add(this.runnerRig.root);
  }

  public syncSaveMeta(meta: {
    totalCoins: number;
    highScore: number;
    hoverboards: number;
    upgrades: UpgradeLevels;
    quality: GraphicsQuality;
  }): void {
    this.totalCoinsBank = meta.totalCoins;
    this.highScore = meta.highScore;
    this.hoverboardStock = meta.hoverboards;
    this.upgrades = { ...meta.upgrades };
    if (this.quality !== meta.quality) {
      this.quality = meta.quality;
      this.applyQualitySettings();
    }
    this.emitHud();
  }

  public startRun(): void {
    soundEngine.unlock();
    this.clearDynamicEntities();

    this.phase = 'playing';
    this.playerLane = 1;
    this.playerX = LANE_X[1];
    this.playerY = 0;
    this.verticalVel = 0;
    this.isGrounded = true;
    this.slideTimer = 0;
    this.runCycle = 0;

    this.baseSpeed = 20 * this.characterConfig.stats.speedBonus;
    this.currentSpeed = this.baseSpeed;
    this.distance = 0;
    this.score = 0;
    this.runCoins = 0;
    this.comboCount = 0;
    this.comboTimer = 0;

    this.stumbleTimer = 3.2; // Guard starts chasing behind for dramatic opening
    this.invulnTimer = 0;
    this.shakeIntensity = 0;
    this.spawnCursorZ = -48;

    this.shieldActive = this.characterConfig.stats.startsWithShield;
    this.hoverboardActive = false;
    this.hoverboardTimer = 0;
    this.abilityActive = false;
    this.abilityTimer = 0;
    this.abilityCooldown = 0;
    this.activePowerUps.clear();
    this.eventBanner = this.shieldActive ? 'KINETIC SHIELD READY' : null;
    this.eventBannerTimer = this.shieldActive ? 2.2 : 0;

    this.runnerRig.root.rotation.set(0, 0, 0);
    this.runnerRig.root.position.set(0, 0, 0);

    // Pre-populate tracks ahead immediately
    while (this.spawnCursorZ > -165) {
      this.spawnNextPattern();
    }

    this.emitHud();
  }

  public pauseRun(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.emitHud();
    }
  }

  public resumeRun(): void {
    if (this.phase === 'paused') {
      this.phase = 'playing';
      this.lastTimestamp = performance.now();
      this.emitHud();
    }
  }

  public returnToMenu(): void {
    this.clearDynamicEntities();
    this.phase = 'menu';
    this.playerLane = 1;
    this.playerX = 0;
    this.playerY = 0;
    this.runnerRig.root.position.set(0, 0, 0);
    this.runnerRig.root.rotation.set(0, 0, 0);
    this.chaserGroup.visible = false;
    this.emitHud();
  }

  public triggerLaneChange(dir: -1 | 1): void {
    if (this.phase !== 'playing') return;
    const next = THREE.MathUtils.clamp(this.playerLane + dir, 0, 2);
    if (next !== this.playerLane) {
      // Check if moving directly sideways into a solid train wall
      const targetX = LANE_X[next];
      const blockedBySideTrain = this.obstacles.some(
        (o) =>
          o.kind === 'train' &&
          !o.shattered &&
          o.lane === next &&
          Math.abs(o.z) < o.length * 0.48 &&
          this.playerY < TRAIN_ROOF_Y - 0.65 &&
          this.characterConfig.ability.id !== 'ghost_phase'
      );

      if (blockedBySideTrain && !(this.abilityActive && this.characterConfig.ability.id === 'ghost_phase')) {
        // Side-graze stumble without switching lane!
        this.handleStumble('SIDE GRAZE');
        return;
      }

      this.playerLane = next;
      soundEngine.playSwipe();
      void targetX;
    }
  }

  public triggerJump(): void {
    if (this.phase !== 'playing') return;
    if (this.isPowerUpActive('jetpack') || (this.abilityActive && this.characterConfig.ability.id === 'sky_vault')) {
      return;
    }
    if (this.isGrounded) {
      const sneakersBoost = this.isPowerUpActive('sneakers') ? 1.32 : 1.0;
      const charJump = this.characterConfig.stats.jumpMultiplier;
      this.verticalVel = 13.8 * sneakersBoost * charJump;
      this.isGrounded = false;
      this.slideTimer = 0;
      soundEngine.playJump();
    }
  }

  public triggerSlide(): void {
    if (this.phase !== 'playing') return;
    if (this.isPowerUpActive('jetpack') || (this.abilityActive && this.characterConfig.ability.id === 'sky_vault')) {
      return;
    }
    if (!this.isGrounded) {
      // Fast-fall slam straight into slide
      this.verticalVel = Math.min(this.verticalVel, -24);
    }
    this.slideTimer = 0.68;
    soundEngine.playSlide();
  }

  public triggerHoverboard(): void {
    if (this.phase !== 'playing') return;
    if (this.hoverboardActive || this.hoverboardStock <= 0) return;
    this.hoverboardStock -= 1;
    this.hoverboardActive = true;
    this.hoverboardTimer = 25;
    this.showBanner('HOVERBOARD ENGAGED');
    soundEngine.playPowerUp();
    this.emitHud();
  }

  public triggerCharacterAbility(): void {
    if (this.phase !== 'playing') return;
    if (this.abilityActive || this.abilityCooldown > 0) return;

    const ab = this.characterConfig.ability;
    this.abilityActive = true;
    this.abilityTimer = ab.durationSec;
    this.abilityCooldown = ab.cooldownSec;
    soundEngine.playAbility();
    this.showBanner(ab.name.toUpperCase());

    if (ab.id === 'shockwave_slam') {
      this.shieldActive = true;
      this.shakeIntensity = 0.45;
      // Shatter all obstacles within 24m ahead & magnetize visible coins
      for (const obs of this.obstacles) {
        if (!obs.shattered && obs.z > -26 && obs.z < 4) {
          this.shatterObstacle(obs);
        }
      }
      for (const coin of this.coins) {
        if (!coin.collected && coin.z > -38 && coin.z < 4) {
          coin.magnetized = true;
        }
      }
    } else if (ab.id === 'sky_vault') {
      this.isGrounded = false;
      this.verticalVel = 0;
      this.slideTimer = 0;
      // Spawn an immediate aerial coin arc ahead for Nova
      for (let i = 0; i < 8; i++) {
        this.spawnCoin(this.playerLane, 4.9, -12 - i * 3.2);
      }
    }

    this.emitHud();
  }

  private showBanner(text: string): void {
    this.eventBanner = text;
    this.eventBannerTimer = 1.8;
  }

  private isPowerUpActive(type: PowerUpType): boolean {
    return this.activePowerUps.has(type);
  }

  private activatePowerUp(type: PowerUpType): void {
    const lvl = this.upgrades[type] ?? 1;
    const baseDur = type === 'jetpack' ? 7 : type === 'magnet' ? 10 : 10;
    const duration = baseDur + (lvl - 1) * 2.2;
    this.activePowerUps.set(type, { remaining: duration, duration });
    soundEngine.playPowerUp();

    const labels: Record<PowerUpType, string> = {
      magnet: 'COIN MAGNET',
      jetpack: 'JETPACK FLIGHT',
      multiplier: '2X MULTIPLIER',
      sneakers: 'SUPER SNEAKERS',
    };
    this.showBanner(labels[type]);

    if (type === 'jetpack') {
      this.isGrounded = false;
      this.slideTimer = 0;
      // Spawn bonus aerial coin line
      for (let i = 0; i < 12; i++) {
        const lane = Math.floor(i / 4) % 3;
        this.spawnCoin(lane, 5.4, -14 - i * 3.1);
      }
    }
  }

  private clearDynamicEntities(): void {
    for (const o of this.obstacles) {
      this.scene.remove(o.mesh);
    }
    this.obstacles = [];

    for (const c of this.coins) {
      this.scene.remove(c.mesh);
    }
    this.coins = [];

    for (const p of this.powerUpItems) {
      this.scene.remove(p.mesh);
    }
    this.powerUpItems = [];

    for (const pt of this.particles) {
      this.scene.remove(pt.mesh);
    }
    this.particles = [];
  }

  private spawnCoin(lane: number, y: number, z: number): void {
    const mesh = createCoinMesh(this.coinGeo, this.coinMat);
    const x = LANE_X[lane];
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.coins.push({
      id: this.nextEntityId++,
      lane,
      x,
      y,
      z,
      mesh,
      collected: false,
      magnetized: false,
    });
  }

  private spawnPowerUp(type: PowerUpType, lane: number, y: number, z: number): void {
    const mesh = createPowerUpGroup(type);
    mesh.position.set(LANE_X[lane], y, z);
    this.scene.add(mesh);
    this.powerUpItems.push({
      id: this.nextEntityId++,
      type,
      lane,
      y,
      z,
      mesh,
      collected: false,
    });
  }

  private spawnBarrier(kind: 'low' | 'high' | 'wall', lane: number, z: number): void {
    const mesh = createBarrierGroup(kind, this.textures);
    mesh.position.set(LANE_X[lane], 0, z);
    this.scene.add(mesh);
    this.obstacles.push({
      id: this.nextEntityId++,
      kind,
      lane,
      z,
      length: 0.7,
      hasRamp: false,
      isMoving: false,
      moveSpeed: 0,
      mesh,
      shattered: false,
    });
  }

  private spawnTrain(
    lane: number,
    z: number,
    hasRamp: boolean,
    isMoving: boolean
  ): void {
    const themeIdx = Math.floor(Math.random() * 4);
    const mesh = createTrainCarGroup(this.textures, themeIdx, hasRamp);
    mesh.position.set(LANE_X[lane], 0, z);
    this.scene.add(mesh);
    this.obstacles.push({
      id: this.nextEntityId++,
      kind: 'train',
      lane,
      z,
      length: TRAIN_LENGTH,
      hasRamp,
      isMoving,
      moveSpeed: isMoving ? 14 : 0,
      mesh,
      shattered: false,
    });
  }

  private spawnNextPattern(): void {
    const z = this.spawnCursorZ;
    const roll = Math.random();

    if (roll < 0.34) {
      // Pattern A: Ramp-to-Roof Express Train + adjacent hurdles
      const trainLane = Math.floor(Math.random() * 3);
      this.spawnTrain(trainLane, z - 6, true, false);
      // Coins going up the ramp and across roof
      for (let i = 0; i < 4; i++) {
        this.spawnCoin(trainLane, 0.8 + i * 0.75, z + 5.5 - i * 1.4);
      }
      for (let i = 0; i < 4; i++) {
        this.spawnCoin(trainLane, TRAIN_ROOF_Y + 0.75, z - 1.5 - i * 2.5);
      }

      const otherLane = (trainLane + 1) % 3;
      this.spawnBarrier('low', otherLane, z - 2);
      for (let i = 0; i < 4; i++) {
        this.spawnCoin(otherLane, 0.85, z - 6 - i * 2.3);
      }

      if (Math.random() < 0.45) {
        const thirdLane = (trainLane + 2) % 3;
        this.spawnBarrier('high', thirdLane, z - 7);
      }

      this.spawnCursorZ -= 32;
    } else if (roll < 0.64) {
      // Pattern B: Moving Express Train + Jump/Slide combo in open lanes
      const movingLane = Math.floor(Math.random() * 3);
      this.spawnTrain(movingLane, z - 16, false, true);

      const safeLane = (movingLane + 1) % 3;
      this.spawnBarrier('low', safeLane, z);
      this.spawnBarrier('high', safeLane, z - 13);
      for (let i = 0; i < 5; i++) {
        const cy = i === 1 ? 2.2 : 0.85;
        this.spawnCoin(safeLane, cy, z + 2.5 - i * 3.0);
      }

      const altLane = (movingLane + 2) % 3;
      this.spawnBarrier('wall', altLane, z - 6);

      this.spawnCursorZ -= 30;
    } else if (roll < 0.85) {
      // Pattern C: Dual Trains (1 with ramp) + Power-Up reward on roof
      const openLane = Math.floor(Math.random() * 3);
      const rampLane = (openLane + 1) % 3;
      const wallLane = (openLane + 2) % 3;

      this.spawnTrain(rampLane, z - 6, true, false);
      this.spawnTrain(wallLane, z - 6, false, false);

      // Power-up on train roof or open lane
      const types: PowerUpType[] = ['magnet', 'jetpack', 'multiplier', 'sneakers'];
      const pType = types[Math.floor(Math.random() * types.length)];
      this.spawnPowerUp(pType, rampLane, TRAIN_ROOF_Y + 0.9, z - 6);

      // Open lane coin snake
      for (let i = 0; i < 5; i++) {
        this.spawnCoin(openLane, 0.85, z + 2 - i * 2.7);
      }
      this.spawnBarrier('low', openLane, z - 13);

      this.spawnCursorZ -= 31;
    } else {
      // Pattern D: Triple-Lane Hurdle Slalom + Coin Wave
      const lanes = [0, 1, 2];
      const gateLane = Math.floor(Math.random() * 3);
      lanes.forEach((l) => {
        if (l === gateLane) {
          this.spawnBarrier('high', l, z - 3);
        } else {
          this.spawnBarrier('low', l, z - 3);
        }
      });

      const coinLane = Math.floor(Math.random() * 3);
      for (let i = 0; i < 6; i++) {
        this.spawnCoin(coinLane, 0.85, z - 7 - i * 2.4);
      }

      if (Math.random() < 0.35) {
        const types: PowerUpType[] = ['magnet', 'jetpack', 'multiplier', 'sneakers'];
        this.spawnPowerUp(types[Math.floor(Math.random() * types.length)], (coinLane + 1) % 3, 1.0, z - 12);
      }

      this.spawnCursorZ -= 27;
    }
  }

  private spawnBurst(x: number, y: number, z: number, colorHex: string, count = 10): void {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.position.set(x, y, z);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: (Math.random() - 0.5) * 9,
        vy: 2 + Math.random() * 6,
        vz: (Math.random() - 0.5) * 9,
        life: 0.45,
        maxLife: 0.45,
      });
    }
  }

  private shatterObstacle(obs: ActiveObstacle): void {
    obs.shattered = true;
    obs.mesh.visible = false;
    this.score += 75;
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.25);
    this.spawnBurst(LANE_X[obs.lane], 1.4, obs.z, this.characterConfig.accentColor, 14);
    soundEngine.playStumble();
  }

  private handleStumble(reason: string): void {
    if (this.invulnTimer > 0) return;
    if (this.stumbleTimer > 0.2) {
      // Guard already right behind -> caught!
      this.handleFatalHit();
      return;
    }
    this.stumbleTimer = 4.2;
    this.invulnTimer = 0.7;
    this.shakeIntensity = 0.35;
    this.showBanner(reason);
    soundEngine.playStumble();
  }

  private handleFatalHit(): void {
    if (this.invulnTimer > 0) return;

    // 1. Check Hoverboard protection
    if (this.hoverboardActive) {
      this.hoverboardActive = false;
      this.hoverboardTimer = 0;
      this.invulnTimer = 1.6;
      this.shakeIntensity = 0.42;
      this.showBanner('BOARD SAVED YOU!');
      soundEngine.playAbility();
      for (const obs of this.obstacles) {
        if (!obs.shattered && Math.abs(obs.z) < 18) {
          this.shatterObstacle(obs);
        }
      }
      return;
    }

    // 2. Check Kinetic Shield (Rex passive or ability armor)
    if (this.shieldActive) {
      this.shieldActive = false;
      this.invulnTimer = 1.6;
      this.shakeIntensity = 0.42;
      this.showBanner('SHIELD ABSORBED!');
      soundEngine.playAbility();
      for (const obs of this.obstacles) {
        if (!obs.shattered && Math.abs(obs.z) < 18) {
          this.shatterObstacle(obs);
        }
      }
      return;
    }

    // 3. Game Over
    this.phase = 'gameover';
    this.shakeIntensity = 0.55;
    soundEngine.playCrash();
    this.spawnBurst(this.playerX, this.playerY + 1, 0, '#ef4444', 18);

    const finalScore = Math.floor(this.score);
    const finalDist = Math.floor(this.distance);
    this.highScore = Math.max(this.highScore, finalScore);
    this.totalCoinsBank += this.runCoins;

    this.callbacks.onRunEnd({
      score: finalScore,
      distance: finalDist,
      coinsEarned: this.runCoins,
      hoverboardsRemaining: this.hoverboardStock,
    });
    this.emitHud();
  }

  private getGroundHeightUnderPlayer(): number {
    let highest = 0;
    for (const obs of this.obstacles) {
      if (obs.shattered || obs.kind !== 'train') continue;
      if (Math.abs(this.playerX - LANE_X[obs.lane]) > 1.25) continue;

      const halfLen = obs.length / 2;
      // On train roof
      if (obs.z - halfLen <= 0.5 && obs.z + halfLen >= -0.5) {
        if (this.playerY >= TRAIN_ROOF_Y - 0.72) {
          highest = Math.max(highest, TRAIN_ROOF_Y);
        }
      }
      // On boarding ramp (+Z end of train)
      if (obs.hasRamp) {
        const rampStartZ = obs.z + halfLen + RAMP_LENGTH;
        const rampEndZ = obs.z + halfLen;
        if (0 <= rampStartZ && 0 >= rampEndZ) {
          const t = THREE.MathUtils.clamp((rampStartZ - 0) / RAMP_LENGTH, 0, 1);
          const rampY = t * TRAIN_ROOF_Y;
          if (this.playerY >= rampY - 0.85) {
            highest = Math.max(highest, rampY);
          }
        }
      }
    }
    return highest;
  }

  private updatePlaying(dt: number): void {
    // Speed progression
    this.baseSpeed = Math.min(39, 20 + this.distance * 0.011) * this.characterConfig.stats.speedBonus;
    const isVoltDash = this.abilityActive && this.characterConfig.ability.id === 'volt_dash';
    const isJetpack = this.isPowerUpActive('jetpack');
    const isSkyVault = this.abilityActive && this.characterConfig.ability.id === 'sky_vault';

    const speedMult = isVoltDash ? 1.55 : isJetpack ? 1.38 : isSkyVault ? 1.25 : 1.0;
    const targetSpeed = this.baseSpeed * speedMult;
    this.currentSpeed = THREE.MathUtils.damp(this.currentSpeed, targetSpeed, 6, dt);

    const stepZ = this.currentSpeed * dt;
    this.distance += stepZ;

    // Multiplier calculation
    let mult = 1;
    if (this.isPowerUpActive('multiplier')) mult *= 2;
    if (this.characterConfig.stats.coinComboBonus) {
      const bonus = Math.min(2, Math.floor(this.comboCount / 15));
      mult += bonus;
    }
    this.score += stepZ * 1.6 * mult;

    // Timers
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.stumbleTimer > 0) this.stumbleTimer = Math.max(0, this.stumbleTimer - dt);
    if (this.slideTimer > 0) this.slideTimer = Math.max(0, this.slideTimer - dt);
    if (this.shakeIntensity > 0) this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 1.4);
    if (this.eventBannerTimer > 0) {
      this.eventBannerTimer -= dt;
      if (this.eventBannerTimer <= 0) this.eventBanner = null;
    }

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }

    if (this.hoverboardActive) {
      this.hoverboardTimer -= dt;
      if (this.hoverboardTimer <= 0) {
        this.hoverboardActive = false;
        this.hoverboardTimer = 0;
      }
    }

    if (this.abilityActive) {
      this.abilityTimer -= dt;
      if (this.abilityTimer <= 0) {
        this.abilityActive = false;
        this.abilityTimer = 0;
      }
    } else if (this.abilityCooldown > 0) {
      this.abilityCooldown = Math.max(0, this.abilityCooldown - dt);
    }

    for (const [key, val] of this.activePowerUps.entries()) {
      val.remaining -= dt;
      if (val.remaining <= 0) {
        this.activePowerUps.delete(key);
      }
    }

    // Scroll track segments seamlessly
    for (const seg of this.trackSegments) {
      seg.position.z += stepZ;
      if (seg.position.z > TRACK_SEG_LENGTH * 1.5) {
        seg.position.z -= TRACK_SEG_COUNT * TRACK_SEG_LENGTH;
      }
    }

    // Horizontal lane damping
    const targetX = LANE_X[this.playerLane];
    const prevX = this.playerX;
    this.playerX = THREE.MathUtils.damp(this.playerX, targetX, 17, dt);
    const laneLean = THREE.MathUtils.clamp((this.playerX - prevX) / Math.max(dt, 0.001) / 14, -1, 1);

    // Vertical physics (Flight vs Gravity)
    if (isJetpack || isSkyVault) {
      const targetAlt = isJetpack ? 5.1 : 4.5;
      this.playerY = THREE.MathUtils.damp(this.playerY, targetAlt, 6.5, dt);
      this.verticalVel = 0;
      this.isGrounded = false;
    } else {
      const groundH = this.getGroundHeightUnderPlayer();
      const gravity = this.characterConfig.id === 'nova' && this.verticalVel < 0 ? -24 : -37;
      this.verticalVel += gravity * dt;
      this.playerY += this.verticalVel * dt;

      if (this.playerY <= groundH) {
        this.playerY = groundH;
        this.verticalVel = 0;
        this.isGrounded = true;
      } else {
        this.isGrounded = false;
      }
    }

    this.runnerRig.root.position.set(this.playerX, this.playerY, 0);

    // Move Obstacles & Check Collisions
    const isGhost = this.abilityActive && this.characterConfig.ability.id === 'ghost_phase';
    const isSmashing = isVoltDash || (this.abilityActive && this.characterConfig.ability.id === 'shockwave_slam');

    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const obs = this.obstacles[i];
      obs.z += (this.currentSpeed + obs.moveSpeed) * dt;
      obs.mesh.position.z = obs.z;

      if (!obs.shattered && Math.abs(this.playerX - LANE_X[obs.lane]) < 1.15) {
        const halfLen = obs.kind === 'train' ? obs.length / 2 : 0.45;
        if (obs.z + halfLen > -0.42 && obs.z - halfLen < 0.42) {
          if (isGhost) {
            // Sora phases right through
          } else if (isSmashing) {
            this.shatterObstacle(obs);
          } else if (obs.kind === 'train') {
            // Check if safely on roof or climbing ramp
            if (this.playerY < TRAIN_ROOF_Y - 0.68) {
              this.handleFatalHit();
            }
          } else if (obs.kind === 'low') {
            if (this.playerY < 0.95) {
              this.handleFatalHit();
            }
          } else if (obs.kind === 'high') {
            const isSliding = this.slideTimer > 0;
            if (!isSliding && this.playerY < 2.25 && this.playerY + 1.75 > 1.25) {
              this.handleFatalHit();
            }
          } else if (obs.kind === 'wall') {
            if (this.playerY < 2.35) {
              this.handleFatalHit();
            }
          }
        }
      }

      if (obs.z > 24) {
        this.scene.remove(obs.mesh);
        this.obstacles.splice(i, 1);
      }
    }

    // Move Coins & Magnet Attraction
    const magnetBase = this.isPowerUpActive('magnet') ? 10.5 : 1.5;
    const magnetRange = magnetBase * this.characterConfig.stats.magnetRadiusBonus;
    const coinVal = isGhost ? 2 : 1;

    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      if (!c.collected) {
        if (!c.magnetized) {
          c.z += stepZ;
          _vec3A.set(c.x, c.y, c.z);
          _vec3B.set(this.playerX, this.playerY + 0.95, 0);
          if (_vec3A.distanceTo(_vec3B) < magnetRange) {
            c.magnetized = true;
          }
        }

        if (c.magnetized) {
          c.x = THREE.MathUtils.damp(c.x, this.playerX, 16, dt);
          c.y = THREE.MathUtils.damp(c.y, this.playerY + 0.95, 16, dt);
          c.z = THREE.MathUtils.damp(c.z, 0, 16, dt);
        }

        c.mesh.position.set(c.x, c.y, c.z);
        c.mesh.rotation.z += dt * 4.2;

        const dx = Math.abs(c.x - this.playerX);
        const dy = Math.abs(c.y - (this.playerY + 0.95));
        const dz = Math.abs(c.z);
        if (dx < 0.95 && dy < 1.15 && dz < 1.05) {
          c.collected = true;
          c.mesh.visible = false;
          this.runCoins += coinVal;
          this.score += 10 * mult;
          this.comboCount += 1;
          this.comboTimer = 2.6;
          soundEngine.playCoin(this.comboCount);
          this.spawnBurst(c.x, c.y, c.z, '#fbbf24', 5);
        }
      }

      if (c.collected || c.z > 14) {
        this.scene.remove(c.mesh);
        this.coins.splice(i, 1);
      }
    }

    // Move PowerUps
    for (let i = this.powerUpItems.length - 1; i >= 0; i--) {
      const p = this.powerUpItems[i];
      p.z += stepZ;
      p.mesh.position.set(LANE_X[p.lane], p.y + Math.sin(this.elapsedTime * 4 + p.id) * 0.15, p.z);
      p.mesh.rotation.y += dt * 2.5;

      if (
        !p.collected &&
        Math.abs(LANE_X[p.lane] - this.playerX) < 1.1 &&
        Math.abs(p.y - (this.playerY + 1.0)) < 1.35 &&
        Math.abs(p.z) < 1.15
      ) {
        p.collected = true;
        this.activatePowerUp(p.type);
        this.spawnBurst(LANE_X[p.lane], p.y, p.z, '#38bdf8', 12);
      }

      if (p.collected || p.z > 14) {
        this.scene.remove(p.mesh);
        this.powerUpItems.splice(i, 1);
      }
    }

    // Spawn new patterns ahead
    this.spawnCursorZ += stepZ;
    while (this.spawnCursorZ > -165) {
      this.spawnNextPattern();
    }

    // Update Chaser Guard behind player
    if (this.stumbleTimer > 0) {
      this.chaserGroup.visible = true;
      const chaserZ = THREE.MathUtils.lerp(4.4, 2.25, Math.min(1, this.stumbleTimer / 3.5));
      const chaserX = THREE.MathUtils.damp(this.chaserGroup.position.x, this.playerX, 8, dt);
      this.chaserGroup.position.set(chaserX, Math.abs(Math.sin(this.elapsedTime * 15)) * 0.12, chaserZ);
    } else {
      this.chaserGroup.visible = false;
    }

    // Runner animation state
    this.runCycle += dt * (this.currentSpeed * 0.65);
    this.runnerAnimState.mode = isJetpack || isSkyVault
      ? 'jetpack'
      : this.hoverboardActive
      ? 'hoverboard'
      : this.slideTimer > 0
      ? 'slide'
      : !this.isGrounded
      ? 'jump'
      : 'run';
    this.runnerAnimState.runCycle = this.runCycle;
    this.runnerAnimState.laneLean = laneLean;
    this.runnerAnimState.heightOffset = this.playerY;
    this.runnerAnimState.abilityActive = this.abilityActive;
    this.runnerAnimState.shieldActive = this.shieldActive;
    this.runnerAnimState.ghostMode = isGhost;
    animateRunnerRig(this.runnerRig, this.runnerAnimState, this.elapsedTime);

    // Dynamic Chase Camera with smooth damping & speed FOV
    const shakeX = this.shakeIntensity > 0 ? (Math.random() - 0.5) * this.shakeIntensity : 0;
    const shakeY = this.shakeIntensity > 0 ? (Math.random() - 0.5) * this.shakeIntensity : 0;

    const targetCamX = this.playerX * 0.72 + shakeX;
    const targetCamY = this.playerY + (isJetpack || isSkyVault ? 3.5 : 4.25) + shakeY;
    const targetCamZ = isVoltDash ? 8.3 : 7.4;

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, targetCamX, 11, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, targetCamY, 9, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, targetCamZ, 7, dt);

    const targetFov = isVoltDash ? 74 : isJetpack ? 69 : 62 + Math.min(7, (this.currentSpeed - 20) * 0.35);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }

    this.camera.lookAt(this.playerX * 0.62, this.playerY + 1.55, -14);
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vy -= 18 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const scale = Math.max(0.01, p.life / p.maxLife);
      p.mesh.scale.setScalar(scale);
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }
  }

  private updateMenuShowcase(dt: number): void {
    // Scroll track gently in background for vibrant live-showcase feel
    const bgStep = 9 * dt;
    for (const seg of this.trackSegments) {
      seg.position.z += bgStep;
      if (seg.position.z > TRACK_SEG_LENGTH * 1.5) {
        seg.position.z -= TRACK_SEG_COUNT * TRACK_SEG_LENGTH;
      }
    }

    this.runnerRig.root.position.set(0, 0, 0);
    this.runnerRig.root.rotation.y = Math.sin(this.elapsedTime * 0.7) * 0.38;

    this.runnerAnimState.mode = 'menu';
    this.runnerAnimState.abilityActive = false;
    this.runnerAnimState.shieldActive = this.characterConfig.stats.startsWithShield;
    this.runnerAnimState.ghostMode = false;
    this.runnerAnimState.heightOffset = 0;
    animateRunnerRig(this.runnerRig, this.runnerAnimState, this.elapsedTime);

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, 1.45, 5, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, 2.15, 5, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, 4.4, 5, dt);
    if (Math.abs(this.camera.fov - 52) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 52, 5, dt);
      this.camera.updateProjectionMatrix();
    }
    this.camera.lookAt(0, 1.15, -0.5);
  }

  private tick = (now: number): void => {
    if (this.destroyed) return;
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    if (this.phase !== 'paused') {
      this.elapsedTime += dt;
    }

    if (this.phase === 'menu') {
      this.updateMenuShowcase(dt);
    } else if (this.phase === 'playing') {
      this.updatePlaying(dt);
      this.updateParticles(dt);
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.05) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
    } else if (this.phase === 'gameover') {
      this.updateParticles(dt);
      this.runnerAnimState.mode = 'crash';
      animateRunnerRig(this.runnerRig, this.runnerAnimState, this.elapsedTime);
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  };

  private scheduleNextFrame(): void {
    if (this.destroyed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick(performance.now()));
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private startLoop(): void {
    if (this.isSoftwareGl) {
      this.renderer.render(this.scene, this.camera);
      this.afterDraw(() => this.tick(performance.now()));
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.destroyed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private emitHud(): void {
    const activePowerUps: ActivePowerUpState[] = [];
    for (const [type, info] of this.activePowerUps.entries()) {
      activePowerUps.push({ type, remaining: info.remaining, duration: info.duration });
    }

    let mult = 1;
    if (this.isPowerUpActive('multiplier')) mult *= 2;
    if (this.characterConfig.stats.coinComboBonus) {
      mult += Math.min(2, Math.floor(this.comboCount / 15));
    }

    this.callbacks.onHudUpdate({
      phase: this.phase,
      score: Math.floor(this.score),
      distance: Math.floor(this.distance),
      runCoins: this.runCoins,
      totalCoins: this.totalCoinsBank + this.runCoins,
      highScore: Math.max(this.highScore, Math.floor(this.score)),
      multiplier: mult,
      speedKmh: Math.round(this.currentSpeed * 3.1),
      hoverboards: this.hoverboardStock,
      hoverboardActive: this.hoverboardActive,
      hoverboardRemaining: this.hoverboardTimer,
      shieldActive: this.shieldActive,
      abilityActive: this.abilityActive,
      abilityRemaining: this.abilityTimer,
      abilityCooldown: this.abilityCooldown,
      abilityMaxCooldown: this.characterConfig.ability.cooldownSec,
      activePowerUps,
      chaserDanger: Math.min(1, this.stumbleTimer / 4.2),
      comboCount: this.comboCount,
      lastEventBanner: this.eventBanner,
    });
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (this.phase !== 'playing') return;
    switch (e.code) {
      case 'ArrowLeft':
      case 'KeyA':
        this.triggerLaneChange(-1);
        break;
      case 'ArrowRight':
      case 'KeyD':
        this.triggerLaneChange(1);
        break;
      case 'ArrowUp':
      case 'KeyW':
        this.triggerJump();
        break;
      case 'ArrowDown':
      case 'KeyS':
        this.triggerSlide();
        break;
      case 'Space':
        e.preventDefault();
        this.triggerHoverboard();
        break;
      case 'KeyE':
      case 'ShiftLeft':
      case 'ShiftRight':
        this.triggerCharacterAbility();
        break;
      case 'Escape':
      case 'KeyP':
        this.pauseRun();
        break;
    }
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'playing') return;
    // Ignore clicks on interactive HUD buttons
    if ((e.target as HTMLElement)?.closest('button')) return;

    soundEngine.unlock();
    this.touchActive = true;
    this.touchStartX = e.clientX;
    this.touchStartY = e.clientY;
    this.touchSwiped = false;

    const now = performance.now();
    if (now - this.lastTapTime < 260) {
      this.triggerHoverboard();
      this.lastTapTime = 0;
    } else {
      this.lastTapTime = now;
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.touchActive || this.touchSwiped || this.phase !== 'playing') return;
    const dx = e.clientX - this.touchStartX;
    const dy = e.clientY - this.touchStartY;
    const threshold = 24;

    if (Math.abs(dx) > threshold || Math.abs(dy) > threshold) {
      this.touchSwiped = true;
      if (Math.abs(dx) > Math.abs(dy)) {
        this.triggerLaneChange(dx > 0 ? 1 : -1);
      } else if (dy < 0) {
        this.triggerJump();
      } else {
        this.triggerSlide();
      }
    }
  };

  private onPointerUp = (): void => {
    this.touchActive = false;
  };

  private onResize = (): void => {
    const w = Math.max(this.container.clientWidth, 320);
    const h = Math.max(this.container.clientHeight, 320);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
  }

  public destroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);

    this.clearDynamicEntities();
    if (this.runnerRig) {
      this.runnerRig.materials.forEach((m) => m.dispose());
    }
    this.coinGeo.dispose();
    this.coinMat.dispose();
    this.particleGeo.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
