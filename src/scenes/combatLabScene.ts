import { COMBAT_CONFIG } from '../combat/config';
import type { Scene } from '../core/scene';
import type { Camera2D } from '../rendering/camera';

// Cena do laboratório de combate (evoluirá ao longo das tarefas 2 a 7).
export class CombatLabScene implements Scene {
  private elapsedMs = 0;

  updateFixed(dtMs: number): void {
    this.elapsedMs += dtMs;
  }

  render(ctx: CanvasRenderingContext2D, camera: Camera2D): void {
    const { palette, world } = COMBAT_CONFIG;

    ctx.save();
    ctx.fillStyle = palette.paper;
    ctx.fillRect(0, 0, camera.viewWidth, camera.viewHeight);

    ctx.translate(-camera.x + camera.offsetX, -camera.y + camera.offsetY);

    // Chão de madeira simples (base do dojo)
    ctx.fillStyle = palette.inkLight;
    ctx.fillRect(0, world.floorY, world.width, world.height + camera.bottomPad - world.floorY);

    ctx.strokeStyle = palette.inkDark;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, world.floorY);
    ctx.lineTo(world.width, world.floorY);
    ctx.stroke();

    // Tábuas do piso em perspectiva leve
    ctx.strokeStyle = palette.inkMid;
    ctx.lineWidth = 1;
    for (let x = 60; x < world.width; x += 90) {
      ctx.beginPath();
      ctx.moveTo(x, world.floorY);
      ctx.lineTo(x - 24, world.height + camera.bottomPad);
      ctx.stroke();
    }

    // Marcações de limite da arena
    ctx.strokeStyle = palette.inkMid;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(world.leftWallX, world.floorY - 120);
    ctx.lineTo(world.leftWallX, world.floorY);
    ctx.moveTo(world.rightWallX, world.floorY - 120);
    ctx.lineTo(world.rightWallX, world.floorY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Pulso discreto no centro confirmando que o passo fixo de 60 Hz está ativo
    const pulse = 0.5 + 0.5 * Math.sin(this.elapsedMs * 0.004);
    ctx.fillStyle = palette.inkDark;
    ctx.font = '700 20px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Laboratório de Combate — M0', world.width / 2, 72);

    ctx.fillStyle = palette.inkMid;
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(
      `Passo fixo 60 Hz ativo · pulso ${pulse.toFixed(2)}`,
      world.width / 2,
      98,
    );

    ctx.restore();
  }
}
