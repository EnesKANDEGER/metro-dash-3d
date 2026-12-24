import { RunSnapshot } from '../game/types';

export interface HudHandlers {
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onRestart: () => void;
  onMenu: () => void;
  onToggleMute: () => void;
}

export class HudController {
  private readonly root: HTMLElement;
  private readonly handlers: HudHandlers;

  // Cached DOM references for minimal DOM churn during 60 FPS gameplay
  private hudBar!: HTMLElement;
  private scoreVal!: HTMLElement;
  private multBadge!: HTMLElement;
  private speedVal!: HTMLElement;
  private coinVal!: HTMLElement;
  private muteBtn!: HTMLButtonElement;

  private menuOverlay!: HTMLElement;
  private menuBestVal!: HTMLElement;
  private menuCoinsVal!: HTMLElement;

  private pauseOverlay!: HTMLElement;

  private gameOverOverlay!: HTMLElement;
  private goRecordBadge!: HTMLElement;
  private goScoreVal!: HTMLElement;
  private goBestVal!: HTMLElement;
  private goCoinsVal!: HTMLElement;
  private goDistVal!: HTMLElement;
  private goTotalCoinsVal!: HTMLElement;

  constructor(root: HTMLElement, handlers: HudHandlers) {
    this.root = root;
    this.handlers = handlers;
    this.buildDom();
  }

  private buildDom(): void {
    this.root.innerHTML = `
      <!-- Live Playing HUD -->
      <div class="hud-bar hidden" id="hud-bar">
        <div class="hud-left">
          <div class="hud-score-card">
            <span class="hud-label">SKOR</span>
            <span class="hud-score" id="hud-score">0</span>
          </div>
          <div class="hud-chips">
            <span class="mult-badge" id="hud-mult">x1</span>
            <span class="speed-pill" id="hud-speed">1.0x</span>
          </div>
        </div>
        <div class="hud-right">
          <div class="coin-pill">
            <span class="coin-dot"></span>
            <span id="hud-coins">0</span>
          </div>
          <button class="icon-btn" id="btn-mute" aria-label="Sesi Aç/Kapat" type="button">🔊</button>
          <button class="icon-btn" id="btn-pause" aria-label="Duraklat" type="button">⏸</button>
        </div>
      </div>

      <!-- Main Menu Overlay -->
      <div class="overlay" id="menu-overlay">
        <div class="menu-shell">
          <div class="brand-badge">3D ENDLESS RUNNER • PWA</div>
          <h1 class="brand-title">METRO<span>DASH</span> 3D</h1>
          <p class="brand-sub">Trenlerden sıyrıl, bariyerlerden atla, altınları topla!</p>

          <div class="stats-row">
            <div class="stat-pill">
              <span class="stat-lbl">EN YÜKSEK SKOR</span>
              <span class="stat-val accent" id="menu-best">0</span>
            </div>
            <div class="stat-pill">
              <span class="stat-lbl">TOPLAM ALTIN</span>
              <span class="stat-val gold" id="menu-coins">0</span>
            </div>
          </div>

          <button class="primary-cta" id="btn-play" type="button">▶ OYNA</button>

          <div class="controls-card">
            <div class="ctrl-item"><strong>⬅ ➡</strong><span>Şerit Değiştir</span></div>
            <div class="ctrl-item"><strong>⬆</strong><span>Zıpla</span></div>
            <div class="ctrl-item"><strong>⬇</strong><span>Yuvarlan / Hızlı İn</span></div>
          </div>
        </div>
      </div>

      <!-- Pause Overlay -->
      <div class="overlay hidden" id="pause-overlay">
        <div class="modal-card">
          <h2 class="modal-title">Oyun Duraklatıldı</h2>
          <div class="modal-actions">
            <button class="primary-cta" id="btn-resume" type="button">▶ Devam Et</button>
            <button class="secondary-cta" id="btn-pause-restart" type="button">↻ Yeniden Başlat</button>
            <button class="ghost-cta" id="btn-pause-menu" type="button">Ana Menü</button>
          </div>
        </div>
      </div>

      <!-- Game Over Overlay -->
      <div class="overlay hidden" id="gameover-overlay">
        <div class="modal-card">
          <div class="record-badge hidden" id="go-record">🏆 YENİ REKOR!</div>
          <h2 class="modal-title">Oyun Bitti</h2>
          <div class="go-big-score" id="go-score">0</div>
          <div class="go-grid">
            <div class="go-stat">
              <span class="go-val accent" id="go-best">0</span>
              <span class="go-lbl">En Yüksek</span>
            </div>
            <div class="go-stat">
              <span class="go-val gold" id="go-coins">0</span>
              <span class="go-lbl">Bu Koşu Altın</span>
            </div>
            <div class="go-stat">
              <span class="go-val" id="go-dist">0m</span>
              <span class="go-lbl">Mesafe</span>
            </div>
            <div class="go-stat">
              <span class="go-val gold" id="go-total-coins">0</span>
              <span class="go-lbl">Toplam Altın</span>
            </div>
          </div>
          <div class="modal-actions">
            <button class="primary-cta" id="btn-retry" type="button">↻ Tekrar Oyna</button>
            <button class="ghost-cta" id="btn-go-menu" type="button">Ana Menü</button>
          </div>
        </div>
      </div>
    `;

    this.hudBar = this.root.querySelector('#hud-bar')!;
    this.scoreVal = this.root.querySelector('#hud-score')!;
    this.multBadge = this.root.querySelector('#hud-mult')!;
    this.speedVal = this.root.querySelector('#hud-speed')!;
    this.coinVal = this.root.querySelector('#hud-coins')!;
    this.muteBtn = this.root.querySelector('#btn-mute')!;

    this.menuOverlay = this.root.querySelector('#menu-overlay')!;
    this.menuBestVal = this.root.querySelector('#menu-best')!;
    this.menuCoinsVal = this.root.querySelector('#menu-coins')!;

    this.pauseOverlay = this.root.querySelector('#pause-overlay')!;

    this.gameOverOverlay = this.root.querySelector('#gameover-overlay')!;
    this.goRecordBadge = this.root.querySelector('#go-record')!;
    this.goScoreVal = this.root.querySelector('#go-score')!;
    this.goBestVal = this.root.querySelector('#go-best')!;
    this.goCoinsVal = this.root.querySelector('#go-coins')!;
    this.goDistVal = this.root.querySelector('#go-dist')!;
    this.goTotalCoinsVal = this.root.querySelector('#go-total-coins')!;

    // Wire buttons (stop propagation so tapping buttons doesn't trigger swipes)
    const bindBtn = (selector: string, fn: () => void) => {
      const el = this.root.querySelector<HTMLButtonElement>(selector);
      el?.addEventListener('click', (e) => {
        e.stopPropagation();
        fn();
      });
    };

    bindBtn('#btn-play', () => this.handlers.onStart());
    bindBtn('#btn-pause', () => this.handlers.onPause());
    bindBtn('#btn-resume', () => this.handlers.onResume());
    bindBtn('#btn-pause-restart', () => this.handlers.onRestart());
    bindBtn('#btn-pause-menu', () => this.handlers.onMenu());
    bindBtn('#btn-retry', () => this.handlers.onRestart());
    bindBtn('#btn-go-menu', () => this.handlers.onMenu());
    bindBtn('#btn-mute', () => this.handlers.onToggleMute());
  }

  public render(snap: RunSnapshot): void {
    const showHud = snap.phase === 'playing' || snap.phase === 'paused';
    this.hudBar.classList.toggle('hidden', !showHud);
    this.menuOverlay.classList.toggle('hidden', snap.phase !== 'menu');
    this.pauseOverlay.classList.toggle('hidden', snap.phase !== 'paused');
    this.gameOverOverlay.classList.toggle('hidden', snap.phase !== 'gameover');

    this.muteBtn.textContent = snap.muted ? '🔇' : '🔊';

    if (showHud) {
      this.scoreVal.textContent = snap.score.toLocaleString('tr-TR');
      this.multBadge.textContent = `x${snap.multiplier}`;
      this.multBadge.classList.toggle('boosted', snap.multiplier > 1);
      this.speedVal.textContent = `${snap.speed.toFixed(1)}x`;
      this.coinVal.textContent = String(snap.coins);
    }

    if (snap.phase === 'menu') {
      this.menuBestVal.textContent = snap.highScore.toLocaleString('tr-TR');
      this.menuCoinsVal.textContent = snap.totalCoins.toLocaleString('tr-TR');
    }

    if (snap.phase === 'gameover') {
      this.goRecordBadge.classList.toggle('hidden', !snap.isNewRecord);
      this.goScoreVal.textContent = snap.score.toLocaleString('tr-TR');
      this.goBestVal.textContent = snap.highScore.toLocaleString('tr-TR');
      this.goCoinsVal.textContent = String(snap.coins);
      this.goDistVal.textContent = `${snap.distance}m`;
      this.goTotalCoinsVal.textContent = snap.totalCoins.toLocaleString('tr-TR');
    }
  }
}
