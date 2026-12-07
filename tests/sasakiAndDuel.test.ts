import { describe, expect, it } from 'vitest';
import {
  loadSasakiChoice,
  REFLEX_DUEL_CONFIG,
  ReflexDuel,
  SASAKI_CHOICE_STORAGE_KEY,
  saveSasakiChoice,
  type StorageLike,
} from '../src/combat/reflexDuel';
import { SASAKI_CONFIG, SasakiEntity } from '../src/entities/sasaki';

describe('Capitão Sasaki (chefe em 3 fases)', () => {
  it('tem vida de 14 golpes leves e soma +20 de postura por aparo perfeito', () => {
    const sasaki = new SasakiEntity(1320, 400);
    expect(sasaki.health).toBe(14);
    expect(SASAKI_CONFIG.postureOnPerfectParry).toBe(20);

    for (let i = 0; i < 4; i += 1) {
      const res = sasaki.onParried();
      expect(res.postureBroken).toBe(false);
    }
    expect(sasaki.posture.current).toBe(80);

    const fifth = sasaki.onParried();
    expect(fifth.postureBroken).toBe(true);
    expect(sasaki.isFinisherOpen).toBe(true);
  });

  it('na Fase 1 executa investida com aviso de 700 ms atravessando metade da tela', () => {
    const sasaki = new SasakiEntity(1350, 400);
    sasaki.startFightFromDuel('player_won');
    // Avança para sair do stagger inicial e do cooldown
    for (let i = 0; i < 80; i += 1) {
      sasaki.update(16, 1080, 700, 1700);
      if (sasaki.state === 'LUNGE_TELEGRAPH') break;
    }

    expect(sasaki.state).toBe('LUNGE_TELEGRAPH');
    expect(sasaki.stateDurationMs).toBe(700);

    const startX = sasaki.x;
    // Conclui os 700 ms de aviso
    sasaki.update(700, 1080, 700, 1700);
    expect(sasaki.state).toBe('LUNGE_ACTIVE');

    // Executa toda a investida (280 ms)
    for (let i = 0; i < 18; i += 1) {
      sasaki.update(16, 1080, 700, 1700);
    }
    expect(Math.abs(startX - sasaki.x)).toBeGreaterThanOrEqual(420);
  });

  it('na Fase 2 executa série de 3 cortes (600 ms / 350 ms) e abre a guarda por 1,2 s após o 3º corte', () => {
    const sasaki = new SasakiEntity(1220, 400);
    sasaki.startFightFromDuel('player_won');
    // Reduz vida para <= 60% (ex.: 8 de 14 = 57%)
    const hit = sasaki.receiveHit(6, 0, false);
    expect(hit.enteredPhase).toBe(2);
    expect(sasaki.currentPhase).toBe(2);

    // Avança próximo a Ren para disparar a série de 3 cortes
    for (let i = 0; i < 80; i += 1) {
      sasaki.update(16, 1130, 800, 1660);
      if (sasaki.state === 'COMBO_TELEGRAPH') break;
    }
    expect(sasaki.state).toBe('COMBO_TELEGRAPH');
    expect(sasaki.comboStep).toBe(1);
    expect(sasaki.stateDurationMs).toBe(600);

    // 1º corte -> 2º aviso (350 ms)
    sasaki.update(600, 1130, 800, 1660);
    expect(sasaki.state).toBe('COMBO_ACTIVE');
    sasaki.update(120, 1130, 800, 1660);
    expect(sasaki.state).toBe('COMBO_TELEGRAPH');
    expect(sasaki.comboStep).toBe(2);
    expect(sasaki.stateDurationMs).toBe(350);

    // 2º corte -> 3º aviso (350 ms)
    sasaki.update(350, 1130, 800, 1660);
    sasaki.update(120, 1130, 800, 1660);
    expect(sasaki.state).toBe('COMBO_TELEGRAPH');
    expect(sasaki.comboStep).toBe(3);

    // 3º corte -> GUARDA ABERTA por 1200 ms!
    sasaki.update(350, 1130, 800, 1660);
    sasaki.update(120, 1130, 800, 1660);
    expect(sasaki.state).toBe('OPEN_GUARD');
    expect(sasaki.stateDurationMs).toBe(1200);
  });

  it('na Fase 3 chama 2 guardas uma única vez, acelera aviso para 550 ms, golpe final tira 25% e cai de joelhos em vida 0', () => {
    const sasaki = new SasakiEntity(1300, 400);
    sasaki.startFightFromDuel('player_won');

    // Golpe final cinematográfico tira 25% da vida (3,5 de 14 -> 10,5)
    sasaki.receiveHit(0, 0, true);
    expect(sasaki.health).toBeCloseTo(10.5, 4);

    // Leva abaixo de 35% (< 4,9) -> entra na Fase 3 e pede 2 guardas uma única vez
    const phase3Hit = sasaki.receiveHit(6, 0, false);
    expect(phase3Hit.enteredPhase).toBe(3);
    expect(phase3Hit.shouldSummonGuards).toBe(true);

    // Novo golpe na Fase 3 NÃO chama guardas de novo
    const secondHit = sasaki.receiveHit(1, 0, false);
    expect(secondHit.shouldSummonGuards).toBe(false);

    // Próximo aviso na Fase 3 é de 550 ms
    for (let i = 0; i < 80; i += 1) {
      sasaki.update(16, 1180, 800, 1660);
      if (sasaki.state === 'LUNGE_TELEGRAPH' || sasaki.state === 'COMBO_TELEGRAPH') break;
    }
    expect(sasaki.stateDurationMs).toBe(550);

    // Vida chegando a 0 faz Sasaki cair de joelhos sem morrer
    const defeat = sasaki.receiveHit(20, 0, false);
    expect(defeat.fellToKnees).toBe(true);
    expect(sasaki.health).toBe(0);
    expect(sasaki.isKneeling).toBe(true);
  });
});

describe('Duelo de reflexo e persistência da escolha', () => {
  it('mostra introdução de 2 s, ignora toques iniciais e de outros botões, gera sinal entre 2 e 5 s e mostra tempo por 1 s', () => {
    const duel = new ReflexDuel(() => 0.5); // 3500 ms
    expect(duel.phase).toBe('INTRO');
    expect(duel.signalDelayMs).toBeGreaterThanOrEqual(REFLEX_DUEL_CONFIG.minWaitMs);
    expect(duel.signalDelayMs).toBeLessThanOrEqual(REFLEX_DUEL_CONFIG.maxWaitMs);
    expect(duel.signalDelayMs).toBe(3500);

    // Toques nos primeiros 500 ms e durante a intro de 2 s são ignorados e não queimam largada
    duel.update(250, true, false);
    duel.update(500, false, true);
    expect(duel.phase).toBe('INTRO');
    expect(duel.ignoredInputsCount).toBe(2);

    // Conclui os 2000 ms de introdução -> entra em WAITING_FOR_SIGNAL
    duel.update(1300, false, false);
    expect(duel.phase).toBe('WAITING_FOR_SIGNAL');

    // Toque em Guarda/Esquiva/analógico durante a espera é ignorado e NÃO queima a largada
    const ignored = duel.update(1000, false, true);
    expect(ignored.resolvedNow).toBe(false);
    expect(duel.phase).toBe('WAITING_FOR_SIGNAL');
    expect(duel.ignoredInputsCount).toBe(3);

    const before = duel.update(2400, false, false);
    expect(before.signalJustTriggered).toBe(false);
    expect(duel.phase).toBe('WAITING_FOR_SIGNAL');

    const trigger = duel.update(150, false, false);
    expect(trigger.signalJustTriggered).toBe(true);
    expect(duel.phase).toBe('SIGNAL_ACTIVE');

    const react = duel.update(245, true, false);
    expect(react.resolvedNow).toBe(true);
    expect(react.outcome).toBe('player_won');
    expect(duel.reactionMs).toBe(245);
    expect(duel.phase).toBe('SHOWING_RESULT');

    // Ainda mostrando após 500 ms; finaliza após 1000 ms
    duel.update(500, false, false);
    expect(duel.phase).toBe('SHOWING_RESULT');
    duel.update(550, false, false);
    expect(duel.phase).toBe('FINISHED');

    // Resultado aplicado em Sasaki: postura inicial em 50%
    const sasaki = new SasakiEntity(1320, 400);
    sasaki.startFightFromDuel('player_won');
    expect(sasaki.posture.current).toBe(50);
  });

  it('queima a largada somente com Corte durante a espera e faz Sasaki atacar primeiro', () => {
    const duel = new ReflexDuel(() => 0.8); // 4400 ms
    // Passa pela introdução de 2 s
    duel.update(2050, false, false);
    expect(duel.phase).toBe('WAITING_FOR_SIGNAL');

    const res = duel.update(1200, true, false);
    expect(res.resolvedNow).toBe(true);
    expect(res.outcome).toBe('false_start');
    expect(duel.falseStartByCut).toBe(true);

    const sasaki = new SasakiEntity(1320, 400);
    sasaki.startFightFromDuel('false_start');
    expect(sasaki.state).toBe('LUNGE_TELEGRAPH');
  });

  it('salva e lê a escolha final na chave escolhas.j1_sasaki', () => {
    const map = new Map<string, string>();
    const fakeStorage: StorageLike = {
      getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => {
        map.set(k, v);
      },
    };

    expect(saveSasakiChoice('poupou', fakeStorage)).toBe(true);
    expect(map.get(SASAKI_CHOICE_STORAGE_KEY)).toBe('poupou');
    expect(loadSasakiChoice(fakeStorage)).toBe('poupou');

    expect(saveSasakiChoice('matou', fakeStorage)).toBe(true);
    expect(map.get('escolhas.j1_sasaki')).toBe('matou');
    expect(loadSasakiChoice(fakeStorage)).toBe('matou');
  });
});
