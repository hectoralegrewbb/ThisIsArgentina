import { expect, test, type Page } from '@playwright/test';

interface Tia {
  emote(): number;
  finish(phase: 'won' | 'lost'): void;
}

async function play(page: Page): Promise<void> {
  const picker = page.locator('.picker');
  await picker.locator('.picker__start').click();
  await picker.locator('.picker__next').click();
  await picker.locator('.picker__next').click();
  await picker.locator('.picker__play').click();
  await expect(picker).toBeHidden();
}

/** Globos de emociones sobre las tropas: aparecen sin errores y no traban el final. */
test.describe('globos de las tropas', () => {
  test('una tropa muestra un globo y la partida sigue sana', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/');
    await play(page);
    const shown = await page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.emote());
    expect(shown).toBeGreaterThan(0);
    await page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.finish('won'));
    await expect(page.locator('.endScreen')).toBeVisible();
    await page.waitForTimeout(600);
    expect(errors).toEqual([]);
  });
});
