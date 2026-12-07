import { COMBAT_CONFIG } from '../combat/config';
import { PostureGauge } from '../combat/posture';

export type GuardState =
  | 'APPROACH'
  | 'SPACING'
  | 'GUARDING'
  | 'TELEGRAPH'
  | 'ATTACK_ACTIVE'
  | 'RECOVERY'
  | 'RETREAT'
  | 'STAGGER'
  | 'STUNNED'
  | 'DEAD';

export interface GuardAttackEvent {
  readonly attackId: number;
  readonly damage: number;
  readonly postureDamage: number;
  readonly breaksGuard: boolean;
  readonly rangePx: number;
  readonly comboStep: 1 | 2;
}

export interface GuardHitResult {
  readonly outcome: 'hit' | 'guarded' | 'guard_broken' | 'finisher' | 'ignored';
  readonly damageTaken: number;
  readonly postureAdded: number;
  readonly postureBroken: boolean;
  readonly killed: boolean;
}

// Guarda inimigo padrão do laboratório (sem dependência de Canvas/DOM).
export class GuardEntity {
  state: GuardState = 'APPROACH';
  stateElapsedMs = 0;

  x: number;
  readonly y: number;
  readonly spawnX: number;
  facing: 1 | -1 = -1;

  health: number = COMBAT_CONFIG.guard.maxHealth;
  readonly posture = new PostureGauge();

  // Controle de ataques e combo de 2 golpes
  private attackCooldownMs = 500;
  private attackSequenceId = 0;
  private comboStep: 1 | 2 = 1;
  private plannedComboTwo = false;
  private consecutiveHitsTaken = 0;

  // Gerador determinístico opcional para testes previsíveis
  private readonly rng: () => number;

  constructor(
    spawnX = 680,
    floorY = COMBAT_CONFIG.world.floorY,
    rng: () => number = Math.random,
  ) {
    this.spawnX = spawnX;
    this.x = spawnX;
    this.y = floorY;
    this.rng = rng;
  }

  get currentComboStep(): 1 | 2 {
    return this.comboStep;
  }

  get currentTelegraphDurationMs(): number {
    return this.comboStep === 2
      ? COMBAT_CONFIG.guard.comboSecondTelegraphMs
      : COMBAT_CONFIG.guard.telegraphMs;
  }

  // Progresso (0 a 1) do aviso de ataque para o desenho da pose e brilho vermelho.
  get telegraphProgress(): number {
    if (this.state !== 'TELEGRAPH') return 0;
    return Math.min(1, this.stateElapsedMs / this.currentTelegraphDurationMs);
  }

  get isFinisherOpen(): boolean {
    return this.state === 'STUNNED';
  }

  get respawnRemainingMs(): number {
    if (this.state !== 'DEAD') return 0;
    return Math.max(0, COMBAT_CONFIG.guard.respawnDelayMs - this.stateElapsedMs);
  }

  // Retorna o ataque ativo caso o guarda esteja na janela de golpe.
  getActiveAttack(): GuardAttackEvent | null {
    if (this.state !== 'ATTACK_ACTIVE') return null;
    return {
      attackId: this.attackSequenceId,
      damage: COMBAT_CONFIG.guard.damage,
      postureDamage: COMBAT_CONFIG.posture.onLightHit,
      breaksGuard: false,
      rangePx: COMBAT_CONFIG.guard.attackRangePx,
      comboStep: this.comboStep,
    };
  }

  // Limites horizontais ativos (padrão = laboratório M0; personalizável na ponte do M0.1)
  private moveMinX: number = COMBAT_CONFIG.world.leftWallX + 80;
  private moveMaxX: number = COMBAT_CONFIG.world.rightWallX;

  update(
    dtMs: number,
    targetX: number,
    targetAlive: boolean,
    bounds?: { readonly minX: number; readonly maxX: number },
    autoRespawn = true,
  ): void {
    this.moveMinX = bounds?.minX ?? COMBAT_CONFIG.world.leftWallX + 80;
    this.moveMaxX = bounds?.maxX ?? COMBAT_CONFIG.world.rightWallX;
    this.stateElapsedMs += dtMs;

    if (this.attackCooldownMs > 0) {
      this.attackCooldownMs = Math.max(0, this.attackCooldownMs - dtMs);
    }

    if (this.state === 'DEAD') {
      if (autoRespawn && this.stateElapsedMs >= COMBAT_CONFIG.guard.respawnDelayMs) {
        this.respawn();
      }
      return;
    }

    if (this.state !== 'STUNNED') {
      this.posture.update(dtMs);
    }

    const dx = targetX - this.x;
    const dist = Math.abs(dx);
    const dirToTarget: 1 | -1 = dx >= 0 ? 1 : -1;

    switch (this.state) {
      case 'STUNNED': {
        if (this.stateElapsedMs >= COMBAT_CONFIG.posture.stunDurationMs) {
          this.posture.reset();
          this.enterState('SPACING');
        }
        break;
      }

      case 'STAGGER': {
        if (this.stateElapsedMs >= 320) {
          if (this.posture.current > COMBAT_CONFIG.guard.retreatPostureThreshold) {
            this.enterState('RETREAT');
          } else {
            this.enterState('SPACING');
          }
        }
        break;
      }

      case 'RETREAT': {
        this.facing = dirToTarget;
        const retreatDir = -dirToTarget;
        this.moveHorizontal(retreatDir * COMBAT_CONFIG.guard.moveSpeedPxPerSec * 0.95, dtMs);
        if (
          this.stateElapsedMs >= COMBAT_CONFIG.guard.retreatDurationMs ||
          this.posture.current <= COMBAT_CONFIG.guard.retreatPostureThreshold * 0.6
        ) {
          this.enterState('SPACING');
        }
        break;
      }

      case 'GUARDING': {
        this.facing = dirToTarget;
        if (this.stateElapsedMs >= 650) {
          this.consecutiveHitsTaken = 0;
          if (this.posture.current > COMBAT_CONFIG.guard.retreatPostureThreshold) {
            this.enterState('RETREAT');
          } else {
            this.enterState('SPACING');
          }
        }
        break;
      }

      case 'TELEGRAPH': {
        if (this.stateElapsedMs >= this.currentTelegraphDurationMs) {
          this.attackSequenceId += 1;
          this.enterState('ATTACK_ACTIVE');
        }
        break;
      }

      case 'ATTACK_ACTIVE': {
        // Pequeno passo à frente no golpe
        this.moveHorizontal(this.facing * 90, dtMs);
        if (this.stateElapsedMs >= COMBAT_CONFIG.guard.activeMs) {
          if (this.comboStep === 1 && this.plannedComboTwo && targetAlive) {
            this.comboStep = 2;
            this.facing = dirToTarget;
            this.enterState('TELEGRAPH');
          } else {
            this.comboStep = 1;
            this.plannedComboTwo = false;
            this.attackCooldownMs = COMBAT_CONFIG.guard.attackCooldownMs;
            this.enterState('RECOVERY');
          }
        }
        break;
      }

      case 'RECOVERY': {
        if (this.stateElapsedMs >= COMBAT_CONFIG.guard.recoveryMs) {
          if (this.posture.current > COMBAT_CONFIG.guard.retreatPostureThreshold) {
            this.enterState('RETREAT');
          } else {
            this.enterState('SPACING');
          }
        }
        break;
      }

      case 'APPROACH':
      case 'SPACING': {
        this.facing = dirToTarget;
        if (!targetAlive) {
          this.enterState('SPACING');
          break;
        }

        // Recua quando a postura passa de 70
        if (this.posture.current > COMBAT_CONFIG.guard.retreatPostureThreshold) {
          this.enterState('RETREAT');
          break;
        }

        const preferred = COMBAT_CONFIG.guard.preferredDistancePx;
        if (dist > preferred + 18) {
          this.state = 'APPROACH';
          this.moveHorizontal(dirToTarget * COMBAT_CONFIG.guard.moveSpeedPxPerSec, dtMs);
        } else if (dist < preferred - 26) {
          this.state = 'SPACING';
          this.moveHorizontal(-dirToTarget * COMBAT_CONFIG.guard.moveSpeedPxPerSec * 0.65, dtMs);
        } else {
          this.state = 'SPACING';
        }

        // Inicia ataque com aviso de 600 ms quando dentro do alcance
        if (dist <= COMBAT_CONFIG.guard.attackRangePx + 12 && this.attackCooldownMs <= 0) {
          this.comboStep = 1;
          this.plannedComboTwo = this.rng() < COMBAT_CONFIG.guard.comboChance;
          this.facing = dirToTarget;
          this.enterState('TELEGRAPH');
        }
        break;
      }
    }
  }

  // Chamado quando Ren apara perfeitamente o golpe deste guarda (+25 postura).
  onParriedByRen(postureDamage: number = COMBAT_CONFIG.posture.onPerfectParryEnemy): boolean {
    if (this.state === 'DEAD') return false;
    this.plannedComboTwo = false;
    this.comboStep = 1;
    const broken = this.posture.add(postureDamage);
    if (broken) {
      this.enterState('STUNNED');
      return true;
    }
    this.enterState('STAGGER');
    return false;
  }

  // Recebe um golpe de Ren (leve, pesado ou golpe final quando atordoado).
  receiveHit(
    damage: number,
    postureDamage: number,
    breaksGuard: boolean,
  ): GuardHitResult {
    if (this.state === 'DEAD') {
      return {
        outcome: 'ignored',
        damageTaken: 0,
        postureAdded: 0,
        postureBroken: false,
        killed: false,
      };
    }

    // Se o guarda está atordoado com postura cheia, abre golpe final
    if (this.state === 'STUNNED') {
      const finisherDmg = COMBAT_CONFIG.ren.finisherDamage;
      this.health = Math.max(0, this.health - finisherDmg);
      const killed = this.health <= 0;
      if (killed) {
        this.enterState('DEAD');
      } else {
        this.posture.reset();
        this.enterState('STAGGER');
      }
      return {
        outcome: 'finisher',
        damageTaken: finisherDmg,
        postureAdded: 0,
        postureBroken: false,
        killed,
      };
    }

    // Se o guarda está defendendo: leve é bloqueado (75% redução + 8 postura), pesado quebra guarda
    if (this.state === 'GUARDING') {
      if (breaksGuard) {
        const broken = this.posture.add(COMBAT_CONFIG.posture.onHeavyHit);
        this.health = Math.max(0, this.health - damage);
        const killed = this.health <= 0;
        if (killed) {
          this.enterState('DEAD');
        } else if (broken) {
          this.enterState('STUNNED');
        } else {
          this.enterState('STAGGER');
        }
        return {
          outcome: 'guard_broken',
          damageTaken: damage,
          postureAdded: COMBAT_CONFIG.posture.onHeavyHit,
          postureBroken: broken,
          killed,
        };
      }

      const reduced = damage * (1 - COMBAT_CONFIG.defense.guardDamageReduction);
      const broken = this.posture.add(COMBAT_CONFIG.posture.onGuardedHitDefender);
      this.health = Math.max(0, this.health - reduced);
      const killed = this.health <= 0;
      if (killed) {
        this.enterState('DEAD');
      } else if (broken) {
        this.enterState('STUNNED');
      }
      return {
        outcome: 'guarded',
        damageTaken: reduced,
        postureAdded: COMBAT_CONFIG.posture.onGuardedHitDefender,
        postureBroken: broken,
        killed,
      };
    }

    // Golpe direto
    this.health = Math.max(0, this.health - damage);
    const broken = this.posture.add(postureDamage);
    const killed = this.health <= 0;

    if (killed) {
      this.enterState('DEAD');
    } else if (broken) {
      this.enterState('STUNNED');
    } else {
      this.consecutiveHitsTaken += 1;
      if (this.consecutiveHitsTaken >= 2 && !breaksGuard) {
        this.enterState('GUARDING');
      } else if (this.state !== 'TELEGRAPH' && this.state !== 'ATTACK_ACTIVE') {
        this.enterState('STAGGER');
      } else if (breaksGuard) {
        // Golpe pesado interrompe até preparação do guarda
        this.enterState('STAGGER');
      }
    }

    return {
      outcome: 'hit',
      damageTaken: damage,
      postureAdded: postureDamage,
      postureBroken: broken,
      killed,
    };
  }

  respawn(): void {
    this.x = this.spawnX;
    this.health = COMBAT_CONFIG.guard.maxHealth;
    this.posture.reset();
    this.comboStep = 1;
    this.plannedComboTwo = false;
    this.consecutiveHitsTaken = 0;
    this.attackCooldownMs = 600;
    this.enterState('APPROACH');
  }

  private moveHorizontal(velocityPxPerSec: number, dtMs: number): void {
    this.x += (velocityPxPerSec * dtMs) / 1000;
    this.x = Math.max(this.moveMinX, Math.min(this.moveMaxX, this.x));
  }

  private enterState(next: GuardState): void {
    this.state = next;
    this.stateElapsedMs = 0;
  }
}
