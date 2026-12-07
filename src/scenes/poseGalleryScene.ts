import { COMBAT_CONFIG } from '../combat/config';
import type { Scene } from '../core/scene';
import type { Camera2D } from '../rendering/camera';
import {
  drawSumieCharacter,
  GUARD_POSES,
  REN_KEY_POSES,
  REN_POSES,
  SASAKI_KEY_POSES,
  SASAKI_POSES,
  type CharacterKind,
  type CharacterPose,
} from '../rendering/sumieCharacter';

interface GallerySlot {
  readonly label: string;
  readonly pose: CharacterPose;
  readonly visualStyle: 'painted' | 'legacy';
  readonly telegraph?: boolean;
  readonly parryGlow?: boolean;
  readonly highlightDanger?: boolean;
  readonly alpha?: number;
}

interface GalleryRow {
  readonly title: string;
  readonly kind: CharacterKind;
  readonly facing: 1 | -1;
  readonly slots: ReadonlyArray<GallerySlot>;
}

const GALLERY_ROWS: ReadonlyArray<GalleryRow> = [
  {
    title: 'REN (ren-caminho-3.svg)',
    kind: 'ren',
    facing: 1,
    slots: [
      { label: 'Antigo (Guarda)', pose: REN_KEY_POSES.guard, visualStyle: 'legacy' },
      { label: 'Novo (Guarda)', pose: REN_KEY_POSES.guard, visualStyle: 'painted' },
      { label: 'Ataque leve', pose: REN_KEY_POSES.lightAttack, visualStyle: 'painted' },
      { label: 'Pesado', pose: REN_KEY_POSES.heavyAttack, visualStyle: 'painted' },
      { label: 'Aparo', pose: REN_KEY_POSES.parry, visualStyle: 'painted', parryGlow: true },
      { label: 'Esquiva', pose: REN_KEY_POSES.dodge, visualStyle: 'painted', alpha: 0.65 },
      { label: 'Atordoado', pose: REN_KEY_POSES.stunned, visualStyle: 'painted', highlightDanger: true },
    ],
  },
  {
    title: 'CAPITÃO SASAKI (sasaki-caminho-3.svg)',
    kind: 'sasaki',
    facing: -1,
    slots: [
      { label: 'Antigo (Guarda)', pose: SASAKI_KEY_POSES.guard, visualStyle: 'legacy' },
      { label: 'Novo (Guarda)', pose: SASAKI_KEY_POSES.guard, visualStyle: 'painted' },
      { label: 'Aviso Investida', pose: SASAKI_POSES.lungeWindup, visualStyle: 'painted', telegraph: true },
      { label: 'Investida', pose: SASAKI_POSES.lungeThrust, visualStyle: 'painted' },
      { label: 'Corte', pose: SASAKI_POSES.comboSlash1, visualStyle: 'painted' },
      { label: 'Atordoado', pose: SASAKI_KEY_POSES.stunned, visualStyle: 'painted', highlightDanger: true },
      { label: 'De joelhos', pose: SASAKI_KEY_POSES.kneeling, visualStyle: 'painted' },
    ],
  },
  {
    title: 'GUARDA DA MILÍCIA (guarda-caminho-3.svg)',
    kind: 'guard',
    facing: -1,
    slots: [
      { label: 'Antigo (Guarda)', pose: GUARD_POSES.idle, visualStyle: 'legacy' },
      { label: 'Novo (Guarda)', pose: GUARD_POSES.idle, visualStyle: 'painted' },
      { label: 'Aviso 600 ms', pose: GUARD_POSES.telegraph, visualStyle: 'painted', telegraph: true },
      { label: 'Ataque', pose: GUARD_POSES.attack, visualStyle: 'painted' },
      { label: 'Defesa', pose: REN_POSES.guard, visualStyle: 'painted' },
      { label: 'Atordoado', pose: GUARD_POSES.stunned, visualStyle: 'painted', highlightDanger: true },
      { label: 'Queda', pose: REN_POSES.dead, visualStyle: 'painted' },
    ],
  },
];

// Cena de depuração: "Galeria de Poses" comparando os 3 personagens em peças pintadas
// lado a lado com o antigo (geométrico) de cada um na primeira coluna.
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
    ctx.font = '800 15.5px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('GALERIA DE POSES — REN, CAPITÃO SASAKI E GUARDA (ANTIGO × PEÇAS PINTADAS)', 20, 24);

    ctx.fillStyle = palette.inkMid;
    ctx.font = '600 10.5px system-ui, sans-serif';
    ctx.fillText(
      'Coluna 1: visual antigo (geométrico) · Colunas 2–7: peças pintadas (guarda, aviso de ataque, ataques, atordoado e de joelhos/queda)',
      20,
      40,
    );

    const cols = 7;
    const marginX = 62;
    const usableW = Math.max(460, width - marginX * 2);
    const stepX = usableW / (cols - 1);

    // Linha vertical separando a coluna "Antigo" das colunas "Novo"
    const dividerX = marginX + stepX * 0.5;
    ctx.save();
    ctx.strokeStyle = 'rgba(75, 75, 75, 0.35)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(dividerX, 48);
    ctx.lineTo(dividerX, height - 10);
    ctx.stroke();
    ctx.restore();

    const rowFloors = [
      Math.round(height * 0.34),
      Math.round(height * 0.64),
      Math.round(height * 0.94),
    ];

    const glint = 0.5 + 0.5 * Math.sin(this.elapsedMs * 0.006);

    for (let r = 0; r < GALLERY_ROWS.length; r += 1) {
      const row = GALLERY_ROWS[r];
      const floorY = rowFloors[r];
      if (!row || floorY === undefined) continue;

      this.drawRowFloor(ctx, width, floorY, row.title);

      for (let c = 0; c < row.slots.length; c += 1) {
        const slot = row.slots[c];
        if (!slot) continue;
        const x = marginX + c * stepX;

        drawSumieCharacter(ctx, {
          x,
          y: floorY,
          facing: row.facing,
          pose: slot.pose,
          kind: row.kind,
          visualStyle: slot.visualStyle,
          parryGlow: slot.parryGlow,
          highlightDanger: slot.highlightDanger,
          telegraphGlint: slot.telegraph ? glint : 0,
          alpha: slot.alpha,
        });

        ctx.fillStyle = slot.visualStyle === 'legacy' ? palette.inkMid : palette.inkDark;
        ctx.font = slot.visualStyle === 'legacy' ? '600 10px system-ui, sans-serif' : '700 10px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText(slot.label, x, floorY + 14);
      }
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
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(18, floorY);
    ctx.lineTo(width - 18, floorY);
    ctx.stroke();

    ctx.fillStyle = palette.inkMid;
    ctx.font = '800 10px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(rowTitle, 20, floorY - 104);
  }
}
