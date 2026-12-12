import { expect, test } from '@playwright/test';

/** HUD responsive en 360 px (touch) y 1440 px (mouse): visible, sin desbordes y con objetivos táctiles ≥44 px. */
test.describe('HUD responsive', () => {
  test('arranca, muestra el HUD y responde', async ({ page, isMobile }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));

    await page.goto('./');
    await expect(page.locator('#loader')).toBeHidden({ timeout: 15_000 });
    await expect(page.locator('#game canvas')).toBeVisible();

    const hud = page.locator('#hud');
    await expect(hud.locator('.resourceBar')).toBeVisible();
    await expect(hud.locator('.minimap')).toBeVisible();
    await expect(hud.locator('.abilityBar')).toBeVisible();
    await expect(hud.locator('.unitPanel')).toBeVisible();

    const bp = await page.evaluate(() => document.body.dataset.bp);
    expect(bp).toBe(isMobile ? 'xs' : 'xl');
    if (isMobile) await expect(hud.locator('.joystick')).toBeVisible();
    else await expect(hud.locator('.joystick')).toBeHidden();

    const outside = await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>('#hud > *, .resourceBar > *, .actionPad > *'))
        .filter((el) => el.offsetParent !== null && !el.classList.contains('hud__dock') && !el.classList.contains('hud__toasts'))
        .map((el) => ({ name: el.className, rect: el.getBoundingClientRect() }))
        .filter(({ rect }) => rect.left < -1 || rect.right > window.innerWidth + 1 || rect.bottom > window.innerHeight + 1)
        .map(({ name }) => name),
    );
    expect(outside).toEqual([]);

    const smallTargets = await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>('#hud button'))
        .filter((el) => el.offsetParent !== null)
        .map((el) => ({ label: el.getAttribute('aria-label'), rect: el.getBoundingClientRect() }))
        .filter(({ rect }) => rect.width < 44 || rect.height < 44)
        .map(({ label, rect }) => `${label}: ${Math.round(rect.width)}x${Math.round(rect.height)}`),
    );
    expect(smallTargets).toEqual([]);

    const population = () => page.evaluate(() => (window as unknown as { __tia: { getState(): { population: number } } }).__tia.getState().population);
    const before = await population();
    await hud.locator('.action--primary').click();
    await expect.poll(population).toBe(before + 1);

    await testInfo.attach(`hud-${testInfo.project.name}`, { body: await page.screenshot(), contentType: 'image/png' });
    expect(errors).toEqual([]);
  });

  test('el panel se colapsa en móvil', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'el colapso es para touch');
    await page.goto('./');
    await expect(page.locator('#loader')).toBeHidden({ timeout: 15_000 });
    await page.locator('.collapseToggle').click();
    await expect(page.locator('#hud')).toHaveAttribute('data-collapsed', 'true');
    await expect(page.locator('.joystick')).toBeVisible();
  });
});
