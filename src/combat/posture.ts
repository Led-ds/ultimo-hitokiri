import { COMBAT_CONFIG } from './config';

// Barra de postura (0 a 100), independente de Canvas/DOM.
// Recupera 10 pontos/s após 2 s sem receber dano de postura.
export class PostureGauge {
  readonly max: number;
  readonly recoveryPerSec: number;
  readonly recoveryDelayMs: number;

  private value = 0;
  private timeSinceLastHitMs = 0;

  constructor(
    max: number = COMBAT_CONFIG.posture.max,
    recoveryPerSec: number = COMBAT_CONFIG.posture.recoveryPerSec,
    recoveryDelayMs: number = COMBAT_CONFIG.posture.recoveryDelayMs,
  ) {
    this.max = max;
    this.recoveryPerSec = recoveryPerSec;
    this.recoveryDelayMs = recoveryDelayMs;
  }

  get current(): number {
    return this.value;
  }

  get ratio(): number {
    return this.max > 0 ? this.value / this.max : 0;
  }

  get isFull(): boolean {
    return this.value >= this.max;
  }

  // Adiciona postura e retorna true se atingiu o máximo (quebra de postura).
  add(amount: number): boolean {
    if (amount <= 0) return false;
    this.value = Math.min(this.max, this.value + amount);
    this.timeSinceLastHitMs = 0;
    return this.value >= this.max;
  }

  update(dtMs: number): void {
    if (this.value <= 0) return;
    this.timeSinceLastHitMs += dtMs;
    const overtimeMs = this.timeSinceLastHitMs - this.recoveryDelayMs;
    if (overtimeMs > 0) {
      const recoveryMs = Math.min(dtMs, overtimeMs);
      this.value = Math.max(0, this.value - (this.recoveryPerSec * recoveryMs) / 1000);
    }
  }

  reset(): void {
    this.value = 0;
    this.timeSinceLastHitMs = 0;
  }
}
