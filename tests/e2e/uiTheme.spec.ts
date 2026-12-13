import { expect, test, type Locator, type Page } from '@playwright/test';

interface Box { x: number; y: number; width: number; height: number }

async function box(locator: Locator): Promise<Box> {
  const rect = await locator.boundingBox();
  if (!rect) throw new Error('sin caja');
  return rect;
}

function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

async function play(page: Page): Promise<void> {
  const picker = page.locator('.picker');
  await picker.locator('.picker__start').click();
  await picker.locator('.picker__next').click();
  await picker.locator('.picker__next').click();
  await picker.locator('.picker__play').click();
  await expect(picker).toBeHidden();
}

/** Tema bronce: botones de la portada enteros dentro de la tarjeta y avisos que no tapan la barra de la partida. */
test.describe('tema de la interfaz', () => {
  test('la portada muestra Modo historia a lo ancho, como los demás botones', async ({ page }, testInfo) => {
    await page.goto('/');
    const card = page.locator('.picker__card');
    const story = page.locator('.picker__story');
    const start = page.locator('.picker__start');
    await expect(story).toBeVisible();
    await story.focus();
    const cardBox = await box(card);
    const storyBox = await box(story);
    const startBox = await box(start);
    expect(storyBox.x).toBeGreaterThanOrEqual(cardBox.x - 1);
    expect(storyBox.x + storyBox.width).toBeLessThanOrEqual(cardBox.x + cardBox.width + 1);
    expect(Math.abs(storyBox.width - startBox.width)).toBeLessThan(2);
    await page.screenshot({ path: testInfo.outputPath('portada.png') });
  });

  test('un aviso no tapa la barra de la partida', async ({ page }, testInfo) => {
    await page.goto('/');
    await play(page);
    await page.keyboard.press('q');
    const toast = page.locator('.toast--ability').last();
    await expect(toast).toBeVisible();
    await page.waitForTimeout(450);
    const toastBox = await box(toast);
    for (const selector of ['.hud__match', '.hud__top']) {
      const blocker = page.locator(selector).first();
      if (!(await blocker.isVisible())) continue;
      expect(overlaps(toastBox, await box(blocker)), selector).toBe(false);
    }
    await page.screenshot({ path: testInfo.outputPath('aviso.png') });
  });
});
