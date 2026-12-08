export type InstallEnvironment =
  | 'installed'
  | 'in_app_browser'
  | 'ios_safari'
  | 'android_chrome'
  | 'desktop';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

// Detecta o ambiente para exibir a instrução correta de instalação após terminar a fatia vertical.
export function detectInstallEnvironment(
  userAgent: string = typeof navigator !== 'undefined' ? navigator.userAgent : '',
  isStandalone: boolean = isRunningStandalone(),
): InstallEnvironment {
  if (isStandalone) return 'installed';

  // Navegadores internos do Instagram, Facebook e WhatsApp não permitem instalar PWA diretamente
  if (/Instagram|WhatsApp|FBAN|FBAV|Line\//i.test(userAgent)) {
    return 'in_app_browser';
  }

  if (/iPhone|iPad|iPod/i.test(userAgent)) {
    return 'ios_safari';
  }

  if (/Android/i.test(userAgent)) {
    return 'android_chrome';
  }

  return 'desktop';
}

export function isRunningStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const mediaStandalone =
    typeof window.matchMedia === 'function' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches);
  const iosStandalone = Boolean(
    (navigator as Navigator & { standalone?: boolean }).standalone,
  );
  return mediaStandalone || iosStandalone;
}

export interface PwaManagerCallbacks {
  onInstalled?: () => void;
}

// Gerencia Service Worker (atualização com aviso discreto) e convite de instalação pós-jogo.
export class PwaManager {
  private readonly uiRoot: HTMLElement;
  private readonly callbacks: PwaManagerCallbacks;

  private deferredPrompt: BeforeInstallPromptEvent | null = null;
  private updateServiceWorkerFn: ((reloadPage?: boolean) => Promise<void>) | null = null;
  private swRegistration: ServiceWorkerRegistration | null = null;
  private hasUpdateReady = false;
  private installDismissed = false;

  private updateBanner: HTMLDivElement | null = null;
  private installModal: HTMLDivElement | null = null;

  constructor(uiRoot: HTMLElement, callbacks: PwaManagerCallbacks = {}) {
    this.uiRoot = uiRoot;
    this.callbacks = callbacks;
  }

  init(): void {
    if (typeof window === 'undefined') return;

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.deferredPrompt = e as BeforeInstallPromptEvent;
    });

    window.addEventListener('appinstalled', () => {
      this.deferredPrompt = null;
      this.closeInstallPrompt();
      this.callbacks.onInstalled?.();
    });

    // Registra Service Worker gerado pelo vite-plugin-pwa
    void import('virtual:pwa-register')
      .then(({ registerSW }) => {
        this.updateServiceWorkerFn = registerSW({
          immediate: true,
          onNeedRefresh: () => {
            this.hasUpdateReady = true;
            this.showUpdateBanner();
          },
          onRegisteredSW: (_swUrl, reg) => {
            this.swRegistration = reg ?? null;
          },
        });
      })
      .catch(() => {
        // Ambiente sem Service Worker (ex.: testes)
      });
  }

  async checkForUpdates(): Promise<string> {
    if (this.hasUpdateReady) {
      this.showUpdateBanner();
      return 'Nova versão pronta! Toque em "Atualizar" no aviso acima.';
    }
    if (!this.swRegistration) {
      return 'Você já está na versão mais recente.';
    }
    try {
      await this.swRegistration.update();
      return this.hasUpdateReady
        ? 'Nova versão encontrada! Toque em "Atualizar".'
        : 'Você já está na versão mais recente.';
    } catch {
      return 'Não foi possível verificar agora (sem conexão).';
    }
  }

  // Mostra o convite de instalação SOMENTE após terminar a fatia vertical (nunca antes de jogar).
  showInstallPromptAfterFinish(): void {
    if (this.installDismissed) return;
    const env = detectInstallEnvironment();
    if (env === 'installed') return;
    if (env === 'desktop' && !this.deferredPrompt) return;

    this.closeInstallPrompt();

    const overlay = document.createElement('div');
    overlay.className = 'install-overlay';
    overlay.addEventListener('pointerdown', (e) => e.stopPropagation());
    overlay.addEventListener('mousedown', (e) => e.stopPropagation());

    const card = document.createElement('div');
    card.className = 'menu-card menu-card-compact';

    const title = document.createElement('h2');
    title.className = 'menu-heading';
    title.textContent = 'Instalar O Último Hitokiri';

    const desc = document.createElement('p');
    desc.className = 'install-desc';

    const actions = document.createElement('div');
    actions.className = 'menu-btn-stack';

    if (env === 'in_app_browser') {
      desc.textContent =
        'Você abriu pelo navegador interno (Instagram/WhatsApp), que não instala apps. Copie o link e abra no Safari ou no Chrome para instalar e jogar offline.';
      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'menu-btn menu-btn-primary';
      copyBtn.textContent = 'Copiar link';
      copyBtn.addEventListener('click', () => {
        const cleanUrl = `${window.location.origin}${window.location.pathname}`;
        void navigator.clipboard?.writeText(cleanUrl).then(
          () => {
            copyBtn.textContent = 'Link copiado!';
          },
          () => {
            copyBtn.textContent = cleanUrl;
          },
        );
      });
      actions.appendChild(copyBtn);
    } else if (env === 'ios_safari') {
      desc.innerHTML =
        'Para jogar em tela cheia e sem internet no iPhone:<br/>1. Toque no ícone <strong>Compartilhar (⬆)</strong> na barra do Safari.<br/>2. Escolha <strong>Adicionar à Tela de Início</strong>.';
    } else if (this.deferredPrompt) {
      desc.textContent =
        'Instale na tela de início para jogar em tela cheia e sem internet.';
      const installBtn = document.createElement('button');
      installBtn.type = 'button';
      installBtn.className = 'menu-btn menu-btn-primary';
      installBtn.textContent = 'Instalar app';
      installBtn.addEventListener('click', () => {
        const promptEv = this.deferredPrompt;
        if (!promptEv) return;
        void promptEv.prompt().then(() => promptEv.userChoice).then((choice) => {
          if (choice.outcome === 'accepted') {
            this.callbacks.onInstalled?.();
          }
          this.deferredPrompt = null;
          this.closeInstallPrompt();
        });
      });
      actions.appendChild(installBtn);
    } else {
      desc.textContent =
        'No menu do Chrome (⋮), toque em "Adicionar à tela inicial" para jogar offline.';
    }

    const laterBtn = document.createElement('button');
    laterBtn.type = 'button';
    laterBtn.className = 'menu-btn';
    laterBtn.textContent = 'Agora não';
    laterBtn.addEventListener('click', () => {
      this.installDismissed = true;
      this.closeInstallPrompt();
    });

    actions.appendChild(laterBtn);
    card.append(title, desc, actions);
    overlay.appendChild(card);
    this.uiRoot.appendChild(overlay);
    this.installModal = overlay;
  }

  private closeInstallPrompt(): void {
    if (this.installModal) {
      this.installModal.remove();
      this.installModal = null;
    }
  }

  private showUpdateBanner(): void {
    if (this.updateBanner) return;
    const banner = document.createElement('div');
    banner.className = 'update-banner';
    banner.addEventListener('pointerdown', (e) => e.stopPropagation());

    const text = document.createElement('span');
    text.textContent = 'Nova versão disponível';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'update-banner-btn';
    btn.textContent = 'Atualizar';
    btn.addEventListener('click', () => {
      void this.updateServiceWorkerFn?.(true);
    });

    banner.append(text, btn);
    this.uiRoot.appendChild(banner);
    this.updateBanner = banner;
  }
}
