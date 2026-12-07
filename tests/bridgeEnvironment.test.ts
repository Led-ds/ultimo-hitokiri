import { describe, expect, it } from 'vitest';
import {
  BRIDGE_ARCH_HEIGHT_PX,
  BRIDGE_BASE_FLOOR_Y,
  BRIDGE_WORLD_WIDTH,
  BridgeEnvironment,
  getBridgeSurfaceY,
} from '../src/rendering/bridgeEnvironment';

describe('Cenário da ponte com chuva (BridgeEnvironment)', () => {
  it('forma um arco simétrico com ponto mais alto no centro da ponte', () => {
    const leftY = getBridgeSurfaceY(0);
    const midY = getBridgeSurfaceY(BRIDGE_WORLD_WIDTH * 0.5);
    const rightY = getBridgeSurfaceY(BRIDGE_WORLD_WIDTH);

    expect(leftY).toBeCloseTo(BRIDGE_BASE_FLOOR_Y, 4);
    expect(rightY).toBeCloseTo(BRIDGE_BASE_FLOOR_Y, 4);
    expect(midY).toBeCloseTo(BRIDGE_BASE_FLOOR_Y - BRIDGE_ARCH_HEIGHT_PX, 4);
    expect(getBridgeSurfaceY(600)).toBeCloseTo(getBridgeSurfaceY(BRIDGE_WORLD_WIDTH - 600), 4);
  });

  it('atualiza gotas de chuva e gera respingos no piso da ponte sem depender de Canvas', () => {
    const env = new BridgeEnvironment();
    for (let i = 0; i < 40; i += 1) {
      env.update(16.67, 400);
    }
    expect(env.activeSplashCount).toBeGreaterThan(0);

    // Modo reduzido continua operando e respeita teto menor de respingos
    env.setReducedEffects(true);
    for (let i = 0; i < 30; i += 1) {
      env.update(16.67, 400);
    }
    expect(env.activeSplashCount).toBeLessThanOrEqual(12);
  });
});
