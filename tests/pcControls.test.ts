import { describe, expect, it } from 'vitest';
import { InputProcessor, mergeRawInputs } from '../src/input/commandBuffer';
import {
  isConfirmKey,
  isPauseToggleKey,
  mapKeyboardCodesToRaw,
  mapMouseButtonsToRaw,
} from '../src/input/pcControls';

describe('Controles de teclado e mouse no PC (M0.2)', () => {
  it('mapeia andar, ataque, guarda, esquiva (L, Shift e Espaço em combate) e resolve Espaço fora de combate', () => {
    const moveAndCombat = mapKeyboardCodesToRaw(
      new Set(['KeyD', 'KeyJ', 'KeyK', 'Space']),
      'combat',
    );
    expect(moveAndCombat.moveX).toBe(1);
    expect(moveAndCombat.attackHeld).toBe(true);
    expect(moveAndCombat.guardHeld).toBe(true);
    expect(moveAndCombat.dodgeHeld).toBe(true);

    // Shift também esquiva
    expect(mapKeyboardCodesToRaw(new Set(['ShiftLeft']), 'combat').dodgeHeld).toBe(true);
    expect(mapKeyboardCodesToRaw(new Set(['ShiftRight']), 'combat').dodgeHeld).toBe(true);
    expect(mapKeyboardCodesToRaw(new Set(['KeyL']), 'combat').dodgeHeld).toBe(true);

    // Nas cartelas/menus, Espaço NÃO dispara esquiva (serve para confirmar)
    expect(mapKeyboardCodesToRaw(new Set(['Space']), 'menu_or_card').dodgeHeld).toBe(false);
    expect(isConfirmKey('Space')).toBe(true);
    expect(isConfirmKey('Enter')).toBe(true);
    expect(isPauseToggleKey('Escape')).toBe(true);
    expect(isPauseToggleKey('KeyP')).toBe(true);
  });

  it('mapeia clique esquerdo para ataque leve/pesado (300 ms) e clique direito para aparo/defesa via commandBuffer', () => {
    const processor = new InputProcessor();

    // 1. Clique esquerdo rápido (< 300 ms) -> ataque leve ao soltar, mantido no buffer por 100 ms
    processor.step(100, mapMouseButtonsToRaw({ left: true, right: false }));
    const lightFrame = processor.step(16, mapMouseButtonsToRaw({ left: false, right: false }));
    expect(lightFrame.lightAttackPressed).toBe(true);
    expect(lightFrame.heavyAttackPressed).toBe(false);
    processor.consume('lightAttack');

    // 2. Segurar clique esquerdo por 300 ms -> ataque pesado
    processor.step(16, mapMouseButtonsToRaw({ left: true, right: false }));
    processor.step(160, mapMouseButtonsToRaw({ left: true, right: false }));
    const heavyFrame = processor.step(160, mapMouseButtonsToRaw({ left: true, right: false }));
    expect(heavyFrame.heavyAttackPressed).toBe(true);
    processor.consume('heavyAttack');
    processor.step(16, mapMouseButtonsToRaw({ left: false, right: false }));

    // 3. Clique direito -> guardPressed (aparo) no instante e guardHeld enquanto segurado
    const parryFrame = processor.step(16, mapMouseButtonsToRaw({ left: false, right: true }));
    expect(parryFrame.guardPressed).toBe(true);
    expect(parryFrame.guardHeld).toBe(true);
    processor.consume('guard');

    const blockFrame = processor.step(80, mapMouseButtonsToRaw({ left: false, right: true }));
    expect(blockFrame.guardPressed).toBe(false);
    expect(blockFrame.guardHeld).toBe(true);
  });

  it('combina teclado (andar) e mouse (ataque/defesa) simultaneamente sem conflito', () => {
    const kb = mapKeyboardCodesToRaw(new Set(['KeyA']), 'combat');
    const mouse = mapMouseButtonsToRaw({ left: true, right: false });
    const merged = mergeRawInputs(kb, mouse);

    expect(merged.moveX).toBe(-1);
    expect(merged.attackHeld).toBe(true);
    expect(merged.guardHeld).toBe(false);
  });
});
