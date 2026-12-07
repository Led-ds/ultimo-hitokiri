import { COMBAT_CONFIG, type AttackTiming } from './config';
import { PostureGauge } from './posture';
import type { BufferedAction, CombatInputFrame } from '../input/types';

export type RenState =
  | 'IDLE'
  | 'MOVING'
  | 'ATTACK_LIGHT'
  | 'ATTACK_HEAVY'
  | 'GUARD'
  | 'PARRY'
  | 'DODGE'
  | 'RECOVERY'
  | 'STAGGER'
  | 'DEAD';

export type AttackPhase = 'none' | 'startup' | 'active';

export type IncomingHitOutcome = 'dodged' | 'parried' | 'guarded' | 'guard_broken' | 'hit' | 'ignored';

export interface IncomingAttack {
  readonly damage: number;
  readonly postureDamage: number;
  readonly breaksGuard: boolean;
}

export interface IncomingHitResult {
  readonly outcome: IncomingHitOutcome;
  readonly damageTaken: number;
  readonly attackerPostureDamage: number;
  readonly defenderPostureDamage: number;
  readonly renPostureBroken: boolean;
}

export interface RenStepResult {
  readonly consumedActions: BufferedAction[];
  readonly velocityX: number;
  readonly attackActive: boolean;
  readonly currentAttack: AttackTiming | null;
  readonly attackId: number;
}

// Matriz explícita de quais estados podem interromper quais.
export const REN_INTERRUPTION_MATRIX: Record<RenState, ReadonlySet<RenState>> = {
  IDLE: new Set([
    'IDLE',
    'MOVING',
    'ATTACK_LIGHT',
    'ATTACK_HEAVY',
    'GUARD',
    'PARRY',
    'DODGE',
    'STAGGER',
    'DEAD',
  ]),
  MOVING: new Set([
    'IDLE',
    'MOVING',
    'ATTACK_LIGHT',
    'ATTACK_HEAVY',
    'GUARD',
    'PARRY',
    'DODGE',
    'STAGGER',
    'DEAD',
  ]),
  ATTACK_LIGHT: new Set(['RECOVERY', 'STAGGER', 'DEAD']),
  ATTACK_HEAVY: new Set(['RECOVERY', 'STAGGER', 'DEAD']),
  GUARD: new Set([
    'IDLE',
    'MOVING',
    'ATTACK_LIGHT',
    'ATTACK_HEAVY',
    'DODGE',
    'STAGGER',
    'DEAD',
  ]),
  PARRY: new Set(['IDLE', 'MOVING', 'GUARD', 'DODGE', 'ATTACK_LIGHT', 'STAGGER', 'DEAD']),
  DODGE: new Set(['IDLE', 'MOVING', 'STAGGER', 'DEAD']),
  RECOVERY: new Set([
    'IDLE',
    'MOVING',
    'ATTACK_LIGHT',
    'ATTACK_HEAVY',
    'PARRY',
    'GUARD',
    'DODGE',
    'STAGGER',
    'DEAD',
  ]),
  STAGGER: new Set(['IDLE', 'DEAD']),
  DEAD: new Set([]),
};

export function canRenInterrupt(from: RenState, to: RenState): boolean {
  return REN_INTERRUPTION_MATRIX[from].has(to);
}

// Máquina de estados pura de Ren (sem Canvas/DOM).
export class RenStateMachine {
  state: RenState = 'IDLE';
  stateElapsedMs = 0;

  // Combo de ataque leve (1, 2 ou 3)
  lightComboStep = 0;
  private comboResetTimerMs = 0;

  // Duração do estado RECOVERY atual e se permite encadear combo leve
  private recoveryDurationMs = 0;
  private recoveryAllowsLightChain = false;

  // Recargas
  dodgeCooldownMs = 0;
  parryCooldownMs = 0;

  // Identificador único de cada golpe disparado (para não acertar o mesmo alvo duas vezes)
  private attackSequenceId = 0;

  // Direção em que Ren olha (+1 direita, -1 esquerda)
  facing: 1 | -1 = 1;

  // Vida (5 corações) e postura (0–100)
  health: number = COMBAT_CONFIG.ren.maxHealth;
  readonly posture = new PostureGauge();

  // Janela de aparo ajustável em tempo real
  parryWindowMs: number = COMBAT_CONFIG.parryPresets[COMBAT_CONFIG.defaultParryPreset];

  // Se o aparo atual já foi bem-sucedido (permite contra-ataque imediato)
  parrySucceededInCurrentState = false;

  get attackPhase(): AttackPhase {
    if (this.state === 'ATTACK_LIGHT') {
      const { startupMs } = COMBAT_CONFIG.ren.lightAttack;
      return this.stateElapsedMs < startupMs ? 'startup' : 'active';
    }
    if (this.state === 'ATTACK_HEAVY') {
      const { startupMs } = COMBAT_CONFIG.ren.heavyAttack;
      return this.stateElapsedMs < startupMs ? 'startup' : 'active';
    }
    return 'none';
  }

  get isInvulnerable(): boolean {
    return this.state === 'DODGE' && this.stateElapsedMs < COMBAT_CONFIG.ren.dodgeInvulnMs;
  }

  get isParryWindowActive(): boolean {
    return this.state === 'PARRY' && this.stateElapsedMs <= this.parryWindowMs;
  }

  get currentAttackTiming(): AttackTiming | null {
    if (this.state === 'ATTACK_LIGHT') return COMBAT_CONFIG.ren.lightAttack;
    if (this.state === 'ATTACK_HEAVY') return COMBAT_CONFIG.ren.heavyAttack;
    return null;
  }

  get activeAttackId(): number {
    return this.attackSequenceId;
  }

  get recoveryDuration(): number {
    return this.recoveryDurationMs;
  }

  setParryWindowMs(ms: number): void {
    this.parryWindowMs = ms;
  }

  reset(): void {
    this.state = 'IDLE';
    this.stateElapsedMs = 0;
    this.lightComboStep = 0;
    this.comboResetTimerMs = 0;
    this.recoveryDurationMs = 0;
    this.recoveryAllowsLightChain = false;
    this.dodgeCooldownMs = 0;
    this.parryCooldownMs = 0;
    this.facing = 1;
    this.health = COMBAT_CONFIG.ren.maxHealth;
    this.posture.reset();
    this.parrySucceededInCurrentState = false;
  }

  // Avança a máquina de estados em um passo fixo de `dtMs`.
  step(dtMs: number, input: CombatInputFrame): RenStepResult {
    const consumed: BufferedAction[] = [];

    // Atualiza recargas e postura
    if (this.dodgeCooldownMs > 0) {
      this.dodgeCooldownMs = Math.max(0, this.dodgeCooldownMs - dtMs);
    }
    if (this.parryCooldownMs > 0) {
      this.parryCooldownMs = Math.max(0, this.parryCooldownMs - dtMs);
    }
    if (this.state !== 'DEAD') {
      this.posture.update(dtMs);
    }

    if (this.comboResetTimerMs > 0 && this.state !== 'ATTACK_LIGHT' && this.state !== 'RECOVERY') {
      this.comboResetTimerMs = Math.max(0, this.comboResetTimerMs - dtMs);
      if (this.comboResetTimerMs === 0) {
        this.lightComboStep = 0;
      }
    }

    if (this.state === 'DEAD') {
      this.stateElapsedMs += dtMs;
      return {
        consumedActions: consumed,
        velocityX: 0,
        attackActive: false,
        currentAttack: null,
        attackId: this.attackSequenceId,
      };
    }

    this.stateElapsedMs += dtMs;

    // 1. Transições automáticas por fim de duração do estado atual
    this.advanceTimers(input);

    // 2. Processa entradas do jogador conforme a matriz de interrupções
    this.processInput(input, consumed);

    // 3. Calcula velocidade horizontal do estado atual
    let velocityX = 0;
    if (this.state === 'MOVING') {
      velocityX = input.moveX * COMBAT_CONFIG.ren.moveSpeedPxPerSec;
    } else if (this.state === 'DODGE') {
      velocityX = this.facing * COMBAT_CONFIG.ren.dodgeSpeedPxPerSec;
    }

    return {
      consumedActions: consumed,
      velocityX,
      attackActive: this.attackPhase === 'active',
      currentAttack: this.currentAttackTiming,
      attackId: this.attackSequenceId,
    };
  }

  // Resolve um golpe recebido de um inimigo (esquiva, aparo perfeito, defesa, quebra de guarda ou dano direto).
  receiveAttack(attack: IncomingAttack): IncomingHitResult {
    if (this.state === 'DEAD') {
      return {
        outcome: 'ignored',
        damageTaken: 0,
        attackerPostureDamage: 0,
        defenderPostureDamage: 0,
        renPostureBroken: false,
      };
    }

    // Invulnerabilidade da esquiva (primeiros 200 ms)
    if (this.isInvulnerable) {
      return {
        outcome: 'dodged',
        damageTaken: 0,
        attackerPostureDamage: 0,
        defenderPostureDamage: 0,
        renPostureBroken: false,
      };
    }

    // Aparo perfeito (dentro da janela de aparo)
    if (this.isParryWindowActive) {
      this.parrySucceededInCurrentState = true;
      return {
        outcome: 'parried',
        damageTaken: 0,
        attackerPostureDamage: COMBAT_CONFIG.posture.onPerfectParryEnemy,
        defenderPostureDamage: 0,
        renPostureBroken: false,
      };
    }

    // Defesa segurando Guarda (reduz 75% do dano e enche postura em +8; golpe pesado quebra a guarda)
    if (this.state === 'GUARD') {
      if (attack.breaksGuard) {
        const postureBroken = this.posture.add(COMBAT_CONFIG.posture.onHeavyHit);
        const died = this.applyDamage(attack.damage);
        if (!died) {
          this.forceTransition('STAGGER');
        }
        return {
          outcome: 'guard_broken',
          damageTaken: attack.damage,
          attackerPostureDamage: 0,
          defenderPostureDamage: COMBAT_CONFIG.posture.onHeavyHit,
          renPostureBroken: postureBroken,
        };
      }

      const reducedDamage = attack.damage * (1 - COMBAT_CONFIG.defense.guardDamageReduction);
      const postureGain = COMBAT_CONFIG.posture.onGuardedHitDefender;
      const postureBroken = this.posture.add(postureGain);
      const died = this.applyDamage(reducedDamage);

      if (postureBroken && !died) {
        this.posture.reset();
        this.forceTransition('STAGGER');
      }

      return {
        outcome: 'guarded',
        damageTaken: reducedDamage,
        attackerPostureDamage: 0,
        defenderPostureDamage: postureGain,
        renPostureBroken: postureBroken,
      };
    }

    // Golpe direto sem defesa
    const postureBroken = this.posture.add(attack.postureDamage);
    const died = this.applyDamage(attack.damage);
    if (!died) {
      if (postureBroken) {
        this.posture.reset();
      }
      this.forceTransition('STAGGER');
    }

    return {
      outcome: 'hit',
      damageTaken: attack.damage,
      attackerPostureDamage: 0,
      defenderPostureDamage: attack.postureDamage,
      renPostureBroken: postureBroken,
    };
  }

  private applyDamage(amount: number): boolean {
    this.health = Math.max(0, this.health - amount);
    if (this.health <= 0) {
      this.forceTransition('DEAD');
      return true;
    }
    return false;
  }

  private advanceTimers(input: CombatInputFrame): void {
    switch (this.state) {
      case 'ATTACK_LIGHT': {
        const { startupMs, activeMs, recoveryMs } = COMBAT_CONFIG.ren.lightAttack;
        if (this.stateElapsedMs >= startupMs + activeMs) {
          this.enterRecovery(recoveryMs, this.lightComboStep < COMBAT_CONFIG.ren.lightComboMax);
        }
        break;
      }
      case 'ATTACK_HEAVY': {
        const { startupMs, activeMs, recoveryMs } = COMBAT_CONFIG.ren.heavyAttack;
        if (this.stateElapsedMs >= startupMs + activeMs) {
          this.lightComboStep = 0;
          this.enterRecovery(recoveryMs, false);
        }
        break;
      }
      case 'RECOVERY': {
        if (this.stateElapsedMs >= this.recoveryDurationMs) {
          this.comboResetTimerMs = COMBAT_CONFIG.ren.lightComboWindowMs;
          this.transitionToNeutral(input);
        }
        break;
      }
      case 'PARRY': {
        if (this.stateElapsedMs >= this.parryWindowMs) {
          if (input.guardHeld) {
            this.tryTransition('GUARD');
          } else {
            this.transitionToNeutral(input);
          }
        }
        break;
      }
      case 'DODGE': {
        if (this.stateElapsedMs >= COMBAT_CONFIG.ren.dodgeDurationMs) {
          this.dodgeCooldownMs = COMBAT_CONFIG.ren.dodgeCooldownMs;
          this.transitionToNeutral(input);
        }
        break;
      }
      case 'STAGGER': {
        if (this.stateElapsedMs >= COMBAT_CONFIG.ren.staggerDurationMs) {
          this.tryTransition('IDLE');
        }
        break;
      }
      default:
        break;
    }
  }

  private processInput(input: CombatInputFrame, consumed: BufferedAction[]): void {
    // Atualiza direção quando em estados livres
    if (
      (this.state === 'IDLE' || this.state === 'MOVING' || this.state === 'GUARD') &&
      Math.abs(input.moveX) > 0.05
    ) {
      this.facing = input.moveX > 0 ? 1 : -1;
    }

    // Prioridade 1: Esquiva (se fora do cooldown e permitida)
    if (input.dodgePressed && this.dodgeCooldownMs <= 0 && canRenInterrupt(this.state, 'DODGE')) {
      if (Math.abs(input.moveX) > 0.05) {
        this.facing = input.moveX > 0 ? 1 : -1;
      }
      this.lightComboStep = 0;
      this.tryTransition('DODGE');
      consumed.push('dodge');
      return;
    }

    // Prioridade 2: Aparo (toque em Guarda)
    if (input.guardPressed && this.parryCooldownMs <= 0 && canRenInterrupt(this.state, 'PARRY')) {
      this.parrySucceededInCurrentState = false;
      this.parryCooldownMs = COMBAT_CONFIG.ren.parryCooldownMs;
      this.tryTransition('PARRY');
      consumed.push('guard');
      return;
    }

    // Prioridade 3: Ataque pesado (segurar Corte 300 ms)
    if (input.heavyAttackPressed && canRenInterrupt(this.state, 'ATTACK_HEAVY')) {
      if (Math.abs(input.moveX) > 0.05) {
        this.facing = input.moveX > 0 ? 1 : -1;
      }
      this.lightComboStep = 0;
      this.attackSequenceId += 1;
      this.tryTransition('ATTACK_HEAVY');
      consumed.push('heavyAttack');
      return;
    }

    // Prioridade 4: Ataque leve (combo 1 -> 2 -> 3)
    const canChainLight =
      this.state !== 'RECOVERY' || this.recoveryAllowsLightChain;
    const canCounterFromParry =
      this.state !== 'PARRY' || this.parrySucceededInCurrentState;
    if (
      input.lightAttackPressed &&
      canRenInterrupt(this.state, 'ATTACK_LIGHT') &&
      canChainLight &&
      canCounterFromParry
    ) {
      if (Math.abs(input.moveX) > 0.05) {
        this.facing = input.moveX > 0 ? 1 : -1;
      }
      this.lightComboStep =
        this.lightComboStep >= COMBAT_CONFIG.ren.lightComboMax ? 1 : this.lightComboStep + 1;
      this.attackSequenceId += 1;
      this.tryTransition('ATTACK_LIGHT');
      consumed.push('lightAttack');
      return;
    }

    // Defesa contínua segurando Guarda
    if (this.state === 'GUARD') {
      if (!input.guardHeld) {
        this.transitionToNeutral(input);
      }
      return;
    }

    if ((this.state === 'IDLE' || this.state === 'MOVING') && input.guardHeld) {
      this.tryTransition('GUARD');
      return;
    }

    // Movimento horizontal livre em IDLE / MOVING
    if (this.state === 'IDLE' || this.state === 'MOVING') {
      if (Math.abs(input.moveX) > 0.05) {
        this.facing = input.moveX > 0 ? 1 : -1;
        if (this.state !== 'MOVING') {
          this.tryTransition('MOVING');
        }
      } else if (this.state !== 'IDLE') {
        this.tryTransition('IDLE');
      }
    }
  }

  private enterRecovery(durationMs: number, allowLightChain: boolean): void {
    this.recoveryDurationMs = durationMs;
    this.recoveryAllowsLightChain = allowLightChain;
    this.tryTransition('RECOVERY');
  }

  private transitionToNeutral(input: CombatInputFrame): void {
    if (input.guardHeld && canRenInterrupt(this.state, 'GUARD')) {
      this.tryTransition('GUARD');
    } else if (Math.abs(input.moveX) > 0.05 && canRenInterrupt(this.state, 'MOVING')) {
      this.facing = input.moveX > 0 ? 1 : -1;
      this.tryTransition('MOVING');
    } else {
      this.tryTransition('IDLE');
    }
  }

  private tryTransition(next: RenState): boolean {
    if (!canRenInterrupt(this.state, next)) return false;
    this.state = next;
    this.stateElapsedMs = 0;
    return true;
  }

  private forceTransition(next: RenState): void {
    this.state = next;
    this.stateElapsedMs = 0;
    if (next === 'STAGGER' || next === 'DEAD') {
      this.lightComboStep = 0;
    }
  }
}
