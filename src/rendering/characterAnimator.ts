import { COMBAT_CONFIG } from '../combat/config';
import type { RenEntity } from '../entities/ren';
import {
  lerpPose,
  REN_POSES,
  SASAKI_POSES,
  type CharacterPose,
} from './sumieCharacter';

// Curvas suaves para dar peso à preparação (antecipação) e rapidez ao corte
function easeOutCubic(t: number): number {
  const k = Math.max(0, Math.min(1, t));
  return 1 - (1 - k) ** 3;
}

function easeInOutQuad(t: number): number {
  const k = Math.max(0, Math.min(1, t));
  return k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
}

function easeOutQuint(t: number): number {
  const k = Math.max(0, Math.min(1, t));
  return 1 - (1 - k) ** 5;
}

export type SasakiAnimState =
  | 'IDLE'
  | 'APPROACH'
  | 'RETREAT'
  | 'DUEL_READY'
  | 'LUNGE_TELEGRAPH'
  | 'LUNGE_ACTIVE'
  | 'COMBO_TELEGRAPH'
  | 'COMBO_ACTIVE'
  | 'OPEN_GUARD'
  | 'RECOVERY'
  | 'STAGGER'
  | 'STUNNED'
  | 'KNEELING';

export interface SasakiAnimSnapshot {
  readonly state: SasakiAnimState;
  readonly stateElapsedMs: number;
  readonly stateDurationMs: number;
  readonly comboStep: 1 | 2 | 3;
  readonly lastAttackKind: 'lunge' | 'combo1' | 'combo2' | 'combo3';
}

// Amostra a pose interpolada de Ren sincronizada exatamente com os tempos do COMBAT_CONFIG.
// Garante preparação visível (startup) antes do corte (active) e retorno contínuo em RECOVERY.
export function sampleRenAnimatedPose(ren: RenEntity, timeMs: number): CharacterPose {
  const { state, stateElapsedMs, lightComboStep, attackPhase, recoveryDuration } = ren.fsm;
  const renCfg = COMBAT_CONFIG.ren;

  switch (state) {
    case 'IDLE': {
      const breath = Math.sin(timeMs * 0.0038) * 1.6;
      const sway = Math.sin(timeMs * 0.0021) * 0.015;
      return {
        ...REN_POSES.idle,
        hipDrop: REN_POSES.idle.hipDrop + breath,
        torsoLean: REN_POSES.idle.torsoLean + sway,
      };
    }

    case 'MOVING': {
      // Ciclo de corrida ágil com balanço de quadril
      const t = 0.5 + 0.5 * Math.sin(timeMs * 0.015);
      return lerpPose(REN_POSES.runA, REN_POSES.runB, easeInOutQuad(t));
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
        // Preparação claramente visível durante os 120 ms de startupMs
        const rawT = stateElapsedMs / renCfg.lightAttack.startupMs;
        return lerpPose(REN_POSES.idle, windup, easeOutCubic(rawT));
      }

      // Corte explosivo durante os 100 ms de activeMs
      const activeT = (stateElapsedMs - renCfg.lightAttack.startupMs) / renCfg.lightAttack.activeMs;
      return lerpPose(windup, slash, easeOutQuint(activeT));
    }

    case 'ATTACK_HEAVY': {
      if (attackPhase === 'startup') {
        // Preparação profunda durante os 300 ms de startupMs com leve tensão no fim
        const rawT = Math.min(1, stateElapsedMs / renCfg.heavyAttack.startupMs);
        const eased = easeOutCubic(Math.min(1, rawT * 1.15));
        const pose = lerpPose(REN_POSES.idle, REN_POSES.heavyWindup, eased);
        // Micro-tremor de tensão nos últimos 25% da preparação
        if (rawT > 0.75) {
          const tremble = Math.sin(stateElapsedMs * 0.14) * 0.03;
          return { ...pose, frontArmAngle: pose.frontArmAngle + tremble };
        }
        return pose;
      }

      // Descarga pesada durante os 120 ms de activeMs
      const activeT = (stateElapsedMs - renCfg.heavyAttack.startupMs) / renCfg.heavyAttack.activeMs;
      return lerpPose(REN_POSES.heavyWindup, REN_POSES.heavySlash, easeOutQuint(activeT));
    }

    case 'RECOVERY': {
      // Sai da pose final do golpe recém-executado (leve 1/2/3 ou pesado) de volta ao repouso
      const fromPose =
        recoveryDuration >= renCfg.heavyAttack.recoveryMs - 5
          ? REN_POSES.heavySlash
          : lightComboStep === 2
            ? REN_POSES.lightSlash2
            : lightComboStep === 3
              ? REN_POSES.lightSlash3
              : REN_POSES.lightSlash1;
      const t = stateElapsedMs / Math.max(1, recoveryDuration);
      return lerpPose(fromPose, REN_POSES.idle, easeInOutQuad(t));
    }

    case 'GUARD': {
      const enterT = Math.min(1, stateElapsedMs / 85);
      return lerpPose(REN_POSES.idle, REN_POSES.guard, easeOutCubic(enterT));
    }

    case 'PARRY': {
      const snapT = Math.min(1, stateElapsedMs / 65);
      return lerpPose(REN_POSES.guard, REN_POSES.parry, easeOutCubic(snapT));
    }

    case 'DODGE': {
      // Entrada rápida no mergulho, sustentação na invulnerabilidade e retorno suave ao fim dos 350 ms
      const total = renCfg.dodgeDurationMs;
      const t = Math.min(1, stateElapsedMs / total);
      if (t < 0.22) {
        return lerpPose(REN_POSES.idle, REN_POSES.dodge, easeOutCubic(t / 0.22));
      }
      if (t > 0.72) {
        return lerpPose(REN_POSES.dodge, REN_POSES.idle, easeInOutQuad((t - 0.72) / 0.28));
      }
      return REN_POSES.dodge;
    }

    case 'STAGGER': {
      const t = Math.min(1, stateElapsedMs / renCfg.staggerDurationMs);
      if (t < 0.25) {
        return lerpPose(REN_POSES.idle, REN_POSES.stagger, easeOutCubic(t / 0.25));
      }
      return lerpPose(REN_POSES.stagger, REN_POSES.idle, easeInOutQuad((t - 0.25) / 0.75) * 0.45);
    }

    case 'DEAD': {
      const t = Math.min(1, stateElapsedMs / 450);
      return lerpPose(REN_POSES.stagger, REN_POSES.dead, easeOutCubic(t));
    }
  }
}

// Amostra a pose interpolada do Capitão Sasaki usando o mesmo sistema de poses-chave de Ren.
export function sampleSasakiAnimatedPose(
  sasaki: SasakiAnimSnapshot,
  timeMs: number,
): CharacterPose {
  const dur = Math.max(1, sasaki.stateDurationMs);
  const progress = Math.max(0, Math.min(1, sasaki.stateElapsedMs / dur));

  switch (sasaki.state) {
    case 'IDLE': {
      const breath = Math.sin(timeMs * 0.0028) * 1.1;
      return { ...SASAKI_POSES.idle, hipDrop: SASAKI_POSES.idle.hipDrop + breath };
    }

    case 'APPROACH':
    case 'RETREAT': {
      const t = 0.5 + 0.5 * Math.sin(timeMs * 0.012);
      return lerpPose(SASAKI_POSES.runA, SASAKI_POSES.runB, easeInOutQuad(t));
    }

    case 'DUEL_READY': {
      const breath = Math.sin(timeMs * 0.0022) * 0.8;
      return { ...SASAKI_POSES.duelReady, hipDrop: SASAKI_POSES.duelReady.hipDrop + breath };
    }

    case 'LUNGE_TELEGRAPH': {
      // Recua o pé e baixa a espada claramente durante o aviso (700 ms ou 550 ms na Fase 3)
      const pose = lerpPose(SASAKI_POSES.idle, SASAKI_POSES.lungeWindup, easeOutCubic(Math.min(1, progress * 1.25)));
      if (progress > 0.78) {
        const tension = Math.sin(sasaki.stateElapsedMs * 0.16) * 0.025;
        return { ...pose, torsoLean: pose.torsoLean + tension };
      }
      return pose;
    }

    case 'LUNGE_ACTIVE': {
      return lerpPose(SASAKI_POSES.lungeWindup, SASAKI_POSES.lungeThrust, easeOutQuint(Math.min(1, progress * 1.5)));
    }

    case 'COMBO_TELEGRAPH': {
      const windup =
        sasaki.comboStep === 2
          ? SASAKI_POSES.comboWindup2
          : sasaki.comboStep === 3
            ? SASAKI_POSES.comboWindup3
            : SASAKI_POSES.comboWindup1;
      const fromPose =
        sasaki.comboStep === 2
          ? SASAKI_POSES.comboSlash1
          : sasaki.comboStep === 3
            ? SASAKI_POSES.comboSlash2
            : SASAKI_POSES.idle;
      return lerpPose(fromPose, windup, easeOutCubic(Math.min(1, progress * 1.2)));
    }

    case 'COMBO_ACTIVE': {
      const windup =
        sasaki.comboStep === 2
          ? SASAKI_POSES.comboWindup2
          : sasaki.comboStep === 3
            ? SASAKI_POSES.comboWindup3
            : SASAKI_POSES.comboWindup1;
      const slash =
        sasaki.comboStep === 2
          ? SASAKI_POSES.comboSlash2
          : sasaki.comboStep === 3
            ? SASAKI_POSES.comboSlash3
            : SASAKI_POSES.comboSlash1;
      return lerpPose(windup, slash, easeOutQuint(Math.min(1, progress * 1.45)));
    }

    case 'OPEN_GUARD': {
      // Guarda aberta por 1,2 s após o 3º corte: tronco ainda estendido e respiração ofegante
      const breath = Math.sin(timeMs * 0.009) * 2.2;
      const base = lerpPose(SASAKI_POSES.comboSlash3, SASAKI_POSES.stunned, 0.45);
      return { ...base, hipDrop: base.hipDrop + breath };
    }

    case 'RECOVERY': {
      const fromPose =
        sasaki.lastAttackKind === 'lunge'
          ? SASAKI_POSES.lungeThrust
          : sasaki.lastAttackKind === 'combo3'
            ? SASAKI_POSES.comboSlash3
            : sasaki.lastAttackKind === 'combo2'
              ? SASAKI_POSES.comboSlash2
              : SASAKI_POSES.comboSlash1;
      return lerpPose(fromPose, SASAKI_POSES.idle, easeInOutQuad(progress));
    }

    case 'STAGGER': {
      return lerpPose(SASAKI_POSES.idle, SASAKI_POSES.stunned, easeOutCubic(Math.min(1, progress * 1.8)) * 0.7);
    }

    case 'STUNNED': {
      const sway = Math.sin(timeMs * 0.008) * 1.8;
      return { ...SASAKI_POSES.stunned, hipDrop: SASAKI_POSES.stunned.hipDrop + sway };
    }

    case 'KNEELING': {
      // Cai gradualmente de joelhos e permanece imóvel na fala final e na escolha
      const enterT = Math.min(1, sasaki.stateElapsedMs / 550);
      const breath = Math.sin(timeMs * 0.003) * 0.9;
      const pose = lerpPose(SASAKI_POSES.stunned, SASAKI_POSES.kneeling, easeOutCubic(enterT));
      return { ...pose, hipDrop: pose.hipDrop + breath };
    }
  }
}
