import { describe, expect, it } from 'vitest';
import { FixedStepClock } from '../src/core/clock';
import { Camera2D } from '../src/rendering/camera';

describe('FixedStepClock (passo fixo de 60 Hz)', () => {
  it('executa exatamente 60 passos em 1 segundo de quadros a 60 Hz', () => {
    const clock = new FixedStepClock();
    const step = 1000 / 60;
    let calls = 0;

    clock.tick(0, () => {
      calls += 1;
    });
    for (let i = 1; i <= 60; i += 1) {
      clock.tick(i * step, () => {
        calls += 1;
      });
    }

    expect(calls).toBe(60);
    expect(clock.steps).toBe(60);
  });

  it('limita o delta máximo para evitar espiral da morte ao voltar de travamento', () => {
    const clock = new FixedStepClock(1000 / 60, 100);
    let calls = 0;

    clock.tick(0, () => {
      calls += 1;
    });
    // Salto de 5 segundos deve ser limitado a 100 ms (6 passos)
    const steps = clock.tick(5000, () => {
      calls += 1;
    });

    expect(steps).toBe(6);
    expect(calls).toBe(6);
  });

  it('pausa corretamente e retoma sem salto de acumulador', () => {
    const clock = new FixedStepClock();
    let calls = 0;

    clock.tick(0, () => {
      calls += 1;
    });
    clock.setPaused(true);
    expect(clock.tick(1000, () => (calls += 1))).toBe(0);
    expect(calls).toBe(0);

    clock.setPaused(false);
    // Primeiro quadro após despausar apenas reancora o timestamp
    expect(clock.tick(2000, () => (calls += 1))).toBe(0);
    // Próximo quadro normal executa 1 passo
    expect(clock.tick(2000 + 1000 / 60, () => (calls += 1))).toBe(1);
  });
});

describe('Camera2D', () => {
  it('ajusta altura lógica para telas largas e reserva espaço inferior para controles de toque', () => {
    const cam = new Camera2D(960, 540, 400);
    // Tela 20:9 (ex.: 900x405 em paisagem)
    cam.updateViewport(900, 405, true);
    expect(cam.viewHeight).toBeGreaterThanOrEqual(400);
    expect(cam.viewHeight).toBeLessThanOrEqual(540);
    expect(cam.bottomPad).toBeGreaterThan(0);
  });

  it('aplica tremor e zera o deslocamento após a duração', () => {
    const cam = new Camera2D();
    cam.triggerShake(4, 150);
    cam.updateEffects(50);
    expect(Math.hypot(cam.offsetX, cam.offsetY)).toBeGreaterThan(0);

    cam.updateEffects(150);
    expect(cam.offsetX).toBe(0);
    expect(cam.offsetY).toBe(0);
  });
});
