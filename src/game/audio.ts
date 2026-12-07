import type { SpellId } from '../types/game';

class WizardingAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private masterGain: GainNode | null = null;
  private ambientStarted = false;
  private ambientGain: GainNode | null = null;
  private ghostBus: GainNode | null = null;
  private ghostMuteGain: GainNode | null = null;
  private ghostWailTimer = 0.25;
  private ghostPhraseToggle = 0;

  constructor() {
    if (typeof window !== 'undefined') {
      const unlockHandler = () => {
        this.unlock();
      };
      window.addEventListener('pointerdown', unlockHandler, { passive: true });
      window.addEventListener('keydown', unlockHandler, { passive: true });
    }
  }

  public unlock() {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.42;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.ctx) {
      if (this.masterGain) {
        this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.42, this.ctx.currentTime, 0.08);
      }
      if (this.ghostMuteGain) {
        this.ghostMuteGain.gain.setTargetAtTime(muted ? 0 : 1.0, this.ctx.currentTime, 0.08);
      }
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public startAmbience() {
    if (this.ambientStarted || this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    this.ambientStarted = true;

    this.ambientGain = ctx.createGain();
    this.ambientGain.gain.value = 0.14;
    this.ambientGain.connect(this.masterGain);

    // Warm Scottish night wind (filtered pink/white noise)
    const bufferSize = ctx.sampleRate * 3;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.08) * 0.28;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 260;
    filter.Q.value = 1.4;

    // Gentle LFO modulating wind sweep
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.11;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 95;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    noise.connect(filter);
    filter.connect(this.ambientGain);
    noise.start();
    lfo.start();

    // Soft mystical harmonic drone (D minor / Dorian shimmer)
    const freqs = [146.83, 220.0, 261.63];
    for (const f of freqs) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = 0.028;
      osc.connect(g);
      g.connect(this.ambientGain);
      osc.start();
    }
  }

  public playSpell(spell: SpellId) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    if (spell === 'lumos') {
      this.chime(now, [523.25, 659.25, 1046.5], 0.45, 0.14);
    } else if (spell === 'incendio') {
      this.noiseBurst(now, 0.42, 420, 140, 0.34);
      this.toneSweep(now, 'sawtooth', 240, 85, 0.35, 0.16);
    } else if (spell === 'leviosa') {
      this.chime(now, [392.0, 493.88, 587.33, 783.99], 0.75, 0.13);
    } else if (spell === 'expelliarmus') {
      this.toneSweep(now, 'triangle', 740, 130, 0.24, 0.3);
      this.noiseBurst(now, 0.18, 1600, 320, 0.25);
    } else if (spell === 'alohomora') {
      this.chime(now, [587.33, 739.99, 880.0, 1174.66], 0.55, 0.15);
    } else if (spell === 'patronum') {
      this.chime(now, [293.66, 440.0, 587.33, 880.0, 1318.5], 1.35, 0.2);
      this.toneSweep(now, 'sine', 220, 660, 1.1, 0.18);
    }
  }

  public playImpact(heavy = false) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    this.toneSweep(now, 'sine', heavy ? 180 : 320, 48, heavy ? 0.32 : 0.18, heavy ? 0.34 : 0.2);
    this.noiseBurst(now, heavy ? 0.28 : 0.12, heavy ? 900 : 1200, 180, heavy ? 0.25 : 0.14);
  }

  public playDiscovery() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    this.chime(now, [392.0, 493.88, 587.33, 783.99, 987.77], 0.85, 0.16);
  }

  public playBroomToggle(mounting: boolean) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    this.noiseBurst(now, 0.35, mounting ? 260 : 750, mounting ? 820 : 210, 0.2);
    this.toneSweep(now, 'sine', mounting ? 190 : 420, mounting ? 420 : 170, 0.3, 0.12);
  }

  public playHerbPick() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    this.noiseBurst(now, 0.16, 1800, 950, 0.14);
    this.chime(now, [523.25, 659.25, 783.99], 0.38, 0.11);
  }

  public playWaterSplash(turnOn: boolean) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    this.noiseBurst(now, turnOn ? 0.45 : 0.18, turnOn ? 1100 : 1500, turnOn ? 2200 : 520, 0.16);
    this.toneSweep(now, 'sine', turnOn ? 360 : 520, turnOn ? 620 : 260, 0.18, 0.08);
  }

  public playDoorCreak(opening: boolean) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    this.toneSweep(now, 'triangle', opening ? 140 : 195, opening ? 215 : 120, 0.22, 0.11);
    this.noiseBurst(now, 0.14, 340, 210, 0.08);
  }

  public playLiftChime(arrived: boolean) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    if (arrived) {
      this.chime(now, [523.25, 659.25, 783.99, 1046.5], 0.72, 0.14);
    } else {
      this.chime(now, [440.0, 554.37], 0.45, 0.12);
      this.toneSweep(now + 0.12, 'triangle', 120, 175, 0.48, 0.07);
    }
  }

  public playLiftDoorSound(opening: boolean) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    this.noiseBurst(now, 0.28, opening ? 680 : 920, opening ? 320 : 410, 0.09);
    this.toneSweep(now, 'sine', opening ? 180 : 240, opening ? 260 : 160, 0.26, 0.06);
  }

  public playTunnelTransition(descending: boolean) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    this.noiseBurst(now, 0.36, descending ? 440 : 320, descending ? 160 : 520, 0.16);
    this.toneSweep(now, 'triangle', descending ? 210 : 125, descending ? 95 : 230, 0.55, 0.14);
    this.chime(now + 0.14, descending ? [329.63, 246.94] : [246.94, 329.63, 440.0], 0.52, 0.08);
  }

  private ensureGhostBus(ctx: AudioContext): GainNode | null {
    if (this.ghostBus) return this.ghostBus;

    const bus = ctx.createGain();
    bus.gain.value = 0;

    // High-gain compressor + mute gate directly to destination so Washroom cries ring loud & clear without clipping
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 12;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.16;

    const postGain = ctx.createGain();
    postGain.gain.value = 1.65;

    const muteGate = ctx.createGain();
    muteGate.gain.value = this.muted ? 0 : 1.0;

    compressor.connect(postGain);
    postGain.connect(muteGate);
    muteGate.connect(ctx.destination);

    // Tiled Washroom echo & reverb tail network (early reflection + damped corridor slapback loop)
    const earlyDelay = ctx.createDelay(0.5);
    earlyDelay.delayTime.value = 0.055;
    const earlyGain = ctx.createGain();
    earlyGain.gain.value = 0.68;

    const slapDelay = ctx.createDelay(0.5);
    slapDelay.delayTime.value = 0.21;
    const slapGain = ctx.createGain();
    slapGain.gain.value = 0.42;

    const reverbDelay = ctx.createDelay(1.0);
    reverbDelay.delayTime.value = 0.138;
    const dampFilter = ctx.createBiquadFilter();
    dampFilter.type = 'lowpass';
    dampFilter.frequency.value = 2150;
    dampFilter.Q.value = 0.7;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.56;
    const wetGain = ctx.createGain();
    wetGain.gain.value = 0.88;

    bus.connect(compressor);
    bus.connect(earlyDelay);
    earlyDelay.connect(earlyGain);
    earlyGain.connect(compressor);

    bus.connect(slapDelay);
    slapDelay.connect(slapGain);
    slapGain.connect(compressor);

    bus.connect(reverbDelay);
    reverbDelay.connect(dampFilter);
    dampFilter.connect(feedback);
    feedback.connect(reverbDelay);
    dampFilter.connect(wetGain);
    wetGain.connect(compressor);

    this.ghostBus = bus;
    this.ghostMuteGain = muteGate;
    return bus;
  }

  public updateGhostWails(dt: number, distance: number, sameFloor: boolean, active: boolean) {
    if (!this.ctx) return;

    if (this.muted || !active || !sameFloor || distance > 44) {
      if (this.ghostBus) {
        this.ghostBus.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12);
      }
      return;
    }

    const bus = this.ensureGhostBus(this.ctx);
    if (!bus) return;

    // Loud, echoing presence across the entire Hogwarts Toilet and nearby 1F corridor
    const norm = Math.max(0, 1 - distance / 44);
    const spatialGain = Math.min(1.4, Math.pow(norm, 1.12) * 1.42);
    bus.gain.setTargetAtTime(spatialGain, this.ctx.currentTime, 0.08);

    if (spatialGain < 0.02) return;

    this.ghostWailTimer -= dt;
    if (this.ghostWailTimer > 0) return;

    this.ghostPhraseToggle = (this.ghostPhraseToggle + 1) % 3;
    if (this.ghostPhraseToggle === 0) {
      this.triggerGhostWailPhrase(this.ctx, bus);
      this.ghostWailTimer = 1.9 + Math.random() * 0.7;
    } else if (this.ghostPhraseToggle === 1) {
      this.triggerGhostSobs(this.ctx, bus);
      this.ghostWailTimer = 1.55 + Math.random() * 0.65;
    } else {
      this.triggerGhostWailPhrase(this.ctx, bus, true);
      this.ghostWailTimer = 1.75 + Math.random() * 0.7;
    }
  }

  private triggerGhostWailPhrase(ctx: AudioContext, bus: GainNode, dramaticCry = false) {
    const now = ctx.currentTime;
    const dur = dramaticCry ? 2.15 : 1.85;

    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    const oscC = ctx.createOscillator();
    oscA.type = 'triangle';
    oscB.type = 'sine';
    oscC.type = 'sine';

    const startFreq = dramaticCry ? 640 : 560;
    const midFreq = dramaticCry ? 540 : 475;
    const endFreq = dramaticCry ? 355 : 320;

    oscA.frequency.setValueAtTime(startFreq, now);
    oscA.frequency.linearRampToValueAtTime(midFreq, now + dur * 0.42);
    oscA.frequency.exponentialRampToValueAtTime(endFreq, now + dur);

    oscB.frequency.setValueAtTime(startFreq * 1.008, now);
    oscB.frequency.linearRampToValueAtTime(midFreq * 0.994, now + dur * 0.42);
    oscB.frequency.exponentialRampToValueAtTime(endFreq * 1.005, now + dur);

    // Upper spectral crying harmonic
    oscC.frequency.setValueAtTime(startFreq * 2.01, now);
    oscC.frequency.linearRampToValueAtTime(midFreq * 1.99, now + dur * 0.42);
    oscC.frequency.exponentialRampToValueAtTime(endFreq * 2.0, now + dur);

    // Expressive trembling vocal vibrato
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = dramaticCry ? 6.2 : 5.4;
    lfoGain.gain.value = dramaticCry ? 19 : 14;
    lfo.connect(lfoGain);
    lfoGain.connect(oscA.frequency);
    lfoGain.connect(oscB.frequency);
    lfoGain.connect(oscC.frequency);

    const formantLow = ctx.createBiquadFilter();
    formantLow.type = 'bandpass';
    formantLow.frequency.setValueAtTime(780, now);
    formantLow.frequency.exponentialRampToValueAtTime(490, now + dur);
    formantLow.Q.value = 1.65;

    const formantHigh = ctx.createBiquadFilter();
    formantHigh.type = 'bandpass';
    formantHigh.frequency.setValueAtTime(1320, now);
    formantHigh.frequency.exponentialRampToValueAtTime(860, now + dur);
    formantHigh.Q.value = 1.9;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0005, now);
    env.gain.linearRampToValueAtTime(dramaticCry ? 0.78 : 0.66, now + 0.16);
    env.gain.linearRampToValueAtTime(dramaticCry ? 0.56 : 0.48, now + dur * 0.65);
    env.gain.exponentialRampToValueAtTime(0.0008, now + dur);

    const overtoneGain = ctx.createGain();
    overtoneGain.gain.value = 0.28;

    oscA.connect(formantLow);
    oscB.connect(formantLow);
    oscC.connect(overtoneGain);
    overtoneGain.connect(formantHigh);

    formantLow.connect(env);
    formantHigh.connect(env);
    env.connect(bus);

    oscA.start(now);
    oscB.start(now);
    oscC.start(now);
    lfo.start(now);
    oscA.stop(now + dur + 0.05);
    oscB.stop(now + dur + 0.05);
    oscC.stop(now + dur + 0.05);
    lfo.stop(now + dur + 0.05);

    // Breathy tearful sigh overlay
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buf;

    const nFilter = ctx.createBiquadFilter();
    nFilter.type = 'bandpass';
    nFilter.frequency.setValueAtTime(1180, now);
    nFilter.frequency.exponentialRampToValueAtTime(580, now + dur);
    nFilter.Q.value = 1.7;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.0005, now);
    nGain.gain.linearRampToValueAtTime(0.24, now + 0.18);
    nGain.gain.exponentialRampToValueAtTime(0.0008, now + dur);

    noise.connect(nFilter);
    nFilter.connect(nGain);
    nGain.connect(bus);
    noise.start(now);
    noise.stop(now + dur + 0.03);
  }

  private triggerGhostSobs(ctx: AudioContext, bus: GainNode) {
    const now = ctx.currentTime;
    const pulses = [
      { offset: 0.0, f0: 565, f1: 410, dur: 0.28, amp: 0.72 },
      { offset: 0.28, f0: 525, f1: 380, dur: 0.27, amp: 0.68 },
      { offset: 0.56, f0: 495, f1: 350, dur: 0.29, amp: 0.7 },
      { offset: 0.86, f0: 460, f1: 315, dur: 0.36, amp: 0.64 },
    ];
    for (const p of pulses) {
      const t = now + p.offset;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(p.f0, t);
      osc.frequency.exponentialRampToValueAtTime(p.f1, t + p.dur);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 720;
      filter.Q.value = 1.65;

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0005, t);
      env.gain.linearRampToValueAtTime(p.amp, t + 0.04);
      env.gain.exponentialRampToValueAtTime(0.0008, t + p.dur);

      osc.connect(filter);
      filter.connect(env);
      env.connect(bus);
      osc.start(t);
      osc.stop(t + p.dur + 0.04);
    }
  }

  private toneSweep(
    startTime: number,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    duration: number,
    peakGain: number,
  ) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private chime(startTime: number, freqs: number[], duration: number, peakGain: number) {
    if (!this.ctx || !this.masterGain) return;
    freqs.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = startTime + idx * 0.055;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(peakGain, t + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + duration);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + duration + 0.04);
    });
  }

  private noiseBurst(
    startTime: number,
    duration: number,
    startFreq: number,
    endFreq: number,
    peakGain: number,
  ) {
    if (!this.ctx || !this.masterGain) return;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      channel[i] = Math.random() * 2 - 1;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(startFreq, startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), startTime + duration);
    filter.Q.value = 1.6;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }

  public playParseltongueHiss() {
    if (!this.ensureContext() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    // Eerie whispered Parseltongue sibilants ("Sss-haa-ssey-thaa")
    this.noiseBurst(now, 0.36, 3600, 1450, 0.14);
    this.noiseBurst(now + 0.24, 0.42, 4200, 1150, 0.16);
    this.noiseBurst(now + 0.56, 0.48, 3200, 900, 0.12);
    this.toneSweep(now + 0.04, 'sawtooth', 165, 92, 0.65, 0.055);
    // Heavy stone slide & brass lock clunk as the sink retracts
    this.toneSweep(now + 0.68, 'triangle', 125, 48, 0.95, 0.14);
    this.noiseBurst(now + 0.72, 0.92, 340, 130, 0.16);
  }

  public playBasiliskHiss() {
    if (!this.ensureContext() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    // Massive cavernous serpent hiss & low chest rattle
    this.noiseBurst(now, 0.85, 2900, 620, 0.22);
    this.noiseBurst(now + 0.18, 0.72, 4100, 880, 0.16);
    this.toneSweep(now, 'sawtooth', 110, 44, 0.9, 0.12);
    this.toneSweep(now + 0.08, 'sine', 76, 36, 0.95, 0.14);
  }
}

export const wizardingAudio = new WizardingAudio();
