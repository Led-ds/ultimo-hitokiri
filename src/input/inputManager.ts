import { InputProcessor, mergeRawInputs } from './commandBuffer';
import { KeyboardInput } from './keyboardInput';
import { TouchControls, type TouchControlsOptions } from './touchControls';
import type { BufferedAction, CombatInputFrame } from './types';

// Fachada única de entrada: combina teclado e toque no mesmo CombatInputFrame.
export class InputManager {
  readonly keyboard: KeyboardInput;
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

  constructor(uiRoot: HTMLElement, touchOptions: TouchControlsOptions) {
    this.keyboard = new KeyboardInput();
    this.touch = new TouchControls(uiRoot, touchOptions);
    this.processor = new InputProcessor();
  }

  get currentFrame(): CombatInputFrame {
    return this.lastFrame;
  }

  attach(): void {
    this.keyboard.attach();
  }

  detach(): void {
    this.keyboard.detach();
    this.touch.destroy();
  }

  step(dtMs: number): CombatInputFrame {
    const merged = mergeRawInputs(this.keyboard.readState(), this.touch.readState());
    this.lastFrame = this.processor.step(dtMs, merged);
    this.touch.setAttackChargeProgress(this.lastFrame.attackHoldProgress);
    return this.lastFrame;
  }

  consume(action: BufferedAction): void {
    this.processor.consume(action);
  }
}
