import { COMBAT_CONFIG } from '../combat/config';
import { PostureGauge } from '../combat/posture';
import type { SasakiAnimSnapshot, SasakiAnimState } from '../rendering/characterAnimator';

export type SasakiPhase = 1 | 2 | 3;

export const SASAKI_CONFIG = {
  maxHealth: 14, // equivalente a 14 golpes leves
  postureOnPerfectParry: 20, // mais resistente que o guarda (+25)
  finisherHealthFraction: 0.25, // golpe final cinematográfico tira 25% da vida (3,5)
  finisherHitstopFrames: 8,
  moveSpeedPxPerSec: 175,
  preferredDistancePx: 148,
  lungeTelegraphMs: 700,
  lungePhase3TelegraphMs: 550,
  lungeDurationMs: 280,
  lungeDistancePx: 480, // atravessa metade da tela (960 / 2)
  lungeDamage: 1,
  comboFirstTelegraphMs: 600,
  comboPhase3FirstTelegraphMs: 550,
  comboBetweenSlashesMs: 350,
  comboActiveMs: 110,
  comboRangePx: 118,
  comboDamage: 1,
  openGuardDurationMs: 1200, // guarda aberta por 1,2 s depois do 3º corte
  recoveryDurationMs: 480,
  staggerDurationMs: 320,
  attackCooldownMs: 680,
} as const;

export interface SasakiStepResult {
  readonly attackJustBecameActive: boolean;
  readonly activeAttackKind: 'lunge' | 'combo' | null;
  readonly enteredPhase: SasakiPhase | null;
  readonly shouldSummonGuards: boolean;
  readonly fellToKnees: boolean;
}

// Chefe Capitão Sasaki (3 fases, investida de meia tela, série de 3 cortes com guarda aberta,
// reforço único de 2 guardas na fase 3, golpe final cinematográfico e queda de joelhos sem morrer).
export class SasakiEntity {
  x: number;
  y: number;
  facing: 1 | -1 = -1;
  health: number = SASAKI_CONFIG.maxHealth;
  readonly posture = new PostureGauge();

  state: SasakiAnimState = 'DUEL_READY';
  stateElapsedMs = 0;
  stateDurationMs = 1000;
  comboStep: 1 | 2 | 3 = 1;
  lastAttackKind: 'lunge' | 'combo1' | 'combo2' | 'combo3' = 'lunge';
  attackHitApplied = false;

  private phase: SasakiPhase = 1;
  private hasSummonedPhase3Guards = false;
  private nextPattern: 'lunge' | 'combo' = 'lunge';
  private attackCooldownMs = 450;
  private lungeVelocityPxPerSec = 0;

  constructor(startX: number, startY: number) {
    this.x = startX;
    this.y = startY;
  }

  get currentPhase(): SasakiPhase {
    return this.phase;
  }

  get healthRatio(): number {
    return Math.max(0, this.health / SASAKI_CONFIG.maxHealth);
  }

  get isKneeling(): boolean {
    return this.state === 'KNEELING';
  }

  get isFinisherOpen(): boolean {
    return this.state === 'STUNNED';
  }

  get isAttackActive(): boolean {
    return this.state === 'LUNGE_ACTIVE' || this.state === 'COMBO_ACTIVE';
  }

  get telegraphProgress(): number {
    if (this.state !== 'LUNGE_TELEGRAPH' && this.state !== 'COMBO_TELEGRAPH') {
      return 0;
    }
    return Math.max(0, Math.min(1, this.stateElapsedMs / Math.max(1, this.stateDurationMs)));
  }

  get animSnapshot(): SasakiAnimSnapshot {
    return {
      state: this.state,
      stateElapsedMs: this.stateElapsedMs,
      stateDurationMs: this.stateDurationMs,
      comboStep: this.comboStep,
      lastAttackKind: this.lastAttackKind,
    };
  }

  reset(x: number, y: number): void {
    this.x = x;
    this.y = y;
    this.facing = -1;
    this.health = SASAKI_CONFIG.maxHealth;
    this.posture.reset();
    this.state = 'DUEL_READY';
    this.stateElapsedMs = 0;
    this.stateDurationMs = 1000;
    this.comboStep = 1;
    this.lastAttackKind = 'lunge';
    this.attackHitApplied = false;
    this.phase = 1;
    this.hasSummonedPhase3Guards = false;
    this.nextPattern = 'lunge';
    this.attackCooldownMs = 450;
    this.lungeVelocityPxPerSec = 0;
  }

  // Inicia a luta após o duelo de reflexo.
  // Se o jogador venceu o duelo, Sasaki começa com 50% de postura; se queimou a largada, Sasaki ataca primeiro.
  startFightFromDuel(outcome: 'player_won' | 'false_start'): void {
    if (outcome === 'player_won') {
      this.posture.add(COMBAT_CONFIG.posture.max * 0.5);
      this.transitionTo('STAGGER', 420);
      this.attackCooldownMs = 550;
    } else {
      // Largada queimada: Sasaki parte imediatamente para a investida
      this.nextPattern = 'lunge';
      this.startLungeTelegraph(420);
    }
  }

  update(dtMs: number, targetX: number, minX: number, maxX: number): SasakiStepResult {
    let attackJustBecameActive = false;
    let activeAttackKind: 'lunge' | 'combo' | null = null;
    let enteredPhase: SasakiPhase | null = null;
    let shouldSummonGuards = false;
    const fellToKnees = false;

    if (this.state === 'DUEL_READY' || this.state === 'KNEELING') {
      this.stateElapsedMs += dtMs;
      return {
        attackJustBecameActive,
        activeAttackKind,
        enteredPhase,
        shouldSummonGuards,
        fellToKnees,
      };
    }

    // Verifica mudança de fase pela vida atual
    const targetPhase = this.computePhaseFromHealth();
    if (targetPhase > this.phase) {
      this.phase = targetPhase;
      enteredPhase = targetPhase;
      if (targetPhase === 2) {
        this.nextPattern = 'combo';
      } else if (targetPhase === 3 && !this.hasSummonedPhase3Guards) {
        this.hasSummonedPhase3Guards = true;
        shouldSummonGuards = true;
      }
    }

    this.stateElapsedMs += dtMs;
    if (this.attackCooldownMs > 0) {
      this.attackCooldownMs = Math.max(0, this.attackCooldownMs - dtMs);
    }

    const postureCanRecover =
      this.state !== 'STUNNED' && this.state !== 'STAGGER' && this.state !== 'OPEN_GUARD';
    if (postureCanRecover) {
      this.posture.update(dtMs);
    }

    const dx = targetX - this.x;
    const dist = Math.abs(dx);
    const dtSec = dtMs / 1000;

    switch (this.state) {
      case 'STUNNED': {
        if (this.stateElapsedMs >= COMBAT_CONFIG.posture.stunDurationMs) {
          this.posture.reset();
          this.transitionTo('IDLE', 300);
        }
        break;
      }

      case 'STAGGER': {
        if (this.stateElapsedMs >= this.stateDurationMs) {
          this.transitionTo('IDLE', 260);
        }
        break;
      }

      case 'OPEN_GUARD': {
        // Guarda aberta por 1,2 s após o 3º corte
        if (this.stateElapsedMs >= SASAKI_CONFIG.openGuardDurationMs) {
          this.attackCooldownMs = 420;
          this.transitionTo('IDLE', 240);
        }
        break;
      }

      case 'RECOVERY': {
        if (this.stateElapsedMs >= this.stateDurationMs) {
          this.transitionTo('IDLE', 220);
        }
        break;
      }

      case 'LUNGE_TELEGRAPH': {
        if (dx !== 0) this.facing = dx > 0 ? 1 : -1;
        if (this.stateElapsedMs >= this.stateDurationMs) {
          this.attackHitApplied = false;
          this.lastAttackKind = 'lunge';
          this.lungeVelocityPxPerSec =
            (SASAKI_CONFIG.lungeDistancePx / (SASAKI_CONFIG.lungeDurationMs / 1000)) * this.facing;
          this.transitionTo('LUNGE_ACTIVE', SASAKI_CONFIG.lungeDurationMs);
          attackJustBecameActive = true;
          activeAttackKind = 'lunge';
        }
        break;
      }

      case 'LUNGE_ACTIVE': {
        this.x += this.lungeVelocityPxPerSec * dtSec;
        if (this.stateElapsedMs >= this.stateDurationMs) {
          this.attackCooldownMs = this.phase === 3 ? 520 : SASAKI_CONFIG.attackCooldownMs;
          this.transitionTo('RECOVERY', SASAKI_CONFIG.recoveryDurationMs);
        }
        break;
      }

      case 'COMBO_TELEGRAPH': {
        if (dx !== 0) this.facing = dx > 0 ? 1 : -1;
        if (this.stateElapsedMs >= this.stateDurationMs) {
          this.attackHitApplied = false;
          this.lastAttackKind =
            this.comboStep === 1 ? 'combo1' : this.comboStep === 2 ? 'combo2' : 'combo3';
          this.transitionTo('COMBO_ACTIVE', SASAKI_CONFIG.comboActiveMs);
          attackJustBecameActive = true;
          activeAttackKind = 'combo';
        }
        break;
      }

      case 'COMBO_ACTIVE': {
        // Pequeno passo à frente em cada corte da série
        this.x += this.facing * 95 * dtSec;
        if (this.stateElapsedMs >= this.stateDurationMs) {
          if (this.comboStep < 3) {
            this.comboStep = (this.comboStep + 1) as 2 | 3;
            this.transitionTo('COMBO_TELEGRAPH', SASAKI_CONFIG.comboBetweenSlashesMs);
          } else {
            // Depois do terceiro corte, guarda aberta por 1,2 s!
            this.transitionTo('OPEN_GUARD', SASAKI_CONFIG.openGuardDurationMs);
          }
        }
        break;
      }

      case 'IDLE':
      case 'APPROACH':
      case 'RETREAT': {
        if (dx !== 0) this.facing = dx > 0 ? 1 : -1;

        const wantsLunge = this.phase === 1 || this.nextPattern === 'lunge';
        const desiredDist = wantsLunge ? 280 : SASAKI_CONFIG.comboRangePx - 14;

        if (this.attackCooldownMs <= 0) {
          if (wantsLunge && dist <= 460) {
            const teleMs =
              this.phase === 3
                ? SASAKI_CONFIG.lungePhase3TelegraphMs
                : SASAKI_CONFIG.lungeTelegraphMs;
            this.startLungeTelegraph(teleMs);
            if (this.phase >= 2) this.nextPattern = 'combo';
            break;
          }
          if (!wantsLunge && dist <= SASAKI_CONFIG.comboRangePx + 18) {
            const teleMs =
              this.phase === 3
                ? SASAKI_CONFIG.comboPhase3FirstTelegraphMs
                : SASAKI_CONFIG.comboFirstTelegraphMs;
            this.comboStep = 1;
            this.transitionTo('COMBO_TELEGRAPH', teleMs);
            this.nextPattern = 'lunge';
            break;
          }
        }

        // Movimentação firme até a distância ideal do próximo ataque
        if (dist > desiredDist + 16) {
          this.state = 'APPROACH';
          this.x += this.facing * SASAKI_CONFIG.moveSpeedPxPerSec * dtSec;
        } else if (dist < 76) {
          this.state = 'RETREAT';
          this.x -= this.facing * SASAKI_CONFIG.moveSpeedPxPerSec * 0.72 * dtSec;
        } else {
          this.state = 'IDLE';
        }
        break;
      }
    }

    this.x = Math.max(minX, Math.min(maxX, this.x));

    return {
      attackJustBecameActive,
      activeAttackKind,
      enteredPhase,
      shouldSummonGuards,
      fellToKnees,
    };
  }

  // Aplica dano recebido de Ren. Quando a vida chega a 0, Sasaki cai de joelhos (não morre na luta).
  receiveHit(
    damage: number,
    postureDamage: number,
    isFinisher = false,
  ): {
    postureBroken: boolean;
    fellToKnees: boolean;
    enteredPhase: SasakiPhase | null;
    shouldSummonGuards: boolean;
  } {
    if (this.state === 'KNEELING') {
      return {
        postureBroken: false,
        fellToKnees: false,
        enteredPhase: null,
        shouldSummonGuards: false,
      };
    }

    const appliedDamage = isFinisher
      ? SASAKI_CONFIG.maxHealth * SASAKI_CONFIG.finisherHealthFraction
      : damage;

    this.health = Math.max(0, this.health - appliedDamage);

    if (this.health <= 0) {
      this.transitionTo('KNEELING', 1000);
      return {
        postureBroken: false,
        fellToKnees: true,
        enteredPhase: null,
        shouldSummonGuards: false,
      };
    }

    let enteredPhase: SasakiPhase | null = null;
    let shouldSummonGuards = false;
    const targetPhase = this.computePhaseFromHealth();
    if (targetPhase > this.phase) {
      this.phase = targetPhase;
      enteredPhase = targetPhase;
      if (targetPhase === 2) {
        this.nextPattern = 'combo';
      } else if (targetPhase === 3 && !this.hasSummonedPhase3Guards) {
        this.hasSummonedPhase3Guards = true;
        shouldSummonGuards = true;
      }
    }

    if (isFinisher) {
      this.posture.reset();
      this.transitionTo('STAGGER', 480);
      return {
        postureBroken: false,
        fellToKnees: false,
        enteredPhase,
        shouldSummonGuards,
      };
    }

    const postureBroken = this.posture.add(postureDamage);
    if (postureBroken) {
      this.transitionTo('STUNNED', COMBAT_CONFIG.posture.stunDurationMs);
    } else if (this.state === 'OPEN_GUARD') {
      // Continua com guarda aberta para Ren punir, sem cancelar a janela de 1,2 s
    } else if (this.state !== 'LUNGE_ACTIVE' && this.state !== 'COMBO_ACTIVE') {
      this.transitionTo('STAGGER', SASAKI_CONFIG.staggerDurationMs);
    }

    return {
      postureBroken,
      fellToKnees: false,
      enteredPhase,
      shouldSummonGuards,
    };
  }

  // Chamado quando Ren executa um aparo perfeito contra Sasaki (+20 de postura).
  onParried(): { postureBroken: boolean } {
    const postureBroken = this.posture.add(SASAKI_CONFIG.postureOnPerfectParry);
    if (postureBroken) {
      this.transitionTo('STUNNED', COMBAT_CONFIG.posture.stunDurationMs);
    } else {
      this.transitionTo('STAGGER', SASAKI_CONFIG.staggerDurationMs);
    }
    return { postureBroken };
  }

  private startLungeTelegraph(durationMs: number): void {
    this.transitionTo('LUNGE_TELEGRAPH', durationMs);
  }

  private computePhaseFromHealth(): SasakiPhase {
    const ratio = this.health / SASAKI_CONFIG.maxHealth;
    if (ratio < 0.35) return 3;
    if (ratio <= 0.6) return 2;
    return 1;
  }

  private transitionTo(next: SasakiAnimState, durationMs: number): void {
    this.state = next;
    this.stateElapsedMs = 0;
    this.stateDurationMs = durationMs;
  }
}
