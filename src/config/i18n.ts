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
  rotateBtnLabel: string;
  helpBtnLabel: string;
  wrongAngleToast: string;
  selectItemToRotateToast: string;
  helpTitle: string;
  helpDragTitle: string;
  helpDragDesc: string;
  helpRotateTitle: string;
  helpRotateDesc: string;
  helpBoostersTitle: string;
  helpBoostersDesc: string;
  helpGotItBtn: string;
  helpReplayTutorialBtn: string;
  tutStep1Drag: string;
  tutStep2Rotate: string;
  tutStep2Drag: string;
  tutStep3Rotate: string;
  tutStep3Drag: string;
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
  controlsTip: 'Тяни пальцем • Короткий тап, кнопка ↻ или R — поворот на 90°',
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
  rotateBtnLabel: 'Повернуть',
  helpBtnLabel: 'Помощь',
  wrongAngleToast: 'Почти! Поверни предмет: тапни по нему или нажми ↻',
  selectItemToRotateToast: 'Коснись предмета, чтобы выбрать, или тапни для поворота',
  helpTitle: 'Как играть',
  helpDragTitle: '1. Перетаскивай мебель',
  helpDragDesc: 'Зажми предмет и тяни его на светящийся силуэт на полу. Двери можно толкать мебелью!',
  helpRotateTitle: '2. Поворачивай на 90°',
  helpRotateDesc: 'Выбери предмет и нажми кнопку ↻ 90°, быстро тапни по предмету, нажми 2-м пальцем во время перетаскивания или клавишу R / ПКМ.',
  helpBoostersTitle: '3. Бустеры в помощь',
  helpBoostersDesc: 'Подъём переносит мебель поверх стен, Магнит сам ставит предмет на место, а Совет показывает цель.',
  helpGotItBtn: 'Понятно!',
  helpReplayTutorialBtn: 'Пройти обучение (Ур. 1)',
  tutStep1Drag: 'Шаг 1/3: Зажми стол и перетащи его на подсвеченный силуэт на полу',
  tutStep2Rotate: 'Шаг 2/3: Кровать развёрнута боком — нажми кнопку ↻ 90° или тапни по кровати',
  tutStep2Drag: 'Шаг 2/3: Отлично! Теперь перетащи кровать в левый верхний угол на силуэт',
  tutStep3Rotate: 'Шаг 3/3: Поверни стул (кнопка ↻ или тап) спинкой вниз — тёмная полоска покажет спинку',
  tutStep3Drag: 'Шаг 3/3: Поставь стул к столу, чтобы завершить обучение!',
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
  controlsTip: 'Drag with finger • Quick tap, ↻ button, or R to rotate 90°',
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
  rotateBtnLabel: 'Rotate',
  helpBtnLabel: 'Help',
  wrongAngleToast: 'Almost! Tap the item or press ↻ to rotate 90°',
  selectItemToRotateToast: 'Touch an item to select it, or tap it to rotate',
  helpTitle: 'How to Play',
  helpDragTitle: '1. Drag Furniture',
  helpDragDesc: 'Hold any piece and slide it onto its glowing floor outline. Push through swinging doors!',
  helpRotateTitle: '2. Rotate 90°',
  helpRotateDesc: 'Select a piece and tap ↻ 90°, quick-tap the item, tap with a 2nd finger while dragging, or press R / Right-Click.',
  helpBoostersTitle: '3. Helpful Boosters',
  helpBoostersDesc: 'Lift carries items over walls, Magnet auto-places one piece, and Hint shows where it belongs.',
  helpGotItBtn: 'Got it!',
  helpReplayTutorialBtn: 'Replay Tutorial (Lv. 1)',
  tutStep1Drag: 'Step 1/3: Hold the table and drag it onto the glowing floor outline',
  tutStep2Rotate: 'Step 2/3: The bed is sideways — press ↻ 90° below or quick-tap the bed',
  tutStep2Drag: 'Step 2/3: Nice! Now drag the bed into its top-left outline',
  tutStep3Rotate: 'Step 3/3: Rotate the chair (press ↻ or tap) so its dark back strip aligns',
  tutStep3Drag: 'Step 3/3: Slide the chair up to the table to finish the tutorial!',
};

export function t(lang: Language): Dictionary {
  return lang === 'en' ? EN : RU;
}
