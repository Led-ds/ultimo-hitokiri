import { COMBAT_CONFIG } from '../combat/config';
import type { Scene } from '../core/scene';
import type { InputManager } from '../input/inputManager';
import type { Camera2D } from '../rendering/camera';

// Cena do laboratório de combate (nesta tarefa, valida o movimento e comandos unificados).
export class CombatLabScene implements Scene {
  private readonly input: InputManager;
  private markerX = 360;
  private lastActionLabel = '—';

  constructor(input: InputManager) {
    this.input = input;
  }

  updateFixed(dtMs: number): void {
    const frame = this.input.currentFrame;
    const dtSec = dtMs / 1000;

    this.markerX += frame.moveX * COMBAT_CONFIG.ren.moveSpeedPxPerSec * dtSec;
    this.markerX = Math.max(
      COMBAT_CONFIG.world.leftWallX,
      Math.min(COMBAT_CONFIG.world.rightWallX, this.markerX),
    );

    if (frame.lightAttackPressed) {
      this.lastActionLabel = 'Corte leve';
      this.input.consume('lightAttack');
    } else if (frame.heavyAttackPressed) {
      this.lastActionLabel = 'Corte pesado (300 ms)';
      this.input.consume('heavyAttack');
    } else if (frame.guardPressed) {
      this.lastActionLabel = 'Aparo / Guarda';
      this.input.consume('guard');
    } else if (frame.dodgePressed) {
      this.lastActionLabel = 'Esquiva';
      this.input.consume('dodge');
    } else if (frame.guardHeld) {
      this.lastActionLabel = 'Defendendo';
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

    // Marcador provisório de Ren para validar entrada horizontal + ações
    ctx.fillStyle = palette.inkDark;
    ctx.fillRect(this.markerX - 16, world.floorY - 90, 32, 90);

    ctx.fillStyle = palette.inkDark;
    ctx.font = '700 18px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Último comando: ${this.lastActionLabel}`, world.width / 2, 72);

    ctx.restore();
  }
}
