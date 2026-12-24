import {
  LANE_X,
  PLAYER_HALF_DEPTH,
  PLAYER_HALF_WIDTH,
  PLAYER_ROLL_HEIGHT,
  PLAYER_STAND_HEIGHT,
  PLAYER_Z,
} from './constants';
import { ObstacleEntity } from './types';

export interface PlayerCollider {
  x: number;
  y: number;
  isRolling: boolean;
}

/**
 * Forgiving, responsive AABB collision check:
 * - Jumping high enough clears `low_barrier` (minY=0, maxY=1.08)
 * - Rolling lowers player top height to 0.82, sliding cleanly under `high_barrier` (minY=1.18)
 * - Trains block the entire lane vertically and horizontally
 */
export function checkObstacleCollision(
  player: PlayerCollider,
  obs: ObstacleEntity
): boolean {
  const obsX = LANE_X[obs.lane];
  const halfObsW = obs.width * 0.5 - 0.12;
  const halfObsL = obs.length * 0.5 - 0.14;

  // Quick Z rejection
  if (Math.abs(PLAYER_Z - obs.z) > PLAYER_HALF_DEPTH + halfObsL) {
    return false;
  }

  // X overlap check
  if (Math.abs(player.x - obsX) > PLAYER_HALF_WIDTH + halfObsW) {
    return false;
  }

  // Y overlap check
  const playerMinY = player.y + 0.08;
  const playerMaxY = player.y + (player.isRolling ? PLAYER_ROLL_HEIGHT : PLAYER_STAND_HEIGHT);

  return playerMaxY > obs.minY && playerMinY < obs.maxY;
}
