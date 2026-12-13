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

  test('la pantalla de carga dibuja sus figuras en píxeles', async ({ request }) => {
    // Se mira el HTML servido: la pantalla de carga puede desaparecer antes de que el test la alcance.
    const html = await (await request.get('/')).text();
    const figures = html.match(/<svg[^>]*class="loader__figure[^"]*"[^>]*>/g) ?? [];
    expect(figures.length).toBe(3);
    for (const tag of figures) {
      expect(tag).toContain('shape-rendering="crispEdges"');
      expect(tag).toContain('viewBox="0 0 16 16"');
    }
  });
});
