import { describe, expect, it } from 'vitest';
import { FilmGrainOverlay } from '../src/rendering/filmGrainOverlay';

describe('Efeito de filme antigo (FilmGrainOverlay)', () => {
  it('atualiza o deslocamento do granulado a cada 2 quadros e limita oscilação de brilho a <= 2%', () => {
    const film = new FilmGrainOverlay();

    // Quadro 1 (ímpar): não desloca ainda
    film.update(16.67, false);
    const x1 = film.grainOffsetX;
    const y1 = film.grainOffsetY;
    expect(x1).toBe(0);
    expect(y1).toBe(0);

    // Quadro 2 (par): desloca o granulado
    film.update(16.67, false);
    const x2 = film.grainOffsetX;
    const y2 = film.grainOffsetY;
    expect(x2 !== x1 || y2 !== y1).toBe(true);

    // Quadro 3 (ímpar): mantém exatamente o mesmo deslocamento do quadro 2
    film.update(16.67, false);
    expect(film.grainOffsetX).toBe(x2);
    expect(film.grainOffsetY).toBe(y2);

    // Em 200 quadros, a oscilação de brilho nunca excede 2% (0.02)
    for (let i = 0; i < 200; i += 1) {
      film.update(16.67, false);
      expect(Math.abs(film.currentFlicker)).toBeLessThanOrEqual(0.02);
    }
  });

  it('interpola faixas pretas de cinema (letterbox) e respeita modo reduzido', () => {
    const film = new FilmGrainOverlay();
    expect(film.currentLetterboxRatio).toBe(0);

    for (let i = 0; i < 40; i += 1) {
      film.update(16.67, true);
    }
    expect(film.currentLetterboxRatio).toBeGreaterThan(0.9);

    film.setReducedEffects(true);
    film.update(16.67, false);
    expect(film.isReducedEffects).toBe(true);
    expect(film.currentFlicker).toBe(0);
  });
});
