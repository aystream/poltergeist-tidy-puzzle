import './ui/styles.css';
import { GameController } from './game/GameController';
import { PhysicsWorld } from './physics/PhysicsWorld';
import { LocalSandboxAdapter } from './platform/PlatformAdapter';
import { GameStore } from './state/GameStore';
import { UIManager } from './ui/UIManager';

async function bootstrap(): Promise<void> {
  const canvasWrap = document.getElementById('game-canvas-wrap');
  const uiRoot = document.getElementById('ui-root');
  if (!canvasWrap || !uiRoot) {
    throw new Error('Missing #game-canvas-wrap or #ui-root mount elements');
  }

  const adapter = new LocalSandboxAdapter();
  const store = new GameStore(undefined, adapter);

  await Promise.all([PhysicsWorld.ensureInitialized(), adapter.init(), store.hydrate()]);

  const controller = new GameController(canvasWrap, store, adapter);
  new UIManager(uiRoot, store, controller, adapter);

  // Clean read-only & E2E inspection handle
  (window as unknown as { __GAME__: unknown }).__GAME__ = {
    getSnapshot: () => controller.getSnapshot(),
    getSave: () => store.getState(),
    getItemIds: () => controller.getItemIds(),
    getScreenPointForItem: (id: string, target = false) =>
      controller.getScreenPointForItem(id, target),
    startLevel: (index: number, skipIntro = true) =>
      controller.startLevel(index, skipIntro),
    skipIntro: () => controller.skipIntroNow(),
    activateBooster: (type: 'phantom_lift' | 'auto_magnet' | 'hint') =>
      controller.activateBooster(type),
    rotateSelected: () => controller.rotateSelected(),
  };
}

void bootstrap();
