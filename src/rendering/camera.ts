import { COMBAT_CONFIG } from '../combat/config';

export interface TwoCharacterFraming {
  readonly centerX: number;
  readonly zoom: number;
  readonly visibleWidth: number;
  readonly visibleMinX: number;
  readonly visibleMaxX: number;
}

// Calcula o enquadramento ideal para manter dois personagens inteiros dentro da área visível,
// centralizados no ponto médio, com margem de pelo menos `marginRatio` (padrão 10%) de cada lado.
// Se os dois não couberem em zoom 1, afasta a câmera (zoom < 1) em vez de cortar um deles.
export function computeTwoCharacterFraming(
  charAX: number,
  charBX: number,
  viewWidth: number,
  worldWidth: number,
  marginRatio = 0.1,
  characterHalfWidthPx = 68,
): TwoCharacterFraming {
  const minCharX = Math.min(charAX, charBX) - characterHalfWidthPx;
  const maxCharX = Math.max(charAX, charBX) + characterHalfWidthPx;
  const span = Math.max(1, maxCharX - minCharX);
  const clampedMargin = Math.max(0, Math.min(0.4, marginRatio));
  const usableFraction = Math.max(0.2, 1 - clampedMargin * 2);

  // Largura lógica necessária para que os dois caibam com >= 10% de margem em cada borda
  const requiredVisibleWidth = span / usableFraction;
  const zoom = Math.min(1, viewWidth / requiredVisibleWidth);
  const visibleWidth = viewWidth / zoom;

  const rawCenterX = (charAX + charBX) * 0.5;
  const halfVisible = visibleWidth * 0.5;

  // Mantém dentro dos limites do mundo quando o mundo for maior que a área visível
  const centerX =
    visibleWidth >= worldWidth
      ? worldWidth * 0.5
      : Math.max(halfVisible, Math.min(worldWidth - halfVisible, rawCenterX));

  return {
    centerX,
    zoom,
    visibleWidth,
    visibleMinX: centerX - halfVisible,
    visibleMaxX: centerX + halfVisible,
  };
}

// Câmera 2D com zoom adaptativo para telas largas (reaproveitando a ideia de O Guardião Relutante),
// suporte a limites dinâmicos de mundo, enquadramento de dois personagens e tremor de tela no impacto.
export class Camera2D {
  worldWidth: number;
  readonly worldHeight: number;
  readonly minViewHeight: number;

  viewWidth: number;
  viewHeight: number;
  bottomPad = 0;

  x = 0;
  y = 0;
  zoom = 1;

  // Transição suave de zoom (ex.: 400 ms ao voltar do duelo para a luta)
  private zoomStart = 1;
  private zoomTarget = 1;
  private zoomTransitionElapsedMs = 0;
  private zoomTransitionDurationMs = 0;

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

  setWorldWidth(width: number): void {
    this.worldWidth = Math.max(this.viewWidth, width);
    this.clampPosition();
  }

  // Inicia uma transição suave de zoom até `targetZoom` em `durationMs` (ex.: 400 ms).
  setZoomTarget(targetZoom: number, durationMs = 400): void {
    const clamped = Math.max(0.35, Math.min(1.5, targetZoom));
    if (durationMs <= 0) {
      this.zoom = clamped;
      this.zoomStart = clamped;
      this.zoomTarget = clamped;
      this.zoomTransitionDurationMs = 0;
      this.zoomTransitionElapsedMs = 0;
      this.clampPosition();
      return;
    }
    if (Math.abs(clamped - this.zoomTarget) < 0.0005 && this.zoomTransitionDurationMs > 0) {
      return;
    }
    this.zoomStart = this.zoom;
    this.zoomTarget = clamped;
    this.zoomTransitionElapsedMs = 0;
    this.zoomTransitionDurationMs = durationMs;
  }

  // Enquadra dois personagens juntos com margem >= 10% em cada lado, afastando o zoom se preciso.
  frameTwoCharacters(
    charAX: number,
    charBX: number,
    targetY: number,
    smoothing = 0.2,
    zoomTransitionMs = 240,
  ): TwoCharacterFraming {
    const framing = computeTwoCharacterFraming(charAX, charBX, this.viewWidth, this.worldWidth);
    this.setZoomTarget(framing.zoom, zoomTransitionMs);
    this.follow(framing.centerX, targetY, smoothing);
    return framing;
  }

  // Segue um ponto focal (por exemplo, ponto médio entre Ren e o guarda) suavemente.
  follow(targetX: number, targetY: number, smoothing = 0.14): void {
    const effectiveViewW = this.viewWidth / this.zoom;
    const effectiveViewH = this.viewHeight / this.zoom;
    const desiredX = targetX - effectiveViewW * 0.5;
    const desiredY = targetY - effectiveViewH * (this.bottomPad > 0 ? 0.5 : 0.58);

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
    // Atualiza transição suave de zoom (easeOutCubic)
    if (this.zoomTransitionDurationMs > 0) {
      this.zoomTransitionElapsedMs += dtMs;
      const t = Math.min(1, this.zoomTransitionElapsedMs / this.zoomTransitionDurationMs);
      const eased = 1 - (1 - t) ** 3;
      this.zoom = this.zoomStart + (this.zoomTarget - this.zoomStart) * eased;
      if (t >= 1) {
        this.zoom = this.zoomTarget;
        this.zoomTransitionDurationMs = 0;
      }
      this.clampPosition();
    }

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
    const effectiveViewW = this.viewWidth / this.zoom;
    const effectiveViewH = this.viewHeight / this.zoom;
    const maxX = Math.max(0, this.worldWidth - effectiveViewW);
    const maxY = Math.max(0, this.worldHeight + this.bottomPad - effectiveViewH);
    this.x = Math.max(0, Math.min(maxX, this.x));
    this.y = Math.max(0, Math.min(maxY, this.y));
  }
}
