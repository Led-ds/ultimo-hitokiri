import { describe, expect, it } from 'vitest';
import { COMBAT_CONFIG } from '../src/combat/config';

describe('COMBAT_CONFIG (especificação M0)', () => {
  it('mantém os tempos exatos de ataque leve, pesado, esquiva e aparo', () => {
    expect(COMBAT_CONFIG.ren.lightAttack.startupMs).toBe(120);
    expect(COMBAT_CONFIG.ren.lightAttack.activeMs).toBe(100);
    expect(COMBAT_CONFIG.ren.lightAttack.recoveryMs).toBe(230);
    expect(COMBAT_CONFIG.ren.lightComboMax).toBe(3);

    expect(COMBAT_CONFIG.ren.heavyAttack.startupMs).toBe(300);
    expect(COMBAT_CONFIG.ren.heavyAttack.activeMs).toBe(120);
    expect(COMBAT_CONFIG.ren.heavyAttack.recoveryMs).toBe(400);
    expect(COMBAT_CONFIG.ren.heavyAttack.breaksGuard).toBe(true);

    expect(COMBAT_CONFIG.parryPresets).toEqual({
      accessible: 300,
      standard: 220,
      veteran: 150,
    });

    expect(COMBAT_CONFIG.controls.heavyHoldMs).toBe(300);
    expect(COMBAT_CONFIG.controls.inputBufferMs).toBe(100);

    expect(COMBAT_CONFIG.ren.dodgeDurationMs).toBe(350);
    expect(COMBAT_CONFIG.ren.dodgeInvulnMs).toBe(200);
    expect(COMBAT_CONFIG.ren.dodgeCooldownMs).toBe(400);
  });

  it('mantém os parâmetros de postura, defesa, vida e impacto', () => {
    expect(COMBAT_CONFIG.guard.telegraphMs).toBe(600);
    expect(COMBAT_CONFIG.guard.maxHealth).toBe(6);
    expect(COMBAT_CONFIG.guard.retreatPostureThreshold).toBe(70);
    expect(COMBAT_CONFIG.guard.respawnDelayMs).toBe(3000);

    expect(COMBAT_CONFIG.ren.maxHealth).toBe(5);
    expect(COMBAT_CONFIG.defense.guardDamageReduction).toBe(0.75);

    expect(COMBAT_CONFIG.posture.max).toBe(100);
    expect(COMBAT_CONFIG.posture.onPerfectParryEnemy).toBe(25);
    expect(COMBAT_CONFIG.posture.onHeavyHit).toBe(15);
    expect(COMBAT_CONFIG.posture.onGuardedHitDefender).toBe(8);
    expect(COMBAT_CONFIG.posture.recoveryPerSec).toBe(10);
    expect(COMBAT_CONFIG.posture.recoveryDelayMs).toBe(2000);
    expect(COMBAT_CONFIG.posture.stunDurationMs).toBe(1500);

    expect(COMBAT_CONFIG.impact.hitstopLightFrames).toBe(2);
    expect(COMBAT_CONFIG.impact.hitstopHeavyFrames).toBe(4);
    expect(COMBAT_CONFIG.impact.hitstopParryFrames).toBe(4);
    expect(COMBAT_CONFIG.impact.shakeMagnitudePx).toBe(4);
    expect(COMBAT_CONFIG.impact.shakeDurationMs).toBe(150);
  });
});
