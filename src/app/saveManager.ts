import {
  SASAKI_CHOICE_STORAGE_KEY,
  type SasakiChoiceValue,
  type StorageLike,
} from '../combat/reflexDuel';
import {
  createDefaultSettings,
  sanitizeSettings,
  SETTINGS_STORAGE_KEY,
  type AppSettings,
} from './settingsStore';

export const CURRENT_SAVE_SCHEMA_VERSION = 2;
export const UNIFIED_SAVE_STORAGE_KEY = 'uh.save.v1';
const SAVE_CODE_PREFIX = 'UH1-';
const IDB_NAME = 'ultimo_hitokiri_db';
const IDB_STORE = 'saves';
const IDB_KEY = 'main';

export interface GameSaveData {
  schemaVersion: number;
  updatedAtMs: number;
  progress: {
    completedJourneys: string[];
    completedStages: string[];
  };
  choices: Record<string, string>;
  records: {
    bestDuelReactionMs: number | null;
    fastestClearMs: number | null;
    totalCompletions: number;
  };
  settings: AppSettings;
}

export function createEmptySaveData(nowMs: number = Date.now()): GameSaveData {
  return {
    schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
    updatedAtMs: nowMs,
    progress: {
      completedJourneys: [],
      completedStages: [],
    },
    choices: {},
    records: {
      bestDuelReactionMs: null,
      fastestClearMs: null,
      totalCompletions: 0,
    },
    settings: createDefaultSettings(),
  };
}

export function hasSavedProgress(data: GameSaveData): boolean {
  return (
    data.progress.completedJourneys.length > 0 ||
    data.progress.completedStages.length > 0 ||
    Object.keys(data.choices).length > 0 ||
    data.records.totalCompletions > 0
  );
}

// Migra qualquer versão anterior do formato salvo para CURRENT_SAVE_SCHEMA_VERSION (v2).
export function migrateSaveData(raw: unknown): GameSaveData {
  const base = createEmptySaveData(0);
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;

  const updatedAtMs =
    typeof obj.updatedAtMs === 'number' && Number.isFinite(obj.updatedAtMs)
      ? obj.updatedAtMs
      : 0;

  // Progresso (compatível com v1 que só tinha completedStages ou boolean)
  const rawProgress = (obj.progress && typeof obj.progress === 'object'
    ? obj.progress
    : {}) as Record<string, unknown>;
  const completedJourneys = Array.isArray(rawProgress.completedJourneys)
    ? rawProgress.completedJourneys.filter((x): x is string => typeof x === 'string')
    : [];
  const completedStages = Array.isArray(rawProgress.completedStages)
    ? rawProgress.completedStages.filter((x): x is string => typeof x === 'string')
    : [];

  // Escolhas (v1 podia usar j1_sasaki sem prefixo escolhas.)
  const choices: Record<string, string> = {};
  if (obj.choices && typeof obj.choices === 'object') {
    for (const [k, v] of Object.entries(obj.choices as Record<string, unknown>)) {
      if (typeof v !== 'string') continue;
      const normalizedKey = k === 'j1_sasaki' ? SASAKI_CHOICE_STORAGE_KEY : k;
      choices[normalizedKey] = v;
    }
  }

  // Recordes (introduzidos na v2)
  const rawRecords = (obj.records && typeof obj.records === 'object'
    ? obj.records
    : {}) as Record<string, unknown>;
  const bestDuelReactionMs =
    typeof rawRecords.bestDuelReactionMs === 'number' &&
    Number.isFinite(rawRecords.bestDuelReactionMs) &&
    rawRecords.bestDuelReactionMs > 0
      ? Math.round(rawRecords.bestDuelReactionMs)
      : null;
  const fastestClearMs =
    typeof rawRecords.fastestClearMs === 'number' &&
    Number.isFinite(rawRecords.fastestClearMs) &&
    rawRecords.fastestClearMs > 0
      ? Math.round(rawRecords.fastestClearMs)
      : null;
  const totalCompletions =
    typeof rawRecords.totalCompletions === 'number' &&
    Number.isFinite(rawRecords.totalCompletions) &&
    rawRecords.totalCompletions >= 0
      ? Math.floor(rawRecords.totalCompletions)
      : completedStages.length > 0
        ? 1
        : 0;

  return {
    schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
    updatedAtMs,
    progress: {
      completedJourneys: Array.from(new Set(completedJourneys)),
      completedStages: Array.from(new Set(completedStages)),
    },
    choices,
    records: {
      bestDuelReactionMs,
      fastestClearMs,
      totalCompletions,
    },
    settings: sanitizeSettings(obj.settings),
  };
}

// Checksum FNV-1a de 32 bits em hexadecimal (8 caracteres) para verificação de integridade.
function fnv1aHex(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

function toBase64Url(utf8: string): string {
  const bytes = new TextEncoder().encode(utf8);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i] ?? 0);
  }
  const b64 = btoa(binary);
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(b64url: string): string {
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const full = padded + '='.repeat(padLen);
  const binary = atob(full);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

// Gera código curto em base64url com verificação de integridade para transferir progresso entre navegadores/app.
export function encodeSaveCode(data: GameSaveData): string {
  const json = JSON.stringify(migrateSaveData(data));
  const payload = toBase64Url(json);
  const checksum = fnv1aHex(payload);
  return `${SAVE_CODE_PREFIX}${payload}.${checksum}`;
}

export type DecodeSaveCodeResult =
  | { readonly ok: true; readonly data: GameSaveData; readonly message: string }
  | { readonly ok: false; readonly message: string };

export function decodeSaveCode(rawCode: string): DecodeSaveCodeResult {
  const trimmed = rawCode.trim();
  if (!trimmed) {
    return { ok: false, message: 'Cole um código de salvamento antes de restaurar.' };
  }
  if (!trimmed.startsWith(SAVE_CODE_PREFIX)) {
    return {
      ok: false,
      message: 'Código inválido: formato não reconhecido (deve começar com UH1-).',
    };
  }

  const body = trimmed.slice(SAVE_CODE_PREFIX.length);
  const dotIdx = body.lastIndexOf('.');
  if (dotIdx <= 0 || dotIdx === body.length - 1) {
    return { ok: false, message: 'Código inválido: falta a verificação de integridade.' };
  }

  const payload = body.slice(0, dotIdx);
  const checksum = body.slice(dotIdx + 1).toLowerCase();
  if (fnv1aHex(payload) !== checksum) {
    return {
      ok: false,
      message: 'Código corrompido ou incompleto: verifique se copiou tudo corretamente.',
    };
  }

  try {
    const json = fromBase64Url(payload);
    const parsed: unknown = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, message: 'Código inválido: conteúdo de salvamento vazio.' };
    }
    const migrated = migrateSaveData(parsed);
    migrated.updatedAtMs = Date.now();
    return {
      ok: true,
      data: migrated,
      message: 'Progresso e ajustes restaurados com sucesso!',
    };
  } catch {
    return { ok: false, message: 'Código inválido: não foi possível ler os dados.' };
  }
}

export interface AsyncSaveMirror {
  read(): Promise<GameSaveData | null>;
  write(data: GameSaveData): Promise<void>;
}

// Espelho em IndexedDB para sobreviver à limpeza de localStorage no Safari.
export function createIndexedDbMirror(): AsyncSaveMirror {
  const openDb = (): Promise<IDBDatabase | null> =>
    new Promise((resolve) => {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      try {
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });

  return {
    async read(): Promise<GameSaveData | null> {
      const db = await openDb();
      if (!db) return null;
      return new Promise((resolve) => {
        try {
          const tx = db.transaction(IDB_STORE, 'readonly');
          const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
          req.onsuccess = () => {
            resolve(req.result ? migrateSaveData(req.result) : null);
          };
          req.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      });
    },
    async write(data: GameSaveData): Promise<void> {
      const db = await openDb();
      if (!db) return;
      await new Promise<void>((resolve) => {
        try {
          const tx = db.transaction(IDB_STORE, 'readwrite');
          tx.objectStore(IDB_STORE).put(data, IDB_KEY);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
    },
  };
}

// Gerenciador central de salvamento: grava em localStorage + IndexedDB e escolhe a cópia mais recente.
export class SaveManager {
  private readonly storage: StorageLike | null;
  private readonly mirror: AsyncSaveMirror;
  private current: GameSaveData;

  constructor(storage?: StorageLike | null, mirror: AsyncSaveMirror = createIndexedDbMirror()) {
    this.storage = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    this.mirror = mirror;
    this.current = this.readFromLocalStorage();
  }

  get data(): GameSaveData {
    return this.current;
  }

  get hasProgress(): boolean {
    return hasSavedProgress(this.current);
  }

  // Carrega a cópia mais recente entre localStorage e IndexedDB e sincroniza ambas.
  async syncFromLatest(): Promise<GameSaveData> {
    const local = this.readFromLocalStorage();
    const remote = await this.mirror.read();

    if (remote && remote.updatedAtMs > local.updatedAtMs) {
      this.current = remote;
      this.writeToLocalStorage(remote);
    } else {
      this.current = local;
      if (local.updatedAtMs > 0) {
        await this.mirror.write(local);
      }
    }
    return this.current;
  }

  save(next: GameSaveData): void {
    const clean = migrateSaveData(next);
    clean.updatedAtMs = Date.now();
    this.current = clean;
    this.writeToLocalStorage(clean);
    void this.mirror.write(clean);
  }

  updateSettings(settings: AppSettings): void {
    this.save({ ...this.current, settings: sanitizeSettings(settings) });
  }

  recordVerticalSliceCompletion(
    choice: SasakiChoiceValue | null,
    clearMs: number,
    duelReactionMs: number | null,
  ): void {
    const next = migrateSaveData(this.current);
    if (!next.progress.completedStages.includes('j1_ponte_sasaki')) {
      next.progress.completedStages.push('j1_ponte_sasaki');
    }
    if (choice) {
      next.choices[SASAKI_CHOICE_STORAGE_KEY] = choice;
    }
    next.records.totalCompletions += 1;
    if (
      clearMs > 0 &&
      (next.records.fastestClearMs === null || clearMs < next.records.fastestClearMs)
    ) {
      next.records.fastestClearMs = Math.round(clearMs);
    }
    if (
      duelReactionMs !== null &&
      duelReactionMs > 0 &&
      (next.records.bestDuelReactionMs === null ||
        duelReactionMs < next.records.bestDuelReactionMs)
    ) {
      next.records.bestDuelReactionMs = Math.round(duelReactionMs);
    }
    this.save(next);
  }

  exportCode(): string {
    return encodeSaveCode(this.current);
  }

  importCode(code: string): DecodeSaveCodeResult {
    const res = decodeSaveCode(code);
    if (res.ok) {
      this.save(res.data);
    }
    return res;
  }

  private readFromLocalStorage(): GameSaveData {
    if (!this.storage) return createEmptySaveData(0);
    try {
      const raw = this.storage.getItem(UNIFIED_SAVE_STORAGE_KEY);
      if (raw) {
        return migrateSaveData(JSON.parse(raw));
      }

      // Migração transparente de dados pré-M1 (escolhas.j1_sasaki e uh.settings.v1)
      const migrated = createEmptySaveData(0);
      const legacyChoice = this.storage.getItem(SASAKI_CHOICE_STORAGE_KEY);
      if (legacyChoice === 'poupou' || legacyChoice === 'matou') {
        migrated.choices[SASAKI_CHOICE_STORAGE_KEY] = legacyChoice;
        migrated.updatedAtMs = 1;
      }
      const legacySettings = this.storage.getItem(SETTINGS_STORAGE_KEY);
      if (legacySettings) {
        migrated.settings = sanitizeSettings(JSON.parse(legacySettings));
        migrated.updatedAtMs = Math.max(migrated.updatedAtMs, 1);
      }
      return migrated;
    } catch {
      return createEmptySaveData(0);
    }
  }

  private writeToLocalStorage(data: GameSaveData): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(UNIFIED_SAVE_STORAGE_KEY, JSON.stringify(data));
      this.storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(data.settings));
      const choice = data.choices[SASAKI_CHOICE_STORAGE_KEY];
      if (choice === 'poupou' || choice === 'matou') {
        this.storage.setItem(SASAKI_CHOICE_STORAGE_KEY, choice);
      }
    } catch {
      // Ignora se o navegador estiver em modo privado sem quota
    }
  }
}
