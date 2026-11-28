import { SaveData } from '../types';

export interface IPlatformAdapter {
  readonly name: string;
  init(): Promise<void>;
  loadSave(): Promise<SaveData | null>;
  saveProgress(save: SaveData): Promise<void>;
  showRewardedAd(reason: string): Promise<boolean>;
  showInterstitialAd(): Promise<void>;
  purchase(sku: string): Promise<boolean>;
  trackEvent(event: string, payload?: Record<string, unknown>): void;
  haptic(type: 'light' | 'medium' | 'success'): void;
}

export interface SandboxAdCallbacks {
  onRequestRewardedAd?: (reason: string) => Promise<boolean>;
  onRequestInterstitialAd?: () => Promise<void>;
  onRequestIap?: (sku: string) => Promise<boolean>;
}

const STORAGE_KEY = 'poltergeist_tidy_save_v1';

export class LocalSandboxAdapter implements IPlatformAdapter {
  readonly name = 'local-sandbox';
  private callbacks: SandboxAdCallbacks = {};

  setSandboxCallbacks(callbacks: SandboxAdCallbacks): void {
    this.callbacks = callbacks;
  }

  async init(): Promise<void> {
    this.trackEvent('platform_init', { adapter: this.name });
  }

  async loadSave(): Promise<SaveData | null> {
    try {
      if (typeof localStorage === 'undefined') return null;
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as SaveData;
    } catch {
      return null;
    }
  }

  async saveProgress(save: SaveData): Promise<void> {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    } catch {
      // Ignore storage quota / private mode issues in sandbox
    }
  }

  async showRewardedAd(reason: string): Promise<boolean> {
    this.trackEvent('ad_rewarded_request', { reason });
    const ok = this.callbacks.onRequestRewardedAd
      ? await this.callbacks.onRequestRewardedAd(reason)
      : true;
    if (ok) {
      this.trackEvent('ad_rewarded_completed', { reason });
    }
    return ok;
  }

  async showInterstitialAd(): Promise<void> {
    this.trackEvent('ad_interstitial_show');
    if (this.callbacks.onRequestInterstitialAd) {
      await this.callbacks.onRequestInterstitialAd();
    }
  }

  async purchase(sku: string): Promise<boolean> {
    this.trackEvent('iap_initiated', { sku });
    const ok = this.callbacks.onRequestIap ? await this.callbacks.onRequestIap(sku) : true;
    if (ok) {
      this.trackEvent('iap_succeeded', { sku });
    }
    return ok;
  }

  trackEvent(event: string, payload?: Record<string, unknown>): void {
    if (typeof window === 'undefined') return;
    const win = window as unknown as {
      __GAME_ANALYTICS__?: Array<{ event: string; payload?: Record<string, unknown>; ts: number }>;
    };
    if (!Array.isArray(win.__GAME_ANALYTICS__)) {
      win.__GAME_ANALYTICS__ = [];
    }
    win.__GAME_ANALYTICS__.push({
      event,
      payload,
      ts: Date.now(),
    });
  }

  haptic(type: 'light' | 'medium' | 'success'): void {
    try {
      if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
      if (type === 'light') navigator.vibrate(10);
      else if (type === 'medium') navigator.vibrate(22);
      else navigator.vibrate([15, 35, 25]);
    } catch {
      // Haptics optional
    }
  }
}
