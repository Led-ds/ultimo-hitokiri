import { describe, expect, it } from 'vitest';
import { COMBAT_CONFIG } from '../src/combat/config';
import { evaluateParryTiming } from '../src/combat/parryEvaluator';
import { GuardEntity } from '../src/entities/guard';
import { TrainingDummyEntity } from '../src/entities/trainingDummy';

function stepGuard(guard: GuardEntity, totalMs: number, renX: number, renAlive = true): void {
  const step = 10;
  let elapsed = 0;
  while (elapsed < totalMs) {
    const dt = Math.min(step, totalMs - elapsed);
    guard.update(dt, renX, renAlive);
    elapsed += dt;
  }
}

describe('GuardEntity (IA, aviso de 600 ms, combo, recuo e respawn)', () => {
  it('anda até Ren, inicia aviso de 600 ms e ativa o golpe exatamente após o aviso', () => {
    // rng = 0.9 garante que não fará combo de 2 golpes (chance = 0.4)
    const guard = new GuardEntity(520, COMBAT_CONFIG.world.floorY, () => 0.9);
    // Cooldown inicial é 500 ms -> entra em TELEGRAPH exatamente aos 500 ms
    stepGuard(guard, 500, 420);
    expect(guard.state).toBe('TELEGRAPH');
    expect(guard.stateElapsedMs).toBe(0);

    stepGuard(guard, 590, 420);
    expect(guard.state).toBe('TELEGRAPH');

    stepGuard(guard, 10, 420);
    expect(guard.state).toBe('ATTACK_ACTIVE');
    expect(guard.getActiveAttack()).not.toBeNull();
  });

  it('executa combo de 2 golpes quando sorteado', () => {
    // rng = 0.1 < 0.4 ativa combo de 2 golpes
    const guard = new GuardEntity(520, COMBAT_CONFIG.world.floorY, () => 0.1);
    stepGuard(guard, 550, 420);
    expect(guard.state).toBe('TELEGRAPH');
    expect(guard.currentComboStep).toBe(1);

    // Conclui 1º golpe (600 ms aviso + 110 ms ativo)
    stepGuard(guard, 720, 420);
    expect(guard.state).toBe('TELEGRAPH');
    expect(guard.currentComboStep).toBe(2);
  });

  it('recua quando a postura passa de 70', () => {
    const guard = new GuardEntity(550, COMBAT_CONFIG.world.floorY, () => 0.9);
    guard.posture.add(75);
    stepGuard(guard, 20, 420);
    expect(guard.state).toBe('RETREAT');
  });

  it('entra em STUNNED por 1,5 s quando a postura chega a 100 e abre golpe final', () => {
    const guard = new GuardEntity(550, COMBAT_CONFIG.world.floorY, () => 0.9);
    for (let i = 0; i < 4; i += 1) {
      guard.onParriedByRen(25);
    }
    expect(guard.state).toBe('STUNNED');
    expect(guard.isFinisherOpen).toBe(true);

    const finisher = guard.receiveHit(1, 0, false);
    expect(finisher.outcome).toBe('finisher');
    expect(finisher.killed).toBe(true);
    expect(guard.state).toBe('DEAD');
  });

  it('morre em 6 golpes leves e reaparece após 3 segundos', () => {
    const guard = new GuardEntity(600, COMBAT_CONFIG.world.floorY, () => 0.9);
    for (let i = 0; i < 6; i += 1) {
      // Garante que não esteja defendendo para testar a contagem exata de 6 golpes leves diretos
      guard.state = 'SPACING';
      guard.receiveHit(1, 5, false);
    }
    expect(guard.state).toBe('DEAD');
    expect(guard.health).toBe(0);

    stepGuard(guard, 2900, 420);
    expect(guard.state).toBe('DEAD');

    stepGuard(guard, 150, 420);
    expect(guard.state).toBe('APPROACH');
    expect(guard.health).toBe(COMBAT_CONFIG.guard.maxHealth);
  });
});

describe('TrainingDummyEntity e evaluateParryTiming', () => {
  it('classifica aparo como perfeito, cedo ou tarde com diferença em ms', () => {
    expect(evaluateParryTiming(-300, 220).grade).toBe('cedo');
    expect(evaluateParryTiming(-110, 220).grade).toBe('perfeito');
    expect(evaluateParryTiming(0, 220).grade).toBe('perfeito');
    expect(evaluateParryTiming(85, 220).grade).toBe('tarde');
    expect(evaluateParryTiming(85, 220).label).toContain('+85 ms');
  });

  it('registra dano de golpes e avalia aparo no ataque falso periódico', () => {
    const dummy = new TrainingDummyEntity(165);
    dummy.receiveHit(2, 'pesado');
    expect(dummy.lastDamagePopup?.label).toBe('-2 (pesado)');

    // Avança até entrar em TELEGRAPH (2400 ms) e quase no impacto (+500 ms -> delta = -100 ms)
    dummy.update(2400);
    expect(dummy.phase).toBe('TELEGRAPH');
    dummy.update(500);
    const feedback = dummy.tryEvaluateParry(220);
    expect(feedback?.grade).toBe('perfeito');
    expect(feedback?.deltaMs).toBe(-100);
  });
});
