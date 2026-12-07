import { describe, expect, it } from 'vitest';
import { RenEntity } from '../src/entities/ren';
import {
  sampleRenAnimatedPose,
  sampleSasakiAnimatedPose,
} from '../src/rendering/characterAnimator';
import {
  GALLERY_POSE_LIST,
  lerpPose,
  REN_KEY_POSES,
  REN_POSES,
  SASAKI_KEY_POSES,
  SASAKI_POSES,
  type CharacterPose,
} from '../src/rendering/sumieCharacter';

function assertPoseFinite(pose: CharacterPose): void {
  for (const val of Object.values(pose)) {
    expect(Number.isFinite(val)).toBe(true);
  }
}

describe('Fichas visuais e poses-chave de Ren e Sasaki', () => {
  it('define todas as 7 poses obrigatórias para Ren e Capitão Sasaki', () => {
    expect(GALLERY_POSE_LIST.map((p) => p.key)).toEqual([
      'guard',
      'lightAttack',
      'heavyAttack',
      'parry',
      'dodge',
      'stunned',
      'kneeling',
    ]);

    for (const entry of GALLERY_POSE_LIST) {
      assertPoseFinite(REN_KEY_POSES[entry.key]);
      assertPoseFinite(SASAKI_KEY_POSES[entry.key]);
    }
  });

  it('mantém Sasaki com postura mais ereta na guarda e quadril mais baixo de joelhos', () => {
    expect(SASAKI_KEY_POSES.guard.torsoLean).toBeLessThan(REN_KEY_POSES.guard.torsoLean);
    expect(SASAKI_KEY_POSES.kneeling.hipDrop).toBeGreaterThanOrEqual(28);
    expect(REN_KEY_POSES.kneeling.hipDrop).toBeGreaterThanOrEqual(28);
    // Investida de Sasaki recua a espada na preparação (lungeWindup) antes do avanço
    expect(SASAKI_POSES.lungeWindup.hipDrop).toBeGreaterThan(SASAKI_POSES.guard.hipDrop);
  });

  it('interpola corretamente entre poses-chave com lerpPose e limita t em [0, 1]', () => {
    const mid = lerpPose(SASAKI_KEY_POSES.guard, SASAKI_KEY_POSES.kneeling, 0.5);
    expect(mid.hipDrop).toBeCloseTo(
      (SASAKI_KEY_POSES.guard.hipDrop + SASAKI_KEY_POSES.kneeling.hipDrop) * 0.5,
      5,
    );

    const clampedLow = lerpPose(REN_KEY_POSES.guard, REN_KEY_POSES.dodge, -0.5);
    expect(clampedLow).toEqual(REN_KEY_POSES.guard);

    const clampedHigh = lerpPose(REN_KEY_POSES.guard, REN_KEY_POSES.dodge, 1.8);
    expect(clampedHigh).toEqual(REN_KEY_POSES.dodge);
  });
});

describe('Animações interpoladas de Ren e Sasaki sincronizadas com config.ts', () => {
  const emptyInput = {
    moveX: 0,
    lightAttackPressed: false,
    heavyAttackPressed: false,
    guardPressed: false,
    guardHeld: false,
    dodgePressed: false,
    attackHoldProgress: 0,
  };

  it('exibe preparação visível durante o startup do ataque leve e pesado de Ren', () => {
    const ren = new RenEntity(200);
    // Dispara ataque leve
    ren.update(16, { ...emptyInput, lightAttackPressed: true });
    expect(ren.fsm.state).toBe('ATTACK_LIGHT');
    expect(ren.fsm.attackPhase).toBe('startup');

    // No meio do startup (60 ms de 120 ms), o braço já está claramente recuando para o windup
    ren.update(44, emptyInput);
    const lightStartupPose = sampleRenAnimatedPose(ren, 60);
    expect(lightStartupPose.frontArmAngle).toBeLessThan(REN_POSES.idle.frontArmAngle);
    expect(lightStartupPose.frontArmAngle).toBeGreaterThanOrEqual(REN_POSES.lightWindup1.frontArmAngle);

    // Ao entrar em active (após startupMs = 120 ms), avança em direção ao slash
    ren.update(90, emptyInput);
    expect(ren.fsm.attackPhase).toBe('active');
    const lightActivePose = sampleRenAnimatedPose(ren, 150);
    expect(lightActivePose.torsoLean).toBeGreaterThan(REN_POSES.lightWindup1.torsoLean);

    // Testa também a preparação do golpe pesado (300 ms)
    const renHeavy = new RenEntity(200);
    renHeavy.update(16, { ...emptyInput, heavyAttackPressed: true });
    expect(renHeavy.fsm.state).toBe('ATTACK_HEAVY');
    renHeavy.update(180, emptyInput);
    const heavyStartupPose = sampleRenAnimatedPose(renHeavy, 196);
    expect(heavyStartupPose.torsoLean).toBeLessThan(0);
    expect(heavyStartupPose.frontArmAngle).toBeLessThan(-1.5);
  });

  it('anima todas as fases do Capitão Sasaki com o mesmo sistema interpolado', () => {
    const lungeTele = sampleSasakiAnimatedPose(
      {
        state: 'LUNGE_TELEGRAPH',
        stateElapsedMs: 350,
        stateDurationMs: 700,
        comboStep: 1,
        lastAttackKind: 'lunge',
      },
      350,
    );
    assertPoseFinite(lungeTele);
    expect(lungeTele.hipDrop).toBeGreaterThan(SASAKI_POSES.idle.hipDrop);

    const openGuard = sampleSasakiAnimatedPose(
      {
        state: 'OPEN_GUARD',
        stateElapsedMs: 500,
        stateDurationMs: 1200,
        comboStep: 3,
        lastAttackKind: 'combo3',
      },
      500,
    );
    assertPoseFinite(openGuard);
    expect(openGuard.torsoLean).toBeGreaterThan(SASAKI_POSES.guard.torsoLean);

    const kneeling = sampleSasakiAnimatedPose(
      {
        state: 'KNEELING',
        stateElapsedMs: 700,
        stateDurationMs: 1000,
        comboStep: 1,
        lastAttackKind: 'lunge',
      },
      700,
    );
    assertPoseFinite(kneeling);
    expect(kneeling.hipDrop).toBeGreaterThanOrEqual(30);
  });
});
