import { COMBAT_CONFIG } from '../combat/config';
import type { BufferedAction, CombatInputFrame, RawInputState } from './types';

// Processador puro (sem DOM) que unifica teclado + toque, distingue toque (ataque leve)
// de segurar 300 ms (ataque pesado) e mantém buffer de comandos de 100 ms.
export class InputProcessor {
  private readonly heavyHoldMs: number;
  private readonly inputBufferMs: number;

  private prevAttackHeld = false;
  private prevGuardHeld = false;
  private prevDodgeHeld = false;

  private attackHoldMs = 0;
  private heavyTriggeredForCurrentHold = false;

  // Tempo restante (ms) de cada ação no buffer de tolerância de comando
  private readonly bufferRemainingMs: Record<BufferedAction, number> = {
    lightAttack: 0,
    heavyAttack: 0,
    guard: 0,
    dodge: 0,
  };

  constructor(
    heavyHoldMs: number = COMBAT_CONFIG.controls.heavyHoldMs,
    inputBufferMs: number = COMBAT_CONFIG.controls.inputBufferMs,
  ) {
    this.heavyHoldMs = heavyHoldMs;
    this.inputBufferMs = inputBufferMs;
  }

  // Avança um passo fixo e gera o quadro unificado de entrada.
  step(dtMs: number, raw: RawInputState): CombatInputFrame {
    // Decai tempos do buffer
    (Object.keys(this.bufferRemainingMs) as BufferedAction[]).forEach((key) => {
      if (this.bufferRemainingMs[key] > 0) {
        this.bufferRemainingMs[key] = Math.max(0, this.bufferRemainingMs[key] - dtMs);
      }
    });

    // --- Botão Corte (toque = leve, segurar 300 ms = pesado) ---
    if (raw.attackHeld) {
      if (!this.prevAttackHeld) {
        this.attackHoldMs = 0;
        this.heavyTriggeredForCurrentHold = false;
      } else if (!this.heavyTriggeredForCurrentHold) {
        this.attackHoldMs += dtMs;
        if (this.attackHoldMs >= this.heavyHoldMs) {
          this.heavyTriggeredForCurrentHold = true;
          this.bufferRemainingMs.heavyAttack = this.inputBufferMs;
        }
      }
    } else if (this.prevAttackHeld) {
      // Soltou antes de completar 300 ms -> golpe leve
      if (!this.heavyTriggeredForCurrentHold) {
        this.bufferRemainingMs.lightAttack = this.inputBufferMs;
      }
      this.attackHoldMs = 0;
      this.heavyTriggeredForCurrentHold = false;
    }

    // --- Botão Guarda (borda de descida = tentativa de aparo; mantido = defesa) ---
    if (raw.guardHeld && !this.prevGuardHeld) {
      this.bufferRemainingMs.guard = this.inputBufferMs;
    }

    // --- Botão Esquiva (borda de descida = esquiva) ---
    if (raw.dodgeHeld && !this.prevDodgeHeld) {
      this.bufferRemainingMs.dodge = this.inputBufferMs;
    }

    this.prevAttackHeld = raw.attackHeld;
    this.prevGuardHeld = raw.guardHeld;
    this.prevDodgeHeld = raw.dodgeHeld;

    const clampedMoveX = Math.max(-1, Math.min(1, raw.moveX));
    const holdProgress =
      raw.attackHeld && !this.heavyTriggeredForCurrentHold
        ? Math.min(1, this.attackHoldMs / this.heavyHoldMs)
        : 0;

    return {
      moveX: clampedMoveX,
      lightAttackPressed: this.bufferRemainingMs.lightAttack > 0,
      heavyAttackPressed: this.bufferRemainingMs.heavyAttack > 0,
      guardPressed: this.bufferRemainingMs.guard > 0,
      guardHeld: raw.guardHeld,
      dodgePressed: this.bufferRemainingMs.dodge > 0,
      attackHoldProgress: holdProgress,
    };
  }

  // Consome uma ação do buffer quando a máquina de estados a executa, evitando repetição.
  consume(action: BufferedAction): void {
    this.bufferRemainingMs[action] = 0;
  }

  reset(): void {
    this.prevAttackHeld = false;
    this.prevGuardHeld = false;
    this.prevDodgeHeld = false;
    this.attackHoldMs = 0;
    this.heavyTriggeredForCurrentHold = false;
    this.bufferRemainingMs.lightAttack = 0;
    this.bufferRemainingMs.heavyAttack = 0;
    this.bufferRemainingMs.guard = 0;
    this.bufferRemainingMs.dodge = 0;
  }
}

// Combina entrada de teclado e toque num único estado bruto.
export function mergeRawInputs(keyboard: RawInputState, touch: RawInputState): RawInputState {
  const moveX = Math.abs(keyboard.moveX) > 0.01 ? keyboard.moveX : touch.moveX;
  return {
    moveX,
    attackHeld: keyboard.attackHeld || touch.attackHeld,
    guardHeld: keyboard.guardHeld || touch.guardHeld,
    dodgeHeld: keyboard.dodgeHeld || touch.dodgeHeld,
  };
}
