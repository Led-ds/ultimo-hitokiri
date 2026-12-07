import { describe, expect, it } from 'vitest';
import {
  computePaintedSwordWorld,
  GUARD_PARTS,
  PAINTED_SVG_SCALE,
  REN_PARTS,
  SASAKI_PARTS,
} from '../src/rendering/paintedRig';
import {
  GUARD_POSES,
  REN_POSES,
  SASAKI_KEY_POSES,
  SASAKI_POSES,
} from '../src/rendering/sumieCharacter';

describe('Rig genérico de peças pintadas (Ren, Sasaki e Guarda)', () => {
  it('preserva as diferenças de paleta e silhueta de cada personagem', () => {
    // Ren: kimono preto + obi vermelho
    expect(REN_PARTS.torsoFill).toBe('#171717');
    expect(REN_PARTS.obiFill).toBe('#A52B2B');

    // Sasaki: haori cinza #4B4B4B, obi cinza #96938D, faixa branca na testa + pontas soltas + barba
    expect(SASAKI_PARTS.torsoFill).toBe('#4B4B4B');
    expect(SASAKI_PARTS.obiFill).toBe('#96938D');
    expect(SASAKI_PARTS.sleeveCuffColor).toBe('#E8E4D9');
    expect(SASAKI_PARTS.paths.headBandLight).toBeTruthy();
    expect(SASAKI_PARTS.paths.headBandTails).toBeTruthy();
    expect(SASAKI_PARTS.paths.headBeard).toBeTruthy();
    expect(SASAKI_PARTS.scale).toBeGreaterThan(REN_PARTS.scale);

    // Guarda: chapéu cônico, hakama #5A5A5A, obi preto #171717, mangas amarradas mais estreitas
    expect(GUARD_PARTS.hakamaFill).toBe('#5A5A5A');
    expect(GUARD_PARTS.obiFill).toBe('#171717');
    expect(GUARD_PARTS.paths.headHat).toBeTruthy();
    expect(GUARD_PARTS.paths.torsoDetailLight).toBeTruthy(); // cordas cruzadas tasuki
    expect(GUARD_PARTS.sleeveWidthScale).toBeLessThan(REN_PARTS.sleeveWidthScale);
  });

  it('mantém aviso de ataque do Sasaki e do Guarda inconfundível pela silhueta e ponta da lâmina', () => {
    // Sasaki: aviso da investida (lungeWindup) desloca fortemente a ponta da espada em relação à guarda
    const sasakiGuardTip = computePaintedSwordWorld({
      x: 500,
      y: 420,
      facing: -1,
      pose: SASAKI_KEY_POSES.guard,
      kind: 'sasaki',
    });
    const sasakiLungeTeleTip = computePaintedSwordWorld({
      x: 500,
      y: 420,
      facing: -1,
      pose: SASAKI_POSES.lungeWindup,
      kind: 'sasaki',
    });
    const sasakiDelta = Math.hypot(
      sasakiLungeTeleTip.tipX - sasakiGuardTip.tipX,
      sasakiLungeTeleTip.tipY - sasakiGuardTip.tipY,
    );
    expect(sasakiDelta).toBeGreaterThan(55);

    // Guarda: aviso de 600 ms recua e ergue a espada bem atrás da cabeça (grande deslocamento da ponta)
    const guardIdleTip = computePaintedSwordWorld({
      x: 500,
      y: 420,
      facing: -1,
      pose: GUARD_POSES.idle,
      kind: 'guard',
    });
    const guardTeleTip = computePaintedSwordWorld({
      x: 500,
      y: 420,
      facing: -1,
      pose: GUARD_POSES.telegraph,
      kind: 'guard',
    });
    const guardDelta = Math.hypot(
      guardTeleTip.tipX - guardIdleTip.tipX,
      guardTeleTip.tipY - guardIdleTip.tipY,
    );
    expect(guardDelta).toBeGreaterThan(90);
    expect(guardTeleTip.tipY).toBeLessThan(guardIdleTip.tipY);
  });

  it('mantém comprimento de lâmina exato em todas as poses de Sasaki e Guarda', () => {
    const sasakiExpectedLen = SASAKI_PARTS.bladeLenSvg * PAINTED_SVG_SCALE * SASAKI_PARTS.scale;
    const sasakiPoses = [
      SASAKI_POSES.idle,
      SASAKI_POSES.guard,
      SASAKI_POSES.lungeWindup,
      SASAKI_POSES.lungeThrust,
      SASAKI_POSES.comboWindup1,
      SASAKI_POSES.comboSlash1,
      SASAKI_POSES.stunned,
      SASAKI_POSES.kneeling,
    ];
    for (const pose of sasakiPoses) {
      const sword = computePaintedSwordWorld({ x: 600, y: 420, facing: -1, pose, kind: 'sasaki' });
      const len = Math.hypot(sword.tipX - sword.baseX, sword.tipY - sword.baseY);
      expect(len).toBeCloseTo(sasakiExpectedLen, 3);
    }

    const guardExpectedLen = GUARD_PARTS.bladeLenSvg * PAINTED_SVG_SCALE * GUARD_PARTS.scale;
    const guardPoses = [
      GUARD_POSES.idle,
      GUARD_POSES.telegraph,
      GUARD_POSES.attack,
      REN_POSES.guard,
      GUARD_POSES.stunned,
      REN_POSES.dead,
    ];
    for (const pose of guardPoses) {
      const sword = computePaintedSwordWorld({ x: 600, y: 420, facing: -1, pose, kind: 'guard' });
      const len = Math.hypot(sword.tipX - sword.baseX, sword.tipY - sword.baseY);
      expect(len).toBeCloseTo(guardExpectedLen, 3);
    }
  });
});
