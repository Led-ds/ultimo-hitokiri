import type { RawInputState } from './types';

export type InputContextMode = 'combat' | 'menu_or_card';

export interface MouseButtonState {
  readonly left: boolean;
  readonly right: boolean;
}

export function isPauseToggleKey(code: string): boolean {
  return code === 'Escape' || code === 'KeyP';
}

export function isConfirmKey(code: string): boolean {
  return code === 'Enter' || code === 'Space';
}

// Mapeia teclas pressionadas para o RawInputState único (passando pelo commandBuffer).
// Espaço é esquiva durante o combate e confirmar nas cartelas/menus (sem ambiguidade).
export function mapKeyboardCodesToRaw(
  pressedCodes: ReadonlySet<string>,
  context: InputContextMode = 'combat',
): RawInputState {
  const left = pressedCodes.has('ArrowLeft') || pressedCodes.has('KeyA');
  const right = pressedCodes.has('ArrowRight') || pressedCodes.has('KeyD');
  const moveX = (right ? 1 : 0) - (left ? 1 : 0);

  const dodgeFromSpace = context === 'combat' && pressedCodes.has('Space');
  const dodgeHeld =
    pressedCodes.has('KeyL') ||
    pressedCodes.has('ShiftLeft') ||
    pressedCodes.has('ShiftRight') ||
    dodgeFromSpace;

  return {
    moveX,
    attackHeld: pressedCodes.has('KeyJ'),
    guardHeld: pressedCodes.has('KeyK'),
    dodgeHeld,
  };
}

// Mapeia botões do mouse sobre a área do jogo para o mesmo RawInputState do commandBuffer:
// clique esquerdo = ataque (toque leve / segurar 300 ms pesado); clique direito = aparo / defesa.
export function mapMouseButtonsToRaw(buttons: MouseButtonState): RawInputState {
  return {
    moveX: 0,
    attackHeld: buttons.left,
    guardHeld: buttons.right,
    dodgeHeld: false,
  };
}

// Leitura de mouse restrita ao canvas do jogo, bloqueando o menu de contexto do botão direito.
export class MouseInput {
  private readonly targetEl: HTMLElement | null;
  private leftDown = false;
  private rightDown = false;
  private enabled = true;

  constructor(targetEl: HTMLElement | null) {
    this.targetEl = targetEl;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.leftDown = false;
      this.rightDown = false;
    }
  }

  attach(): void {
    if (!this.targetEl) return;
    this.targetEl.addEventListener('mousedown', this.onMouseDown);
    this.targetEl.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('blur', this.onBlur);
  }

  detach(): void {
    if (this.targetEl) {
      this.targetEl.removeEventListener('mousedown', this.onMouseDown);
      this.targetEl.removeEventListener('contextmenu', this.onContextMenu);
    }
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('blur', this.onBlur);
    this.leftDown = false;
    this.rightDown = false;
  }

  readState(): RawInputState {
    if (!this.enabled) {
      return { moveX: 0, attackHeld: false, guardHeld: false, dodgeHeld: false };
    }
    return mapMouseButtonsToRaw({ left: this.leftDown, right: this.rightDown });
  }

  private readonly onMouseDown = (e: MouseEvent): void => {
    if (!this.enabled) return;
    if (e.button === 0) {
      this.leftDown = true;
    } else if (e.button === 2) {
      e.preventDefault();
      this.rightDown = true;
    }
  };

  private readonly onMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.leftDown = false;
    } else if (e.button === 2) {
      this.rightDown = false;
    }
  };

  private readonly onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private readonly onBlur = (): void => {
    this.leftDown = false;
    this.rightDown = false;
  };
}
