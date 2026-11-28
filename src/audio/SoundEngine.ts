export class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  unlock(): void {
    if (!this.enabled) return;
    try {
      if (!this.ctx && typeof window !== 'undefined') {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    } catch {
      // Ignore audio blocks
    }
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ): void {
    if (!this.enabled) return;
    this.unlock();
    const ctx = this.ctx;
    if (!ctx) return;

    try {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Ignore headless audio errors
    }
  }

  playButton(): void {
    this.playTone(520, 680, 0.06, 'sine', 0.08);
  }

  playTick(): void {
    this.playTone(300, 190, 0.045, 'triangle', 0.07);
  }

  playBump(intensity = 0.6): void {
    const v = Math.min(0.14, 0.04 + intensity * 0.08);
    this.playTone(135, 65, 0.08, 'triangle', v);
  }

  playRotate(): void {
    this.playTone(320, 480, 0.07, 'sine', 0.09);
  }

  playRotateBlocked(): void {
    this.playTone(160, 105, 0.12, 'sawtooth', 0.06);
  }

  playDoorCreak(): void {
    this.playTone(230, 310, 0.11, 'triangle', 0.05);
  }

  playSnap(combo = 1): void {
    const semitones = Math.min(10, combo - 1);
    const base = 523.25 * Math.pow(2, semitones / 12);
    this.playTone(base, base * 1.25, 0.14, 'sine', 0.14);
    this.playTone(base * 1.5, base * 1.5, 0.18, 'triangle', 0.09, 0.04);
  }

  playUnsnap(): void {
    this.playTone(420, 260, 0.08, 'sine', 0.07);
  }

  playGhostSwoosh(): void {
    this.playTone(480, 170, 0.42, 'sine', 0.12);
    this.playTone(720, 320, 0.36, 'triangle', 0.07, 0.05);
  }

  playBooster(): void {
    this.playTone(440, 880, 0.16, 'sine', 0.12);
    this.playTone(660, 1180, 0.18, 'triangle', 0.09, 0.06);
  }

  playCash(): void {
    this.playTone(880, 880, 0.08, 'sine', 0.1);
    this.playTone(1318.5, 1318.5, 0.18, 'sine', 0.12, 0.07);
  }

  playVictory(): void {
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((f, idx) => {
      this.playTone(f, f, 0.38, 'triangle', 0.11, idx * 0.08);
    });
  }
}
