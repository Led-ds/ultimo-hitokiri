import { InputProcessor, mergeRawInputs } from './commandBuffer';
import { KeyboardInput } from './keyboardInput';
import { MouseInput, type InputContextMode } from './pcControls';
import { TouchControls, type TouchControlsOptions } from './touchControls';
import type { BufferedAction, CombatInputFrame } from './types';

// Fachada única de entrada: combina teclado, mouse (sobre o canvas) e toque no mesmo CombatInputFrame.
export class InputManager {
  readonly keyboard: KeyboardInput;
  readonly mouse: MouseInput;
  readonly touch: TouchControls;
  readonly processor: InputProcessor;

  private lastFrame: CombatInputFrame = {
    moveX: 0,
    lightAttackPressed: false,
    heavyAttackPressed: false,
    guardPressed: false,
    guardHeld: false,
    dodgePressed: false,
    attackHoldProgress: 0,
  };

  constructor(
    uiRoot: HTMLElement,
    touchOptions: TouchControlsOptions,
    mouseTargetEl: HTMLElement | null = null,
  ) {
    this.keyboard = new KeyboardInput();
    this.mouse = new MouseInput(mouseTargetEl);
    this.touch = new TouchControls(uiRoot, touchOptions);
    this.processor = new InputProcessor();
  }

  get currentFrame(): CombatInputFrame {
    return this.lastFrame;
  }

  setContext(context: InputContextMode): void {
    this.keyboard.setContext(context);
    this.mouse.setEnabled(context === 'combat');
    this.touch.setGameplayActive(context === 'combat');
  }

  attach(): void {
    this.keyboard.attach();
    this.mouse.attach();
  }

  detach(): void {
    this.keyboard.detach();
    this.mouse.detach();
    this.touch.destroy();
  }

  step(dtMs: number): CombatInputFrame {
    const kbAndMouse = mergeRawInputs(this.keyboard.readState(), this.mouse.readState());
    const merged = mergeRawInputs(kbAndMouse, this.touch.readState());
    this.lastFrame = this.processor.step(dtMs, merged);
    this.touch.setAttackChargeProgress(this.lastFrame.attackHoldProgress);
    return this.lastFrame;
  }

  consume(action: BufferedAction): void {
    this.processor.consume(action);
  }
}
