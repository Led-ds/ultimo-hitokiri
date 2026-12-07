import { FixedStepClock } from './clock';

export interface GameLoopCallbacks {
  onFixedUpdate: (dtMs: number) => void;
  onRender: (fps: number) => void;
  onVisibilityPauseChange?: (paused: boolean) => void;
}

// Laço principal do jogo: 60 Hz fixo no acumulador, desenho via requestAnimationFrame,
// pausa automática quando a aba perde visibilidade.
export class GameLoop {
  readonly clock: FixedStepClock;
  private readonly callbacks: GameLoopCallbacks;
  private rafId: number | null = null;
  private running = false;

  constructor(callbacks: GameLoopCallbacks, clock?: FixedStepClock) {
    this.callbacks = callbacks;
    this.clock = clock ?? new FixedStepClock();
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.clock.setPaused(document.hidden);
    this.rafId = requestAnimationFrame(this.frame);
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private readonly handleVisibilityChange = (): void => {
    const paused = document.hidden;
    this.clock.setPaused(paused);
    this.callbacks.onVisibilityPauseChange?.(paused);
  };

  private readonly frame = (timestampMs: number): void => {
    if (!this.running) return;

    this.clock.tick(timestampMs, (dtMs) => {
      this.callbacks.onFixedUpdate(dtMs);
    });

    this.callbacks.onRender(this.clock.fps);
    this.rafId = requestAnimationFrame(this.frame);
  };
}
