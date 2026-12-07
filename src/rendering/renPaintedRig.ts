import { COMBAT_CONFIG } from '../combat/config';
import type { CharacterPose, SwordTipWorld } from './sumieCharacter';

// Escala de conversão das coordenadas do SVG referência (altura 238 px, chão y=282)
// para o mundo lógico do jogo (altura ~107 px).
export const REN_SVG_SCALE = 0.45;

// Metadados das peças do rig pintado de Ren (baseadas em ren-caminho-3.svg).
// Mantém referência explícita aos pivôs e às peças adicionais criadas no mesmo estilo.
export const REN_PAINTED_PARTS = {
  bainha: { pivotX: 168, pivotY: 180, fromReference: true },
  hakamaBackLeg: { pivotX: 182, pivotY: 182, fromReference: true },
  hakamaFrontLeg: { pivotX: 204, pivotY: 182, fromReference: true },
  hakamaHipBridge: { pivotX: 192, pivotY: 182, fromReference: false },
  pes: { pivotX: 192, pivotY: 280, fromReference: true },
  tronco: { pivotX: 191, pivotY: 178, fromReference: true },
  faixaObi: { pivotX: 192, pivotY: 178, fromReference: true },
  cabeca: { pivotX: 191, pivotY: 96, fromReference: true },
  backArmSleeve: { pivotX: 176, pivotY: 108, fromReference: false },
  frontUpperSleeve: { pivotX: 205, pivotY: 108, fromReference: true },
  frontForearmSleeve: { pivotX: 222, pivotY: 126, fromReference: false },
  maos: { pivotX: 237, pivotY: 139, fromReference: true },
  espada: { pivotX: 237, pivotY: 139, fromReference: true },
} as const;

interface CompiledRenPaths {
  // Bainha (origem em 168, 180)
  scabbardBody: Path2D;
  scabbardTip: Path2D;
  // Hakama — perna de trás (origem no quadril esquerdo 182, 182)
  backLegCloth: Path2D;
  backLegFold: Path2D;
  backFoot: Path2D;
  // Hakama — perna da frente (origem no quadril direito 204, 182)
  frontLegCloth: Path2D;
  frontLegFold: Path2D;
  frontFoot: Path2D;
  // Ponte de tecido no quadril para não abrir fresta em poses extremas (origem 192, 182)
  hipBridge: Path2D;
  // Tronco sem as mangas fixas + gola branca em V (origem na cintura 191, 178)
  torsoCloth: Path2D;
  collarV: Path2D;
  // Faixa vermelha obi (origem na cintura 192, 178)
  obiCloth: Path2D;
  // Cabeça de perfil + cabelo + coque + olho + boca (origem no pescoço 191, 96)
  headFace: Path2D;
  headHair: Path2D;
  headBun: Path2D;
  headEye: Path2D;
  headMouth: Path2D;
  // Mangas articuladas (origem na articulação, apontando ao longo do eixo +X)
  upperSleeve: Path2D;
  upperSleeveFold: Path2D;
  forearmSleeve: Path2D;
  forearmSleeveFold: Path2D;
  // Espada alinhada ao eixo +X (origem na mão / empunhadura em 0, 0)
  swordHilt: Path2D;
  swordWrap: Path2D;
  swordBlade: Path2D;
  swordEdge: Path2D;
}

let cachedPaths: CompiledRenPaths | null = null;

// Compila todos os Path2D uma única vez para manter 60 fps estáveis sem alocações por quadro.
function getCompiledPaths(): CompiledRenPaths | null {
  if (cachedPaths) return cachedPaths;
  if (typeof Path2D === 'undefined') return null;

  // Helpers que transladam caminhos do SVG para o pivô local da peça (0, 0)
  // Todos os números abaixo são os caminhos exatos de ren-caminho-3.svg transladados pelo data-pivot.
  cachedPaths = {
    // Bainha: pivot (168, 180)
    scabbardBody: new Path2D('M0 0 Q-28 12 -56 34'),
    scabbardTip: new Path2D('M-54 32 L-60 37'),

    // Perna de trás da hakama: pivot (182, 182) -> comprimento vertical ~98 px no SVG
    backLegCloth: new Path2D('M-14 0 Q2 -4 14 2 Q12 46 2 96 Q-14 101 -31 97 Q-22 48 -14 0 Z'),
    backLegFold: new Path2D('M-1 10 Q-6 50 -14 90'),
    backFoot: new Path2D('M-34 97 L-12 99'),

    // Perna da frente da hakama: pivot (204, 182) -> comprimento vertical ~96 px no SVG
    frontLegCloth: new Path2D('M-14 2 Q0 -4 14 0 Q24 40 36 94 Q22 99 8 95 Q0 60 -9 30 Q-13 18 -14 2 Z'),
    frontLegFold: new Path2D('M3 10 Q10 50 22 90'),
    frontFoot: new Path2D('M4 97 L30 97'),

    // Ponte central do quadril da hakama: pivot (192, 182)
    hipBridge: new Path2D('M-22 0 Q0 -6 24 0 L18 32 Q0 28 -18 32 Z'),

    // Tronco do kimono: pivot na cintura (191, 178) -> ombros em y = -82
    torsoCloth: new Path2D(
      'M-19 0 L-22 -52 Q-20 -74 -13 -82 Q4 -77 16 -82 Q24 -72 24 -52 L21 0 Z',
    ),
    // Gola branca em V exata de ren-caminho-3.svg transladada de (191, 178)
    collarV: new Path2D('M-5 -81 L3 -56 L12 -81'),

    // Faixa vermelha obi exata de ren-caminho-3.svg transladada de (192, 178)
    obiCloth: new Path2D('M-23 -5 Q0 -10 23 -5 L21 6 Q0 1 -22 6 Z'),

    // Cabeça exata de ren-caminho-3.svg transladada do data-pivot (191, 96)
    headFace: new Path2D(
      'M-11 -34 Q5 -40 13 -28 L17 -20 L13 -18 L15 -12 Q11 -4 3 -2 L-7 -4 Q-17 -12 -15 -24 Z',
    ),
    headHair: new Path2D(
      'M-15 -20 Q-18 -38 1 -40 Q14 -38 15 -29 Q5 -33 -4 -29 Q-9 -23 -8 -12 Z',
    ),
    headBun: new Path2D('M-5 -39 Q-10 -52 4 -50 Q-1 -46 1 -39 Z'),
    headEye: new Path2D('M7 -23 L12 -22'),
    headMouth: new Path2D('M5 -9 L10 -10'),

    // Manga larga (segmento superior, eixo +X de 0 a 34 px em escala SVG)
    upperSleeve: new Path2D('M-8 -11 Q12 -14 34 -9 L32 13 Q10 18 -8 10 Z'),
    upperSleeveFold: new Path2D('M6 4 Q18 8 28 7'),

    // Antebraço / boca larga da manga (eixo +X de 0 a 32 px em escala SVG)
    forearmSleeve: new Path2D('M-5 -10 Q14 -12 31 -7 L29 11 Q10 22 -6 12 Z'),
    forearmSleeveFold: new Path2D('M4 6 Q16 11 25 8'),

    // Espada curva alinhada ao eixo +X (origem na mão em 0, 0; ponta em ~136, -6 em escala SVG -> ~61 px no mundo)
    swordHilt: new Path2D('M-16 0 L14 0'),
    swordWrap: new Path2D('M-11 -1 L-6 1 M-3 -1 L2 1 M5 -1 L10 1'),
    swordBlade: new Path2D('M18 0 Q78 -3 138 -11'),
    swordEdge: new Path2D('M21 -1.5 Q78 -4.5 134 -11.5'),
  };

  return cachedPaths;
}

export interface DrawRenPaintedOptions {
  readonly x: number;
  readonly y: number;
  readonly facing: 1 | -1;
  readonly pose: CharacterPose;
  readonly alpha?: number;
  readonly highlightDanger?: boolean;
  readonly parryGlow?: boolean;
}

// Calcula a posição da mão e da ponta da katana no mundo lógico (testável sem Canvas).
export function computeRenSwordWorld(opts: DrawRenPaintedOptions): SwordTipWorld {
  const hipY = -44 + opts.pose.hipDrop;
  const torsoLen = 36;
  const shoulderX = Math.sin(opts.pose.torsoLean) * torsoLen;
  const shoulderY = hipY - Math.cos(opts.pose.torsoLean) * torsoLen;

  const armLen = 28;
  const handX = shoulderX + 2 + Math.cos(opts.pose.frontArmAngle) * armLen;
  const handY = shoulderY + 4 + Math.sin(opts.pose.frontArmAngle) * armLen;

  const bladeWorldAngle = opts.pose.frontArmAngle + opts.pose.swordAngle;
  const bladeLen = 138 * REN_SVG_SCALE; // ~62.1 px (igual à katana do M0)
  const tipLocalX = handX + Math.cos(bladeWorldAngle) * bladeLen;
  const tipLocalY = handY + Math.sin(bladeWorldAngle) * bladeLen;

  return {
    baseX: opts.x + handX * opts.facing,
    baseY: opts.y + handY,
    tipX: opts.x + tipLocalX * opts.facing,
    tipY: opts.y + tipLocalY,
  };
}

// Desenha Ren usando as peças pintadas da referência ren-caminho-3.svg presas ao esqueleto articulado.
export function drawRenPainted(
  ctx: CanvasRenderingContext2D,
  opts: DrawRenPaintedOptions,
): SwordTipWorld {
  const paths = getCompiledPaths();
  const swordWorld = computeRenSwordWorld(opts);
  if (!paths) return swordWorld;

  const { palette } = COMBAT_CONFIG;
  const S = REN_SVG_SCALE;
  const pose = opts.pose;

  // Articulação do esqueleto no mundo lógico (exatamente os mesmos ossos de sumieCharacter.ts)
  const hipY = -44 + pose.hipDrop;
  const torsoLen = 36;
  const shoulderX = Math.sin(pose.torsoLean) * torsoLen;
  const shoulderY = hipY - Math.cos(pose.torsoLean) * torsoLen;

  const armLen = 28;
  const upperArmLen = 15;
  const frontShoulderX = shoulderX + 2;
  const frontShoulderY = shoulderY + 4;
  const frontHandX = frontShoulderX + Math.cos(pose.frontArmAngle) * armLen;
  const frontHandY = frontShoulderY + Math.sin(pose.frontArmAngle) * armLen;

  // Cotovelo suave da frente (leve dobra natural para trás/baixo para a manga não quebrar)
  const midFrontX = (frontShoulderX + frontHandX) * 0.5;
  const midFrontY = (frontShoulderY + frontHandY) * 0.5;
  const elbowBend = 4.5;
  const frontElbowX = midFrontX - Math.sin(pose.frontArmAngle) * elbowBend;
  const frontElbowY = midFrontY + Math.cos(pose.frontArmAngle) * elbowBend;

  // Braço de trás (dobrado junto ao tronco/empunhadura)
  const backShoulderX = shoulderX - 5;
  const backShoulderY = shoulderY + 5;
  const backHandX = backShoulderX + Math.cos(pose.backArmAngle) * 24;
  const backHandY = backShoulderY + Math.sin(pose.backArmAngle) * 24;

  const headX = shoulderX + Math.sin(pose.torsoLean + pose.headTilt) * 2;
  const headY = shoulderY - Math.cos(pose.torsoLean + pose.headTilt) * 2;

  const bladeWorldAngle = pose.frontArmAngle + pose.swordAngle;
  const inkFill = opts.highlightDanger ? palette.danger : palette.inkDark;
  const hakamaFill = opts.highlightDanger ? '#7A2323' : '#1f1f1f';

  // Comprimento adaptativo da perna quando Ren se agacha/ajoelha para o pé não atravessar o chão
  const legScaleY = Math.max(0.55, Math.min(1.05, Math.abs(hipY) / 44));

  ctx.save();
  ctx.translate(opts.x, opts.y);
  ctx.scale(opts.facing, 1);
  if (opts.alpha !== undefined) {
    ctx.globalAlpha = opts.alpha;
  }

  // 0. Sombra em tinta aguada no piso
  ctx.fillStyle = 'rgba(23, 23, 23, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 23, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // 1. BAINHA (presa à cintura, inclinada para trás)
  ctx.save();
  ctx.translate(-9, hipY + 1);
  ctx.rotate(pose.torsoLean * 0.45);
  ctx.scale(S, S);
  ctx.strokeStyle = inkFill;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.stroke(paths.scabbardBody);
  ctx.strokeStyle = palette.danger;
  ctx.lineWidth = 5;
  ctx.stroke(paths.scabbardTip);
  ctx.restore();

  // 2. BRAÇO / MANGA DE TRÁS (atrás do tronco)
  drawTwoSegmentSleeve(
    ctx,
    paths,
    backShoulderX,
    backShoulderY,
    (backShoulderX + backHandX) * 0.5 - 2,
    (backShoulderY + backHandY) * 0.5 + 3,
    backHandX,
    backHandY,
    inkFill,
    palette.inkMid,
    S * 0.92,
  );
  // Mão de trás discreta
  ctx.fillStyle = palette.paper;
  ctx.strokeStyle = inkFill;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.ellipse(backHandX, backHandY, 5.2 * S, 4 * S, pose.backArmAngle, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 3. HAKAMA — PERNA DE TRÁS + PÉ DE TRÁS
  ctx.save();
  ctx.translate(-pose.strideSpread * 0.38, hipY);
  ctx.rotate(pose.backLegAngle * 0.85);
  ctx.scale(S, S * legScaleY);
  ctx.fillStyle = hakamaFill;
  ctx.fill(paths.backLegCloth);
  ctx.strokeStyle = palette.inkMid;
  ctx.lineWidth = 1.6;
  ctx.stroke(paths.backLegFold);
  ctx.strokeStyle = inkFill;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.stroke(paths.backFoot);
  ctx.restore();

  // 4. HAKAMA — PONTE CENTRAL DO QUADRIL (evita frestas nas poses de corrida/esquiva/ataque)
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(pose.torsoLean * 0.35);
  ctx.scale(S, S * Math.min(1, legScaleY + 0.15));
  ctx.fillStyle = hakamaFill;
  ctx.fill(paths.hipBridge);
  ctx.restore();

  // 5. HAKAMA — PERNA DA FRENTE + PÉ DA FRENTE
  ctx.save();
  ctx.translate(pose.strideSpread * 0.38, hipY);
  ctx.rotate(pose.frontLegAngle * 0.85);
  ctx.scale(S, S * legScaleY);
  ctx.fillStyle = hakamaFill;
  ctx.fill(paths.frontLegCloth);
  ctx.strokeStyle = palette.inkMid;
  ctx.lineWidth = 1.6;
  ctx.stroke(paths.frontLegFold);
  ctx.strokeStyle = inkFill;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.stroke(paths.frontFoot);
  ctx.restore();

  // 6. TRONCO DO KIMONO + GOLA BRANCA EM V
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(pose.torsoLean);
  ctx.scale(S, S);
  ctx.fillStyle = inkFill;
  ctx.fill(paths.torsoCloth);
  ctx.strokeStyle = palette.paper;
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  ctx.stroke(paths.collarV);
  ctx.restore();

  // 7. FAIXA VERMELHA OBI (cintura — cobre a junção tronco/hakama)
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(pose.torsoLean * 0.6);
  ctx.scale(S, S);
  ctx.fillStyle = palette.danger;
  ctx.fill(paths.obiCloth);
  ctx.restore();

  // 8. CABEÇA DE PERFIL + CABELO + COQUE (exata da referência)
  ctx.save();
  ctx.translate(headX, headY);
  ctx.rotate(pose.torsoLean * 0.45 + pose.headTilt);
  ctx.scale(S, S);
  ctx.fillStyle = palette.paper;
  ctx.strokeStyle = inkFill;
  ctx.lineWidth = 1.6;
  ctx.fill(paths.headFace);
  ctx.stroke(paths.headFace);
  ctx.fillStyle = inkFill;
  ctx.fill(paths.headHair);
  ctx.fill(paths.headBun);
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.3;
  ctx.stroke(paths.headEye);
  ctx.lineWidth = 1.0;
  ctx.stroke(paths.headMouth);
  ctx.restore();

  // 9. BRAÇO / MANGA DA FRENTE EM 2 SEGMENTOS (braço + antebraço com manga larga)
  drawTwoSegmentSleeve(
    ctx,
    paths,
    frontShoulderX,
    frontShoulderY,
    frontElbowX,
    frontElbowY,
    frontHandX,
    frontHandY,
    inkFill,
    palette.inkMid,
    S,
    upperArmLen,
  );

  // 10. ESPADA CURVA COM EMPUNHADURA TRANÇADA E GUARDA OVAL
  ctx.save();
  ctx.translate(frontHandX, frontHandY);
  ctx.rotate(bladeWorldAngle);
  ctx.scale(S, S);
  // Empunhadura (tsuka)
  ctx.strokeStyle = inkFill;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.stroke(paths.swordHilt);
  // Trançado branco na empunhadura
  ctx.strokeStyle = palette.paper;
  ctx.lineWidth = 1.3;
  ctx.stroke(paths.swordWrap);
  // Guarda oval (tsuba)
  ctx.fillStyle = inkFill;
  ctx.beginPath();
  ctx.ellipse(16, 0, 3.5, 6.2, 0, 0, Math.PI * 2);
  ctx.fill();
  // Lâmina curva
  ctx.strokeStyle = opts.parryGlow ? palette.danger : inkFill;
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.stroke(paths.swordBlade);
  // Fio cinza claro
  ctx.strokeStyle = opts.parryGlow ? palette.paper : palette.inkLight;
  ctx.lineWidth = 0.9;
  ctx.stroke(paths.swordEdge);
  ctx.restore();

  // 11. MÃO DA FRENTE SEGURANDO A EMPUNHADURA (peça maos)
  ctx.save();
  ctx.translate(frontHandX, frontHandY);
  ctx.rotate(bladeWorldAngle);
  ctx.scale(S, S);
  ctx.fillStyle = palette.paper;
  ctx.strokeStyle = inkFill;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 6.2, 4.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore();
  return swordWorld;
}

function drawTwoSegmentSleeve(
  ctx: CanvasRenderingContext2D,
  paths: CompiledRenPaths,
  sx: number,
  sy: number,
  ex: number,
  ey: number,
  hx: number,
  hy: number,
  fillColor: string,
  foldColor: string,
  scale: number,
  _hintUpperLen = 15,
): void {
  // Segmento 1: ombro -> cotovelo
  const upperAngle = Math.atan2(ey - sy, ex - sx);
  const upperDist = Math.hypot(ex - sx, ey - sy);
  const upperScaleX = Math.max(0.25, upperDist / (32 * scale));

  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(upperAngle);
  ctx.scale(scale * upperScaleX, scale);
  ctx.fillStyle = fillColor;
  ctx.fill(paths.upperSleeve);
  ctx.strokeStyle = foldColor;
  ctx.lineWidth = 1.4;
  ctx.stroke(paths.upperSleeveFold);
  ctx.restore();

  // Segmento 2: cotovelo -> mão
  const foreAngle = Math.atan2(hy - ey, hx - ex);
  const foreDist = Math.hypot(hx - ex, hy - ey);
  const foreScaleX = Math.max(0.25, foreDist / (30 * scale));

  ctx.save();
  ctx.translate(ex, ey);
  ctx.rotate(foreAngle);
  ctx.scale(scale * foreScaleX, scale);
  ctx.fillStyle = fillColor;
  ctx.fill(paths.forearmSleeve);
  ctx.strokeStyle = foldColor;
  ctx.lineWidth = 1.4;
  ctx.stroke(paths.forearmSleeveFold);
  ctx.restore();
}
