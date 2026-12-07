import { describe, expect, it } from 'vitest';
import { COMBAT_CONFIG } from '../src/combat/config';
import {
  RenStateMachine,
  canRenInterrupt,
  type RenState,
} from '../src/combat/renStateMachine';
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

function advance(fsm: RenStateMachine, totalMs: number, input: CombatInputFrame = idleInput): void {
  const step = 10;
  let elapsed = 0;
  while (elapsed < totalMs) {
    const dt = Math.min(step, totalMs - elapsed);
    fsm.step(dt, input);
    elapsed += dt;
  }
}

describe('RenStateMachine — transições, tempos e interrupções', () => {
  it('respeita a tabela de interrupções entre estados', () => {
    expect(canRenInterrupt('IDLE', 'ATTACK_LIGHT')).toBe(true);
    expect(canRenInterrupt('MOVING', 'DODGE')).toBe(true);
    expect(canRenInterrupt('ATTACK_LIGHT', 'DODGE')).toBe(false);
    expect(canRenInterrupt('ATTACK_LIGHT', 'STAGGER')).toBe(true);
    expect(canRenInterrupt('ATTACK_HEAVY', 'PARRY')).toBe(false);
    expect(canRenInterrupt('RECOVERY', 'DODGE')).toBe(true);
    expect(canRenInterrupt('RECOVERY', 'PARRY')).toBe(true);
    expect(canRenInterrupt('STAGGER', 'ATTACK_LIGHT')).toBe(false);
    expect(canRenInterrupt('STAGGER', 'DEAD')).toBe(true);

    const allStates: RenState[] = [
      'IDLE',
      'MOVING',
      'ATTACK_LIGHT',
      'ATTACK_HEAVY',
      'GUARD',
      'PARRY',
      'DODGE',
      'RECOVERY',
      'STAGGER',
      'DEAD',
    ];
    for (const s of allStates) {
      expect(canRenInterrupt('DEAD', s)).toBe(false);
    }
  });

  it('executa golpe leve com preparação 120 ms, ativo 100 ms, recuperação 230 ms e combo de até 3', () => {
    const fsm = new RenStateMachine();

    // Golpe 1
    let res = fsm.step(10, { ...idleInput, lightAttackPressed: true });
    expect(fsm.state).toBe('ATTACK_LIGHT');
    expect(fsm.lightComboStep).toBe(1);
    expect(res.consumedActions).toContain('lightAttack');
    expect(fsm.attackPhase).toBe('startup');

    // Ainda em preparação aos 110 ms
    advance(fsm, 100);
    expect(fsm.state).toBe('ATTACK_LIGHT');
    expect(fsm.attackPhase).toBe('startup');

    // Entra em ativo após 120 ms
    advance(fsm, 20);
    expect(fsm.attackPhase).toBe('active');

    // Entra em recuperação após 120 + 100 = 220 ms
    advance(fsm, 100);
    expect(fsm.state).toBe('RECOVERY');

    // Encadeia golpe 2 durante a recuperação
    res = fsm.step(10, { ...idleInput, lightAttackPressed: true });
    expect(fsm.state).toBe('ATTACK_LIGHT');
    expect(fsm.lightComboStep).toBe(2);

    // Avança golpe 2 até recuperação e encadeia golpe 3
    advance(fsm, 220);
    expect(fsm.state).toBe('RECOVERY');
    fsm.step(10, { ...idleInput, lightAttackPressed: true });
    expect(fsm.state).toBe('ATTACK_LIGHT');
    expect(fsm.lightComboStep).toBe(3);

    // Após golpe 3 entrar em recuperação, não permite golpe 4 imediato
    advance(fsm, 220);
    expect(fsm.state).toBe('RECOVERY');
    fsm.step(10, { ...idleInput, lightAttackPressed: true });
    expect(fsm.state).toBe('RECOVERY');

    // Após 230 ms de recuperação, volta para IDLE
    advance(fsm, 230);
    expect(fsm.state).toBe('IDLE');
  });

  it('executa golpe pesado com preparação 300 ms, ativo 120 ms e recuperação 400 ms', () => {
    const fsm = new RenStateMachine();
    fsm.step(10, { ...idleInput, heavyAttackPressed: true });
    expect(fsm.state).toBe('ATTACK_HEAVY');
    expect(fsm.attackPhase).toBe('startup');

    advance(fsm, 280);
    expect(fsm.attackPhase).toBe('startup');

    advance(fsm, 20);
    expect(fsm.attackPhase).toBe('active');

    advance(fsm, 120);
    expect(fsm.state).toBe('RECOVERY');

    advance(fsm, 400);
    expect(fsm.state).toBe('IDLE');
  });

  it('executa esquiva de 350 ms com 200 ms de invulnerabilidade e espera de 400 ms', () => {
    const fsm = new RenStateMachine();
    fsm.step(10, { ...idleInput, dodgePressed: true });
    expect(fsm.state).toBe('DODGE');
    expect(fsm.isInvulnerable).toBe(true);

    // Ataque recebido durante os 200 ms é esquivado sem dano
    const dodged = fsm.receiveAttack({ damage: 1, postureDamage: 10, breaksGuard: false });
    expect(dodged.outcome).toBe('dodged');
    expect(fsm.health).toBe(COMBAT_CONFIG.ren.maxHealth);

    // Após 200 ms perde invulnerabilidade
    advance(fsm, 210);
    expect(fsm.state).toBe('DODGE');
    expect(fsm.isInvulnerable).toBe(false);

    // Termina esquiva após 350 ms totais e entra em cooldown de 400 ms
    advance(fsm, 150);
    expect(fsm.state).toBe('IDLE');
    expect(fsm.dodgeCooldownMs).toBeGreaterThan(0);

    // Tentar esquivar durante cooldown não funciona
    fsm.step(10, { ...idleInput, dodgePressed: true });
    expect(fsm.state).toBe('IDLE');

    // Após 400 ms de espera, pode esquivar novamente
    advance(fsm, 400);
    fsm.step(10, { ...idleInput, dodgePressed: true });
    expect(fsm.state).toBe('DODGE');
  });

  it('executa aparo perfeito na janela configurada (+25 postura no inimigo) e defesa com 75% de redução (+8 postura em Ren)', () => {
    const fsm = new RenStateMachine();
    fsm.setParryWindowMs(220);

    // Toca Guarda -> entra em PARRY
    fsm.step(10, { ...idleInput, guardPressed: true, guardHeld: true });
    expect(fsm.state).toBe('PARRY');
    expect(fsm.isParryWindowActive).toBe(true);

    // Golpe recebido durante a janela é aparado
    const parryRes = fsm.receiveAttack({ damage: 1, postureDamage: 10, breaksGuard: false });
    expect(parryRes.outcome).toBe('parried');
    expect(parryRes.damageTaken).toBe(0);
    expect(parryRes.attackerPostureDamage).toBe(25);

    // Passando a janela de 220 ms ainda segurando Guarda -> entra em GUARD
    advance(fsm, 230, { ...idleInput, guardHeld: true });
    expect(fsm.state).toBe('GUARD');

    // Golpe leve defendido reduz 75% do dano (0,25 coração) e adiciona +8 de postura em Ren
    const guardRes = fsm.receiveAttack({ damage: 1, postureDamage: 10, breaksGuard: false });
    expect(guardRes.outcome).toBe('guarded');
    expect(guardRes.damageTaken).toBeCloseTo(0.25);
    expect(fsm.posture.current).toBe(8);
    expect(fsm.health).toBeCloseTo(4.75);

    // Golpe pesado quebra a guarda e causa STAGGER
    const breakRes = fsm.receiveAttack({ damage: 2, postureDamage: 15, breaksGuard: true });
    expect(breakRes.outcome).toBe('guard_broken');
    expect(fsm.state).toBe('STAGGER');
  });

  it('recupera 10 de postura por segundo após 2 segundos sem receber dano', () => {
    const fsm = new RenStateMachine();
    fsm.posture.add(40);
    advance(fsm, 1900);
    expect(fsm.posture.current).toBe(40);

    // Após completar 2000 ms + 1000 ms = 1 s de recuperação -> cai de 40 para 30
    advance(fsm, 1100);
    expect(fsm.posture.current).toBeCloseTo(30, 1);
  });

  it('entra em DEAD quando os 5 corações chegam a zero', () => {
    const fsm = new RenStateMachine();
    for (let i = 0; i < 5; i += 1) {
      fsm.receiveAttack({ damage: 1, postureDamage: 5, breaksGuard: false });
    }
    expect(fsm.health).toBe(0);
    expect(fsm.state).toBe('DEAD');
  });
});
