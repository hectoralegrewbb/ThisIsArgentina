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
    await expect(page.locator('.toast').last()).toBeVisible();
    // Se mide todo de una vez, con la entrada del aviso terminada, para no depender del ritmo del runner.
    const boxes = await page.evaluate(async () => {
      const toast = Array.from(document.querySelectorAll<HTMLElement>('.toast')).pop();
      if (!toast) return null;
      await Promise.all(toast.getAnimations().map((animation) => animation.finished.catch(() => undefined)));
      const rect = (el: Element): Box => {
        const r = el.getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height };
      };
      const blockers = ['.hud__match', '.hud__top']
        .map((selector) => document.querySelector<HTMLElement>(selector))
        .filter((el): el is HTMLElement => Boolean(el && el.offsetParent !== null))
        .map((el) => ({ name: el.className, box: rect(el) }));
      return { toast: rect(toast), blockers };
    });
    expect(boxes).not.toBeNull();
    for (const blocker of boxes!.blockers) expect(overlaps(boxes!.toast, blocker.box), blocker.name).toBe(false);
    await page.screenshot({ path: testInfo.outputPath('aviso.png') });
  });
});
