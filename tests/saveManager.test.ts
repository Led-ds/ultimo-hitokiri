import { describe, expect, it } from 'vitest';
import {
  CURRENT_SAVE_SCHEMA_VERSION,
  decodeSaveCode,
  encodeSaveCode,
  migrateSaveData,
  SaveManager,
  type AsyncSaveMirror,
  type GameSaveData,
} from '../src/app/saveManager';
import type { StorageLike } from '../src/combat/reflexDuel';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
  };
}

function createMemoryMirror(initial: GameSaveData | null = null): AsyncSaveMirror {
  let stored = initial;
  return {
    async read() {
      return stored ? structuredClone(stored) : null;
    },
    async write(data) {
      stored = structuredClone(data);
    },
  };
}

describe('Salvamento unificado, migração e código de salvamento (M1 Tarefa 2)', () => {
  it('salva em localStorage + espelho IndexedDB e carrega sempre a cópia mais recente', async () => {
    const local = createMemoryStorage();
    const mirror = createMemoryMirror();

    const managerA = new SaveManager(local, mirror);
    managerA.recordVerticalSliceCompletion('poupou', 240000, 285);
    expect(managerA.hasProgress).toBe(true);
    expect(managerA.data.choices['escolhas.j1_sasaki']).toBe('poupou');
    expect(managerA.data.records.bestDuelReactionMs).toBe(285);
    expect(managerA.data.records.fastestClearMs).toBe(240000);
    expect(managerA.data.records.totalCompletions).toBe(1);

    // Simula Safari limpando localStorage, mantendo apenas a cópia do IndexedDB
    const emptyLocal = createMemoryStorage();
    const managerB = new SaveManager(emptyLocal, mirror);
    expect(managerB.hasProgress).toBe(false);

    const restored = await managerB.syncFromLatest();
    expect(restored.choices['escolhas.j1_sasaki']).toBe('poupou');
    expect(restored.records.bestDuelReactionMs).toBe(285);
    expect(managerB.hasProgress).toBe(true);
  });

  it('migra corretamente formato legado v1 para a versão atual v2', () => {
    const legacyV1 = {
      schemaVersion: 1,
      updatedAtMs: 123456,
      progress: { completedStages: ['j1_ponte_sasaki'] },
      choices: { j1_sasaki: 'matou' }, // chave antiga sem prefixo escolhas.
      settings: { musicVolume: 0.4, parryPreset: 'accessible' },
    };

    const migrated = migrateSaveData(legacyV1);
    expect(migrated.schemaVersion).toBe(CURRENT_SAVE_SCHEMA_VERSION);
    expect(migrated.choices['escolhas.j1_sasaki']).toBe('matou');
    expect(migrated.progress.completedStages).toEqual(['j1_ponte_sasaki']);
    expect(migrated.records.totalCompletions).toBe(1);
    expect(migrated.settings.musicVolume).toBe(0.4);
    expect(migrated.settings.parryPreset).toBe('accessible');
  });

  it('exporta e restaura código de salvamento válido e recusa códigos inválidos ou adulterados', () => {
    const local = createMemoryStorage();
    const manager = new SaveManager(local, createMemoryMirror());
    manager.recordVerticalSliceCompletion('matou', 198000, 210);
    manager.updateSettings({
      ...manager.data.settings,
      filmEffects: 'reduced',
      parryPreset: 'veteran',
    });

    const code = encodeSaveCode(manager.data);
    expect(code.startsWith('UH1-')).toBe(true);
    expect(code.includes('.')).toBe(true);

    const decoded = decodeSaveCode(code);
    expect(decoded.ok).toBe(true);
    if (decoded.ok) {
      expect(decoded.data.choices['escolhas.j1_sasaki']).toBe('matou');
      expect(decoded.data.records.bestDuelReactionMs).toBe(210);
      expect(decoded.data.settings.filmEffects).toBe('reduced');
      expect(decoded.data.settings.parryPreset).toBe('veteran');
    }

    // Códigos inválidos devem ser recusados com mensagem clara
    const emptyRes = decodeSaveCode('   ');
    expect(emptyRes.ok).toBe(false);

    const wrongPrefix = decodeSaveCode('OUTRO-abc.12345678');
    expect(wrongPrefix.ok).toBe(false);

    // Adulteração de 1 caractere quebra o checksum de integridade
    const tampered = `${code.slice(0, 10)}${code[10] === 'A' ? 'B' : 'A'}${code.slice(11)}`;
    const tamperedRes = decodeSaveCode(tampered);
    expect(tamperedRes.ok).toBe(false);
    expect(tamperedRes.message.toLowerCase()).toContain('corrompido');
  });
});
