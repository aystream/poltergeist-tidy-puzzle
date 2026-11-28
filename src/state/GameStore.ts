import {
  APARTMENT_THEMES,
  FURNITURE_STYLES,
  GHOST_SKINS,
  getApartmentTheme,
  getFurnitureStyle,
  getGhostSkin,
} from '../config/themes';
import { DAILY_REWARD_COINS, IAP_PACKS } from '../config/shopCatalog';
import { IPlatformAdapter } from '../platform/PlatformAdapter';
import {
  ApartmentThemeId,
  BoosterType,
  FurnitureStyleId,
  GhostSkinId,
  Language,
  SaveData,
} from '../types';

export type StoreListener = (state: Readonly<SaveData>) => void;

export function createDefaultSave(): SaveData {
  return {
    version: 1,
    lang: 'ru',
    soundEnabled: true,
    coins: 150,
    totalStars: 0,
    levelStars: {},
    highestUnlockedLevel: 0,
    boosters: {
      phantom_lift: 3,
      auto_magnet: 2,
      hint: 3,
    },
    ownedGhostSkins: ['classic_boo'],
    equippedGhostSkin: 'classic_boo',
    ownedThemes: ['lavender_cozy'],
    equippedTheme: 'lavender_cozy',
    ownedFurnitureStyles: ['pastel_home'],
    equippedFurnitureStyle: 'pastel_home',
    noAds: false,
    lastDailyClaimDate: null,
    levelsCompletedCount: 0,
  };
}

function getTodayKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export class GameStore {
  private state: SaveData;
  private listeners = new Set<StoreListener>();
  private adapter?: IPlatformAdapter;

  constructor(initial?: Partial<SaveData>, adapter?: IPlatformAdapter) {
    const def = createDefaultSave();
    this.state = {
      ...def,
      ...initial,
      boosters: { ...def.boosters, ...(initial?.boosters ?? {}) },
      levelStars: { ...(initial?.levelStars ?? {}) },
      ownedGhostSkins: initial?.ownedGhostSkins ? [...initial.ownedGhostSkins] : [...def.ownedGhostSkins],
      ownedThemes: initial?.ownedThemes ? [...initial.ownedThemes] : [...def.ownedThemes],
      ownedFurnitureStyles: initial?.ownedFurnitureStyles
        ? [...initial.ownedFurnitureStyles]
        : [...def.ownedFurnitureStyles],
    };
    this.adapter = adapter;
    this.recomputeTotalStars();
  }

  async hydrate(): Promise<void> {
    if (!this.adapter) return;
    const saved = await this.adapter.loadSave();
    if (saved && saved.version === 1) {
      const def = createDefaultSave();
      this.state = {
        ...def,
        ...saved,
        boosters: { ...def.boosters, ...(saved.boosters ?? {}) },
        levelStars: { ...(saved.levelStars ?? {}) },
        ownedGhostSkins: Array.isArray(saved.ownedGhostSkins)
          ? [...new Set<GhostSkinId>(['classic_boo', ...saved.ownedGhostSkins])]
          : [...def.ownedGhostSkins],
        ownedThemes: Array.isArray(saved.ownedThemes)
          ? [...new Set<ApartmentThemeId>(['lavender_cozy', ...saved.ownedThemes])]
          : [...def.ownedThemes],
        ownedFurnitureStyles: Array.isArray(saved.ownedFurnitureStyles)
          ? [...new Set<FurnitureStyleId>(['pastel_home', ...saved.ownedFurnitureStyles])]
          : [...def.ownedFurnitureStyles],
      };
      this.recomputeTotalStars();
      this.emit();
    }
  }

  getState(): Readonly<SaveData> {
    return this.state;
  }

  subscribe(listener: StoreListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private recomputeTotalStars(): void {
    this.state.totalStars = Object.values(this.state.levelStars).reduce((acc, s) => acc + s, 0);
  }

  private emit(): void {
    void this.adapter?.saveProgress(this.state);
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }

  addCoins(amount: number): void {
    if (amount <= 0) return;
    this.state.coins += Math.floor(amount);
    this.emit();
  }

  spendCoins(amount: number): boolean {
    if (amount < 0 || this.state.coins < amount) return false;
    this.state.coins -= amount;
    this.emit();
    return true;
  }

  completeLevel(levelIndex: number, stars: number, earnedCoins: number, totalLevelsCount: number): void {
    const clampedStars = Math.max(1, Math.min(3, Math.round(stars)));
    const prevStars = this.state.levelStars[levelIndex] ?? 0;
    if (clampedStars > prevStars) {
      this.state.levelStars[levelIndex] = clampedStars;
      this.recomputeTotalStars();
    }
    this.state.highestUnlockedLevel = Math.min(
      Math.max(0, totalLevelsCount - 1),
      Math.max(this.state.highestUnlockedLevel, levelIndex + 1)
    );
    this.state.coins += Math.max(0, Math.floor(earnedCoins));
    this.state.levelsCompletedCount += 1;
    this.emit();
  }

  buySkin(id: GhostSkinId): boolean {
    const skin = GHOST_SKINS.find((s) => s.id === id);
    if (!skin) return false;
    if (this.state.ownedGhostSkins.includes(id)) {
      return this.equipSkin(id);
    }
    if (this.state.coins < skin.price) return false;
    this.state.coins -= skin.price;
    this.state.ownedGhostSkins.push(id);
    this.state.equippedGhostSkin = id;
    this.adapter?.trackEvent('skin_purchased', { id, price: skin.price });
    this.emit();
    return true;
  }

  equipSkin(id: GhostSkinId): boolean {
    if (!this.state.ownedGhostSkins.includes(id)) return false;
    this.state.equippedGhostSkin = getGhostSkin(id).id;
    this.emit();
    return true;
  }

  buyTheme(id: ApartmentThemeId): boolean {
    const theme = APARTMENT_THEMES.find((t) => t.id === id);
    if (!theme) return false;
    if (this.state.ownedThemes.includes(id)) {
      return this.equipTheme(id);
    }
    if (this.state.coins < theme.price) return false;
    this.state.coins -= theme.price;
    this.state.ownedThemes.push(id);
    this.state.equippedTheme = id;
    this.adapter?.trackEvent('theme_purchased', { id, price: theme.price });
    this.emit();
    return true;
  }

  equipTheme(id: ApartmentThemeId): boolean {
    if (!this.state.ownedThemes.includes(id)) return false;
    this.state.equippedTheme = getApartmentTheme(id).id;
    this.emit();
    return true;
  }

  buyFurnitureStyle(id: FurnitureStyleId): boolean {
    const style = FURNITURE_STYLES.find((f) => f.id === id);
    if (!style) return false;
    if (this.state.ownedFurnitureStyles.includes(id)) {
      return this.equipFurnitureStyle(id);
    }
    if (this.state.coins < style.price) return false;
    this.state.coins -= style.price;
    this.state.ownedFurnitureStyles.push(id);
    this.state.equippedFurnitureStyle = id;
    this.adapter?.trackEvent('furniture_style_purchased', { id, price: style.price });
    this.emit();
    return true;
  }

  equipFurnitureStyle(id: FurnitureStyleId): boolean {
    if (!this.state.ownedFurnitureStyles.includes(id)) return false;
    this.state.equippedFurnitureStyle = getFurnitureStyle(id).id;
    this.emit();
    return true;
  }

  buyBooster(type: BoosterType, qty: number, costCoins: number): boolean {
    if (qty <= 0 || costCoins < 0 || this.state.coins < costCoins) return false;
    this.state.coins -= costCoins;
    this.state.boosters[type] = (this.state.boosters[type] ?? 0) + qty;
    this.adapter?.trackEvent('booster_purchased', { type, qty, costCoins });
    this.emit();
    return true;
  }

  buyBoosterBundle(boosters: Record<BoosterType, number>, costCoins: number): boolean {
    if (costCoins < 0 || this.state.coins < costCoins) return false;
    this.state.coins -= costCoins;
    (Object.keys(boosters) as BoosterType[]).forEach((key) => {
      this.state.boosters[key] = (this.state.boosters[key] ?? 0) + (boosters[key] ?? 0);
    });
    this.adapter?.trackEvent('bundle_purchased', { costCoins });
    this.emit();
    return true;
  }

  consumeBooster(type: BoosterType): boolean {
    if ((this.state.boosters[type] ?? 0) <= 0) return false;
    this.state.boosters[type] -= 1;
    this.adapter?.trackEvent('booster_used', { type });
    this.emit();
    return true;
  }

  grantBooster(type: BoosterType, qty = 1): void {
    if (qty <= 0) return;
    this.state.boosters[type] = (this.state.boosters[type] ?? 0) + qty;
    this.emit();
  }

  applyIapPack(sku: string): boolean {
    const pack = IAP_PACKS.find((p) => p.sku === sku);
    if (!pack) return false;
    if (pack.grantsNoAds) {
      this.state.noAds = true;
    }
    this.state.coins += pack.coins;
    if (pack.boosters) {
      (Object.keys(pack.boosters) as BoosterType[]).forEach((key) => {
        this.state.boosters[key] = (this.state.boosters[key] ?? 0) + (pack.boosters?.[key] ?? 0);
      });
    }
    this.adapter?.trackEvent('iap_applied', { sku });
    this.emit();
    return true;
  }

  canClaimDaily(now = new Date()): boolean {
    return this.state.lastDailyClaimDate !== getTodayKey(now);
  }

  claimDaily(now = new Date()): boolean {
    if (!this.canClaimDaily(now)) return false;
    this.state.lastDailyClaimDate = getTodayKey(now);
    this.state.coins += DAILY_REWARD_COINS;
    this.adapter?.trackEvent('daily_claimed', { coins: DAILY_REWARD_COINS });
    this.emit();
    return true;
  }

  setLang(lang: Language): void {
    this.state.lang = lang;
    this.emit();
  }

  toggleSound(): void {
    this.state.soundEnabled = !this.state.soundEnabled;
    this.emit();
  }

  canAffordAnyLockedSkin(): boolean {
    const owned = new Set(this.state.ownedGhostSkins);
    return GHOST_SKINS.some((s) => !owned.has(s.id) && this.state.coins >= s.price);
  }

  resetProgress(): void {
    const lang = this.state.lang;
    const soundEnabled = this.state.soundEnabled;
    this.state = {
      ...createDefaultSave(),
      lang,
      soundEnabled,
    };
    this.emit();
  }
}
