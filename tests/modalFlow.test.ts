import { describe, expect, it } from 'vitest';
import {
  resolveModalAfterClose,
  resolveModalOnSnapshot,
  resolveModalOnVictory,
  shouldOpenBoosterShop,
} from '../src/ui/modalFlow';

describe('UI Modal Flow & Post-Victory Guard', () => {
  it('returns to the victory modal when closing Shop/Levels/Help after winning', () => {
    // Reproduces the bug: player finishes a level, taps "new skin in shop", buys a skin,
    // then closes the shop. It must return to 'victory' rather than 'none'.
    expect(resolveModalAfterClose('VICTORY', true)).toBe('victory');
    expect(resolveModalAfterClose('VICTORY', false)).toBe('none');
  });

  it('closes back to none outside VICTORY phase', () => {
    expect(resolveModalAfterClose('TITLE', true)).toBe('none');
    expect(resolveModalAfterClose('INTRO_PREVIEW', true)).toBe('none');
    expect(resolveModalAfterClose('SCRAMBLING', true)).toBe('none');
    expect(resolveModalAfterClose('PLAYING', true)).toBe('none');
  });

  it('opens victory modal on victory unless another modal is already open', () => {
    expect(resolveModalOnVictory('none')).toBe('victory');
    expect(resolveModalOnVictory('victory')).toBe('victory');
    expect(resolveModalOnVictory('shop')).toBe('shop');
    expect(resolveModalOnVictory('levels')).toBe('levels');
    expect(resolveModalOnVictory('help')).toBe('help');
  });

  it('clears cached victory state when leaving VICTORY phase while keeping unrelated modals intact', () => {
    expect(resolveModalOnSnapshot('shop', 'VICTORY')).toEqual({
      activeModal: 'shop',
      clearVictory: false,
    });
    expect(resolveModalOnSnapshot('victory', 'PLAYING')).toEqual({
      activeModal: 'none',
      clearVictory: true,
    });
    expect(resolveModalOnSnapshot('victory', 'INTRO_PREVIEW')).toEqual({
      activeModal: 'none',
      clearVictory: true,
    });
    expect(resolveModalOnSnapshot('victory', 'TITLE')).toEqual({
      activeModal: 'none',
      clearVictory: true,
    });
    expect(resolveModalOnSnapshot('help', 'PLAYING')).toEqual({
      activeModal: 'help',
      clearVictory: true,
    });
  });

  it('only opens the booster shop when PLAYING and out of charges', () => {
    expect(shouldOpenBoosterShop('PLAYING', 0)).toBe(true);
    expect(shouldOpenBoosterShop('PLAYING', -1)).toBe(true);
    expect(shouldOpenBoosterShop('PLAYING', 2)).toBe(false);
    expect(shouldOpenBoosterShop('VICTORY', 0)).toBe(false);
    expect(shouldOpenBoosterShop('VICTORY', 2)).toBe(false);
    expect(shouldOpenBoosterShop('INTRO_PREVIEW', 0)).toBe(false);
    expect(shouldOpenBoosterShop('SCRAMBLING', 0)).toBe(false);
  });
});
