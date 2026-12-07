import type { SasakiChoiceValue } from '../combat/reflexDuel';

export type FallLocation = 'bridge_guards' | 'sasaki_p1' | 'sasaki_p2' | 'sasaki_p3';
export type DeviceKind = 'Android' | 'iPhone' | 'computador';
export type InputModeLabel = 'Toque' | 'Teclado e mouse';

export interface PlaytestAnswers {
  funRating: number | null; // 1 a 5
  sasakiDifficulty: 'Fácil' | 'Justa' | 'Difícil' | null;
  parryFeel: 'Quase sempre' | 'Às vezes' | 'Quase nunca' | null;
  controlsFeel: 'Sim' | 'Mais ou menos' | 'Não' | null;
  wouldPlayNext: 'Sim' | 'Talvez' | 'Não' | null;
  comment: string;
}

export interface PlaytestSummarySnapshot {
  readonly totalDurationMs: number;
  readonly falls: ReadonlyArray<FallLocation>;
  readonly parriesAttempted: number;
  readonly parriesPerfect: number;
  readonly parriesEarlyCount: number;
  readonly parriesEarlyAvgMs: number;
  readonly parriesLateCount: number;
  readonly parriesLateAvgMs: number;
  readonly duelReactionMs: number | null;
  readonly duelFalseStart: boolean;
  readonly duelFalseStartByCut: boolean;
  readonly duelIgnoredInputs: number;
  readonly finalChoice: SasakiChoiceValue | null;
  readonly avgFps: number;
  readonly minFps: number;
  readonly deviceKind: DeviceKind;
  readonly screenWidth: number;
  readonly screenHeight: number;
  readonly inputMode: InputModeLabel;
}

export const MAX_WHATSAPP_URL_LENGTH = 1900;

export function getAppCommitHash(): string {
  try {
    return typeof __APP_COMMIT_HASH__ === 'string' && __APP_COMMIT_HASH__.length > 0
      ? __APP_COMMIT_HASH__
      : 'dev';
  } catch {
    return 'dev';
  }
}

// Detecta tipo curto de aparelho sem coletar nenhum identificador pessoal.
export function detectDeviceKind(userAgent?: string): DeviceKind {
  const ua = userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iPhone';
  if (/Android/i.test(ua)) return 'Android';
  return 'computador';
}

// Coletor em memória da partida da fatia vertical (sem dados pessoais, sem envio automático).
export class PlaytestTelemetry {
  totalDurationMs = 0;
  private readonly fallsList: FallLocation[] = [];

  private parriesAttempted = 0;
  private parriesPerfect = 0;
  private parriesEarlyCount = 0;
  private parriesEarlySumMs = 0;
  private parriesLateCount = 0;
  private parriesLateSumMs = 0;

  duelReactionMs: number | null = null;
  duelFalseStart = false;
  duelFalseStartByCut = false;
  duelIgnoredInputs = 0;
  finalChoice: SasakiChoiceValue | null = null;

  private readonly fpsWindowSamples: number[] = [];
  private fpsSampleAccumMs = 0;

  deviceKind: DeviceKind;
  screenWidth: number;
  screenHeight: number;
  inputMode: InputModeLabel = 'Teclado e mouse';

  constructor(
    deviceKind: DeviceKind = detectDeviceKind(),
    screenWidth: number = typeof window !== 'undefined' ? window.innerWidth : 960,
    screenHeight: number = typeof window !== 'undefined' ? window.innerHeight : 540,
  ) {
    this.deviceKind = deviceKind;
    this.screenWidth = Math.round(screenWidth);
    this.screenHeight = Math.round(screenHeight);
  }

  reset(): void {
    this.totalDurationMs = 0;
    this.fallsList.length = 0;
    this.parriesAttempted = 0;
    this.parriesPerfect = 0;
    this.parriesEarlyCount = 0;
    this.parriesEarlySumMs = 0;
    this.parriesLateCount = 0;
    this.parriesLateSumMs = 0;
    this.duelReactionMs = null;
    this.duelFalseStart = false;
    this.duelFalseStartByCut = false;
    this.duelIgnoredInputs = 0;
    this.finalChoice = null;
    this.fpsWindowSamples.length = 0;
    this.fpsSampleAccumMs = 0;
  }

  setInputMode(mode: InputModeLabel): void {
    this.inputMode = mode;
  }

  updateScreenSize(width: number, height: number): void {
    this.screenWidth = Math.round(width);
    this.screenHeight = Math.round(height);
  }

  recordFall(where: FallLocation): void {
    this.fallsList.push(where);
  }

  recordParryPerfect(): void {
    this.parriesAttempted += 1;
    this.parriesPerfect += 1;
  }

  recordParryEarly(deltaMs: number): void {
    this.parriesAttempted += 1;
    this.parriesEarlyCount += 1;
    this.parriesEarlySumMs += Math.max(0, deltaMs);
  }

  recordParryLate(deltaMs: number): void {
    this.parriesAttempted += 1;
    this.parriesLateCount += 1;
    this.parriesLateSumMs += Math.max(0, deltaMs);
  }

  recordDuelResult(
    reactionMs: number | null,
    falseStart: boolean,
    falseStartByCut = false,
    ignoredInputs = 0,
  ): void {
    this.duelReactionMs = reactionMs;
    this.duelFalseStart = falseStart;
    this.duelFalseStartByCut = falseStartByCut;
    this.duelIgnoredInputs = Math.max(0, Math.round(ignoredInputs));
  }

  recordChoice(choice: SasakiChoiceValue): void {
    this.finalChoice = choice;
  }

  // Registra 1 amostra de FPS a cada janela de 1 segundo (1000 ms).
  sampleFps(dtMs: number, currentFps: number): void {
    if (currentFps <= 0) return;
    this.fpsSampleAccumMs += dtMs;
    if (this.fpsSampleAccumMs >= 1000) {
      this.fpsSampleAccumMs -= 1000;
      this.fpsWindowSamples.push(Math.round(currentFps));
    }
  }

  // Adiciona amostra direta de janela de 1 s (útil em testes unitários).
  pushFpsWindowSample(fps: number): void {
    if (fps > 0) {
      this.fpsWindowSamples.push(Math.round(fps));
    }
  }

  getSnapshot(): PlaytestSummarySnapshot {
    const earlyAvg =
      this.parriesEarlyCount > 0 ? Math.round(this.parriesEarlySumMs / this.parriesEarlyCount) : 0;
    const lateAvg =
      this.parriesLateCount > 0 ? Math.round(this.parriesLateSumMs / this.parriesLateCount) : 0;

    let avgFps = 0;
    let minFps = 0;
    if (this.fpsWindowSamples.length > 0) {
      let sum = 0;
      minFps = this.fpsWindowSamples[0] ?? 0;
      for (const s of this.fpsWindowSamples) {
        sum += s;
        if (s < minFps) minFps = s;
      }
      avgFps = Math.round(sum / this.fpsWindowSamples.length);
    }

    return {
      totalDurationMs: this.totalDurationMs,
      falls: [...this.fallsList],
      parriesAttempted: this.parriesAttempted,
      parriesPerfect: this.parriesPerfect,
      parriesEarlyCount: this.parriesEarlyCount,
      parriesEarlyAvgMs: earlyAvg,
      parriesLateCount: this.parriesLateCount,
      parriesLateAvgMs: lateAvg,
      duelReactionMs: this.duelReactionMs,
      duelFalseStart: this.duelFalseStart,
      duelFalseStartByCut: this.duelFalseStartByCut,
      duelIgnoredInputs: this.duelIgnoredInputs,
      finalChoice: this.finalChoice,
      avgFps,
      minFps,
      deviceKind: this.deviceKind,
      screenWidth: this.screenWidth,
      screenHeight: this.screenHeight,
      inputMode: this.inputMode,
    };
  }
}

const FALL_LABELS: Record<FallLocation, string> = {
  bridge_guards: 'guardas da ponte',
  sasaki_p1: 'Sasaki fase 1',
  sasaki_p2: 'Sasaki fase 2',
  sasaki_p3: 'Sasaki fase 3',
};

function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.round(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}min${String(sec).padStart(2, '0')}s`;
}

function formatFalls(falls: ReadonlyArray<FallLocation>): string {
  if (falls.length === 0) return '0';
  const counts = new Map<FallLocation, number>();
  for (const f of falls) {
    counts.set(f, (counts.get(f) ?? 0) + 1);
  }
  const parts: string[] = [];
  for (const [loc, count] of counts.entries()) {
    const label = FALL_LABELS[loc];
    parts.push(count > 1 ? `${count}x ${label}` : label);
  }
  return `${falls.length} (${parts.join(', ')})`;
}

// Monta o texto curto e legível para WhatsApp / área de transferência.
export function formatPlaytestReport(
  answers: PlaytestAnswers,
  telemetry: PlaytestSummarySnapshot,
  commitHash: string = getAppCommitHash(),
): string {
  const funStr = answers.funRating !== null ? `${answers.funRating}/5` : 'pulou';
  const sasakiStr = answers.sasakiDifficulty ?? 'pulou';
  const parryFeelStr = answers.parryFeel ?? 'pulou';
  const controlsStr = answers.controlsFeel ?? 'pulou';
  const nextStr = answers.wouldPlayNext ?? 'pulou';

  const trimmedComment = answers.comment.trim().replace(/\s+/g, ' ');
  const commentLine = trimmedComment.length > 0 ? `Comentário: ${trimmedComment}` : 'Comentário: —';

  const earlyStr =
    telemetry.parriesEarlyCount > 0
      ? `${telemetry.parriesEarlyCount} cedo (média ${telemetry.parriesEarlyAvgMs} ms)`
      : '0 cedo';
  const lateStr =
    telemetry.parriesLateCount > 0
      ? `${telemetry.parriesLateCount} tarde (média ${telemetry.parriesLateAvgMs} ms)`
      : '0 tarde';

  const ignoredSuffix =
    telemetry.duelIgnoredInputs > 0
      ? ` (${telemetry.duelIgnoredInputs} ${telemetry.duelIgnoredInputs === 1 ? 'toque ignorado' : 'toques ignorados'})`
      : '';
  const duelBase = telemetry.duelFalseStart
    ? telemetry.duelFalseStartByCut
      ? 'queimou com Corte'
      : 'queimou largada'
    : telemetry.duelReactionMs !== null
      ? `${telemetry.duelReactionMs} ms`
      : '—';
  const duelStr = `${duelBase}${ignoredSuffix}`;

  const choiceStr =
    telemetry.finalChoice === 'poupou'
      ? 'poupou'
      : telemetry.finalChoice === 'matou'
        ? 'golpe final'
        : '—';

  const fpsStr =
    telemetry.avgFps > 0 ? `FPS médio ${telemetry.avgFps}, mínimo ${telemetry.minFps}` : 'FPS —';

  return [
    'O Último Hitokiri · teste da fatia vertical',
    `Diversão: ${funStr} · Sasaki: ${sasakiStr} · Aparo: ${parryFeelStr} · Controles: ${controlsStr} · Próxima parte: ${nextStr}`,
    commentLine,
    '---',
    `Tempo: ${formatDuration(telemetry.totalDurationMs)} · Quedas: ${formatFalls(telemetry.falls)} · Aparos: ${telemetry.parriesAttempted} tentados, ${telemetry.parriesPerfect} perfeitos, ${earlyStr}, ${lateStr}`,
    `Duelo: ${duelStr} · Escolha: ${choiceStr} · ${fpsStr}`,
    `Aparelho: ${telemetry.deviceKind} ${telemetry.screenWidth}x${telemetry.screenHeight} · ${telemetry.inputMode}`,
    `Versão: ${commitHash}`,
  ].join('\n');
}

// Gera a URL https://wa.me/?text=... garantindo que nunca ultrapasse o limite seguro de link.
export function buildWhatsAppUrl(
  answers: PlaytestAnswers,
  telemetry: PlaytestSummarySnapshot,
  commitHash: string = getAppCommitHash(),
): string {
  const prefix = 'https://wa.me/?text=';
  let report = formatPlaytestReport(answers, telemetry, commitHash);
  let url = `${prefix}${encodeURIComponent(report)}`;

  if (url.length <= MAX_WHATSAPP_URL_LENGTH) {
    return url;
  }

  // Se o comentário livre for muito grande, trunca progressivamente o comentário preservando a telemetria
  let maxCommentChars = Math.max(0, Math.min(answers.comment.length, 320));
  while (url.length > MAX_WHATSAPP_URL_LENGTH && maxCommentChars > 0) {
    maxCommentChars = Math.max(0, maxCommentChars - 30);
    const shortComment =
      maxCommentChars > 3 ? `${answers.comment.trim().slice(0, maxCommentChars - 3)}...` : '';
    report = formatPlaytestReport({ ...answers, comment: shortComment }, telemetry, commitHash);
    url = `${prefix}${encodeURIComponent(report)}`;
  }

  return url;
}

// Dados de exemplo realistas para o atalho ?stage=feedback.
export function createSampleTelemetry(): PlaytestSummarySnapshot {
  return {
    totalDurationMs: 252000, // 4min12s
    falls: ['sasaki_p2', 'sasaki_p2'],
    parriesAttempted: 14,
    parriesPerfect: 6,
    parriesEarlyCount: 5,
    parriesEarlyAvgMs: 90,
    parriesLateCount: 3,
    parriesLateAvgMs: 70,
    duelReactionMs: 312,
    duelFalseStart: false,
    duelFalseStartByCut: false,
    duelIgnoredInputs: 0,
    finalChoice: 'poupou',
    avgFps: 58,
    minFps: 41,
    deviceKind: 'iPhone',
    screenWidth: 390,
    screenHeight: 844,
    inputMode: 'Toque',
  };
}
