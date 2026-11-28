import { t } from '../config/i18n';
import {
  BOOSTER_BUNDLE,
  BOOSTERS_CATALOG,
  IAP_PACKS,
  REWARDED_AD_COINS,
} from '../config/shopCatalog';
import {
  APARTMENT_THEMES,
  FURNITURE_STYLES,
  GHOST_SKINS,
} from '../config/themes';
import { GameController } from '../game/GameController';
import { LEVELS } from '../levels/levelData';
import { LocalSandboxAdapter } from '../platform/PlatformAdapter';
import { GameStore } from '../state/GameStore';
import { BoosterType, GameSnapshot, LevelDef } from '../types';
import {
  ICON_AUTO_MAGNET,
  ICON_CLOSE,
  ICON_COIN,
  ICON_GHOST_BADGE,
  ICON_GIFT,
  ICON_HINT,
  ICON_HOUSE,
  ICON_LOCK,
  ICON_MENU,
  ICON_PHANTOM_LIFT,
  ICON_PLAY,
  ICON_RESTART,
  ICON_SHOP,
  ICON_SOUND_OFF,
  ICON_SOUND_ON,
  ICON_STAR_EMPTY,
  ICON_STAR_FULL,
  ICON_TROPHY,
  ICON_VIDEO,
  renderFurnitureStylePreviewSvg,
  renderGhostSkinPreviewSvg,
  renderThemePreviewSvg,
} from './svgArt';

type ShopTab = 'skins' | 'themes' | 'furniture' | 'boosters';
type ActiveModal = 'none' | 'shop' | 'levels' | 'victory';

function renderStarsHtml(count: number): string {
  let out = '';
  for (let i = 0; i < 3; i++) {
    out += i < count ? ICON_STAR_FULL : ICON_STAR_EMPTY;
  }
  return out;
}

function getBoosterIcon(type: BoosterType): string {
  if (type === 'phantom_lift') return ICON_PHANTOM_LIFT;
  if (type === 'auto_magnet') return ICON_AUTO_MAGNET;
  return ICON_HINT;
}

export class UIManager {
  private root: HTMLElement;
  private store: GameStore;
  private controller: GameController;
  private adapter: LocalSandboxAdapter;

  private activeModal: ActiveModal = 'none';
  private activeShopTab: ShopTab = 'skins';
  private lastSnapshot: GameSnapshot;
  private lastLevel: LevelDef;
  private lastVictory: {
    level: LevelDef;
    stars: number;
    coinsEarned: number;
    elapsedSec: number;
    movesCount: number;
    doubled: boolean;
  } | null = null;

  private toastTimer = 0;
  private toastEl: HTMLDivElement;
  private titleEl: HTMLDivElement;
  private hudEl: HTMLDivElement;
  private modalEl: HTMLDivElement;
  private sandboxOverlayEl: HTMLDivElement;

  constructor(
    root: HTMLElement,
    store: GameStore,
    controller: GameController,
    adapter: LocalSandboxAdapter
  ) {
    this.root = root;
    this.store = store;
    this.controller = controller;
    this.adapter = adapter;
    this.lastSnapshot = controller.getSnapshot();
    this.lastLevel = controller.getCurrentLevel();

    this.titleEl = document.createElement('div');
    this.hudEl = document.createElement('div');
    this.modalEl = document.createElement('div');
    this.sandboxOverlayEl = document.createElement('div');
    this.toastEl = document.createElement('div');
    this.toastEl.className = 'toast-banner hidden';

    this.root.append(
      this.titleEl,
      this.hudEl,
      this.modalEl,
      this.sandboxOverlayEl,
      this.toastEl
    );

    this.adapter.setSandboxCallbacks({
      onRequestRewardedAd: (reason) => this.runSandboxAdModal(reason),
      onRequestIap: (sku) => this.runSandboxIapModal(sku),
    });

    this.controller.setHooks({
      onSnapshot: (snap, lvl) => {
        this.lastSnapshot = snap;
        this.lastLevel = lvl;
        this.render();
      },
      onToast: (msg, tone) => this.showToast(msg, tone),
      onVictory: (res) => {
        this.lastVictory = { ...res, doubled: false };
        this.activeModal = 'victory';
        this.render();
        const save = this.store.getState();
        if (!save.noAds && save.levelsCompletedCount >= 3 && save.levelsCompletedCount % 3 === 0) {
          void this.adapter.showInterstitialAd();
        }
      },
    });

    this.store.subscribe(() => this.render());
    this.render();
  }

  private showToast(msg: string, tone: 'info' | 'success' | 'warn' = 'info'): void {
    this.toastEl.textContent = msg;
    this.toastEl.className = `toast-banner ${tone}`;
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.add('hidden');
    }, 2400);
  }

  private render(): void {
    const save = this.store.getState();
    const dict = t(save.lang);
    const snap = this.lastSnapshot;
    const isTitle = snap.phase === 'TITLE';

    this.renderTitle(isTitle, save, dict);
    this.renderHud(!isTitle, snap, save, dict);
    this.renderModal(save, dict);
  }

  private renderTitle(
    visible: boolean,
    save: ReturnType<GameStore['getState']>,
    dict: ReturnType<typeof t>
  ): void {
    if (!visible) {
      this.titleEl.innerHTML = '';
      return;
    }

    const canDaily = this.store.canClaimDaily();
    const hasProgress = save.highestUnlockedLevel > 0 || save.totalStars > 0;
    const canBuySkin = this.store.canAffordAnyLockedSkin();

    this.titleEl.innerHTML = `
      <div class="title-overlay" data-testid="title-screen">
        <div class="title-top-group">
          <div class="title-top-row">
            <button class="pill pill-btn" data-action="toggle-lang">${save.lang.toUpperCase()}</button>
            <button class="pill pill-btn coin-pill" data-action="open-shop" data-testid="title-coins">
              ${ICON_COIN} <span>${save.coins}</span>
            </button>
            <button class="pill pill-btn" data-action="toggle-sound">
              ${save.soundEnabled ? ICON_SOUND_ON : ICON_SOUND_OFF}
            </button>
          </div>

          <div class="title-hero">
            <h1 class="title-logo">${dict.appTitle}</h1>
            <div class="title-subtitle-pill">${dict.appSubtitle}</div>
          </div>
        </div>

        <div class="title-actions-panel">
          <button class="btn btn-primary btn-hero btn-shine" data-action="play-current" data-testid="btn-play">
            ${ICON_PLAY} ${hasProgress ? `${dict.continueBtn} (${dict.levelPrefix} ${save.highestUnlockedLevel + 1})` : dict.playBtn}
          </button>
          <div class="title-secondary-row">
            <button class="btn btn-secondary" data-action="open-levels" data-testid="btn-levels">
              ${ICON_HOUSE} ${dict.levelsBtn} (${save.totalStars}★)
            </button>
            <button class="btn btn-secondary" data-action="open-shop" data-testid="btn-shop">
              ${ICON_SHOP} ${dict.shopBtn}
              ${canBuySkin ? '<span class="notify-dot"></span>' : ''}
            </button>
          </div>
          <button class="btn btn-gold ${canDaily ? 'btn-shine' : ''}" data-action="claim-daily" data-testid="btn-daily" ${canDaily ? '' : 'disabled'}>
            ${ICON_GIFT} ${canDaily ? dict.dailyBtn : dict.dailyClaimed}
          </button>
        </div>
      </div>
    `;

    this.bindActions(this.titleEl);
  }

  private renderHud(
    visible: boolean,
    snap: GameSnapshot,
    save: ReturnType<GameStore['getState']>,
    dict: ReturnType<typeof t>
  ): void {
    if (!visible) {
      this.hudEl.innerHTML = '';
      return;
    }

    const lvl = this.lastLevel;
    const title = save.lang === 'en' ? lvl.titleEn : lvl.titleRu;
    const pct = snap.totalCount > 0 ? Math.round((snap.placedCount / snap.totalCount) * 100) : 0;

    let bannerText = '';
    if (snap.phase === 'INTRO_PREVIEW' || snap.phase === 'SCRAMBLING') {
      bannerText = `${dict.introGhostBanner} (${dict.tutorialSkip})`;
    } else if (snap.armedBooster === 'phantom_lift') {
      bannerText = dict.liftArmedBanner;
    } else if (snap.phase === 'PLAYING' && snap.movesCount < 2 && (lvl.tutorialRu || lvl.tutorialEn)) {
      bannerText = save.lang === 'en' ? (lvl.tutorialEn ?? '') : (lvl.tutorialRu ?? '');
    }

    const showTip = snap.phase === 'PLAYING' && snap.movesCount < 2;
    const liftCount = save.boosters.phantom_lift ?? 0;
    const magCount = save.boosters.auto_magnet ?? 0;
    const hintCount = save.boosters.hint ?? 0;

    this.hudEl.innerHTML = `
      <div class="hud-top" data-testid="gameplay-hud">
        <div class="hud-group">
          <button class="hud-icon-btn" data-action="open-levels" title="${dict.levelsBtn}" data-testid="hud-levels">${ICON_MENU}</button>
          <button class="hud-icon-btn" data-action="restart-level" title="${dict.replayBtn}" data-testid="hud-restart">${ICON_RESTART}</button>
        </div>

        <div class="hud-level-pill">
          <div class="hud-level-name">${lvl.id}. ${title}</div>
          <div class="hud-progress-row">
            <div class="hud-progress-track">
              <div class="hud-progress-fill" style="width:${pct}%"></div>
            </div>
            <span class="hud-progress-text" data-testid="hud-progress">${snap.placedCount}/${snap.totalCount}</span>
          </div>
        </div>

        <div class="hud-group">
          <button class="pill pill-btn coin-pill" data-action="open-shop" data-testid="hud-shop">
            ${ICON_COIN} <span>${save.coins}</span>
          </button>
          <button class="hud-icon-btn" data-action="toggle-sound" title="${save.soundEnabled ? dict.soundOn : dict.soundOff}">
            ${save.soundEnabled ? ICON_SOUND_ON : ICON_SOUND_OFF}
          </button>
        </div>
      </div>

      ${bannerText ? `<div class="hud-banner">${bannerText}</div>` : ''}

      <div class="hud-bottom">
        ${showTip ? `<div class="controls-tip">${dict.controlsTip}</div>` : ''}
        <div class="booster-dock">
          <div class="booster-item">
            <button class="booster-btn ${snap.armedBooster === 'phantom_lift' ? 'armed' : ''}"
              data-action="booster" data-booster="phantom_lift" data-testid="booster-phantom_lift"
              title="${BOOSTERS_CATALOG.phantom_lift.nameRu}">
              ${ICON_PHANTOM_LIFT}
              <span class="booster-badge ${liftCount === 0 ? 'empty' : ''}">${liftCount > 0 ? liftCount : '+'}</span>
            </button>
            <span class="booster-label">${dict.boosterShortLift}</span>
          </div>

          <div class="booster-item">
            <button class="booster-btn"
              data-action="booster" data-booster="auto_magnet" data-testid="booster-auto_magnet"
              title="${BOOSTERS_CATALOG.auto_magnet.nameRu}">
              ${ICON_AUTO_MAGNET}
              <span class="booster-badge ${magCount === 0 ? 'empty' : ''}">${magCount > 0 ? magCount : '+'}</span>
            </button>
            <span class="booster-label">${dict.boosterShortMagnet}</span>
          </div>

          <div class="booster-item">
            <button class="booster-btn"
              data-action="booster" data-booster="hint" data-testid="booster-hint"
              title="${BOOSTERS_CATALOG.hint.nameRu}">
              ${ICON_HINT}
              <span class="booster-badge ${hintCount === 0 ? 'empty' : ''}">${hintCount > 0 ? hintCount : '+'}</span>
            </button>
            <span class="booster-label">${dict.boosterShortHint}</span>
          </div>
        </div>
      </div>
    `;

    this.bindActions(this.hudEl);
  }

  private renderModal(
    save: ReturnType<GameStore['getState']>,
    dict: ReturnType<typeof t>
  ): void {
    if (this.activeModal === 'none') {
      this.modalEl.innerHTML = '';
      return;
    }

    if (this.activeModal === 'shop') {
      this.modalEl.innerHTML = this.buildShopModalHtml(save, dict);
    } else if (this.activeModal === 'levels') {
      this.modalEl.innerHTML = this.buildLevelsModalHtml(save, dict);
    } else if (this.activeModal === 'victory' && this.lastVictory) {
      this.modalEl.innerHTML = this.buildVictoryModalHtml(save, dict);
    }

    this.bindActions(this.modalEl);
  }

  private buildShopModalHtml(
    save: ReturnType<GameStore['getState']>,
    dict: ReturnType<typeof t>
  ): string {
    const isEn = save.lang === 'en';
    let bodyHtml = '';

    if (this.activeShopTab === 'skins') {
      bodyHtml = `<div class="shop-grid">${GHOST_SKINS.map((s) => {
        const owned = save.ownedGhostSkins.includes(s.id);
        const equipped = save.equippedGhostSkin === s.id;
        return `
          <div class="shop-card ${equipped ? 'equipped' : ''}">
            <div>
              <div class="preview-wrap">${renderGhostSkinPreviewSvg(s)}</div>
              <div class="shop-card-title" style="margin-top:8px">${isEn ? s.nameEn : s.nameRu}</div>
              <div class="shop-card-desc">${isEn ? s.descEn : s.descRu}</div>
            </div>
            <button class="btn btn-sm ${equipped ? 'btn-secondary' : owned ? 'btn-primary' : 'btn-gold'}"
              data-action="buy-skin" data-id="${s.id}" data-testid="shop-skin-${s.id}"
              ${equipped ? 'disabled' : ''}>
              ${equipped ? dict.equippedBadge : owned ? dict.equipBtn : `${ICON_COIN} ${s.price}`}
            </button>
          </div>`;
      }).join('')}</div>`;
    } else if (this.activeShopTab === 'themes') {
      bodyHtml = `<div class="shop-grid">${APARTMENT_THEMES.map((th) => {
        const owned = save.ownedThemes.includes(th.id);
        const equipped = save.equippedTheme === th.id;
        return `
          <div class="shop-card ${equipped ? 'equipped' : ''}">
            <div>
              <div class="preview-wrap">${renderThemePreviewSvg(th)}</div>
              <div class="shop-card-title" style="margin-top:8px">${isEn ? th.nameEn : th.nameRu}</div>
              <div class="shop-card-desc">${isEn ? th.descEn : th.descRu}</div>
            </div>
            <button class="btn btn-sm ${equipped ? 'btn-secondary' : owned ? 'btn-primary' : 'btn-gold'}"
              data-action="buy-theme" data-id="${th.id}" data-testid="shop-theme-${th.id}"
              ${equipped ? 'disabled' : ''}>
              ${equipped ? dict.equippedBadge : owned ? dict.equipBtn : `${ICON_COIN} ${th.price}`}
            </button>
          </div>`;
      }).join('')}</div>`;
    } else if (this.activeShopTab === 'furniture') {
      bodyHtml = `<div class="shop-grid">${FURNITURE_STYLES.map((fs) => {
        const owned = save.ownedFurnitureStyles.includes(fs.id);
        const equipped = save.equippedFurnitureStyle === fs.id;
        return `
          <div class="shop-card ${equipped ? 'equipped' : ''}">
            <div>
              <div class="preview-wrap">${renderFurnitureStylePreviewSvg(fs)}</div>
              <div class="shop-card-title" style="margin-top:8px">${isEn ? fs.nameEn : fs.nameRu}</div>
              <div class="shop-card-desc">${isEn ? fs.descEn : fs.descRu}</div>
            </div>
            <button class="btn btn-sm ${equipped ? 'btn-secondary' : owned ? 'btn-primary' : 'btn-gold'}"
              data-action="buy-furn" data-id="${fs.id}" data-testid="shop-furn-${fs.id}"
              ${equipped ? 'disabled' : ''}>
              ${equipped ? dict.equippedBadge : owned ? dict.equipBtn : `${ICON_COIN} ${fs.price}`}
            </button>
          </div>`;
      }).join('')}</div>`;
    } else {
      const boostersList = (Object.keys(BOOSTERS_CATALOG) as BoosterType[]).map((bKey) => {
        const b = BOOSTERS_CATALOG[bKey];
        const qty = save.boosters[bKey] ?? 0;
        return `
          <div class="iap-row">
            <div style="display:flex;align-items:center;gap:10px;min-width:0">
              <div class="iap-icon-box">${getBoosterIcon(bKey)}</div>
              <div>
                <div class="shop-card-title">${isEn ? b.nameEn : b.nameRu} (${qty})</div>
                <div class="shop-card-desc">${isEn ? b.descEn : b.descRu}</div>
              </div>
            </div>
            <div style="display:flex;flex-direction:column;gap:5px;min-width:104px">
              <button class="btn btn-sm btn-gold" data-action="buy-booster" data-booster="${bKey}">${ICON_COIN} ${b.priceCoins}</button>
              <button class="btn btn-sm btn-secondary" data-action="ad-booster" data-booster="${bKey}">${ICON_VIDEO} ${dict.watchAdForBooster}</button>
            </div>
          </div>`;
      }).join('');

      const iapList = IAP_PACKS.map((p) => {
        const alreadyNoAds = Boolean(p.grantsNoAds && save.noAds);
        const badgeText = isEn ? p.badgeEn : p.badgeRu;
        return `
          <div class="iap-row ${p.grantsNoAds ? 'featured' : ''}">
            <div style="display:flex;align-items:center;gap:10px;min-width:0">
              <div class="iap-icon-box">${p.grantsNoAds ? ICON_GIFT : ICON_COIN}</div>
              <div>
                <div class="shop-card-title">
                  ${isEn ? p.titleEn : p.titleRu}
                  ${badgeText ? `<span class="pack-badge">${badgeText}</span>` : ''}
                </div>
                <div class="shop-card-desc">${isEn ? p.descEn : p.descRu}</div>
              </div>
            </div>
            <button class="btn btn-sm ${alreadyNoAds ? 'btn-secondary' : 'btn-primary'}"
              data-action="buy-iap" data-sku="${p.sku}" data-testid="iap-${p.sku}"
              ${alreadyNoAds ? 'disabled' : ''}>
              ${alreadyNoAds ? dict.noAdsActiveBadge : (isEn ? p.priceDisplayEn : p.priceDisplayRu)}
            </button>
          </div>`;
      }).join('');

      bodyHtml = `
        <button class="btn btn-gold btn-shine" data-action="ad-coins" data-testid="btn-ad-coins">
          ${ICON_VIDEO} ${dict.freeCoinsAdBtn}
        </button>
        <div class="shop-section-title">${dict.boostersSectionTitle}</div>
        ${boostersList}
        <div class="iap-row">
          <div style="display:flex;align-items:center;gap:10px;min-width:0">
            <div class="iap-icon-box">${ICON_AUTO_MAGNET}</div>
            <div>
              <div class="shop-card-title">${isEn ? BOOSTER_BUNDLE.nameEn : BOOSTER_BUNDLE.nameRu}</div>
              <div class="shop-card-desc">${isEn ? BOOSTER_BUNDLE.descEn : BOOSTER_BUNDLE.descRu}</div>
            </div>
          </div>
          <button class="btn btn-sm btn-gold" data-action="buy-bundle">${ICON_COIN} ${BOOSTER_BUNDLE.priceCoins}</button>
        </div>
        <div class="shop-section-title">${dict.iapSectionTitle}</div>
        ${iapList}
      `;
    }

    return `
      <div class="modal-backdrop" data-modal-backdrop="true" data-testid="shop-modal">
        <div class="modal-card">
          <div class="modal-header">
            <h2 class="modal-title">${ICON_SHOP} ${dict.shopTitle}</h2>
            <div style="display:flex;align-items:center;gap:8px">
              <span class="pill coin-pill" data-testid="shop-coins">${ICON_COIN} ${save.coins}</span>
              <button class="modal-close" data-action="close-modal" data-testid="modal-close">${ICON_CLOSE}</button>
            </div>
          </div>
          <div class="shop-tabs">
            <button class="shop-tab ${this.activeShopTab === 'skins' ? 'active' : ''}" data-action="shop-tab" data-tab="skins" data-testid="tab-skins">${ICON_GHOST_BADGE}<span>${dict.tabSkins}</span></button>
            <button class="shop-tab ${this.activeShopTab === 'themes' ? 'active' : ''}" data-action="shop-tab" data-tab="themes" data-testid="tab-themes">${ICON_HOUSE}<span>${dict.tabThemes}</span></button>
            <button class="shop-tab ${this.activeShopTab === 'furniture' ? 'active' : ''}" data-action="shop-tab" data-tab="furniture" data-testid="tab-furniture">${ICON_SHOP}<span>${dict.tabFurniture}</span></button>
            <button class="shop-tab ${this.activeShopTab === 'boosters' ? 'active' : ''}" data-action="shop-tab" data-tab="boosters" data-testid="tab-boosters">${ICON_AUTO_MAGNET}<span>${dict.tabBoosters}</span></button>
          </div>
          <div class="modal-body">${bodyHtml}</div>
        </div>
      </div>
    `;
  }

  private buildLevelsModalHtml(
    save: ReturnType<GameStore['getState']>,
    dict: ReturnType<typeof t>
  ): string {
    const isEn = save.lang === 'en';
    const tiles = LEVELS.map((lvl) => {
      const unlocked = lvl.index <= save.highestUnlockedLevel || lvl.index === 0;
      const stars = save.levelStars[lvl.index] ?? 0;
      const isCur = lvl.index === this.lastLevel.index && this.lastSnapshot.phase !== 'TITLE';
      return `
        <button class="level-tile ${unlocked ? '' : 'locked'} ${isCur ? 'current' : ''}"
          data-action="select-level" data-level="${lvl.index}" data-testid="level-tile-${lvl.id}">
          <div class="level-num">${unlocked ? lvl.id : ICON_LOCK}</div>
          <div class="level-name">${isEn ? lvl.titleEn : lvl.titleRu}</div>
          <div class="level-stars">${renderStarsHtml(stars)}</div>
        </button>
      `;
    }).join('');

    return `
      <div class="modal-backdrop" data-modal-backdrop="true" data-testid="levels-modal">
        <div class="modal-card">
          <div class="modal-header">
            <h2 class="modal-title">${ICON_HOUSE} ${dict.levelsTitle}</h2>
            <div style="display:flex;align-items:center;gap:8px">
              <span class="pill">${ICON_STAR_FULL} ${save.totalStars}/36</span>
              <button class="modal-close" data-action="close-modal">${ICON_CLOSE}</button>
            </div>
          </div>
          <div class="modal-body">
            <div class="levels-grid">${tiles}</div>
            <button class="btn btn-sm btn-secondary" data-action="reset-save" style="margin-top:6px">
              ${dict.resetSaveBtn}
            </button>
          </div>
        </div>
      </div>
    `;
  }

  private buildVictoryModalHtml(
    save: ReturnType<GameStore['getState']>,
    dict: ReturnType<typeof t>
  ): string {
    const v = this.lastVictory!;
    const hasNext = v.level.index + 1 < LEVELS.length;
    const canBuySkin = this.store.canAffordAnyLockedSkin();

    return `
      <div class="modal-backdrop" data-testid="victory-modal">
        <div class="modal-card">
          <div class="modal-header">
            <h2 class="modal-title">${ICON_TROPHY} ${dict.victoryTitle}</h2>
            <span class="pill coin-pill">${ICON_COIN} ${save.coins}</span>
          </div>
          <div class="modal-body">
            <div class="victory-hero">
              <div class="victory-sunburst"></div>
              <div class="victory-stars">${renderStarsHtml(v.stars)}</div>
            </div>
            <div style="text-align:center;color:var(--text-muted);font-size:13px;font-weight:700">${dict.victorySubtitle}</div>
            <div class="victory-stats">
              <div class="stat-box">
                <div class="stat-val">${v.elapsedSec}s</div>
                <div class="stat-lbl">${dict.timeLabel}</div>
              </div>
              <div class="stat-box">
                <div class="stat-val">${v.movesCount}</div>
                <div class="stat-lbl">${dict.movesLabel}</div>
              </div>
              <div class="stat-box">
                <div class="stat-val" style="color:var(--accent-gold)">${ICON_COIN} +${v.coinsEarned}</div>
                <div class="stat-lbl">${dict.rewardLabel}</div>
              </div>
            </div>

            <button class="btn btn-gold ${v.doubled ? '' : 'btn-shine'}" data-action="double-victory-coins" ${v.doubled ? 'disabled' : ''}>
              ${ICON_VIDEO} ${v.doubled ? dict.doubledBadge : `${dict.doubleCoinsAdBtn} (+${v.coinsEarned})`}
            </button>

            ${
              canBuySkin
                ? `<button class="btn btn-secondary" data-action="open-shop">${ICON_SHOP} ${dict.shopNewItemHint}</button>`
                : ''
            }

            <div class="title-secondary-row">
              <button class="btn btn-secondary" data-action="replay-victory">${ICON_RESTART} ${dict.replayBtn}</button>
              ${
                hasNext
                  ? `<button class="btn btn-primary" data-action="next-level" data-testid="btn-next-level">${dict.nextLevelBtn} ${ICON_PLAY}</button>`
                  : `<button class="btn btn-primary" data-action="back-title">${dict.allLevelsDoneBtn}</button>`
              }
            </div>
          </div>
        </div>
      </div>
    `;
  }

  private bindActions(scope: HTMLElement): void {
    const backdrop = scope.querySelector('[data-modal-backdrop="true"]');
    backdrop?.addEventListener('click', (e) => {
      if (e.target === backdrop) {
        this.activeModal = 'none';
        this.render();
      }
    });

    scope.querySelectorAll<HTMLElement>('[data-action]').forEach((el) => {
      el.onclick = () => {
        const action = el.dataset.action;
        this.handleAction(action ?? '', el.dataset);
      };
    });
  }

  private handleAction(action: string, dataset: DOMStringMap): void {
    const dict = t(this.store.getState().lang);
    switch (action) {
      case 'toggle-lang': {
        const next = this.store.getState().lang === 'ru' ? 'en' : 'ru';
        this.store.setLang(next);
        break;
      }
      case 'toggle-sound': {
        this.store.toggleSound();
        break;
      }
      case 'play-current': {
        this.controller.sound.playButton();
        const idx = Math.min(LEVELS.length - 1, this.store.getState().highestUnlockedLevel);
        this.controller.startLevel(idx, false);
        break;
      }
      case 'open-shop': {
        this.controller.sound.playButton();
        this.activeModal = 'shop';
        this.render();
        break;
      }
      case 'open-levels': {
        this.controller.sound.playButton();
        this.activeModal = 'levels';
        this.render();
        break;
      }
      case 'close-modal': {
        this.controller.sound.playButton();
        this.activeModal = 'none';
        this.render();
        break;
      }
      case 'claim-daily': {
        if (this.store.claimDaily()) {
          this.controller.sound.playCash();
          this.showToast(dict.dailyRewardToast, 'success');
        }
        break;
      }
      case 'restart-level': {
        this.controller.restartLevel();
        break;
      }
      case 'booster': {
        const b = dataset.booster as BoosterType;
        if (!this.controller.activateBooster(b)) {
          this.activeShopTab = 'boosters';
          this.activeModal = 'shop';
          this.render();
        }
        break;
      }
      case 'shop-tab': {
        this.controller.sound.playButton();
        this.activeShopTab = (dataset.tab as ShopTab) || 'skins';
        this.render();
        break;
      }
      case 'buy-skin': {
        const id = dataset.id as Parameters<GameStore['buySkin']>[0];
        if (this.store.buySkin(id)) {
          this.controller.sound.playCash();
          this.showToast(dict.purchasedToast, 'success');
        } else {
          this.showToast(dict.notEnoughCoinsToast, 'warn');
        }
        break;
      }
      case 'buy-theme': {
        const id = dataset.id as Parameters<GameStore['buyTheme']>[0];
        if (this.store.buyTheme(id)) {
          this.controller.sound.playCash();
          this.showToast(dict.purchasedToast, 'success');
        } else {
          this.showToast(dict.notEnoughCoinsToast, 'warn');
        }
        break;
      }
      case 'buy-furn': {
        const id = dataset.id as Parameters<GameStore['buyFurnitureStyle']>[0];
        if (this.store.buyFurnitureStyle(id)) {
          this.controller.sound.playCash();
          this.showToast(dict.purchasedToast, 'success');
        } else {
          this.showToast(dict.notEnoughCoinsToast, 'warn');
        }
        break;
      }
      case 'buy-booster': {
        const b = dataset.booster as BoosterType;
        const cfg = BOOSTERS_CATALOG[b];
        if (this.store.buyBooster(b, 1, cfg.priceCoins)) {
          this.controller.sound.playCash();
          this.showToast(dict.purchasedToast, 'success');
        } else {
          this.showToast(dict.notEnoughCoinsToast, 'warn');
        }
        break;
      }
      case 'buy-bundle': {
        if (this.store.buyBoosterBundle(BOOSTER_BUNDLE.boosters, BOOSTER_BUNDLE.priceCoins)) {
          this.controller.sound.playCash();
          this.showToast(dict.purchasedToast, 'success');
        } else {
          this.showToast(dict.notEnoughCoinsToast, 'warn');
        }
        break;
      }
      case 'ad-coins': {
        void this.adapter.showRewardedAd('shop_coins').then((ok) => {
          if (ok) {
            this.store.addCoins(REWARDED_AD_COINS);
            this.controller.sound.playCash();
            this.showToast(dict.adRewardCoinsToast, 'success');
          }
        });
        break;
      }
      case 'ad-booster': {
        const b = dataset.booster as BoosterType;
        void this.adapter.showRewardedAd(`booster_${b}`).then((ok) => {
          if (ok) {
            this.store.grantBooster(b, 1);
            this.controller.sound.playCash();
            this.showToast(dict.adRewardBoosterToast, 'success');
          }
        });
        break;
      }
      case 'buy-iap': {
        const sku = dataset.sku ?? '';
        void this.adapter.purchase(sku).then((ok) => {
          if (ok && this.store.applyIapPack(sku)) {
            this.controller.sound.playCash();
            this.showToast(dict.purchasedToast, 'success');
          }
        });
        break;
      }
      case 'select-level': {
        const idx = Number(dataset.level ?? 0);
        const unlocked = idx <= this.store.getState().highestUnlockedLevel || idx === 0;
        if (!unlocked) return;
        this.activeModal = 'none';
        this.controller.sound.playButton();
        this.controller.startLevel(idx, false);
        break;
      }
      case 'reset-save': {
        if (window.confirm(dict.resetConfirm)) {
          this.store.resetProgress();
          this.activeModal = 'none';
          this.controller.mountTitleBackdrop();
        }
        break;
      }
      case 'double-victory-coins': {
        if (!this.lastVictory || this.lastVictory.doubled) return;
        void this.adapter.showRewardedAd('double_victory').then((ok) => {
          if (ok && this.lastVictory) {
            this.store.addCoins(this.lastVictory.coinsEarned);
            this.lastVictory.coinsEarned *= 2;
            this.lastVictory.doubled = true;
            this.controller.sound.playCash();
            this.render();
          }
        });
        break;
      }
      case 'replay-victory': {
        this.activeModal = 'none';
        this.controller.restartLevel();
        break;
      }
      case 'next-level': {
        const nextIdx = (this.lastVictory?.level.index ?? this.lastLevel.index) + 1;
        this.activeModal = 'none';
        this.controller.startLevel(nextIdx, false);
        break;
      }
      case 'back-title': {
        this.activeModal = 'none';
        this.controller.mountTitleBackdrop();
        break;
      }
    }
  }

  private runSandboxAdModal(_reason: string): Promise<boolean> {
    const dict = t(this.store.getState().lang);
    return new Promise((resolve) => {
      let elapsed = 0;
      const durationMs = 2400;
      this.sandboxOverlayEl.innerHTML = `
        <div class="modal-backdrop" style="z-index:50" data-testid="sandbox-ad-modal">
          <div class="modal-card" style="max-width:360px">
            <div class="modal-header">
              <h3 class="modal-title">${ICON_VIDEO} ${dict.adModalTitle}</h3>
            </div>
            <div class="modal-body">
              <div style="font-size:13px;color:var(--text-muted)">${dict.adModalDesc}</div>
              <div class="ad-progress-track">
                <div class="ad-progress-fill" id="ad-fill"></div>
              </div>
              <div id="ad-timer" style="text-align:center;font-weight:800;font-size:14px">${dict.adModalTimer} 2.4s</div>
            </div>
          </div>
        </div>
      `;

      const fillEl = this.sandboxOverlayEl.querySelector<HTMLElement>('#ad-fill');
      const timerEl = this.sandboxOverlayEl.querySelector<HTMLElement>('#ad-timer');
      const stepMs = 80;
      const timer = window.setInterval(() => {
        elapsed += stepMs;
        const pct = Math.min(100, (elapsed / durationMs) * 100);
        if (fillEl) fillEl.style.width = `${pct}%`;
        const rem = Math.max(0, (durationMs - elapsed) / 1000).toFixed(1);
        if (timerEl) timerEl.textContent = `${dict.adModalTimer} ${rem}s`;
        if (elapsed >= durationMs) {
          window.clearInterval(timer);
          this.sandboxOverlayEl.innerHTML = '';
          resolve(true);
        }
      }, stepMs);
    });
  }

  private runSandboxIapModal(sku: string): Promise<boolean> {
    const save = this.store.getState();
    const dict = t(save.lang);
    const isEn = save.lang === 'en';
    const pack = IAP_PACKS.find((p) => p.sku === sku);
    if (!pack) return Promise.resolve(false);

    return new Promise((resolve) => {
      this.sandboxOverlayEl.innerHTML = `
        <div class="modal-backdrop" style="z-index:50" data-testid="sandbox-iap-modal">
          <div class="modal-card" style="max-width:360px">
            <div class="modal-header">
              <h3 class="modal-title">${ICON_GIFT} ${dict.iapModalTitle}</h3>
            </div>
            <div class="modal-body">
              <div style="font-weight:800;font-size:15px">${isEn ? pack.titleEn : pack.titleRu}</div>
              <div style="font-size:13px;color:var(--text-muted)">${isEn ? pack.descEn : pack.descRu}</div>
              <div style="font-size:12px;color:var(--accent-gold)">${dict.iapSandboxNote}</div>
              <div class="title-secondary-row" style="margin-top:6px">
                <button class="btn btn-secondary" id="iap-cancel">${dict.iapModalCancel}</button>
                <button class="btn btn-primary" id="iap-ok">${dict.iapModalConfirm} (${isEn ? pack.priceDisplayEn : pack.priceDisplayRu})</button>
              </div>
            </div>
          </div>
        </div>
      `;

      const closeWith = (res: boolean) => {
        this.sandboxOverlayEl.innerHTML = '';
        resolve(res);
      };
      this.sandboxOverlayEl.querySelector('#iap-cancel')?.addEventListener('click', () => closeWith(false));
      this.sandboxOverlayEl.querySelector('#iap-ok')?.addEventListener('click', () => closeWith(true));
    });
  }
}
