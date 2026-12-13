import { expect, test } from '@playwright/test';
import { pixelOffenders } from './pixelAudit';

/** Regla del arte en los menús: portada y los tres pasos del modo libre, todo pixel art. */
test.describe('menús en pixel art', () => {
  test('la portada y los pasos del modo libre no tienen nada redondo ni difuminado', async ({ page }, testInfo) => {
    test.setTimeout(60_000);
    await page.goto('/');
    const picker = page.locator('.picker');
    await expect(picker.locator('.picker__start')).toBeVisible();
    await page.waitForTimeout(400);
    expect(await pixelOffenders(page, '.picker'), 'portada').toEqual([]);

    await picker.locator('.picker__start').click();
    for (const step of ['bando', 'líder', 'mapa']) {
      await page.waitForTimeout(400);
      await page.screenshot({ path: testInfo.outputPath(`paso-${step}.png`) });
      expect(await pixelOffenders(page, '.picker'), step).toEqual([]);
      if (step !== 'mapa') await picker.locator('.picker__next').click();
    }
  });

  test('la pantalla de carga dibuja sus figuras en píxeles', async ({ page }) => {
    await page.goto('/');
    const figures = page.locator('.loader__figure');
    if ((await figures.count()) === 0) return; // ya terminó de cargar
    for (const figure of await figures.all()) {
      await expect(figure).toHaveAttribute('shape-rendering', 'crispEdges');
      await expect(figure).toHaveAttribute('viewBox', '0 0 16 16');
    }
  });
});
