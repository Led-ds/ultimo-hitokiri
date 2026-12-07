import { COMBAT_CONFIG } from '../combat/config';
import type { GuardEntity } from '../entities/guard';
import type { RenEntity } from '../entities/ren';
import { drawPaintedCharacter } from './paintedRig';

// Pose articulada de um espadachim (ângulos em radianos no referencial voltado para a direita).
export interface CharacterPose {
  torsoLean: number; // inclinação do tronco (+ para frente)
  hipDrop: number; // agachamento vertical (px)
  headTilt: number;
  frontLegAngle: number;
  backLegAngle: number;
  frontArmAngle: number; // ângulo do braço da espada (0 = horizontal à frente, -PI/2 = cima)
  backArmAngle: number;
  swordAngle: number; // ângulo da katana relativo ao braço da frente
  strideSpread: number; // abertura das pernas (px)
}

export interface SwordTipWorld {
  baseX: number;
  baseY: number;
  tipX: number;
  tipY: number;
}

function lerp(a: number, b: number, t: number): number {
  if (t <= 0) return a;
  if (t >= 1) return b;
  return a + (b - a) * t;
}

export function lerpPose(a: CharacterPose, b: CharacterPose, t: number): CharacterPose {
  const k = Math.max(0, Math.min(1, t));
  return {
    torsoLean: lerp(a.torsoLean, b.torsoLean, k),
    hipDrop: lerp(a.hipDrop, b.hipDrop, k),
    headTilt: lerp(a.headTilt, b.headTilt, k),
    frontLegAngle: lerp(a.frontLegAngle, b.frontLegAngle, k),
    backLegAngle: lerp(a.backLegAngle, b.backLegAngle, k),
    frontArmAngle: lerp(a.frontArmAngle, b.frontArmAngle, k),
    backArmAngle: lerp(a.backArmAngle, b.backArmAngle, k),
    swordAngle: lerp(a.swordAngle, b.swordAngle, k),
    strideSpread: lerp(a.strideSpread, b.strideSpread, k),
  };
}

export type CharacterKind = 'ren' | 'guard' | 'sasaki';

export type KeyPoseName =
  | 'guard'
  | 'lightAttack'
  | 'heavyAttack'
  | 'parry'
  | 'dodge'
  | 'stunned'
  | 'kneeling';

export const GALLERY_POSE_LIST: ReadonlyArray<{ readonly key: KeyPoseName; readonly label: string }> = [
  { key: 'guard', label: 'Guarda' },
  { key: 'lightAttack', label: 'Ataque leve' },
  { key: 'heavyAttack', label: 'Pesado' },
  { key: 'parry', label: 'Aparo' },
  { key: 'dodge', label: 'Esquiva' },
  { key: 'stunned', label: 'Atordoado' },
  { key: 'kneeling', label: 'De joelhos' },
];

// --- Poses-chave de Ren ---
export const REN_POSES = {
  idle: {
    torsoLean: 0.08,
    hipDrop: 2,
    headTilt: 0.02,
    frontLegAngle: 0.16,
    backLegAngle: -0.18,
    frontArmAngle: 0.35,
    backArmAngle: 0.65,
    swordAngle: -0.25,
    strideSpread: 11,
  },
  runA: {
    torsoLean: 0.28,
    hipDrop: 7,
    headTilt: -0.06,
    frontLegAngle: 0.45,
    backLegAngle: -0.48,
    frontArmAngle: 0.72,
    backArmAngle: 1.05,
    swordAngle: 0.15,
    strideSpread: 18,
  },
  runB: {
    torsoLean: 0.24,
    hipDrop: 3,
    headTilt: -0.04,
    frontLegAngle: -0.35,
    backLegAngle: 0.38,
    frontArmAngle: 0.55,
    backArmAngle: 0.85,
    swordAngle: 0.1,
    strideSpread: 14,
  },
  lightWindup1: {
    torsoLean: -0.1,
    hipDrop: 5,
    headTilt: 0,
    frontLegAngle: 0.24,
    backLegAngle: -0.26,
    frontArmAngle: -1.65,
    backArmAngle: -1.25,
    swordAngle: -0.55,
    strideSpread: 15,
  },
  lightSlash1: {
    torsoLean: 0.32,
    hipDrop: 9,
    headTilt: 0.05,
    frontLegAngle: 0.36,
    backLegAngle: -0.38,
    frontArmAngle: 0.15,
    backArmAngle: 0.4,
    swordAngle: 0.1,
    strideSpread: 20,
  },
  lightWindup2: {
    torsoLean: 0.18,
    hipDrop: 10,
    headTilt: 0.04,
    frontLegAngle: 0.3,
    backLegAngle: -0.28,
    frontArmAngle: 0.95,
    backArmAngle: 1.15,
    swordAngle: 0.45,
    strideSpread: 17,
  },
  lightSlash2: {
    torsoLean: -0.04,
    hipDrop: 2,
    headTilt: -0.05,
    frontLegAngle: 0.22,
    backLegAngle: -0.32,
    frontArmAngle: -1.1,
    backArmAngle: -0.75,
    swordAngle: -0.22,
    strideSpread: 16,
  },
  lightWindup3: {
    torsoLean: -0.18,
    hipDrop: 4,
    headTilt: -0.08,
    frontLegAngle: 0.2,
    backLegAngle: -0.34,
    frontArmAngle: -2.15,
    backArmAngle: -1.8,
    swordAngle: -0.5,
    strideSpread: 16,
  },
  lightSlash3: {
    torsoLean: 0.42,
    hipDrop: 12,
    headTilt: 0.08,
    frontLegAngle: 0.44,
    backLegAngle: -0.42,
    frontArmAngle: 0.48,
    backArmAngle: 0.65,
    swordAngle: 0.22,
    strideSpread: 22,
  },
  heavyWindup: {
    torsoLean: -0.28,
    hipDrop: 12,
    headTilt: -0.08,
    frontLegAngle: 0.26,
    backLegAngle: -0.45,
    frontArmAngle: -2.45,
    backArmAngle: -2.15,
    swordAngle: -0.55,
    strideSpread: 19,
  },
  heavySlash: {
    torsoLean: 0.5,
    hipDrop: 15,
    headTilt: 0.1,
    frontLegAngle: 0.5,
    backLegAngle: -0.48,
    frontArmAngle: 0.22,
    backArmAngle: 0.45,
    swordAngle: 0.08,
    strideSpread: 25,
  },
  guard: {
    torsoLean: 0.06,
    hipDrop: 7,
    headTilt: 0.02,
    frontLegAngle: 0.26,
    backLegAngle: -0.26,
    frontArmAngle: -0.55,
    backArmAngle: -0.25,
    swordAngle: -1.1,
    strideSpread: 15,
  },
  parry: {
    torsoLean: 0.14,
    hipDrop: 8,
    headTilt: -0.02,
    frontLegAngle: 0.3,
    backLegAngle: -0.28,
    frontArmAngle: -0.95,
    backArmAngle: -0.5,
    swordAngle: -0.65,
    strideSpread: 16,
  },
  dodge: {
    torsoLean: 0.65,
    hipDrop: 22,
    headTilt: 0.14,
    frontLegAngle: 0.58,
    backLegAngle: -0.58,
    frontArmAngle: 1.45,
    backArmAngle: 1.7,
    swordAngle: 0.35,
    strideSpread: 24,
  },
  stagger: {
    torsoLean: -0.34,
    hipDrop: 6,
    headTilt: -0.25,
    frontLegAngle: -0.12,
    backLegAngle: -0.34,
    frontArmAngle: 0.9,
    backArmAngle: 1.25,
    swordAngle: 0.5,
    strideSpread: 13,
  },
  kneeling: {
    torsoLean: 0.22,
    hipDrop: 30,
    headTilt: 0.28,
    frontLegAngle: 0.58,
    backLegAngle: -0.42,
    frontArmAngle: 1.05,
    backArmAngle: 1.25,
    swordAngle: 0.42,
    strideSpread: 12,
  },
  dead: {
    torsoLean: 1.15,
    hipDrop: 46,
    headTilt: 0.35,
    frontLegAngle: 0.2,
    backLegAngle: -0.1,
    frontArmAngle: 1.2,
    backArmAngle: 1.4,
    swordAngle: 0.3,
    strideSpread: 14,
  },
} satisfies Record<string, CharacterPose>;

// Poses-chave nomeadas de Ren para a galeria de poses e validação visual
export const REN_KEY_POSES: Record<KeyPoseName, CharacterPose> = {
  guard: REN_POSES.guard,
  lightAttack: REN_POSES.lightSlash1,
  heavyAttack: REN_POSES.heavySlash,
  parry: REN_POSES.parry,
  dodge: REN_POSES.dodge,
  stunned: REN_POSES.stagger,
  kneeling: REN_POSES.kneeling,
};

// --- Poses-chave de Capitão Sasaki (postura ereta e firme, investida baixa, 3 cortes e de joelhos) ---
export const SASAKI_POSES = {
  idle: {
    torsoLean: 0.02,
    hipDrop: 1,
    headTilt: 0,
    frontLegAngle: 0.14,
    backLegAngle: -0.16,
    frontArmAngle: 0.22,
    backArmAngle: 0.52,
    swordAngle: -0.35,
    strideSpread: 12,
  },
  runA: {
    torsoLean: 0.18,
    hipDrop: 5,
    headTilt: -0.02,
    frontLegAngle: 0.38,
    backLegAngle: -0.4,
    frontArmAngle: 0.55,
    backArmAngle: 0.85,
    swordAngle: 0.05,
    strideSpread: 17,
  },
  runB: {
    torsoLean: 0.15,
    hipDrop: 2,
    headTilt: 0,
    frontLegAngle: -0.3,
    backLegAngle: 0.32,
    frontArmAngle: 0.42,
    backArmAngle: 0.72,
    swordAngle: 0.02,
    strideSpread: 14,
  },
  guard: {
    torsoLean: 0.02,
    hipDrop: 3,
    headTilt: 0,
    frontLegAngle: 0.22,
    backLegAngle: -0.22,
    frontArmAngle: -0.42,
    backArmAngle: -0.15,
    swordAngle: -1.05,
    strideSpread: 15,
  },
  // Aviso da investida (700 ms): recua o pé e baixa a espada rente à cintura
  lungeWindup: {
    torsoLean: 0.26,
    hipDrop: 14,
    headTilt: -0.05,
    frontLegAngle: 0.34,
    backLegAngle: -0.52,
    frontArmAngle: 2.48,
    backArmAngle: 2.1,
    swordAngle: 0.18,
    strideSpread: 22,
  },
  lungeThrust: {
    torsoLean: 0.48,
    hipDrop: 16,
    headTilt: 0.04,
    frontLegAngle: 0.54,
    backLegAngle: -0.56,
    frontArmAngle: 0.04,
    backArmAngle: 2.45,
    swordAngle: -0.02,
    strideSpread: 27,
  },
  // Série de 3 cortes (Fase 2 e 3)
  comboWindup1: {
    torsoLean: -0.16,
    hipDrop: 4,
    headTilt: -0.04,
    frontLegAngle: 0.22,
    backLegAngle: -0.3,
    frontArmAngle: -2.05,
    backArmAngle: -1.7,
    swordAngle: -0.45,
    strideSpread: 16,
  },
  comboSlash1: {
    torsoLean: 0.34,
    hipDrop: 10,
    headTilt: 0.05,
    frontLegAngle: 0.4,
    backLegAngle: -0.38,
    frontArmAngle: 0.24,
    backArmAngle: 0.5,
    swordAngle: 0.08,
    strideSpread: 22,
  },
  comboWindup2: {
    torsoLean: 0.14,
    hipDrop: 9,
    headTilt: 0.02,
    frontLegAngle: 0.28,
    backLegAngle: -0.28,
    frontArmAngle: 1.02,
    backArmAngle: 1.25,
    swordAngle: 0.38,
    strideSpread: 18,
  },
  comboSlash2: {
    torsoLean: -0.06,
    hipDrop: 2,
    headTilt: -0.04,
    frontLegAngle: 0.22,
    backLegAngle: -0.34,
    frontArmAngle: -1.18,
    backArmAngle: -0.82,
    swordAngle: -0.2,
    strideSpread: 17,
  },
  comboWindup3: {
    torsoLean: -0.24,
    hipDrop: 6,
    headTilt: -0.06,
    frontLegAngle: 0.24,
    backLegAngle: -0.4,
    frontArmAngle: -2.38,
    backArmAngle: -2.02,
    swordAngle: -0.5,
    strideSpread: 19,
  },
  comboSlash3: {
    torsoLean: 0.44,
    hipDrop: 13,
    headTilt: 0.08,
    frontLegAngle: 0.48,
    backLegAngle: -0.44,
    frontArmAngle: 0.42,
    backArmAngle: 0.68,
    swordAngle: 0.18,
    strideSpread: 24,
  },
  parry: {
    torsoLean: 0.06,
    hipDrop: 5,
    headTilt: 0,
    frontLegAngle: 0.26,
    backLegAngle: -0.24,
    frontArmAngle: -0.88,
    backArmAngle: -0.48,
    swordAngle: -0.7,
    strideSpread: 16,
  },
  dodge: {
    torsoLean: 0.42,
    hipDrop: 16,
    headTilt: 0.06,
    frontLegAngle: 0.46,
    backLegAngle: -0.48,
    frontArmAngle: 1.35,
    backArmAngle: 1.65,
    swordAngle: 0.28,
    strideSpread: 22,
  },
  stunned: {
    torsoLean: 0.32,
    hipDrop: 18,
    headTilt: 0.38,
    frontLegAngle: 0.32,
    backLegAngle: -0.24,
    frontArmAngle: 1.12,
    backArmAngle: 1.34,
    swordAngle: 0.52,
    strideSpread: 15,
  },
  kneeling: {
    torsoLean: 0.24,
    hipDrop: 32,
    headTilt: 0.32,
    frontLegAngle: 0.62,
    backLegAngle: -0.45,
    frontArmAngle: 1.18,
    backArmAngle: 1.42,
    swordAngle: 0.34,
    strideSpread: 11,
  },
  // Postura imóvel de duelo de reflexo (mão na empunhadura, corpo ereto)
  duelReady: {
    torsoLean: 0.04,
    hipDrop: 5,
    headTilt: 0.02,
    frontLegAngle: 0.2,
    backLegAngle: -0.22,
    frontArmAngle: 1.45,
    backArmAngle: 1.18,
    swordAngle: 1.42,
    strideSpread: 15,
  },
} satisfies Record<string, CharacterPose>;

// Poses-chave nomeadas de Sasaki para a galeria de poses e validação visual
export const SASAKI_KEY_POSES: Record<KeyPoseName, CharacterPose> = {
  guard: SASAKI_POSES.guard,
  lightAttack: SASAKI_POSES.comboSlash1,
  heavyAttack: SASAKI_POSES.lungeThrust,
  parry: SASAKI_POSES.parry,
  dodge: SASAKI_POSES.dodge,
  stunned: SASAKI_POSES.stunned,
  kneeling: SASAKI_POSES.kneeling,
};

// --- Poses-chave do Guarda (mais pesado, aviso inconfundível pela silhueta) ---
export const GUARD_POSES = {
  idle: {
    torsoLean: 0.06,
    hipDrop: 3,
    headTilt: 0,
    frontLegAngle: 0.18,
    backLegAngle: -0.2,
    frontArmAngle: 0.18,
    backArmAngle: 0.55,
    swordAngle: -0.45,
    strideSpread: 13,
  },
  // Pose de aviso (600 ms): espada erguida bem alto atrás da cabeça, tronco aberto — legível só na silhueta
  telegraph: {
    torsoLean: -0.34,
    hipDrop: 10,
    headTilt: -0.1,
    frontLegAngle: 0.28,
    backLegAngle: -0.44,
    frontArmAngle: -2.42,
    backArmAngle: -2.05,
    swordAngle: -0.45,
    strideSpread: 20,
  },
  attack: {
    torsoLean: 0.46,
    hipDrop: 14,
    headTilt: 0.08,
    frontLegAngle: 0.48,
    backLegAngle: -0.46,
    frontArmAngle: 0.24,
    backArmAngle: 0.5,
    swordAngle: 0.12,
    strideSpread: 24,
  },
  stunned: {
    torsoLean: 0.42,
    hipDrop: 24,
    headTilt: 0.45,
    frontLegAngle: 0.35,
    backLegAngle: -0.25,
    frontArmAngle: 1.15,
    backArmAngle: 1.35,
    swordAngle: 0.55,
    strideSpread: 15,
  },
};

export function sampleRenPose(ren: RenEntity, timeMs: number): CharacterPose {
  const { state, stateElapsedMs, lightComboStep, attackPhase } = ren.fsm;

  switch (state) {
    case 'IDLE': {
      const breath = Math.sin(timeMs * 0.0035) * 1.4;
      return { ...REN_POSES.idle, hipDrop: REN_POSES.idle.hipDrop + breath };
    }
    case 'MOVING': {
      const t = 0.5 + 0.5 * Math.sin(timeMs * 0.014);
      return lerpPose(REN_POSES.runA, REN_POSES.runB, t);
    }
    case 'ATTACK_LIGHT': {
      const windup =
        lightComboStep === 2
          ? REN_POSES.lightWindup2
          : lightComboStep === 3
            ? REN_POSES.lightWindup3
            : REN_POSES.lightWindup1;
      const slash =
        lightComboStep === 2
          ? REN_POSES.lightSlash2
          : lightComboStep === 3
            ? REN_POSES.lightSlash3
            : REN_POSES.lightSlash1;

      if (attackPhase === 'startup') {
        const t = stateElapsedMs / COMBAT_CONFIG.ren.lightAttack.startupMs;
        return lerpPose(REN_POSES.idle, windup, t);
      }
      const activeT =
        (stateElapsedMs - COMBAT_CONFIG.ren.lightAttack.startupMs) /
        COMBAT_CONFIG.ren.lightAttack.activeMs;
      return lerpPose(windup, slash, Math.min(1, activeT * 1.35));
    }
    case 'ATTACK_HEAVY': {
      if (attackPhase === 'startup') {
        const t = stateElapsedMs / COMBAT_CONFIG.ren.heavyAttack.startupMs;
        return lerpPose(REN_POSES.idle, REN_POSES.heavyWindup, t);
      }
      const activeT =
        (stateElapsedMs - COMBAT_CONFIG.ren.heavyAttack.startupMs) /
        COMBAT_CONFIG.ren.heavyAttack.activeMs;
      return lerpPose(REN_POSES.heavyWindup, REN_POSES.heavySlash, Math.min(1, activeT * 1.4));
    }
    case 'RECOVERY': {
      const t = Math.min(1, stateElapsedMs / Math.max(1, ren.fsm.recoveryDuration));
      return lerpPose(REN_POSES.lightSlash1, REN_POSES.idle, t);
    }
    case 'GUARD':
      return REN_POSES.guard;
    case 'PARRY':
      return REN_POSES.parry;
    case 'DODGE':
      return REN_POSES.dodge;
    case 'STAGGER':
      return REN_POSES.stagger;
    case 'DEAD':
      return REN_POSES.dead;
  }
}

export function sampleGuardPose(guard: GuardEntity, timeMs: number): CharacterPose {
  switch (guard.state) {
    case 'APPROACH':
    case 'RETREAT': {
      const t = 0.5 + 0.5 * Math.sin(timeMs * 0.011);
      return lerpPose(REN_POSES.runA, REN_POSES.runB, t);
    }
    case 'SPACING': {
      const breath = Math.sin(timeMs * 0.003) * 1.6;
      return { ...GUARD_POSES.idle, hipDrop: GUARD_POSES.idle.hipDrop + breath };
    }
    case 'GUARDING':
      return REN_POSES.guard;
    case 'TELEGRAPH': {
      const t = Math.min(1, guard.telegraphProgress * 1.25);
      return lerpPose(GUARD_POSES.idle, GUARD_POSES.telegraph, t);
    }
    case 'ATTACK_ACTIVE': {
      const t = Math.min(1, guard.stateElapsedMs / COMBAT_CONFIG.guard.activeMs);
      return lerpPose(GUARD_POSES.telegraph, GUARD_POSES.attack, Math.min(1, t * 1.5));
    }
    case 'RECOVERY': {
      const t = Math.min(1, guard.stateElapsedMs / COMBAT_CONFIG.guard.recoveryMs);
      return lerpPose(GUARD_POSES.attack, GUARD_POSES.idle, t);
    }
    case 'STAGGER':
      return REN_POSES.stagger;
    case 'STUNNED':
      return GUARD_POSES.stunned;
    case 'DEAD':
      return REN_POSES.dead;
  }
}

export interface DrawCharacterOptions {
  readonly x: number;
  readonly y: number;
  readonly facing: 1 | -1;
  readonly pose: CharacterPose;
  readonly kind: CharacterKind;
  readonly visualStyle?: 'painted' | 'legacy';
  readonly renStyle?: 'painted' | 'legacy';
  readonly alpha?: number;
  readonly highlightDanger?: boolean;
  readonly telegraphGlint?: number; // 0..1 brilho vermelho na lâmina durante aviso
  readonly parryGlow?: boolean;
}

// Desenha um personagem em peças pintadas (ren/sasaki/guard) sobre o esqueleto articulado
// e retorna as coordenadas da lâmina no mundo para gerar o rastro de pincelada.
export function drawSumieCharacter(
  ctx: CanvasRenderingContext2D,
  opts: DrawCharacterOptions,
): SwordTipWorld {
  const style = opts.visualStyle ?? opts.renStyle ?? 'painted';
  if (style !== 'legacy') {
    return drawPaintedCharacter(ctx, opts);
  }

  const { palette } = COMBAT_CONFIG;
  const isGuard = opts.kind === 'guard';
  const isSasaki = opts.kind === 'sasaki';
  const scale = isSasaki ? 1.09 : isGuard ? 1.07 : 1.0;

  const hipY = -44 + opts.pose.hipDrop;
  const torsoLen = 36;
  const shoulderX = Math.sin(opts.pose.torsoLean) * torsoLen;
  const shoulderY = hipY - Math.cos(opts.pose.torsoLean) * torsoLen;

  ctx.save();
  ctx.translate(opts.x, opts.y);
  ctx.scale(opts.facing * scale, scale);
  if (opts.alpha !== undefined) {
    ctx.globalAlpha = opts.alpha;
  }

  // Sombra em tinta aguada no piso
  ctx.fillStyle = 'rgba(23, 23, 23, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 0, isGuard ? 26 : 22, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  const bodyFill = opts.highlightDanger ? palette.danger : palette.inkDark;

  // --- Pernas (hakama recortado) ---
  drawLeg(ctx, -opts.pose.strideSpread * 0.5, hipY, opts.pose.backLegAngle, palette.inkMid);
  drawLeg(ctx, opts.pose.strideSpread * 0.5, hipY, opts.pose.frontLegAngle, bodyFill);

  // --- Braço de trás ---
  drawArm(ctx, shoulderX - 3, shoulderY + 4, opts.pose.backArmAngle, 26, palette.inkMid);

  // --- Tronco (haori / armadura recortada) ---
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(opts.pose.torsoLean);
  ctx.fillStyle = bodyFill;
  ctx.beginPath();
  if (isSasaki) {
    // Haori estruturado de capitão da milícia — ombros retos e barra firme
    ctx.moveTo(-16, 12);
    ctx.lineTo(-14, -torsoLen - 3);
    ctx.lineTo(15, -torsoLen - 3);
    ctx.lineTo(17, 12);
  } else if (isGuard) {
    // Silhueta mais larga com saia de armadura (kusazuri)
    ctx.moveTo(-15, 6);
    ctx.lineTo(-13, -torsoLen - 2);
    ctx.lineTo(14, -torsoLen - 2);
    ctx.lineTo(17, 6);
  } else {
    // Silhueta esguia de ronin com caimento de haori
    ctx.moveTo(-13, 8);
    ctx.lineTo(-10, -torsoLen);
    ctx.lineTo(11, -torsoLen);
    ctx.lineTo(12, 4);
  }
  ctx.closePath();
  ctx.fill();

  if (isSasaki) {
    // Faixa clara nos ombros e gola do haori da milícia de Kyoto
    ctx.fillStyle = palette.paper;
    ctx.beginPath();
    ctx.moveTo(-14, -torsoLen - 3);
    ctx.lineTo(15, -torsoLen - 3);
    ctx.lineTo(14, -torsoLen + 6);
    ctx.lineTo(-13, -torsoLen + 6);
    ctx.closePath();
    ctx.fill();

    // Detalhe geométrico claro discreto na barra do haori (dandara)
    ctx.fillStyle = palette.inkLight;
    ctx.fillRect(-15, 6, 30, 3);
  }

  // Faixa (obi) sutil em cinza escuro para leitura de cintura
  ctx.fillStyle = palette.inkMid;
  ctx.fillRect(-13, -5, 26, 5);
  ctx.restore();

  // --- Cabeça (coque de Ren, faixa de Sasaki ou chapéu jingasa do Guarda) ---
  const headX = shoulderX + Math.sin(opts.pose.torsoLean + opts.pose.headTilt) * 14;
  const headY = shoulderY - Math.cos(opts.pose.torsoLean + opts.pose.headTilt) * 14;
  ctx.save();
  ctx.translate(headX, headY);
  ctx.rotate(opts.pose.headTilt);
  ctx.fillStyle = bodyFill;
  ctx.beginPath();
  ctx.arc(0, 0, isSasaki ? 10 : 9.5, 0, Math.PI * 2);
  ctx.fill();

  if (isSasaki) {
    // Faixa clara na testa (hachimaki) + duas pontas curtas atrás
    ctx.fillStyle = palette.paper;
    ctx.fillRect(-10, -5, 20, 3.6);
    ctx.strokeStyle = palette.paper;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-9, -3.5);
    ctx.quadraticCurveTo(-17, -1, -22, 3);
    ctx.moveTo(-9, -2.5);
    ctx.quadraticCurveTo(-15, 2, -19, 8);
    ctx.stroke();
  } else if (isGuard) {
    // Chapéu cônico jingasa — diferencia o Guarda imediatamente pela silhueta
    ctx.beginPath();
    ctx.moveTo(-24, -2);
    ctx.lineTo(0, -17);
    ctx.lineTo(24, -2);
    ctx.quadraticCurveTo(0, 2, -24, -2);
    ctx.closePath();
    ctx.fill();
  } else {
    // Coque samurai + fita esvoaçante de Ren
    ctx.beginPath();
    ctx.arc(-9, -6, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = palette.inkDark;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-11, -5);
    ctx.quadraticCurveTo(-22, -2, -27, 5);
    ctx.stroke();
  }
  ctx.restore();

  // --- Braço da frente + Katana ---
  const armLen = 28;
  const handX = shoulderX + Math.cos(opts.pose.frontArmAngle) * armLen;
  const handY = shoulderY + 4 + Math.sin(opts.pose.frontArmAngle) * armLen;
  drawArm(ctx, shoulderX + 2, shoulderY + 4, opts.pose.frontArmAngle, armLen, bodyFill);

  const bladeWorldAngle = opts.pose.frontArmAngle + opts.pose.swordAngle;
  const bladeLen = isSasaki ? 68 : isGuard ? 66 : 62;
  const tipLocalX = handX + Math.cos(bladeWorldAngle) * bladeLen;
  const tipLocalY = handY + Math.sin(bladeWorldAngle) * bladeLen;

  // Empunhadura (tsuka) e guarda (tsuba)
  const hiltBackX = handX - Math.cos(bladeWorldAngle) * 12;
  const hiltBackY = handY - Math.sin(bladeWorldAngle) * 12;
  ctx.strokeStyle = palette.inkDark;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hiltBackX, hiltBackY);
  ctx.lineTo(handX, handY);
  ctx.stroke();

  // Lâmina da katana (leve curvatura e contraste)
  ctx.strokeStyle = opts.parryGlow ? palette.danger : palette.inkDark;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(handX, handY);
  const midX = (handX + tipLocalX) * 0.5 - Math.sin(bladeWorldAngle) * 3;
  const midY = (handY + tipLocalY) * 0.5 + Math.cos(bladeWorldAngle) * 3;
  ctx.quadraticCurveTo(midX, midY, tipLocalX, tipLocalY);
  ctx.stroke();

  // Brilho de fio fino em papel claro
  ctx.strokeStyle = palette.paper;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(handX, handY);
  ctx.quadraticCurveTo(midX, midY, tipLocalX, tipLocalY);
  ctx.stroke();

  // Brilho vermelho (#A52B2B) de aviso de golpe inimigo na ponta/guarda da espada
  if (opts.telegraphGlint && opts.telegraphGlint > 0) {
    const pulse = 0.55 + 0.45 * Math.sin(opts.telegraphGlint * Math.PI * 3);
    const radius = 10 + opts.telegraphGlint * 16;
    ctx.save();
    ctx.translate(tipLocalX, tipLocalY);
    ctx.strokeStyle = palette.danger;
    ctx.fillStyle = palette.danger;
    ctx.globalAlpha = 0.85 * pulse;
    ctx.lineWidth = 2.5;
    // Estrela sumi-e de perigo (4 pontas)
    ctx.beginPath();
    ctx.moveTo(-radius, 0);
    ctx.lineTo(radius, 0);
    ctx.moveTo(0, -radius);
    ctx.lineTo(0, radius);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();

  // Converte base e ponta da lâmina para coordenadas do mundo
  return {
    baseX: opts.x + handX * opts.facing * scale,
    baseY: opts.y + handY * scale,
    tipX: opts.x + tipLocalX * opts.facing * scale,
    tipY: opts.y + tipLocalY * scale,
  };
}

function drawLeg(
  ctx: CanvasRenderingContext2D,
  hipX: number,
  hipY: number,
  angle: number,
  color: string,
): void {
  const len = 44;
  const footX = hipX + Math.sin(angle) * len;
  const footY = Math.min(0, hipY + Math.cos(angle) * len);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(hipX - 7, hipY);
  ctx.lineTo(hipX + 7, hipY);
  ctx.lineTo(footX + 5, footY);
  ctx.lineTo(footX - 6, footY);
  ctx.closePath();
  ctx.fill();
}

function drawArm(
  ctx: CanvasRenderingContext2D,
  shoulderX: number,
  shoulderY: number,
  angle: number,
  len: number,
  color: string,
): void {
  const endX = shoulderX + Math.cos(angle) * len;
  const endY = shoulderY + Math.sin(angle) * len;
  ctx.strokeStyle = color;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(shoulderX, shoulderY);
  ctx.lineTo(endX, endY);
  ctx.stroke();
}
