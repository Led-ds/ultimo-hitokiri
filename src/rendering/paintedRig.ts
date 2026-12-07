import { COMBAT_CONFIG } from '../combat/config';
import type { CharacterKind, CharacterPose, SwordTipWorld } from './sumieCharacter';

// Escala base de conversão dos SVGs de referência (altura 238 px, chão y=282)
// para o mundo lógico do jogo (altura ~107 px).
export const PAINTED_SVG_SCALE = 0.45;

export type PaintedPartKey =
  | 'bainha'
  | 'hakamaBackLeg'
  | 'hakamaFrontLeg'
  | 'hakamaHipBridge'
  | 'pes'
  | 'tronco'
  | 'faixaObi'
  | 'cabeca'
  | 'backArmSleeve'
  | 'frontUpperSleeve'
  | 'frontForearmSleeve'
  | 'maos'
  | 'espada';

export interface PaintedPartMeta {
  readonly pivotX: number;
  readonly pivotY: number;
  readonly fromReference: boolean;
}

export interface CharacterPartDefinition {
  readonly kind: CharacterKind;
  readonly scale: number;
  readonly bladeLenSvg: number;
  readonly torsoFill: string;
  readonly hakamaFill: string;
  readonly hakamaFoldColor: string;
  readonly obiFill: string;
  readonly sleeveFill: string;
  readonly sleeveFoldColor: string;
  readonly sleeveCuffColor: string | null; // barra clara da manga (Sasaki) ou amarração (Guarda)
  readonly scabbardWidth: number;
  readonly scabbardTipColor: string | null;
  readonly hasSwordWrap: boolean;
  readonly tsubaRx: number;
  readonly tsubaRy: number;
  readonly sleeveWidthScale: number; // 1.0 mangas largas (Ren/Sasaki), 0.72 mangas amarradas (Guarda)
  readonly paths: {
    readonly scabbardBody: string;
    readonly scabbardTip?: string;
    readonly backLegCloth: string;
    readonly backLegFold: string;
    readonly backFoot: string;
    readonly frontLegCloth: string;
    readonly frontLegFold: string;
    readonly frontFoot: string;
    readonly hipBridge: string;
    readonly torsoCloth: string;
    readonly torsoDetailLight?: string; // gola em V, faixa dos ombros ou cordas tasuki
    readonly torsoDetailLightWidth?: number;
    readonly torsoDetailDark?: string; // gola interna preta do Sasaki
    readonly torsoDetailExtraLight?: string; // V branco interno da gola do Sasaki
    readonly obiCloth: string;
    readonly headFace: string;
    readonly headHair: string;
    readonly headBun?: string;
    readonly headBandLight?: string; // faixa branca na testa (Sasaki)
    readonly headBandTails?: string; // pontas soltas da faixa (Sasaki)
    readonly headHat?: string; // chapéu cônico jingasa (Guarda)
    readonly headHatPin?: string;
    readonly headChinCord?: string;
    readonly headBeard?: string; // barba curta (Sasaki)
    readonly headMustache?: string;
    readonly headBrow?: string;
    readonly headEye: string;
    readonly headMouth?: string;
    readonly upperSleeve: string;
    readonly upperSleeveFold: string;
    readonly forearmSleeve: string;
    readonly forearmSleeveFold: string;
    readonly forearmCuff?: string;
    readonly swordHilt: string;
    readonly swordWrap?: string;
    readonly swordBlade: string;
    readonly swordEdge?: string;
  };
  readonly partsMeta: Record<PaintedPartKey, PaintedPartMeta>;
}

// --- Definição de peças do REN (ren-caminho-3.svg) ---
export const REN_PARTS: CharacterPartDefinition = {
  kind: 'ren',
  scale: 1.0,
  bladeLenSvg: 138,
  torsoFill: '#171717',
  hakamaFill: '#1f1f1f',
  hakamaFoldColor: '#4B4B4B',
  obiFill: '#A52B2B',
  sleeveFill: '#171717',
  sleeveFoldColor: '#4B4B4B',
  sleeveCuffColor: null,
  scabbardWidth: 6,
  scabbardTipColor: '#A52B2B',
  hasSwordWrap: true,
  tsubaRx: 3.5,
  tsubaRy: 6.2,
  sleeveWidthScale: 1.0,
  paths: {
    scabbardBody: 'M0 0 Q-28 12 -56 34',
    scabbardTip: 'M-54 32 L-60 37',
    backLegCloth: 'M-14 0 Q2 -4 14 2 Q12 46 2 96 Q-14 101 -31 97 Q-22 48 -14 0 Z',
    backLegFold: 'M-1 10 Q-6 50 -14 90',
    backFoot: 'M-34 97 L-12 99',
    frontLegCloth: 'M-14 2 Q0 -4 14 0 Q24 40 36 94 Q22 99 8 95 Q0 60 -9 30 Q-13 18 -14 2 Z',
    frontLegFold: 'M3 10 Q10 50 22 90',
    frontFoot: 'M4 97 L30 97',
    hipBridge: 'M-22 0 Q0 -6 24 0 L18 32 Q0 28 -18 32 Z',
    torsoCloth: 'M-19 0 L-22 -52 Q-20 -74 -13 -82 Q4 -77 16 -82 Q24 -72 24 -52 L21 0 Z',
    torsoDetailLight: 'M-5 -81 L3 -56 L12 -81',
    torsoDetailLightWidth: 2.6,
    obiCloth: 'M-23 -5 Q0 -10 23 -5 L21 6 Q0 1 -22 6 Z',
    headFace:
      'M-11 -34 Q5 -40 13 -28 L17 -20 L13 -18 L15 -12 Q11 -4 3 -2 L-7 -4 Q-17 -12 -15 -24 Z',
    headHair: 'M-15 -20 Q-18 -38 1 -40 Q14 -38 15 -29 Q5 -33 -4 -29 Q-9 -23 -8 -12 Z',
    headBun: 'M-5 -39 Q-10 -52 4 -50 Q-1 -46 1 -39 Z',
    headEye: 'M7 -23 L12 -22',
    headMouth: 'M5 -9 L10 -10',
    upperSleeve: 'M-8 -11 Q12 -14 34 -9 L32 13 Q10 18 -8 10 Z',
    upperSleeveFold: 'M6 4 Q18 8 28 7',
    forearmSleeve: 'M-5 -10 Q14 -12 31 -7 L29 11 Q10 22 -6 12 Z',
    forearmSleeveFold: 'M4 6 Q16 11 25 8',
    swordHilt: 'M-16 0 L14 0',
    swordWrap: 'M-11 -1 L-6 1 M-3 -1 L2 1 M5 -1 L10 1',
    swordBlade: 'M18 0 Q78 -3 138 -11',
    swordEdge: 'M21 -1.5 Q78 -4.5 134 -11.5',
  },
  partsMeta: {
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
  },
};

// --- Definição de peças do CAPITÃO SASAKI (sasaki-caminho-3.svg) ---
export const SASAKI_PARTS: CharacterPartDefinition = {
  kind: 'sasaki',
  scale: 1.09,
  bladeLenSvg: 144,
  torsoFill: '#4B4B4B', // haori cinza da milícia
  hakamaFill: '#171717',
  hakamaFoldColor: '#4B4B4B',
  obiFill: '#96938D', // obi cinza (vermelho reservado ao perigo)
  sleeveFill: '#4B4B4B',
  sleeveFoldColor: '#2B2B2B',
  sleeveCuffColor: '#E8E4D9', // barra clara nas mangas
  scabbardWidth: 6,
  scabbardTipColor: null,
  hasSwordWrap: true,
  tsubaRx: 3.5,
  tsubaRy: 6.2,
  sleeveWidthScale: 1.05,
  paths: {
    scabbardBody: 'M0 0 Q-28 10 -54 28',
    backLegCloth: 'M-14 0 Q2 -4 14 2 Q12 46 2 96 Q-14 101 -31 97 Q-22 48 -14 0 Z',
    backLegFold: 'M-4 8 Q-10 50 -20 92 M4 10 Q0 50 -6 94',
    backFoot: 'M-34 97 L-12 99',
    frontLegCloth: 'M-14 2 Q0 -4 14 0 Q24 40 36 94 Q22 99 8 95 Q0 60 -9 30 Q-13 18 -14 2 Z',
    frontLegFold: 'M-2 10 Q4 50 14 92 M6 8 Q14 50 28 92',
    frontFoot: 'M4 97 L30 97',
    hipBridge: 'M-23 0 Q0 -6 25 0 L19 32 Q0 28 -19 32 Z',
    // Haori um pouco mais largo e ereto nos ombros
    torsoCloth: 'M-20 0 L-24 -54 Q-22 -76 -15 -84 Q4 -79 17 -84 Q26 -74 26 -54 L22 0 Z',
    // Faixa clara nos ombros do haori (sasaki-caminho-3.svg transladada de 191,178)
    torsoDetailLight: 'M-24 -68 Q0 -84 25 -68',
    torsoDetailLightWidth: 4.2,
    // Gola interna preta + V branco (transladado de 191,178)
    torsoDetailDark: 'M-7 -81 L3 -54 L13 -81 Z',
    torsoDetailExtraLight: 'M-5 -81 L3 -58 L11 -81',
    obiCloth: 'M-23 -5 Q0 -10 23 -5 L21 6 Q0 1 -22 6 Z',
    // Cabeça exata de sasaki-caminho-3.svg (pivot 191,96)
    headFace:
      'M-11 -34 Q5 -40 13 -28 L17 -20 L13 -18 L15 -12 Q11 -4 3 -2 L-7 -4 Q-17 -12 -15 -24 Z',
    headHair: 'M-15 -20 Q-18 -38 1 -40 Q14 -38 15 -29 Q5 -33 -4 -29 Q-9 -23 -8 -12 Z',
    headBun: 'M-5 -39 Q-10 -52 4 -50 Q-1 -46 1 -39 Z',
    headBandLight: 'M-15 -26 Q0 -34 15 -28',
    headBandTails: 'M-14 -25 Q-25 -22 -33 -12 M-14 -24 Q-22 -16 -26 -6',
    headEye: 'M7 -22 L12 -22',
    headBrow: 'M5 -26 L12 -27',
    headBeard: 'M-6 -8 Q3 4 13 -9 L12 -4 Q5 6 -5 0 Z',
    headMustache: 'M6 -11 Q10 -12 14 -10',
    upperSleeve: 'M-8 -12 Q12 -15 35 -10 L33 14 Q10 19 -8 11 Z',
    upperSleeveFold: 'M6 4 Q18 8 28 7',
    forearmSleeve: 'M-5 -11 Q14 -13 31 -7 L29 12 Q10 23 -6 13 Z',
    forearmSleeveFold: 'M4 6 Q16 11 25 8',
    forearmCuff: 'M24 -7 Q28 2 24 11',
    swordHilt: 'M-16 0 L14 0',
    swordWrap: 'M-11 -1 L-6 1 M-3 -1 L2 1 M5 -1 L10 1',
    swordBlade: 'M18 0 Q80 -4 144 -13',
    swordEdge: 'M21 -1.5 Q80 -5.5 140 -13.5',
  },
  partsMeta: {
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
  },
};

// --- Definição de peças do GUARDA DA MILÍCIA (guarda-caminho-3.svg) ---
export const GUARD_PARTS: CharacterPartDefinition = {
  kind: 'guard',
  scale: 1.04,
  bladeLenSvg: 126,
  torsoFill: '#4B4B4B', // jaqueta curta cinza
  hakamaFill: '#5A5A5A', // hakama cinza mais clara
  hakamaFoldColor: '#2E2E2E',
  obiFill: '#171717', // obi preto
  sleeveFill: '#4B4B4B',
  sleeveFoldColor: '#2E2E2E',
  sleeveCuffColor: '#E8E4D9', // amarrações claras no pulso
  scabbardWidth: 5,
  scabbardTipColor: null,
  hasSwordWrap: false,
  tsubaRx: 3.0,
  tsubaRy: 5.0,
  sleeveWidthScale: 0.72, // mangas amarradas, mais estreitas
  paths: {
    scabbardBody: 'M0 0 Q-26 10 -50 26',
    backLegCloth: 'M-13 0 Q2 -4 13 2 Q11 46 3 96 Q-10 100 -24 97 Q-18 48 -13 0 Z',
    backLegFold: 'M-1 10 Q-5 50 -11 90',
    backFoot: 'M-27 97 L-7 99',
    frontLegCloth: 'M-13 2 Q0 -4 13 0 Q22 40 31 94 Q19 98 7 95 Q0 60 -8 30 Q-12 18 -13 2 Z',
    frontLegFold: 'M3 10 Q9 50 18 90',
    frontFoot: 'M4 97 L26 97',
    hipBridge: 'M-21 0 Q0 -6 22 0 L17 30 Q0 26 -17 30 Z',
    torsoCloth: 'M-19 -2 L-21 -50 Q-18 -72 -13 -80 Q4 -76 15 -80 Q21 -72 22 -50 L21 -2 Z',
    // Cordas claras cruzadas (tasuki) no peito (transladadas de 191,178)
    torsoDetailLight: 'M-13 -77 L19 -6 M15 -77 L-17 -6',
    torsoDetailLightWidth: 2.2,
    obiCloth: 'M-23 -6 Q0 -10 23 -6 L21 4 Q0 0 -22 4 Z',
    // Cabeça + chapéu cônico jingasa largo (guarda-caminho-3.svg, pivot 191,96)
    headFace:
      'M-9 -26 Q5 -30 12 -22 L16 -16 L12 -14 L14 -9 Q10 -2 3 -1 L-6 -3 Q-13 -10 -12 -18 Z',
    headHair: 'M-12 -14 Q-13 -20 -9 -22 L-5 -10 Z',
    headHat: 'M-39 -16 Q0 -46 39 -16 Q0 -24 -39 -16 Z',
    headHatPin: 'M0 -39 L0 -43',
    headChinCord: 'M-9 -24 Q-5 -8 5 -1',
    headEye: 'M7 -17 L12 -17',
    // Mangas mais justas/amarradas
    upperSleeve: 'M-6 -8 Q12 -9 33 -7 L31 8 Q10 10 -6 7 Z',
    upperSleeveFold: 'M6 2 Q18 4 27 3',
    forearmSleeve: 'M-4 -7 Q14 -8 30 -5 L28 7 Q10 9 -4 7 Z',
    forearmSleeveFold: 'M5 2 Q16 4 24 3',
    forearmCuff: 'M23 -6 L23 7',
    swordHilt: 'M-16 0 L14 0',
    swordBlade: 'M18 0 Q72 -2 126 -8',
  },
  partsMeta: {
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
  },
};

export const PAINTED_RIG_CATALOG: Record<CharacterKind, CharacterPartDefinition> = {
  ren: REN_PARTS,
  sasaki: SASAKI_PARTS,
  guard: GUARD_PARTS,
};

interface CompiledCharacterPaths {
  scabbardBody: Path2D;
  scabbardTip: Path2D | null;
  backLegCloth: Path2D;
  backLegFold: Path2D;
  backFoot: Path2D;
  frontLegCloth: Path2D;
  frontLegFold: Path2D;
  frontFoot: Path2D;
  hipBridge: Path2D;
  torsoCloth: Path2D;
  torsoDetailLight: Path2D | null;
  torsoDetailDark: Path2D | null;
  torsoDetailExtraLight: Path2D | null;
  obiCloth: Path2D;
  headFace: Path2D;
  headHair: Path2D;
  headBun: Path2D | null;
  headBandLight: Path2D | null;
  headBandTails: Path2D | null;
  headHat: Path2D | null;
  headHatPin: Path2D | null;
  headChinCord: Path2D | null;
  headBeard: Path2D | null;
  headMustache: Path2D | null;
  headBrow: Path2D | null;
  headEye: Path2D;
  headMouth: Path2D | null;
  upperSleeve: Path2D;
  upperSleeveFold: Path2D;
  forearmSleeve: Path2D;
  forearmSleeveFold: Path2D;
  forearmCuff: Path2D | null;
  swordHilt: Path2D;
  swordWrap: Path2D | null;
  swordBlade: Path2D;
  swordEdge: Path2D | null;
}

// Cache único de Path2D por personagem — compilado uma única vez para manter 60 fps na Fase 3.
const compiledCache = new Map<CharacterKind, CompiledCharacterPaths>();

function compilePartPaths(def: CharacterPartDefinition): CompiledCharacterPaths | null {
  const existing = compiledCache.get(def.kind);
  if (existing) return existing;
  if (typeof Path2D === 'undefined') return null;

  const p = def.paths;
  const compiled: CompiledCharacterPaths = {
    scabbardBody: new Path2D(p.scabbardBody),
    scabbardTip: p.scabbardTip ? new Path2D(p.scabbardTip) : null,
    backLegCloth: new Path2D(p.backLegCloth),
    backLegFold: new Path2D(p.backLegFold),
    backFoot: new Path2D(p.backFoot),
    frontLegCloth: new Path2D(p.frontLegCloth),
    frontLegFold: new Path2D(p.frontLegFold),
    frontFoot: new Path2D(p.frontFoot),
    hipBridge: new Path2D(p.hipBridge),
    torsoCloth: new Path2D(p.torsoCloth),
    torsoDetailLight: p.torsoDetailLight ? new Path2D(p.torsoDetailLight) : null,
    torsoDetailDark: p.torsoDetailDark ? new Path2D(p.torsoDetailDark) : null,
    torsoDetailExtraLight: p.torsoDetailExtraLight ? new Path2D(p.torsoDetailExtraLight) : null,
    obiCloth: new Path2D(p.obiCloth),
    headFace: new Path2D(p.headFace),
    headHair: new Path2D(p.headHair),
    headBun: p.headBun ? new Path2D(p.headBun) : null,
    headBandLight: p.headBandLight ? new Path2D(p.headBandLight) : null,
    headBandTails: p.headBandTails ? new Path2D(p.headBandTails) : null,
    headHat: p.headHat ? new Path2D(p.headHat) : null,
    headHatPin: p.headHatPin ? new Path2D(p.headHatPin) : null,
    headChinCord: p.headChinCord ? new Path2D(p.headChinCord) : null,
    headBeard: p.headBeard ? new Path2D(p.headBeard) : null,
    headMustache: p.headMustache ? new Path2D(p.headMustache) : null,
    headBrow: p.headBrow ? new Path2D(p.headBrow) : null,
    headEye: new Path2D(p.headEye),
    headMouth: p.headMouth ? new Path2D(p.headMouth) : null,
    upperSleeve: new Path2D(p.upperSleeve),
    upperSleeveFold: new Path2D(p.upperSleeveFold),
    forearmSleeve: new Path2D(p.forearmSleeve),
    forearmSleeveFold: new Path2D(p.forearmSleeveFold),
    forearmCuff: p.forearmCuff ? new Path2D(p.forearmCuff) : null,
    swordHilt: new Path2D(p.swordHilt),
    swordWrap: p.swordWrap ? new Path2D(p.swordWrap) : null,
    swordBlade: new Path2D(p.swordBlade),
    swordEdge: p.swordEdge ? new Path2D(p.swordEdge) : null,
  };

  compiledCache.set(def.kind, compiled);
  return compiled;
}

export interface DrawPaintedCharacterOptions {
  readonly x: number;
  readonly y: number;
  readonly facing: 1 | -1;
  readonly pose: CharacterPose;
  readonly kind: CharacterKind;
  readonly alpha?: number;
  readonly highlightDanger?: boolean;
  readonly telegraphGlint?: number;
  readonly parryGlow?: boolean;
}

// Calcula a posição da empunhadura e da ponta da espada no mundo lógico (testável sem Canvas).
export function computePaintedSwordWorld(opts: DrawPaintedCharacterOptions): SwordTipWorld {
  const def = PAINTED_RIG_CATALOG[opts.kind];
  const hipY = -44 + opts.pose.hipDrop;
  const torsoLen = 36;
  const shoulderX = Math.sin(opts.pose.torsoLean) * torsoLen;
  const shoulderY = hipY - Math.cos(opts.pose.torsoLean) * torsoLen;

  const armLen = 28;
  const handX = shoulderX + 2 + Math.cos(opts.pose.frontArmAngle) * armLen;
  const handY = shoulderY + 4 + Math.sin(opts.pose.frontArmAngle) * armLen;

  const bladeWorldAngle = opts.pose.frontArmAngle + opts.pose.swordAngle;
  const bladeLen = def.bladeLenSvg * PAINTED_SVG_SCALE;
  const tipLocalX = handX + Math.cos(bladeWorldAngle) * bladeLen;
  const tipLocalY = handY + Math.sin(bladeWorldAngle) * bladeLen;

  return {
    baseX: opts.x + handX * opts.facing * def.scale,
    baseY: opts.y + handY * def.scale,
    tipX: opts.x + tipLocalX * opts.facing * def.scale,
    tipY: opts.y + tipLocalY * def.scale,
  };
}

// Rig genérico de peças pintadas (Ren, Capitão Sasaki e Guarda) sobre o mesmo esqueleto articulado.
export function drawPaintedCharacter(
  ctx: CanvasRenderingContext2D,
  opts: DrawPaintedCharacterOptions,
): SwordTipWorld {
  const def = PAINTED_RIG_CATALOG[opts.kind];
  const paths = compilePartPaths(def);
  const swordWorld = computePaintedSwordWorld(opts);
  if (!paths) return swordWorld;

  const { palette } = COMBAT_CONFIG;
  const S = PAINTED_SVG_SCALE;
  const pose = opts.pose;

  // Ossos do esqueleto (compartilhados entre todos os personagens)
  const hipY = -44 + pose.hipDrop;
  const torsoLen = 36;
  const shoulderX = Math.sin(pose.torsoLean) * torsoLen;
  const shoulderY = hipY - Math.cos(pose.torsoLean) * torsoLen;

  const armLen = 28;
  const frontShoulderX = shoulderX + 2;
  const frontShoulderY = shoulderY + 4;
  const frontHandX = frontShoulderX + Math.cos(pose.frontArmAngle) * armLen;
  const frontHandY = frontShoulderY + Math.sin(pose.frontArmAngle) * armLen;

  const midFrontX = (frontShoulderX + frontHandX) * 0.5;
  const midFrontY = (frontShoulderY + frontHandY) * 0.5;
  const frontElbowX = midFrontX - Math.sin(pose.frontArmAngle) * 4.5;
  const frontElbowY = midFrontY + Math.cos(pose.frontArmAngle) * 4.5;

  const backShoulderX = shoulderX - 5;
  const backShoulderY = shoulderY + 5;
  const backHandX = backShoulderX + Math.cos(pose.backArmAngle) * 24;
  const backHandY = backShoulderY + Math.sin(pose.backArmAngle) * 24;

  const headX = shoulderX + Math.sin(pose.torsoLean + pose.headTilt) * 2;
  const headY = shoulderY - Math.cos(pose.torsoLean + pose.headTilt) * 2;

  const bladeWorldAngle = pose.frontArmAngle + pose.swordAngle;
  const inkDark = opts.highlightDanger ? palette.danger : palette.inkDark;
  const torsoFill = opts.highlightDanger ? palette.danger : def.torsoFill;
  const sleeveFill = opts.highlightDanger ? palette.danger : def.sleeveFill;
  const hakamaFill = opts.highlightDanger ? '#7A2323' : def.hakamaFill;

  const legScaleY = Math.max(0.55, Math.min(1.05, Math.abs(hipY) / 44));

  ctx.save();
  ctx.translate(opts.x, opts.y);
  ctx.scale(opts.facing * def.scale, def.scale);
  if (opts.alpha !== undefined) {
    ctx.globalAlpha = opts.alpha;
  }

  // 0. Sombra em tinta aguada no piso
  ctx.fillStyle = 'rgba(23, 23, 23, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 0, opts.kind === 'sasaki' ? 25 : 23, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // 1. BAINHA (presa à cintura)
  ctx.save();
  ctx.translate(-9, hipY + 1);
  ctx.rotate(pose.torsoLean * 0.45);
  ctx.scale(S, S);
  ctx.strokeStyle = inkDark;
  ctx.lineWidth = def.scabbardWidth;
  ctx.lineCap = 'round';
  ctx.stroke(paths.scabbardBody);
  if (paths.scabbardTip && def.scabbardTipColor) {
    ctx.strokeStyle = def.scabbardTipColor;
    ctx.lineWidth = 5;
    ctx.stroke(paths.scabbardTip);
  }
  ctx.restore();

  // 2. BRAÇO / MANGA DE TRÁS
  drawTwoSegmentSleeve(
    ctx,
    paths,
    backShoulderX,
    backShoulderY,
    (backShoulderX + backHandX) * 0.5 - 2,
    (backShoulderY + backHandY) * 0.5 + 3,
    backHandX,
    backHandY,
    sleeveFill,
    def.sleeveFoldColor,
    def.sleeveCuffColor,
    S * 0.92,
  );
  ctx.fillStyle = palette.paper;
  ctx.strokeStyle = inkDark;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.ellipse(backHandX, backHandY, 5.2 * S, 4 * S, pose.backArmAngle, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 3. HAKAMA — PERNA DE TRÁS + PÉ
  ctx.save();
  ctx.translate(-pose.strideSpread * 0.38, hipY);
  ctx.rotate(pose.backLegAngle * 0.85);
  ctx.scale(S, S * legScaleY);
  ctx.fillStyle = hakamaFill;
  ctx.fill(paths.backLegCloth);
  ctx.strokeStyle = def.hakamaFoldColor;
  ctx.lineWidth = 1.5;
  ctx.stroke(paths.backLegFold);
  ctx.strokeStyle = inkDark;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.stroke(paths.backFoot);
  ctx.restore();

  // 4. HAKAMA — PONTE CENTRAL DO QUADRIL
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(pose.torsoLean * 0.35);
  ctx.scale(S, S * Math.min(1, legScaleY + 0.15));
  ctx.fillStyle = hakamaFill;
  ctx.fill(paths.hipBridge);
  ctx.restore();

  // 5. HAKAMA — PERNA DA FRENTE + PÉ
  ctx.save();
  ctx.translate(pose.strideSpread * 0.38, hipY);
  ctx.rotate(pose.frontLegAngle * 0.85);
  ctx.scale(S, S * legScaleY);
  ctx.fillStyle = hakamaFill;
  ctx.fill(paths.frontLegCloth);
  ctx.strokeStyle = def.hakamaFoldColor;
  ctx.lineWidth = 1.5;
  ctx.stroke(paths.frontLegFold);
  ctx.strokeStyle = inkDark;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.stroke(paths.frontFoot);
  ctx.restore();

  // 6. TRONCO (kimono, haori do Sasaki ou jaqueta curta do Guarda)
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(pose.torsoLean);
  ctx.scale(S, S);
  ctx.fillStyle = torsoFill;
  ctx.fill(paths.torsoCloth);
  if (paths.torsoDetailDark) {
    ctx.fillStyle = inkDark;
    ctx.fill(paths.torsoDetailDark);
  }
  if (paths.torsoDetailLight) {
    ctx.strokeStyle = palette.paper;
    ctx.lineWidth = def.paths.torsoDetailLightWidth ?? 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke(paths.torsoDetailLight);
  }
  if (paths.torsoDetailExtraLight) {
    ctx.strokeStyle = palette.paper;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.stroke(paths.torsoDetailExtraLight);
  }
  ctx.restore();

  // 7. FAIXA OBI NA CINTURA
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(pose.torsoLean * 0.6);
  ctx.scale(S, S);
  ctx.fillStyle = def.obiFill;
  ctx.fill(paths.obiCloth);
  ctx.restore();

  // 8. CABEÇA (perfil + cabelo/coque + faixa/barba do Sasaki OU chapéu jingasa do Guarda)
  ctx.save();
  ctx.translate(headX, headY);
  ctx.rotate(pose.torsoLean * 0.45 + pose.headTilt);
  ctx.scale(S, S);

  // Pontas soltas da faixa de Sasaki com balanço leve conforme inclinação do tronco (custo mínimo)
  if (paths.headBandTails) {
    ctx.save();
    ctx.rotate(-pose.torsoLean * 0.55 - Math.sin(opts.x * 0.04) * 0.08);
    ctx.strokeStyle = palette.paper;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.stroke(paths.headBandTails);
    ctx.restore();
  }

  ctx.fillStyle = palette.paper;
  ctx.strokeStyle = inkDark;
  ctx.lineWidth = 1.6;
  ctx.fill(paths.headFace);
  ctx.stroke(paths.headFace);

  ctx.fillStyle = inkDark;
  ctx.fill(paths.headHair);
  if (paths.headBun) {
    ctx.fill(paths.headBun);
  }

  // Faixa branca na testa do Sasaki
  if (paths.headBandLight) {
    ctx.strokeStyle = palette.paper;
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.stroke(paths.headBandLight);
    ctx.strokeStyle = inkDark;
    ctx.lineWidth = 0.8;
    ctx.stroke(paths.headBandLight);
  }

  // Barba curta, bigode e sobrancelha do Sasaki
  if (paths.headBeard) {
    ctx.fillStyle = inkDark;
    ctx.fill(paths.headBeard);
  }
  if (paths.headMustache) {
    ctx.strokeStyle = inkDark;
    ctx.lineWidth = 1.4;
    ctx.stroke(paths.headMustache);
  }
  if (paths.headBrow) {
    ctx.strokeStyle = inkDark;
    ctx.lineWidth = 1.2;
    ctx.lineCap = 'round';
    ctx.stroke(paths.headBrow);
  }

  // Cordão e chapéu cônico jingasa do Guarda
  if (paths.headChinCord) {
    ctx.strokeStyle = palette.inkMid;
    ctx.lineWidth = 1.1;
    ctx.stroke(paths.headChinCord);
  }
  ctx.strokeStyle = inkDark;
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.4;
  ctx.stroke(paths.headEye);
  if (paths.headMouth) {
    ctx.lineWidth = 1.0;
    ctx.stroke(paths.headMouth);
  }
  if (paths.headHat) {
    ctx.fillStyle = inkDark;
    ctx.fill(paths.headHat);
  }
  if (paths.headHatPin) {
    ctx.strokeStyle = inkDark;
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.stroke(paths.headHatPin);
  }
  ctx.restore();

  // 9. BRAÇO / MANGA DA FRENTE EM 2 SEGMENTOS
  drawTwoSegmentSleeve(
    ctx,
    paths,
    frontShoulderX,
    frontShoulderY,
    frontElbowX,
    frontElbowY,
    frontHandX,
    frontHandY,
    sleeveFill,
    def.sleeveFoldColor,
    def.sleeveCuffColor,
    S,
  );

  // 10. ESPADA CURVA + GUARDA OVAL
  ctx.save();
  ctx.translate(frontHandX, frontHandY);
  ctx.rotate(bladeWorldAngle);
  ctx.scale(S, S);
  ctx.strokeStyle = inkDark;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.stroke(paths.swordHilt);
  if (paths.swordWrap && def.hasSwordWrap) {
    ctx.strokeStyle = palette.paper;
    ctx.lineWidth = 1.3;
    ctx.stroke(paths.swordWrap);
  }
  ctx.fillStyle = inkDark;
  ctx.beginPath();
  ctx.ellipse(16, 0, def.tsubaRx, def.tsubaRy, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = opts.parryGlow ? palette.danger : inkDark;
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.stroke(paths.swordBlade);
  if (paths.swordEdge) {
    ctx.strokeStyle = opts.parryGlow ? palette.paper : palette.inkLight;
    ctx.lineWidth = 0.9;
    ctx.stroke(paths.swordEdge);
  }

  // Brilho vermelho (#A52B2B) de aviso de golpe inimigo na ponta da espada
  if (opts.telegraphGlint && opts.telegraphGlint > 0) {
    const pulse = 0.55 + 0.45 * Math.sin(opts.telegraphGlint * Math.PI * 3);
    const radius = (10 + opts.telegraphGlint * 16) / S;
    ctx.save();
    ctx.translate(def.bladeLenSvg, -10);
    ctx.strokeStyle = palette.danger;
    ctx.fillStyle = palette.danger;
    ctx.globalAlpha = 0.85 * pulse;
    ctx.lineWidth = 2.5 / S;
    ctx.beginPath();
    ctx.moveTo(-radius, 0);
    ctx.lineTo(radius, 0);
    ctx.moveTo(0, -radius);
    ctx.lineTo(0, radius);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 4.5 / S, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // 11. MÃO DA FRENTE SEGURANDO A EMPUNHADURA
  ctx.save();
  ctx.translate(frontHandX, frontHandY);
  ctx.rotate(bladeWorldAngle);
  ctx.scale(S, S);
  ctx.fillStyle = palette.paper;
  ctx.strokeStyle = inkDark;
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
  paths: CompiledCharacterPaths,
  sx: number,
  sy: number,
  ex: number,
  ey: number,
  hx: number,
  hy: number,
  fillColor: string,
  foldColor: string,
  cuffColor: string | null,
  scale: number,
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
  if (paths.forearmCuff && cuffColor) {
    ctx.strokeStyle = cuffColor;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.stroke(paths.forearmCuff);
  }
  ctx.restore();
}
