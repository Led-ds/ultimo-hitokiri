import { COMBAT_CONFIG } from '../combat/config';

// Relógio de passo fixo com acumulador (60 Hz) e medição de FPS.
// Não depende de DOM nem de Canvas para facilitar testes determinísticos.
export class FixedStepClock {
  readonly stepMs: number;
  readonly maxFrameDeltaMs: number;

  private accumulatorMs = 0;
  private lastTimestampMs: number | null = null;
  private totalSteps = 0;
  private paused = false;

  // Medição de quadros por segundo (janela deslizante simples)
  private fpsFrameCount = 0;
  private fpsElapsedMs = 0;
  private currentFps = 60;

  constructor(
    stepMs: number = COMBAT_CONFIG.simulation.stepMs,
    maxFrameDeltaMs: number = COMBAT_CONFIG.simulation.maxFrameDeltaMs,
  ) {
    this.stepMs = stepMs;
    this.maxFrameDeltaMs = maxFrameDeltaMs;
  }

  get fps(): number {
    return this.currentFps;
  }

  get steps(): number {
    return this.totalSteps;
  }

  get isPaused(): boolean {
    return this.paused;
  }

  get accumulator(): number {
    return this.accumulatorMs;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      // Descarta o timestamp anterior para evitar salto ao retornar à aba
      this.lastTimestampMs = null;
    }
  }

  reset(): void {
    this.accumulatorMs = 0;
    this.lastTimestampMs = null;
    this.totalSteps = 0;
    this.fpsFrameCount = 0;
    this.fpsElapsedMs = 0;
    this.currentFps = 60;
  }

  // Avança o relógio com o timestamp atual (ms) e executa `onStep` para cada passo fixo acumulado.
  // Retorna a quantidade de passos fixos executados neste quadro.
  tick(timestampMs: number, onStep: (dtMs: number) => void): number {
    if (this.paused) {
      this.lastTimestampMs = null;
      return 0;
    }

    if (this.lastTimestampMs === null) {
      this.lastTimestampMs = timestampMs;
      return 0;
    }

    const rawDelta = Math.max(0, timestampMs - this.lastTimestampMs);
    this.lastTimestampMs = timestampMs;

    // Atualiza estimativa de FPS a cada 500 ms
    this.fpsFrameCount += 1;
    this.fpsElapsedMs += rawDelta;
    if (this.fpsElapsedMs >= 500) {
      this.currentFps = Math.round((this.fpsFrameCount * 1000) / this.fpsElapsedMs);
      this.fpsFrameCount = 0;
      this.fpsElapsedMs = 0;
    }

    const clampedDelta = Math.min(this.maxFrameDeltaMs, rawDelta);
    this.accumulatorMs += clampedDelta;

    let stepsExecuted = 0;
    while (this.accumulatorMs >= this.stepMs - 1e-6) {
      onStep(this.stepMs);
      this.accumulatorMs = Math.max(0, this.accumulatorMs - this.stepMs);
      this.totalSteps += 1;
      stepsExecuted += 1;
    }

    return stepsExecuted;
  }
}
