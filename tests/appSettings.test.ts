import { describe, expect, it } from 'vitest';
import {
  createDefaultSettings,
  loadAppSettings,
  sanitizeSettings,
  saveAppSettings,
} from '../src/app/settingsStore';
import { SoundEngine } from '../src/audio/soundEngine';
import type { StorageLike } from '../src/combat/reflexDuel';

describe('Ajustes do app e volumes separados (M1 Tarefa 1)', () => {
  it('salva, carrega e sanitiza corretamente todos os campos de AppSettings', () => {
    const map = new Map<string, string>();
    const storage: StorageLike = {
      getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => {
        map.set(k, v);
      },
    };

    expect(loadAppSettings(storage)).toEqual(createDefaultSettings());

    const custom = {
      musicVolume: 0.35,
      sfxVolume: 0.75,
      filmEffects: 'reduced' as const,
      parryPreset: 'veteran' as const,
      touchControlsMode: 'always' as const,
      autoRotateLandscape: false,
    };
    expect(saveAppSettings(custom, storage)).toBe(true);
    expect(loadAppSettings(storage)).toEqual(custom);

    // Valores fora de faixa ou corrompidos voltam para limites seguros
    const sanitized = sanitizeSettings({
      musicVolume: 5,
      sfxVolume: -2,
      filmEffects: 'invalido',
      parryPreset: 'invalido',
      touchControlsMode: 'invalido',
      autoRotateLandscape: 'sim',
    });
    expect(sanitized.musicVolume).toBe(1);
    expect(sanitized.sfxVolume).toBe(0);
    expect(sanitized.filmEffects).toBe('normal');
    expect(sanitized.parryPreset).toBe('standard');
    expect(sanitized.touchControlsMode).toBe('auto');
    expect(sanitized.autoRotateLandscape).toBe(true);
  });

  it('controla volume da música e volume dos efeitos separadamente no SoundEngine', () => {
    const engine = new SoundEngine();
    engine.setMusicVolume(0.25);
    engine.setSfxVolume(0.95);
    expect(engine.currentMusicVolume).toBe(0.25);
    expect(engine.currentSfxVolume).toBe(0.95);

    engine.setMusicVolume(-1);
    engine.setSfxVolume(2);
    expect(engine.currentMusicVolume).toBe(0);
    expect(engine.currentSfxVolume).toBe(1);
  });
});
