import { COMBAT_CONFIG } from '../combat/config';
import {
  evaluateParryTiming,
  type ParryTimingFeedback,
} from '../combat/parryEvaluator';

export type DummyPhase = 'IDLE' | 'TELEGRAPH' | 'FAKE_IMPACT';

export interface DummyDamagePopup {
  readonly amount: number;
  readonly label: string;
  remainingMs: number;
}

// Boneco de treino: não ataca de verdade, exibe o dano de cada golpe recebido e
// dispara um ataque falso periódico com aviso de 600 ms para calibrar o tempo de aparo.
export class TrainingDummyEntity {
  readonly x: number;
  readonly y: number;

  phase: DummyPhase = 'IDLE';
  private phaseElapsedMs = 0;
  private impactElapsedMs = 0;
  private cycleEvaluated = false;

  // Feedback visual recente
  lastDamagePopup: DummyDamagePopup | null = null;
  lastParryFeedback: (ParryTimingFeedback & { remainingMs: number }) | null = null;
  hitShakeMs = 0;

  constructor(x = 165, floorY = COMBAT_CONFIG.world.floorY) {
    this.x = x;
    this.y = floorY;
  }

  get telegraphProgress(): number {
    if (this.phase !== 'TELEGRAPH') return 0;
    return Math.min(1, this.phaseElapsedMs / COMBAT_CONFIG.dummy.telegraphMs);
  }

  // Tempo (ms) em relação ao instante exato do impacto falso:
  // negativo durante o aviso (antes do impacto), positivo após o impacto.
  get currentDeltaToImpactMs(): number | null {
    if (this.phase === 'TELEGRAPH') {
      return this.phaseElapsedMs - COMBAT_CONFIG.dummy.telegraphMs;
    }
    if (this.phase === 'FAKE_IMPACT') {
      return this.impactElapsedMs;
    }
    if (this.phase === 'IDLE' && this.phaseElapsedMs <= 350 && this.impactElapsedMs > 0) {
      return this.impactElapsedMs + this.phaseElapsedMs;
    }
    return null;
  }

  update(dtMs: number): void {
    this.phaseElapsedMs += dtMs;

    if (this.hitShakeMs > 0) {
      this.hitShakeMs = Math.max(0, this.hitShakeMs - dtMs);
    }
    if (this.lastDamagePopup) {
      this.lastDamagePopup.remainingMs -= dtMs;
      if (this.lastDamagePopup.remainingMs <= 0) {
        this.lastDamagePopup = null;
      }
    }
    if (this.lastParryFeedback) {
      this.lastParryFeedback.remainingMs -= dtMs;
      if (this.lastParryFeedback.remainingMs <= 0) {
        this.lastParryFeedback = null;
      }
    }

    switch (this.phase) {
      case 'IDLE': {
        if (this.phaseElapsedMs >= COMBAT_CONFIG.dummy.fakeAttackIntervalMs) {
          this.phase = 'TELEGRAPH';
          this.phaseElapsedMs = 0;
          this.impactElapsedMs = 0;
          this.cycleEvaluated = false;
        }
        break;
      }
      case 'TELEGRAPH': {
        if (this.phaseElapsedMs >= COMBAT_CONFIG.dummy.telegraphMs) {
          this.phase = 'FAKE_IMPACT';
          this.phaseElapsedMs = 0;
          this.impactElapsedMs = 0;
        }
        break;
      }
      case 'FAKE_IMPACT': {
        this.impactElapsedMs += dtMs;
        if (this.phaseElapsedMs >= COMBAT_CONFIG.dummy.activeMs) {
          this.phase = 'IDLE';
          this.phaseElapsedMs = 0;
        }
        break;
      }
    }
  }

  // Registra um golpe de Ren no boneco e mostra o dano causado.
  receiveHit(damage: number, attackKind: 'leve' | 'pesado'): void {
    this.hitShakeMs = 160;
    this.lastDamagePopup = {
      amount: damage,
      label: `-${damage} (${attackKind})`,
      remainingMs: 1100,
    };
  }

  // Avalia uma tentativa de aparo de Ren quando perto do boneco durante o ciclo de ataque falso.
  tryEvaluateParry(parryWindowMs: number): ParryTimingFeedback | null {
    if (this.cycleEvaluated) return null;
    const delta = this.currentDeltaToImpactMs;
    if (delta === null) return null;

    const feedback = evaluateParryTiming(delta, parryWindowMs);
    this.cycleEvaluated = true;
    this.lastParryFeedback = {
      ...feedback,
      remainingMs: 1400,
    };
    return feedback;
  }
}
