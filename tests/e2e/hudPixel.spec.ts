import { expect, test, type Page } from '@playwright/test';

async function play(page: Page): Promise<void> {
  const picker = page.locator('.picker');
  await picker.locator('.picker__start').click();
  await picker.locator('.picker__next').click();
  await picker.locator('.picker__next').click();
  await picker.locator('.picker__play').click();
  await expect(picker).toBeHidden();
}

/** Regla del arte en el HUD: nada redondo, nada difuminado y todo hecho con los dibujos y la letra del juego. */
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

  test('la letra es la del juego y cae siempre en un punto entero', async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto('/');
    await play(page);
    await page.locator('#hud .action--all').click();
    const report = await page.evaluate(() => {
      const wrong: string[] = [];
      for (const el of document.querySelectorAll<HTMLElement>('#hud *')) {
        if (!el.getClientRects().length || ![...el.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim())) continue;
        const { fontFamily, fontSize } = getComputedStyle(el);
        // La letra es de 8 puntos: cada uno tiene que medir un número entero de pixeles de la pantalla.
        const dot = (parseFloat(fontSize) / 8) * window.devicePixelRatio;
        const whole = Math.abs(dot - Math.round(dot)) < 0.01 || window.devicePixelRatio % 1 !== 0;
        if (!fontFamily.includes('Tia Pixel') || !whole) wrong.push(`${el.className}: ${fontFamily} ${fontSize}`);
      }
      return { wrong, loaded: document.fonts.check('16px "Tia Pixel"') && document.fonts.check('700 24px "Tia Pixel Grande"') };
    });
    expect(report).toEqual({ wrong: [], loaded: true });
  });

  test('los carteles están hechos con los materiales de la calle, no con cuadros', async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto('/');
    await play(page);
    await page.locator('#hud .action--all').click();
    const drawn = (selector: string) => page.locator(selector).first().evaluate((el) => getComputedStyle(el).backgroundImage.includes('data:image/svg+xml'));
    for (const selector of ['.goal__cloth', '.squad', '.levelRing']) expect(await drawn(selector), selector).toBe(true);
    // Las tropas de la vereda son las del mapa, a escala entera de la pantalla.
    const scale = await page.locator('.squad .sprite').first().evaluate((el) => (el.getBoundingClientRect().width / Number(getComputedStyle(el).getPropertyValue('--w'))) * window.devicePixelRatio);
    expect(Math.abs(scale - Math.round(scale)) < 0.02 || (await page.evaluate(() => window.devicePixelRatio % 1 !== 0))).toBe(true);
  });
});
