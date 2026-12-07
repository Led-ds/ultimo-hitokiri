import { mapKeyboardCodesToRaw, type InputContextMode } from './pcControls';
import type { RawInputState } from './types';

// Leitura de teclado: ← → / A D para andar, J Corte, K Guarda/Aparo, L / Espaço / Shift Esquiva.
export class KeyboardInput {
  private readonly pressedCodes = new Set<string>();
  private context: InputContextMode = 'combat';

  setContext(context: InputContextMode): void {
    this.context = context;
  }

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
    return mapKeyboardCodesToRaw(this.pressedCodes, this.context);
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
      e.code === 'KeyL' ||
      e.code === 'Space' ||
      e.code === 'ShiftLeft' ||
      e.code === 'ShiftRight'
    ) {
      if (e.code !== 'Space' || this.context === 'combat') {
        e.preventDefault();
      }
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
