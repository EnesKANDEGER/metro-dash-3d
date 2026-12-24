import * as THREE from 'three';

import { SoundSynth } from './audio';
import { checkObstacleCollision } from './collision';
import {
  BASE_SPEED,
  CAMERA_BASE_Y,
  CAMERA_BASE_Z,
  CAMERA_LOOK_Z,
  COIN_BASE_POINTS,
  COIN_COLLECT_DIST_SQ,
  COINS_PER_MULTIPLIER_STEP,
  DESPAWN_Z,
  FAST_DROP_VELOCITY,
  GRAVITY,
  HIGH_BARRIER_MAX_Y,
  HIGH_BARRIER_MIN_Y,
  HIGH_BARRIER_WIDTH,
  JUMP_VELOCITY,
  LANE_LERP_SPEED,
  LANE_X,
  LOW_BARRIER_MAX_Y,
  LOW_BARRIER_WIDTH,
  MAX_MULTIPLIER,
  MAX_SPEED,
  PLAYER_Z,
  ROLL_DURATION_SEC,
  SPAWN_Z,
  SPEED_ACCEL_PER_SEC,
  TRACK_SEGMENT_COUNT,
  TRACK_SEGMENT_LENGTH,
  TRAIN_MAX_Y,
  TRAIN_WIDTH,
} from './constants';
import { WaveGenerator } from './spawner';
import { loadProgress, saveProgress } from './storage';
import {
  BurstParticle,
  CoinEntity,
  GamePhase,
  LaneIndex,
  ObstacleEntity,
  PersistedProgress,
  RunSnapshot,
  RunnerRig,
} from './types';
import { WorldAssets } from './worldBuilder';

export class MetroDashEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly assets: WorldAssets;
  private readonly spawner: WaveGenerator;
  private readonly sound: SoundSynth;
  private readonly onSnapshot: (snap: RunSnapshot) => void;

  private readonly trackSegments: THREE.Group[] = [];
  private readonly runner: RunnerRig;
  private obstacles: ObstacleEntity[] = [];
  private coins: CoinEntity[] = [];
  private particles: BurstParticle[] = [];

  private progress: PersistedProgress;
  private phase: GamePhase = 'menu';

  // Runner state
  private targetLane: LaneIndex = 0;
  private playerX = 0;
  private playerY = 0;
  private playerVy = 0;
  private rollTimer = 0;
  private queuedJumpTimer = 0;
  private queuedRollAfterLand = false;
  private runAnimPhase = 0;

  // Run stats
  private speed = BASE_SPEED;
  private distance = 0;
  private bonusScore = 0;
  private runCoins = 0;
  private multiplier = 1;
  private isNewRecord = false;

  // Wave & entity counters
  private distUntilNextWave = 22;
  private nextEntityId = 1;

  // Camera shake
  private shakeTimer = 0;
  private shakeIntensity = 0;

  // Frame loop
  private rafId = 0;
  private lastFrameTs = 0;
  private uiEmitAccum = 0;
  private disposed = false;

  constructor(canvas: HTMLCanvasElement, onSnapshot: (snap: RunSnapshot) => void) {
    this.canvas = canvas;
    this.onSnapshot = onSnapshot;
    this.progress = loadProgress();
    this.sound = new SoundSynth(this.progress.muted);
    this.assets = new WorldAssets();
    this.spawner = new WaveGenerator();

    // Renderer configured for crisp 60 FPS on iPhone Safari
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    // Scene & twilight metro fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b1021);
    this.scene.fog = new THREE.FogExp2(0x0b1021, 0.0145);

    // Camera
    this.camera = new THREE.PerspectiveCamera(
      62,
      window.innerWidth / Math.max(1, window.innerHeight),
      0.1,
      165
    );
    this.camera.position.set(0, CAMERA_BASE_Y, CAMERA_BASE_Z);
    this.camera.lookAt(0, 1.8, CAMERA_LOOK_Z);

    // Lighting
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 1.15);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4d6, 1.35);
    keyLight.position.set(8, 18, 12);
    this.scene.add(keyLight);

    const neonRim = new THREE.DirectionalLight(0x00f5d4, 0.6);
    neonRim.position.set(-10, 6, -15);
    this.scene.add(neonRim);

    // Endless recycled metro track & skyline
    for (let i = 0; i < TRACK_SEGMENT_COUNT; i++) {
      const seg = this.assets.createTrackSegment(i);
      seg.position.z = -i * TRACK_SEGMENT_LENGTH;
      this.trackSegments.push(seg);
      this.scene.add(seg);
    }

    // Runner character
    this.runner = this.assets.createRunnerRig();
    this.runner.root.position.set(0, 0, PLAYER_Z);
    this.scene.add(this.runner.root);

    window.addEventListener('resize', this.handleResize);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    this.emitSnapshot();
    this.lastFrameTs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private readonly handleResize = (): void => {
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);
  };

  private readonly handleVisibilityChange = (): void => {
    if (document.hidden && this.phase === 'playing') {
      this.pause();
    }
  };

  public unlockAudio(): void {
    this.sound.unlock();
  }

  public toggleMute(): void {
    const next = !this.sound.isMuted();
    this.sound.setMuted(next);
    this.progress = { ...this.progress, muted: next };
    saveProgress(this.progress);
    if (!next) {
      this.sound.unlock();
      this.sound.playLaneSwitch();
    }
    this.emitSnapshot();
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  public startRun(): void {
    this.sound.unlock();
    this.clearDynamicEntities();
    this.spawner.reset();

    this.targetLane = 0;
    this.playerX = 0;
    this.playerY = 0;
    this.playerVy = 0;
    this.rollTimer = 0;
    this.queuedJumpTimer = 0;
    this.queuedRollAfterLand = false;

    this.speed = BASE_SPEED;
    this.distance = 0;
    this.bonusScore = 0;
    this.runCoins = 0;
    this.multiplier = 1;
    this.isNewRecord = false;
    this.shakeTimer = 0;
    this.shakeIntensity = 0;

    // Pre-populate opening waves down the track for instant action
    this.distUntilNextWave = 14;
    let cursorZ = -48;
    for (let i = 0; i < 3; i++) {
      const plan = this.spawner.nextWave(this.speed);
      this.materializeWave(plan, cursorZ);
      cursorZ -= plan.spacingAfter;
    }
    this.distUntilNextWave = Math.max(12, Math.abs(cursorZ - SPAWN_Z));

    this.phase = 'playing';
    this.sound.playJump();
    this.emitSnapshot();
  }

  public pause(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    this.emitSnapshot();
  }

  public resume(): void {
    if (this.phase !== 'paused') return;
    this.sound.unlock();
    this.phase = 'playing';
    this.lastFrameTs = performance.now();
    this.emitSnapshot();
  }

  public goToMenu(): void {
    this.clearDynamicEntities();
    this.targetLane = 0;
    this.playerX = 0;
    this.playerY = 0;
    this.playerVy = 0;
    this.rollTimer = 0;
    this.phase = 'menu';
    this.emitSnapshot();
  }

  public moveLeft(): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    if (this.targetLane > -1) {
      this.targetLane = (this.targetLane - 1) as LaneIndex;
      this.sound.playLaneSwitch();
    }
  }

  public moveRight(): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    if (this.targetLane < 1) {
      this.targetLane = (this.targetLane + 1) as LaneIndex;
      this.sound.playLaneSwitch();
    }
  }

  public jump(): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    if (this.playerY <= 0.04) {
      this.executeJump();
    } else {
      // Buffer jump for 140ms so swiping just before touchdown feels effortless
      this.queuedJumpTimer = 0.14;
    }
  }

  public roll(): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    if (this.playerY > 0.08) {
      // Fast-drop slam from mid-air directly into roll!
      this.playerVy = Math.min(this.playerVy, FAST_DROP_VELOCITY);
      this.queuedRollAfterLand = true;
      this.sound.playRoll();
    } else {
      this.rollTimer = ROLL_DURATION_SEC;
      this.sound.playRoll();
    }
  }

  private executeJump(): void {
    this.playerY = 0.01;
    this.playerVy = JUMP_VELOCITY;
    this.rollTimer = 0;
    this.queuedJumpTimer = 0;
    this.queuedRollAfterLand = false;
    this.sound.playJump();
  }

  private clearDynamicEntities(): void {
    for (const obs of this.obstacles) {
      this.scene.remove(obs.mesh);
    }
    for (const coin of this.coins) {
      this.scene.remove(coin.mesh);
    }
    for (const p of this.particles) {
      this.scene.remove(p.mesh);
    }
    this.obstacles = [];
    this.coins = [];
    this.particles = [];
  }

  private materializeWave(plan: ReturnType<WaveGenerator['nextWave']>, baseZ: number): void {
    for (const item of plan.obstacles) {
      const id = this.nextEntityId++;
      const mesh = this.assets.createObstacleMesh(item.kind, id);
      const z = baseZ + item.zOffset;
      mesh.position.set(LANE_X[item.lane], 0, z);
      this.scene.add(mesh);

      let width = LOW_BARRIER_WIDTH;
      let minY = 0;
      let maxY = LOW_BARRIER_MAX_Y;
      if (item.kind === 'high_barrier') {
        width = HIGH_BARRIER_WIDTH;
        minY = HIGH_BARRIER_MIN_Y;
        maxY = HIGH_BARRIER_MAX_Y;
      } else if (item.kind === 'train') {
        width = TRAIN_WIDTH;
        minY = 0;
        maxY = TRAIN_MAX_Y;
      }

      this.obstacles.push({
        id,
        kind: item.kind,
        lane: item.lane,
        z,
        length: item.length,
        width,
        minY,
        maxY,
        mesh,
      });
    }

    for (const c of plan.coins) {
      const id = this.nextEntityId++;
      const mesh = this.assets.createCoinMesh();
      const x = LANE_X[c.lane];
      const z = baseZ + c.zOffset;
      mesh.position.set(x, c.y, z);
      this.scene.add(mesh);
      this.coins.push({
        id,
        lane: c.lane,
        x,
        y: c.y,
        z,
        collected: false,
        mesh,
      });
    }
  }

  private spawnCoinBurst(x: number, y: number, z: number): void {
    const count = 9;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const mat = i % 3 === 0 ? this.assets.matParticleCyan : this.assets.matParticleGold;
      const mesh = new THREE.Mesh(this.assets.particleGeo, mat);
      mesh.position.set(x, y, z);
      this.scene.add(mesh);
      const spd = 2.4 + Math.random() * 2.8;
      this.particles.push({
        mesh,
        vx: Math.cos(angle) * spd,
        vy: 2.2 + Math.random() * 3.4,
        vz: Math.sin(angle) * spd * 0.7,
        life: 0,
        maxLife: 0.36 + Math.random() * 0.16,
      });
    }
  }

  private getCurrentScore(): number {
    return Math.floor(this.distance * 1.4 * this.multiplier + this.bonusScore);
  }

  private triggerGameOver(): void {
    this.phase = 'gameover';
    this.shakeTimer = 0.46;
    this.shakeIntensity = 0.52;
    this.sound.playCrash();

    const finalScore = this.getCurrentScore();
    this.isNewRecord = finalScore > this.progress.highScore;
    this.progress = {
      highScore: Math.max(this.progress.highScore, finalScore),
      totalCoins: this.progress.totalCoins + this.runCoins,
      muted: this.sound.isMuted(),
    };
    saveProgress(this.progress);
    this.emitSnapshot();
  }

  private emitSnapshot(): void {
    this.onSnapshot({
      phase: this.phase,
      score: this.getCurrentScore(),
      distance: Math.floor(this.distance),
      coins: this.runCoins,
      multiplier: this.multiplier,
      speed: Number((this.speed / BASE_SPEED).toFixed(1)),
      highScore: Math.max(this.progress.highScore, this.getCurrentScore()),
      totalCoins: this.progress.totalCoins,
      isNewRecord: this.isNewRecord,
      muted: this.sound.isMuted(),
    });
  }

  private readonly loop = (ts: number): void => {
    if (this.disposed) return;
    const rawDt = (ts - this.lastFrameTs) / 1000;
    this.lastFrameTs = ts;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    if (this.phase === 'playing') {
      this.updatePlaying(dt);
    } else if (this.phase === 'menu') {
      this.updateMenuIdle(dt, ts * 0.001);
    } else if (this.phase === 'gameover') {
      this.updateParticles(dt);
      this.updateCamera(dt);
    }

    this.renderer.render(this.scene, this.camera);
    this.rafId = requestAnimationFrame(this.loop);
  };

  private updateMenuIdle(dt: number, elapsedSec: number): void {
    this.scrollTracks(BASE_SPEED * 0.55 * dt);
    this.runAnimPhase += dt * 10;
    this.animateRunner(dt, 0);
    this.camera.position.set(
      Math.sin(elapsedSec * 0.65) * 1.4,
      CAMERA_BASE_Y + 0.35 + Math.sin(elapsedSec * 0.9) * 0.18,
      CAMERA_BASE_Z + 0.8
    );
    this.camera.lookAt(0, 1.7, -8);
  }

  private scrollTracks(dz: number): void {
    let minZ = Infinity;
    for (const seg of this.trackSegments) {
      seg.position.z += dz;
      if (seg.position.z < minZ) {
        minZ = seg.position.z;
      }
    }
    for (const seg of this.trackSegments) {
      if (seg.position.z > TRACK_SEGMENT_LENGTH) {
        minZ -= TRACK_SEGMENT_LENGTH;
        seg.position.z = minZ;
      }
    }
  }

  private updatePlaying(dt: number): void {
    // 1. Speed ramp & distance
    this.speed = Math.min(MAX_SPEED, this.speed + SPEED_ACCEL_PER_SEC * dt);
    const dz = this.speed * dt;
    this.distance += dz;
    this.scrollTracks(dz);

    // 2. Smooth lane lerp + banking tilt
    const desiredX = LANE_X[this.targetLane];
    const prevX = this.playerX;
    this.playerX += (desiredX - this.playerX) * (1 - Math.exp(-LANE_LERP_SPEED * dt));
    const lateralVel = (this.playerX - prevX) / dt;

    // 3. Vertical jump / fast-drop gravity & roll timers
    if (this.queuedJumpTimer > 0) {
      this.queuedJumpTimer = Math.max(0, this.queuedJumpTimer - dt);
    }

    if (this.playerY > 0 || this.playerVy > 0) {
      this.playerVy -= GRAVITY * dt;
      this.playerY += this.playerVy * dt;
      if (this.playerY <= 0) {
        this.playerY = 0;
        this.playerVy = 0;
        if (this.queuedRollAfterLand) {
          this.queuedRollAfterLand = false;
          this.rollTimer = ROLL_DURATION_SEC;
        } else if (this.queuedJumpTimer > 0) {
          this.executeJump();
        }
      }
    }

    if (this.rollTimer > 0) {
      this.rollTimer = Math.max(0, this.rollTimer - dt);
    }

    // 4. Runner animation
    this.runAnimPhase += dt * (this.speed * 0.65);
    this.animateRunner(dt, lateralVel);

    // 5. Wave spawning
    this.distUntilNextWave -= dz;
    if (this.distUntilNextWave <= 0) {
      const plan = this.spawner.nextWave(this.speed);
      this.materializeWave(plan, SPAWN_Z);
      this.distUntilNextWave = plan.spacingAfter;
    }

    // 6. Move obstacles & test collisions
    const collider = {
      x: this.playerX,
      y: this.playerY,
      isRolling: this.rollTimer > 0 && this.playerY <= 0.12,
    };

    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const obs = this.obstacles[i];
      obs.z += dz;
      obs.mesh.position.z = obs.z;

      if (checkObstacleCollision(collider, obs)) {
        this.triggerGameOver();
        return;
      }

      if (obs.z - obs.length * 0.5 > DESPAWN_Z) {
        this.scene.remove(obs.mesh);
        this.obstacles.splice(i, 1);
      }
    }

    // 7. Move, spin & collect coins
    const playerCenterY = this.playerY + (collider.isRolling ? 0.55 : 0.95);
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const coin = this.coins[i];
      coin.z += dz;
      coin.mesh.position.z = coin.z;
      coin.mesh.rotation.y += 3.8 * dt;

      if (!coin.collected) {
        const dx = coin.x - this.playerX;
        const dy = coin.y - playerCenterY;
        const dzCoin = coin.z - PLAYER_Z;
        if (dx * dx + dy * dy + dzCoin * dzCoin <= COIN_COLLECT_DIST_SQ) {
          coin.collected = true;
          this.scene.remove(coin.mesh);
          this.coins.splice(i, 1);

          this.runCoins += 1;
          const nextMult = Math.min(
            MAX_MULTIPLIER,
            1 + Math.floor(this.runCoins / COINS_PER_MULTIPLIER_STEP)
          );
          if (nextMult > this.multiplier) {
            this.multiplier = nextMult;
            this.sound.playMultiplierUp();
          } else {
            this.sound.playCoin();
          }
          this.bonusScore += COIN_BASE_POINTS * this.multiplier;
          this.spawnCoinBurst(coin.x, coin.y, PLAYER_Z);
          continue;
        }
      }

      if (coin.z > DESPAWN_Z) {
        this.scene.remove(coin.mesh);
        this.coins.splice(i, 1);
      }
    }

    // 8. Particles & camera follow
    this.updateParticles(dt);
    this.updateCamera(dt);

    // 9. Throttled HUD updates (~15 Hz for ultra-low DOM overhead)
    this.uiEmitAccum += dt;
    if (this.uiEmitAccum >= 0.065) {
      this.uiEmitAccum = 0;
      this.emitSnapshot();
    }
  }

  private animateRunner(dt: number, lateralVel: number): void {
    const isAirborne = this.playerY > 0.06;
    const isRolling = this.rollTimer > 0 && !isAirborne;

    this.runner.root.position.set(this.playerX, this.playerY, PLAYER_Z);

    // Contact shadow stays on ground and scales down with jump height
    this.runner.shadow.position.y = -this.playerY + 0.04;
    const shadowScale = Math.max(0.32, 1 - this.playerY * 0.24);
    this.runner.shadow.scale.set(shadowScale, shadowScale, 1);

    // Banking lean during lane switches
    const targetTilt = Math.max(-0.26, Math.min(0.26, -lateralVel * 0.016));
    this.runner.body.rotation.z += (targetTilt - this.runner.body.rotation.z) * Math.min(1, dt * 16);

    if (isRolling) {
      this.runner.body.scale.y += (0.48 - this.runner.body.scale.y) * Math.min(1, dt * 20);
      this.runner.body.rotation.x += (-0.55 - this.runner.body.rotation.x) * Math.min(1, dt * 18);
      this.runner.leftLeg.rotation.x = 0.6;
      this.runner.rightLeg.rotation.x = -0.6;
      this.runner.leftArm.rotation.x = -0.8;
      this.runner.rightArm.rotation.x = -0.8;
    } else if (isAirborne) {
      this.runner.body.scale.y += (1 - this.runner.body.scale.y) * Math.min(1, dt * 18);
      this.runner.body.rotation.x += (-0.14 - this.runner.body.rotation.x) * Math.min(1, dt * 12);
      this.runner.leftLeg.rotation.x = 0.72;
      this.runner.rightLeg.rotation.x = -0.45;
      this.runner.leftArm.rotation.x = -1.1;
      this.runner.rightArm.rotation.x = -0.9;
    } else {
      const swing = Math.sin(this.runAnimPhase);
      this.runner.body.scale.y += (1 - this.runner.body.scale.y) * Math.min(1, dt * 18);
      this.runner.body.position.y = Math.abs(Math.cos(this.runAnimPhase)) * 0.09;
      this.runner.body.rotation.x += (-0.12 - this.runner.body.rotation.x) * Math.min(1, dt * 14);
      this.runner.leftLeg.rotation.x = swing * 0.92;
      this.runner.rightLeg.rotation.x = -swing * 0.92;
      this.runner.leftArm.rotation.x = -swing * 0.82;
      this.runner.rightArm.rotation.x = swing * 0.82;
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= 14 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += 7 * dt;
      p.mesh.rotation.y += 9 * dt;
      const s = Math.max(0.01, 1 - p.life / p.maxLife);
      p.mesh.scale.setScalar(s);
    }
  }

  private updateCamera(dt: number): void {
    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      const power = (this.shakeTimer / 0.46) * this.shakeIntensity;
      shakeX = (Math.random() * 2 - 1) * power;
      shakeY = (Math.random() * 2 - 1) * power;
    }

    const targetCamX = this.playerX * 0.56;
    const targetCamY = CAMERA_BASE_Y + this.playerY * 0.34;
    this.camera.position.x += (targetCamX - this.camera.position.x) * Math.min(1, dt * 9) + shakeX;
    this.camera.position.y += (targetCamY - this.camera.position.y) * Math.min(1, dt * 9) + shakeY;
    this.camera.position.z = CAMERA_BASE_Z;
    this.camera.lookAt(this.playerX * 0.32, 1.7 + this.playerY * 0.25, CAMERA_LOOK_Z);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.renderer.dispose();
  }
}
