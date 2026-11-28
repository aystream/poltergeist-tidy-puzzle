import { describe, expect, it } from 'vitest';
import { BOOSTERS_CATALOG, BOOSTER_BUNDLE, DAILY_REWARD_COINS } from '../src/config/shopCatalog';
import { GameStore } from '../src/state/GameStore';

describe('GameStore Economy & Progression', () => {
  it('completes levels, awards coins, unlocks next level and updates best stars', () => {
    const store = new GameStore({ coins: 100 });
    store.completeLevel(0, 2, 60, 12);
    expect(store.getState().coins).toBe(160);
    expect(store.getState().levelStars[0]).toBe(2);
    expect(store.getState().totalStars).toBe(2);
    expect(store.getState().highestUnlockedLevel).toBe(1);

    // Replaying with fewer stars should not downgrade stars
    store.completeLevel(0, 1, 30, 12);
    expect(store.getState().levelStars[0]).toBe(2);
    expect(store.getState().coins).toBe(190);

    // Replaying with 3 stars upgrades totalStars
    store.completeLevel(0, 3, 40, 12);
    expect(store.getState().levelStars[0]).toBe(3);
    expect(store.getState().totalStars).toBe(3);
  });

  it('buys and equips ghost skins, themes and furniture styles with balance guards', () => {
    const store = new GameStore({ coins: 150 });

    // Cat ghost costs 120
    expect(store.buySkin('cat_ghost')).toBe(true);
    expect(store.getState().coins).toBe(30);
    expect(store.getState().equippedGhostSkin).toBe('cat_ghost');
    expect(store.getState().ownedGhostSkins).toContain('cat_ghost');

    // Pirate ghost costs 250 -> insufficient coins
    expect(store.buySkin('pirate_ghost')).toBe(false);
    expect(store.getState().coins).toBe(30);
    expect(store.getState().equippedGhostSkin).toBe('cat_ghost');

    // Equip back classic_boo for free
    expect(store.equipSkin('classic_boo')).toBe(true);
    expect(store.getState().equippedGhostSkin).toBe('classic_boo');

    // Themes & furniture styles
    store.addCoins(500);
    expect(store.buyTheme('zen_cedar')).toBe(true);
    expect(store.getState().equippedTheme).toBe('zen_cedar');
    expect(store.buyFurnitureStyle('royal_marble')).toBe(true);
    expect(store.getState().equippedFurnitureStyle).toBe('royal_marble');
    expect(store.getState().coins).toBe(30);
  });

  it('manages boosters, bundles, daily reward cooldown and IAP packs', () => {
    const store = new GameStore({ coins: 400 });
    const initialLift = store.getState().boosters.phantom_lift;

    expect(store.buyBooster('hint', 1, BOOSTERS_CATALOG.hint.priceCoins)).toBe(true);
    expect(store.getState().boosters.hint).toBe(4);
    expect(store.consumeBooster('hint')).toBe(true);
    expect(store.getState().boosters.hint).toBe(3);

    expect(store.buyBoosterBundle(BOOSTER_BUNDLE.boosters, BOOSTER_BUNDLE.priceCoins)).toBe(true);
    expect(store.getState().boosters.phantom_lift).toBe(initialLift + 3);
    expect(store.getState().coins).toBe(10);

    // Daily claim works once per calendar date
    const today = new Date('2026-11-27T12:00:00Z');
    const tomorrow = new Date('2026-11-28T12:00:00Z');
    expect(store.canClaimDaily(today)).toBe(true);
    expect(store.claimDaily(today)).toBe(true);
    expect(store.getState().coins).toBe(10 + DAILY_REWARD_COINS);
    expect(store.claimDaily(today)).toBe(false);
    expect(store.canClaimDaily(tomorrow)).toBe(true);

    // IAP No-Ads pack grants noAds + 500 coins + boosters
    expect(store.applyIapPack('no_ads_pack')).toBe(true);
    expect(store.getState().noAds).toBe(true);
    expect(store.getState().coins).toBe(10 + DAILY_REWARD_COINS + 500);
  });
});
