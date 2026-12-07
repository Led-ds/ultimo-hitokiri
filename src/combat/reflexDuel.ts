export type ReflexDuelPhase =
  | 'WAITING_FOR_SIGNAL'
  | 'SIGNAL_ACTIVE'
  | 'SHOWING_RESULT'
  | 'FINISHED';

export type ReflexDuelOutcome = 'player_won' | 'false_start';

export const REFLEX_DUEL_CONFIG = {
  minWaitMs: 2000,
  maxWaitMs: 5000,
  maxReactionWindowMs: 1600, // se o jogador demorar demais após o sinal, Sasaki toma a iniciativa
  resultDisplayMs: 1000, // mostra o tempo de reação em ms por 1 segundo
} as const;

export interface ReflexDuelStepResult {
  readonly signalJustTriggered: boolean;
  readonly resolvedNow: boolean;
  readonly outcome: ReflexDuelOutcome | null;
}

// Duelo de reflexo no meio da ponte contra o Capitão Sasaki.
// 100% independente de Canvas/DOM para testes determinísticos no Vitest.
export class ReflexDuel {
  phase: ReflexDuelPhase = 'WAITING_FOR_SIGNAL';
  elapsedMs = 0;
  signalDelayMs: number;
  reactionMs: number | null = null;
  outcome: ReflexDuelOutcome | null = null;
  private resultElapsedMs = 0;

  constructor(randomFn: () => number = Math.random) {
    this.signalDelayMs = this.pickDelay(randomFn);
  }

  reset(randomFn: () => number = Math.random): void {
    this.phase = 'WAITING_FOR_SIGNAL';
    this.elapsedMs = 0;
    this.signalDelayMs = this.pickDelay(randomFn);
    this.reactionMs = null;
    this.outcome = null;
    this.resultElapsedMs = 0;
  }

  // Avança o relógio do duelo. `cutPressed` deve ser true no exato instante em que o jogador toca Corte/J.
  update(dtMs: number, cutPressed: boolean): ReflexDuelStepResult {
    let signalJustTriggered = false;
    let resolvedNow = false;

    if (this.phase === 'FINISHED') {
      return { signalJustTriggered, resolvedNow, outcome: this.outcome };
    }

    if (this.phase === 'WAITING_FOR_SIGNAL') {
      if (cutPressed) {
        // Largada queimada: jogador cortou antes do lampejo vermelho
        this.outcome = 'false_start';
        this.reactionMs = Math.round(this.elapsedMs - this.signalDelayMs); // negativo indica antecipação
        this.phase = 'SHOWING_RESULT';
        this.resultElapsedMs = 0;
        resolvedNow = true;
        return { signalJustTriggered, resolvedNow, outcome: this.outcome };
      }

      this.elapsedMs += dtMs;
      if (this.elapsedMs >= this.signalDelayMs) {
        this.phase = 'SIGNAL_ACTIVE';
        this.elapsedMs = 0;
        signalJustTriggered = true;
      }
      return { signalJustTriggered, resolvedNow, outcome: this.outcome };
    }

    if (this.phase === 'SIGNAL_ACTIVE') {
      this.elapsedMs += dtMs;
      if (cutPressed) {
        this.outcome = 'player_won';
        this.reactionMs = Math.max(1, Math.round(this.elapsedMs));
        this.phase = 'SHOWING_RESULT';
        this.resultElapsedMs = 0;
        resolvedNow = true;
      } else if (this.elapsedMs >= REFLEX_DUEL_CONFIG.maxReactionWindowMs) {
        // Demorou demais: Sasaki toma a dianteira
        this.outcome = 'false_start';
        this.reactionMs = Math.round(this.elapsedMs);
        this.phase = 'SHOWING_RESULT';
        this.resultElapsedMs = 0;
        resolvedNow = true;
      }
      return { signalJustTriggered, resolvedNow, outcome: this.outcome };
    }

    if (this.phase === 'SHOWING_RESULT') {
      this.resultElapsedMs += dtMs;
      if (this.resultElapsedMs >= REFLEX_DUEL_CONFIG.resultDisplayMs) {
        this.phase = 'FINISHED';
      }
    }

    return { signalJustTriggered, resolvedNow, outcome: this.outcome };
  }

  private pickDelay(randomFn: () => number): number {
    const r = Math.max(0, Math.min(1, randomFn()));
    return (
      REFLEX_DUEL_CONFIG.minWaitMs +
      r * (REFLEX_DUEL_CONFIG.maxWaitMs - REFLEX_DUEL_CONFIG.minWaitMs)
    );
  }
}

// --- Persistência da escolha da Jornada 1 (Capitão Sasaki) ---
export const SASAKI_CHOICE_STORAGE_KEY = 'escolhas.j1_sasaki';
export type SasakiChoiceValue = 'poupou' | 'matou';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function saveSasakiChoice(
  choice: SasakiChoiceValue,
  storage?: StorageLike | null,
): boolean {
  const target = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!target) return false;
  try {
    target.setItem(SASAKI_CHOICE_STORAGE_KEY, choice);
    return true;
  } catch {
    return false;
  }
}

export function loadSasakiChoice(storage?: StorageLike | null): SasakiChoiceValue | null {
  const target = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!target) return null;
  try {
    const val = target.getItem(SASAKI_CHOICE_STORAGE_KEY);
    if (val === 'poupou' || val === 'matou') return val;
    return null;
  } catch {
    return null;
  }
}
