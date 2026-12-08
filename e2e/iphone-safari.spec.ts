import { expect, test } from '@playwright/test';

test.describe('iPhone 13 (WebKit) — M0.2 + M1 (menus, rotação, anti-zoom, PWA e offline)', () => {
  test('menus (inicial, pausa e ajustes) em paisagem e em pé com rotação automática', async ({
    page,
  }, testInfo) => {
    const isPortrait = testInfo.project.name === 'iphone-13-portrait';
    const suffix = isPortrait ? '-em-pe' : '';

    // 1. Menu inicial
    await page.goto('./');
    await page.waitForTimeout(450);

    const rotClass = await page.locator('#rot').getAttribute('class');
    if (isPortrait) {
      expect(rotClass).toContain('rotated');
    } else {
      expect(rotClass ?? '').not.toContain('rotated');
    }

    const playBtn = page.getByRole('button', { name: /Jogar|Continuar/i });
    const settingsBtn = page.getByRole('button', { name: 'Ajustes' });
    const aboutBtn = page.getByRole('button', { name: 'Sobre' });
    await expect(playBtn).toBeVisible();
    await expect(settingsBtn).toBeVisible();
    await expect(aboutBtn).toBeVisible();
    await expect(page.locator('.touch-layer')).toBeHidden();
    await page.screenshot({ path: `docs/capturas/menu-inicial${suffix}.png` });

    // 2. Ajustes
    await settingsBtn.tap();
    await page.waitForTimeout(250);
    await expect(page.getByRole('heading', { name: 'Ajustes' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Copiar código' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Verificar atualização' })).toBeVisible();
    await page.screenshot({ path: `docs/capturas/ajustes${suffix}.png` });

    // 3. Pausa
    await page.goto('?stage=pause');
    await page.waitForTimeout(350);
    await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Continuar' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Menu inicial' })).toBeVisible();
    await expect(page.locator('.touch-layer')).toBeHidden();
    await page.screenshot({ path: `docs/capturas/pausa${suffix}.png` });
  });

  test('anti-zoom no botão Guarda, controles ocultos fora da luta, manifesto PWA e modo offline', async ({
    page,
    context,
  }, testInfo) => {
    // Executa esta parte no perfil paisagem para evitar duplicidade
    test.skip(testInfo.project.name !== 'iphone-13-landscape');

    // 1. Valida manifesto PWA
    const manifestRes = await page.request.get('/ultimo-hitokiri/manifest.webmanifest');
    expect(manifestRes.ok()).toBe(true);
    const manifest = (await manifestRes.json()) as {
      name: string;
      short_name: string;
      display: string;
      orientation: string;
      start_url: string;
      scope: string;
      icons: Array<{ sizes: string; purpose?: string }>;
    };
    expect(manifest.name).toBe('O Último Hitokiri');
    expect(manifest.short_name).toBe('Hitokiri');
    expect(manifest.display).toBe('fullscreen');
    expect(manifest.orientation).toBe('landscape');
    expect(manifest.start_url).toBe('/ultimo-hitokiri/');
    expect(manifest.scope).toBe('/ultimo-hitokiri/');
    expect(manifest.icons.some((i) => i.sizes === '192x192')).toBe(true);
    expect(manifest.icons.some((i) => i.sizes === '512x512')).toBe(true);
    expect(manifest.icons.some((i) => i.purpose === 'maskable')).toBe(true);

    // 2. Duelo de reflexo + dois toques rápidos no botão Guarda sem zoom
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
    await page.screenshot({ path: 'docs/capturas/duelo.png' });

    // 3. Escolha
    await page.goto('?stage=choice');
    await page.waitForTimeout(350);
    await expect(touchLayer).toBeHidden();
    await expect(page.getByRole('button', { name: 'Poupar' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Golpe final' })).toBeVisible();
    await page.screenshot({ path: 'docs/capturas/escolha.png' });

    // 4. Tela final em 805x368
    await page.setViewportSize({ width: 805, height: 368 });
    await page.goto('?stage=end');
    await page.waitForTimeout(400);
    await expect(touchLayer).toBeHidden();
    await expect(page.getByRole('button', { name: /Responder pesquisa/i })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Jogar de novo' })).toBeVisible();
    await page.screenshot({ path: 'docs/capturas/tela-final.png' });

    // 5. Teste offline: abre a raiz, aguarda Service Worker pronto, desliga a rede e recarrega
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto('./');
    await page.evaluate(async () => {
      if ('serviceWorker' in navigator) {
        await navigator.serviceWorker.ready;
      }
    });
    await page.waitForTimeout(600);

    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(400);
    await expect(page.getByRole('heading', { name: 'O Último Hitokiri' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Jogar|Continuar/i })).toBeVisible();
    await context.setOffline(false);
  });
});
