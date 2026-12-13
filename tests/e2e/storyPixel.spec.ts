import { expect, test } from '@playwright/test';
import { pixelOffenders } from './pixelAudit';

/** Regla del arte en el modo historia: portada, capítulos y charla previa, todo pixel art. */
test.describe('modo historia en pixel art', () => {
  test('la portada, el Camino y la charla previa no tienen nada redondo ni difuminado', async ({ page }, testInfo) => {
    test.setTimeout(60_000);
    await page.goto('./');
    await expect(page.locator('#loader')).toBeHidden({ timeout: 15_000 });
    await page.locator('.picker__story').click();
    const story = page.locator('.story');
    await expect(story).toBeVisible();
    await page.waitForTimeout(500);
    expect(await pixelOffenders(page, '.story'), 'portada').toEqual([]);

    await story.locator('[data-chapter="camino"]').click();
    await page.waitForTimeout(400);
    expect(await pixelOffenders(page, '.story'), 'Camino a la Rosada').toEqual([]);

    await story.locator('[data-chapter="cap1"]').click();
    await expect(story.locator('.story__line')).toHaveCount(5);
    // Que entren todas las líneas antes de mirar.
    await page.waitForTimeout(2_800);
    await page.screenshot({ path: testInfo.outputPath('charla.png') });
    expect(await pixelOffenders(page, '.story'), 'charla previa').toEqual([]);
  });
});
