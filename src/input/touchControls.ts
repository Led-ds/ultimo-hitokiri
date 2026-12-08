import { COMBAT_CONFIG } from '../combat/config';
import type { RawInputState } from './types';

export interface TouchControlsOptions {
  toLocalDelta: (dx: number, dy: number) => { x: number; y: number };
  onVisibilityChange?: (visible: boolean) => void;
}

// Controles virtuais de toque: analógico exclusivamente horizontal à esquerda e
// 3 botões (Corte, Guarda, Esquiva) à direita, com Pointer Events multitoque sem perda.
export class TouchControls {
  private readonly root: HTMLDivElement;
  private readonly stickZone: HTMLDivElement;
  private readonly stickKnob: HTMLDivElement;
  private readonly cutBtn: HTMLDivElement;
  private readonly guardBtn: HTMLDivElement;
  private readonly dodgeBtn: HTMLDivElement;
  private readonly cutChargeRing: HTMLDivElement;

  private readonly toLocalDelta: (dx: number, dy: number) => { x: number; y: number };
  private readonly onVisibilityChange?: (visible: boolean) => void;

  private readonly stickRadiusPx = 44;
  private readonly deadzone = COMBAT_CONFIG.controls.stickDeadzone;

  private stickPointerId: number | null = null;
  private stickOriginX = 0;
  private stickOriginY = 0;
  private stickAxisX = 0;

  private readonly cutPointers = new Set<number>();
  private readonly guardPointers = new Set<number>();
  private readonly dodgePointers = new Set<number>();

  private enabled = false;
  private mode: 'auto' | 'always' | 'never' = 'auto';
  private detectedTouchDevice = false;
  private gameplayActive = true;
  private visible = false;

  constructor(container: HTMLElement, options: TouchControlsOptions) {
    this.toLocalDelta = options.toLocalDelta;
    this.onVisibilityChange = options.onVisibilityChange;

    this.root = document.createElement('div');
    this.root.className = 'touch-layer';

    // --- Analógico horizontal à esquerda ---
    this.stickZone = document.createElement('div');
    this.stickZone.className = 'touch-stick-zone';
    this.stickZone.setAttribute('aria-label', 'Analógico horizontal para andar');

    const stickBase = document.createElement('div');
    stickBase.className = 'touch-stick-base';
    const track = document.createElement('div');
    track.className = 'touch-stick-track';
    this.stickKnob = document.createElement('div');
    this.stickKnob.className = 'touch-stick-knob idle';
    stickBase.append(track, this.stickKnob);
    this.stickZone.appendChild(stickBase);

    // --- 3 botões à direita (Corte, Guarda, Esquiva) ---
    const actionCluster = document.createElement('div');
    actionCluster.className = 'touch-actions';

    this.cutBtn = this.createActionButton('Corte', 'touch-btn touch-btn-cut');
    this.cutChargeRing = document.createElement('div');
    this.cutChargeRing.className = 'touch-charge-ring';
    this.cutBtn.appendChild(this.cutChargeRing);

    this.guardBtn = this.createActionButton('Guarda', 'touch-btn touch-btn-guard');
    this.dodgeBtn = this.createActionButton('Esquiva', 'touch-btn touch-btn-dodge');

    actionCluster.append(this.guardBtn, this.dodgeBtn, this.cutBtn);
    this.root.append(this.stickZone, actionCluster);
    container.appendChild(this.root);

    this.bindStickEvents();
    this.bindButtonEvents(this.cutBtn, this.cutPointers);
    this.bindButtonEvents(this.guardBtn, this.guardPointers);
    this.bindButtonEvents(this.dodgeBtn, this.dodgePointers);

    // Mostra automaticamente em dispositivos de toque (pointer: coarse ou ontouchstart)
    this.detectedTouchDevice =
      (typeof window.matchMedia === 'function' &&
        window.matchMedia('(pointer: coarse)').matches) ||
      'ontouchstart' in window;
    this.setMode('auto');

    // Se o usuário tocar na tela em dispositivo híbrido, ativa os controles automaticamente
    window.addEventListener('pointerdown', this.onGlobalPointerDown, { passive: true });
  }

  get isVisible(): boolean {
    return this.visible;
  }

  get isEnabled(): boolean {
    return this.enabled;
  }

  setVisible(enabled: boolean): void {
    this.enabled = enabled;
    this.syncVisibility();
  }

  setMode(mode: 'auto' | 'always' | 'never'): void {
    this.mode = mode;
    if (mode === 'always') {
      this.enabled = true;
    } else if (mode === 'never') {
      this.enabled = false;
    } else {
      this.enabled = this.detectedTouchDevice;
    }
    this.syncVisibility();
  }

  // Controles de luta só aparecem nas partes jogáveis (ponte, duelo, Sasaki, laboratório).
  // Ficam ocultos em cartelas, fala final, escolha, questionário, tela final e galeria.
  setGameplayActive(active: boolean): void {
    this.gameplayActive = active;
    this.syncVisibility();
  }

  toggleVisible(): void {
    this.setVisible(!this.enabled);
  }

  private syncVisibility(): void {
    const nextVisible = this.enabled && this.gameplayActive;
    this.visible = nextVisible;
    this.root.hidden = !nextVisible;
    if (!nextVisible) {
      this.clearAllPointers();
    }
    this.onVisibilityChange?.(nextVisible);
  }

  setAttackChargeProgress(progress: number): void {
    const clamped = Math.max(0, Math.min(1, progress));
    this.cutChargeRing.style.opacity = clamped > 0.05 ? String(0.35 + clamped * 0.65) : '0';
    this.cutChargeRing.style.transform = `scale(${0.88 + clamped * 0.2})`;
  }

  readState(): RawInputState {
    return {
      moveX: this.stickAxisX,
      attackHeld: this.cutPointers.size > 0,
      guardHeld: this.guardPointers.size > 0,
      dodgeHeld: this.dodgePointers.size > 0,
    };
  }

  destroy(): void {
    window.removeEventListener('pointerdown', this.onGlobalPointerDown);
    this.clearAllPointers();
    this.root.remove();
  }

  private createActionButton(label: string, className: string): HTMLDivElement {
    const btn = document.createElement('div');
    btn.className = className;
    btn.setAttribute('role', 'button');
    btn.setAttribute('aria-label', label);
    const span = document.createElement('span');
    span.textContent = label;
    btn.appendChild(span);
    return btn;
  }

  private readonly onGlobalPointerDown = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') {
      this.detectedTouchDevice = true;
      if (this.mode === 'auto' && !this.enabled) {
        this.setVisible(true);
      }
    }
  };

  private bindStickEvents(): void {
    this.stickZone.addEventListener('contextmenu', (e) => e.preventDefault());
    // Bloqueia zoom por duplo toque no Safari iOS sem interferir nos Pointer Events
    this.stickZone.addEventListener('touchend', (e) => e.preventDefault(), { passive: false });

    this.stickZone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (this.stickPointerId !== null) return;
      this.stickPointerId = e.pointerId;
      this.stickOriginX = e.clientX;
      this.stickOriginY = e.clientY;
      try {
        this.stickZone.setPointerCapture(e.pointerId);
      } catch {
        // Ignora caso o navegador não suporte captura para este ponteiro
      }
      this.stickKnob.classList.remove('idle');
      this.updateStickFromEvent(e);
    });

    this.stickZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.stickPointerId) return;
      e.preventDefault();
      this.updateStickFromEvent(e);
    });

    const endStick = (e: PointerEvent): void => {
      if (e.pointerId !== this.stickPointerId) return;
      this.stickPointerId = null;
      this.stickAxisX = 0;
      this.stickKnob.classList.add('idle');
      this.stickKnob.style.transform = 'translate(0px, 0px)';
    };

    this.stickZone.addEventListener('pointerup', endStick);
    this.stickZone.addEventListener('pointercancel', endStick);
    this.stickZone.addEventListener('lostpointercapture', endStick);
  }

  private updateStickFromEvent(e: PointerEvent): void {
    // Analógico exclusivamente horizontal: usamos apenas o eixo X local após compensar rotação CSS
    const local = this.toLocalDelta(e.clientX - this.stickOriginX, e.clientY - this.stickOriginY);
    const clampedX = Math.max(-this.stickRadiusPx, Math.min(this.stickRadiusPx, local.x));
    this.stickKnob.style.transform = `translate(${clampedX.toFixed(1)}px, 0px)`;

    const norm = clampedX / this.stickRadiusPx;
    if (Math.abs(norm) < this.deadzone) {
      this.stickAxisX = 0;
    } else {
      const sign = norm > 0 ? 1 : -1;
      this.stickAxisX = ((Math.abs(norm) - this.deadzone) / (1 - this.deadzone)) * sign;
    }
  }

  private bindButtonEvents(btn: HTMLDivElement, pointerSet: Set<number>): void {
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
    // Bloqueia zoom por duplo toque no Safari iOS (ex.: toques rápidos no botão Guarda)
    btn.addEventListener('touchend', (e) => e.preventDefault(), { passive: false });
    btn.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });

    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      pointerSet.add(e.pointerId);
      try {
        btn.setPointerCapture(e.pointerId);
      } catch {
        // Ignora em ambientes sem suporte
      }
      btn.classList.add('active');
    });

    const endPointer = (e: PointerEvent): void => {
      if (!pointerSet.has(e.pointerId)) return;
      pointerSet.delete(e.pointerId);
      if (pointerSet.size === 0) {
        btn.classList.remove('active');
      }
    };

    btn.addEventListener('pointerup', endPointer);
    btn.addEventListener('pointercancel', endPointer);
    btn.addEventListener('lostpointercapture', endPointer);
  }

  private clearAllPointers(): void {
    this.stickPointerId = null;
    this.stickAxisX = 0;
    this.stickKnob.classList.add('idle');
    this.stickKnob.style.transform = 'translate(0px, 0px)';
    this.cutPointers.clear();
    this.guardPointers.clear();
    this.dodgePointers.clear();
    this.cutBtn.classList.remove('active');
    this.guardBtn.classList.remove('active');
    this.dodgeBtn.classList.remove('active');
  }
}
