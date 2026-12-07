import { describe, expect, it } from 'vitest';
import {
  buildWhatsAppUrl,
  createSampleTelemetry,
  detectDeviceKind,
  formatPlaytestReport,
  MAX_WHATSAPP_URL_LENGTH,
  PlaytestTelemetry,
  type PlaytestAnswers,
} from '../src/feedback/playtestTelemetry';

describe('Questionário dos testadores e telemetria em memória (M0.2)', () => {
  it('calcula corretamente contadores de quedas, médias de aparo (cedo/tarde) e FPS médio/mínimo', () => {
    const t = new PlaytestTelemetry('iPhone', 390, 844);
    t.setInputMode('Toque');
    t.totalDurationMs = 252000; // 4min12s

    t.recordFall('bridge_guards');
    t.recordFall('sasaki_p2');
    t.recordFall('sasaki_p2');

    // 6 perfeitos, 2 cedo (80 e 100 -> média 90 ms), 2 tarde (60 e 80 -> média 70 ms)
    for (let i = 0; i < 6; i += 1) t.recordParryPerfect();
    t.recordParryEarly(80);
    t.recordParryEarly(100);
    t.recordParryLate(60);
    t.recordParryLate(80);

    t.recordDuelResult(312, false);
    t.recordChoice('poupou');

    // Amostras de FPS em janelas de 1 s
    t.pushFpsWindowSample(60);
    t.pushFpsWindowSample(58);
    t.pushFpsWindowSample(41);
    t.pushFpsWindowSample(60);

    const snap = t.getSnapshot();
    expect(snap.falls).toEqual(['bridge_guards', 'sasaki_p2', 'sasaki_p2']);
    expect(snap.parriesAttempted).toBe(10);
    expect(snap.parriesPerfect).toBe(6);
    expect(snap.parriesEarlyCount).toBe(2);
    expect(snap.parriesEarlyAvgMs).toBe(90);
    expect(snap.parriesLateCount).toBe(2);
    expect(snap.parriesLateAvgMs).toBe(70);
    expect(snap.avgFps).toBe(55);
    expect(snap.minFps).toBe(41);
    expect(snap.duelReactionMs).toBe(312);
    expect(snap.duelFalseStart).toBe(false);
    expect(snap.finalChoice).toBe('poupou');

    expect(detectDeviceKind('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)')).toBe('iPhone');
    expect(detectDeviceKind('Mozilla/5.0 (Linux; Android 14; Pixel 7)')).toBe('Android');
    expect(detectDeviceKind('Mozilla/5.0 (X11; Linux x86_64)')).toBe('computador');
  });

  it('monta texto curto legível preservando acentos e incluindo hash curto do commit', () => {
    const answers: PlaytestAnswers = {
      funRating: 4,
      sasakiDifficulty: 'Justa',
      parryFeel: 'Às vezes',
      controlsFeel: 'Sim',
      wouldPlayNext: 'Sim',
      comment: 'Adorei o som metálico do aparo e a chuva na ponte!',
    };
    const sample = createSampleTelemetry();
    const text = formatPlaytestReport(answers, sample, 'd6bb14c');

    expect(text).toContain('O Último Hitokiri · teste da fatia vertical');
    expect(text).toContain('Diversão: 4/5 · Sasaki: Justa · Aparo: Às vezes · Controles: Sim · Próxima parte: Sim');
    expect(text).toContain('Comentário: Adorei o som metálico do aparo e a chuva na ponte!');
    expect(text).toContain('---');
    expect(text).toContain('Tempo: 4min12s');
    expect(text).toContain('Quedas: 2 (2x Sasaki fase 2)');
    expect(text).toContain('Aparos: 14 tentados, 6 perfeitos, 5 cedo (média 90 ms), 3 tarde (média 70 ms)');
    expect(text).toContain('Duelo: 312 ms · Escolha: poupou · FPS médio 58, mínimo 41');
    expect(text).toContain('Aparelho: iPhone 390x844 · Toque');
    expect(text).toContain('Versão: d6bb14c');
  });

  it('gera URL do WhatsApp válida com acentos codificados e respeita o limite máximo de tamanho', () => {
    const hugeComment = 'Ação incrível com acentuação: áéíóú çãõ! '.repeat(60);
    const answers: PlaytestAnswers = {
      funRating: 5,
      sasakiDifficulty: 'Fácil',
      parryFeel: 'Quase sempre',
      controlsFeel: 'Não',
      wouldPlayNext: 'Talvez',
      comment: hugeComment,
    };

    const url = buildWhatsAppUrl(answers, createSampleTelemetry(), 'abc1234');
    expect(url.startsWith('https://wa.me/?text=')).toBe(true);
    expect(url.length).toBeLessThanOrEqual(MAX_WHATSAPP_URL_LENGTH);

    // Decodificar o parâmetro text devolve acentos intactos e preserva toda a telemetria e versão
    const decoded = decodeURIComponent(url.slice('https://wa.me/?text='.length));
    expect(decoded).toContain('O Último Hitokiri');
    expect(decoded).toContain('Fácil');
    expect(decoded).toContain('Versão: abc1234');
  });

  it('registra separadamente "queimou com Corte" e quantidade de toques ignorados no duelo', () => {
    const t = new PlaytestTelemetry('iPhone', 805, 368);
    t.setInputMode('Toque');
    t.recordDuelResult(-420, true, true, 2);
    const report = formatPlaytestReport(
      {
        funRating: 4,
        sasakiDifficulty: 'Justa',
        parryFeel: 'Às vezes',
        controlsFeel: 'Sim',
        wouldPlayNext: 'Sim',
        comment: '',
      },
      t.getSnapshot(),
      '7135ff5',
    );
    expect(report).toContain('Duelo: queimou com Corte (2 toques ignorados)');
  });
});
