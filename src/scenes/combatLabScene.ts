import { COMBAT_CONFIG } from '../combat/config';
import type { Scene } from '../core/scene';
import { RenEntity } from '../entities/ren';
import type { InputManager } from '../input/inputManager';
import type { Camera2D } from '../rendering/camera';

// Cena do laboratório de combate (nesta etapa, com a máquina de estados completa de Ren).
export class CombatLabScene implements Scene {
  private readonly input: InputManager;
  readonly ren = new RenEntity(320, COMBAT_CONFIG.world.floorY);

  constructor(input: InputManager) {
    this.input = input;
  }

  setParryWindowMs(ms: number): void {
    this.ren.fsm.setParryWindowMs(ms);
  }

  updateFixed(dtMs: number): void {
    const frame = this.input.currentFrame;
    const stepResult = this.ren.update(dtMs, frame);
    for (const action of stepResult.consumedActions) {
      this.input.consume(action);
    }
  }

  render(ctx: CanvasRenderingContext2D, camera: Camera2D): void {
    const { palette, world } = COMBAT_CONFIG;

    ctx.save();
    ctx.fillStyle = palette.paper;
    ctx.fillRect(0, 0, camera.viewWidth, camera.viewHeight);

    ctx.translate(-camera.x + camera.offsetX, -camera.y + camera.offsetY);

    ctx.fillStyle = palette.inkLight;
    ctx.fillRect(0, world.floorY, world.width, world.height + camera.bottomPad - world.floorY);

    ctx.strokeStyle = palette.inkDark;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, world.floorY);
    ctx.lineTo(world.width, world.floorY);
    ctx.stroke();

    // Silhueta provisória de Ren (substituída pelos recortes articulados sumi-e na Tarefa 7)
    const { state, facing, attackPhase, lightComboStep } = this.ren.fsm;
    ctx.save();
    ctx.translate(this.ren.x, this.ren.y);
    if (this.ren.fsm.isInvulnerable) {
      ctx.globalAlpha = 0.45;
    }
    ctx.fillStyle = state === 'STAGGER' || state === 'DEAD' ? palette.danger : palette.inkDark;
    ctx.fillRect(-16, -92, 32, 92);

    // Espada / arco de golpe provisório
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

    ctx.fillStyle = palette.inkDark;
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const comboSuffix = state === 'ATTACK_LIGHT' ? ` (${lightComboStep}/3)` : '';
    ctx.fillText(`Ren: ${state}${comboSuffix}`, this.ren.x, this.ren.y - 108);

    ctx.restore();
  }
}
