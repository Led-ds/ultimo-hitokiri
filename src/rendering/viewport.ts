import type { Camera2D } from './camera';

// Gerencia rotação automática para paisagem em celulares em pé (via CSS .rot.rotated),
// bloqueio de zoom/pinça do Safari iOS, recomposição por visualViewport e DPR limitado a 2.
export class ViewportController {
  private readonly appEl: HTMLElement;
  private readonly rotEl: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly camera: Camera2D;

  private autoRotateLandscape = true;
  private touchControlsVisible = false;
  private rotated = false;
  private dpr = 1;
  private detectedZoomScale = 1;

  constructor(
    appEl: HTMLElement,
    rotEl: HTMLElement,
    _stageEl: HTMLElement,
    canvas: HTMLCanvasElement,
    camera: Camera2D,
  ) {
    this.appEl = appEl;
    this.rotEl = rotEl;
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

  get lastVisualViewportScale(): number {
    return this.detectedZoomScale;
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
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', this.applyLayout);
      window.visualViewport.addEventListener('scroll', this.applyLayout);
    }

    // Bloqueia gestos de pinça do Safari (iOS) e zoom por duplo clique
    document.addEventListener('gesturestart', this.preventZoomEvent, { passive: false });
    document.addEventListener('gesturechange', this.preventZoomEvent, { passive: false });
    document.addEventListener('gestureend', this.preventZoomEvent, { passive: false });
    document.addEventListener('dblclick', this.preventZoomEvent, { passive: false });

    this.applyLayout();
  }

  detach(): void {
    window.removeEventListener('resize', this.applyLayout);
    window.removeEventListener('orientationchange', this.applyLayout);
    if (window.visualViewport) {
      window.visualViewport.removeEventListener('resize', this.applyLayout);
      window.visualViewport.removeEventListener('scroll', this.applyLayout);
    }
    document.removeEventListener('gesturestart', this.preventZoomEvent);
    document.removeEventListener('gesturechange', this.preventZoomEvent);
    document.removeEventListener('gestureend', this.preventZoomEvent);
    document.removeEventListener('dblclick', this.preventZoomEvent);
  }

  // Converte deslocamento de tela (clientX/clientY) para coordenadas locais do container rotacionado.
  toLocalDelta(dx: number, dy: number): { x: number; y: number } {
    return this.rotated ? { x: dy, y: -dx } : { x: dx, y: dy };
  }

  private readonly preventZoomEvent = (e: Event): void => {
    e.preventDefault();
  };

  readonly applyLayout = (): void => {
    const vv = window.visualViewport;
    const viewportW = vv ? Math.round(vv.width) : window.innerWidth;
    const viewportH = vv ? Math.round(vv.height) : window.innerHeight;
    this.detectedZoomScale = vv ? vv.scale : 1;

    // Recomposição garantida baseada no visualViewport (mesmo quando barras do Safari somem/aparecem
    // ou se visualViewport.scale > 1, evitando cortes ou faixa vazia à direita).
    this.appEl.style.width = `${viewportW}px`;
    this.appEl.style.height = `${viewportH}px`;
    if (vv && (vv.scale > 1.01 || vv.offsetLeft !== 0 || vv.offsetTop !== 0)) {
      this.appEl.style.left = `${Math.round(vv.offsetLeft)}px`;
      this.appEl.style.top = `${Math.round(vv.offsetTop)}px`;
    } else {
      this.appEl.style.left = '0px';
      this.appEl.style.top = '0px';
    }

    const isCoarsePointer =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches;
    const isPortrait = viewportH > viewportW;

    this.rotated = this.autoRotateLandscape && isCoarsePointer && isPortrait;
    this.rotEl.classList.toggle('rotated', this.rotated);

    if (this.rotated) {
      this.rotEl.style.width = `${viewportH}px`;
      this.rotEl.style.height = `${viewportW}px`;
    } else {
      this.rotEl.style.width = '100%';
      this.rotEl.style.height = '100%';
    }

    const stageW = this.rotated ? viewportH : viewportW;
    const stageH = this.rotated ? viewportW : viewportH;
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
