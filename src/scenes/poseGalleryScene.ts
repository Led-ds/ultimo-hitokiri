import { COMBAT_CONFIG } from '../combat/config';
import type { Scene } from '../core/scene';
import type { Camera2D } from '../rendering/camera';
import {
  drawSumieCharacter,
  GALLERY_POSE_LIST,
  REN_KEY_POSES,
  SASAKI_KEY_POSES,
} from '../rendering/sumieCharacter';

// Cena de depuração: "Galeria de Poses" lado a lado para validar silhuetas,
// proporções e legibilidade das poses-chave de Ren e do Capitão Sasaki.
export class PoseGalleryScene implements Scene {
  private elapsedMs = 0;

  updateFixed(dtMs: number): void {
    this.elapsedMs += dtMs;
  }

  render(ctx: CanvasRenderingContext2D, camera: Camera2D): void {
    const { palette } = COMBAT_CONFIG;
    const width = camera.viewWidth;
    const height = camera.viewHeight;

    ctx.save();
    ctx.fillStyle = palette.paper;
    ctx.fillRect(0, 0, width, height);

    // Cabeçalho
    ctx.fillStyle = palette.inkDark;
    ctx.font = '800 18px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('GALERIA DE POSES — REN & CAPITÃO SASAKI (M0.1)', 24, 34);

    ctx.fillStyle = palette.inkMid;
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillText(
      'Silhuetas lado a lado · Ren (escala 1,00 · coque + fita) · Capitão Sasaki (escala 1,09 · haori de milícia + faixa na testa)',
      24,
      54,
    );

    const cols = GALLERY_POSE_LIST.length;
    const marginX = 58;
    const usableW = Math.max(400, width - marginX * 2);
    const stepX = usableW / Math.max(1, cols - 1);

    const renFloorY = Math.round(height * 0.44);
    const sasakiFloorY = Math.round(height * 0.85);

    this.drawRowFloor(ctx, width, renFloorY, 'REN');
    this.drawRowFloor(ctx, width, sasakiFloorY, 'CAPITÃO SASAKI');

    // Pulso discreto no brilho de aviso para demonstrar a pose de ataque pesado
    const glint = 0.5 + 0.5 * Math.sin(this.elapsedMs * 0.005);

    for (let i = 0; i < cols; i += 1) {
      const entry = GALLERY_POSE_LIST[i];
      if (!entry) continue;
      const x = marginX + i * stepX;

      // Linha de Ren
      drawSumieCharacter(ctx, {
        x,
        y: renFloorY,
        facing: 1,
        pose: REN_KEY_POSES[entry.key],
        kind: 'ren',
        parryGlow: entry.key === 'parry',
        highlightDanger: entry.key === 'stunned',
        alpha: entry.key === 'dodge' ? 0.55 : 1,
      });

      // Linha de Capitão Sasaki
      drawSumieCharacter(ctx, {
        x,
        y: sasakiFloorY,
        facing: -1,
        pose: SASAKI_KEY_POSES[entry.key],
        kind: 'sasaki',
        parryGlow: entry.key === 'parry',
        highlightDanger: entry.key === 'stunned',
        telegraphGlint: entry.key === 'heavyAttack' ? glint : 0,
      });

      // Rótulo da pose abaixo de cada linha
      ctx.fillStyle = palette.inkDark;
      ctx.font = '700 11px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(entry.label, x, renFloorY + 20);
      ctx.fillText(entry.label, x, sasakiFloorY + 20);
    }

    ctx.restore();
  }

  private drawRowFloor(
    ctx: CanvasRenderingContext2D,
    width: number,
    floorY: number,
    rowTitle: string,
  ): void {
    const { palette } = COMBAT_CONFIG;

    ctx.strokeStyle = palette.inkDark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(20, floorY);
    ctx.lineTo(width - 20, floorY);
    ctx.stroke();

    ctx.fillStyle = palette.inkMid;
    ctx.font = '800 11px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(rowTitle, 24, floorY - 122);
  }
}
