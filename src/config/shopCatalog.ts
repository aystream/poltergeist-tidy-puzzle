import { BoosterItemConfig, BoosterType, IapPackConfig } from '../types';

export const BOOSTERS_CATALOG: Record<BoosterType, BoosterItemConfig> = {
  phantom_lift: {
    id: 'phantom_lift',
    nameRu: 'Призрачный подъём',
    nameEn: 'Phantom Lift',
    descRu: 'Перенеси один предмет поверх любых стен и мебели!',
    descEn: 'Float one item right over walls and furniture!',
    priceCoins: 60,
  },
  auto_magnet: {
    id: 'auto_magnet',
    nameRu: 'Авто-магнит',
    nameEn: 'Auto Magnet',
    descRu: 'Сам ставит сложный предмет точно на его место',
    descEn: 'Instantly flies one item onto its target silhouette',
    priceCoins: 80,
  },
  hint: {
    id: 'hint',
    nameRu: 'Подсказка',
    nameEn: 'Ghost Hint',
    descRu: 'Показывает путь для следующего предмета',
    descEn: 'Highlights where the next piece wants to go',
    priceCoins: 40,
  },
};

export const BOOSTER_BUNDLE = {
  id: 'hunter_bundle',
  nameRu: 'Набор охотника',
  nameEn: 'Ghostbuster Bundle',
  descRu: '+3 подъёма, +3 магнита, +3 подсказки',
  descEn: '+3 lifts, +3 magnets, +3 hints',
  priceCoins: 350,
  boosters: {
    phantom_lift: 3,
    auto_magnet: 3,
    hint: 3,
  } as Record<BoosterType, number>,
};

export const IAP_PACKS: IapPackConfig[] = [
  {
    sku: 'no_ads_pack',
    titleRu: 'Без рекламы + Стартовый набор',
    titleEn: 'Remove Ads + Starter Pack',
    descRu: 'Отключает рекламу между уровнями + 500 монет + по 2 бустера',
    descEn: 'Removes interstitial ads + 500 coins + 2 of every booster',
    priceDisplayRu: '199 ₽',
    priceDisplayEn: '$2.49',
    badgeRu: 'ХИТ',
    badgeEn: 'BEST',
    grantsNoAds: true,
    coins: 500,
    boosters: {
      phantom_lift: 2,
      auto_magnet: 2,
      hint: 2,
    },
  },
  {
    sku: 'coins_small',
    titleRu: 'Горсть Экто-монет',
    titleEn: 'Handful of Ecto-Coins',
    descRu: '+300 Экто-монет на скины и темы',
    descEn: '+300 Ecto-Coins for skins & themes',
    priceDisplayRu: '99 ₽',
    priceDisplayEn: '$0.99',
    coins: 300,
  },
  {
    sku: 'coins_medium',
    titleRu: 'Сундук призрака',
    titleEn: 'Phantom Chest',
    descRu: '+900 Экто-монет (+20% бонус)',
    descEn: '+900 Ecto-Coins (+20% bonus)',
    priceDisplayRu: '249 ₽',
    priceDisplayEn: '$2.99',
    badgeRu: '+20%',
    badgeEn: '+20%',
    coins: 900,
  },
  {
    sku: 'coins_mega',
    titleRu: 'Сокровищница особняка',
    titleEn: 'Manor Vault',
    descRu: '+2 200 Экто-монет (хватит на все скины)',
    descEn: '+2,200 Ecto-Coins (unlock almost everything)',
    priceDisplayRu: '499 ₽',
    priceDisplayEn: '$5.99',
    badgeRu: 'ВЫГОДА',
    badgeEn: 'VALUE',
    coins: 2200,
  },
];

export const DAILY_REWARD_COINS = 100;
export const REWARDED_AD_COINS = 100;
