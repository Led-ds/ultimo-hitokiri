import type {
  AppSettings,
  FilmEffectsMode,
  TouchControlsMode,
} from '../app/settingsStore';
import { COMBAT_CONFIG, type ParryPresetName } from '../combat/config';
import { getAppCommitHash } from '../feedback/playtestTelemetry';

export type ActiveMenuView = 'none' | 'title' | 'pause' | 'settings' | 'about';

export interface AppMenusCallbacks {
  onPlay: () => void;
  onResume: () => void;
  onRestart: () => void;
  onReturnToTitle: () => void;
  onSettingsChange: (next: AppSettings) => void;
  onCheckUpdate: () => Promise<string>;
  onExportSaveCode?: () => string;
  onImportSaveCode?: (code: string) => { ok: boolean; message: string };
}

// Telas de menu do app (Tela inicial, Pausa, Ajustes e Sobre) no estilo sumi-e:
// papel claro (#E8E4D9), tinta preta (#171717), vermelho (#A52B2B) só para o botão principal.
export class AppMenus {
  private readonly root: HTMLDivElement;
  private readonly callbacks: AppMenusCallbacks;

  private view: ActiveMenuView = 'none';
  private returnView: 'title' | 'pause' = 'title';
  private hasProgress = false;
  private settings: AppSettings;

  constructor(
    container: HTMLElement,
    initialSettings: AppSettings,
    hasProgress: boolean,
    callbacks: AppMenusCallbacks,
  ) {
    this.settings = { ...initialSettings };
    this.hasProgress = hasProgress;
    this.callbacks = callbacks;

    this.root = document.createElement('div');
    this.root.className = 'app-menu-layer';
    this.root.hidden = true;

    // Impede que toques ou teclas dentro dos menus vazem para o jogo
    this.root.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.root.addEventListener('mousedown', (e) => e.stopPropagation());
    this.root.addEventListener('keydown', (e) => e.stopPropagation());

    container.appendChild(this.root);
  }

  get currentView(): ActiveMenuView {
    return this.view;
  }

  get isOpen(): boolean {
    return this.view !== 'none';
  }

  setHasProgress(hasProgress: boolean): void {
    this.hasProgress = hasProgress;
    if (this.view === 'title') {
      this.render();
    }
  }

  setSettings(settings: AppSettings): void {
    this.settings = { ...settings };
    if (this.view === 'settings') {
      this.render();
    }
  }

  openTitle(): void {
    this.view = 'title';
    this.returnView = 'title';
    this.root.hidden = false;
    this.render();
  }

  openPause(): void {
    this.view = 'pause';
    this.returnView = 'pause';
    this.root.hidden = false;
    this.render();
  }

  openSettings(from: 'title' | 'pause'): void {
    this.returnView = from;
    this.view = 'settings';
    this.root.hidden = false;
    this.render();
  }

  openAbout(): void {
    this.returnView = 'title';
    this.view = 'about';
    this.root.hidden = false;
    this.render();
  }

  close(): void {
    this.view = 'none';
    this.root.hidden = true;
    this.root.innerHTML = '';
  }

  private render(): void {
    this.root.innerHTML = '';
    this.root.className = `app-menu-layer app-menu-${this.view}`;

    if (this.view === 'title') {
      this.renderTitle();
    } else if (this.view === 'pause') {
      this.renderPause();
    } else if (this.view === 'settings') {
      this.renderSettings();
    } else if (this.view === 'about') {
      this.renderAbout();
    }
  }

  private renderTitle(): void {
    const panel = document.createElement('div');
    panel.className = 'title-panel';

    const eyebrow = document.createElement('p');
    eyebrow.className = 'title-eyebrow';
    eyebrow.textContent = 'KYOTO · 1864';

    const title = document.createElement('h1');
    title.className = 'title-brush';
    title.textContent = 'O Último Hitokiri';

    const brushRule = document.createElement('div');
    brushRule.className = 'title-brush-rule';

    const actions = document.createElement('div');
    actions.className = 'menu-btn-stack';

    const playBtn = this.makeBtn(
      this.hasProgress ? 'Continuar' : 'Jogar',
      'menu-btn menu-btn-primary',
      () => this.callbacks.onPlay(),
    );
    const settingsBtn = this.makeBtn('Ajustes', 'menu-btn', () => this.openSettings('title'));
    const aboutBtn = this.makeBtn('Sobre', 'menu-btn', () => this.openAbout());

    actions.append(playBtn, settingsBtn, aboutBtn);
    panel.append(eyebrow, title, brushRule, actions);
    this.root.appendChild(panel);
  }

  private renderPause(): void {
    const card = document.createElement('div');
    card.className = 'menu-card menu-card-compact';

    const heading = document.createElement('h2');
    heading.className = 'menu-heading';
    heading.textContent = 'Pausa';

    const actions = document.createElement('div');
    actions.className = 'menu-btn-stack';

    actions.append(
      this.makeBtn('Continuar', 'menu-btn menu-btn-primary', () => this.callbacks.onResume()),
      this.makeBtn('Reiniciar', 'menu-btn', () => this.callbacks.onRestart()),
      this.makeBtn('Ajustes', 'menu-btn', () => this.openSettings('pause')),
      this.makeBtn('Menu inicial', 'menu-btn', () => this.callbacks.onReturnToTitle()),
    );

    card.append(heading, actions);
    this.root.appendChild(card);
  }

  private renderSettings(): void {
    const card = document.createElement('div');
    card.className = 'menu-card menu-card-wide';

    const header = document.createElement('div');
    header.className = 'menu-card-header';

    const heading = document.createElement('h2');
    heading.className = 'menu-heading';
    heading.textContent = 'Ajustes';

    const backBtn = this.makeBtn('Voltar', 'menu-btn menu-btn-small', () => {
      if (this.returnView === 'pause') this.openPause();
      else this.openTitle();
    });

    header.append(heading, backBtn);

    const list = document.createElement('div');
    list.className = 'settings-list';

    // 1. Volume da música
    list.appendChild(
      this.makeRangeRow('Volume da música', this.settings.musicVolume, (v) => {
        this.updateSettings({ musicVolume: v });
      }),
    );

    // 2. Volume dos efeitos
    list.appendChild(
      this.makeRangeRow('Volume dos efeitos', this.settings.sfxVolume, (v) => {
        this.updateSettings({ sfxVolume: v });
      }),
    );

    // 3. Efeitos de filme: Normal ou Reduzido
    list.appendChild(
      this.makeSegmentRow<FilmEffectsMode>(
        'Efeitos de filme',
        [
          { value: 'normal', label: 'Normal' },
          { value: 'reduced', label: 'Reduzido' },
        ],
        this.settings.filmEffects,
        (val) => this.updateSettings({ filmEffects: val }),
      ),
    );

    // 4. Janela de aparo: Acessível (300), Padrão (220), Veterano (150)
    list.appendChild(
      this.makeSegmentRow<ParryPresetName>(
        'Janela de aparo',
        [
          { value: 'accessible', label: `Acessível (${COMBAT_CONFIG.parryPresets.accessible} ms)` },
          { value: 'standard', label: `Padrão (${COMBAT_CONFIG.parryPresets.standard} ms)` },
          { value: 'veteran', label: `Veterano (${COMBAT_CONFIG.parryPresets.veteran} ms)` },
        ],
        this.settings.parryPreset,
        (val) => this.updateSettings({ parryPreset: val }),
      ),
    );

    // 5. Controles na tela: Automático, Sempre, Nunca
    list.appendChild(
      this.makeSegmentRow<TouchControlsMode>(
        'Controles na tela',
        [
          { value: 'auto', label: 'Automático' },
          { value: 'always', label: 'Sempre' },
          { value: 'never', label: 'Nunca' },
        ],
        this.settings.touchControlsMode,
        (val) => this.updateSettings({ touchControlsMode: val }),
      ),
    );

    // 6. Girar para paisagem quando o celular estiver em pé
    list.appendChild(
      this.makeSegmentRow<'on' | 'off'>(
        'Girar para paisagem em pé',
        [
          { value: 'on', label: 'Ligado' },
          { value: 'off', label: 'Desligado' },
        ],
        this.settings.autoRotateLandscape ? 'on' : 'off',
        (val) => this.updateSettings({ autoRotateLandscape: val === 'on' }),
      ),
    );

    // 7. Código de salvamento (ativado na Tarefa 2 quando callbacks existirem)
    if (this.callbacks.onExportSaveCode && this.callbacks.onImportSaveCode) {
      const saveRow = document.createElement('div');
      saveRow.className = 'settings-row settings-row-col';

      const saveLbl = document.createElement('span');
      saveLbl.className = 'settings-label';
      saveLbl.textContent = 'Código de salvamento';

      const saveStatus = document.createElement('p');
      saveStatus.className = 'settings-status';
      saveStatus.textContent = 'Use para levar seu progresso entre navegadores ou para o app instalado.';

      const codeInput = document.createElement('input');
      codeInput.type = 'text';
      codeInput.className = 'settings-code-input';
      codeInput.placeholder = 'Cole aqui um código de salvamento...';

      const btnGroup = document.createElement('div');
      btnGroup.className = 'settings-btn-group';

      const copyCodeBtn = this.makeBtn('Copiar código', 'menu-btn menu-btn-small', () => {
        const code = this.callbacks.onExportSaveCode?.() ?? '';
        codeInput.value = code;
        void this.copyText(code, saveStatus);
      });

      const pasteCodeBtn = this.makeBtn('Colar código', 'menu-btn menu-btn-small', () => {
        const raw = codeInput.value.trim();
        const res = this.callbacks.onImportSaveCode?.(raw);
        if (res) {
          saveStatus.textContent = res.message;
          saveStatus.classList.toggle('is-error', !res.ok);
        }
      });

      btnGroup.append(copyCodeBtn, pasteCodeBtn);
      saveRow.append(saveLbl, codeInput, btnGroup, saveStatus);
      list.appendChild(saveRow);
    }

    // 8. Botão Verificar atualização
    const updateRow = document.createElement('div');
    updateRow.className = 'settings-row';
    const updateStatus = document.createElement('span');
    updateStatus.className = 'settings-status';
    updateStatus.textContent = `Versão ${getAppCommitHash()}`;

    const checkBtn = this.makeBtn('Verificar atualização', 'menu-btn menu-btn-small', () => {
      updateStatus.textContent = 'Verificando...';
      void this.callbacks.onCheckUpdate().then((msg) => {
        updateStatus.textContent = msg;
      });
    });

    updateRow.append(updateStatus, checkBtn);
    list.appendChild(updateRow);

    card.append(header, list);
    this.root.appendChild(card);
  }

  private renderAbout(): void {
    const card = document.createElement('div');
    card.className = 'menu-card menu-card-compact';

    const heading = document.createElement('h2');
    heading.className = 'menu-heading';
    heading.textContent = 'Sobre';

    const body = document.createElement('div');
    body.className = 'about-body';

    const p1 = document.createElement('p');
    p1.innerHTML = `<strong>O Último Hitokiri</strong> · versão <code>${getAppCommitHash()}</code>`;

    const p2 = document.createElement('p');
    p2.textContent = 'Desenvolvido por Alex Soares.';

    const p3 = document.createElement('p');
    p3.textContent =
      'Inspirado na história do Japão do fim do século XIX; personagens fictícios.';

    const p4 = document.createElement('p');
    p4.className = 'about-privacy';
    p4.textContent =
      'Contador de acessos anônimo (sem cookies, sem rastreamento individual e sem dados pessoais).';

    body.append(p1, p2, p3, p4);

    const backBtn = this.makeBtn('Voltar', 'menu-btn menu-btn-primary', () => this.openTitle());

    card.append(heading, body, backBtn);
    this.root.appendChild(card);
  }

  private updateSettings(patch: Partial<AppSettings>): void {
    this.settings = { ...this.settings, ...patch };
    this.callbacks.onSettingsChange({ ...this.settings });
  }

  private makeRangeRow(
    label: string,
    value: number,
    onChange: (val: number) => void,
  ): HTMLDivElement {
    const row = document.createElement('div');
    row.className = 'settings-row';

    const lbl = document.createElement('label');
    lbl.className = 'settings-label';
    const pct = Math.round(value * 100);
    lbl.textContent = `${label} (${pct}%)`;

    const input = document.createElement('input');
    input.type = 'range';
    input.min = '0';
    input.max = '100';
    input.value = String(pct);
    input.className = 'settings-range';
    input.addEventListener('input', () => {
      const next = Number(input.value) / 100;
      lbl.textContent = `${label} (${input.value}%)`;
      onChange(next);
    });

    row.append(lbl, input);
    return row;
  }

  private makeSegmentRow<T extends string>(
    label: string,
    options: ReadonlyArray<{ readonly value: T; readonly label: string }>,
    current: T,
    onSelect: (val: T) => void,
  ): HTMLDivElement {
    const row = document.createElement('div');
    row.className = 'settings-row settings-row-col';

    const lbl = document.createElement('span');
    lbl.className = 'settings-label';
    lbl.textContent = label;

    const group = document.createElement('div');
    group.className = 'settings-segment';

    for (const opt of options) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'segment-btn';
      if (opt.value === current) btn.classList.add('active');
      btn.textContent = opt.label;
      btn.addEventListener('click', () => {
        for (const child of Array.from(group.children)) {
          child.classList.remove('active');
        }
        btn.classList.add('active');
        onSelect(opt.value);
      });
      group.appendChild(btn);
    }

    row.append(lbl, group);
    return row;
  }

  private makeBtn(label: string, className: string, onClick: () => void): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = className;
    btn.textContent = label;
    btn.addEventListener('click', onClick);
    return btn;
  }

  private async copyText(text: string, statusEl: HTMLElement): Promise<void> {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        statusEl.textContent = 'Código copiado! Guarde em um lugar seguro.';
      } else {
        statusEl.textContent = 'Código gerado no campo acima — selecione e copie.';
      }
      statusEl.classList.remove('is-error');
    } catch {
      statusEl.textContent = 'Código gerado no campo acima — selecione e copie.';
    }
  }
}
