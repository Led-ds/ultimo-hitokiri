import { expect, test } from '@playwright/test';

test.describe('iPhone 13 landscape (WebKit) — anti-zoom e sobreposição de controles', () => {
  test('dois toques rápidos no botão Guarda não dão zoom e controles ficam ocultos fora da luta', async ({
    page,
  }) => {
    // 1. Duelo de reflexo: controles de toque visíveis e dois toques rápidos em Guarda não ampliam a tela
    await page.goto('?stage=duel');
    await page.waitForTimeout(450);

    const touchLayer = page.locator('.touch-layer');
    await expect(touchLayer).toBeVisible();

    const beforeMetrics = await page.evaluate(() => ({
      scale: window.visualViewport?.scale ?? 1,
      appWidth: document.getElementById('app')?.clientWidth ?? 0,
      appHeight: document.getElementById('app')?.clientHeight ?? 0,
    }));

    const guardBtn = page.locator('.touch-btn-guard');
    await expect(guardBtn).toBeVisible();

    // Dois toques rápidos seguidos no botão Guarda (cenário relatado pelo testador)
    await guardBtn.tap();
    await page.waitForTimeout(80);
    await guardBtn.tap();
    await page.waitForTimeout(250);

    const afterMetrics = await page.evaluate(() => ({
      scale: window.visualViewport?.scale ?? 1,
      appWidth: document.getElementById('app')?.clientWidth ?? 0,
      appHeight: document.getElementById('app')?.clientHeight ?? 0,
    }));

    expect(afterMetrics.scale).toBe(1);
    expect(afterMetrics.appWidth).toBe(beforeMetrics.appWidth);
    expect(afterMetrics.appHeight).toBe(beforeMetrics.appHeight);

    // Captura da tela do duelo
    await page.screenshot({ path: 'docs/capturas/duelo.png' });

    // 2. Cena da escolha: botões de toque devem estar ESCONDIDOS e botões Poupar/Golpe final inteiros
    await page.goto('?stage=choice');
    await page.waitForTimeout(400);
    await expect(touchLayer).toBeHidden();

    const spareBtn = page.getByRole('button', { name: 'Poupar' });
    const killBtn = page.getByRole('button', { name: 'Golpe final' });
    await expect(spareBtn).toBeVisible();
    await expect(killBtn).toBeVisible();

    const vp = page.viewportSize();
    const spareBox = await spareBtn.boundingBox();
    const killBox = await killBtn.boundingBox();
    expect(vp).not.toBeNull();
    expect(spareBox).not.toBeNull();
    expect(killBox).not.toBeNull();
    if (vp && spareBox && killBox) {
      expect(spareBox.x).toBeGreaterThanOrEqual(0);
      expect(killBox.x + killBox.width).toBeLessThanOrEqual(vp.width);
      expect(spareBox.y + spareBox.height).toBeLessThanOrEqual(vp.height);
    }

    await page.screenshot({ path: 'docs/capturas/escolha.png' });

    // 3. Tela final (cartela final com botões de pesquisa e jogar de novo) em 805x368 (tamanho exato do relato)
    await page.setViewportSize({ width: 805, height: 368 });
    await page.goto('?stage=end');
    await page.waitForTimeout(450);

    await expect(touchLayer).toBeHidden();
    const feedbackBtn = page.getByRole('button', { name: /Responder pesquisa/i });
    const replayBtn = page.getByRole('button', { name: 'Jogar de novo' });
    await expect(feedbackBtn).toBeVisible();
    await expect(replayBtn).toBeVisible();

    const fbBox = await feedbackBtn.boundingBox();
    const repBox = await replayBtn.boundingBox();
    expect(fbBox).not.toBeNull();
    expect(repBox).not.toBeNull();
    if (fbBox && repBox) {
      expect(fbBox.x).toBeGreaterThanOrEqual(0);
      expect(fbBox.x + fbBox.width).toBeLessThanOrEqual(805);
      expect(repBox.x).toBeGreaterThanOrEqual(0);
      expect(repBox.x + repBox.width).toBeLessThanOrEqual(805);
      expect(repBox.y + repBox.height).toBeLessThanOrEqual(368);
    }

    await page.screenshot({ path: 'docs/capturas/tela-final.png' });
  });
});
