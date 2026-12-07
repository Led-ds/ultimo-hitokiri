import type { Camera2D } from './camera';

// Gerencia rotação automática para paisagem em celulares em pé (via CSS .rot.rotated)
// e redimensionamento do Canvas respeitando devicePixelRatio (limitado a 2 para manter 60 fps).
export class ViewportController {
  private readonly appEl: HTMLElement;
  private readonly rotEl: HTMLElement;
  private readonly stageEl: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly camera: Camera2D;

  private autoRotateLandscape = true;
  private touchControlsVisible = false;
  private rotated = false;
  private dpr = 1;

  constructor(
    appEl: HTMLElement,
    rotEl: HTMLElement,
    stageEl: HTMLElement,
    canvas: HTMLCanvasElement,
    camera: Camera2D,
  ) {
    this.appEl = appEl;
    this.rotEl = rotEl;
    this.stageEl = stageEl;
    this.canvas = canvas;
    this.camera = camera;
  }

  get isRotated(): boolean {
    return this.rotated;
  }

  get isAutoRotateEnabled(): boolean {
    return this.autoRotateLandscape;
  }

  get devicePixelRatio(): number {
    return this.dpr;
  }

  setAutoRotate(enabled: boolean): void {
    this.autoRotateLandscape = enabled;
    this.applyLayout();
  }

  setTouchControlsVisible(visible: boolean): void {
    if (this.touchControlsVisible === visible) return;
    this.touchControlsVisible = visible;
    this.applyLayout();
  }

  attach(): void {
    window.addEventListener('resize', this.applyLayout);
    window.addEventListener('orientationchange', this.applyLayout);
    this.applyLayout();
  }

  detach(): void {
    window.removeEventListener('resize', this.applyLayout);
    window.removeEventListener('orientationchange', this.applyLayout);
  }

  // Converte deslocamento de tela (clientX/clientY) para coordenadas locais do container rotacionado.
  toLocalDelta(dx: number, dy: number): { x: number; y: number } {
    return this.rotated ? { x: dy, y: -dx } : { x: dx, y: dy };
  }

  readonly applyLayout = (): void => {
    const isCoarsePointer =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches;
    const isPortrait = window.innerHeight > window.innerWidth;

    this.rotated = this.autoRotateLandscape && isCoarsePointer && isPortrait;
    this.rotEl.classList.toggle('rotated', this.rotated);

    if (this.rotated) {
      this.rotEl.style.width = `${this.appEl.clientHeight}px`;
      this.rotEl.style.height = `${this.appEl.clientWidth}px`;
    } else {
      this.rotEl.style.width = '';
      this.rotEl.style.height = '';
    }

    const stageW = this.stageEl.clientWidth || window.innerWidth;
    const stageH = this.stageEl.clientHeight || window.innerHeight;
    this.camera.updateViewport(stageW, stageH, this.touchControlsVisible);

    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    const targetW = Math.round(this.camera.viewWidth * this.dpr);
    const targetH = Math.round(this.camera.viewHeight * this.dpr);

    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
  };
}
