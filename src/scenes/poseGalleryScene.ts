import { COMBAT_CONFIG } from '../combat/config';
import type { Scene } from '../core/scene';
import type { Camera2D } from '../rendering/camera';
import {
  drawSumieCharacter,
  GALLERY_POSE_LIST,
  REN_KEY_POSES,
  SASAKI_KEY_POSES,
} from '../rendering/sumieCharacter';

// Cena de depuração: "Galeria de Poses" lado a lado para comparar o Ren novo (peças pintadas)
// com o Ren antigo (geométrico) e conferir as poses do Capitão Sasaki.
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
    ctx.font = '800 16px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('GALERIA DE POSES — COMPARAÇÃO REN NOVO × ANTIGO & SASAKI', 22, 26);

    ctx.fillStyle = palette.inkMid;
    ctx.font = '600 10.5px system-ui, sans-serif';
    ctx.fillText(
      'Linha 1: Ren novo (peças pintadas ren-caminho-3.svg) · Linha 2: Ren antigo (geométrico) · Linha 3: Capitão Sasaki',
      22,
      42,
    );

    const cols = GALLERY_POSE_LIST.length;
    const marginX = 56;
    const usableW = Math.max(400, width - marginX * 2);
    const stepX = usableW / Math.max(1, cols - 1);

    const renNewFloorY = Math.round(height * 0.34);
    const renOldFloorY = Math.round(height * 0.64);
    const sasakiFloorY = Math.round(height * 0.94);

    this.drawRowFloor(ctx, width, renNewFloorY, 'REN — NOVO (PEÇAS PINTADAS)');
    this.drawRowFloor(ctx, width, renOldFloorY, 'REN — ANTIGO (GEOMÉTRICO)');
    this.drawRowFloor(ctx, width, sasakiFloorY, 'CAPITÃO SASAKI');

    const glint = 0.5 + 0.5 * Math.sin(this.elapsedMs * 0.005);

    for (let i = 0; i < cols; i += 1) {
      const entry = GALLERY_POSE_LIST[i];
      if (!entry) continue;
      const x = marginX + i * stepX;

      // Linha 1: Ren novo (peças pintadas)
      drawSumieCharacter(ctx, {
        x,
        y: renNewFloorY,
        facing: 1,
        pose: REN_KEY_POSES[entry.key],
        kind: 'ren',
        renStyle: 'painted',
        parryGlow: entry.key === 'parry',
        highlightDanger: entry.key === 'stunned',
        alpha: entry.key === 'dodge' ? 0.55 : 1,
      });

      // Linha 2: Ren antigo (geométrico) para comparação lado a lado
      drawSumieCharacter(ctx, {
        x,
        y: renOldFloorY,
        facing: 1,
        pose: REN_KEY_POSES[entry.key],
        kind: 'ren',
        renStyle: 'legacy',
        parryGlow: entry.key === 'parry',
        highlightDanger: entry.key === 'stunned',
        alpha: entry.key === 'dodge' ? 0.55 : 1,
      });

      // Linha 3: Capitão Sasaki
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

      // Rótulos das poses
      ctx.fillStyle = palette.inkDark;
      ctx.font = '700 10.5px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(entry.label, x, renNewFloorY + 15);
      ctx.fillText(entry.label, x, renOldFloorY + 15);
      ctx.fillText(entry.label, x, sasakiFloorY + 15);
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
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(20, floorY);
    ctx.lineTo(width - 20, floorY);
    ctx.stroke();

    ctx.fillStyle = palette.inkMid;
    ctx.font = '800 10px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(rowTitle, 22, floorY - 102);
  }
}
