import { expect, test, type Page } from '@playwright/test';

async function play(page: Page): Promise<void> {
  const picker = page.locator('.picker');
  await picker.locator('.picker__start').click();
  await picker.locator('.picker__next').click();
  await picker.locator('.picker__next').click();
  await picker.locator('.picker__play').click();
  await expect(picker).toBeHidden();
}

/** Regla del arte en el HUD: nada redondo, nada difuminado, marcos de bronce. */
test.describe('HUD en pixel art', () => {
  test('ningún elemento del HUD tiene esquinas redondas ni sombras o fondos difuminados', async ({ page }, testInfo) => {
    test.setTimeout(60_000);
    await page.goto('/');
    await play(page);
    await page.waitForTimeout(800);

    const offenders = await page.evaluate(() => {
      const splitShadows = (value: string): string[] => value.split(/,(?![^(]*\))/).map((part) => part.trim());
      const blurOf = (shadow: string): number => {
        const lengths = shadow.replace(/rgba?\([^)]*\)/g, '').match(/-?[\d.]+px/g) ?? [];
        return lengths.length >= 3 ? Math.abs(parseFloat(lengths[2])) : 0;
      };
      const found: string[] = [];
      const hud = document.querySelector('.hud');
      if (!hud) return ['sin HUD'];
      for (const el of [hud, ...hud.querySelectorAll('*')]) {
        if (!(el instanceof HTMLElement) || el.getClientRects().length === 0) continue;
        const style = getComputedStyle(el);
        if (style.visibility === 'hidden') continue;
        const name = `${el.tagName.toLowerCase()}.${[...el.classList].join('.')}`;
        const radii = [style.borderTopLeftRadius, style.borderTopRightRadius, style.borderBottomLeftRadius, style.borderBottomRightRadius];
        if (radii.some((r) => parseFloat(r) > 0)) found.push(`${name} redondo (${radii.join(' ')})`);
        if (style.backdropFilter.includes('blur')) found.push(`${name} fondo difuminado`);
        if (style.filter.includes('blur')) found.push(`${name} difuminado`);
        for (const prop of ['boxShadow', 'textShadow'] as const) {
          const value = style[prop];
          if (value === 'none') continue;
          if (splitShadows(value).some((s) => blurOf(s) > 0)) found.push(`${name} ${prop} difuminada`);
        }
      }
      return found;
    });
    await page.screenshot({ path: testInfo.outputPath('hud.png') });
    expect(offenders).toEqual([]);
  });

  test('los paneles del HUD llevan borde de bronce', async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto('/');
    await play(page);
    for (const selector of ['.resourceBar', '.matchBar', '.minimap']) {
      const shadow = await page.locator(selector).first().evaluate((el) => getComputedStyle(el).boxShadow);
      expect(shadow, selector).toContain('rgb(242, 165, 65)');
    }
  });
});
