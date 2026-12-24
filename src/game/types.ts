import type * as THREE from 'three';

export type LaneIndex = -1 | 0 | 1;

export type GamePhase = 'menu' | 'playing' | 'paused' | 'gameover';

export type ObstacleKind = 'low_barrier' | 'high_barrier' | 'train';

export interface ObstacleEntity {
  id: number;
  kind: ObstacleKind;
  lane: LaneIndex;
  z: number;
  length: number;
  width: number;
  minY: number;
  maxY: number;
  mesh: THREE.Object3D;
}

export interface CoinEntity {
  id: number;
  lane: LaneIndex;
  x: number;
  y: number;
  z: number;
  collected: boolean;
  mesh: THREE.Object3D;
}

export interface BurstParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

export interface RunnerRig {
  root: THREE.Group;
  body: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  shadow: THREE.Mesh;
}

export interface RunSnapshot {
  phase: GamePhase;
  score: number;
  distance: number;
  coins: number;
  multiplier: number;
  speed: number;
  highScore: number;
  totalCoins: number;
  isNewRecord: boolean;
  muted: boolean;
}

export interface PersistedProgress {
  highScore: number;
  totalCoins: number;
  muted: boolean;
}

export interface WaveItemSpec {
  lane: LaneIndex;
  kind: ObstacleKind;
  zOffset: number;
  length: number;
}

export interface CoinSpec {
  lane: LaneIndex;
  y: number;
  zOffset: number;
}

export interface WavePlan {
  obstacles: WaveItemSpec[];
  coins: CoinSpec[];
  spacingAfter: number;
}
