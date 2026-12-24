import './styles.css';

import { MetroDashEngine } from './game/engine';
import { HudController } from './ui/hud';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
const uiRoot = document.getElementById('ui-root') as HTMLElement | null;

if (!canvas || !uiRoot) {
  throw new Error('Metro Dash 3D mount elements missing in index.html');
}

let engine!: MetroDashEngine;

const hud = new HudController(uiRoot, {
  onStart: () => engine.startRun(),
  onPause: () => engine.pause(),
  onResume: () => engine.resume(),
  onRestart: () => engine.startRun(),
  onMenu: () => engine.goToMenu(),
  onToggleMute: () => engine.toggleMute(),
});

engine = new MetroDashEngine(canvas, (snapshot) => {
  hud.render(snapshot);
});

// ---------------------------------------------------------------------------
// Ultra-responsive iPhone Safari Touch Swipe Controls
// Prevents pull-to-refresh & scroll bounce via non-passive touchmove preventDefault
// ---------------------------------------------------------------------------
const SWIPE_THRESHOLD_PX = 24;
let touchStartX = 0;
let touchStartY = 0;
let touchConsumed = false;

canvas.addEventListener(
  'touchstart',
  (e: TouchEvent) => {
    engine.unlockAudio();
    if (e.touches.length === 0) return;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
    touchConsumed = false;
  },
  { passive: true }
);

canvas.addEventListener(
  'touchmove',
  (e: TouchEvent) => {
    if (e.cancelable) {
      e.preventDefault();
    }
    if (touchConsumed || e.touches.length === 0 || engine.getPhase() !== 'playing') {
      return;
    }

    const dx = e.touches[0].clientX - touchStartX;
    const dy = e.touches[0].clientY - touchStartY;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (absX < SWIPE_THRESHOLD_PX && absY < SWIPE_THRESHOLD_PX) {
      return;
    }

    touchConsumed = true;
    if (absX >= absY) {
      if (dx < 0) {
        engine.moveLeft();
      } else {
        engine.moveRight();
      }
    } else if (dy < 0) {
      engine.jump();
    } else {
      engine.roll();
    }
  },
  { passive: false }
);

// Prevent accidental iOS Safari page rubber-banding anywhere on the viewport
document.addEventListener(
  'touchmove',
  (e: TouchEvent) => {
    if (e.cancelable) {
      e.preventDefault();
    }
  },
  { passive: false }
);

// ---------------------------------------------------------------------------
// Desktop PC Testing: Keyboard Arrows / WASD / Space / Escape
// ---------------------------------------------------------------------------
window.addEventListener('keydown', (e: KeyboardEvent) => {
  const phase = engine.getPhase();
  switch (e.key) {
    case 'ArrowLeft':
    case 'a':
    case 'A':
      e.preventDefault();
      engine.moveLeft();
      break;
    case 'ArrowRight':
    case 'd':
    case 'D':
      e.preventDefault();
      engine.moveRight();
      break;
    case 'ArrowUp':
    case 'w':
    case 'W':
    case ' ':
      e.preventDefault();
      if (phase === 'playing') {
        engine.jump();
      } else if (phase === 'menu' || phase === 'gameover') {
        engine.startRun();
      }
      break;
    case 'ArrowDown':
    case 's':
    case 'S':
      e.preventDefault();
      engine.roll();
      break;
    case 'Escape':
    case 'p':
    case 'P':
      e.preventDefault();
      if (phase === 'playing') {
        engine.pause();
      } else if (phase === 'paused') {
        engine.resume();
      }
      break;
    case 'Enter':
      if (phase === 'menu' || phase === 'gameover') {
        e.preventDefault();
        engine.startRun();
      }
      break;
    case 'm':
    case 'M':
      engine.toggleMute();
      break;
  }
});
