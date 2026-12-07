import { COMBAT_CONFIG } from '../combat/config';

// Câmera 2D com zoom adaptativo para telas largas (reaproveitando a ideia de O Guardião Relutante)
// e suporte a tremor de tela no impacto.
export class Camera2D {
  readonly worldWidth: number;
  readonly worldHeight: number;
  readonly minViewHeight: number;

  viewWidth: number;
  viewHeight: number;
  bottomPad = 0;

  x = 0;
  y = 0;

  // Tremor de tela
  private shakeRemainingMs = 0;
  private shakeDurationMs = 0;
  private shakeMagnitudePx = 0;
  private shakeOffsetX = 0;
  private shakeOffsetY = 0;
  private shakeSeed = 1;

  constructor(
    worldWidth: number = COMBAT_CONFIG.world.width,
    worldHeight: number = COMBAT_CONFIG.world.height,
    minViewHeight = 400,
  ) {
    this.worldWidth = worldWidth;
    this.worldHeight = worldHeight;
    this.minViewHeight = minViewHeight;
    this.viewWidth = worldWidth;
    this.viewHeight = worldHeight;
  }

  get offsetX(): number {
    return this.shakeOffsetX;
  }

  get offsetY(): number {
    return this.shakeOffsetY;
  }

  // Ajusta a altura lógica da câmera para preencher melhor telas largas (celulares 19.5:9 / 20:9)
  // e reserva espaço extra embaixo quando os controles de toque estão visíveis.
  updateViewport(stageWidth: number, stageHeight: number, touchVisible: boolean): boolean {
    const ratioHeight =
      stageWidth > 0 && stageHeight > 0
        ? (this.worldWidth * stageHeight) / stageWidth
        : this.worldHeight;

    const maxHeight = touchVisible ? this.worldHeight * 1.15 : this.worldHeight;
    const nextViewHeight = Math.round(
      Math.max(this.minViewHeight, Math.min(ratioHeight, maxHeight)),
    );
    const nextBottomPad = touchVisible ? Math.round(nextViewHeight * 0.16) : 0;

    const changed = nextViewHeight !== this.viewHeight || nextBottomPad !== this.bottomPad;
    this.viewHeight = nextViewHeight;
    this.bottomPad = nextBottomPad;
    this.clampPosition();
    return changed;
  }

  // Segue um ponto focal (por exemplo, ponto médio entre Ren e o guarda) suavemente.
  follow(targetX: number, targetY: number, smoothing = 0.14): void {
    const desiredX = targetX - this.viewWidth * 0.5;
    const desiredY = targetY - this.viewHeight * (this.bottomPad > 0 ? 0.5 : 0.58);

    this.x += (desiredX - this.x) * smoothing;
    this.y += (desiredY - this.y) * smoothing;
    this.clampPosition();
  }

  snapTo(targetX: number, targetY: number): void {
    this.follow(targetX, targetY, 1);
  }

  // Dispara tremor de tela (ex.: 4 px por 150 ms).
  triggerShake(
    magnitudePx: number = COMBAT_CONFIG.impact.shakeMagnitudePx,
    durationMs: number = COMBAT_CONFIG.impact.shakeDurationMs,
  ): void {
    this.shakeMagnitudePx = Math.max(this.shakeMagnitudePx, magnitudePx);
    this.shakeDurationMs = Math.max(this.shakeDurationMs, durationMs);
    this.shakeRemainingMs = Math.max(this.shakeRemainingMs, durationMs);
  }

  updateEffects(dtMs: number): void {
    if (this.shakeRemainingMs <= 0) {
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;
      this.shakeMagnitudePx = 0;
      this.shakeDurationMs = 0;
      return;
    }

    this.shakeRemainingMs = Math.max(0, this.shakeRemainingMs - dtMs);
    if (this.shakeRemainingMs <= 0) {
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;
      this.shakeMagnitudePx = 0;
      this.shakeDurationMs = 0;
      return;
    }
    const progress = this.shakeDurationMs > 0 ? this.shakeRemainingMs / this.shakeDurationMs : 0;
    const mag = this.shakeMagnitudePx * progress;

    // Oscilação determinística leve (sem alocações)
    this.shakeSeed = (this.shakeSeed * 1664525 + 1013904223) >>> 0;
    const rx = ((this.shakeSeed & 0xffff) / 0xffff) * 2 - 1;
    const ry = (((this.shakeSeed >>> 16) & 0xffff) / 0xffff) * 2 - 1;
    this.shakeOffsetX = rx * mag;
    this.shakeOffsetY = ry * mag;
  }

  private clampPosition(): void {
    const maxX = Math.max(0, this.worldWidth - this.viewWidth);
    const maxY = Math.max(0, this.worldHeight + this.bottomPad - this.viewHeight);
    this.x = Math.max(0, Math.min(maxX, this.x));
    this.y = Math.max(0, Math.min(maxY, this.y));
  }
}
