// Pure WebAudio procedural sound synthesis (hit, block, swing, dash, special, round bell, KO, mute).

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this._noiseBuffer = null;
  }

  unlock() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _getNoiseBuffer(ctx) {
    if (this._noiseBuffer) return this._noiseBuffer;
    const len = Math.floor(ctx.sampleRate * 0.45);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 0x5a7f19;
    for (let i = 0; i < len; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      data[i] = (seed / 0xffffffff) * 2 - 1;
    }
    this._noiseBuffer = buffer;
    return buffer;
  }

  _tone(freqStart, freqEnd, duration, type = 'triangle', peakGain = 0.18, delay = 0) {
    const ctx = this.unlock();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, freqEnd), now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  _noiseBurst(duration, filterFreq, filterType = 'bandpass', peakGain = 0.16, delay = 0) {
    const ctx = this.unlock();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this._getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(peakGain, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.01);
  }

  playSwing(moveKey, fighterId) {
    if (fighterId === 'kite') {
      this._noiseBurst(moveKey === 'kick' ? 0.15 : 0.09, moveKey === 'kick' ? 1450 : 2100, 'bandpass', 0.12);
      this._tone(520, 260, 0.09, 'sine', 0.06);
    } else {
      this._noiseBurst(0.12, 420, 'lowpass', 0.14);
      this._tone(180, 75, 0.11, 'triangle', 0.11);
    }
  }

  playDash(fighterId) {
    if (fighterId === 'kite') {
      this._noiseBurst(0.14, 1850, 'highpass', 0.11);
      this._tone(680, 1080, 0.11, 'sine', 0.06);
    } else {
      this._tone(130, 58, 0.14, 'sawtooth', 0.12);
      this._noiseBurst(0.11, 360, 'lowpass', 0.12);
    }
  }

  playJump() {
    this._tone(210, 440, 0.11, 'sine', 0.08);
  }

  playHit(moveKey, isCounter = false) {
    if (moveKey === 'special') {
      this._tone(190, 42, 0.34, 'sawtooth', 0.26);
      this._tone(460, 110, 0.24, 'square', 0.14);
      this._noiseBurst(0.28, 950, 'bandpass', 0.24);
    } else if (moveKey === 'kick') {
      this._tone(175, 52, 0.20, 'sawtooth', 0.22);
      this._noiseBurst(0.15, 1100, 'bandpass', 0.20);
    } else {
      this._tone(230, 72, 0.13, 'triangle', 0.19);
      this._noiseBurst(0.09, 1500, 'bandpass', 0.16);
    }
    if (isCounter) {
      this._tone(880, 1320, 0.14, 'triangle', 0.12, 0.02);
    }
  }

  playBlock() {
    // Crisp metallic/stone guard clang
    this._tone(940, 620, 0.12, 'square', 0.11);
    this._tone(1420, 1180, 0.09, 'sine', 0.09);
    this._noiseBurst(0.07, 2600, 'highpass', 0.10);
  }

  playSpecialCast(fighterId) {
    if (fighterId === 'kite') {
      this._noiseBurst(0.36, 1600, 'bandpass', 0.18);
      this._tone(440, 1160, 0.26, 'sine', 0.14);
      this._tone(660, 1480, 0.28, 'triangle', 0.10, 0.04);
    } else {
      this._tone(110, 38, 0.38, 'sawtooth', 0.24);
      this._tone(220, 65, 0.32, 'square', 0.13, 0.03);
      this._noiseBurst(0.32, 420, 'lowpass', 0.22);
    }
  }

  playRoundBell() {
    // Twin shrine bronze bell harmonics
    this._tone(528, 522, 0.78, 'sine', 0.18, 0);
    this._tone(1056, 1044, 0.56, 'sine', 0.09, 0);
    this._tone(792, 786, 0.62, 'triangle', 0.07, 0.01);
  }

  playKo() {
    this._tone(155, 32, 0.55, 'sawtooth', 0.28, 0);
    this._noiseBurst(0.42, 680, 'lowpass', 0.25, 0);
    this._tone(396, 390, 0.70, 'sine', 0.15, 0.12);
  }

  playVictoryFanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this._tone(n, n * 1.005, 0.28, 'triangle', 0.12, idx * 0.09);
    });
  }
}
