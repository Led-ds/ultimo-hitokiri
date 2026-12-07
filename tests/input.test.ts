import { describe, expect, it } from 'vitest';
import { InputProcessor, mergeRawInputs } from '../src/input/commandBuffer';

const idleRaw = { moveX: 0, attackHeld: false, guardHeld: false, dodgeHeld: false };

describe('InputProcessor (entrada unificada e buffer de 100 ms)', () => {
  it('dispara ataque leve ao soltar Corte antes de 300 ms', () => {
    const proc = new InputProcessor(300, 100);

    // Segura por 120 ms e solta
    proc.step(60, { ...idleRaw, attackHeld: true });
    const mid = proc.step(60, { ...idleRaw, attackHeld: true });
    expect(mid.lightAttackPressed).toBe(false);
    expect(mid.heavyAttackPressed).toBe(false);
    expect(mid.attackHoldProgress).toBeGreaterThan(0);

    const released = proc.step(20, { ...idleRaw, attackHeld: false });
    expect(released.lightAttackPressed).toBe(true);
    expect(released.heavyAttackPressed).toBe(false);
  });

  it('dispara ataque pesado ao segurar Corte por 300 ms e não dispara leve ao soltar', () => {
    const proc = new InputProcessor(300, 100);

    proc.step(16, { ...idleRaw, attackHeld: true });
    proc.step(150, { ...idleRaw, attackHeld: true });
    const heavy = proc.step(150, { ...idleRaw, attackHeld: true });
    expect(heavy.heavyAttackPressed).toBe(true);
    expect(heavy.lightAttackPressed).toBe(false);

    proc.consume('heavyAttack');
    const released = proc.step(16, { ...idleRaw, attackHeld: false });
    expect(released.lightAttackPressed).toBe(false);
    expect(released.heavyAttackPressed).toBe(false);
  });

  it('mantém comando no buffer por 100 ms e expira após esse tempo', () => {
    const proc = new InputProcessor(300, 100);

    const pressed = proc.step(16, { ...idleRaw, dodgeHeld: true });
    expect(pressed.dodgePressed).toBe(true);

    // Ainda dentro da janela de 100 ms
    const stillBuffered = proc.step(50, { ...idleRaw, dodgeHeld: false });
    expect(stillBuffered.dodgePressed).toBe(true);

    // Passou de 100 ms
    const expired = proc.step(60, { ...idleRaw, dodgeHeld: false });
    expect(expired.dodgePressed).toBe(false);
  });

  it('combina teclado e toque corretamente', () => {
    const merged = mergeRawInputs(
      { moveX: 0, attackHeld: false, guardHeld: true, dodgeHeld: false },
      { moveX: -0.75, attackHeld: true, guardHeld: false, dodgeHeld: false },
    );
    expect(merged).toEqual({
      moveX: -0.75,
      attackHeld: true,
      guardHeld: true,
      dodgeHeld: false,
    });
  });
});
