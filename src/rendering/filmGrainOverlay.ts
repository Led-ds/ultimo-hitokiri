// Efeito de película antiga (jidaigeki) projetado para manter 60 fps em celulares:
// - Textura de granulado gerada uma única vez num canvas fora da tela e repetida com deslocamento a cada 2 quadros.
// - Riscos verticais ocasionais de película.
// - Vinheta de bordas escurecidas pré-renderizada em cache.
// - Oscilação de brilho estritamente limitada a no máximo 2% (0.02).
// - Faixas pretas cinematográficas (letterbox) em cima e embaixo nas cartelas e cenas de história.
export class FilmGrainOverlay {
  private grainTile: HTMLCanvasElement | null = null;
  private vignetteCache: HTMLCanvasElement | null = null;
  private vignetteW = 0;
  private vignetteH = 0;

  private frameCount = 0;
  private offsetX = 0;
  private offsetY = 0;
  private flickerAmount = 0; // limitado a [-0.02, +0.02]
  private scratchX = -1;
  private scratchFramesRemaining = 0;
  private letterboxRatio = 0; // 0..1 interpolado suavemente
  private reducedEffects = false;
  private seed = 1954; // homenagem a Kurosawa (Os Sete Samurais)

  setReducedEffects(reduced: boolean): void {
    this.reducedEffects = reduced;
  }

  get isReducedEffects(): boolean {
    return this.reducedEffects;
  }

  get grainOffsetX(): number {
    return this.offsetX;
  }

  get grainOffsetY(): number {
    return this.offsetY;
  }

  get currentFlicker(): number {
    return this.flickerAmount;
  }

  get currentLetterboxRatio(): number {
    return this.letterboxRatio;
  }

  // Avança o estado do filtro (1 chamada por quadro fixo).
  update(dtMs: number, letterboxActive: boolean): void {
    const targetBox = letterboxActive ? 1 : 0;
    const step = Math.min(1, dtMs / 260);
    this.letterboxRatio += (targetBox - this.letterboxRatio) * step;
    if (Math.abs(this.letterboxRatio - targetBox) < 0.005) {
      this.letterboxRatio = targetBox;
    }

    if (this.reducedEffects) {
      this.flickerAmount = 0;
      this.scratchFramesRemaining = 0;
      return;
    }

    this.frameCount += 1;

    // Deslocamento aleatório do granulado exatamente a cada 2 quadros
    if (this.frameCount % 2 === 0) {
      this.offsetX = Math.floor(this.nextRand() * 160);
      this.offsetY = Math.floor(this.nextRand() * 160);
      // Oscilação de brilho suave, garantidamente <= 2% (0.02)
      const raw = (this.nextRand() * 2 - 1) * 0.02;
      this.flickerAmount = Math.max(-0.02, Math.min(0.02, raw));
    }

    // Risco vertical esporádico de película (dura 2-3 quadros)
    if (this.scratchFramesRemaining > 0) {
      this.scratchFramesRemaining -= 1;
    } else if (this.nextRand() < 0.018) {
      this.scratchX = 0.08 + this.nextRand() * 0.84;
      this.scratchFramesRemaining = 2 + Math.floor(this.nextRand() * 2);
    }
  }

  render(ctx: CanvasRenderingContext2D, viewW: number, viewH: number): void {
    ctx.save();

    // 1. Bordas escurecidas (vinheta em cache)
    this.ensureVignetteCache(viewW, viewH);
    if (this.vignetteCache) {
      ctx.globalAlpha = this.reducedEffects ? 0.55 : 0.85;
      ctx.drawImage(this.vignetteCache, 0, 0, viewW, viewH);
    }

    if (!this.reducedEffects) {
      // 2. Granulado em textura pronta com deslocamento a cada 2 quadros
      this.ensureGrainTile();
      if (this.grainTile) {
        ctx.globalAlpha = 0.09;
        const tileSize = this.grainTile.width;
        for (let y = -this.offsetY; y < viewH; y += tileSize) {
          for (let x = -this.offsetX; x < viewW; x += tileSize) {
            ctx.drawImage(this.grainTile, x, y);
          }
        }
      }

      // 3. Oscilação de brilho <= 2%
      if (Math.abs(this.flickerAmount) > 0.001) {
        ctx.fillStyle = this.flickerAmount > 0 ? '#E8E4D9' : '#000000';
        ctx.globalAlpha = Math.min(0.02, Math.abs(this.flickerAmount));
        ctx.fillRect(0, 0, viewW, viewH);
      }

      // 4. Risco vertical de película esporádico
      if (this.scratchFramesRemaining > 0 && this.scratchX >= 0) {
        const sx = Math.round(this.scratchX * viewW);
        ctx.strokeStyle = 'rgba(232, 228, 217, 0.24)';
        ctx.lineWidth = 1;
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx + 1, viewH);
        ctx.stroke();
      }
    }

    // 5. Faixas pretas cinematográficas em cima e embaixo (cartelas e cenas de história)
    if (this.letterboxRatio > 0.005) {
      const barH = Math.round(viewH * 0.1 * this.letterboxRatio);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#0A0A0A';
      ctx.fillRect(0, 0, viewW, barH);
      ctx.fillRect(0, viewH - barH, viewW, barH);
    }

    ctx.restore();
  }

  private ensureGrainTile(): void {
    if (this.grainTile || typeof document === 'undefined') return;
    const size = 160;
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const c = off.getContext('2d');
    if (!c) return;

    const img = c.createImageData(size, size);
    const data = img.data;
    let s = 7771;
    for (let i = 0; i < data.length; i += 4) {
      s = (s * 1664525 + 1013904223) >>> 0;
      const v = (s >>> 24) & 0xff;
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 255;
    }
    c.putImageData(img, 0, 0);
    this.grainTile = off;
  }

  private ensureVignetteCache(w: number, h: number): void {
    if (typeof document === 'undefined') return;
    const iw = Math.max(1, Math.round(w));
    const ih = Math.max(1, Math.round(h));
    if (this.vignetteCache && this.vignetteW === iw && this.vignetteH === ih) return;

    const off = document.createElement('canvas');
    off.width = iw;
    off.height = ih;
    const c = off.getContext('2d');
    if (!c) return;

    const cx = iw * 0.5;
    const cy = ih * 0.5;
    const outerR = Math.hypot(cx, cy);
    const grad = c.createRadialGradient(cx, cy, outerR * 0.42, cx, cy, outerR);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(0.75, 'rgba(15, 15, 15, 0.18)');
    grad.addColorStop(1, 'rgba(10, 10, 10, 0.58)');
    c.fillStyle = grad;
    c.fillRect(0, 0, iw, ih);

    this.vignetteCache = off;
    this.vignetteW = iw;
    this.vignetteH = ih;
  }

  private nextRand(): number {
    this.seed = (this.seed * 1664525 + 1013904223) >>> 0;
    return this.seed / 0xffffffff;
  }
}
