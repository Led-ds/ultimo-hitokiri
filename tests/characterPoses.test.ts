import { describe, expect, it } from 'vitest';
import {
  GALLERY_POSE_LIST,
  lerpPose,
  REN_KEY_POSES,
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
