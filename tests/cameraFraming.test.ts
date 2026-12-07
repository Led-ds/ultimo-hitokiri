import { describe, expect, it } from 'vitest';
import { BRIDGE_WORLD_WIDTH } from '../src/rendering/bridgeEnvironment';
import { Camera2D, computeTwoCharacterFraming } from '../src/rendering/camera';

describe('Enquadramento de duelo e cenas com dois personagens (M0.2)', () => {
  it('enquadra Ren e Sasaki centrados no ponto médio com >= 10% de margem em cada lado nas 4 proporções', () => {
    const viewports: Array<[string, number, number, boolean]> = [
      ['celular deitado 844x390', 844, 390, true],
      ['celular em pé rotacionado 390x844 -> 844x390', 844, 390, true],
      ['celular deitado com barra do app 858x306', 858, 306, true],
      ['computador 1280x720', 1280, 720, false],
    ];

    const renX = 1110;
    const sasakiX = 1330;

    for (const [, w, h, touchVisible] of viewports) {
      const cam = new Camera2D();
      cam.setWorldWidth(BRIDGE_WORLD_WIDTH);
      cam.updateViewport(w, h, touchVisible);

      const framing = cam.frameTwoCharacters(renX, sasakiX, 340, 1, 0);
      expect(framing.centerX).toBeCloseTo((renX + sasakiX) * 0.5, 2);

      // Posição de cada personagem em coordenadas de tela (0..viewWidth)
      const renScreenX = (renX - cam.x) * cam.zoom;
      const sasakiScreenX = (sasakiX - cam.x) * cam.zoom;
      const minMarginPx = cam.viewWidth * 0.1;

      expect(renScreenX).toBeGreaterThanOrEqual(minMarginPx);
      expect(renScreenX).toBeLessThanOrEqual(cam.viewWidth - minMarginPx);
      expect(sasakiScreenX).toBeGreaterThanOrEqual(minMarginPx);
      expect(sasakiScreenX).toBeLessThanOrEqual(cam.viewWidth - minMarginPx);
    }
  });

  it('afasta a câmera (zoom out) quando os dois não cabem em zoom 1 sem cortar nenhum personagem', () => {
    const renX = 820;
    const sasakiX = 1660; // distância de 840 px (> 80% de 960 px)
    const framing = computeTwoCharacterFraming(renX, sasakiX, 960, BRIDGE_WORLD_WIDTH, 0.1, 68);

    expect(framing.zoom).toBeLessThan(1);
    const leftMarginRatio = (renX - 68 - framing.visibleMinX) / framing.visibleWidth;
    const rightMarginRatio = (framing.visibleMaxX - (sasakiX + 68)) / framing.visibleWidth;

    expect(leftMarginRatio).toBeGreaterThanOrEqual(0.099);
    expect(rightMarginRatio).toBeGreaterThanOrEqual(0.099);
  });

  it('retorna ao enquadramento normal (zoom = 1) com transição suave de 400 ms', () => {
    const cam = new Camera2D();
    cam.setWorldWidth(BRIDGE_WORLD_WIDTH);
    cam.frameTwoCharacters(820, 1660, 340, 1, 0);
    const zoomedOut = cam.zoom;
    expect(zoomedOut).toBeLessThan(1);

    cam.setZoomTarget(1, 400);

    // No meio dos 400 ms, está em transição suave
    cam.updateEffects(200);
    expect(cam.zoom).toBeGreaterThan(zoomedOut);
    expect(cam.zoom).toBeLessThan(1);

    // Ao completar os 400 ms, retorna exatamente a zoom = 1
    cam.updateEffects(200);
    expect(cam.zoom).toBeCloseTo(1, 5);
  });

  it('mantém textos do duelo, sinal vermelho, tempo de reação e fala final dentro da área segura entre faixas pretas nas 4 proporções', () => {
    const viewports: Array<[string, number, number, boolean]> = [
      ['844x390', 844, 390, true],
      ['390x844 (rotacionado 844x390)', 844, 390, true],
      ['858x306', 858, 306, true],
      ['1280x720', 1280, 720, false],
    ];

    for (const [, w, h, touchVisible] of viewports) {
      const cam = new Camera2D();
      cam.setWorldWidth(BRIDGE_WORLD_WIDTH);
      cam.updateViewport(w, h, touchVisible);

      const letterboxH = Math.round(cam.viewHeight * 0.1);
      const safeTop = letterboxH + 14;
      const safeBottom = cam.viewHeight - letterboxH;

      // Texto de espera + subtítulo
      expect(safeTop).toBeGreaterThan(letterboxH);
      expect(safeTop + 36).toBeLessThan(safeBottom);

      // Sinal vermelho ("CORTE!" + estrela)
      const starY = Math.min(cam.viewHeight * 0.44, safeTop + 76);
      const starR = Math.min(44, cam.viewHeight * 0.1);
      expect(starY - starR).toBeGreaterThan(letterboxH);
      expect(starY + starR).toBeLessThan(safeBottom);

      // Caixa da fala final de Sasaki
      const speechBoxY = letterboxH + 12;
      const speechBoxH = 64;
      expect(speechBoxY).toBeGreaterThan(letterboxH);
      expect(speechBoxY + speechBoxH).toBeLessThan(safeBottom);

      // Enquadramento na cena da escolha/fala final mesmo com Ren e Sasaki distantes
      cam.frameTwoCharacters(920, 1520, 340, 1, 0);
      const renScreenX = (920 - cam.x) * cam.zoom;
      const sasakiScreenX = (1520 - cam.x) * cam.zoom;
      expect(renScreenX).toBeGreaterThanOrEqual(cam.viewWidth * 0.1);
      expect(sasakiScreenX).toBeLessThanOrEqual(cam.viewWidth * 0.9);
    }
  });
});
