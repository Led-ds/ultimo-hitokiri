import { COMBAT_CONFIG } from '../combat/config';
import type { Scene } from '../core/scene';
import { GuardEntity } from '../entities/guard';
import { RenEntity } from '../entities/ren';
import { TrainingDummyEntity } from '../entities/trainingDummy';
import type { InputManager } from '../input/inputManager';
import type { Camera2D } from '../rendering/camera';

// Cena do laboratório de combate: Ren contra o Guarda inimigo + Boneco de treino.
export class CombatLabScene implements Scene {
  private readonly input: InputManager;
  readonly ren = new RenEntity(380, COMBAT_CONFIG.world.floorY);
  readonly guard = new GuardEntity(720, COMBAT_CONFIG.world.floorY);
  readonly dummy = new TrainingDummyEntity(155, COMBAT_CONFIG.world.floorY);

  private lastRenAttackHitGuardId = -1;
  private lastRenAttackHitDummyId = -1;
  private lastGuardAttackHitRenId = -1;

  constructor(input: InputManager) {
    this.input = input;
  }

  setParryWindowMs(ms: number): void {
    this.ren.fsm.setParryWindowMs(ms);
  }

  updateFixed(dtMs: number): void {
    const frame = this.input.currentFrame;
    const renStep = this.ren.update(dtMs, frame);

    for (const action of renStep.consumedActions) {
      this.input.consume(action);
      // Ao pressionar Guarda perto do boneco, avalia o tempo de aparo no ataque falso
      if (action === 'guard' && Math.abs(this.ren.x - this.dummy.x) <= 170) {
        this.dummy.tryEvaluateParry(this.ren.fsm.parryWindowMs);
      }
    }

    this.guard.update(dtMs, this.ren.x, this.ren.fsm.state !== 'DEAD');
    this.dummy.update(dtMs);

    // Colisão: ataque ativo de Ren -> Guarda e Boneco
    if (renStep.attackActive && renStep.currentAttack) {
      const atk = renStep.currentAttack;
      const attackId = renStep.attackId;

      if (this.lastRenAttackHitGuardId !== attackId && this.isInFrontRange(this.ren.x, this.ren.fsm.facing, this.guard.x, atk.rangePx)) {
        this.lastRenAttackHitGuardId = attackId;
        this.guard.receiveHit(atk.damage, atk.postureDamage, atk.breaksGuard);
      }

      if (this.lastRenAttackHitDummyId !== attackId && this.isInFrontRange(this.ren.x, this.ren.fsm.facing, this.dummy.x, atk.rangePx)) {
        this.lastRenAttackHitDummyId = attackId;
        this.dummy.receiveHit(atk.damage, atk.breaksGuard ? 'pesado' : 'leve');
      }
    }

    // Colisão: ataque ativo do Guarda -> Ren
    const guardAtk = this.guard.getActiveAttack();
    if (guardAtk && this.lastGuardAttackHitRenId !== guardAtk.attackId) {
      if (this.isInFrontRange(this.guard.x, this.guard.facing, this.ren.x, guardAtk.rangePx)) {
        this.lastGuardAttackHitRenId = guardAtk.attackId;
        const hitRes = this.ren.receiveAttack(guardAtk);
        if (hitRes.outcome === 'parried') {
          this.guard.onParriedByRen(hitRes.attackerPostureDamage);
        }
      }
    }
  }

  render(ctx: CanvasRenderingContext2D, camera: Camera2D): void {
    const { palette, world } = COMBAT_CONFIG;

    ctx.save();
    ctx.fillStyle = palette.paper;
    ctx.fillRect(0, 0, camera.viewWidth, camera.viewHeight);
    ctx.translate(-camera.x + camera.offsetX, -camera.y + camera.offsetY);

    // Chão
    ctx.fillStyle = palette.inkLight;
    ctx.fillRect(0, world.floorY, world.width, world.height + camera.bottomPad - world.floorY);
    ctx.strokeStyle = palette.inkDark;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, world.floorY);
    ctx.lineTo(world.width, world.floorY);
    ctx.stroke();

    // --- Boneco de treino ---
    this.renderDummyPlaceholder(ctx);

    // --- Ren ---
    this.renderRenPlaceholder(ctx);

    // --- Guarda ---
    this.renderGuardPlaceholder(ctx);

    ctx.restore();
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

  private renderDummyPlaceholder(ctx: CanvasRenderingContext2D): void {
    const { palette } = COMBAT_CONFIG;
    const shakeX = this.dummy.hitShakeMs > 0 ? Math.sin(this.dummy.hitShakeMs * 0.25) * 4 : 0;

    ctx.save();
    ctx.translate(this.dummy.x + shakeX, this.dummy.y);

    // Poste do boneco
    ctx.fillStyle = palette.inkMid;
    ctx.fillRect(-10, -86, 20, 86);
    ctx.fillRect(-26, -68, 52, 12);
    ctx.beginPath();
    ctx.arc(0, -96, 12, 0, Math.PI * 2);
    ctx.fill();

    // Braço de ataque falso + aviso vermelho
    if (this.dummy.phase === 'TELEGRAPH') {
      ctx.strokeStyle = palette.danger;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(28, -64, 10 + this.dummy.telegraphProgress * 12, 0, Math.PI * 2);
      ctx.stroke();
    } else if (this.dummy.phase === 'FAKE_IMPACT') {
      ctx.strokeStyle = palette.danger;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(10, -60);
      ctx.lineTo(86, -60);
      ctx.stroke();
    }

    ctx.fillStyle = palette.inkMid;
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Boneco', 0, -116);

    if (this.dummy.lastDamagePopup) {
      ctx.fillStyle = palette.danger;
      ctx.font = '800 14px system-ui, sans-serif';
      ctx.fillText(this.dummy.lastDamagePopup.label, 0, -134);
    }

    if (this.dummy.lastParryFeedback) {
      const fb = this.dummy.lastParryFeedback;
      ctx.fillStyle = fb.grade === 'perfeito' ? palette.inkDark : palette.danger;
      ctx.font = '800 14px system-ui, sans-serif';
      ctx.fillText(fb.label, 0, -154);
    }

    ctx.restore();
  }

  private renderRenPlaceholder(ctx: CanvasRenderingContext2D): void {
    const { palette } = COMBAT_CONFIG;
    const { state, facing, attackPhase } = this.ren.fsm;
    ctx.save();
    ctx.translate(this.ren.x, this.ren.y);
    if (this.ren.fsm.isInvulnerable) ctx.globalAlpha = 0.45;
    ctx.fillStyle = state === 'STAGGER' || state === 'DEAD' ? palette.danger : palette.inkDark;
    ctx.fillRect(-16, -92, 32, 92);

    if (attackPhase === 'active') {
      ctx.strokeStyle = palette.danger;
      ctx.lineWidth = state === 'ATTACK_HEAVY' ? 7 : 4;
      ctx.beginPath();
      ctx.moveTo(facing * 12, -56);
      ctx.lineTo(facing * (state === 'ATTACK_HEAVY' ? 112 : 96), -56);
      ctx.stroke();
    } else if (state === 'PARRY' || state === 'GUARD') {
      ctx.strokeStyle = state === 'PARRY' ? palette.danger : palette.inkMid;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(facing * 24, -84);
      ctx.lineTo(facing * 24, -22);
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderGuardPlaceholder(ctx: CanvasRenderingContext2D): void {
    const { palette } = COMBAT_CONFIG;
    if (this.guard.state === 'DEAD') {
      ctx.fillStyle = palette.inkMid;
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        `Guarda retorna em ${(this.guard.respawnRemainingMs / 1000).toFixed(1)} s`,
        this.guard.x,
        this.guard.y - 36,
      );
      return;
    }

    ctx.save();
    ctx.translate(this.guard.x, this.guard.y);
    ctx.fillStyle = this.guard.state === 'STUNNED' ? palette.danger : palette.inkDark;
    ctx.fillRect(-18, -96, 36, 96);

    if (this.guard.state === 'TELEGRAPH') {
      ctx.strokeStyle = palette.danger;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -112, 8 + this.guard.telegraphProgress * 10, 0, Math.PI * 2);
      ctx.stroke();
    } else if (this.guard.state === 'ATTACK_ACTIVE') {
      ctx.strokeStyle = palette.danger;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(this.guard.facing * 14, -58);
      ctx.lineTo(this.guard.facing * COMBAT_CONFIG.guard.attackRangePx, -58);
      ctx.stroke();
    }

    ctx.fillStyle = palette.inkDark;
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const tag = this.guard.isFinisherOpen ? 'GOLPE FINAL!' : `${this.guard.state} (${this.guard.health.toFixed(1)} HP)`;
    ctx.fillText(tag, 0, -126);
    ctx.restore();
  }
}
