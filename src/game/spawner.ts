import {
  HIGH_BARRIER_LENGTH,
  LANES,
  LOW_BARRIER_LENGTH,
  TRAIN_LENGTH,
} from './constants';
import { CoinSpec, LaneIndex, ObstacleKind, WaveItemSpec, WavePlan } from './types';

/**
 * Pure procedural wave planner that mathematically guarantees >= 1 passable lane
 * on every generated obstacle wave (even across staggered multi-unit trains).
 */
export class WaveGenerator {
  private laneTrainClearDist: Record<LaneIndex, number> = { [-1]: 0, [0]: 0, [1]: 0 };
  private currentDist = 0;
  private waveCount = 0;

  public reset(): void {
    this.laneTrainClearDist = { [-1]: 0, [0]: 0, [1]: 0 };
    this.currentDist = 0;
    this.waveCount = 0;
  }

  public nextWave(speed: number, rng: () => number = Math.random): WavePlan {
    this.waveCount += 1;
    const obstacles: WaveItemSpec[] = [];
    const coins: CoinSpec[] = [];

    // Identify lanes currently NOT occupied by an ongoing train from a previous wave
    const availableLanes = LANES.filter((l) => this.laneTrainClearDist[l] <= this.currentDist + 2.5);

    // Safety fallback: if somehow all lanes were near a train tail, emit a clean coin-only sprint
    if (availableLanes.length === 0) {
      const safeLane = LANES[Math.floor(rng() * LANES.length)];
      for (let i = 0; i < 5; i++) {
        coins.push({ lane: safeLane, y: 1.0, zOffset: -i * 2.2 });
      }
      const spacing = 18;
      this.currentDist += spacing;
      return { obstacles, coins, spacingAfter: spacing };
    }

    // Always reserve at least 1 guaranteed open/passable lane
    const safeLane = availableLanes[Math.floor(rng() * availableLanes.length)];
    const otherAvailable = availableLanes.filter((l) => l !== safeLane);

    // Decide pattern based on difficulty progression
    const roll = rng();
    const allowTrains = this.waveCount >= 2;
    const difficultyFactor = Math.min(1, this.waveCount / 22);

    if (allowTrains && roll < 0.38 && otherAvailable.length > 0) {
      // Pattern A: 1 or 2 trains on non-safe lanes, coins guiding through safe lane
      const trainCount = otherAvailable.length === 2 && rng() < 0.4 + difficultyFactor * 0.35 ? 2 : 1;
      const chosen = otherAvailable.slice(0, trainCount);

      for (const lane of chosen) {
        obstacles.push({
          lane,
          kind: 'train',
          zOffset: -TRAIN_LENGTH * 0.5,
          length: TRAIN_LENGTH,
        });
        this.laneTrainClearDist[lane] = this.currentDist + TRAIN_LENGTH + 4.5;
      }

      // Optionally place a jumpable or rollable barrier on the safe lane at higher difficulty
      if (this.waveCount >= 5 && rng() < 0.35) {
        const safeKind: ObstacleKind = rng() < 0.55 ? 'low_barrier' : 'high_barrier';
        obstacles.push({
          lane: safeLane,
          kind: safeKind,
          zOffset: -4.0,
          length: safeKind === 'low_barrier' ? LOW_BARRIER_LENGTH : HIGH_BARRIER_LENGTH,
        });
        this.addActionCoins(coins, safeLane, safeKind, -4.0);
      } else {
        for (let i = 0; i < 6; i++) {
          coins.push({ lane: safeLane, y: 1.0, zOffset: -i * 2.15 });
        }
      }
    } else if (roll < 0.72) {
      // Pattern B: Low jump barriers across 1-2 lanes + jump-arc coins
      const blockCount = otherAvailable.length > 0 && rng() < 0.65 ? Math.min(2, otherAvailable.length) : 1;
      const targetLanes = otherAvailable.length > 0 ? otherAvailable.slice(0, blockCount) : [safeLane];

      for (const lane of targetLanes) {
        obstacles.push({
          lane,
          kind: 'low_barrier',
          zOffset: 0,
          length: LOW_BARRIER_LENGTH,
        });
      }

      // Put a rewarding jump-arc of coins over one low barrier!
      const arcLane = targetLanes[0];
      this.addActionCoins(coins, arcLane, 'low_barrier', 0);

      // Also line a few ground coins in the completely clear lane
      if (safeLane !== arcLane && rng() < 0.5) {
        for (let i = 0; i < 4; i++) {
          coins.push({ lane: safeLane, y: 1.0, zOffset: -2 - i * 2.2 });
        }
      }
    } else {
      // Pattern C: High roll-under barriers + low coin trail underneath
      const targetLanes =
        otherAvailable.length > 0
          ? otherAvailable.slice(0, rng() < 0.55 ? otherAvailable.length : 1)
          : [safeLane];

      for (const lane of targetLanes) {
        obstacles.push({
          lane,
          kind: 'high_barrier',
          zOffset: 0,
          length: HIGH_BARRIER_LENGTH,
        });
      }

      this.addActionCoins(coins, targetLanes[0], 'high_barrier', 0);

      // Occasional side train on remaining non-safe lane
      if (allowTrains && otherAvailable.length === 2 && targetLanes.length === 1 && rng() < 0.45) {
        const trainLane = otherAvailable[1];
        obstacles.push({
          lane: trainLane,
          kind: 'train',
          zOffset: -TRAIN_LENGTH * 0.5,
          length: TRAIN_LENGTH,
        });
        this.laneTrainClearDist[trainLane] = this.currentDist + TRAIN_LENGTH + 4.5;
      }
    }

    // Speed-scaled spacing so reaction time stays fair as speed ramps up
    const baseSpacing = 17.5 + (speed - 20) * 0.42;
    const spacingAfter = Math.max(17, Math.min(31, baseSpacing + rng() * 5.5));
    this.currentDist += spacingAfter;

    return { obstacles, coins, spacingAfter };
  }

  private addActionCoins(
    coins: CoinSpec[],
    lane: LaneIndex,
    kind: ObstacleKind,
    centerZOffset: number
  ): void {
    if (kind === 'low_barrier') {
      // Parabolic jump arc guiding player cleanly over the low barrier
      const offsets = [-4.2, -2.1, 0, 2.1, 4.2];
      const heights = [1.1, 2.05, 2.55, 2.05, 1.1];
      for (let i = 0; i < offsets.length; i++) {
        coins.push({ lane, y: heights[i], zOffset: centerZOffset + offsets[i] });
      }
    } else if (kind === 'high_barrier') {
      // Low roll trail underneath the overhead gantry
      for (let i = -2; i <= 2; i++) {
        coins.push({ lane, y: 0.62, zOffset: centerZOffset + i * 2.0 });
      }
    }
  }
}
