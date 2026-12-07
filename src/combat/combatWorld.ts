import { COMBAT_CONFIG } from './config';
import { GuardEntity } from '../entities/guard';
import { RenEntity } from '../entities/ren';
import { TrainingDummyEntity } from '../entities/trainingDummy';
import type { BufferedAction, CombatInputFrame } from '../input/types';

export type CombatEventKind =
  | 'light_hit'
  | 'heavy_hit'
  | 'guarded_hit'
  | 'guard_broken'
  | 'parry_perfect'
  | 'posture_broken'
  | 'finisher'
  | 'ren_damaged'
  | 'ren_dodged'
  | 'dummy_hit';

export interface CombatEvent {
  readonly kind: CombatEventKind;
  readonly x: number;
  readonly y: number;
  readonly label?: string;
  readonly hitstopFrames: number;
  readonly shakeMagnitudePx: number;
  readonly shakeDurationMs: number;
}

export interface CombatWorldStepResult {
  readonly consumedActions: BufferedAction[];
  readonly events: CombatEvent[];
  readonly frozenByHitstop: boolean;
}

// Mundo de combate puro (sem Canvas/DOM): coordena Ren, Guarda, Boneco,
// congelamento por quadros no impacto (hitstop), postura e eventos para câmera/efeitos.
export class CombatWorld {
  readonly ren: RenEntity;
  readonly guard: GuardEntity;
  readonly dummy: TrainingDummyEntity;

  hitstopFramesRemaining = 0;

  private lastRenAttackHitGuardId = -1;
  private lastRenAttackHitDummyId = -1;
  private lastGuardAttackHitRenId = -1;

  constructor(rng: () => number = Math.random) {
    this.ren = new RenEntity(380, COMBAT_CONFIG.world.floorY);
    this.guard = new GuardEntity(720, COMBAT_CONFIG.world.floorY, rng);
    this.dummy = new TrainingDummyEntity(155, COMBAT_CONFIG.world.floorY);
  }

  setParryWindowMs(ms: number): void {
    this.ren.fsm.setParryWindowMs(ms);
  }

  step(dtMs: number, input: CombatInputFrame): CombatWorldStepResult {
    // Durante o congelamento no impacto (hitstop), a simulação de entidades congela
    // pelo número exato de quadros (2 no leve, 4 no pesado e no aparo).
    if (this.hitstopFramesRemaining > 0) {
      this.hitstopFramesRemaining -= 1;
      return {
        consumedActions: [],
        events: [],
        frozenByHitstop: true,
      };
    }

    const events: CombatEvent[] = [];
    const renStep = this.ren.update(dtMs, input);

    for (const action of renStep.consumedActions) {
      if (action === 'guard' && Math.abs(this.ren.x - this.dummy.x) <= 170) {
        this.dummy.tryEvaluateParry(this.ren.fsm.parryWindowMs);
      }
    }

    this.guard.update(dtMs, this.ren.x, this.ren.fsm.state !== 'DEAD');
    this.dummy.update(dtMs);

    // 1. Ataque ativo de Ren -> Guarda e Boneco
    if (renStep.attackActive && renStep.currentAttack) {
      const atk = renStep.currentAttack;
      const attackId = renStep.attackId;
      const isHeavy = atk.breaksGuard;

      if (
        this.lastRenAttackHitGuardId !== attackId &&
        this.guard.state !== 'DEAD' &&
        this.isInFrontRange(
          this.ren.x,
          this.ren.fsm.facing,
          this.guard.x,
          this.guard.isFinisherOpen ? COMBAT_CONFIG.ren.finisherRangePx : atk.rangePx,
        )
      ) {
        this.lastRenAttackHitGuardId = attackId;
        const hitRes = this.guard.receiveHit(atk.damage, atk.postureDamage, isHeavy);
        const impactX = (this.ren.x + this.guard.x) * 0.5;
        const impactY = this.guard.y - 56;

        if (hitRes.outcome === 'finisher') {
          this.pushImpactEvent(events, {
            kind: 'finisher',
            x: impactX,
            y: impactY,
            label: 'GOLPE FINAL!',
            hitstopFrames: COMBAT_CONFIG.impact.hitstopHeavyFrames,
            shakeMagnitudePx: COMBAT_CONFIG.impact.shakeMagnitudePx,
            shakeDurationMs: COMBAT_CONFIG.impact.shakeDurationMs,
          });
        } else if (hitRes.outcome === 'guard_broken') {
          this.pushImpactEvent(events, {
            kind: 'guard_broken',
            x: impactX,
            y: impactY,
            label: 'GUARDA QUEBRADA!',
            hitstopFrames: COMBAT_CONFIG.impact.hitstopHeavyFrames,
            shakeMagnitudePx: COMBAT_CONFIG.impact.shakeMagnitudePx,
            shakeDurationMs: COMBAT_CONFIG.impact.shakeDurationMs,
          });
        } else if (hitRes.outcome === 'guarded') {
          this.pushImpactEvent(events, {
            kind: 'guarded_hit',
            x: impactX,
            y: impactY,
            label: 'DEFENDIDO',
            hitstopFrames: COMBAT_CONFIG.impact.hitstopLightFrames,
            shakeMagnitudePx: COMBAT_CONFIG.impact.shakeMagnitudePx * 0.5,
            shakeDurationMs: COMBAT_CONFIG.impact.shakeDurationMs * 0.7,
          });
        } else if (hitRes.outcome === 'hit') {
          this.pushImpactEvent(events, {
            kind: isHeavy ? 'heavy_hit' : 'light_hit',
            x: impactX,
            y: impactY,
            label: isHeavy ? 'PESADO!' : undefined,
            hitstopFrames: isHeavy
              ? COMBAT_CONFIG.impact.hitstopHeavyFrames
              : COMBAT_CONFIG.impact.hitstopLightFrames,
            shakeMagnitudePx: COMBAT_CONFIG.impact.shakeMagnitudePx,
            shakeDurationMs: COMBAT_CONFIG.impact.shakeDurationMs,
          });
        }

        if (hitRes.postureBroken) {
          events.push({
            kind: 'posture_broken',
            x: this.guard.x,
            y: this.guard.y - 96,
            label: 'POSTURA QUEBRADA!',
            hitstopFrames: 0,
            shakeMagnitudePx: COMBAT_CONFIG.impact.shakeMagnitudePx,
            shakeDurationMs: COMBAT_CONFIG.impact.shakeDurationMs,
          });
        }
      }

      if (
        this.lastRenAttackHitDummyId !== attackId &&
        this.isInFrontRange(this.ren.x, this.ren.fsm.facing, this.dummy.x, atk.rangePx)
      ) {
        this.lastRenAttackHitDummyId = attackId;
        this.dummy.receiveHit(atk.damage, isHeavy ? 'pesado' : 'leve');
        this.pushImpactEvent(events, {
          kind: 'dummy_hit',
          x: this.dummy.x,
          y: this.dummy.y - 60,
          hitstopFrames: isHeavy
            ? COMBAT_CONFIG.impact.hitstopHeavyFrames
            : COMBAT_CONFIG.impact.hitstopLightFrames,
          shakeMagnitudePx: COMBAT_CONFIG.impact.shakeMagnitudePx * (isHeavy ? 1 : 0.6),
          shakeDurationMs: COMBAT_CONFIG.impact.shakeDurationMs,
        });
      }
    }

    // 2. Ataque ativo do Guarda -> Ren
    const guardAtk = this.guard.getActiveAttack();
    if (guardAtk && this.lastGuardAttackHitRenId !== guardAtk.attackId) {
      if (this.isInFrontRange(this.guard.x, this.guard.facing, this.ren.x, guardAtk.rangePx)) {
        this.lastGuardAttackHitRenId = guardAtk.attackId;
        const hitRes = this.ren.receiveAttack(guardAtk);
        const impactX = (this.ren.x + this.guard.x) * 0.5;
        const impactY = this.ren.y - 56;

        if (hitRes.outcome === 'parried') {
          const guardBroken = this.guard.onParriedByRen(hitRes.attackerPostureDamage);
          this.pushImpactEvent(events, {
            kind: 'parry_perfect',
            x: impactX,
            y: impactY,
            label: 'APARO!',
            hitstopFrames: COMBAT_CONFIG.impact.hitstopParryFrames,
            shakeMagnitudePx: COMBAT_CONFIG.impact.shakeMagnitudePx,
            shakeDurationMs: COMBAT_CONFIG.impact.shakeDurationMs,
          });
          if (guardBroken) {
            events.push({
              kind: 'posture_broken',
              x: this.guard.x,
              y: this.guard.y - 96,
              label: 'POSTURA QUEBRADA!',
              hitstopFrames: 0,
              shakeMagnitudePx: COMBAT_CONFIG.impact.shakeMagnitudePx,
              shakeDurationMs: COMBAT_CONFIG.impact.shakeDurationMs,
            });
          }
        } else if (hitRes.outcome === 'guarded') {
          this.pushImpactEvent(events, {
            kind: 'guarded_hit',
            x: impactX,
            y: impactY,
            label: 'DEFESA',
            hitstopFrames: COMBAT_CONFIG.impact.hitstopLightFrames,
            shakeMagnitudePx: COMBAT_CONFIG.impact.shakeMagnitudePx * 0.6,
            shakeDurationMs: COMBAT_CONFIG.impact.shakeDurationMs * 0.75,
          });
        } else if (hitRes.outcome === 'dodged') {
          events.push({
            kind: 'ren_dodged',
            x: this.ren.x,
            y: this.ren.y - 72,
            label: 'ESQUIVA',
            hitstopFrames: 0,
            shakeMagnitudePx: 0,
            shakeDurationMs: 0,
          });
        } else if (hitRes.outcome === 'hit' || hitRes.outcome === 'guard_broken') {
          this.pushImpactEvent(events, {
            kind: 'ren_damaged',
            x: this.ren.x,
            y: impactY,
            hitstopFrames: COMBAT_CONFIG.impact.hitstopLightFrames,
            shakeMagnitudePx: COMBAT_CONFIG.impact.shakeMagnitudePx,
            shakeDurationMs: COMBAT_CONFIG.impact.shakeDurationMs,
          });
        }
      }
    }

    return {
      consumedActions: renStep.consumedActions,
      events,
      frozenByHitstop: false,
    };
  }

  private pushImpactEvent(events: CombatEvent[], ev: CombatEvent): void {
    events.push(ev);
    if (ev.hitstopFrames > this.hitstopFramesRemaining) {
      this.hitstopFramesRemaining = ev.hitstopFrames;
    }
  }

  private isInFrontRange(
    attackerX: number,
    facing: 1 | -1,
    targetX: number,
    rangePx: number,
  ): boolean {
    const dx = (targetX - attackerX) * facing;
    return dx >= -22 && dx <= rangePx;
  }
}
