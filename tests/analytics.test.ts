import { describe, expect, it } from 'vitest';
import {
  AnonymousAnalytics,
  buildGoatCounterEventUrl,
  isDoNotTrackEnabled,
} from '../src/app/analytics';

describe('Contador de acessos anônimo GoatCounter (M1 Tarefa 5)', () => {
  it('fica completamente desligado quando o código do site está vazio', () => {
    const sent: string[] = [];
    const analytics = new AnonymousAnalytics('', () => false, {
      send: (url) => sent.push(url),
    });

    expect(analytics.isEnabled).toBe(false);
    expect(analytics.track('app_open')).toBe(false);
    expect(sent).toHaveLength(0);
  });

  it('respeita a opção Do Not Track / Global Privacy Control do navegador', () => {
    expect(isDoNotTrackEnabled({ doNotTrack: '1' }, undefined)).toBe(true);
    expect(isDoNotTrackEnabled({ globalPrivacyControl: true }, undefined)).toBe(true);
    expect(isDoNotTrackEnabled({ doNotTrack: '0' }, { doNotTrack: '0' })).toBe(false);

    const sent: string[] = [];
    const analytics = new AnonymousAnalytics('ultimo-hitokiri', () => true, {
      send: (url) => sent.push(url),
    });
    expect(analytics.isEnabled).toBe(false);
    expect(analytics.track('play_start')).toBe(false);
    expect(sent).toHaveLength(0);
  });

  it('envia os 6 eventos anônimos sem dados pessoais quando configurado e DNT desligado', () => {
    const sent: string[] = [];
    const analytics = new AnonymousAnalytics('ultimo-hitokiri', () => false, {
      send: (url) => sent.push(url),
    });

    const events = [
      'app_open',
      'play_start',
      'duel_reached',
      'slice_finished',
      'feedback_opened',
      'app_installed',
    ] as const;

    for (const ev of events) {
      expect(analytics.track(ev)).toBe(true);
    }

    expect(sent).toHaveLength(6);
    expect(sent[0]).toBe(buildGoatCounterEventUrl('ultimo-hitokiri', 'app_open'));
    expect(sent[0]).toBe('https://ultimo-hitokiri.goatcounter.com/count?p=%2Fev%2Fapp_open&e=true');
  });
});
