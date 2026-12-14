import { expect, test, type Page } from '@playwright/test';

/** Lo que expone main.ts para los tests. */
interface Tia {
  boom(): boolean;
  emote(): number;
  relic(kind: string): boolean;
  chapter(id: string): void;
  pixelAudit(): string[];
}

async function play(page: Page): Promise<void> {
  const picker = page.locator('.picker');
  await picker.locator('.picker__start').click();
  await picker.locator('.picker__next').click();
  await picker.locator('.picker__next').click();
  await picker.locator('.picker__play').click();
  await expect(picker).toBeHidden();
}

const audit = (page: Page): Promise<string[]> => page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.pixelAudit());

/** Regla del arte en el mundo: escalas enteras, giros de a cuarto, sin texto de sistema ni figuras suaves. */
test.describe('Mundo en pixel art', () => {
  test('una partida con explosión, globo y recolectable no rompe la regla', async ({ page }) => {
    test.setTimeout(90_000);
    await page.goto('/');
    await play(page);
    await page.waitForTimeout(1500);
    expect(await audit(page)).toEqual([]);

    await page.evaluate(() => {
      const tia = (window as unknown as { __tia: Tia }).__tia;
      tia.boom();
      tia.emote();
      tia.relic('maletin');
    });
    // A mitad de los efectos (partículas, anillos, carteles que suben) y cuando ya pasaron.
    await page.waitForTimeout(350);
    expect(await audit(page)).toEqual([]);
    await page.waitForTimeout(1500);
    expect(await audit(page)).toEqual([]);
  });

  for (const chapter of ['dic1', 'cam1', 'vac1']) {
    test(`la misión ${chapter} se ve en pixel art`, async ({ page }) => {
      test.setTimeout(90_000);
      await page.goto('/');
      await expect(page.locator('.picker')).toBeVisible({ timeout: 30_000 });
      await page.evaluate((id) => (window as unknown as { __tia: Tia }).__tia.chapter(id), chapter);
      await page.waitForTimeout(2500);
      expect(await audit(page)).toEqual([]);
    });
  }
});
