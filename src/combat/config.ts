// Configuração central do combate de O Último Hitokiri (M0).
// Todos os tempos estão em milissegundos (ms) e distâncias em pixels do mundo lógico.

export type ParryPresetName = 'accessible' | 'standard' | 'veteran';

export interface AttackTiming {
  readonly startupMs: number;
  readonly activeMs: number;
  readonly recoveryMs: number;
  readonly damage: number;
  readonly postureDamage: number;
  readonly rangePx: number;
  readonly breaksGuard: boolean;
}

export interface CombatConfig {
  readonly palette: {
    readonly inkDark: string;
    readonly inkMid: string;
    readonly inkLight: string;
    readonly paper: string;
    readonly danger: string;
  };
  readonly simulation: {
    readonly fixedHz: number;
    readonly stepMs: number;
    readonly maxFrameDeltaMs: number;
  };
  readonly world: {
    readonly width: number;
    readonly height: number;
    readonly floorY: number;
    readonly leftWallX: number;
    readonly rightWallX: number;
  };
  readonly controls: {
    readonly heavyHoldMs: number;
    readonly inputBufferMs: number;
    readonly stickDeadzone: number;
  };
  readonly parryPresets: Record<ParryPresetName, number>;
  readonly defaultParryPreset: ParryPresetName;
  readonly ren: {
    readonly maxHealth: number; // 5 corações
    readonly moveSpeedPxPerSec: number;
    readonly lightAttack: AttackTiming;
    readonly lightComboMax: number;
    readonly lightComboWindowMs: number;
    readonly heavyAttack: AttackTiming;
    readonly finisherDamage: number;
    readonly finisherRangePx: number;
    readonly dodgeDurationMs: number;
    readonly dodgeInvulnMs: number;
    readonly dodgeCooldownMs: number;
    readonly dodgeSpeedPxPerSec: number;
    readonly staggerDurationMs: number;
    readonly parryCooldownMs: number;
  };
  readonly guard: {
    readonly maxHealth: number; // 6 golpes leves
    readonly moveSpeedPxPerSec: number;
    readonly preferredDistancePx: number;
    readonly attackRangePx: number;
    readonly telegraphMs: number;
    readonly activeMs: number;
    readonly recoveryMs: number;
    readonly comboChance: number;
    readonly comboSecondTelegraphMs: number;
    readonly damage: number;
    readonly retreatPostureThreshold: number;
    readonly retreatDurationMs: number;
    readonly attackCooldownMs: number;
    readonly respawnDelayMs: number;
  };
  readonly dummy: {
    readonly fakeAttackIntervalMs: number;
    readonly telegraphMs: number;
    readonly activeMs: number;
  };
  readonly defense: {
    readonly guardDamageReduction: number; // 0.75 = reduz 75% do dano
  };
  readonly posture: {
    readonly max: number;
    readonly onPerfectParryEnemy: number;
    readonly onHeavyHit: number;
    readonly onGuardedHitDefender: number;
    readonly onLightHit: number;
    readonly recoveryPerSec: number;
    readonly recoveryDelayMs: number;
    readonly stunDurationMs: number;
  };
  readonly impact: {
    readonly hitstopLightFrames: number;
    readonly hitstopHeavyFrames: number;
    readonly hitstopParryFrames: number;
    readonly shakeMagnitudePx: number;
    readonly shakeDurationMs: number;
  };
}

export const COMBAT_CONFIG: CombatConfig = {
  palette: {
    inkDark: '#171717',
    inkMid: '#4B4B4B',
    inkLight: '#96938D',
    paper: '#E8E4D9',
    danger: '#A52B2B',
  },
  simulation: {
    fixedHz: 60,
    stepMs: 1000 / 60,
    maxFrameDeltaMs: 100,
  },
  world: {
    width: 960,
    height: 540,
    floorY: 420,
    leftWallX: 70,
    rightWallX: 890,
  },
  controls: {
    heavyHoldMs: 300,
    inputBufferMs: 100,
    stickDeadzone: 0.14,
  },
  parryPresets: {
    accessible: 300,
    standard: 220,
    veteran: 150,
  },
  defaultParryPreset: 'standard',
  ren: {
    maxHealth: 5,
    moveSpeedPxPerSec: 250,
    lightAttack: {
      startupMs: 120,
      activeMs: 100,
      recoveryMs: 230,
      damage: 1,
      postureDamage: 6,
      rangePx: 96,
      breaksGuard: false,
    },
    lightComboMax: 3,
    lightComboWindowMs: 260,
    heavyAttack: {
      startupMs: 300,
      activeMs: 120,
      recoveryMs: 400,
      damage: 2,
      postureDamage: 15,
      rangePx: 112,
      breaksGuard: true,
    },
    finisherDamage: 6,
    finisherRangePx: 120,
    dodgeDurationMs: 350,
    dodgeInvulnMs: 200,
    dodgeCooldownMs: 400,
    dodgeSpeedPxPerSec: 440,
    staggerDurationMs: 360,
    parryCooldownMs: 120,
  },
  guard: {
    maxHealth: 6,
    moveSpeedPxPerSec: 150,
    preferredDistancePx: 104,
    attackRangePx: 108,
    telegraphMs: 600,
    activeMs: 110,
    recoveryMs: 380,
    comboChance: 0.4,
    comboSecondTelegraphMs: 450,
    damage: 1,
    retreatPostureThreshold: 70,
    retreatDurationMs: 900,
    attackCooldownMs: 700,
    respawnDelayMs: 3000,
  },
  dummy: {
    fakeAttackIntervalMs: 2400,
    telegraphMs: 600,
    activeMs: 100,
  },
  defense: {
    guardDamageReduction: 0.75,
  },
  posture: {
    max: 100,
    onPerfectParryEnemy: 25,
    onHeavyHit: 15,
    onGuardedHitDefender: 8,
    onLightHit: 6,
    recoveryPerSec: 10,
    recoveryDelayMs: 2000,
    stunDurationMs: 1500,
  },
  impact: {
    hitstopLightFrames: 2,
    hitstopHeavyFrames: 4,
    hitstopParryFrames: 4,
    shakeMagnitudePx: 4,
    shakeDurationMs: 150,
  },
};
