import { COMBAT_CONFIG } from '../combat/config';
import { CombatWorld, type CombatEvent } from '../combat/combatWorld';
import type { Scene } from '../core/scene';
import type { InputManager } from '../input/inputManager';
import type { Camera2D } from '../rendering/camera';
import { SumieEnvironment } from '../rendering/environment';
import { InkEffectsSystem } from '../rendering/inkEffects';
import { sampleRenAnimatedPose } from '../rendering/characterAnimator';
import {
  drawSumieCharacter,
  sampleGuardPose,
} from '../rendering/sumieCharacter';

interface FloatingCallout {
  text: string;
  x: number;
  y: number;
  remainingMs: number;
  danger: boolean;
}

// Cena do laboratório de combate com visual sumi-e completo:
// recortes articulados interpolados, rastro em pincelada, manchas de tinta, piso de madeira e chuva leve.
export class CombatLabScene implements Scene {
  private readonly input: InputManager;
  private readonly camera: Camera2D;
  readonly world = new CombatWorld();

  private readonly environment = new SumieEnvironment();
  private readonly inkFx = new InkEffectsSystem();
  private readonly callouts: FloatingCallout[] = [];
  private visualTimeMs = 0;

  constructor(input: InputManager, camera: Camera2D) {
    this.input = input;
    this.camera = camera;
  }

  setParryWindowMs(ms: number): void {
    this.world.setParryWindowMs(ms);
  }

  updateFixed(dtMs: number): void {
    const frame = this.input.currentFrame;
    const result = this.world.step(dtMs, frame);

    for (const action of result.consumedActions) {
      this.input.consume(action);
    }

    for (const ev of result.events) {
      this.handleCombatEvent(ev);
    }

    if (!result.frozenByHitstop) {
      this.visualTimeMs += dtMs;
      this.environment.update(dtMs);
    }

    this.inkFx.update(dtMs);

    for (let i = this.callouts.length - 1; i >= 0; i -= 1) {
      const c = this.callouts[i];
      if (!c) continue;
      c.remainingMs -= dtMs;
      c.y -= 0.025 * dtMs;
      if (c.remainingMs <= 0) {
        this.callouts.splice(i, 1);
      }
    }

    const focusX =
      this.world.guard.state !== 'DEAD' && Math.abs(this.world.ren.x - this.world.guard.x) < 380
        ? (this.world.ren.x + this.world.guard.x) * 0.5
        : this.world.ren.x;
    this.camera.follow(focusX, COMBAT_CONFIG.world.floorY - 60, 0.1);
  }

  render(ctx: CanvasRenderingContext2D, camera: Camera2D): void {
    const { palette } = COMBAT_CONFIG;

    ctx.save();
    ctx.fillStyle = palette.paper;
    ctx.fillRect(0, 0, camera.viewWidth, camera.viewHeight);
    ctx.translate(-camera.x + camera.offsetX, -camera.y + camera.offsetY);

    // 1. Cenário sumi-e (papel + montanhas + madeira)
    this.environment.renderBackground(ctx, camera);

    // 2. Boneco de treino
    this.environment.renderTrainingDummy(ctx, this.world.dummy);

    // 3. Guarda inimigo (recorte articulado + rastro)
    const guard = this.world.guard;
    if (guard.state !== 'DEAD') {
      const guardPose = sampleGuardPose(guard, this.visualTimeMs);
      const guardSword = drawSumieCharacter(ctx, {
        x: guard.x,
        y: guard.y,
        facing: guard.facing,
        pose: guardPose,
        kind: 'guard',
        highlightDanger: guard.state === 'STUNNED',
        telegraphGlint: guard.state === 'TELEGRAPH' ? guard.telegraphProgress : 0,
      });

      if (guard.state === 'ATTACK_ACTIVE') {
        this.inkFx.addSwordTrail(
          'guard',
          guardSword.baseX,
          guardSword.baseY,
          guardSword.tipX,
          guardSword.tipY,
          true,
        );
      }
    } else {
      ctx.fillStyle = palette.inkMid;
      ctx.font = '700 13px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        `Guarda retorna em ${(guard.respawnRemainingMs / 1000).toFixed(1)} s`,
        guard.x,
        guard.y - 36,
      );
    }

    // 4. Ren (recorte articulado + rastro de pincelada)
    const ren = this.world.ren;
    const renPose = sampleRenAnimatedPose(ren, this.visualTimeMs);
    const renSword = drawSumieCharacter(ctx, {
      x: ren.x,
      y: ren.y,
      facing: ren.fsm.facing,
      pose: renPose,
      kind: 'ren',
      alpha: ren.fsm.isInvulnerable ? 0.48 : 1,
      highlightDanger: ren.fsm.state === 'STAGGER' || ren.fsm.state === 'DEAD',
      parryGlow: ren.fsm.state === 'PARRY',
    });

    if (ren.fsm.attackPhase === 'active') {
      this.inkFx.addSwordTrail(
        'ren',
        renSword.baseX,
        renSword.baseY,
        renSword.tipX,
        renSword.tipY,
        ren.fsm.state === 'ATTACK_HEAVY',
      );
    }

    // 5. Efeitos de tinta (rastros, respingos e anéis de impacto)
    this.inkFx.render(ctx);

    // 6. Chuva leve visual
    this.environment.renderRain(ctx);

    // 7. Avisos flutuantes
    this.renderCallouts(ctx);

    ctx.restore();

    // 8. HUD mínimo (corações + barras de postura)
    this.renderHud(ctx, camera);
  }

  private handleCombatEvent(ev: CombatEvent): void {
    if (ev.shakeMagnitudePx > 0 && ev.shakeDurationMs > 0) {
      this.camera.triggerShake(ev.shakeMagnitudePx, ev.shakeDurationMs);
    }

    switch (ev.kind) {
      case 'light_hit':
      case 'dummy_hit':
        this.inkFx.spawnInkBurst(ev.x, ev.y, 10, false);
        break;
      case 'heavy_hit':
      case 'guard_broken':
      case 'finisher':
        this.inkFx.spawnInkBurst(ev.x, ev.y, 20, true);
        this.inkFx.spawnImpactRing(ev.x, ev.y, true);
        break;
      case 'parry_perfect':
        this.inkFx.spawnInkBurst(ev.x, ev.y, 14, true);
        this.inkFx.spawnImpactRing(ev.x, ev.y, true);
        break;
      case 'guarded_hit':
        this.inkFx.spawnInkBurst(ev.x, ev.y, 6, false);
        this.inkFx.spawnImpactRing(ev.x, ev.y, false);
        break;
      case 'ren_damaged':
        this.inkFx.spawnInkBurst(ev.x, ev.y, 14, true);
        break;
      default:
        break;
    }

    if (ev.label) {
      this.callouts.push({
        text: ev.label,
        x: ev.x,
        y: ev.y - 26,
        remainingMs: 750,
        danger:
          ev.kind === 'parry_perfect' ||
          ev.kind === 'finisher' ||
          ev.kind === 'posture_broken' ||
          ev.kind === 'guard_broken' ||
          ev.kind === 'heavy_hit',
      });
    }
  }

  private renderCallouts(ctx: CanvasRenderingContext2D): void {
    const { palette } = COMBAT_CONFIG;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '900 15px Georgia, serif';
    for (const c of this.callouts) {
      ctx.globalAlpha = Math.min(1, c.remainingMs / 250);
      ctx.fillStyle = c.danger ? palette.danger : palette.inkDark;
      ctx.fillText(c.text, c.x, c.y);
    }
    ctx.restore();
  }

  private renderHud(ctx: CanvasRenderingContext2D, camera: Camera2D): void {
    const { palette } = COMBAT_CONFIG;
    const ren = this.world.ren;
    const guard = this.world.guard;

    ctx.save();

    const leftX = 20;
    const topY = 18;
    ctx.fillStyle = palette.inkDark;
    ctx.font = '800 12px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('REN', leftX, topY + 10);

    for (let i = 0; i < COMBAT_CONFIG.ren.maxHealth; i += 1) {
      const fill = Math.max(0, Math.min(1, ren.fsm.health - i));
      this.drawHeart(ctx, leftX + 44 + i * 20, topY + 6, 7, fill);
    }

    this.drawPostureBar(ctx, leftX, topY + 20, 146, 8, ren.fsm.posture.ratio, 'Postura');

    const centerX = camera.viewWidth * 0.5;
    if (guard.state !== 'DEAD') {
      const barW = 190;
      const gx = centerX - barW * 0.5;
      ctx.fillStyle = palette.inkDark;
      ctx.font = '800 12px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        guard.isFinisherOpen ? 'GUARDA — ATORDOADO! (GOLPE FINAL)' : 'GUARDA',
        centerX,
        topY + 10,
      );

      ctx.fillStyle = 'rgba(23, 23, 23, 0.18)';
      ctx.fillRect(gx, topY + 15, barW, 6);
      ctx.fillStyle = palette.inkDark;
      ctx.fillRect(gx, topY + 15, barW * (guard.health / COMBAT_CONFIG.guard.maxHealth), 6);

      this.drawPostureBar(ctx, gx, topY + 25, barW, 8, guard.posture.ratio, '');
    }

    // Dica discreta de controles no computador (some quando controles de toque estão ativos)
    if (!this.input.touch.isVisible) {
      ctx.fillStyle = palette.inkMid;
      ctx.font = '600 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        'A/D ou ←/→: andar · J: corte (segure: pesado) · K: aparo/guarda · L: esquiva',
        centerX,
        camera.viewHeight - 14,
      );
    }

    ctx.restore();
  }

  private drawHeart(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    size: number,
    fillRatio: number,
  ): void {
    const { palette } = COMBAT_CONFIG;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.beginPath();
    ctx.moveTo(0, size * 0.7);
    ctx.bezierCurveTo(-size, 0, -size, -size * 0.85, 0, -size * 0.25);
    ctx.bezierCurveTo(size, -size * 0.85, size, 0, 0, size * 0.7);
    ctx.closePath();

    ctx.fillStyle = 'rgba(23, 23, 23, 0.14)';
    ctx.fill();

    if (fillRatio > 0) {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = palette.danger;
      ctx.fillRect(-size, size * 0.7 - size * 1.6 * fillRatio, size * 2, size * 1.6);
      ctx.restore();
    }

    ctx.strokeStyle = palette.inkDark;
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.restore();
  }

  private drawPostureBar(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    ratio: number,
    label: string,
  ): void {
    const { palette } = COMBAT_CONFIG;
    ctx.fillStyle = 'rgba(23, 23, 23, 0.15)';
    ctx.fillRect(x, y, width, height);

    ctx.fillStyle = ratio >= 0.7 ? palette.danger : palette.inkMid;
    ctx.fillRect(x, y, width * Math.max(0, Math.min(1, ratio)), height);

    ctx.strokeStyle = palette.inkDark;
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, width, height);

    if (label) {
      ctx.fillStyle = palette.inkMid;
      ctx.font = '600 10px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(label, x, y + height + 11);
    }
  }
}
