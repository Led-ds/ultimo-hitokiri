import { describe, expect, it } from 'vitest';
import { createSilentWavBytes, SoundEngine } from '../src/audio/soundEngine';

describe('Motor de som Web Audio (SoundEngine)', () => {
  it('gera WAV silencioso RIFF/WAVE válido para destravamento de áudio no iPhone', () => {
    const bytes = createSilentWavBytes();
    const header = String.fromCharCode(bytes[0] ?? 0, bytes[1] ?? 0, bytes[2] ?? 0, bytes[3] ?? 0);
    const wave = String.fromCharCode(bytes[8] ?? 0, bytes[9] ?? 0, bytes[10] ?? 0, bytes[11] ?? 0);

    expect(header).toBe('RIFF');
    expect(wave).toBe('WAVE');
    expect(bytes.byteLength).toBeGreaterThan(44);
  });

  it('alterna som/mudo e aciona tambores graves apenas na Fase 2 de Sasaki', () => {
    const engine = new SoundEngine();
    expect(engine.isMuted).toBe(false);

    // Fora da fase 2, nenhum tambor dispara
    engine.onAmbienceChange('boss_p1');
    for (let i = 0; i < 60; i += 1) {
      engine.update(16.67);
    }
    expect(engine.drumBeatsTriggered).toBe(0);

    // Na fase 2, tambores graves entram em ritmo
    engine.onAmbienceChange('boss_p2');
    for (let i = 0; i < 90; i += 1) {
      engine.update(16.67);
    }
    expect(engine.drumBeatsTriggered).toBeGreaterThanOrEqual(3);

    // Com som desligado, tambores param de disparar
    const countBeforeMute = engine.drumBeatsTriggered;
    expect(engine.toggleMuted()).toBe(true);
    for (let i = 0; i < 60; i += 1) {
      engine.update(16.67);
    }
    expect(engine.drumBeatsTriggered).toBe(countBeforeMute);
  });

  it('opera sem erros em ambiente Node sem AudioContext', () => {
    const engine = new SoundEngine();
    expect(() => {
      engine.unlock();
      engine.onFootstep();
      engine.onLightHit();
      engine.onHeavyHit();
      engine.onGuardedHit();
      engine.onPerfectParry();
      engine.onDuelSignal();
      engine.onFinisherSlash();
    }).not.toThrow();
  });
});
