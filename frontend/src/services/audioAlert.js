// Web Audio API synthesizer for industrial alerts

class AudioAlertService {
  constructor() {
    this.audioCtx = null;
    this.isEnabled = localStorage.getItem('tp3sr_sound_enabled') !== 'false';
  }

  init() {
    if (!this.audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      this.audioCtx = new AudioContextClass();
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
  }

  setSoundEnabled(enabled) {
    this.isEnabled = enabled;
    localStorage.setItem('tp3sr_sound_enabled', enabled ? 'true' : 'false');
  }

  isSoundEnabled() {
    return this.isEnabled;
  }

  // Play warning sound (double mid-frequency beep)
  playWarning() {
    if (!this.isEnabled) return;
    try {
      this.init();
      if (!this.audioCtx) return;

      const now = this.audioCtx.currentTime;
      const osc1 = this.audioCtx.createOscillator();
      const gain1 = this.audioCtx.createGain();

      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(659.25, now); // E5

      gain1.gain.setValueAtTime(0.15, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

      osc1.connect(gain1);
      gain1.connect(this.audioCtx.destination);

      osc1.start(now);
      osc1.stop(now + 0.25);

      // Second beep
      const osc2 = this.audioCtx.createOscillator();
      const gain2 = this.audioCtx.createGain();

      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(783.99, now + 0.3); // G5

      gain2.gain.setValueAtTime(0.15, now + 0.3);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

      osc2.connect(gain2);
      gain2.connect(this.audioCtx.destination);

      osc2.start(now + 0.3);
      osc2.stop(now + 0.55);
    } catch (e) {
      console.warn('Audio alert error:', e);
    }
  }

  // Play critical sound (pulsing industrial alarm)
  playCritical() {
    if (!this.isEnabled) return;
    try {
      this.init();
      if (!this.audioCtx) return;

      const now = this.audioCtx.currentTime;
      [0, 0.2, 0.4].forEach((delay) => {
        const osc = this.audioCtx.createOscillator();
        const gain = this.audioCtx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(987.77, now + delay); // B5

        gain.gain.setValueAtTime(0.2, now + delay);
        gain.gain.exponentialRampToValueAtTime(0.01, now + delay + 0.15);

        osc.connect(gain);
        gain.connect(this.audioCtx.destination);

        osc.start(now + delay);
        osc.stop(now + delay + 0.15);
      });
    } catch (e) {
      console.warn('Audio alert error:', e);
    }
  }
}

export const audioAlert = new AudioAlertService();
export default audioAlert;

