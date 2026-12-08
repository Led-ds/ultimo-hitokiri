import type { VerticalSliceAudioHooks } from '../scenes/verticalSliceScene';

export type AmbienceMode = 'bridge' | 'duel' | 'boss_p1' | 'boss_p2' | 'quiet';

interface NavigatorWithAudioSession extends Navigator {
  audioSession?: {
    type: string;
  };
}

// Gera um WAV PCM silencioso mínimo (0,1 s) para destravar reprodução no iOS mesmo com chave física no silencioso.
export function createSilentWavBytes(): Uint8Array {
  const sampleRate = 8000;
  const numSamples = 800; // 0,1 s
  const dataSize = numSamples * 2;
  const buf = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buf);

  const writeStr = (offset: number, s: string): void => {
    for (let i = 0; i < s.length; i += 1) {
      view.setUint8(offset + i, s.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM
  view.setUint16(20, 1, true); // formato PCM linear
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  return new Uint8Array(buf);
}

// Motor de áudio 100% Web Audio (sem arquivos externos):
// chuva contínua, vento no duelo, passos na madeira, tambores graves na Fase 2 de Sasaki,
// impactos distintos (leve, pesado, defendido e aparo perfeito metálico seco) e destravamento iOS.
export class SoundEngine implements VerticalSliceAudioHooks {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicBusGain: GainNode | null = null;
  private sfxBusGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private silentAudioEl: HTMLAudioElement | null = null;
  private silentAudioUrl: string | null = null;

  private unlocked = false;
  private muted = false;
  private pagePaused = false;
  private musicVolume = 0.8;
  private sfxVolume = 0.9;
  private ambience: AmbienceMode = 'quiet';

  // Sequenciador leve de tambores graves (taiko) para a Fase 2+ de Sasaki
  private drumTimerMs = 0;
  private drumBeatIndex = 0;
  private drumTriggerCountForTest = 0;

  get isMuted(): boolean {
    return this.muted;
  }

  get currentAmbience(): AmbienceMode {
    return this.ambience;
  }

  get drumBeatsTriggered(): number {
    return this.drumTriggerCountForTest;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyMasterVolume();
    if (this.silentAudioEl) {
      if (muted) {
        this.silentAudioEl.pause();
      } else if (this.unlocked && !this.pagePaused) {
        void this.silentAudioEl.play().catch(() => {});
      }
    }
  }

  setMusicVolume(volume: number): void {
    this.musicVolume = Math.max(0, Math.min(1, volume));
    if (this.ctx && this.musicBusGain) {
      this.musicBusGain.gain.setTargetAtTime(this.musicVolume, this.ctx.currentTime, 0.04);
    }
  }

  setSfxVolume(volume: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, volume));
    if (this.ctx && this.sfxBusGain) {
      this.sfxBusGain.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.04);
    }
  }

  get currentMusicVolume(): number {
    return this.musicVolume;
  }

  get currentSfxVolume(): number {
    return this.sfxVolume;
  }

  toggleMuted(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  setPagePaused(paused: boolean): void {
    this.pagePaused = paused;
    this.applyMasterVolume();
    if (this.silentAudioEl) {
      if (paused) {
        this.silentAudioEl.pause();
      } else if (this.unlocked && !this.muted) {
        void this.silentAudioEl.play().catch(() => {});
      }
    }
  }

  // Destrava o áudio no primeiro toque do usuário (compatível com iPhone/Safari).
  unlock(): void {
    if (typeof window === 'undefined') return;

    try {
      const nav = navigator as NavigatorWithAudioSession;
      if (nav.audioSession) {
        nav.audioSession.type = 'playback';
      }
    } catch {
      // Ignora em navegadores sem AudioSession API
    }

    const ac = this.ensureContext();
    if (ac) {
      if (ac.state !== 'running') {
        void ac.resume().catch(() => {});
      }
      try {
        const tiny = ac.createBuffer(1, 1, 22050);
        const src = ac.createBufferSource();
        src.buffer = tiny;
        src.connect(ac.destination);
        src.start(0);
      } catch {
        // Ignora erro transitório de inicialização
      }
    }

    // Elemento <audio> silencioso em loop (garante áudio no iOS em modo silencioso)
    try {
      if (!this.silentAudioEl && typeof document !== 'undefined' && typeof Blob !== 'undefined') {
        const bytes = createSilentWavBytes();
        const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'audio/wav' });
        this.silentAudioUrl = URL.createObjectURL(blob);
        const el = document.createElement('audio');
        el.src = this.silentAudioUrl;
        el.loop = true;
        el.setAttribute('playsinline', '');
        el.setAttribute('x-webkit-airplay', 'deny');
        el.preload = 'auto';
        this.silentAudioEl = el;
      }
      if (this.silentAudioEl && this.silentAudioEl.paused && !this.muted && !this.pagePaused) {
        void this.silentAudioEl.play().catch(() => {});
      }
    } catch {
      // Ignora se o navegador restringir Blob/audio
    }

    this.unlocked = true;
    this.applyMasterVolume();
    this.applyAmbienceLevels();
  }

  onAmbienceChange(mode: AmbienceMode): void {
    this.ambience = mode;
    if (mode !== 'boss_p2') {
      this.drumTimerMs = 0;
      this.drumBeatIndex = 0;
    }
    this.applyAmbienceLevels();
  }

  // Avança o sequenciador rítmico de tambores graves (taiko) na Fase 2+ de Sasaki.
  update(dtMs: number): void {
    if (this.ambience !== 'boss_p2' || this.muted || this.pagePaused) return;

    this.drumTimerMs -= dtMs;
    if (this.drumTimerMs <= 0) {
      // Padrão taiko tenso: forte - leve - pausa - forte - rápido
      const patternMs = [520, 260, 520, 390, 260];
      const accent = this.drumBeatIndex % 5 === 0 || this.drumBeatIndex % 5 === 3;
      this.playTaikoDrum(accent);
      this.drumTriggerCountForTest += 1;
      this.drumTimerMs = patternMs[this.drumBeatIndex % patternMs.length] ?? 500;
      this.drumBeatIndex += 1;
    }
  }

  onFootstep(): void {
    const ac = this.getActiveContext();
    const bus = this.sfxBusGain ?? this.masterGain;
    if (!ac || !bus || !this.noiseBuffer) return;
    const now = ac.currentTime;

    const src = ac.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(290 + (this.drumBeatIndex % 3) * 35, now);
    filter.Q.value = 2.4;

    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(bus);
    src.start(now);
    src.stop(now + 0.06);
  }

  onLightHit(): void {
    const ac = this.getActiveContext();
    const bus = this.sfxBusGain ?? this.masterGain;
    if (!ac || !bus || !this.noiseBuffer) return;
    const now = ac.currentTime;

    // Corte rápido e seco
    const src = ac.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(520, now + 0.09);
    filter.Q.value = 1.4;

    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(bus);
    src.start(now);
    src.stop(now + 0.11);
  }

  onHeavyHit(): void {
    const ac = this.getActiveContext();
    const bus = this.sfxBusGain ?? this.masterGain;
    if (!ac || !bus || !this.noiseBuffer) return;
    const now = ac.currentTime;

    // Corpo grave de impacto pesado
    const osc = ac.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.19);
    const oscGain = ac.createGain();
    oscGain.gain.setValueAtTime(0.38, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
    osc.connect(oscGain);
    oscGain.connect(bus);
    osc.start(now);
    osc.stop(now + 0.22);

    // Rasgo de lâmina
    const src = ac.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(900, now);
    const nGain = ac.createGain();
    nGain.gain.setValueAtTime(0.22, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(bus);
    src.start(now);
    src.stop(now + 0.16);
  }

  onGuardedHit(): void {
    const ac = this.getActiveContext();
    const bus = this.sfxBusGain ?? this.masterGain;
    if (!ac || !bus || !this.noiseBuffer) return;
    const now = ac.currentTime;

    // Choque abafado de aço contra aço em guarda
    const osc = ac.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.075);

    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(860, now);
    filter.Q.value = 3;

    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(bus);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  onPerfectParry(): void {
    const ac = this.getActiveContext();
    const bus = this.sfxBusGain ?? this.masterGain;
    if (!ac || !bus) return;
    const now = ac.currentTime;

    // Som metálico seco inconfundível (par inarmônico agudo + decaimento limpo)
    const freqs = [1840, 2760, 4120];
    for (let i = 0; i < freqs.length; i += 1) {
      const osc = ac.createOscillator();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freqs[i] ?? 2000, now);
      osc.frequency.exponentialRampToValueAtTime((freqs[i] ?? 2000) * 0.94, now + 0.19);

      const gain = ac.createGain();
      const peak = i === 0 ? 0.28 : 0.16;
      gain.gain.setValueAtTime(peak, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (i === 2 ? 0.11 : 0.22));

      osc.connect(gain);
      gain.connect(bus);
      osc.start(now);
      osc.stop(now + 0.24);
    }
  }

  onDuelSignal(): void {
    const ac = this.getActiveContext();
    const bus = this.sfxBusGain ?? this.masterGain;
    if (!ac || !bus) return;
    const now = ac.currentTime;

    // Estalo seco e cortante para o lampejo vermelho do duelo de reflexo
    const osc = ac.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1480, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.08);
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.36, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(gain);
    gain.connect(bus);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  onFinisherSlash(): void {
    const ac = this.getActiveContext();
    const bus = this.sfxBusGain ?? this.masterGain;
    if (!ac || !bus || !this.noiseBuffer) return;
    const now = ac.currentTime;

    // Impacto dramático de golpe final
    const osc = ac.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.36);
    const oGain = ac.createGain();
    oGain.gain.setValueAtTime(0.48, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(oGain);
    oGain.connect(bus);
    osc.start(now);
    osc.stop(now + 0.4);

    const src = ac.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2200, now);
    filter.frequency.exponentialRampToValueAtTime(480, now + 0.28);
    const nGain = ac.createGain();
    nGain.gain.setValueAtTime(0.34, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(bus);
    src.start(now);
    src.stop(now + 0.32);
  }

  private playTaikoDrum(accent: boolean): void {
    const ac = this.getActiveContext();
    const bus = this.musicBusGain ?? this.masterGain;
    if (!ac || !bus) return;
    const now = ac.currentTime;

    const osc = ac.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(accent ? 102 : 84, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + (accent ? 0.28 : 0.2));

    const gain = ac.createGain();
    gain.gain.setValueAtTime(accent ? 0.36 : 0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (accent ? 0.32 : 0.22));

    osc.connect(gain);
    gain.connect(bus);
    osc.start(now);
    osc.stop(now + 0.34);
  }

  private getActiveContext(): AudioContext | null {
    if (this.muted || this.pagePaused || !this.unlocked) return null;
    return this.ctx && this.ctx.state === 'running' ? this.ctx : null;
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    if (typeof window === 'undefined') return null;

    const AudioCtxCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtxCtor) return null;

    try {
      const ac = new AudioCtxCtor();
      this.ctx = ac;

      const master = ac.createGain();
      master.gain.value = this.muted ? 0 : 0.85;
      master.connect(ac.destination);
      this.masterGain = master;

      const musicBus = ac.createGain();
      musicBus.gain.value = this.musicVolume;
      musicBus.connect(master);
      this.musicBusGain = musicBus;

      const sfxBus = ac.createGain();
      sfxBus.gain.value = this.sfxVolume;
      sfxBus.connect(master);
      this.sfxBusGain = sfxBus;

      // Buffer de ruído reutilizável (2 segundos) para chuva, vento, passos e cortes
      const len = Math.floor(ac.sampleRate * 2);
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const data = buf.getChannelData(0);
      let s = 2026;
      for (let i = 0; i < len; i += 1) {
        s = (s * 1664525 + 1013904223) >>> 0;
        data[i] = (s / 0xffffffff) * 2 - 1;
      }
      this.noiseBuffer = buf;

      // Loop contínuo de chuva (ruído filtrado)
      const rainSrc = ac.createBufferSource();
      rainSrc.buffer = buf;
      rainSrc.loop = true;
      const rainFilter = ac.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 1450;
      rainFilter.Q.value = 0.7;
      const rGain = ac.createGain();
      rGain.gain.value = 0.0001;
      rainSrc.connect(rainFilter);
      rainFilter.connect(rGain);
      rGain.connect(musicBus);
      rainSrc.start();
      this.rainGain = rGain;

      // Loop contínuo de vento (para o duelo de reflexo)
      const windSrc = ac.createBufferSource();
      windSrc.buffer = buf;
      windSrc.loop = true;
      const windFilter = ac.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 360;
      windFilter.Q.value = 2.8;
      const wGain = ac.createGain();
      wGain.gain.value = 0.0001;
      windSrc.connect(windFilter);
      windFilter.connect(wGain);
      wGain.connect(musicBus);
      windSrc.start();
      this.windGain = wGain;

      return ac;
    } catch {
      this.ctx = null;
      return null;
    }
  }

  private applyMasterVolume(): void {
    if (!this.ctx || !this.masterGain) return;
    const target = this.muted || this.pagePaused ? 0 : 0.85;
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.04);
  }

  private applyAmbienceLevels(): void {
    if (!this.ctx || !this.rainGain || !this.windGain) return;
    const now = this.ctx.currentTime;

    const rainTarget =
      this.ambience === 'quiet'
        ? 0.035
        : this.ambience === 'duel'
          ? 0.095
          : 0.075;
    const windTarget = this.ambience === 'duel' ? 0.13 : 0.012;

    this.rainGain.gain.setTargetAtTime(rainTarget, now, 0.25);
    this.windGain.gain.setTargetAtTime(windTarget, now, 0.25);
  }
}
