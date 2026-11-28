import * as THREE from 'three';
import { SoundEngine } from '../audio/SoundEngine';
import { t } from '../config/i18n';
import {
  getApartmentTheme,
  getFurnitureStyle,
  getGhostSkin,
} from '../config/themes';
import { FURNITURE_SPECS, LEVELS } from '../levels/levelData';
import {
  degToRad,
  normalizeAngle,
  PhysicsWorld,
  shortestAngleDiff,
} from '../physics/PhysicsWorld';
import { IPlatformAdapter } from '../platform/PlatformAdapter';
import { SceneManager } from '../render/SceneManager';
import { GameStore } from '../state/GameStore';
import {
  BoosterType,
  GamePhase,
  GameSnapshot,
  LevelDef,
  TutorialStepInfo,
} from '../types';

interface ItemMeta {
  id: string;
  kind: 'furniture' | 'rug';
  typeKey: string;
  rugLayerIndex: number;
  symmetry: 1 | 2 | 4;
  targetX: number;
  targetY: number;
  targetAngleRad: number;
  startX: number;
  startY: number;
  startAngleRad: number;
}

interface MagnetFlight {
  id: string;
  silId: string;
  fromX: number;
  fromY: number;
  fromAngle: number;
  toX: number;
  toY: number;
  toAngle: number;
  progress: number;
  duration: number;
}

export interface ControllerUiHooks {
  onSnapshot?: (snap: GameSnapshot, level: LevelDef) => void;
  onToast?: (msg: string, tone?: 'info' | 'success' | 'warn') => void;
  onVictory?: (result: {
    level: LevelDef;
    stars: number;
    coinsEarned: number;
    elapsedSec: number;
    movesCount: number;
  }) => void;
}

function easeInOutCubic(x: number): number {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export class GameController {
  readonly scene: SceneManager;
  readonly physics = new PhysicsWorld();
  readonly sound = new SoundEngine();
  readonly store: GameStore;
  readonly adapter: IPlatformAdapter;

  private hooks: ControllerUiHooks = {};
  private level: LevelDef = LEVELS[0];
  private phase: GamePhase = 'TITLE';
  private itemMetas = new Map<string, ItemMeta>();
  private itemToSil = new Map<string, string>();
  private silToItem = new Map<string, string>();

  private elapsedSec = 0;
  private phaseTimer = 0;
  private movesCount = 0;
  private snapCombo = 0;
  private armedBooster: BoosterType | null = null;
  private selectedItemId: string | null = null;
  private wrongAngleItemId: string | null = null;

  private activePointerId: number | null = null;
  private activeDragId: string | null = null;
  private dragStartScreen = { x: 0, y: 0 };
  private dragStartTime = 0;
  private dragMoved = false;
  private dragStarted = false;
  private rotatedViaSecondFinger = false;
  private dragOffset = { x: 0, y: 0 };
  private activeLiftY = 0;

  private magnetFlight: MagnetFlight | null = null;
  private victoryWaveTimer = -1;
  private victoryPendingData: {
    level: LevelDef;
    stars: number;
    coinsEarned: number;
    elapsedSec: number;
    movesCount: number;
  } | null = null;

  private rafId = 0;
  private lastFrameMs = 0;
  private totalTime = 0;
  private unsubscribeStore: () => void;

  constructor(
    canvasContainer: HTMLElement,
    store: GameStore,
    adapter: IPlatformAdapter
  ) {
    this.store = store;
    this.adapter = adapter;

    const save = store.getState();
    this.sound.setEnabled(save.soundEnabled);

    this.scene = new SceneManager(
      canvasContainer,
      getGhostSkin(save.equippedGhostSkin),
      getApartmentTheme(save.equippedTheme)
    );

    this.physics.setCallbacks({
      onBump: (_id, intensity) => {
        this.sound.playBump(intensity);
      },
      onDoorCreak: () => {
        this.sound.playDoorCreak();
      },
      onRotateComplete: (id) => {
        if (this.phase === 'PLAYING' && (!this.dragStarted || this.activeDragId !== id)) {
          const snapped = this.trySnapItem(id);
          if (!snapped) {
            this.syncTutorialAutoSelect();
            this.emitSnapshot();
          }
        }
      },
      onRotateBlocked: () => {
        this.sound.playRotateBlocked();
        this.adapter.haptic('light');
        const dict = t(this.store.getState().lang);
        this.hooks.onToast?.(dict.blockedRotateToast, 'warn');
      },
    });

    this.unsubscribeStore = store.subscribe((next) => {
      this.sound.setEnabled(next.soundEnabled);
      this.scene.applyGhostSkin(getGhostSkin(next.equippedGhostSkin));
      this.scene.applyBackdropTheme(getApartmentTheme(next.equippedTheme));
      this.scene.applyFurnitureStyle(getFurnitureStyle(next.equippedFurnitureStyle));
    });

    const dom = this.scene.renderer.domElement;
    dom.style.touchAction = 'none';
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    window.addEventListener('keydown', this.onKeyDown);

    this.mountTitleBackdrop();
    this.startLoop();
  }

  setHooks(hooks: ControllerUiHooks): void {
    this.hooks = hooks;
    this.emitSnapshot();
  }

  getCurrentLevel(): LevelDef {
    return this.level;
  }

  getSnapshot(): GameSnapshot {
    return {
      phase: this.phase,
      levelIndex: this.level.index,
      levelId: this.level.id,
      placedCount: this.itemToSil.size,
      totalCount: this.itemMetas.size,
      elapsedSec: this.elapsedSec,
      movesCount: this.movesCount,
      armedBooster: this.armedBooster,
      activeItemId: this.activeDragId,
      selectedItemId: this.selectedItemId,
      wrongAngleItemId: this.wrongAngleItemId,
      tutorialStep: this.computeTutorialStep(),
    };
  }

  private emitSnapshot(): void {
    this.hooks.onSnapshot?.(this.getSnapshot(), this.level);
  }

  mountTitleBackdrop(): void {
    const save = this.store.getState();
    const previewIdx = Math.min(LEVELS.length - 1, Math.max(0, save.highestUnlockedLevel));
    const showcaseLevel = LEVELS[previewIdx];
    this.prepareLevelScene(showcaseLevel);
    this.phase = 'TITLE';
    this.scene.ghost.group.visible = true;
    this.emitSnapshot();
  }

  startLevel(levelIndex: number, skipIntro = false): void {
    const clampedIdx = Math.max(0, Math.min(LEVELS.length - 1, levelIndex));
    const lvl = LEVELS[clampedIdx];
    this.prepareLevelScene(lvl);

    this.adapter.trackEvent('level_start', { levelId: lvl.id, index: lvl.index });

    if (skipIntro) {
      this.applyScrambledStartState();
      this.phase = 'PLAYING';
      this.scene.ghost.group.visible = false;
      this.syncTutorialAutoSelect();
      this.refreshTutorialSilhouetteHighlight();
    } else {
      this.phase = 'INTRO_PREVIEW';
      this.phaseTimer = 0;
      this.scene.ghost.group.visible = true;
      const cx = (lvl.bounds.minX + lvl.bounds.maxX) * 0.5;
      const cy = (lvl.bounds.minY + lvl.bounds.maxY) * 0.5;
      this.scene.ghost.group.position.set(cx, 2.2, cy);
    }
    this.emitSnapshot();
  }

  restartLevel(): void {
    this.sound.playButton();
    this.startLevel(this.level.index, true);
  }

  skipIntroNow(): void {
    if (this.phase === 'INTRO_PREVIEW') {
      this.beginScramble();
    } else if (this.phase === 'SCRAMBLING') {
      this.applyScrambledStartState();
      this.phase = 'PLAYING';
      this.scene.ghost.group.visible = false;
      this.syncTutorialAutoSelect();
      this.refreshTutorialSilhouetteHighlight();
      this.emitSnapshot();
    }
  }

  private prepareLevelScene(lvl: LevelDef): void {
    this.level = lvl;
    this.itemMetas.clear();
    this.itemToSil.clear();
    this.silToItem.clear();
    this.elapsedSec = 0;
    this.phaseTimer = 0;
    this.movesCount = 0;
    this.snapCombo = 0;
    this.armedBooster = null;
    this.selectedItemId = null;
    this.wrongAngleItemId = null;
    this.activeDragId = null;
    this.activePointerId = null;
    this.dragStarted = false;
    this.rotatedViaSecondFinger = false;
    this.magnetFlight = null;
    this.victoryWaveTimer = -1;
    this.victoryPendingData = null;

    for (const f of lvl.furniture) {
      const spec = FURNITURE_SPECS[f.type];
      this.itemMetas.set(f.id, {
        id: f.id,
        kind: 'furniture',
        typeKey: f.type,
        rugLayerIndex: 0,
        symmetry: spec.rotationSymmetry,
        targetX: f.targetX,
        targetY: f.targetY,
        targetAngleRad: degToRad(f.targetAngleDeg),
        startX: f.startX,
        startY: f.startY,
        startAngleRad: degToRad(f.startAngleDeg),
      });
    }
    lvl.rugs.forEach((r, idx) => {
      this.itemMetas.set(r.id, {
        id: r.id,
        kind: 'rug',
        typeKey: 'rug',
        rugLayerIndex: idx,
        symmetry: r.symmetry,
        targetX: r.targetX,
        targetY: r.targetY,
        targetAngleRad: degToRad(r.targetAngleDeg),
        startX: r.startX,
        startY: r.startY,
        startAngleRad: degToRad(r.startAngleDeg),
      });
    });

    const save = this.store.getState();
    this.scene.loadLevel(
      lvl,
      getApartmentTheme(save.equippedTheme),
      getFurnitureStyle(save.equippedFurnitureStyle)
    );
    this.physics.loadLevel(lvl);

    // Put items initially at their clean target spots for Intro / Title preview
    for (const meta of this.itemMetas.values()) {
      const mesh = this.scene.getItemMesh(meta.id);
      if (mesh) {
        const yPos = meta.kind === 'rug' ? meta.rugLayerIndex * 0.0008 : 0;
        mesh.position.set(meta.targetX, yPos, meta.targetY);
        mesh.rotation.y = -meta.targetAngleRad;
      }
      this.physics.setItemTransform(meta.id, meta.targetX, meta.targetY, meta.targetAngleRad);
    }
  }

  private beginScramble(): void {
    this.phase = 'SCRAMBLING';
    this.phaseTimer = 0;
    this.scene.ghost.group.visible = true;
    this.sound.playGhostSwoosh();
    const skin = getGhostSkin(this.store.getState().equippedGhostSkin);
    const cx = (this.level.bounds.minX + this.level.bounds.maxX) * 0.5;
    const cy = (this.level.bounds.minY + this.level.bounds.maxY) * 0.5;
    this.scene.vfx.spawnBurst(cx, 1.5, cy, skin.particleColor, 26, 4.2);
    this.emitSnapshot();
  }

  private applyScrambledStartState(): void {
    for (const meta of this.itemMetas.values()) {
      this.physics.setItemTransform(meta.id, meta.startX, meta.startY, meta.startAngleRad);
      const mesh = this.scene.getItemMesh(meta.id);
      if (mesh) {
        const yPos = meta.kind === 'rug' ? meta.rugLayerIndex * 0.0008 : 0;
        mesh.position.set(meta.startX, yPos, meta.startY);
        mesh.rotation.y = -meta.startAngleRad;
      }
      this.scene.setSilhouetteState(meta.id, { matched: false, highlighted: false });
    }
  }

  activateBooster(type: BoosterType): boolean {
    if (this.phase !== 'PLAYING' || this.magnetFlight) return false;
    const dict = t(this.store.getState().lang);
    const count = this.store.getState().boosters[type] ?? 0;

    if (count <= 0) {
      this.hooks.onToast?.(dict.noBoosterToast, 'warn');
      this.sound.playRotateBlocked();
      return false;
    }

    if (type === 'phantom_lift') {
      this.armedBooster = this.armedBooster === 'phantom_lift' ? null : 'phantom_lift';
      this.sound.playButton();
      this.emitSnapshot();
      return true;
    }

    if (type === 'hint') {
      const pair = this.findUnplacedPair(false);
      if (!pair) return false;
      const pose = this.physics.getItemPose(pair.meta.id);
      if (!pose) return false;
      this.store.consumeBooster('hint');
      this.sound.playBooster();
      this.scene.vfx.showHint(pose.x, pose.y, pair.silMeta.targetX, pair.silMeta.targetY);
      this.emitSnapshot();
      return true;
    }

    if (type === 'auto_magnet') {
      const pair = this.findUnplacedPair(true);
      if (!pair) return false;
      const pose = this.physics.getItemPose(pair.meta.id);
      if (!pose) return false;

      if (this.activeDragId === pair.meta.id) {
        this.physics.endDrag();
        this.activeDragId = null;
        this.activePointerId = null;
      }

      this.store.consumeBooster('auto_magnet');
      this.sound.playBooster();
      this.scene.vfx.spawnBurst(pose.x, 0.7, pose.y, '#80e5ff', 14, 2.5);
      this.magnetFlight = {
        id: pair.meta.id,
        silId: pair.silMeta.id,
        fromX: pose.x,
        fromY: pose.y,
        fromAngle: pose.angle,
        toX: pair.silMeta.targetX,
        toY: pair.silMeta.targetY,
        toAngle: pair.silMeta.targetAngleRad,
        progress: 0,
        duration: 0.5,
      };
      this.emitSnapshot();
      return true;
    }

    return false;
  }

  private findUnplacedPair(preferLargeFurniture: boolean): {
    meta: ItemMeta;
    silMeta: ItemMeta;
  } | null {
    const unplaced = Array.from(this.itemMetas.values()).filter(
      (m) => !this.itemToSil.has(m.id)
    );
    if (unplaced.length === 0) return null;

    if (preferLargeFurniture) {
      unplaced.sort((a, b) => {
        if (a.kind !== b.kind) return a.kind === 'furniture' ? -1 : 1;
        const areaA =
          a.kind === 'furniture'
            ? FURNITURE_SPECS[a.typeKey as keyof typeof FURNITURE_SPECS].w *
              FURNITURE_SPECS[a.typeKey as keyof typeof FURNITURE_SPECS].h
            : 0.5;
        const areaB =
          b.kind === 'furniture'
            ? FURNITURE_SPECS[b.typeKey as keyof typeof FURNITURE_SPECS].w *
              FURNITURE_SPECS[b.typeKey as keyof typeof FURNITURE_SPECS].h
            : 0.5;
        return areaB - areaA;
      });
    }

    for (const meta of unplaced) {
      // Prefer its own silhouette if free, else any free silhouette of matching typeKey
      if (!this.silToItem.has(meta.id)) {
        return { meta, silMeta: meta };
      }
      for (const candidate of this.itemMetas.values()) {
        if (
          candidate.kind === meta.kind &&
          candidate.typeKey === meta.typeKey &&
          !this.silToItem.has(candidate.id)
        ) {
          return { meta, silMeta: candidate };
        }
      }
    }
    return null;
  }

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.sound.unlock();

    if (this.phase === 'INTRO_PREVIEW' || this.phase === 'SCRAMBLING') {
      this.skipIntroNow();
      return;
    }

    if (this.phase !== 'PLAYING' || this.magnetFlight) return;

    // Right-click desktop shortcut rotates piece under cursor or current selection
    if (e.button === 2) {
      e.preventDefault();
      const pick = this.scene.raycastPick(e.clientX, e.clientY);
      const targetId = pick?.id ?? this.activeDragId ?? this.selectedItemId;
      if (targetId) {
        this.rotateItem(targetId);
      }
      return;
    }

    // 2nd finger tap while holding an item -> rotate in place immediately
    if (this.activePointerId !== null) {
      if (this.activeDragId && e.pointerId !== this.activePointerId) {
        this.rotateItem(this.activeDragId);
        this.rotatedViaSecondFinger = true;
      }
      return;
    }

    const pick = this.scene.raycastPick(e.clientX, e.clientY);
    if (!pick) {
      if (this.selectedItemId !== null || this.wrongAngleItemId !== null) {
        this.selectedItemId = null;
        this.wrongAngleItemId = null;
        this.refreshTutorialSilhouetteHighlight();
        this.emitSnapshot();
      }
      return;
    }

    const meta = this.itemMetas.get(pick.id);
    const floorPt = this.scene.screenToFloor(e.clientX, e.clientY);
    const pose = this.physics.getItemPose(pick.id);
    if (!meta || !floorPt || !pose) return;

    this.activePointerId = e.pointerId;
    this.activeDragId = pick.id;
    this.selectedItemId = pick.id;
    if (this.wrongAngleItemId && this.wrongAngleItemId !== pick.id) {
      this.wrongAngleItemId = null;
    }
    this.dragStartScreen = { x: e.clientX, y: e.clientY };
    this.dragStartTime = performance.now();
    this.dragMoved = false;
    this.dragStarted = false;
    this.rotatedViaSecondFinger = false;
    this.dragOffset = { x: pose.x - floorPt.x, y: pose.y - floorPt.y };

    this.sound.playTick();
    this.highlightMatchingSilhouettes(meta, true);
    this.emitSnapshot();
  };

  private startPhysicsDrag(): void {
    if (this.dragStarted || !this.activeDragId) return;
    const id = this.activeDragId;
    const meta = this.itemMetas.get(id);
    const pose = this.physics.getItemPose(id);
    if (!meta || !pose) return;

    this.dragStarted = true;

    // Detach from matched silhouette only once an actual drag starts
    const prevSil = this.itemToSil.get(id);
    if (prevSil) {
      this.itemToSil.delete(id);
      this.silToItem.delete(prevSil);
      this.scene.setSilhouetteState(prevSil, { matched: false });
      this.sound.playUnsnap();
    }

    const usePhantom = this.armedBooster === 'phantom_lift' && meta.kind === 'furniture';
    this.physics.beginDrag(id, usePhantom);
    this.adapter.haptic('light');
    this.highlightMatchingSilhouettes(meta, true);
    this.scene.setCameraFocus(true, pose.x, pose.y);
    this.emitSnapshot();
  }

  private onPointerMove = (e: PointerEvent): void => {
    if (this.activePointerId !== e.pointerId || !this.activeDragId) return;
    const distPx = Math.hypot(
      e.clientX - this.dragStartScreen.x,
      e.clientY - this.dragStartScreen.y
    );
    if (distPx > 14) {
      this.dragMoved = true;
      if (!this.dragStarted) {
        this.startPhysicsDrag();
      }
    }
    if (!this.dragStarted) return;
    const floorPt = this.scene.screenToFloor(e.clientX, e.clientY);
    if (!floorPt) return;
    const tx = floorPt.x + this.dragOffset.x;
    const ty = floorPt.y + this.dragOffset.y;
    this.physics.updateDragTarget(tx, ty);
    this.scene.setCameraFocus(true, tx, ty);
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (this.activePointerId !== e.pointerId || !this.activeDragId) return;
    const id = this.activeDragId;
    const elapsedMs = performance.now() - this.dragStartTime;
    const wasStarted = this.dragStarted;
    const wasQuickTap =
      !wasStarted && !this.dragMoved && !this.rotatedViaSecondFinger && elapsedMs < 380;
    const meta = this.itemMetas.get(id);

    this.activePointerId = null;
    this.activeDragId = null;
    this.dragStarted = false;
    this.rotatedViaSecondFinger = false;
    this.activeLiftY = 0;
    this.scene.vfx.setLiftHalo(false);
    this.scene.setCameraFocus(false);
    if (meta) {
      this.highlightMatchingSilhouettes(meta, false);
    }

    if (wasQuickTap) {
      this.rotateItem(id);
      this.refreshTutorialSilhouetteHighlight();
      return;
    }

    if (wasStarted) {
      const res = this.physics.endDrag();
      if (res?.phantomBlocked) {
        const dict = t(this.store.getState().lang);
        this.hooks.onToast?.(dict.blockedRotateToast, 'warn');
        this.sound.playRotateBlocked();
      } else if (res?.phantomUsed) {
        this.store.consumeBooster('phantom_lift');
        this.armedBooster = null;
        this.sound.playBooster();
      }
      this.movesCount += 1;
      this.trySnapItem(id);
    }

    this.refreshTutorialSilhouetteHighlight();
    this.emitSnapshot();
  };

  private rotateItem(id: string): boolean {
    const meta = this.itemMetas.get(id);
    if (!meta || this.phase !== 'PLAYING' || this.magnetFlight) return false;

    const prevSil = this.itemToSil.get(id);
    if (prevSil) {
      this.itemToSil.delete(id);
      this.silToItem.delete(prevSil);
      this.scene.setSilhouetteState(prevSil, { matched: false });
    }

    this.selectedItemId = id;
    const quickTap = !this.dragStarted || this.activeDragId !== id;
    const ok = this.physics.rotateItemBy90(id, quickTap);
    if (!ok) return false;

    this.sound.playRotate();
    this.adapter.haptic('light');
    this.movesCount += 1;
    this.emitSnapshot();
    return true;
  }

  rotateSelected(): boolean {
    if (this.phase !== 'PLAYING' || this.magnetFlight) return false;
    const targetId =
      this.activeDragId ?? this.selectedItemId ?? this.computeTutorialStep()?.itemId ?? null;
    if (!targetId) {
      const dict = t(this.store.getState().lang);
      this.hooks.onToast?.(dict.selectItemToRotateToast, 'info');
      return false;
    }
    return this.rotateItem(targetId);
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (this.phase !== 'PLAYING') return;
    if (e.code === 'KeyR' || e.code === 'Space') {
      const targetId =
        this.activeDragId ?? this.selectedItemId ?? this.computeTutorialStep()?.itemId ?? null;
      if (targetId) {
        e.preventDefault();
        this.rotateItem(targetId);
      }
    } else if (e.code === 'KeyZ') {
      this.restartLevel();
    }
  };

  private computeTutorialStep(): TutorialStepInfo | null {
    if (this.level.index !== 0 || this.phase !== 'PLAYING') return null;

    const ru = t('ru');
    const en = t('en');

    const table = this.itemMetas.get('table_1');
    if (table && !this.itemToSil.has('table_1')) {
      return {
        step: 1,
        total: 3,
        mode: 'drag',
        itemId: 'table_1',
        textRu: ru.tutStep1Drag,
        textEn: en.tutStep1Drag,
        highlightRotateBtn: false,
      };
    }

    const bed = this.itemMetas.get('bed_1');
    if (bed && !this.itemToSil.has('bed_1')) {
      const pose = this.physics.getItemPose('bed_1');
      const aligned =
        pose !== null &&
        this.matchAngleForSymmetry(pose.angle, bed.targetAngleRad, bed.symmetry) !== null;
      if (!aligned) {
        return {
          step: 2,
          total: 3,
          mode: 'rotate',
          itemId: 'bed_1',
          textRu: ru.tutStep2Rotate,
          textEn: en.tutStep2Rotate,
          highlightRotateBtn: true,
        };
      }
      return {
        step: 2,
        total: 3,
        mode: 'drag',
        itemId: 'bed_1',
        textRu: ru.tutStep2Drag,
        textEn: en.tutStep2Drag,
        highlightRotateBtn: false,
      };
    }

    const chair = this.itemMetas.get('chair_1');
    if (chair && !this.itemToSil.has('chair_1')) {
      const pose = this.physics.getItemPose('chair_1');
      const aligned =
        pose !== null &&
        this.matchAngleForSymmetry(pose.angle, chair.targetAngleRad, chair.symmetry) !== null;
      if (!aligned) {
        return {
          step: 3,
          total: 3,
          mode: 'rotate',
          itemId: 'chair_1',
          textRu: ru.tutStep3Rotate,
          textEn: en.tutStep3Rotate,
          highlightRotateBtn: true,
        };
      }
      return {
        step: 3,
        total: 3,
        mode: 'drag',
        itemId: 'chair_1',
        textRu: ru.tutStep3Drag,
        textEn: en.tutStep3Drag,
        highlightRotateBtn: false,
      };
    }

    return null;
  }

  private syncTutorialAutoSelect(): void {
    const step = this.computeTutorialStep();
    if (
      step &&
      step.mode === 'rotate' &&
      (!this.selectedItemId || this.itemToSil.has(this.selectedItemId))
    ) {
      this.selectedItemId = step.itemId;
    }
  }

  private refreshTutorialSilhouetteHighlight(): void {
    if (this.level.index !== 0 || this.phase !== 'PLAYING' || this.activeDragId) return;
    const step = this.computeTutorialStep();
    for (const meta of this.itemMetas.values()) {
      if (!this.silToItem.has(meta.id)) {
        this.scene.setSilhouetteState(meta.id, {
          highlighted: step?.itemId === meta.id,
        });
      }
    }
  }

  private highlightMatchingSilhouettes(meta: ItemMeta, active: boolean): void {
    for (const candidate of this.itemMetas.values()) {
      if (candidate.kind === meta.kind && candidate.typeKey === meta.typeKey) {
        if (!this.silToItem.has(candidate.id)) {
          this.scene.setSilhouetteState(candidate.id, { highlighted: active });
        }
      }
    }
  }

  private trySnapItem(id: string): boolean {
    const meta = this.itemMetas.get(id);
    const pose = this.physics.getItemPose(id);
    if (!meta || !pose) return false;

    let bestSil: ItemMeta | null = null;
    let bestDist = meta.kind === 'rug' ? 0.72 : 0.62;
    let bestSnapAngle = 0;

    for (const sil of this.itemMetas.values()) {
      if (sil.kind !== meta.kind || sil.typeKey !== meta.typeKey) continue;
      if (this.silToItem.has(sil.id)) continue;

      const dist = Math.hypot(pose.x - sil.targetX, pose.y - sil.targetY);
      if (dist >= bestDist) continue;

      const matchedAngle = this.matchAngleForSymmetry(
        pose.angle,
        sil.targetAngleRad,
        meta.symmetry
      );
      if (matchedAngle === null) continue;

      bestDist = dist;
      bestSil = sil;
      bestSnapAngle = matchedAngle;
    }

    if (!bestSil) {
      let nearWrongAngle = false;
      for (const sil of this.itemMetas.values()) {
        if (sil.kind !== meta.kind || sil.typeKey !== meta.typeKey) continue;
        if (this.silToItem.has(sil.id)) continue;
        const dist = Math.hypot(pose.x - sil.targetX, pose.y - sil.targetY);
        if (dist < 0.82) {
          nearWrongAngle = true;
          break;
        }
      }

      if (nearWrongAngle) {
        this.wrongAngleItemId = id;
        this.selectedItemId = id;
        this.adapter.haptic('light');
      } else if (this.wrongAngleItemId === id) {
        this.wrongAngleItemId = null;
      }

      this.snapCombo = 0;
      return false;
    }

    if (this.wrongAngleItemId === id) {
      this.wrongAngleItemId = null;
    }
    this.snapItemToSilhouette(id, bestSil.id, bestSil.targetX, bestSil.targetY, bestSnapAngle);
    return true;
  }

  private matchAngleForSymmetry(
    currentRad: number,
    targetRad: number,
    symmetry: 1 | 2 | 4
  ): number | null {
    const tol = 0.42;
    if (symmetry === 4) {
      return Math.round(currentRad / (Math.PI * 0.5)) * (Math.PI * 0.5);
    }
    if (symmetry === 2) {
      if (Math.abs(shortestAngleDiff(targetRad, currentRad)) < tol) {
        return targetRad;
      }
      const flipped = normalizeAngle(targetRad + Math.PI);
      if (Math.abs(shortestAngleDiff(flipped, currentRad)) < tol) {
        return flipped;
      }
      return null;
    }
    if (Math.abs(shortestAngleDiff(targetRad, currentRad)) < tol) {
      return targetRad;
    }
    return null;
  }

  private snapItemToSilhouette(
    itemId: string,
    silId: string,
    tx: number,
    ty: number,
    targetAngleRad: number
  ): void {
    this.physics.setItemTransform(itemId, tx, ty, targetAngleRad);
    const mesh = this.scene.getItemMesh(itemId);
    if (mesh) {
      const meta = this.itemMetas.get(itemId);
      const yPos = meta?.kind === 'rug' ? meta.rugLayerIndex * 0.0008 : 0;
      mesh.position.set(tx, yPos, ty);
      mesh.rotation.y = -targetAngleRad;
    }

    this.itemToSil.set(itemId, silId);
    this.silToItem.set(silId, itemId);
    this.scene.setSilhouetteState(silId, { matched: true, highlighted: false });
    this.scene.vfx.hideHint();

    if (this.wrongAngleItemId === itemId) {
      this.wrongAngleItemId = null;
    }
    if (this.selectedItemId === itemId) {
      this.selectedItemId = null;
    }

    this.snapCombo += 1;
    this.sound.playSnap(this.snapCombo);
    this.adapter.haptic('medium');
    this.scene.vfx.spawnRing(tx, ty, '#66ffaa', 1.35);
    this.scene.vfx.spawnBurst(tx, 0.35, ty, '#ffe066', 12, 2.2);

    this.syncTutorialAutoSelect();
    this.refreshTutorialSilhouetteHighlight();
    this.emitSnapshot();

    if (this.itemToSil.size === this.itemMetas.size && this.phase === 'PLAYING') {
      this.enterVictory();
    }
  }

  private enterVictory(): void {
    this.phase = 'VICTORY';
    this.victoryWaveTimer = 0;
    this.selectedItemId = null;
    this.wrongAngleItemId = null;
    this.armedBooster = null;
    this.scene.vfx.setSelectionHalo(false);
    this.scene.vfx.setLiftHalo(false);
    this.scene.vfx.hideHint();

    const par = this.level.parTimeSec;
    const stars = this.elapsedSec <= par ? 3 : this.elapsedSec <= par * 1.75 ? 2 : 1;
    const coinsEarned = this.level.rewardCoins + (stars - 1) * 15;

    this.store.completeLevel(this.level.index, stars, coinsEarned, LEVELS.length);
    this.adapter.trackEvent('level_complete', {
      levelId: this.level.id,
      stars,
      coinsEarned,
      elapsedSec: Math.round(this.elapsedSec),
      movesCount: this.movesCount,
    });

    this.sound.playVictory();
    this.adapter.haptic('success');

    const cx = (this.level.bounds.minX + this.level.bounds.maxX) * 0.5;
    const cy = (this.level.bounds.minY + this.level.bounds.maxY) * 0.5;
    this.scene.vfx.spawnBurst(cx, 0.8, cy, '#ffd257', 30, 4.5);
    this.scene.vfx.spawnRing(cx, cy, '#ffd257', 4.5);

    this.victoryPendingData = {
      level: this.level,
      stars,
      coinsEarned,
      elapsedSec: Math.round(this.elapsedSec),
      movesCount: this.movesCount,
    };

    this.emitSnapshot();
  }

  private startLoop(): void {
    this.lastFrameMs = performance.now();
    const tick = (nowMs: number) => {
      this.rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000));
      this.lastFrameMs = nowMs;
      this.totalTime += dt;
      this.update(dt);
      this.scene.render();
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private update(dt: number): void {
    this.scene.vfx.update(dt, this.totalTime);

    if (this.phase === 'TITLE') {
      const cx = (this.level.bounds.minX + this.level.bounds.maxX) * 0.5;
      const cy = (this.level.bounds.minY + this.level.bounds.maxY) * 0.5;
      this.scene.ghost.group.position.set(
        cx + Math.sin(this.totalTime * 0.9) * 1.6,
        2.1 + Math.sin(this.totalTime * 2.2) * 0.25,
        cy + Math.cos(this.totalTime * 0.7) * 1.8
      );
      this.scene.ghost.group.rotation.y = Math.sin(this.totalTime * 0.8) * 0.35;
      this.scene.ghost.update(this.totalTime);
      this.scene.updateCamera(dt);
      return;
    }

    if (this.phase === 'INTRO_PREVIEW') {
      this.phaseTimer += dt;
      this.scene.ghost.update(this.totalTime);
      const cx = (this.level.bounds.minX + this.level.bounds.maxX) * 0.5;
      const cy = (this.level.bounds.minY + this.level.bounds.maxY) * 0.5;
      this.scene.ghost.group.position.set(
        cx + Math.sin(this.totalTime * 2.2) * 0.5,
        2.1 + Math.sin(this.totalTime * 4) * 0.18,
        cy - 1.5 + this.phaseTimer * 0.8
      );
      if (this.phaseTimer >= 1.35) {
        this.beginScramble();
      }
      this.scene.updateCamera(dt);
      return;
    }

    if (this.phase === 'SCRAMBLING') {
      this.phaseTimer += dt;
      const dur = 0.82;
      const rawK = Math.min(1, this.phaseTimer / dur);
      const k = easeInOutCubic(rawK);

      const cx = (this.level.bounds.minX + this.level.bounds.maxX) * 0.5;
      const cy = (this.level.bounds.minY + this.level.bounds.maxY) * 0.5;
      this.scene.ghost.group.position.set(
        cx + Math.sin(rawK * Math.PI * 2) * 2.4,
        2.2 + Math.sin(rawK * Math.PI) * 1.2,
        THREE.MathUtils.lerp(cy - 3, cy + 4, rawK)
      );
      this.scene.ghost.update(this.totalTime);

      for (const meta of this.itemMetas.values()) {
        const mesh = this.scene.getItemMesh(meta.id);
        if (!mesh) continue;
        const x = THREE.MathUtils.lerp(meta.targetX, meta.startX, k);
        const y = THREE.MathUtils.lerp(meta.targetY, meta.startY, k);
        const angDiff = shortestAngleDiff(meta.startAngleRad, meta.targetAngleRad);
        const ang = meta.targetAngleRad + angDiff * k;
        const lift =
          meta.kind === 'furniture'
            ? Math.sin(rawK * Math.PI) * 0.65
            : meta.rugLayerIndex * 0.0008;
        mesh.position.set(x, lift, y);
        mesh.rotation.y = -ang;
      }

      if (rawK >= 1) {
        this.applyScrambledStartState();
        this.phase = 'PLAYING';
        this.scene.ghost.group.visible = false;
        this.syncTutorialAutoSelect();
        this.refreshTutorialSilhouetteHighlight();
        this.emitSnapshot();
      }
      this.scene.updateCamera(dt);
      return;
    }

    if (this.phase === 'PLAYING') {
      this.elapsedSec += dt;

      if (
        this.activeDragId &&
        !this.dragStarted &&
        performance.now() - this.dragStartTime > 260
      ) {
        this.dragMoved = true;
        this.startPhysicsDrag();
      }

      this.physics.step(dt);

      // Update magnet flight animation if running
      if (this.magnetFlight) {
        const mf = this.magnetFlight;
        mf.progress = Math.min(1, mf.progress + dt / mf.duration);
        const k = easeInOutCubic(mf.progress);
        const x = THREE.MathUtils.lerp(mf.fromX, mf.toX, k);
        const y = THREE.MathUtils.lerp(mf.fromY, mf.toY, k);
        const ang = mf.fromAngle + shortestAngleDiff(mf.toAngle, mf.fromAngle) * k;
        const lift = Math.sin(mf.progress * Math.PI) * 1.4;
        const mesh = this.scene.getItemMesh(mf.id);
        if (mesh) {
          mesh.position.set(x, lift, y);
          mesh.rotation.y = -ang;
        }
        if (mf.progress >= 1) {
          this.magnetFlight = null;
          this.snapItemToSilhouette(mf.id, mf.silId, mf.toX, mf.toY, mf.toAngle);
        }
      }

      // Sync physics poses -> 3D meshes
      for (const meta of this.itemMetas.values()) {
        if (this.magnetFlight?.id === meta.id) continue;
        const pose = this.physics.getItemPose(meta.id);
        const mesh = this.scene.getItemMesh(meta.id);
        if (!pose || !mesh) continue;

        const isDragged = this.activeDragId === meta.id && this.dragStarted;
        const restingY = meta.kind === 'rug' ? meta.rugLayerIndex * 0.0008 : 0;
        const targetLift =
          isDragged && this.armedBooster === 'phantom_lift' && meta.kind === 'furniture'
            ? 1.28
            : isDragged && meta.kind === 'furniture'
              ? 0.16
              : isDragged && meta.kind === 'rug'
                ? 0.014
                : restingY;
        if (isDragged) {
          this.activeLiftY = THREE.MathUtils.lerp(this.activeLiftY, targetLift, 1 - Math.exp(-18 * dt));
          if (this.armedBooster === 'phantom_lift' && meta.kind === 'furniture') {
            this.scene.vfx.setLiftHalo(true, pose.x, pose.y, 1.35);
          }
        }
        const yPos = isDragged ? this.activeLiftY : restingY;
        mesh.position.set(pose.x, yPos, pose.y);
        mesh.rotation.y = -pose.angle;
      }

      const showPhantomHalo = Boolean(
        this.activeDragId && this.dragStarted && this.armedBooster === 'phantom_lift'
      );
      if (!showPhantomHalo && this.selectedItemId && !this.magnetFlight) {
        const selPose = this.physics.getItemPose(this.selectedItemId);
        const dims = this.physics.getItemDims(this.selectedItemId);
        if (selPose && dims) {
          const scale = Math.max(0.95, Math.hypot(dims.w, dims.h) * 0.52);
          const color = this.wrongAngleItemId === this.selectedItemId ? '#ffd24d' : '#5ce1ff';
          this.scene.vfx.setSelectionHalo(true, selPose.x, selPose.y, scale, color);
        } else {
          this.scene.vfx.setSelectionHalo(false);
        }
      } else {
        this.scene.vfx.setSelectionHalo(false);
      }

      // Sync hinged doors
      for (const door of this.level.doors) {
        const dPose = this.physics.getDoorPose(door.id);
        const dMesh = this.scene.getDoorMesh(door.id);
        if (dPose && dMesh) {
          dMesh.position.set(dPose.x, 0, dPose.y);
          dMesh.rotation.y = -dPose.angle;
        }
      }

      this.scene.updateCamera(dt);
      return;
    }

    if (this.phase === 'VICTORY') {
      this.victoryWaveTimer += dt;
      const furnMeshes = this.scene.getFurnitureMeshes();
      furnMeshes.forEach((mesh, idx) => {
        const localT = this.victoryWaveTimer - idx * 0.04;
        if (localT > 0 && localT < 0.45) {
          mesh.position.y = Math.sin((localT / 0.45) * Math.PI) * 0.32;
        } else {
          mesh.position.y = 0;
        }
      });

      if (this.victoryPendingData && this.victoryWaveTimer >= 0.9) {
        const payload = this.victoryPendingData;
        this.victoryPendingData = null;
        this.hooks.onVictory?.(payload);
      }

      this.scene.updateCamera(dt);
    }
  }

  /**
   * Projects world coordinates of an item or its target silhouette to viewport CSS coordinates
   * (used for automated Playwright verification and smart onboarding tooltips).
   */
  getScreenPointForItem(id: string, target = false): { x: number; y: number } | null {
    const meta = this.itemMetas.get(id);
    if (!meta) return null;
    const pose = target
      ? { x: meta.targetX, y: meta.targetY }
      : this.physics.getItemPose(id);
    if (!pose) return null;

    const projY = meta.kind === 'rug' ? 0.02 : 0.35;
    const v = new THREE.Vector3(pose.x, projY, pose.y);
    v.project(this.scene.camera);
    const rect = this.scene.renderer.domElement.getBoundingClientRect();
    return {
      x: rect.left + (v.x * 0.5 + 0.5) * rect.width,
      y: rect.top + (-v.y * 0.5 + 0.5) * rect.height,
    };
  }

  getItemIds(): string[] {
    return Array.from(this.itemMetas.keys());
  }

  dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.unsubscribeStore();
    const dom = this.scene.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    window.removeEventListener('keydown', this.onKeyDown);
    this.physics.dispose();
    this.scene.dispose();
  }
}
