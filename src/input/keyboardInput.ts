import type { RawInputState } from './types';

// Leitura de teclado: ← → / A D para andar, J Corte, K Guarda, L Esquiva.
export class KeyboardInput {
  private readonly pressedCodes = new Set<string>();

  attach(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  detach(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.pressedCodes.clear();
  }

  readState(): RawInputState {
    const left = this.pressedCodes.has('ArrowLeft') || this.pressedCodes.has('KeyA');
    const right = this.pressedCodes.has('ArrowRight') || this.pressedCodes.has('KeyD');
    const moveX = (right ? 1 : 0) - (left ? 1 : 0);

    return {
      moveX,
      attackHeld: this.pressedCodes.has('KeyJ'),
      guardHeld: this.pressedCodes.has('KeyK'),
      dodgeHeld: this.pressedCodes.has('KeyL'),
    };
  }

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) {
      return;
    }
    if (
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight' ||
      e.code === 'KeyA' ||
      e.code === 'KeyD' ||
      e.code === 'KeyJ' ||
      e.code === 'KeyK' ||
      e.code === 'KeyL'
    ) {
      e.preventDefault();
      this.pressedCodes.add(e.code);
    }
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    this.pressedCodes.delete(e.code);
  };

  private readonly onBlur = (): void => {
    this.pressedCodes.clear();
  };
}
