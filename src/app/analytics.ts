export type AnalyticsEventName =
  | 'app_open'
  | 'play_start'
  | 'duel_reached'
  | 'slice_finished'
  | 'feedback_opened'
  | 'app_installed';

export interface AnalyticsTransport {
  send(url: string): void;
}

export function isDoNotTrackEnabled(
  nav: { readonly doNotTrack?: string | null; readonly globalPrivacyControl?: boolean } | undefined =
    typeof navigator !== 'undefined'
      ? (navigator as Navigator & { globalPrivacyControl?: boolean })
      : undefined,
  win: { readonly doNotTrack?: string | null } | undefined =
    typeof window !== 'undefined'
      ? (window as Window & { doNotTrack?: string | null })
      : undefined,
): boolean {
  if (nav?.doNotTrack === '1' || nav?.doNotTrack === 'yes') return true;
  if (win?.doNotTrack === '1' || win?.doNotTrack === 'yes') return true;
  if (nav?.globalPrivacyControl === true) return true;
  return false;
}

export function buildGoatCounterEventUrl(siteCode: string, event: AnalyticsEventName): string {
  const cleanCode = siteCode.trim().replace(/[^a-zA-Z0-9-]/g, '');
  return `https://${cleanCode}.goatcounter.com/count?p=${encodeURIComponent(`/ev/${event}`)}&e=true`;
}

function createDefaultTransport(): AnalyticsTransport {
  return {
    send(url: string): void {
      if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        navigator.sendBeacon(url);
        return;
      }
      if (typeof fetch === 'function') {
        void fetch(url, { mode: 'no-cors', keepalive: true }).catch(() => {});
      }
    },
  };
}

// Contador de acessos anônimo via GoatCounter (sem cookies, sem dados pessoais).
// Fica completamente desligado quando VITE_GOATCOUNTER_CODE está vazio ou quando Do Not Track está ativo.
export class AnonymousAnalytics {
  private readonly siteCode: string;
  private readonly dntCheck: () => boolean;
  private readonly transport: AnalyticsTransport;

  constructor(
    siteCode: string = readConfiguredGoatCounterCode(),
    dntCheck: () => boolean = () => isDoNotTrackEnabled(),
    transport: AnalyticsTransport = createDefaultTransport(),
  ) {
    this.siteCode = siteCode.trim();
    this.dntCheck = dntCheck;
    this.transport = transport;
  }

  get isEnabled(): boolean {
    return this.siteCode.length > 0 && !this.dntCheck();
  }

  track(event: AnalyticsEventName): boolean {
    if (!this.isEnabled) return false;
    const url = buildGoatCounterEventUrl(this.siteCode, event);
    this.transport.send(url);
    return true;
  }
}

function readConfiguredGoatCounterCode(): string {
  try {
    const val = (import.meta as unknown as { env?: Record<string, string | undefined> }).env
      ?.VITE_GOATCOUNTER_CODE;
    return typeof val === 'string' ? val.trim() : '';
  } catch {
    return '';
  }
}
