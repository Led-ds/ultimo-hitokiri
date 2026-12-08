import { COMBAT_CONFIG, type ParryPresetName } from '../combat/config';
import type { StorageLike } from '../combat/reflexDuel';

export type FilmEffectsMode = 'normal' | 'reduced';
export type TouchControlsMode = 'auto' | 'always' | 'never';

export interface AppSettings {
  musicVolume: number; // 0 a 1 (chuva, vento, tambores)
  sfxVolume: number; // 0 a 1 (passos, impactos, aparo, sinal)
  filmEffects: FilmEffectsMode;
  parryPreset: ParryPresetName;
  touchControlsMode: TouchControlsMode;
  autoRotateLandscape: boolean;
}

export const SETTINGS_STORAGE_KEY = 'uh.settings.v1';

export function createDefaultSettings(): AppSettings {
  return {
    musicVolume: 0.8,
    sfxVolume: 0.9,
    filmEffects: 'normal',
    parryPreset: COMBAT_CONFIG.defaultParryPreset,
    touchControlsMode: 'auto',
    autoRotateLandscape: true,
  };
}

function clamp01(val: unknown, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(0, Math.min(1, val));
}

export function sanitizeSettings(raw: unknown): AppSettings {
  const def = createDefaultSettings();
  if (!raw || typeof raw !== 'object') return def;
  const obj = raw as Record<string, unknown>;

  const filmEffects: FilmEffectsMode =
    obj.filmEffects === 'reduced' || obj.filmEffects === 'normal'
      ? obj.filmEffects
      : def.filmEffects;

  const parryPreset: ParryPresetName =
    obj.parryPreset === 'accessible' ||
    obj.parryPreset === 'standard' ||
    obj.parryPreset === 'veteran'
      ? obj.parryPreset
      : def.parryPreset;

  const touchControlsMode: TouchControlsMode =
    obj.touchControlsMode === 'auto' ||
    obj.touchControlsMode === 'always' ||
    obj.touchControlsMode === 'never'
      ? obj.touchControlsMode
      : def.touchControlsMode;

  return {
    musicVolume: clamp01(obj.musicVolume, def.musicVolume),
    sfxVolume: clamp01(obj.sfxVolume, def.sfxVolume),
    filmEffects,
    parryPreset,
    touchControlsMode,
    autoRotateLandscape:
      typeof obj.autoRotateLandscape === 'boolean'
        ? obj.autoRotateLandscape
        : def.autoRotateLandscape,
  };
}

export function loadAppSettings(storage?: StorageLike | null): AppSettings {
  const target = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!target) return createDefaultSettings();
  try {
    const raw = target.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return createDefaultSettings();
    return sanitizeSettings(JSON.parse(raw));
  } catch {
    return createDefaultSettings();
  }
}

export function saveAppSettings(settings: AppSettings, storage?: StorageLike | null): boolean {
  const target = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!target) return false;
  try {
    target.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(sanitizeSettings(settings)));
    return true;
  } catch {
    return false;
  }
}
