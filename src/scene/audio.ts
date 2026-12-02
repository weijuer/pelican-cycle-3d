import {
  canEmitDynamicSfx,
  computeBoostSfxRecipe,
  computeCollisionSfxRecipe,
  computeJumpSfxRecipe,
  computeLandingSfxRecipe,
  computeMasterGainTarget,
  parseStoredMutePreference,
  SOUND_MUTE_STORAGE_KEY,
  type BoostSfxInput,
  type CollisionSfxInput,
  type DynamicSfxEventRecord,
  type JumpSfxInput,
  type LandingSfxInput,
} from '../game/dynamicSfx';
import {
  createAmbientSchedulerState,
  stepAmbientEventTimers,
  type AmbientEventSchedulerState,
  type WeatherAudioMix,
} from '../game/weatherAudio';
import type { WeatherCondition } from '../game/weather';

interface MasterBusNodes {
  masterGain: GainNode;
  sfxGain: GainNode;
  compressor: DynamicsCompressorNode;
  noiseBuffer: AudioBuffer;
  pinkBuffer: AudioBuffer;
}

interface AmbientGraphNodes {
  masterGain: GainNode;
  surfSource: AudioBufferSourceNode;
  surfFilter: BiquadFilterNode;
  surfLfo: OscillatorNode;
  surfLfoGain: GainNode;
  surfGain: GainNode;
  rainSource: AudioBufferSourceNode;
  rainBandFilter: BiquadFilterNode;
  rainGain: GainNode;
  eveningSource: AudioBufferSourceNode;
  eveningFilter: BiquadFilterNode;
  eveningLfo: OscillatorNode;
  eveningLfoGain: GainNode;
  eveningGain: GainNode;
  noiseBuffer: AudioBuffer;
  pinkBuffer: AudioBuffer;
}

/**
 * 100% procedural Web Audio API sound synthesizer for Pelicycle coastal cycling,
 * including dynamic weather ambient layers (ocean surf, gentle rain patter,
 * rolling thunder, sunny birds/seagulls, and sunset evening chimes).
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private userUnlocked = false;

  private masterBus: MasterBusNodes | null = null;
  private ambientNodes: AmbientGraphNodes | null = null;
  private ambientScheduler: AmbientEventSchedulerState = createAmbientSchedulerState();

  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private bgmPlaying = false;

  private lastSfxTimestampByType: Record<DynamicSfxEventRecord['type'], number> = {
    boost: 0,
    landing: 0,
    collision: 0,
    jump: 0,
  };
  private sfxCount = 0;
  private recentSfxEvents: DynamicSfxEventRecord[] = [];

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        this.muted = parseStoredMutePreference(window.localStorage.getItem(SOUND_MUTE_STORAGE_KEY));
      } catch {
        this.muted = false;
      }
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(m: boolean) {
    this.muted = m;
    this.persistMuteState();
    if (!this.muted && this.userUnlocked) {
      this.ensureContext();
    }
    this.syncMasterMuteState();
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    this.persistMuteState();
    if (!this.muted) {
      this.unlock();
    }
    this.syncMasterMuteState();
    return this.muted;
  }

  public getSfxTelemetry(): {
    muted: boolean;
    unlocked: boolean;
    sfxCount: number;
    recentEvents: DynamicSfxEventRecord[];
  } {
    return {
      muted: this.muted,
      unlocked: this.userUnlocked,
      sfxCount: this.sfxCount,
      recentEvents: [...this.recentSfxEvents],
    };
  }

  private persistMuteState() {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(SOUND_MUTE_STORAGE_KEY, this.muted ? '1' : '0');
    } catch {
      // Ignore storage failures in private browsing modes
    }
  }

  private recordDynamicSfx(
    type: DynamicSfxEventRecord['type'],
    subtype: string,
    intensity: number,
    pitchScale: number
  ) {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.lastSfxTimestampByType[type] = now;
    this.sfxCount += 1;
    this.recentSfxEvents.push({
      type,
      subtype,
      intensity: Number(intensity.toFixed(3)),
      pitchScale: Number(pitchScale.toFixed(3)),
      timestamp: Math.round(now),
    });
    if (this.recentSfxEvents.length > 24) {
      this.recentSfxEvents.shift();
    }
  }

  /**
   * Unlocks Web Audio cleanly after a user gesture (avoids browser autoplay warnings).
   */
  public unlock() {
    this.userUnlocked = true;
    const ctx = this.ensureContext();
    if (ctx) {
      this.ensureMasterBus(ctx);
      this.ensureAmbientGraph(ctx);
      this.syncMasterMuteState();
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || !this.userUnlocked) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private ensureMasterBus(ctx: AudioContext): MasterBusNodes {
    if (this.masterBus) return this.masterBus;

    const { white, pink } = this.createNoiseBuffers(ctx);

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-14, ctx.currentTime);
    compressor.knee.setValueAtTime(18, ctx.currentTime);
    compressor.ratio.setValueAtTime(4, ctx.currentTime);
    compressor.attack.setValueAtTime(0.004, ctx.currentTime);
    compressor.release.setValueAtTime(0.14, ctx.currentTime);
    compressor.connect(ctx.destination);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(computeMasterGainTarget(this.muted), ctx.currentTime);
    masterGain.connect(compressor);

    const sfxGain = ctx.createGain();
    sfxGain.gain.setValueAtTime(1.0, ctx.currentTime);
    sfxGain.connect(masterGain);

    this.masterBus = {
      masterGain,
      sfxGain,
      compressor,
      noiseBuffer: white,
      pinkBuffer: pink,
    };
    return this.masterBus;
  }

  private syncMasterMuteState() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const target = computeMasterGainTarget(this.muted);
    if (this.masterBus) {
      this.masterBus.masterGain.gain.setTargetAtTime(target, now, this.muted ? 0.015 : 0.03);
    }
    if (this.ambientNodes && this.muted) {
      this.ambientNodes.masterGain.gain.setTargetAtTime(0, now, 0.06);
    }
  }

  private createNoiseBuffers(ctx: AudioContext): { white: AudioBuffer; pink: AudioBuffer } {
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 3;
    const white = ctx.createBuffer(1, length, sampleRate);
    const pink = ctx.createBuffer(1, length, sampleRate);

    const wData = white.getChannelData(0);
    const pData = pink.getChannelData(0);

    // Paul Kellet's refined pink noise filter for warm ocean surf & natural rain texture
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < length; i++) {
      const w = Math.random() * 2 - 1;
      wData[i] = w;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.0168980;
      const p = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362;
      b6 = w * 0.115926;
      pData[i] = Math.max(-1, Math.min(1, p * 0.11));
    }

    return { white, pink };
  }

  private ensureAmbientGraph(ctx: AudioContext): AmbientGraphNodes {
    if (this.ambientNodes) return this.ambientNodes;

    const bus = this.ensureMasterBus(ctx);
    const white = bus.noiseBuffer;
    const pink = bus.pinkBuffer;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0, ctx.currentTime);
    masterGain.connect(bus.masterGain);

    // Layer 1: Rolling coastal ocean surf & sea breeze
    const surfSource = ctx.createBufferSource();
    surfSource.buffer = pink;
    surfSource.loop = true;

    const surfFilter = ctx.createBiquadFilter();
    surfFilter.type = 'lowpass';
    surfFilter.frequency.setValueAtTime(520, ctx.currentTime);
    surfFilter.Q.setValueAtTime(0.8, ctx.currentTime);

    // Slow ocean wave swell LFO modulating filter cutoff
    const surfLfo = ctx.createOscillator();
    surfLfo.type = 'sine';
    surfLfo.frequency.setValueAtTime(0.14, ctx.currentTime);
    const surfLfoGain = ctx.createGain();
    surfLfoGain.gain.setValueAtTime(140, ctx.currentTime);
    surfLfo.connect(surfLfoGain);
    surfLfoGain.connect(surfFilter.frequency);

    const surfGain = ctx.createGain();
    surfGain.gain.setValueAtTime(0.048, ctx.currentTime);
    surfSource.connect(surfFilter);
    surfFilter.connect(surfGain);
    surfGain.connect(masterGain);

    // Layer 2: Continuous gentle rain patter bed
    const rainSource = ctx.createBufferSource();
    rainSource.buffer = pink;
    rainSource.loop = true;

    const rainBandFilter = ctx.createBiquadFilter();
    rainBandFilter.type = 'bandpass';
    rainBandFilter.frequency.setValueAtTime(1750, ctx.currentTime);
    rainBandFilter.Q.setValueAtTime(0.55, ctx.currentTime);

    const rainGain = ctx.createGain();
    rainGain.gain.setValueAtTime(0, ctx.currentTime);
    rainSource.connect(rainBandFilter);
    rainBandFilter.connect(rainGain);
    rainGain.connect(masterGain);

    // Layer 3: Sunset warm twilight breeze & gentle coastal evening chorus shimmer
    const eveningSource = ctx.createBufferSource();
    eveningSource.buffer = white;
    eveningSource.loop = true;

    const eveningFilter = ctx.createBiquadFilter();
    eveningFilter.type = 'bandpass';
    eveningFilter.frequency.setValueAtTime(3600, ctx.currentTime);
    eveningFilter.Q.setValueAtTime(3.2, ctx.currentTime);

    const eveningLfo = ctx.createOscillator();
    eveningLfo.type = 'sine';
    eveningLfo.frequency.setValueAtTime(0.32, ctx.currentTime);
    const eveningLfoGain = ctx.createGain();
    eveningLfoGain.gain.setValueAtTime(0.015, ctx.currentTime);

    const eveningGain = ctx.createGain();
    eveningGain.gain.setValueAtTime(0, ctx.currentTime);
    eveningLfo.connect(eveningLfoGain);
    eveningLfoGain.connect(eveningGain.gain);
    eveningSource.connect(eveningFilter);
    eveningFilter.connect(eveningGain);
    eveningGain.connect(masterGain);

    surfSource.start();
    surfLfo.start();
    rainSource.start();
    eveningSource.start();
    eveningLfo.start();

    this.ambientNodes = {
      masterGain,
      surfSource,
      surfFilter,
      surfLfo,
      surfLfoGain,
      surfGain,
      rainSource,
      rainBandFilter,
      rainGain,
      eveningSource,
      eveningFilter,
      eveningLfo,
      eveningLfoGain,
      eveningGain,
      noiseBuffer: white,
      pinkBuffer: pink,
    };
    return this.ambientNodes;
  }

  /**
   * Smoothly shifts continuous ambient layers and fires weather-matched one-shot audio cues.
   */
  public updateWeatherAudio(
    mix: WeatherAudioMix,
    dt: number,
    isPlaying: boolean,
    isPaused: boolean
  ): { thunderIntensity: number } {
    if (this.muted || !this.userUnlocked) {
      return { thunderIntensity: 0 };
    }
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') {
      return { thunderIntensity: 0 };
    }

    const nodes = this.ensureAmbientGraph(ctx);
    const now = ctx.currentTime;
    const masterTarget = isPaused ? 0.12 : isPlaying ? 1.0 : 0.62;

    nodes.masterGain.gain.setTargetAtTime(masterTarget, now, 0.24);
    nodes.surfGain.gain.setTargetAtTime(mix.oceanSurfGain, now, 0.28);
    nodes.surfFilter.frequency.setTargetAtTime(mix.surfFilterFreq, now, 0.35);
    nodes.rainGain.gain.setTargetAtTime(mix.rainPatterGain, now, 0.25);
    nodes.eveningGain.gain.setTargetAtTime(mix.eveningChorusGain, now, 0.32);

    if (isPaused) {
      return { thunderIntensity: 0 };
    }

    const events = stepAmbientEventTimers(this.ambientScheduler, mix, dt);
    if (events.birdChirp) {
      this.playBirdChirp();
    }
    if (events.seagullCall) {
      this.playSeagullCall();
    }
    if (events.rainDroplet) {
      this.playRainDroplet();
    }
    if (events.thunderIntensity > 0) {
      this.playThunder(events.thunderIntensity);
    }
    if (events.eveningChime) {
      this.playEveningChime();
    }

    return { thunderIntensity: events.thunderIntensity };
  }

  /**
   * Plays an immediate signature atmospheric cue when the weather shifts to a new condition.
   */
  public triggerWeatherTransitionCue(target: WeatherCondition) {
    if (this.muted || !this.userUnlocked) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    if (target === 'sunny') {
      this.playBirdChirp();
    } else if (target === 'rainy') {
      this.playThunder(0.62, 0.25);
    } else if (target === 'sunset') {
      this.playEveningChime();
    }
  }

  /**
   * Peaceful coastal songbird 2-to-3-note chirping trill (sunny weather).
   */
  public playBirdChirp() {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const notes = Math.random() > 0.4 ? 3 : 2;
    const baseFreq = 2350 + Math.random() * 950;

    for (let i = 0; i < notes; i++) {
      const start = now + i * (0.095 + Math.random() * 0.045);
      const dur = 0.068 + Math.random() * 0.035;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';

      const f0 = baseFreq * (i === 1 ? 1.18 : 1.0);
      const fPeak = f0 * (1.22 + Math.random() * 0.18);
      const fEnd = f0 * (0.94 + Math.random() * 0.14);

      osc.frequency.setValueAtTime(f0, start);
      osc.frequency.exponentialRampToValueAtTime(fPeak, start + dur * 0.42);
      osc.frequency.exponentialRampToValueAtTime(fEnd, start + dur);

      const peakGain = 0.028 + Math.random() * 0.018;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(peakGain, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

      const bus = this.ensureMasterBus(ctx);
      osc.connect(gain);
      gain.connect(bus.sfxGain);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    }
  }

  /**
   * Distant melodic seagull call drifting over the sunny/sunset ocean.
   */
  public playSeagullCall() {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const dur = 0.42 + Math.random() * 0.16;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    const startFreq = 1280 + Math.random() * 240;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(startFreq * 1.24, now + dur * 0.25);
    osc.frequency.exponentialRampToValueAtTime(startFreq * 0.66, now + dur);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1500, now);
    filter.Q.setValueAtTime(2.6, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.026, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    const bus = this.ensureMasterBus(ctx);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(bus.sfxGain);
    osc.start(now);
    osc.stop(now + dur + 0.04);
  }

  /**
   * Delicate crisp raindrop plink over the continuous rain patter bed.
   */
  private playRainDroplet() {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    const bus = this.ensureMasterBus(ctx);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';

    const f0 = 1550 + Math.random() * 1450;
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(f0 * 1.48, now + 0.032);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.012 + Math.random() * 0.01, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);

    osc.connect(gain);
    gain.connect(bus.sfxGain);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  /**
   * Multi-stage rolling storm thunder (sharp initial crack + louder deep booming rumble).
   */
  public playThunder(intensity = 0.85, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    const nodes = this.ensureAmbientGraph(ctx);
    const now = ctx.currentTime + delay;
    const clamped = Math.max(0.4, Math.min(1.0, intensity));

    // Stage 1: Initial sharp mid-low thunder crack
    const crack = ctx.createBufferSource();
    crack.buffer = nodes.noiseBuffer;
    const crackFilter = ctx.createBiquadFilter();
    crackFilter.type = 'bandpass';
    crackFilter.frequency.setValueAtTime(310, now);
    crackFilter.frequency.exponentialRampToValueAtTime(95, now + 0.45);
    crackFilter.Q.setValueAtTime(0.85, now);

    const crackGain = ctx.createGain();
    crackGain.gain.setValueAtTime(0.0001, now);
    crackGain.gain.linearRampToValueAtTime(0.18 * clamped, now + 0.035);
    crackGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);

    const bus = this.ensureMasterBus(ctx);
    crack.connect(crackFilter);
    crackFilter.connect(crackGain);
    crackGain.connect(bus.sfxGain);
    crack.start(now);
    crack.stop(now + 0.6);

    // Stage 2: Deep booming low-pass rolling thunder rumble with secondary echo swell
    const rumbleDur = 2.1 + clamped * 1.1;
    const rumble = ctx.createBufferSource();
    rumble.buffer = nodes.pinkBuffer;
    const rumbleFilter = ctx.createBiquadFilter();
    rumbleFilter.type = 'lowpass';
    rumbleFilter.frequency.setValueAtTime(140, now + 0.04);
    rumbleFilter.frequency.exponentialRampToValueAtTime(52, now + rumbleDur);
    rumbleFilter.Q.setValueAtTime(1.1, now);

    const rumbleGain = ctx.createGain();
    const peakRumble = 0.34 * clamped;
    rumbleGain.gain.setValueAtTime(0.0001, now);
    rumbleGain.gain.linearRampToValueAtTime(peakRumble, now + 0.14);
    rumbleGain.gain.linearRampToValueAtTime(peakRumble * 0.58, now + 0.55);
    rumbleGain.gain.linearRampToValueAtTime(peakRumble * 0.78, now + 0.85);
    rumbleGain.gain.exponentialRampToValueAtTime(0.0001, now + rumbleDur);

    rumble.connect(rumbleFilter);
    rumbleFilter.connect(rumbleGain);
    rumbleGain.connect(bus.sfxGain);
    rumble.start(now);
    rumble.stop(now + rumbleDur + 0.08);
  }

  /**
   * Warm pentatonic coastal wind-chime shimmer for sunset ambiance.
   */
  public playEveningChime() {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    const chimeNotes = [659.25, 783.99, 987.77, 1174.66, 1318.51];
    const freq = chimeNotes[Math.floor(Math.random() * chimeNotes.length)];
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();
    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 2.004, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.024, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);

    const overtoneGain = ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.22, now);

    const bus = this.ensureMasterBus(ctx);
    osc1.connect(gain);
    osc2.connect(overtoneGain);
    overtoneGain.connect(gain);
    gain.connect(bus.sfxGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 1.2);
    osc2.stop(now + 1.2);
  }

  private playFilteredNoise(
    duration: number,
    gainPeak: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    q = 1.4,
    usePink = true,
    delay = 0
  ) {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    const bus = this.ensureMasterBus(ctx);
    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = usePink ? bus.pinkBuffer : bus.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(Math.max(40, freqStart), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    filter.Q.setValueAtTime(q, now);

    const gain = ctx.createGain();
    const attack = Math.min(0.018, duration * 0.22);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(Math.max(0.001, gainPeak), now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(bus.sfxGain);

    const randomOffset = Math.random() * 1.4;
    src.start(now, randomOffset, duration + 0.04);
    src.stop(now + duration + 0.05);
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.14,
    freqEnd?: number,
    delay = 0
  ) {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    const bus = this.ensureMasterBus(ctx);
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), now);
    if (freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(bus.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public startBgm() {
    if (this.bgmPlaying) return;
    this.bgmPlaying = true;
    const scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
    const pattern = [0, 2, 4, 5, 4, 2, 3, 5, 4, 6, 7, 5, 4, 3, 2, 1];
    const bassPattern = [0, -1, 0, -1, 3, -1, 3, -1, 4, -1, 4, -1, 2, -1, 1, -1];

    const tick = () => {
      if (!this.bgmPlaying) return;
      if (!this.muted && this.userUnlocked) {
        const idx = this.bgmStep % pattern.length;
        const note = scale[pattern[idx]];
        // Breezy wooden marimba pluck
        this.playTone(note, 0.14, 'triangle', 0.04, note * 1.005);
        this.playTone(note * 2, 0.06, 'sine', 0.014);
        const bassIdx = bassPattern[idx];
        if (bassIdx >= 0) {
          this.playTone(scale[bassIdx] * 0.5, 0.22, 'sine', 0.044);
        }
      }
      this.bgmStep += 1;
      this.bgmTimer = window.setTimeout(tick, 185);
    };
    tick();
  }

  public stopBgm() {
    this.bgmPlaying = false;
    if (this.bgmTimer !== null) {
      clearTimeout(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  public playFishPickup(combo: number) {
    // Cheerful ascending tropical pentatonic marimba notes (like Pelicycle video!)
    const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.5, 1567.98];
    const base = pentatonic[combo % pentatonic.length];
    const jitter = 0.99 + Math.random() * 0.02;
    this.playTone(base * jitter, 0.11, 'triangle', 0.14, base * 1.12 * jitter);
    this.playTone(base * 1.5 * jitter, 0.12, 'sine', 0.08, base * 1.58 * jitter, 0.03);
  }

  /**
   * Physics-reactive jump & ramp-launch sound effect.
   */
  public playDynamicJump(input: JumpSfxInput) {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (!canEmitDynamicSfx(this.muted, this.userUnlocked, nowMs, this.lastSfxTimestampByType.jump, 35)) {
      return;
    }
    const recipe = computeJumpSfxRecipe(input);
    this.recordDynamicSfx('jump', input.isRampLaunch ? 'ramp_launch' : 'hop', recipe.intensity, recipe.pitchScale);

    // Elastic upward spring sweep
    this.playTone(recipe.sweepStart, recipe.duration, 'sine', recipe.gain, recipe.sweepEnd, 0);
    this.playTone(
      recipe.sweepStart * 1.5,
      recipe.duration * 0.78,
      'triangle',
      recipe.gain * 0.45,
      recipe.sweepEnd * 1.25,
      0.018
    );

    // Subtle air lift whoosh
    this.playFilteredNoise(
      recipe.duration * 1.05,
      recipe.whooshGain,
      'bandpass',
      recipe.whooshFilterFreq * 0.65,
      recipe.whooshFilterFreq * 1.45,
      1.6,
      false,
      0
    );

    // Wooden ramp kick-board resonance on ramp launches
    if (recipe.kickboardGain > 0) {
      this.playTone(recipe.kickboardFreq, 0.09, 'triangle', recipe.kickboardGain, 72, 0);
    }
  }

  /**
   * Physics-reactive landing sound effect scaled by touchdown vertical speed,
   * airtime, active track surface (wood/ice/volcano/sakura), and smooth-landing boost.
   */
  public playDynamicLanding(input: LandingSfxInput) {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (!canEmitDynamicSfx(this.muted, this.userUnlocked, nowMs, this.lastSfxTimestampByType.landing, 40)) {
      return;
    }
    const recipe = computeLandingSfxRecipe(input);
    this.recordDynamicSfx(
      'landing',
      `${input.theme}_${input.smooth ? 'smooth' : 'touchdown'}`,
      recipe.intensity,
      recipe.pitchScale
    );

    // Layer 1: Low-frequency impact body thud
    this.playTone(
      recipe.thumpFreqStart,
      recipe.thumpDuration,
      'sine',
      recipe.thumpGain,
      recipe.thumpFreqEnd,
      0
    );

    // Layer 2: Surface-colored deck knock & tire contact texture
    this.playTone(
      recipe.woodKnockFreq,
      0.068,
      'triangle',
      recipe.thumpGain * 0.52,
      recipe.woodKnockFreq * 0.56,
      0.004
    );
    this.playFilteredNoise(
      recipe.surfaceNoiseDuration,
      recipe.surfaceNoiseGain,
      'bandpass',
      recipe.surfaceFilterFreq,
      recipe.surfaceFilterFreq * 0.62,
      recipe.surfaceFilterQ,
      input.theme !== 'glacier',
      0
    );

    // Layer 3: Metallic bike fork compression spring on medium/heavy landings
    if (recipe.suspensionTwangGain > 0) {
      this.playTone(
        recipe.suspensionFreq,
        0.13,
        'triangle',
        recipe.suspensionTwangGain,
        recipe.suspensionFreq * 1.32,
        0.022
      );
    }

    // Layer 4: Smooth landing boost sparkle & quick wind burst
    if (recipe.smoothSparkleNotes.length > 0) {
      recipe.smoothSparkleNotes.forEach((freq, idx) => {
        this.playTone(freq, 0.16, idx % 2 === 0 ? 'triangle' : 'sine', 0.1, freq * 1.06, 0.02 + idx * 0.036);
      });
      this.playFilteredNoise(0.24, 0.085, 'bandpass', 720, 2200, 1.4, false, 0.015);
    }
  }

  /**
   * Physics-reactive boost activation sound effect (ramp surge, smooth boost,
   * twin-turbo Nitro ignition, and Golden Fever overdrive).
   */
  public playDynamicBoost(input: BoostSfxInput) {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (!canEmitDynamicSfx(this.muted, this.userUnlocked, nowMs, this.lastSfxTimestampByType.boost, 45)) {
      return;
    }
    const recipe = computeBoostSfxRecipe(input);
    this.recordDynamicSfx('boost', recipe.kind, recipe.intensity, recipe.pitchScale);

    // Layer 1: Deep ignition sub-thump
    this.playTone(recipe.subThumpFreq * 1.4, 0.15, 'sine', recipe.subThumpGain, recipe.subThumpFreq * 0.55, 0);

    // Layer 2: Rising turbine/harmonic core sweep
    this.playTone(recipe.baseFreq, recipe.duration, recipe.waveform, 0.13 * recipe.intensity, recipe.peakFreq, 0);
    this.playTone(
      recipe.harmonicFreq,
      recipe.duration * 0.9,
      'sine',
      0.11 * recipe.intensity,
      recipe.harmonicPeakFreq,
      0.04
    );

    // Layer 3: Dynamic bandpass-swept wind / turbine whoosh
    this.playFilteredNoise(
      recipe.whooshDuration,
      recipe.whooshGain,
      'bandpass',
      recipe.whooshFilterStart,
      recipe.whooshFilterEnd,
      1.35,
      false,
      0.01
    );

    // Layer 4: Velocity & combo-reactive bright chord accents
    recipe.chordNotes.forEach((freq, idx) => {
      this.playTone(freq, 0.24, 'triangle', 0.095 * recipe.intensity, freq * 1.04, 0.035 + idx * 0.042);
    });
  }

  /**
   * Material-distinct, impact-scaled collision sound effect for hazards,
   * power-smashes, water plunges, and track recovery.
   */
  public playDynamicCollision(input: CollisionSfxInput) {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (!canEmitDynamicSfx(this.muted, this.userUnlocked, nowMs, this.lastSfxTimestampByType.collision, 45)) {
      return;
    }
    const recipe = computeCollisionSfxRecipe(input);
    this.recordDynamicSfx('collision', recipe.kind, recipe.intensity, recipe.pitchScale);

    // Layer 1: Primary physical impact body tone
    this.playTone(
      recipe.bodyFreqStart,
      recipe.bodyDuration,
      recipe.bodyWaveform,
      recipe.bodyGain,
      recipe.bodyFreqEnd,
      0
    );

    // Layer 2: Material-colored noise crunch / splash / rattle
    this.playFilteredNoise(
      recipe.noiseDuration,
      recipe.noiseGain,
      recipe.kind === 'water' || recipe.kind === 'gap' ? 'lowpass' : 'bandpass',
      recipe.noiseFilterFreq,
      recipe.kind === 'water' || recipe.kind === 'gap'
        ? recipe.noiseFilterFreq * 0.35
        : recipe.noiseFilterFreq * 0.65,
      recipe.noiseFilterQ,
      recipe.kind !== 'smash',
      0
    );

    // Layer 3: Material-specific multi-tap clatter, gull squawk, horn, bubbles, or smash chord
    if (recipe.clatterDelays.length > 0) {
      recipe.clatterDelays.forEach((delay, idx) => {
        const accentFreq = recipe.accentFreqs[idx % recipe.accentFreqs.length] ?? 320;
        const isWater = recipe.kind === 'water' || recipe.kind === 'gap';
        this.playTone(
          accentFreq,
          isWater ? 0.095 : 0.07,
          isWater ? 'sine' : 'triangle',
          isWater ? 0.075 : 0.095 * recipe.intensity,
          isWater ? accentFreq * 1.45 : accentFreq * 0.72,
          delay
        );
      });
    } else if (recipe.accentFreqs.length > 0) {
      recipe.accentFreqs.forEach((freq, idx) => {
        const delay = recipe.kind === 'tourist' ? 0.06 + idx * 0.095 : 0.03 + idx * 0.045;
        this.playTone(
          freq,
          recipe.kind === 'tourist' ? 0.09 : 0.14,
          recipe.kind === 'beach_ball' ? 'sine' : 'triangle',
          0.095 * recipe.intensity,
          recipe.kind === 'beach_ball' ? freq * 1.32 : freq * 0.96,
          delay
        );
      });
    }

    // Layer 4: Playful pouch fish bounce-out bloop when a fish pops loose!
    if (recipe.fishPopAccent) {
      this.playTone(340, 0.09, 'sine', 0.095, 620, 0.07);
      this.playTone(580, 0.11, 'triangle', 0.08, 390, 0.14);
    }
  }

  public playJump() {
    this.playDynamicJump({ takeoffVy: 11.4, speed: 16, isRampLaunch: false });
  }

  public playLand() {
    this.playDynamicLanding({
      impactSpeed: 7.5,
      airTime: 0.45,
      smooth: false,
      speed: 16,
      theme: 'tropical',
    });
  }

  public playSmoothBoost() {
    this.playDynamicBoost({ kind: 'smooth', speed: 20, combo: 2 });
  }

  public playBoost() {
    this.playDynamicBoost({ kind: 'ramp', speed: 20, combo: 2 });
  }

  public playGoldenFever() {
    this.playDynamicBoost({ kind: 'golden', speed: 26, combo: 10 });
  }

  public playHit() {
    this.playDynamicCollision({ kind: 'barricade', impactSpeed: 18, fishBouncedOut: true });
  }

  public playLevelUp() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.22, 'triangle', 0.12, n * 1.02, idx * 0.07);
    });
  }

  public playCountdown(isGo: boolean) {
    if (isGo) {
      this.playTone(880, 0.28, 'triangle', 0.16, 1046.5);
    } else {
      this.playTone(440, 0.14, 'sine', 0.12);
    }
  }

  public playFinish(won: boolean) {
    const chord = won ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [392, 349.23, 311.13, 261.63];
    chord.forEach((f, idx) => {
      this.playTone(f, 0.28, 'triangle', 0.12, undefined, idx * 0.08);
    });
  }

  public playGapClear() {
    this.playTone(587.33, 0.14, 'triangle', 0.13, 783.99, 0);
    this.playTone(880, 0.2, 'sine', 0.11, 1046.5, 0.06);
  }

  public playAchievement() {
    const notes = [587.33, 739.99, 880, 1174.66, 1479.98];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.24, 'triangle', 0.13, n * 1.015, idx * 0.06);
    });
  }

  public playSkillActivation(skill: 'magnet' | 'nitro' | 'takeoff' | 'shield', speed = 22, combo = 0) {
    if (skill === 'nitro') {
      // Twin-turbo dynamic boost ignition
      this.playDynamicBoost({ kind: 'nitro', speed, combo });
    } else if (skill === 'takeoff') {
      // Soaring upward wind glide chord + airy wing whoosh
      this.playTone(320, 0.28, 'sine', 0.14, 980, 0);
      this.playTone(523.25, 0.34, 'triangle', 0.12, 1567.98, 0.06);
      this.playFilteredNoise(0.36, 0.11, 'bandpass', 480, 1850, 1.5, false, 0);
    } else if (skill === 'shield') {
      // Resonant emerald energy shield lock-in
      this.playTone(293.66, 0.25, 'triangle', 0.14, 587.33, 0);
      this.playTone(440, 0.32, 'sine', 0.13, 880, 0.05);
      this.playFilteredNoise(0.22, 0.075, 'bandpass', 900, 2100, 2.2, false, 0.02);
    } else {
      // Sparkling coastal fish-magnet chime
      this.playTone(659.25, 0.18, 'sine', 0.12, 987.77, 0);
      this.playTone(987.77, 0.24, 'triangle', 0.11, 1318.5, 0.06);
    }
  }

  public dispose() {
    this.stopBgm();
    if (this.ambientNodes) {
      try {
        this.ambientNodes.surfSource.stop();
        this.ambientNodes.surfLfo.stop();
        this.ambientNodes.rainSource.stop();
        this.ambientNodes.eveningSource.stop();
        this.ambientNodes.eveningLfo.stop();
      } catch {
        // Ignore already-stopped nodes
      }
      this.ambientNodes = null;
    }
    this.masterBus = null;
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
