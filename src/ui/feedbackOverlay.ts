import {
  buildWhatsAppUrl,
  formatPlaytestReport,
  getAppCommitHash,
  type PlaytestAnswers,
  type PlaytestSummarySnapshot,
} from '../feedback/playtestTelemetry';

export interface FeedbackOverlayCallbacks {
  onReplay?: () => void;
  onClose?: () => void;
}

// Tela de questionário dos testadores (1 pergunta por vez, botões grandes, opção de pular,
// resumo final com envio pelo WhatsApp e botão Copiar respostas).
export class FeedbackOverlay {
  private readonly root: HTMLDivElement;
  private readonly card: HTMLDivElement;
  private readonly callbacks: FeedbackOverlayCallbacks;

  private snapshot: PlaytestSummarySnapshot | null = null;
  private stepIndex = 0; // 0..5 = perguntas 1..6, 6 = resumo final
  private answers: PlaytestAnswers = this.createEmptyAnswers();

  constructor(container: HTMLElement, callbacks: FeedbackOverlayCallbacks = {}) {
    this.callbacks = callbacks;

    this.root = document.createElement('div');
    this.root.className = 'feedback-overlay';
    this.root.hidden = true;

    // Impede que toques/teclas dentro do questionário vazem para o canvas do jogo
    this.root.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.root.addEventListener('mousedown', (e) => e.stopPropagation());
    this.root.addEventListener('keydown', (e) => e.stopPropagation());

    this.card = document.createElement('div');
    this.card.className = 'feedback-card';
    this.root.appendChild(this.card);
    container.appendChild(this.root);
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  open(snapshot: PlaytestSummarySnapshot): void {
    this.snapshot = snapshot;
    this.stepIndex = 0;
    this.answers = this.createEmptyAnswers();
    this.root.hidden = false;
    this.renderStep();
  }

  close(): void {
    this.root.hidden = true;
    this.callbacks.onClose?.();
  }

  private createEmptyAnswers(): PlaytestAnswers {
    return {
      funRating: null,
      sasakiDifficulty: null,
      parryFeel: null,
      controlsFeel: null,
      wouldPlayNext: null,
      comment: '',
    };
  }

  private renderStep(): void {
    this.card.innerHTML = '';

    if (this.stepIndex >= 6) {
      this.renderSummary();
      return;
    }

    const header = document.createElement('div');
    header.className = 'feedback-header';

    const progress = document.createElement('span');
    progress.className = 'feedback-progress';
    progress.textContent = `PERGUNTA ${this.stepIndex + 1} DE 6`;

    const skipBtn = document.createElement('button');
    skipBtn.type = 'button';
    skipBtn.className = 'feedback-skip';
    skipBtn.textContent = 'Pular →';
    skipBtn.addEventListener('click', () => {
      this.stepIndex += 1;
      this.renderStep();
    });

    header.append(progress, skipBtn);
    this.card.appendChild(header);

    const question = document.createElement('h2');
    question.className = 'feedback-question';
    this.card.appendChild(question);

    const optionsWrap = document.createElement('div');
    optionsWrap.className = 'feedback-options';

    switch (this.stepIndex) {
      case 0: {
        question.textContent = 'Quanto você se divertiu?';
        optionsWrap.classList.add('feedback-options-rating');
        for (const n of [1, 2, 3, 4, 5]) {
          const btn = this.makeOptionButton(String(n), () => {
            this.answers.funRating = n;
            this.stepIndex = 1;
            this.renderStep();
          });
          optionsWrap.appendChild(btn);
        }
        this.card.appendChild(optionsWrap);
        break;
      }
      case 1: {
        question.textContent = 'A luta com o Sasaki foi:';
        for (const opt of ['Fácil', 'Justa', 'Difícil'] as const) {
          optionsWrap.appendChild(
            this.makeOptionButton(opt, () => {
              this.answers.sasakiDifficulty = opt;
              this.stepIndex = 2;
              this.renderStep();
            }),
          );
        }
        this.card.appendChild(optionsWrap);
        break;
      }
      case 2: {
        question.textContent = 'Você conseguia aparar no tempo certo?';
        for (const opt of ['Quase sempre', 'Às vezes', 'Quase nunca'] as const) {
          optionsWrap.appendChild(
            this.makeOptionButton(opt, () => {
              this.answers.parryFeel = opt;
              this.stepIndex = 3;
              this.renderStep();
            }),
          );
        }
        this.card.appendChild(optionsWrap);
        break;
      }
      case 3: {
        question.textContent = 'Os controles responderam bem?';
        for (const opt of ['Sim', 'Mais ou menos', 'Não'] as const) {
          optionsWrap.appendChild(
            this.makeOptionButton(opt, () => {
              this.answers.controlsFeel = opt;
              this.stepIndex = 4;
              this.renderStep();
            }),
          );
        }
        this.card.appendChild(optionsWrap);
        break;
      }
      case 4: {
        question.textContent = 'Você jogaria a próxima parte da história?';
        for (const opt of ['Sim', 'Talvez', 'Não'] as const) {
          optionsWrap.appendChild(
            this.makeOptionButton(opt, () => {
              this.answers.wouldPlayNext = opt;
              this.stepIndex = 5;
              this.renderStep();
            }),
          );
        }
        this.card.appendChild(optionsWrap);
        break;
      }
      case 5: {
        question.textContent = 'Algo travou, ficou estranho ou difícil de entender?';
        const textarea = document.createElement('textarea');
        textarea.className = 'feedback-textarea';
        textarea.placeholder = 'Opcional — conte em uma frase o que chamou atenção...';
        textarea.maxLength = 400;
        textarea.value = this.answers.comment;
        textarea.addEventListener('input', () => {
          this.answers.comment = textarea.value;
        });

        const nextBtn = document.createElement('button');
        nextBtn.type = 'button';
        nextBtn.className = 'feedback-primary';
        nextBtn.textContent = 'Ver resumo das respostas';
        nextBtn.addEventListener('click', () => {
          this.answers.comment = textarea.value;
          this.stepIndex = 6;
          this.renderStep();
        });

        this.card.append(textarea, nextBtn);
        break;
      }
    }
  }

  private renderSummary(): void {
    const snap = this.snapshot;
    if (!snap) return;

    const commitHash = getAppCommitHash();
    const reportText = formatPlaytestReport(this.answers, snap, commitHash);
    const waUrl = buildWhatsAppUrl(this.answers, snap, commitHash);

    const title = document.createElement('h2');
    title.className = 'feedback-question';
    title.textContent = 'Obrigado por testar!';

    const subtitle = document.createElement('p');
    subtitle.className = 'feedback-note';
    subtitle.textContent = 'Nada é enviado sozinho. Escolha abaixo como mandar seu resumo:';

    const preview = document.createElement('pre');
    preview.className = 'feedback-preview';
    preview.textContent = reportText;

    const actions = document.createElement('div');
    actions.className = 'feedback-actions';

    // Botão principal: abre WhatsApp com texto pronto
    const waLink = document.createElement('a');
    waLink.className = 'feedback-primary';
    waLink.href = waUrl;
    waLink.target = '_blank';
    waLink.rel = 'noopener noreferrer';
    waLink.textContent = 'Enviar respostas pelo WhatsApp';

    // Botão secundário: copiar texto
    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'feedback-secondary';
    copyBtn.textContent = 'Copiar respostas';
    copyBtn.addEventListener('click', () => {
      void this.copyText(reportText, copyBtn);
    });

    // Botão jogar de novo
    const replayBtn = document.createElement('button');
    replayBtn.type = 'button';
    replayBtn.className = 'feedback-skip';
    replayBtn.textContent = 'Jogar de novo';
    replayBtn.addEventListener('click', () => {
      this.close();
      this.callbacks.onReplay?.();
    });

    actions.append(waLink, copyBtn, replayBtn);
    this.card.append(title, subtitle, preview, actions);
  }

  private makeOptionButton(label: string, onClick: () => void): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'feedback-option';
    btn.textContent = label;
    btn.addEventListener('click', onClick);
    return btn;
  }

  private async copyText(text: string, btn: HTMLButtonElement): Promise<void> {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
      } else {
        const tmp = document.createElement('textarea');
        tmp.value = text;
        tmp.style.position = 'fixed';
        tmp.style.opacity = '0';
        document.body.appendChild(tmp);
        tmp.select();
        document.execCommand('copy');
        document.body.removeChild(tmp);
      }
      btn.textContent = 'Respostas copiadas!';
    } catch {
      btn.textContent = 'Selecione o texto acima para copiar';
    }
  }
}
