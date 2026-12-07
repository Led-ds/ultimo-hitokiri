export type ReflexDuelPhase =
  | 'INTRO'
  | 'WAITING_FOR_SIGNAL'
  | 'SIGNAL_ACTIVE'
  | 'SHOWING_RESULT'
  | 'FINISHED';

export type ReflexDuelOutcome = 'player_won' | 'false_start';

export const REFLEX_DUEL_CONFIG = {
  introDurationMs: 2000, // instrução clara antes do duelo
  initialIgnoreMs: 500, // ignora toques vindos da luta/cartela anterior
  minWaitMs: 2000,
  maxWaitMs: 5000,
  maxReactionWindowMs: 1600,
  resultDisplayMs: 1000, // mostra tempo de reação em ms por 1 segundo
} as const;

export interface ReflexDuelStepResult {
  readonly signalJustTriggered: boolean;
  readonly resolvedNow: boolean;
  readonly outcome: ReflexDuelOutcome | null;
}

// Duelo de reflexo no meio da ponte contra o Capitão Sasaki.
// 100% independente de Canvas/DOM para testes determinísticos no Vitest.
export class ReflexDuel {
  phase: ReflexDuelPhase = 'INTRO';
  elapsedMs = 0;
  totalDuelElapsedMs = 0;
  signalDelayMs: number;
  reactionMs: number | null = null;
  outcome: ReflexDuelOutcome | null = null;
  falseStartByCut = false;
  ignoredInputsCount = 0;
  private resultElapsedMs = 0;

  constructor(randomFn: () => number = Math.random) {
    this.signalDelayMs = this.pickDelay(randomFn);
  }

  reset(randomFn: () => number = Math.random): void {
    this.phase = 'INTRO';
    this.elapsedMs = 0;
    this.totalDuelElapsedMs = 0;
    this.signalDelayMs = this.pickDelay(randomFn);
    this.reactionMs = null;
    this.outcome = null;
    this.falseStartByCut = false;
    this.ignoredInputsCount = 0;
    this.resultElapsedMs = 0;
  }

  // Avança o relógio do duelo.
  // `cutPressed`: apenas o botão Corte / J / clique esquerdo.
  // `otherInputPressed`: Guarda, Esquiva ou analógico — sempre ignorados (nunca queimam largada).
  update(
    dtMs: number,
    cutPressed: boolean,
    otherInputPressed = false,
  ): ReflexDuelStepResult {
    let signalJustTriggered = false;
    let resolvedNow = false;

    if (this.phase === 'FINISHED') {
      return { signalJustTriggered, resolvedNow, outcome: this.outcome };
    }

    this.totalDuelElapsedMs += dtMs;

    // Primeiros 500 ms do duelo ignoram qualquer toque residual da tela/luta anterior
    const inInitialGrace = this.totalDuelElapsedMs <= REFLEX_DUEL_CONFIG.initialIgnoreMs;
    if (otherInputPressed) {
      this.ignoredInputsCount += 1;
    }

    if (this.phase === 'INTRO') {
      if (cutPressed) {
        this.ignoredInputsCount += 1;
      }
      this.elapsedMs += dtMs;
      if (this.elapsedMs >= REFLEX_DUEL_CONFIG.introDurationMs) {
        this.phase = 'WAITING_FOR_SIGNAL';
        this.elapsedMs = 0;
      }
      return { signalJustTriggered, resolvedNow, outcome: this.outcome };
    }

    if (this.phase === 'WAITING_FOR_SIGNAL') {
      if (cutPressed) {
        if (inInitialGrace) {
          this.ignoredInputsCount += 1;
        } else {
          // Largada queimada exclusivamente com Corte antes do sinal vermelho
          this.outcome = 'false_start';
          this.falseStartByCut = true;
          this.reactionMs = Math.round(this.elapsedMs - this.signalDelayMs);
          this.phase = 'SHOWING_RESULT';
          this.resultElapsedMs = 0;
          resolvedNow = true;
          return { signalJustTriggered, resolvedNow, outcome: this.outcome };
        }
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
        this.falseStartByCut = false;
        this.reactionMs = Math.max(1, Math.round(this.elapsedMs));
        this.phase = 'SHOWING_RESULT';
        this.resultElapsedMs = 0;
        resolvedNow = true;
      } else if (this.elapsedMs >= REFLEX_DUEL_CONFIG.maxReactionWindowMs) {
        // Demorou demais: Sasaki toma a dianteira
        this.outcome = 'false_start';
        this.falseStartByCut = false;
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
