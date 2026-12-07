import { COMBAT_CONFIG } from '../combat/config';
import { CombatWorld, type CombatEvent } from '../combat/combatWorld';
import type { Scene } from '../core/scene';
import type { InputManager } from '../input/inputManager';
import type { Camera2D } from '../rendering/camera';

interface FloatingCallout {
  text: string;
  x: number;
  y: number;
  remainingMs: number;
  danger: boolean;
}

// Cena do laboratório de combate: integra CombatWorld, tremor de câmera, HUD mínimo e avisos.
export class CombatLabScene implements Scene {
  private readonly input: InputManager;
  private readonly camera: Camera2D;
  readonly world = new CombatWorld();

  private readonly callouts: FloatingCallout[] = [];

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

    // Atualiza avisos flutuantes mesmo durante hitstop curto para fluidez visual
    for (let i = this.callouts.length - 1; i >= 0; i -= 1) {
      const c = this.callouts[i];
      if (!c) continue;
      c.remainingMs -= dtMs;
      c.y -= 0.025 * dtMs;
      if (c.remainingMs <= 0) {
        this.callouts.splice(i, 1);
      }
    }

    // Câmera acompanha ponto focal entre Ren e o Guarda (ou Ren perto do boneco)
    const focusX =
      this.world.guard.state !== 'DEAD' && Math.abs(this.world.ren.x - this.world.guard.x) < 380
        ? (this.world.ren.x + this.world.guard.x) * 0.5
        : this.world.ren.x;
    this.camera.follow(focusX, COMBAT_CONFIG.world.floorY - 60, 0.1);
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

    this.renderDummyPlaceholder(ctx);
    this.renderRenPlaceholder(ctx);
    this.renderGuardPlaceholder(ctx);
    this.renderCallouts(ctx);

    ctx.restore();

    // HUD mínimo fixo na tela (corações de Ren + barras de postura)
    this.renderHud(ctx, camera);
  }

  private handleCombatEvent(ev: CombatEvent): void {
    if (ev.shakeMagnitudePx > 0 && ev.shakeDurationMs > 0) {
      this.camera.triggerShake(ev.shakeMagnitudePx, ev.shakeDurationMs);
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

    // --- Ren (canto superior esquerdo): 5 corações + barra de postura ---
    const leftX = 20;
    const topY = 18;
    ctx.fillStyle = palette.inkDark;
    ctx.font = '800 12px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('REN', leftX, topY + 10);

    // 5 corações desenhados em vetor simples (suporta frações de defesa)
    for (let i = 0; i < COMBAT_CONFIG.ren.maxHealth; i += 1) {
      const fill = Math.max(0, Math.min(1, ren.fsm.health - i));
      this.drawHeart(ctx, leftX + 44 + i * 20, topY + 6, 7, fill);
    }

    // Barra de postura de Ren
    this.drawPostureBar(ctx, leftX, topY + 20, 146, 8, ren.fsm.posture.ratio, 'Postura');

    // --- Guarda (centro superior): vida + barra de postura ---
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

      // Vida do guarda
      ctx.fillStyle = 'rgba(23, 23, 23, 0.18)';
      ctx.fillRect(gx, topY + 15, barW, 6);
      ctx.fillStyle = palette.inkDark;
      ctx.fillRect(gx, topY + 15, barW * (guard.health / COMBAT_CONFIG.guard.maxHealth), 6);

      // Postura do guarda
      this.drawPostureBar(ctx, gx, topY + 25, barW, 8, guard.posture.ratio, '');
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

  private renderDummyPlaceholder(ctx: CanvasRenderingContext2D): void {
    const { palette } = COMBAT_CONFIG;
    const dummy = this.world.dummy;
    const shakeX = dummy.hitShakeMs > 0 ? Math.sin(dummy.hitShakeMs * 0.25) * 4 : 0;

    ctx.save();
    ctx.translate(dummy.x + shakeX, dummy.y);

    ctx.fillStyle = palette.inkMid;
    ctx.fillRect(-10, -86, 20, 86);
    ctx.fillRect(-26, -68, 52, 12);
    ctx.beginPath();
    ctx.arc(0, -96, 12, 0, Math.PI * 2);
    ctx.fill();

    if (dummy.phase === 'TELEGRAPH') {
      ctx.strokeStyle = palette.danger;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(28, -64, 10 + dummy.telegraphProgress * 12, 0, Math.PI * 2);
      ctx.stroke();
    } else if (dummy.phase === 'FAKE_IMPACT') {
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

    if (dummy.lastDamagePopup) {
      ctx.fillStyle = palette.danger;
      ctx.font = '800 14px system-ui, sans-serif';
      ctx.fillText(dummy.lastDamagePopup.label, 0, -134);
    }

    if (dummy.lastParryFeedback) {
      const fb = dummy.lastParryFeedback;
      ctx.fillStyle = fb.grade === 'perfeito' ? palette.inkDark : palette.danger;
      ctx.font = '800 14px system-ui, sans-serif';
      ctx.fillText(fb.label, 0, -154);
    }

    ctx.restore();
  }

  private renderRenPlaceholder(ctx: CanvasRenderingContext2D): void {
    const { palette } = COMBAT_CONFIG;
    const ren = this.world.ren;
    const { state, facing, attackPhase } = ren.fsm;
    ctx.save();
    ctx.translate(ren.x, ren.y);
    if (ren.fsm.isInvulnerable) ctx.globalAlpha = 0.45;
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
    const guard = this.world.guard;
    if (guard.state === 'DEAD') {
      ctx.fillStyle = palette.inkMid;
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        `Guarda retorna em ${(guard.respawnRemainingMs / 1000).toFixed(1)} s`,
        guard.x,
        guard.y - 36,
      );
      return;
    }

    ctx.save();
    ctx.translate(guard.x, guard.y);
    ctx.fillStyle = guard.state === 'STUNNED' ? palette.danger : palette.inkDark;
    ctx.fillRect(-18, -96, 36, 96);

    if (guard.state === 'TELEGRAPH') {
      ctx.strokeStyle = palette.danger;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -112, 8 + guard.telegraphProgress * 10, 0, Math.PI * 2);
      ctx.stroke();
    } else if (guard.state === 'ATTACK_ACTIVE') {
      ctx.strokeStyle = palette.danger;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(guard.facing * 14, -58);
      ctx.lineTo(guard.facing * COMBAT_CONFIG.guard.attackRangePx, -58);
      ctx.stroke();
    }

    ctx.restore();
  }
}
