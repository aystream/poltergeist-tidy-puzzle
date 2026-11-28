import { GamePhase } from '../types';

export type ShopTab = 'skins' | 'themes' | 'furniture' | 'boosters';
export type ActiveModal = 'none' | 'shop' | 'levels' | 'victory' | 'help';

export function isShopTab(value: string | undefined): value is ShopTab {
  return (
    value === 'skins' ||
    value === 'themes' ||
    value === 'furniture' ||
    value === 'boosters'
  );
}

/**
 * Determines which modal should become active after closing a secondary modal.
 * When a level is already in the VICTORY state with recorded victory data,
 * closing Shop/Levels/Help returns to the Victory modal instead of stranding
 * the player on an unresponsive completed board.
 */
export function resolveModalAfterClose(
  phase: GamePhase,
  hasVictoryData: boolean
): ActiveModal {
  return phase === 'VICTORY' && hasVictoryData ? 'victory' : 'none';
}

/**
 * Keeps modal and cached victory state consistent when gameplay phase changes.
 */
export function resolveModalOnSnapshot(
  activeModal: ActiveModal,
  phase: GamePhase
): { activeModal: ActiveModal; clearVictory: boolean } {
  if (phase !== 'VICTORY') {
    return {
      activeModal: activeModal === 'victory' ? 'none' : activeModal,
      clearVictory: true,
    };
  }
  return {
    activeModal,
    clearVictory: false,
  };
}

/**
 * Opens the Victory modal once the victory animation finishes unless the player
 * already opened another modal (closing that modal will return to Victory).
 */
export function resolveModalOnVictory(activeModal: ActiveModal): ActiveModal {
  if (activeModal === 'none' || activeModal === 'victory') {
    return 'victory';
  }
  return activeModal;
}

/**
 * Booster taps should only redirect to the Boosters shop tab when the player
 * is actively playing and genuinely out of charges for that booster.
 */
export function shouldOpenBoosterShop(
  phase: GamePhase,
  boosterCount: number
): boolean {
  return phase === 'PLAYING' && boosterCount <= 0;
}
