import { LaneIndex } from './types';

export const LANES: readonly LaneIndex[] = [-1, 0, 1];
export const LANE_WIDTH = 2.45;
export const LANE_X: Record<LaneIndex, number> = {
  [-1]: -LANE_WIDTH,
  [0]: 0,
  [1]: LANE_WIDTH,
};

// World flow: player stays at z = 0, world moves toward +Z (past camera at +Z)
export const PLAYER_Z = 0;
export const SPAWN_Z = -105;
export const DESPAWN_Z = 16;

// Track & skyline recycling
export const TRACK_SEGMENT_LENGTH = 20;
export const TRACK_SEGMENT_COUNT = 8;

// Speed curve (units/sec)
export const BASE_SPEED = 20;
export const MAX_SPEED = 48;
export const SPEED_ACCEL_PER_SEC = 0.34;

// Player physics
export const PLAYER_HALF_WIDTH = 0.42;
export const PLAYER_HALF_DEPTH = 0.38;
export const PLAYER_STAND_HEIGHT = 1.72;
export const PLAYER_ROLL_HEIGHT = 0.82;

export const JUMP_VELOCITY = 15.8;
export const GRAVITY = 43.0;
export const FAST_DROP_VELOCITY = -29.0;
export const ROLL_DURATION_SEC = 0.64;
export const LANE_LERP_SPEED = 16.5;

// Obstacle dimensions
export const LOW_BARRIER_WIDTH = 1.95;
export const LOW_BARRIER_LENGTH = 0.72;
export const LOW_BARRIER_MAX_Y = 1.08;

export const HIGH_BARRIER_WIDTH = 2.1;
export const HIGH_BARRIER_LENGTH = 0.78;
export const HIGH_BARRIER_MIN_Y = 1.18;
export const HIGH_BARRIER_MAX_Y = 2.85;

export const TRAIN_WIDTH = 2.08;
export const TRAIN_LENGTH = 13.5;
export const TRAIN_MAX_Y = 3.25;

// Coins & multiplier
export const COIN_RADIUS = 0.42;
export const COIN_COLLECT_DIST_SQ = 1.18 * 1.18;
export const COIN_BASE_POINTS = 15;
export const COINS_PER_MULTIPLIER_STEP = 12;
export const MAX_MULTIPLIER = 5;

// Camera
export const CAMERA_BASE_Y = 4.65;
export const CAMERA_BASE_Z = 7.4;
export const CAMERA_LOOK_Z = -12;
