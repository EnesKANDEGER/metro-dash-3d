import * as THREE from 'three';

import {
  COIN_RADIUS,
  HIGH_BARRIER_MAX_Y,
  HIGH_BARRIER_MIN_Y,
  HIGH_BARRIER_WIDTH,
  LANES,
  LANE_WIDTH,
  LANE_X,
  LOW_BARRIER_MAX_Y,
  LOW_BARRIER_WIDTH,
  TRACK_SEGMENT_LENGTH,
  TRAIN_LENGTH,
  TRAIN_MAX_Y,
  TRAIN_WIDTH,
} from './constants';
import { ObstacleKind, RunnerRig } from './types';

/**
 * Shared procedural Three.js geometry & material factory.
 * Reuses geometries/materials across spawns for zero GC stutter at 60 FPS on iPhone Safari.
 */
export class WorldAssets {
  // Shared materials
  private readonly matGround = new THREE.MeshStandardMaterial({ color: 0x161d30, roughness: 0.92, metalness: 0.05 });
  private readonly matBallast = new THREE.MeshStandardMaterial({ color: 0x1e273e, roughness: 0.95 });
  private readonly matSleeper = new THREE.MeshStandardMaterial({ color: 0x3b2f2a, roughness: 0.9 });
  private readonly matRail = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.85 });
  private readonly matCurb = new THREE.MeshStandardMaterial({ color: 0x26324d, roughness: 0.7 });
  private readonly matNeonCyan = new THREE.MeshStandardMaterial({
    color: 0x00f5d4,
    emissive: 0x00d9be,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  private readonly matNeonPink = new THREE.MeshStandardMaterial({
    color: 0xff2e93,
    emissive: 0xff2e93,
    emissiveIntensity: 0.85,
    roughness: 0.25,
  });
  private readonly matNeonAmber = new THREE.MeshStandardMaterial({
    color: 0xffd60a,
    emissive: 0xffb703,
    emissiveIntensity: 0.75,
    roughness: 0.25,
  });
  private readonly matPole = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5, metalness: 0.6 });
  private readonly matLampGlow = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });

  // Barrier materials
  private readonly matHazardRed = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 });
  private readonly matHazardWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
  private readonly matSteelDark = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.65 });
  private readonly matGantryBlue = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    emissive: 0x0369a1,
    emissiveIntensity: 0.35,
    roughness: 0.35,
  });

  // Train liveries
  private readonly trainBodyMats = [
    new THREE.MeshStandardMaterial({ color: 0x1d7dfa, roughness: 0.35, metalness: 0.2 }),
    new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.35, metalness: 0.2 }),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.2 }),
    new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.35, metalness: 0.2 }),
  ];
  private readonly matTrainRoof = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.5, metalness: 0.3 });
  private readonly matTrainGlass = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    emissive: 0x1e3a5f,
    emissiveIntensity: 0.4,
    roughness: 0.15,
    metalness: 0.8,
  });
  private readonly matTrainUnder = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 });
  private readonly matHeadlight = new THREE.MeshBasicMaterial({ color: 0xfff8d6 });

  // Building materials
  private readonly buildingMats = [
    new THREE.MeshStandardMaterial({ color: 0x16213e, roughness: 0.85 }),
    new THREE.MeshStandardMaterial({ color: 0x1b2845, roughness: 0.85 }),
    new THREE.MeshStandardMaterial({ color: 0x1f1d36, roughness: 0.85 }),
    new THREE.MeshStandardMaterial({ color: 0x132a3e, roughness: 0.85 }),
  ];
  private readonly windowMats = [
    new THREE.MeshBasicMaterial({ color: 0xffe08a }),
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc }),
    new THREE.MeshBasicMaterial({ color: 0xf9a8d4 }),
  ];

  // Coin & particle geometries/materials
  private readonly coinGeo = new THREE.CylinderGeometry(COIN_RADIUS, COIN_RADIUS, 0.12, 18);
  private readonly coinRimGeo = new THREE.CylinderGeometry(COIN_RADIUS * 0.65, COIN_RADIUS * 0.65, 0.145, 14);
  private readonly matCoinGold = new THREE.MeshStandardMaterial({
    color: 0xffd60a,
    emissive: 0xd97706,
    emissiveIntensity: 0.42,
    roughness: 0.22,
    metalness: 0.78,
  });
  private readonly matCoinCore = new THREE.MeshStandardMaterial({
    color: 0xfff3b0,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.5,
    roughness: 0.2,
    metalness: 0.6,
  });

  public readonly particleGeo = new THREE.OctahedronGeometry(0.14, 0);
  public readonly matParticleGold = new THREE.MeshBasicMaterial({ color: 0xffe066 });
  public readonly matParticleCyan = new THREE.MeshBasicMaterial({ color: 0x00f5d4 });

  // Track geometries
  private readonly groundGeo = new THREE.PlaneGeometry(36, TRACK_SEGMENT_LENGTH);
  private readonly ballastGeo = new THREE.BoxGeometry(LANE_WIDTH - 0.35, 0.08, TRACK_SEGMENT_LENGTH);
  private readonly railGeo = new THREE.BoxGeometry(0.09, 0.1, TRACK_SEGMENT_LENGTH);
  private readonly sleeperGeo = new THREE.BoxGeometry(1.48, 0.07, 0.22);
  private readonly curbGeo = new THREE.BoxGeometry(0.45, 0.42, TRACK_SEGMENT_LENGTH);
  private readonly neonStripGeo = new THREE.BoxGeometry(0.08, 0.08, TRACK_SEGMENT_LENGTH);
  private readonly poleGeo = new THREE.CylinderGeometry(0.07, 0.1, 5.2, 6);
  private readonly lampArmGeo = new THREE.BoxGeometry(1.1, 0.08, 0.12);
  private readonly lampHeadGeo = new THREE.BoxGeometry(0.45, 0.1, 0.24);

  // Barrier geometries
  private readonly lowLegGeo = new THREE.BoxGeometry(0.14, LOW_BARRIER_MAX_Y, 0.18);
  private readonly lowStripeGeo = new THREE.BoxGeometry(LOW_BARRIER_WIDTH / 5, 0.36, 0.16);
  private readonly lowTopBarGeo = new THREE.BoxGeometry(LOW_BARRIER_WIDTH + 0.06, 0.11, 0.2);

  private readonly highPillarGeo = new THREE.BoxGeometry(0.16, HIGH_BARRIER_MAX_Y, 0.18);
  private readonly highPanelGeo = new THREE.BoxGeometry(
    HIGH_BARRIER_WIDTH,
    HIGH_BARRIER_MAX_Y - HIGH_BARRIER_MIN_Y - 0.15,
    0.26
  );
  private readonly highGlowStripGeo = new THREE.BoxGeometry(HIGH_BARRIER_WIDTH - 0.14, 0.13, 0.3);

  // Train geometries
  private readonly trainBodyGeo = new THREE.BoxGeometry(TRAIN_WIDTH, TRAIN_MAX_Y - 0.55, TRAIN_LENGTH);
  private readonly trainRoofGeo = new THREE.BoxGeometry(TRAIN_WIDTH - 0.16, 0.22, TRAIN_LENGTH - 0.2);
  private readonly trainUnderGeo = new THREE.BoxGeometry(TRAIN_WIDTH - 0.26, 0.45, TRAIN_LENGTH - 0.35);
  private readonly trainWindshieldGeo = new THREE.BoxGeometry(TRAIN_WIDTH - 0.34, 0.82, 0.08);
  private readonly trainStripeGeo = new THREE.BoxGeometry(TRAIN_WIDTH + 0.03, 0.24, TRAIN_LENGTH - 0.04);
  private readonly trainLightGeo = new THREE.BoxGeometry(0.32, 0.18, 0.08);
  private readonly trainSideWinGeo = new THREE.BoxGeometry(TRAIN_WIDTH + 0.03, 0.65, 1.55);
  private readonly trainAcGeo = new THREE.BoxGeometry(1.1, 0.22, 1.8);

  constructor() {
    this.coinGeo.rotateX(Math.PI / 2);
    this.coinRimGeo.rotateX(Math.PI / 2);
  }

  public createRunnerRig(): RunnerRig {
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);

    const matSkin = new THREE.MeshStandardMaterial({ color: 0xf4c29f, roughness: 0.7 });
    const matJacket = new THREE.MeshStandardMaterial({ color: 0x00d9be, roughness: 0.45 });
    const matPants = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
    const matShoe = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
    const matCap = new THREE.MeshStandardMaterial({ color: 0xff2e93, roughness: 0.45 });
    const matPack = new THREE.MeshStandardMaterial({ color: 0xff9f1c, roughness: 0.5 });

    // Torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.66, 0.32), matJacket);
    torso.position.y = 1.02;
    body.add(torso);

    // Backpack (visible from behind!)
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 0.22), matPack);
    pack.position.set(0, 1.04, 0.24);
    body.add(pack);

    // Head + backwards cap
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.38), matSkin);
    head.position.y = 1.56;
    body.add(head);

    const capCrown = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.16, 0.42), matCap);
    capCrown.position.set(0, 1.72, 0);
    body.add(capCrown);

    const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.22), matCap);
    capBrim.position.set(0, 1.66, 0.25);
    body.add(capBrim);

    // Arms (pivoted at shoulders)
    const makeArm = (xOffset: number): THREE.Group => {
      const pivot = new THREE.Group();
      pivot.position.set(xOffset, 1.28, 0);
      const upper = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.52, 0.18), matJacket);
      upper.position.y = -0.22;
      pivot.add(upper);
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.16), matSkin);
      hand.position.y = -0.5;
      pivot.add(hand);
      return pivot;
    };

    const leftArm = makeArm(-0.4);
    const rightArm = makeArm(0.4);
    body.add(leftArm, rightArm);

    // Legs (pivoted at hips)
    const makeLeg = (xOffset: number): THREE.Group => {
      const pivot = new THREE.Group();
      pivot.position.set(xOffset, 0.72, 0);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.56, 0.21), matPants);
      leg.position.y = -0.28;
      pivot.add(leg);
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.34), matShoe);
      shoe.position.set(0, -0.62, -0.05);
      pivot.add(shoe);
      return pivot;
    };

    const leftLeg = makeLeg(-0.16);
    const rightLeg = makeLeg(0.16);
    body.add(leftLeg, rightLeg);

    // Ground contact shadow
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.55, 16),
      new THREE.MeshBasicMaterial({ color: 0x050814, transparent: true, opacity: 0.55 })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.04;
    root.add(shadow);

    return { root, body, leftArm, rightArm, leftLeg, rightLeg, shadow };
  }

  public createTrackSegment(index: number): THREE.Group {
    const seg = new THREE.Group();

    // Base roadbed
    const ground = new THREE.Mesh(this.groundGeo, this.matGround);
    ground.rotation.x = -Math.PI / 2;
    seg.add(ground);

    // 3 metro tracks
    for (const lane of LANES) {
      const lx = LANE_X[lane];
      const ballast = new THREE.Mesh(this.ballastGeo, this.matBallast);
      ballast.position.set(lx, 0.02, 0);
      seg.add(ballast);

      const railL = new THREE.Mesh(this.railGeo, this.matRail);
      railL.position.set(lx - 0.56, 0.08, 0);
      const railR = new THREE.Mesh(this.railGeo, this.matRail);
      railR.position.set(lx + 0.56, 0.08, 0);
      seg.add(railL, railR);

      // Wooden sleepers
      const sleeperCount = 10;
      const step = TRACK_SEGMENT_LENGTH / sleeperCount;
      for (let i = 0; i < sleeperCount; i++) {
        const sleeper = new THREE.Mesh(this.sleeperGeo, this.matSleeper);
        sleeper.position.set(lx, 0.055, -TRACK_SEGMENT_LENGTH / 2 + step * (i + 0.5));
        seg.add(sleeper);
      }
    }

    // Side concrete curbs + neon guide rails
    const curbOffset = LANE_WIDTH * 1.5 + 0.55;
    for (const side of [-1, 1] as const) {
      const curb = new THREE.Mesh(this.curbGeo, this.matCurb);
      curb.position.set(side * curbOffset, 0.21, 0);
      seg.add(curb);

      const stripMat = (index + (side > 0 ? 1 : 0)) % 2 === 0 ? this.matNeonCyan : this.matNeonPink;
      const strip = new THREE.Mesh(this.neonStripGeo, stripMat);
      strip.position.set(side * (curbOffset - 0.22), 0.36, 0);
      seg.add(strip);

      // Trackside streetlamp every segment
      const pole = new THREE.Mesh(this.poleGeo, this.matPole);
      pole.position.set(side * (curbOffset + 0.45), 2.6, 0);
      seg.add(pole);

      const arm = new THREE.Mesh(this.lampArmGeo, this.matPole);
      arm.position.set(side * (curbOffset - 0.05), 5.15, 0);
      seg.add(arm);

      const glow = new THREE.Mesh(this.lampHeadGeo, this.matLampGlow);
      glow.position.set(side * (curbOffset - 0.5), 5.08, 0);
      seg.add(glow);

      // City skyline buildings flanking both sides
      for (let b = 0; b < 2; b++) {
        const h = 7 + ((index * 5 + b * 7 + (side > 0 ? 3 : 0)) % 12);
        const w = 4.2 + ((index + b) % 3) * 0.9;
        const d = 8.4;
        const bMat = this.buildingMats[(index + b + (side > 0 ? 1 : 0)) % this.buildingMats.length];
        const building = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bMat);
        const bx = side * (curbOffset + 2.4 + w * 0.5);
        const bz = (b === 0 ? -0.25 : 0.25) * TRACK_SEGMENT_LENGTH;
        building.position.set(bx, h * 0.5, bz);
        seg.add(building);

        // Glowing window strips facing the tracks
        const winMat = this.windowMats[(index + b + (side > 0 ? 2 : 0)) % this.windowMats.length];
        const rows = Math.max(2, Math.floor(h / 2.6));
        for (let r = 0; r < rows; r++) {
          const stripWin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, d * 0.68), winMat);
          stripWin.position.set(bx - side * (w * 0.5 + 0.02), 2.0 + r * 2.1, bz);
          seg.add(stripWin);
        }
      }
    }

    return seg;
  }

  public createObstacleMesh(kind: ObstacleKind, variantSeed: number): THREE.Group {
    if (kind === 'low_barrier') {
      return this.createLowBarrierMesh();
    }
    if (kind === 'high_barrier') {
      return this.createHighBarrierMesh();
    }
    return this.createTrainMesh(variantSeed);
  }

  private createLowBarrierMesh(): THREE.Group {
    const group = new THREE.Group();
    const legL = new THREE.Mesh(this.lowLegGeo, this.matSteelDark);
    legL.position.set(-LOW_BARRIER_WIDTH * 0.44, LOW_BARRIER_MAX_Y * 0.5, 0);
    const legR = new THREE.Mesh(this.lowLegGeo, this.matSteelDark);
    legR.position.set(LOW_BARRIER_WIDTH * 0.44, LOW_BARRIER_MAX_Y * 0.5, 0);
    group.add(legL, legR);

    // Red-and-white hazard stripes
    const segW = LOW_BARRIER_WIDTH / 5;
    for (let i = 0; i < 5; i++) {
      const stripe = new THREE.Mesh(
        this.lowStripeGeo,
        i % 2 === 0 ? this.matHazardRed : this.matHazardWhite
      );
      stripe.position.set(-LOW_BARRIER_WIDTH * 0.5 + segW * (i + 0.5), 0.72, 0);
      group.add(stripe);
    }

    // Glowing neon top bar (jump visual cue)
    const topBar = new THREE.Mesh(this.lowTopBarGeo, this.matNeonPink);
    topBar.position.y = LOW_BARRIER_MAX_Y - 0.04;
    group.add(topBar);

    return group;
  }

  private createHighBarrierMesh(): THREE.Group {
    const group = new THREE.Group();
    const halfW = HIGH_BARRIER_WIDTH * 0.48;

    const pillarL = new THREE.Mesh(this.highPillarGeo, this.matSteelDark);
    pillarL.position.set(-halfW, HIGH_BARRIER_MAX_Y * 0.5, 0);
    const pillarR = new THREE.Mesh(this.highPillarGeo, this.matSteelDark);
    pillarR.position.set(halfW, HIGH_BARRIER_MAX_Y * 0.5, 0);
    group.add(pillarL, pillarR);

    const panelCenterY = (HIGH_BARRIER_MIN_Y + HIGH_BARRIER_MAX_Y) * 0.5 + 0.06;
    const panel = new THREE.Mesh(this.highPanelGeo, this.matGantryBlue);
    panel.position.y = panelCenterY;
    group.add(panel);

    // Bright amber bottom clearance strip ("ROLL UNDER!")
    const bottomStrip = new THREE.Mesh(this.highGlowStripGeo, this.matNeonAmber);
    bottomStrip.position.y = HIGH_BARRIER_MIN_Y + 0.1;
    group.add(bottomStrip);

    const topStrip = new THREE.Mesh(this.highGlowStripGeo, this.matNeonCyan);
    topStrip.position.y = HIGH_BARRIER_MAX_Y - 0.08;
    group.add(topStrip);

    return group;
  }

  private createTrainMesh(variantSeed: number): THREE.Group {
    const group = new THREE.Group();
    const bodyMat = this.trainBodyMats[Math.abs(variantSeed) % this.trainBodyMats.length];

    const under = new THREE.Mesh(this.trainUnderGeo, this.matTrainUnder);
    under.position.y = 0.25;
    group.add(under);

    const body = new THREE.Mesh(this.trainBodyGeo, bodyMat);
    body.position.y = 0.45 + (TRAIN_MAX_Y - 0.55) * 0.5;
    group.add(body);

    const roof = new THREE.Mesh(this.trainRoofGeo, this.matTrainRoof);
    roof.position.y = TRAIN_MAX_Y - 0.08;
    group.add(roof);

    // Accent racing stripe
    const stripe = new THREE.Mesh(this.trainStripeGeo, this.matNeonAmber);
    stripe.position.y = 1.45;
    group.add(stripe);

    // Front face (facing player at +Z)
    const frontZ = TRAIN_LENGTH * 0.5 + 0.02;
    const windshield = new THREE.Mesh(this.trainWindshieldGeo, this.matTrainGlass);
    windshield.position.set(0, 2.25, frontZ);
    group.add(windshield);

    const lightL = new THREE.Mesh(this.trainLightGeo, this.matHeadlight);
    lightL.position.set(-0.62, 1.02, frontZ);
    const lightR = new THREE.Mesh(this.trainLightGeo, this.matHeadlight);
    lightR.position.set(0.62, 1.02, frontZ);
    group.add(lightL, lightR);

    // Side passenger windows
    for (let i = -2; i <= 2; i++) {
      const win = new THREE.Mesh(this.trainSideWinGeo, this.matTrainGlass);
      win.position.set(0, 2.2, i * 2.35);
      group.add(win);
    }

    // Roof AC pods
    for (const zOff of [-3.5, 3.5]) {
      const ac = new THREE.Mesh(this.trainAcGeo, this.matSteelDark);
      ac.position.set(0, TRAIN_MAX_Y + 0.08, zOff);
      group.add(ac);
    }

    return group;
  }

  public createCoinMesh(): THREE.Group {
    const group = new THREE.Group();
    const outer = new THREE.Mesh(this.coinGeo, this.matCoinGold);
    const core = new THREE.Mesh(this.coinRimGeo, this.matCoinCore);
    group.add(outer, core);
    return group;
  }
}
