import { Language } from '../types';

export interface Dictionary {
  appTitle: string;
  appSubtitle: string;
  currencyName: string;
  playBtn: string;
  continueBtn: string;
  levelsBtn: string;
  shopBtn: string;
  dailyBtn: string;
  dailyClaimed: string;
  tutorialSkip: string;
  introGhostBanner: string;
  controlsTip: string;
  liftArmedBanner: string;
  rotateHintToast: string;
  blockedRotateToast: string;
  noBoosterToast: string;
  purchasedToast: string;
  notEnoughCoinsToast: string;
  adRewardCoinsToast: string;
  adRewardBoosterToast: string;
  dailyRewardToast: string;
  placedProgress: string;
  levelPrefix: string;
  shopTitle: string;
  tabSkins: string;
  tabThemes: string;
  tabFurniture: string;
  tabBoosters: string;
  buyBtn: string;
  equipBtn: string;
  equippedBadge: string;
  ownedBadge: string;
  freeCoinsAdBtn: string;
  watchAdForBooster: string;
  iapSectionTitle: string;
  boostersSectionTitle: string;
  levelsTitle: string;
  starsLabel: string;
  victoryTitle: string;
  victorySubtitle: string;
  timeLabel: string;
  movesLabel: string;
  rewardLabel: string;
  doubleCoinsAdBtn: string;
  doubledBadge: string;
  nextLevelBtn: string;
  replayBtn: string;
  allLevelsDoneBtn: string;
  shopNewItemHint: string;
  adModalTitle: string;
  adModalDesc: string;
  adModalTimer: string;
  iapModalTitle: string;
  iapModalConfirm: string;
  iapModalCancel: string;
  iapSandboxNote: string;
  noAdsActiveBadge: string;
  soundOn: string;
  soundOff: string;
  resetSaveBtn: string;
  resetConfirm: string;
  boosterShortLift: string;
  boosterShortMagnet: string;
  boosterShortHint: string;
}

const RU: Dictionary = {
  appTitle: 'ПОЛТЕРГЕЙСТ!',
  appSubtitle: 'Привидения устроили бардак — верни мебель на места',
  currencyName: 'Экто-монеты',
  playBtn: 'Играть',
  continueBtn: 'Продолжить',
  levelsBtn: 'Уровни',
  shopBtn: 'Магазин',
  dailyBtn: 'Бонус дня +100',
  dailyClaimed: 'Бонус получен',
  tutorialSkip: 'Нажми, чтобы пропустить',
  introGhostBanner: 'Ой! Привидение разбросало всё по комнатам…',
  controlsTip: 'Тяни мебель пальцем • Быстрый тап или R — поворот на 90°',
  liftArmedBanner: 'Режим подъёма: перетащи любой предмет поверх стен!',
  rotateHintToast: 'Поворот на 90°',
  blockedRotateToast: 'Мало места для поворота! Отодвинь предмет',
  noBoosterToast: 'Заряды закончились — докупи в магазине или за рекламу',
  purchasedToast: 'Покупка оформлена!',
  notEnoughCoinsToast: 'Не хватает Экто-монет',
  adRewardCoinsToast: '+100 Экто-монет начислено!',
  adRewardBoosterToast: 'Получен +1 заряд бустера!',
  dailyRewardToast: 'Ежедневный бонус: +100 Экто-монет!',
  placedProgress: 'На месте',
  levelPrefix: 'Уровень',
  shopTitle: 'Магазин эктоплазмы',
  tabSkins: 'Привидения',
  tabThemes: 'Квартиры',
  tabFurniture: 'Мебель',
  tabBoosters: 'Бустеры',
  buyBtn: 'Купить',
  equipBtn: 'Надеть',
  equippedBadge: 'Надето ✓',
  ownedBadge: 'Куплено',
  freeCoinsAdBtn: '+100 монет за рекламу (демо)',
  watchAdForBooster: '+1 за рекламу',
  iapSectionTitle: 'Наборы за реальную оплату (песочница)',
  boostersSectionTitle: 'Бустеры за Экто-монеты',
  levelsTitle: 'Выбор квартиры',
  starsLabel: 'Звёзды',
  victoryTitle: 'Квартира спасена!',
  victorySubtitle: 'Привидение в восторге от идеального порядка',
  timeLabel: 'Время',
  movesLabel: 'Ходы',
  rewardLabel: 'Награда',
  doubleCoinsAdBtn: '×2 монеты за рекламу',
  doubledBadge: 'Монеты удвоены ✓',
  nextLevelBtn: 'Дальше',
  replayBtn: 'Заново',
  allLevelsDoneBtn: 'В меню',
  shopNewItemHint: 'Хватает на новый скин в магазине!',
  adModalTitle: 'Рекламная пауза (песочница)',
  adModalDesc: 'На релизе здесь запускается видео РСЯ / Adsgram / AdMob',
  adModalTimer: 'Награда через',
  iapModalTitle: 'Тестовая покупка (IAP Sandbox)',
  iapModalConfirm: 'Оплатить (тест)',
  iapModalCancel: 'Отмена',
  iapSandboxNote: 'Реальные деньги не списываются. В проде вызывается Store / Stars / Яны.',
  noAdsActiveBadge: 'Реклама отключена ✓',
  soundOn: 'Звук вкл',
  soundOff: 'Звук выкл',
  resetSaveBtn: 'Сбросить прогресс',
  resetConfirm: 'Сбросить звёзды, монеты и покупки?',
  boosterShortLift: 'Подъём',
  boosterShortMagnet: 'Магнит',
  boosterShortHint: 'Совет',
};

const EN: Dictionary = {
  appTitle: 'POLTERGEIST!',
  appSubtitle: 'Ghosts wrecked the flat — put every piece back in place',
  currencyName: 'Ecto-Coins',
  playBtn: 'Play',
  continueBtn: 'Continue',
  levelsBtn: 'Levels',
  shopBtn: 'Shop',
  dailyBtn: 'Daily +100',
  dailyClaimed: 'Claimed today',
  tutorialSkip: 'Tap to skip',
  introGhostBanner: 'Oops! A sneaky ghost scattered everything…',
  controlsTip: 'Drag furniture • Quick tap or R to rotate 90°',
  liftArmedBanner: 'Phantom Lift ready: drag any piece right over walls!',
  rotateHintToast: 'Rotated 90°',
  blockedRotateToast: 'Not enough room to rotate here!',
  noBoosterToast: 'Out of charges — get more in the Shop or via Ad',
  purchasedToast: 'Purchased!',
  notEnoughCoinsToast: 'Not enough Ecto-Coins',
  adRewardCoinsToast: '+100 Ecto-Coins added!',
  adRewardBoosterToast: '+1 booster charge added!',
  dailyRewardToast: 'Daily reward: +100 Ecto-Coins!',
  placedProgress: 'Placed',
  levelPrefix: 'Level',
  shopTitle: 'Ectoplasm Shop',
  tabSkins: 'Ghosts',
  tabThemes: 'Rooms',
  tabFurniture: 'Furniture',
  tabBoosters: 'Boosters',
  buyBtn: 'Buy',
  equipBtn: 'Equip',
  equippedBadge: 'Equipped ✓',
  ownedBadge: 'Owned',
  freeCoinsAdBtn: '+100 Coins via Rewarded Ad (Demo)',
  watchAdForBooster: '+1 via Ad',
  iapSectionTitle: 'Premium Packs (Sandbox IAP)',
  boostersSectionTitle: 'Boosters for Ecto-Coins',
  levelsTitle: 'Select Apartment',
  starsLabel: 'Stars',
  victoryTitle: 'Spotless!',
  victorySubtitle: 'The hauntingly clean apartment looks brand new',
  timeLabel: 'Time',
  movesLabel: 'Moves',
  rewardLabel: 'Reward',
  doubleCoinsAdBtn: '×2 Coins (Watch Ad)',
  doubledBadge: 'Doubled ✓',
  nextLevelBtn: 'Next Level',
  replayBtn: 'Replay',
  allLevelsDoneBtn: 'Main Menu',
  shopNewItemHint: 'You can afford a new skin in the Shop!',
  adModalTitle: 'Rewarded Ad Break (Sandbox)',
  adModalDesc: 'In production this runs Yandex / Adsgram / AdMob rewarded video',
  adModalTimer: 'Reward in',
  iapModalTitle: 'Sandbox In-App Purchase',
  iapModalConfirm: 'Confirm Test Pay',
  iapModalCancel: 'Cancel',
  iapSandboxNote: 'No real charge. Production routes to Stars / Yans / StoreKit.',
  noAdsActiveBadge: 'Ads Removed ✓',
  soundOn: 'Sound On',
  soundOff: 'Sound Off',
  resetSaveBtn: 'Reset Save',
  resetConfirm: 'Reset progress, coins and unlocked skins?',
  boosterShortLift: 'Lift',
  boosterShortMagnet: 'Magnet',
  boosterShortHint: 'Hint',
};

export function t(lang: Language): Dictionary {
  return lang === 'en' ? EN : RU;
}
