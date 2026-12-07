import { COMBAT_CONFIG, type ParryPresetName } from '../combat/config';

export interface DebugPanelSnapshot {
  fps: number;
  renState: string;
  renPosture: number;
  guardPosture: number;
  parryWindowMs: number;
  paused: boolean;
}

export type DebugSceneOption = {
  readonly id: string;
  readonly label: string;
};

export interface DebugPanelCallbacks {
  onParryPresetChange?: (preset: ParryPresetName) => void;
  onAutoRotateToggle?: (enabled: boolean) => void;
  onTouchModeToggle?: () => void;
  onReducedEffectsToggle?: (reduced: boolean) => void;
  sceneOptions?: ReadonlyArray<DebugSceneOption>;
  initialSceneId?: string;
  onSceneChange?: (sceneId: string) => void;
}

// Painel de depuração compacto, alternável por um botão pequeno no canto superior direito.
export class DebugPanel {
  private readonly root: HTMLElement;
  private readonly toggleBtn: HTMLButtonElement;
  private readonly panel: HTMLDivElement;
  private readonly fpsVal: HTMLSpanElement;
  private readonly stateVal: HTMLSpanElement;
  private readonly renPostureVal: HTMLSpanElement;
  private readonly guardPostureVal: HTMLSpanElement;
  private readonly parryVal: HTMLSpanElement;
  private readonly parrySelect: HTMLSelectElement;
  private readonly rotateCheckbox: HTMLInputElement;
  private readonly sceneSelect: HTMLSelectElement | null = null;

  private open = false;

  constructor(container: HTMLElement, callbacks: DebugPanelCallbacks = {}) {
    this.root = document.createElement('div');
    this.root.className = 'debug-root';

    this.toggleBtn = document.createElement('button');
    this.toggleBtn.type = 'button';
    this.toggleBtn.className = 'debug-toggle';
    this.toggleBtn.textContent = 'DEP';
    this.toggleBtn.setAttribute('aria-label', 'Abrir painel de depuração');
    this.toggleBtn.addEventListener('click', () => this.setOpen(!this.open));

    this.panel = document.createElement('div');
    this.panel.className = 'debug-panel';
    this.panel.hidden = true;

    const addRow = (label: string): HTMLSpanElement => {
      const row = document.createElement('div');
      row.className = 'debug-row';
      const lbl = document.createElement('span');
      lbl.textContent = label;
      const val = document.createElement('strong');
      val.textContent = '—';
      row.append(lbl, val);
      this.panel.appendChild(row);
      return val;
    };

    this.fpsVal = addRow('FPS');
    this.stateVal = addRow('Estado Ren');
    this.renPostureVal = addRow('Postura Ren');
    this.guardPostureVal = addRow('Postura Guarda');
    this.parryVal = addRow('Janela aparo');

    // Seletor de cena (Fatia vertical / Laboratório M0 / Galeria de Poses)
    if (callbacks.sceneOptions && callbacks.sceneOptions.length > 0) {
      const sceneRow = document.createElement('label');
      sceneRow.className = 'debug-control';
      sceneRow.textContent = 'Cena ';
      const select = document.createElement('select');
      for (const optDef of callbacks.sceneOptions) {
        const opt = document.createElement('option');
        opt.value = optDef.id;
        opt.textContent = optDef.label;
        if (optDef.id === callbacks.initialSceneId) opt.selected = true;
        select.appendChild(opt);
      }
      select.addEventListener('change', () => {
        callbacks.onSceneChange?.(select.value);
      });
      sceneRow.appendChild(select);
      this.panel.appendChild(sceneRow);
      this.sceneSelect = select;
    }

    // Seletor da janela de aparo (300 acessível / 220 padrão / 150 veterano)
    const parryRow = document.createElement('label');
    parryRow.className = 'debug-control';
    parryRow.textContent = 'Aparo ';
    this.parrySelect = document.createElement('select');
    const options: Array<[ParryPresetName, string]> = [
      ['accessible', `Acessível (${COMBAT_CONFIG.parryPresets.accessible} ms)`],
      ['standard', `Padrão (${COMBAT_CONFIG.parryPresets.standard} ms)`],
      ['veteran', `Veterano (${COMBAT_CONFIG.parryPresets.veteran} ms)`],
    ];
    for (const [value, text] of options) {
      const opt = document.createElement('option');
      opt.value = value;
      opt.textContent = text;
      if (value === COMBAT_CONFIG.defaultParryPreset) opt.selected = true;
      this.parrySelect.appendChild(opt);
    }
    this.parrySelect.addEventListener('change', () => {
      callbacks.onParryPresetChange?.(this.parrySelect.value as ParryPresetName);
    });
    parryRow.appendChild(this.parrySelect);
    this.panel.appendChild(parryRow);

    // Opção de desligar rotação automática para paisagem
    const rotRow = document.createElement('label');
    rotRow.className = 'debug-control';
    this.rotateCheckbox = document.createElement('input');
    this.rotateCheckbox.type = 'checkbox';
    this.rotateCheckbox.checked = true;
    this.rotateCheckbox.addEventListener('change', () => {
      callbacks.onAutoRotateToggle?.(this.rotateCheckbox.checked);
    });
    rotRow.append(this.rotateCheckbox, document.createTextNode(' Girar paisagem'));
    this.panel.appendChild(rotRow);

    // Botão/checkbox de depuração para reduzir efeitos (granulado, riscos e chuva)
    if (callbacks.onReducedEffectsToggle) {
      const fxRow = document.createElement('label');
      fxRow.className = 'debug-control';
      const fxCheck = document.createElement('input');
      fxCheck.type = 'checkbox';
      fxCheck.checked = false;
      fxCheck.addEventListener('change', () => {
        callbacks.onReducedEffectsToggle?.(fxCheck.checked);
      });
      fxRow.append(fxCheck, document.createTextNode(' Reduzir efeitos'));
      this.panel.appendChild(fxRow);
    }

    if (callbacks.onTouchModeToggle) {
      const touchBtn = document.createElement('button');
      touchBtn.type = 'button';
      touchBtn.className = 'debug-action';
      touchBtn.textContent = 'Mostrar/ocultar toque';
      touchBtn.addEventListener('click', () => callbacks.onTouchModeToggle?.());
      this.panel.appendChild(touchBtn);
    }

    this.root.append(this.toggleBtn, this.panel);
    container.appendChild(this.root);
  }

  setSelectedScene(sceneId: string): void {
    if (this.sceneSelect) {
      this.sceneSelect.value = sceneId;
    }
  }

  setOpen(open: boolean): void {
    this.open = open;
    this.panel.hidden = !open;
    this.toggleBtn.setAttribute('aria-expanded', String(open));
  }

  update(snapshot: DebugPanelSnapshot): void {
    if (!this.open) return;
    this.fpsVal.textContent = snapshot.paused ? 'PAUSA' : `${snapshot.fps}`;
    this.stateVal.textContent = snapshot.renState;
    this.renPostureVal.textContent = `${Math.round(snapshot.renPosture)}/100`;
    this.guardPostureVal.textContent = `${Math.round(snapshot.guardPosture)}/100`;
    this.parryVal.textContent = `${snapshot.parryWindowMs} ms`;
  }
}
