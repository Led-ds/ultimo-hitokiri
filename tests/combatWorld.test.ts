import { describe, expect, it } from 'vitest';
import { CombatWorld, type CombatEvent } from '../src/combat/combatWorld';
import { COMBAT_CONFIG } from '../src/combat/config';
import type { CombatInputFrame } from '../src/input/types';

const idleInput: CombatInputFrame = {
  moveX: 0,
  lightAttackPressed: false,
  heavyAttackPressed: false,
  guardPressed: false,
  guardHeld: false,
  dodgePressed: false,
  attackHoldProgress: 0,
};

describe('CombatWorld — postura, congelamento no impacto (hitstop) e tremor', () => {
  it('congela 2 quadros no golpe leve e dispara tremor de 4 px por 150 ms', () => {
    const world = new CombatWorld(() => 0.9);
    world.ren.x = 400;
    world.guard.x = 460;

    // Inicia ataque leve
    world.step(10, { ...idleInput, lightAttackPressed: true });
    // Avança até fase ativa (120 ms)
    let hitEvents: CombatEvent[] = [];
    for (let i = 0; i < 15; i += 1) {
      const res = world.step(10, idleInput);
      if (res.events.length > 0) {
        hitEvents = res.events;
        break;
      }
    }

    expect(hitEvents.length).toBeGreaterThan(0);
    expect(hitEvents[0]?.kind).toBe('light_hit');
    expect(hitEvents[0]?.hitstopFrames).toBe(COMBAT_CONFIG.impact.hitstopLightFrames);
    expect(hitEvents[0]?.shakeMagnitudePx).toBe(COMBAT_CONFIG.impact.shakeMagnitudePx);
    expect(hitEvents[0]?.shakeDurationMs).toBe(COMBAT_CONFIG.impact.shakeDurationMs);

    // Próximos 2 quadros devem ficar congelados pelo hitstop
    expect(world.step(16.67, idleInput).frozenByHitstop).toBe(true);
    expect(world.step(16.67, idleInput).frozenByHitstop).toBe(true);
    expect(world.step(16.67, idleInput).frozenByHitstop).toBe(false);
  });

  it('congela 4 quadros no golpe pesado e adiciona +15 de postura', () => {
    const world = new CombatWorld(() => 0.9);
    world.ren.x = 400;
    world.guard.x = 470;
    world.guard.state = 'SPACING';

    world.step(10, { ...idleInput, heavyAttackPressed: true });
    let heavyEvent = null;
    for (let i = 0; i < 40; i += 1) {
      const res = world.step(10, idleInput);
      const found = res.events.find((e) => e.kind === 'heavy_hit');
      if (found) {
        heavyEvent = found;
        break;
      }
    }

    expect(heavyEvent).not.toBeNull();
    expect(heavyEvent?.hitstopFrames).toBe(4);
    expect(world.guard.posture.current).toBe(15);

    // 4 quadros congelados
    for (let f = 0; f < 4; f += 1) {
      expect(world.step(16.67, idleInput).frozenByHitstop).toBe(true);
    }
    expect(world.step(16.67, idleInput).frozenByHitstop).toBe(false);
  });

  it('congela 4 quadros no aparo perfeito e soma +25 na postura do guarda', () => {
    const world = new CombatWorld(() => 0.9);
    world.ren.x = 400;
    world.guard.x = 470;
    world.guard.facing = -1;
    // Coloca o guarda no último instante do aviso para atacar no próximo passo
    world.guard.state = 'TELEGRAPH';
    world.guard.stateElapsedMs = COMBAT_CONFIG.guard.telegraphMs - 5;

    // Ren abre janela de aparo e o guarda entra em ATTACK_ACTIVE
    const res = world.step(10, { ...idleInput, guardPressed: true, guardHeld: true });
    const parryEv = res.events.find((e) => e.kind === 'parry_perfect');

    expect(parryEv).toBeDefined();
    expect(parryEv?.hitstopFrames).toBe(4);
    expect(parryEv?.shakeMagnitudePx).toBe(4);
    expect(parryEv?.shakeDurationMs).toBe(150);
    expect(world.guard.posture.current).toBe(25);
  });
});
