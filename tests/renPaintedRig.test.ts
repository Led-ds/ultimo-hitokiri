import { describe, expect, it } from 'vitest';
import {
  computeRenSwordWorld,
  REN_PAINTED_PARTS,
  REN_SVG_SCALE,
} from '../src/rendering/renPaintedRig';
import { GALLERY_POSE_LIST, REN_KEY_POSES, REN_POSES } from '../src/rendering/sumieCharacter';

describe('Rig de peças pintadas de Ren (ren-caminho-3.svg)', () => {
  it('mapeia todas as peças da referência e identifica as peças complementares criadas', () => {
    expect(REN_PAINTED_PARTS.bainha.fromReference).toBe(true);
    expect(REN_PAINTED_PARTS.hakamaBackLeg.fromReference).toBe(true);
    expect(REN_PAINTED_PARTS.hakamaFrontLeg.fromReference).toBe(true);
    expect(REN_PAINTED_PARTS.pes.fromReference).toBe(true);
    expect(REN_PAINTED_PARTS.tronco.fromReference).toBe(true);
    expect(REN_PAINTED_PARTS.faixaObi.fromReference).toBe(true);
    expect(REN_PAINTED_PARTS.cabeca.fromReference).toBe(true);
    expect(REN_PAINTED_PARTS.maos.fromReference).toBe(true);
    expect(REN_PAINTED_PARTS.espada.fromReference).toBe(true);

    // Peças criadas para articulação contínua sem frestas
    expect(REN_PAINTED_PARTS.hakamaHipBridge.fromReference).toBe(false);
    expect(REN_PAINTED_PARTS.backArmSleeve.fromReference).toBe(false);
    expect(REN_PAINTED_PARTS.frontForearmSleeve.fromReference).toBe(false);
  });

  it('mantém o comprimento da katana e posições válidas em todas as poses de Ren', () => {
    const expectedBladeLen = 138 * REN_SVG_SCALE;
    const allPoses = [
      ...GALLERY_POSE_LIST.map((g) => REN_KEY_POSES[g.key]),
      REN_POSES.lightWindup1,
      REN_POSES.lightSlash1,
      REN_POSES.lightWindup2,
      REN_POSES.lightSlash2,
      REN_POSES.lightWindup3,
      REN_POSES.lightSlash3,
      REN_POSES.heavyWindup,
      REN_POSES.heavySlash,
    ];

    for (const pose of allPoses) {
      const sword = computeRenSwordWorld({
        x: 320,
        y: 420,
        facing: 1,
        pose,
      });
      const len = Math.hypot(sword.tipX - sword.baseX, sword.tipY - sword.baseY);
      expect(Number.isFinite(len)).toBe(true);
      expect(len).toBeCloseTo(expectedBladeLen, 3);
    }
  });
});
