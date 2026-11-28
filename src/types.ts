export type Language = 'ru' | 'en';

export type FloorStyle = 'wood' | 'bedroom' | 'kitchen' | 'bathroom' | 'hall';

export type AngleDeg = 0 | 90 | 180 | 270;

/**
 * Center-based rectangle in floor-plane grid units (x = world X, y = world Z).
 */
export interface RoomZone {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  floorStyle: FloorStyle;
}

/**
 * Center-based axis-aligned wall segment in floor-plane grid units.
 */
export interface WallSegment {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface DoorDef {
  id: string;
  hingeX: number;
  hingeY: number;
  length: number;
  thickness: number;
  restAngle: number;
  minAngle: number;
  maxAngle: number;
  style: 'interior' | 'balcony';
}

export type FurnitureType =
  | 'bed'
  | 'wardrobe'
  | 'table'
  | 'chair'
  | 'kitchen_sink'
  | 'stove'
  | 'fridge'
  | 'bathtub'
  | 'bath_sink'
  | 'toilet'
  | 'sofa'
  | 'tv_stand'
  | 'bookshelf'
  | 'desk'
  | 'plant';

export interface FurnitureSpec {
  type: FurnitureType;
  w: number;
  h: number;
  height3d: number;
  rotationSymmetry: 1 | 2 | 4;
  labelRu: string;
  labelEn: string;
}

export interface FurniturePlacement {
  id: string;
  type: FurnitureType;
  x: number;
  y: number;
  angleDeg: AngleDeg;
}

export interface FurnitureItemDef {
  id: string;
  type: FurnitureType;
  targetX: number;
  targetY: number;
  targetAngleDeg: AngleDeg;
  startX: number;
  startY: number;
  startAngleDeg: AngleDeg;
}

export interface RugStripDef {
  id: string;
  w: number;
  h: number;
  patternIndex: number;
  cornerMask?: number;
  targetX: number;
  targetY: number;
  targetAngleDeg: AngleDeg;
  startX: number;
  startY: number;
  startAngleDeg: AngleDeg;
  symmetry: 1 | 2;
}

export interface LevelDef {
  id: number;
  index: number;
  titleRu: string;
  titleEn: string;
  rewardCoins: number;
  parTimeSec: number;
  rooms: RoomZone[];
  walls: WallSegment[];
  doors: DoorDef[];
  furniture: FurnitureItemDef[];
  rugs: RugStripDef[];
  bounds: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  };
  tutorialRu?: string;
  tutorialEn?: string;
}

export type BoosterType = 'phantom_lift' | 'auto_magnet' | 'hint';

export type GhostSkinId =
  | 'classic_boo'
  | 'cat_ghost'
  | 'pirate_ghost'
  | 'royal_king'
  | 'cyber_spirit'
  | 'pumpkin_witch';

export type ApartmentThemeId =
  | 'lavender_cozy'
  | 'zen_cedar'
  | 'scandi_mint'
  | 'neon_loft'
  | 'gothic_manor';

export type FurnitureStyleId =
  | 'pastel_home'
  | 'royal_marble'
  | 'candy_cream'
  | 'cyber_chrome';

export type GhostAccessory =
  | 'none'
  | 'cat_ears'
  | 'pirate_hat'
  | 'crown'
  | 'cyber_visor'
  | 'witch_hat';

export interface GhostSkinConfig {
  id: GhostSkinId;
  nameRu: string;
  nameEn: string;
  descRu: string;
  descEn: string;
  price: number;
  bodyColor: string;
  emissiveColor: string;
  particleColor: string;
  accentColor: string;
  accessory: GhostAccessory;
}

export interface ApartmentThemeConfig {
  id: ApartmentThemeId;
  nameRu: string;
  nameEn: string;
  descRu: string;
  descEn: string;
  price: number;
  wallTopColor: string;
  wallSideColor: string;
  bgTopColor: string;
  bgBottomColor: string;
  silhouetteTint: string;
  silhouetteActiveTint: string;
  rugPrimaryColor: string;
  rugAccentColor: string;
  floors: Record<FloorStyle, [string, string]>;
}

export interface FurnitureStyleConfig {
  id: FurnitureStyleId;
  nameRu: string;
  nameEn: string;
  descRu: string;
  descEn: string;
  price: number;
  woodPrimary: string;
  woodAccent: string;
  kitchenAppliance: string;
  bathCeramic: string;
  fabricPrimary: string;
  pillowColor: string;
  metalAccent: string;
}

export interface BoosterItemConfig {
  id: BoosterType;
  nameRu: string;
  nameEn: string;
  descRu: string;
  descEn: string;
  priceCoins: number;
}

export interface IapPackConfig {
  sku: string;
  titleRu: string;
  titleEn: string;
  descRu: string;
  descEn: string;
  priceDisplayRu: string;
  priceDisplayEn: string;
  badgeRu?: string;
  badgeEn?: string;
  grantsNoAds?: boolean;
  coins: number;
  boosters?: Partial<Record<BoosterType, number>>;
}

export interface SaveData {
  version: number;
  lang: Language;
  soundEnabled: boolean;
  coins: number;
  totalStars: number;
  levelStars: Record<number, number>;
  highestUnlockedLevel: number;
  boosters: Record<BoosterType, number>;
  ownedGhostSkins: GhostSkinId[];
  equippedGhostSkin: GhostSkinId;
  ownedThemes: ApartmentThemeId[];
  equippedTheme: ApartmentThemeId;
  ownedFurnitureStyles: FurnitureStyleId[];
  equippedFurnitureStyle: FurnitureStyleId;
  noAds: boolean;
  lastDailyClaimDate: string | null;
  levelsCompletedCount: number;
}

export type GamePhase =
  | 'TITLE'
  | 'INTRO_PREVIEW'
  | 'SCRAMBLING'
  | 'PLAYING'
  | 'VICTORY';

export interface TutorialStepInfo {
  step: number;
  total: number;
  mode: 'drag' | 'rotate';
  itemId: string;
  textRu: string;
  textEn: string;
  highlightRotateBtn: boolean;
}

export interface GameSnapshot {
  phase: GamePhase;
  levelIndex: number;
  levelId: number;
  placedCount: number;
  totalCount: number;
  elapsedSec: number;
  movesCount: number;
  armedBooster: BoosterType | null;
  activeItemId: string | null;
  selectedItemId: string | null;
  wrongAngleItemId: string | null;
  tutorialStep: TutorialStepInfo | null;
}
