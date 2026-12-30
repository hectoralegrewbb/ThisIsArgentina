import { expect, test, type Page } from '@playwright/test';

/** La partida arranca en la portada: Jugar y los tres pasos con lo que viene elegido. */
async function play(page: Page): Promise<void> {
  const picker = page.locator('.picker');
  await expect(picker).toBeVisible();
  await picker.locator('.picker__start').click();
  await picker.locator('.picker__next').click();
  await picker.locator('.picker__next').click();
  await picker.locator('.picker__play').click();
  await expect(picker).toBeHidden();
}

/** HUD responsive en 360 px (touch) y 1440 px (mouse): visible, sin desbordes y con objetivos táctiles ≥44 px. */
test.describe('HUD responsive', () => {
  test('arranca, muestra el HUD y responde', async ({ page, isMobile }, testInfo) => {
    test.setTimeout(60_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));

    await page.goto('./');
    await expect(page.locator('#loader')).toBeHidden({ timeout: 15_000 });
    await play(page);
    await expect(page.locator('#game canvas')).toBeVisible();

    const hud = page.locator('#hud');
    await expect(hud.locator('.resourceBar')).toBeVisible();
    await expect(hud.locator('.minimap')).toBeVisible();
    await expect(hud.locator('.ability')).toHaveCount(3);
    await expect(hud.locator('.ability').first()).toBeVisible();
    // Sin nada elegido, en el celular la vereda no ocupa lugar; en PC muestra tu facción.
    if (isMobile) await expect(hud.locator('.unitPanel')).toBeHidden();
    else await expect(hud.locator('.unitPanel')).toBeVisible();

    const bp = await page.evaluate(() => document.body.dataset.bp);
    expect(bp).toBe(isMobile ? 'xs' : 'xl');
    if (isMobile) await expect(hud.locator('.joystick')).toBeVisible();
    else await expect(hud.locator('.joystick')).toBeHidden();

    const outside = await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>('#hud > *, .resourceBar > *, .hud__pad .plate'))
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
    const tray = hud.locator('.productionTray');
    await expect(tray).toBeVisible();
    await expect(tray.locator('.trayOption')).toHaveCount(9);
    // Las tropas nuevas arrancan con candado y dicen en qué nivel se abren.
    await expect(tray.locator('.trayOption[data-key="J"]')).toHaveClass(/is-locked/);
    await expect(tray.locator('.trayOption[data-key="L"] .trayOption__lock')).toContainText('Nivel 2');
    const trayProblems = await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>('.trayOption'))
        .map((el) => ({ label: el.getAttribute('aria-label'), rect: el.getBoundingClientRect() }))
        .filter(({ rect }) => rect.width < 44 || rect.height < 44 || rect.left < -1 || rect.right > window.innerWidth + 1 || rect.top < -1)
        .map(({ label }) => label),
    );
    expect(trayProblems).toEqual([]);
    await tray.locator('.trayOption[data-key="J"]').click();
    await expect(hud.locator('.toast--denied')).toContainText('se abre en el nivel 1');
    await testInfo.attach(`tray-${testInfo.project.name}`, { body: await page.screenshot(), contentType: 'image/png' });
    await tray.locator('.trayOption[data-key="U"]').click();
    await expect.poll(population).toBe(before + 1);
    await expect(hud.locator('.action__badge--queue')).toHaveText('1');
    await expect(hud.locator('.matchBar')).toBeVisible();

    await testInfo.attach(`hud-${testInfo.project.name}`, { body: await page.screenshot(), contentType: 'image/png' });
    expect(errors).toEqual([]);
  });

  test('elige todo el ejército y le da órdenes', async ({ page }, testInfo) => {
    // En 1440 el runner de CI tarda ~20 s en llegar a la partida: margen para días lentos.
    test.setTimeout(60_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('./');
    await expect(page.locator('#loader')).toBeHidden({ timeout: 15_000 });
    await play(page);

    const hud = page.locator('#hud');
    await hud.locator('.action--all').click();
    const card = hud.locator('.commandCard');
    await expect(card).toBeVisible();
    await expect(card.locator('.order[data-order]')).toHaveCount(8);
    await expect(hud.locator('.unitPanel__title')).toContainText('unidades');

    const problems = await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>('.commandCard .order, .squad__tile, .hud__pad .plate'))
        .filter((el) => el.offsetParent !== null)
        .map((el) => ({ label: el.getAttribute('aria-label'), rect: el.getBoundingClientRect() }))
        .filter(({ rect }) => rect.width < 44 || rect.height < 44 || rect.left < -1 || rect.right > window.innerWidth + 1 || rect.bottom > window.innerHeight + 1)
        .map(({ label, rect }) => `${label}: ${Math.round(rect.left)},${Math.round(rect.top)} ${Math.round(rect.width)}x${Math.round(rect.height)}`),
    );
    expect(problems).toEqual([]);

    // La botonera vive abajo, junto a la selección: nunca tapa el centro del campo.
    const offCenter = () =>
      page.evaluate(() => {
        const rect = document.querySelector('.commandCard')!.getBoundingClientRect();
        const cx = window.innerWidth / 2;
        const cy = window.innerHeight / 2;
        const coversCenter = rect.left <= cx && rect.right >= cx && rect.top <= cy && rect.bottom >= cy;
        return !coversCenter && rect.top >= window.innerHeight * 0.5 && rect.bottom <= window.innerHeight + 1;
      });
    expect(await offCenter()).toBe(true);

    const pending = () => page.evaluate(() => (window as unknown as { __tia: { getState(): { pendingOrder: string | null } } }).__tia.getState().pendingOrder);
    // En celular mover va detrás de "Más" (tocar el piso ya mueve).
    const more = card.locator('.order--more');
    if (await more.isVisible()) {
      await more.click();
      await expect(more).toHaveAttribute('aria-expanded', 'true');
    }
    await card.locator('[data-order="move"]').click();
    await expect.poll(pending).toBe('move');
    await expect(card.locator('.commandCard__hint')).toBeVisible();
    await card.locator('.commandCard__cancel').click();
    await expect.poll(pending).toBeNull();

    await card.locator('[data-order="defend"]').click();
    await expect(hud.locator('.unitPanel__status')).toContainText(/defend|Defend/i);

    await testInfo.attach(`orders-${testInfo.project.name}`, { body: await page.screenshot(), contentType: 'image/png' });
    expect(errors).toEqual([]);
  });

  test('ficha de una tropa: se lee entera y se abre el detalle', async ({ page }, testInfo) => {
    // En 1440 el runner de CI tarda ~20 s en llegar a la partida: margen para días lentos.
    test.setTimeout(60_000);
    await page.goto('./');
    await expect(page.locator('#loader')).toBeHidden({ timeout: 15_000 });
    await play(page);
    const hud = page.locator('#hud');
    await hud.locator('.action--all').click();
    // Los del mismo tipo van juntos: el primer toque deja solo a esos y el segundo, a uno.
    await expect(hud.locator('.squad__tile')).toHaveCount(2);
    await hud.locator('.squad__tile').first().click();
    await expect(hud.locator('.squad__count')).toHaveText('×2');
    await expect(hud.locator('.squad__tile')).toHaveCount(1);
    await hud.locator('.squad__tile').first().click();
    const panel = hud.locator('.unitPanel');
    await expect(panel).toHaveAttribute('data-mode', 'single');
    const quick = panel.locator('.unitPanel__body .quickStats');
    await expect(quick).toBeVisible();
    await expect(quick.locator('.quickStat--hp')).toContainText('/');

    // Nada de la ficha queda cortado por el panel ni por la pantalla.
    const clipped = () =>
      page.evaluate(() => {
        const box = document.querySelector('.unitPanel')!.getBoundingClientRect();
        const sheet = document.querySelector('.unitSheet:not([hidden])')?.getBoundingClientRect();
        const outsidePanel = Array.from(document.querySelectorAll<HTMLElement>('.unitPanel__body .quickStat, .unitPanel__title, .unitPanel__more'))
          .filter((el) => el.offsetParent !== null)
          .map((el) => ({ text: el.textContent, rect: el.getBoundingClientRect() }))
          .filter(({ rect }) => rect.top < box.top - 1 || rect.bottom > box.bottom + 1 || rect.right > window.innerWidth + 1 || rect.bottom > window.innerHeight + 1)
          .map(({ text }) => text);
        const sheetOff = sheet && (sheet.top < 0 || sheet.left < -1 || sheet.right > window.innerWidth + 1 || sheet.bottom > box.top) ? ['ficha fuera de pantalla'] : [];
        return [...outsidePanel, ...sheetOff];
      });
    expect(await clipped()).toEqual([]);

    const more = panel.locator('.unitPanel__more');
    await more.click();
    await expect(more).toHaveAttribute('aria-expanded', 'true');
    await expect(panel.locator('.unitSheet')).toBeVisible();
    await expect(panel.locator('.unitSheet__line').first()).toBeVisible();
    expect(await clipped()).toEqual([]);
    await testInfo.attach(`ficha-${testInfo.project.name}`, { body: await page.screenshot(), contentType: 'image/png' });
    await more.click();
    await expect(panel.locator('.unitSheet')).toBeHidden();
  });

  test('celular parado: el panel de selección tiene ancho y nada se corta', async ({ page, isMobile }, testInfo) => {
    test.skip(!isMobile, 'solo en táctil (con joystick)');
    test.setTimeout(90_000);
    await page.goto('./');
    await expect(page.locator('#loader')).toBeHidden({ timeout: 15_000 });
    await play(page);
    const audit = () =>
      page.evaluate(() => {
        const panel = document.querySelector('.unitPanel')!.getBoundingClientRect();
        const cut = Array.from(document.querySelectorAll<HTMLElement>('.unitPanel__eyebrow, .unitPanel__title, .unitPanel__status, .unitPanel__body .quickStat, .unitPanel__more'))
          .filter((el) => el.offsetParent !== null)
          .filter((el) => {
            const rect = el.getBoundingClientRect();
            return el.scrollWidth > el.clientWidth + 1 || rect.right > panel.right + 1 || rect.left < panel.left - 1 || rect.right > window.innerWidth + 1;
          })
          .map((el) => el.textContent);
        const overlaps = ['.hud__joystick', '.hud__pad', '.hud__orders', '.hud__minimap']
          .map((selector) => [selector, document.querySelector<HTMLElement>(selector)] as const)
          .filter(([, el]) => el && el.offsetParent !== null)
          .filter(([, el]) => {
            const rect = el!.getBoundingClientRect();
            return rect.left < panel.right - 1 && rect.right > panel.left + 1 && rect.top < panel.bottom - 1 && rect.bottom > panel.top + 1;
          })
          .map(([selector]) => selector);
        return { wide: panel.width >= Math.min(300, window.innerWidth - 24), cut, overlaps };
      });
    for (const size of [{ width: 360, height: 740 }, { width: 412, height: 915 }, { width: 820, height: 1180 }, { width: 980, height: 2100 }]) {
      await page.setViewportSize(size);
      await expect(page.locator('#hud .unitPanel')).toBeHidden();
      await page.locator('#hud .action--all').click();
      await expect(page.locator('#hud .unitPanel')).toBeVisible();
      expect(await audit(), `${size.width}x${size.height} con el grupo`).toEqual({ wide: true, cut: [], overlaps: [] });
      await page.locator('#hud .squad__tile').first().click();
      await expect(page.locator('#hud .squad__tile')).toHaveCount(1);
      await page.locator('#hud .squad__tile').first().click();
      await expect(page.locator('#hud .unitPanel')).toHaveAttribute('data-mode', 'single');
      expect(await audit(), `${size.width}x${size.height} con una tropa`).toEqual({ wide: true, cut: [], overlaps: [] });
      if (size.width === 820) await testInfo.attach('panel-820x1180', { body: await page.screenshot(), contentType: 'image/png' });
      await page.locator('#hud .unitPanel__close').click();
      await expect(page.locator('#hud .unitPanel')).not.toHaveAttribute('data-mode', 'single');
    }
  });

  test('celular: botonera en una fila y botón Área para encerrar tropas', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'solo en táctil');
    await page.goto('./');
    await expect(page.locator('#loader')).toBeHidden({ timeout: 15_000 });
    await play(page);
    const hud = page.locator('#hud');
    const area = hud.locator('.areaToggle');
    await expect(area).toBeVisible();
    const armed = () => page.evaluate(() => (window as unknown as { __tia: { getState(): { areaSelect: boolean } } }).__tia.getState().areaSelect);
    await area.click();
    await expect.poll(armed).toBe(true);
    await expect(area).toHaveAttribute('aria-pressed', 'true');
    await area.click();
    await expect.poll(armed).toBe(false);

    await hud.locator('.action--all').click();
    const card = hud.locator('.commandCard');
    await expect(card).toBeVisible();
    const rows = await page.evaluate(() => new Set(Array.from(document.querySelectorAll<HTMLElement>('.commandCard .order')).filter((el) => el.offsetParent !== null).map((el) => Math.round(el.getBoundingClientRect().top))).size);
    expect(rows).toBe(1);
    await card.locator('.order--more').click();
    await expect(card.locator('[data-order="patrol"]')).toBeVisible();
  });

  test('la botonera queda abajo en tablet y celular apaisado', async ({ page, isMobile }) => {
    test.skip(isMobile, 'se prueba cambiando el tamaño desde escritorio');
    await page.goto('./');
    await expect(page.locator('#loader')).toBeHidden({ timeout: 15_000 });
    await play(page);
    await page.locator('#hud .action--all').click();
    for (const size of [{ width: 1024, height: 768 }, { width: 844, height: 390 }, { width: 800, height: 1100 }]) {
      await page.setViewportSize(size);
      const card = page.locator('#hud .commandCard');
      await expect(card).toBeVisible();
      const report = await page.evaluate(() => {
        const rect = document.querySelector('.commandCard')!.getBoundingClientRect();
        const orders = Array.from(document.querySelectorAll<HTMLElement>('.commandCard .order')).filter((el) => el.offsetParent !== null).map((el) => el.getBoundingClientRect());
        return {
          top: rect.top / window.innerHeight,
          coversCenter: rect.left <= window.innerWidth / 2 && rect.right >= window.innerWidth / 2 && rect.top <= window.innerHeight / 2 && rect.bottom >= window.innerHeight / 2,
          small: orders.filter((o) => o.width < 44 || o.height < 44 || o.right > window.innerWidth + 1 || o.bottom > window.innerHeight + 1).length,
        };
      });
      expect(report, `${size.width}x${size.height}`).toEqual({ top: expect.any(Number), coversCenter: false, small: 0 });
      expect(report.top, `${size.width}x${size.height}`).toBeGreaterThanOrEqual(0.5);
    }
  });

  test('en tablet el botón de ocultar queda pegado a la selección', async ({ page, isMobile }) => {
    test.skip(isMobile, 'se prueba cambiando el tamaño desde escritorio');
    await page.goto('./');
    await expect(page.locator('#loader')).toBeHidden({ timeout: 15_000 });
    await play(page);
    await page.locator('#hud .action--all').click();
    for (const size of [{ width: 844, height: 600 }, { width: 844, height: 390 }, { width: 800, height: 1100 }]) {
      await page.setViewportSize(size);
      await expect(page.locator('#hud .collapseToggle')).toBeVisible();
      const report = await page.evaluate(() => {
        const toggle = document.querySelector('.collapseToggle')!.getBoundingClientRect();
        const card = document.querySelector('.commandCard')!.getBoundingClientRect();
        const cardMiddle = (card.left + card.right) / 2;
        const toggleMiddle = (toggle.left + toggle.right) / 2;
        return {
          centered: Math.abs(cardMiddle - toggleMiddle) <= 4,
          above: toggle.bottom <= card.top + 2,
          lowHalf: toggle.top >= window.innerHeight * 0.3,
        };
      });
      expect(report, `${size.width}x${size.height}`).toEqual({ centered: true, above: true, lowHalf: true });
    }
  });

  test('el panel se colapsa en móvil', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'el colapso es para touch');
    await page.goto('./');
    await expect(page.locator('#loader')).toBeHidden({ timeout: 15_000 });
    await play(page);
    // La pestaña aparece recién cuando hay algo que bajar.
    await expect(page.locator('.collapseToggle')).toBeHidden();
    await page.locator('#hud .action--all').click();
    await page.locator('.collapseToggle').click();
    await expect(page.locator('#hud')).toHaveAttribute('data-collapsed', 'true');
    await expect(page.locator('#hud .unitPanel')).toBeHidden();
    await expect(page.locator('#hud .commandCard')).toBeHidden();
    await expect(page.locator('.joystick')).toBeVisible();
  });

  test('pantalla final con revancha', async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('./');
    await expect(page.locator('#loader')).toBeHidden({ timeout: 15_000 });
    await play(page);

    type Tia = { getState(): { match: { phase: string; difficulty: string } }; finish(phase: 'won' | 'lost'): void };
    const phase = () => page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.getState().match.phase);
    await page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.finish('won'));
    const screen = page.locator('.endScreen');
    await expect(screen).toBeVisible();
    await expect(screen.locator('.endScreen__title')).toHaveText('¡Victoria!');
    await expect(screen.locator('.endScreen__star.is-earned').first()).toBeVisible();
    await page.waitForTimeout(900);

    const problems = await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>('.endScreen button, .endScreen__card'))
        .map((el) => ({ name: el.className, rect: el.getBoundingClientRect() }))
        .filter(({ rect }) => rect.left < -1 || rect.right > window.innerWidth + 1 || rect.top < -1 || rect.bottom > window.innerHeight + 1)
        .map(({ name }) => name),
    );
    expect(problems).toEqual([]);
    await testInfo.attach(`end-${testInfo.project.name}`, { body: await page.screenshot(), contentType: 'image/png' });

    await screen.locator('[data-difficulty="hard"]').click();
    await screen.locator('.endScreen__rematch').click();
    await expect.poll(phase).toBe('playing');
    await expect(screen).toBeHidden();
    const difficulty = await page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.getState().match.difficulty);
    expect(difficulty).toBe('hard');
    await expect(page.locator('#hud .matchBar')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('tienda de mejoras: abre, compra y cierra', async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('./');
    await expect(page.locator('#loader')).toBeHidden({ timeout: 15_000 });
    await play(page);

    type Tia = { getState(): { shopOpen: boolean; upgrades: Record<string, number> }; gain(amount: number): void };
    await page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.gain(400));
    const shopButton = page.locator('#hud .action--shop');
    await expect(shopButton.locator('.action__badge--shop')).toBeVisible();
    await shopButton.click();
    const shop = page.locator('.shop');
    await expect(shop).toBeVisible();
    await expect(shop.locator('.shopItem')).toHaveCount(6);
    await page.waitForTimeout(400);

    const problems = await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>('.shop button, .shop__card'))
        .map((el) => ({ label: el.getAttribute('aria-label') ?? el.className, rect: el.getBoundingClientRect() }))
        .filter(({ rect }) => rect.width < 44 || rect.height < 44 || rect.left < -1 || rect.right > window.innerWidth + 1 || rect.top < -1)
        .map(({ label, rect }) => `${label}: ${Math.round(rect.left)} ${Math.round(rect.width)}x${Math.round(rect.height)}`),
    );
    expect(problems).toEqual([]);
    await testInfo.attach(`shop-${testInfo.project.name}`, { body: await page.screenshot(), contentType: 'image/png' });

    await shop.locator('[data-upgrade="ataque"]').click();
    const state = () => page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.getState());
    await expect.poll(async () => (await state()).upgrades.ataque).toBe(1);
    await expect(shop.locator('[data-upgrade="ataque"] .shopItem__pip.is-owned')).toHaveCount(1);
    await shop.locator('.shop__close').click();
    await expect(shop).toBeHidden();
    expect((await state()).shopOpen).toBe(false);
    expect(errors).toEqual([]);
  });

  test('inicio por pasos: bando, líder, mapa y rival, y repetir la última', async ({ page }, testInfo) => {
    // Juega dos partidas seguidas: en un runner lento pasa del minuto sin estar roto.
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('./');
    await expect(page.locator('#loader')).toBeHidden({ timeout: 15_000 });
    const picker = page.locator('.picker');
    await expect(picker).toBeVisible();
    const audit = () =>
      page.evaluate(() =>
        Array.from(document.querySelectorAll<HTMLElement>('.picker button'))
          .filter((el) => el.offsetParent !== null)
          .map((el) => ({ label: el.textContent?.trim() ?? '', rect: el.getBoundingClientRect() }))
          .filter(({ rect }) => rect.width < 44 || rect.height < 44 || rect.left < -1 || rect.right > window.innerWidth + 1)
          .map(({ label, rect }) => `${label}: ${Math.round(rect.left)} ${Math.round(rect.width)}x${Math.round(rect.height)}`),
      );

    // Portada mínima, en orden: historia, libre, ajustes y acerca de.
    const menu = picker.locator('.picker__menu');
    await expect(menu).toHaveCount(4);
    expect(await menu.evaluateAll((els) => els.map((el) => el.querySelector('.picker__menuTitle')?.textContent))).toEqual(['Modo historia', 'Modo libre', 'Ajustes', 'Acerca de']);
    await expect(picker.locator('.daily')).toBeHidden();
    await expect(picker.locator('.picker__tabs')).toBeHidden();
    await page.waitForTimeout(400);
    expect(await audit()).toEqual([]);
    await testInfo.attach(`home-${testInfo.project.name}`, { body: await page.screenshot(), contentType: 'image/png' });

    // Ajustes: volumen y vibración, y volver a la portada.
    await picker.locator('.picker__settings').click();
    await expect(picker.locator('.picker__title')).toHaveText('Ajustes');
    await expect(picker.locator('.pauseVolume')).toHaveCount(2);
    const vibration = picker.locator('.settings__toggle--vibration');
    const was = await vibration.getAttribute('aria-pressed');
    await vibration.click();
    await expect(vibration).not.toHaveAttribute('aria-pressed', was ?? '');
    await vibration.click();
    await expect(picker.locator('.picker__foot')).toBeHidden();
    expect(await audit()).toEqual([]);
    await picker.locator('.picker__back').click();
    // Acerca de: preguntas que se abren.
    await picker.locator('.picker__help').click();
    await expect(picker.locator('.picker__title')).toHaveText('Acerca de');
    await picker.locator('.about__item summary').first().click();
    await expect(picker.locator('.about__item').first()).toHaveAttribute('open', '');
    expect(await audit()).toEqual([]);
    await picker.locator('.picker__back').click();

    // Paso 1: bando, con los atajos al pie; sin partida previa no hay "repetir".
    await picker.locator('.picker__start').click();
    await expect(picker.locator('.picker__title')).toHaveText('Elegí tu bando');
    await expect(picker.locator('.picker__again')).toBeHidden();
    await expect(picker.locator('.daily')).toBeVisible();
    await expect(picker.locator('.picker__tab')).toHaveCount(5);
    await picker.locator('[data-faction="zurdos"]').click();
    await expect(picker.locator('.picker__name')).toHaveText('Zurdos');
    await expect(picker.locator('.picker__ability')).toHaveCount(3);
    await expect(picker.locator('.picker__building')).toHaveCount(3);
    await expect(picker.locator('.picker__play')).toBeHidden();
    expect(await audit()).toEqual([]);

    // Paso 2: líder, y volver atrás no pierde lo elegido
    await picker.locator('.picker__next').click();
    await expect(picker.locator('.picker__title')).toHaveText('Elegí tu líder');
    await expect(picker.locator('.picker__leader')).toHaveCount(3);
    await picker.locator('[data-leader="elCandidato"]').click();
    await expect(picker.locator('[data-leader="elCandidato"]')).toHaveAttribute('aria-checked', 'true');
    // Ficha del líder: quién es y qué ventaja da
    await expect(picker.locator('.picker__leaderBlurb')).not.toBeEmpty();
    await expect(picker.locator('.picker__leaderBuff .picker__buffTag')).toHaveText('Ventaja');
    await picker.locator('.picker__back').click();
    await expect(picker.locator('[data-faction="zurdos"]')).toHaveAttribute('aria-checked', 'true');
    await picker.locator('.picker__next').click();
    await expect(picker.locator('[data-leader="elCandidato"]')).toHaveAttribute('aria-checked', 'true');
    expect(await audit()).toEqual([]);

    // Paso 3: mapa, rival y dificultad
    await picker.locator('.picker__next').click();
    await expect(picker.locator('.picker__title')).toHaveText('Mapa, modo y rival');
    await expect(picker.locator('.picker__chip--mode')).toHaveCount(5);
    await expect(picker.locator('[data-mode="duel"]')).toHaveAttribute('aria-checked', 'true');
    await expect(picker.locator('[data-rival="zurdos"]')).toBeHidden();
    await expect(picker.locator('[data-map="bancoCentral"]')).toHaveAttribute('aria-disabled', 'true');
    await picker.locator('[data-map="cordoba"]').click();
    await expect(picker.locator('.picker__eyebrow')).toHaveText('Córdoba Capital · 1 contra 1');
    await picker.locator('[data-rival="k"]').click();
    await picker.locator('[data-difficulty="easy"]').click();
    await expect(picker.locator('.picker__next')).toBeHidden();
    await expect(picker.locator('.picker__play')).toContainText('Comenzar');
    expect(await audit()).toEqual([]);
    await testInfo.attach(`picker-${testInfo.project.name}`, { body: await page.screenshot(), contentType: 'image/png' });
    await picker.locator('.picker__play').click();
    await expect(picker).toBeHidden();

    type Tia = { getState(): { factionId: string; enemyFactionId: string; mapId: string; leaderId: string; match: { phase: string; difficulty: string } }; finish(phase: 'won' | 'lost'): void };
    const state = await page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.getState());
    expect(state).toMatchObject({ factionId: 'zurdos', enemyFactionId: 'k', mapId: 'cordoba', leaderId: 'elCandidato', match: { phase: 'playing', difficulty: 'easy' } });
    await expect(page.locator('#hud .ability')).toHaveCount(3);

    // Al volver al menú, "Repetir la última" arranca lo mismo con un toque.
    await page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.finish('lost'));
    await page.locator('.endScreen__change').click();
    await picker.locator('.picker__start').click();
    await expect(picker.locator('.picker__again')).toBeVisible();
    await expect(picker.locator('.picker__againSummary')).toContainText('Córdoba Capital');
    await picker.locator('.picker__again').click();
    await expect(picker).toBeHidden();
    const again = await page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.getState());
    expect(again).toMatchObject({ factionId: 'zurdos', mapId: 'cordoba', leaderId: 'elCandidato', match: { phase: 'playing', difficulty: 'easy' } });
    expect(errors).toEqual([]);
  });

  test('modo historia: capítulo 1 con charla, burbuja y cierre', async ({ page }, testInfo) => {
    test.setTimeout(60_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('./');
    await expect(page.locator('#loader')).toBeHidden({ timeout: 15_000 });
    await page.locator('.picker__story').click();
    const story = page.locator('.story');
    await expect(story).toBeVisible();
    // Portada: los 7 capítulos de la campaña y el Camino a la Rosada.
    await expect(story.locator('.story__chapter')).toHaveCount(8);
    await story.locator('[data-chapter="camino"]').click();
    await expect(story.locator('.story__chapter')).toHaveCount(5);
    await expect(story.locator('[data-chapter="cap1"]')).toHaveAttribute('data-status', 'open');
    await expect(story.locator('[data-chapter="cap2"]')).toHaveAttribute('aria-disabled', 'true');
    await page.waitForTimeout(500);
    const small = await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>('.story button'))
        .filter((el) => el.offsetParent !== null)
        .map((el) => ({ label: el.textContent?.trim() ?? '', rect: el.getBoundingClientRect() }))
        .filter(({ rect }) => rect.width < 44 || rect.height < 44 || rect.left < -1 || rect.right > window.innerWidth + 1)
        .map(({ label }) => label),
    );
    expect(small).toEqual([]);

    await story.locator('[data-chapter="cap1"]').click();
    await expect(story.locator('.story__title')).toHaveText('La Plaza es de todos');
    await expect(story.locator('.story__line')).toHaveCount(5);
    await testInfo.attach(`story-${testInfo.project.name}`, { body: await page.screenshot(), contentType: 'image/png' });
    await story.locator('.story__play').click();
    await expect(story).toBeHidden();
    await expect(page.locator('.picker')).toBeHidden();

    type Tia = { getState(): { chapterId: string | null; factionId: string; enemyFactionId: string; mapId: string; leaderId: string }; finish(phase: 'won' | 'lost'): void };
    const state = await page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.getState());
    expect(state).toMatchObject({ chapterId: 'cap1', factionId: 'peronismo', enemyFactionId: 'liberales', mapId: 'plazaDeMayo', leaderId: 'laAbanderada' });
    await expect(page.locator('.storyBubble')).toBeVisible({ timeout: 5_000 });
    // La burbuja no tapa el centro de la pantalla, donde están las peleas.
    const bubble = await page.locator('.storyBubble').boundingBox();
    const view = page.viewportSize()!;
    const coversCenter = !!bubble && bubble.x < view.width / 2 && bubble.x + bubble.width > view.width / 2 && bubble.y < view.height / 2 && bubble.y + bubble.height > view.height / 2;
    expect(coversCenter).toBe(false);

    await page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.finish('won'));
    const end = page.locator('.endScreen');
    await expect(end.locator('.endScreen__story')).toBeVisible();
    await expect(end.locator('.endScreen__difficulty')).toBeHidden();
    await expect(end.locator('.endScreen__rematch')).toHaveText('Seguir la historia');
    await end.locator('.endScreen__rematch').click();
    await expect(story).toBeVisible();
    await expect(story.locator('.story__title')).toHaveText('Corte en la 9 de Julio');
    await page.keyboard.press('Escape');
    await expect(story.locator('[data-chapter="cap1"]')).toHaveAttribute('data-status', 'cleared');
    await expect(story.locator('[data-chapter="cap2"]')).toHaveAttribute('data-status', 'open');
    await page.keyboard.press('Escape');
    await expect(story.locator('[data-chapter="camino"]')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(story).toBeHidden();
    await expect(page.locator('.picker')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('historia argentina: misión por objetivos sin producción y paso a la siguiente', async ({ page }, testInfo) => {
    test.setTimeout(60_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('./');
    await expect(page.locator('#loader')).toBeHidden({ timeout: 15_000 });
    await page.locator('.picker__story').click();
    const story = page.locator('.story');
    await expect(story.locator('[data-chapter="diciembreNegro"]')).toHaveAttribute('data-status', 'open');
    await expect(story.locator('[data-chapter="hiper"]')).toHaveAttribute('data-status', 'locked');
    await expect(story.locator('[data-chapter="campo"]')).toHaveAttribute('data-status', 'locked');
    await expect(story.locator('[data-chapter="toneladas"]')).toHaveAttribute('data-status', 'locked');
    await expect(story.locator('[data-chapter="vacunatorio"]')).toHaveAttribute('data-status', 'locked');
    await expect(story.locator('[data-chapter="motosierra"]')).toHaveAttribute('data-status', 'locked');
    await expect(story.locator('[data-chapter="scaloneta"]')).toHaveAttribute('data-status', 'locked');
    await story.locator('[data-chapter="diciembreNegro"]').click();
    await expect(story.locator('.story__chapter')).toHaveCount(4);
    await expect(story.locator('[data-chapter="dic2"]')).toHaveAttribute('data-status', 'locked');
    await story.locator('[data-chapter="dic1"]').click();
    await expect(story.locator('.story__title')).toHaveText('El puente');
    await story.locator('.story__play').click();
    await expect(story).toBeHidden();

    type Tia = { getState(): { chapterId: string | null; mapId: string }; finish(phase: 'won' | 'lost'): void };
    const state = await page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.getState());
    expect(state).toMatchObject({ chapterId: 'dic1', mapId: 'puentePueyrredon' });
    await expect(page.locator('#hud')).toHaveAttribute('data-mode', 'mission');
    await expect(page.locator('#hud .goal__title')).toHaveText('Juntá las columnas', { timeout: 5_000 });
    await expect(page.locator('#hud .productionTray')).toBeHidden();
    await page.waitForTimeout(1_500);
    await testInfo.attach(`mission-${testInfo.project.name}`, { body: await page.screenshot(), contentType: 'image/png' });

    await page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.finish('won'));
    const end = page.locator('.endScreen');
    // Primero la tapa del diario cuenta lo que pasó; un toque la cierra.
    const clipping = end.locator('.clipping');
    await expect(clipping.locator('.clipping__name')).toHaveText('Crónica Roja');
    await expect(clipping.locator('.clipping__hint')).toHaveClass(/is-on/);
    await testInfo.attach(`clipping-${testInfo.project.name}`, { body: await page.screenshot(), contentType: 'image/png' });
    await clipping.click();
    await expect(clipping).toHaveCount(0);
    // Resumen: cuenta solo y recién después aparecen los botones; un toque lo salta.
    await expect(end.locator('.endScreen__card')).toHaveClass(/is-revealing/);
    await expect(end.locator('.endScreen__rematch')).toBeDisabled();
    await end.locator('.endScreen__title').click();
    await expect(end.locator('.endScreen__rematch')).toBeEnabled();
    await expect(end.locator('.endScreen__stat.is-big dd')).not.toHaveText('0');
    await expect(end.locator('.endScreen__star.is-earned').first()).toBeVisible();
    await expect(end.locator('.endScreen__rematch')).toHaveText('Siguiente misión');
    await expect(end.locator('.endScreen__change')).toHaveText('Volver al menú');
    await end.locator('.endScreen__rematch').click();
    await expect(story.locator('.story__title')).toHaveText('La 9 de Julio');
    expect(errors).toEqual([]);
  });

  test('tropas quietas: el botón del minimapa las elige', async ({ page }, testInfo) => {
    test.setTimeout(90_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('./');
    await expect(page.locator('#loader')).toBeHidden({ timeout: 15_000 });
    await play(page);

    // Las 3 tropas del arranque quedan quietas: a los 20 s aparece el aviso.
    const chip = page.locator('#hud .idleChip');
    await expect(chip).toBeVisible({ timeout: 40_000 });
    await expect(chip.locator('.idleChip__count')).toHaveText('3');
    // Entra con un saltito: se mide cuando ya se quedó quieto.
    await chip.evaluate((el) => Promise.all(el.getAnimations().map((animation) => animation.finished)));
    const fits = await page.evaluate(() => {
      const chipRect = document.querySelector('.idleChip')!.getBoundingClientRect();
      const mapRect = document.querySelector('.minimap')!.getBoundingClientRect();
      return chipRect.left >= mapRect.left - 1 && chipRect.top >= mapRect.top - 1 && chipRect.right <= mapRect.right + 1 && chipRect.height >= 30;
    });
    expect(fits).toBe(true);
    await testInfo.attach(`idle-${testInfo.project.name}`, { body: await page.screenshot(), contentType: 'image/png' });

    type Tia = { getState(): { selection: unknown[] } };
    await chip.click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.getState().selection.length)).toBe(3);
    expect(errors).toEqual([]);
  });

  test('pausa: congela, muestra el menú y vuelve', async ({ page }, testInfo) => {
    test.setTimeout(60_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('./');
    await expect(page.locator('#loader')).toBeHidden({ timeout: 15_000 });
    await play(page);

    type Tia = { getState(): { paused: boolean } };
    const paused = () => page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.getState().paused);
    await page.locator('#hud .iconButton--pause').click();
    const menu = page.locator('.pauseMenu');
    await expect(menu).toBeVisible();
    await expect.poll(paused).toBe(true);
    await page.waitForTimeout(400);
    const problems = await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>('.pauseMenu button, .pauseMenu__card'))
        .filter((el) => el.offsetParent !== null)
        .map((el) => ({ label: el.textContent?.trim() ?? el.className, rect: el.getBoundingClientRect() }))
        .filter(({ rect }) => rect.height < 44 || rect.left < -1 || rect.right > window.innerWidth + 1 || rect.top < -1 || rect.bottom > window.innerHeight + 1)
        .map(({ label, rect }) => `${label}: ${Math.round(rect.left)},${Math.round(rect.top)} ${Math.round(rect.width)}x${Math.round(rect.height)}`),
    );
    expect(problems).toEqual([]);
    // Volumen: las dos barras están a mano y guardan el valor al moverlas.
    type TiaPrefs = { getState(): { preferences: { musicVolume: number; sfxVolume: number } } };
    const prefs = () => page.evaluate(() => (window as unknown as { __tia: TiaPrefs }).__tia.getState().preferences);
    const music = menu.locator('.pauseVolume--musicVolume input');
    await expect(menu.locator('.pauseVolume--sfxVolume input')).toBeVisible();
    await expect(music).toBeVisible();
    await music.fill('20');
    await expect.poll(async () => (await prefs()).musicVolume).toBe(0.2);
    await expect(menu.locator('.pauseVolume--musicVolume .pauseVolume__value')).toHaveText('20%');
    await testInfo.attach(`pause-${testInfo.project.name}`, { body: await page.screenshot(), contentType: 'image/png' });
    await menu.locator('.pauseOption--resume').click();
    await expect(menu).toBeHidden();
    await expect.poll(paused).toBe(false);
    expect(errors).toEqual([]);
  });

  test('construir: elige lugar, cancela sin gastar y después levanta el edificio', async ({ page }, testInfo) => {
    test.setTimeout(60_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('./');
    await expect(page.locator('#loader')).toBeHidden({ timeout: 15_000 });
    await play(page);

    type Tia = { getState(): { influence: number; placing: unknown; production: { buildSlotsFree: number } }; gain(amount: number): void; placeAnywhere(): void };
    const state = () => page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.getState());
    await page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.gain(400));
    const hud = page.locator('#hud');
    const openBuild = async (): Promise<void> => {
      await hud.locator('.action--primary').click();
      await hud.locator('.trayOption[data-key="C"]').click();
    };
    await openBuild();
    const bar = page.locator('.placementBar');
    await expect(bar).toBeVisible();
    const before = (await state()).influence;
    await testInfo.attach(`placing-${testInfo.project.name}`, { body: await page.screenshot(), contentType: 'image/png' });
    await bar.locator('.placementBar__cancel').click();
    await expect(bar).toBeHidden();
    // La Influencia sube sola con el tiempo: cancelar no debe restar nada.
    expect((await state()).influence).toBeGreaterThanOrEqual(before);

    await openBuild();
    await expect(bar).toBeVisible();
    const free = (await state()).production.buildSlotsFree;
    const beforeBuild = (await state()).influence;
    await page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.placeAnywhere());
    await expect(bar).toBeHidden();
    await expect.poll(async () => (await state()).production.buildSlotsFree).toBe(free - 1);
    expect((await state()).influence).toBeLessThan(beforeBuild);
    expect(errors).toEqual([]);
  });

  test('elegir un edificio muestra para qué sirve y qué se puede hacer', async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('./');
    await expect(page.locator('#loader')).toBeHidden({ timeout: 15_000 });
    await play(page);
    type Tia = { tapBase(team: 'player' | 'enemy'): boolean };
    const tap = (team: 'player' | 'enemy') => page.evaluate((side) => (window as unknown as { __tia: Tia }).__tia.tapBase(side), team);

    expect(await tap('player')).toBe(true);
    const panel = page.locator('#hud .unitPanel');
    await expect(panel.locator('.unitPanel__title')).toHaveText('Centro de Mando');
    await expect(panel.locator('.buildingSheet__purpose')).toContainText('produce tropas');
    await expect(panel.locator('.buildingSheet__perk')).toContainText(['Torreta']);
    // Sin tropas elegidas no aparecen órdenes: el edificio no se mueve.
    await expect(page.locator('#hud .commandCard')).toBeHidden();
    await testInfo.attach(`edificio-${testInfo.project.name}`, { body: await page.screenshot(), contentType: 'image/png' });
    await panel.locator('.buildingSheet__action--produce').click();
    await expect(page.locator('#hud .productionTray')).toBeVisible();
    const fits = await page.evaluate(() => {
      const rect = document.querySelector('.unitPanel')!.getBoundingClientRect();
      return rect.left >= -1 && rect.right <= window.innerWidth + 1 && rect.bottom <= window.innerHeight + 1;
    });
    expect(fits).toBe(true);

    expect(await tap('enemy')).toBe(true);
    await expect(panel.locator('.unitPanel__eyebrow')).toContainText('Rival');
    await expect(panel.locator('.buildingSheet__tip')).toContainText('atacarlo');
    await expect(panel.locator('.buildingSheet__action')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('cómo jugar: se pasa entera, entra en pantalla y cierra', async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('./');
    await expect(page.locator('#loader')).toBeHidden({ timeout: 15_000 });
    await page.locator('.picker__help').click();
    await page.locator('.about__guide').click();
    const guide = page.locator('.howTo');
    await expect(guide).toBeVisible();
    await expect(guide.locator('.howTo__title')).toHaveText('Tomá la Casa Rosada');
    await page.waitForTimeout(400);
    const card = await guide.locator('.howTo__card').boundingBox();
    const viewport = page.viewportSize()!;
    expect(card!.x).toBeGreaterThanOrEqual(0);
    expect(card!.x + card!.width).toBeLessThanOrEqual(viewport.width);
    expect(card!.y + card!.height).toBeLessThanOrEqual(viewport.height);
    const next = guide.locator('.howTo__next');
    expect((await next.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    for (let i = 0; i < 3; i += 1) await next.click();
    await expect(guide.locator('.howTo__title')).toHaveText('Quién le gana a quién');
    await expect(guide.locator('.howTo__portrait')).toHaveCount(4);
    await testInfo.attach(`howto-${testInfo.project.name}`, { body: await page.screenshot(), contentType: 'image/png' });
    for (let i = 0; i < 2; i += 1) await next.click();
    await expect(next).toHaveText('¡A la plaza!');
    await next.click();
    await expect(guide).toBeHidden();
    await expect(page.locator('.picker')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('desafío del día: arranca la partida del día y lo marca al final', async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('./');
    await expect(page.locator('#loader')).toBeHidden({ timeout: 15_000 });
    await page.locator('.picker__start').click();
    const daily = page.locator('.daily');
    await expect(daily).toBeVisible();
    await expect(daily.locator('.daily__goal')).toHaveText(/^Ganá /);
    await testInfo.attach(`daily-${testInfo.project.name}`, { body: await page.screenshot(), contentType: 'image/png' });
    await daily.locator('.daily__play').click();
    await expect(page.locator('.picker')).toBeHidden();

    type Tia = { getState(): { dailyKey: string | null }; finish(phase: 'won' | 'lost'): void };
    const key = await page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.getState().dailyKey);
    expect(key).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    await page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.finish('lost'));
    const tip = page.locator('.endScreen__tip');
    await expect(tip).toHaveClass(/is-daily/);
    await expect(tip).toContainText('desafío');
    expect(errors).toEqual([]);
  });

  test('mapa con vida: vecinos, autos y cosas que se rompen con una explosión', async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('./');
    await expect(page.locator('#loader')).toBeHidden({ timeout: 15_000 });
    await play(page);
    type Life = { civilians: number; cars: number; broken: number };
    type Tia = { life(): Life; boom(): boolean };
    const life = () => page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.life());
    expect((await life()).civilians).toBeGreaterThan(0);
    await expect.poll(async () => (await life()).cars, { timeout: 12_000 }).toBeGreaterThan(0);
    expect(await page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.boom())).toBe(true);
    await expect.poll(async () => (await life()).broken).toBeGreaterThan(0);
    await page.waitForTimeout(800);
    await testInfo.attach(`life-${testInfo.project.name}`, { body: await page.screenshot(), contentType: 'image/png' });
    expect(errors).toEqual([]);
  });
});

/** Pinch con dos dedos por CDP: acerca, aleja y no selecciona ni manda órdenes. */
test.describe('zoom con dos dedos', () => {
  async function pinch(page: Page, from: number, to: number): Promise<void> {
    const client = await page.context().newCDPSession(page);
    const size = page.viewportSize()!;
    const cx = size.width / 2;
    const cy = size.height * 0.4;
    const points = (gap: number) => [
      { x: cx - gap / 2, y: cy, id: 1 },
      { x: cx + gap / 2, y: cy, id: 2 },
    ];
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [points(from)[0]] });
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points(from) });
    const steps = 10;
    for (let i = 1; i <= steps; i += 1) {
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: points(from + ((to - from) * i) / steps) });
      await page.waitForTimeout(16);
    }
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [points(to)[0]] });
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await client.detach();
  }

  test('acerca y aleja el mapa sin tocar la selección', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'gesto táctil');
    await page.goto('./');
    await expect(page.locator('#loader')).toBeHidden({ timeout: 15_000 });
    await play(page);
    type Tia = { zoom(): number; getState(): { selection: unknown[] } };
    const zoom = () => page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.zoom());
    const selected = () => page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.getState().selection.length);
    const start = await zoom();
    const before = await selected();

    await pinch(page, 80, 200);
    await expect.poll(zoom).toBeGreaterThan(start + 0.2);
    const closer = await zoom();

    await pinch(page, 200, 90);
    await expect.poll(zoom).toBeLessThan(closer - 0.2);
    expect(await selected()).toBe(before);
  });
});

/** La cámara no se pierde: si un arrastre la saca del mapa, vuelve sola al borde. */
test.describe('cámara dentro del mapa', () => {
  test('un arrastre largo vuelve al rombo', async ({ page, isMobile }) => {
    test.skip(isMobile, 'arrastre con botón del medio');
    await page.goto('./');
    await expect(page.locator('#loader')).toBeHidden({ timeout: 15_000 });
    await play(page);
    type Tia = { view(): { col: number; row: number } };
    const view = () => page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.view());
    const size = page.viewportSize()!;
    for (let i = 0; i < 4; i += 1) {
      await page.mouse.move(size.width / 2, size.height / 2);
      await page.mouse.down({ button: 'middle' });
      await page.mouse.move(size.width / 2 + 600, size.height / 2 + 300, { steps: 8 });
      await page.mouse.up({ button: 'middle' });
    }
    await expect
      .poll(async () => {
        const cell = await view();
        return Math.min(cell.col, cell.row) >= -1.6 && Math.max(cell.col, cell.row) <= 25.6;
      }, { timeout: 5_000 })
      .toBe(true);
  });
});

/** Recuadro que sigue a las tropas: se abre con F, no tapa el HUD, intercambia vistas y se cierra. */
test.describe('recuadro de seguimiento', () => {
  test('sigue, intercambia y se cierra', async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('./');
    await expect(page.locator('#loader')).toBeHidden({ timeout: 15_000 });
    await play(page);
    type Tia = { follow(): { visible: boolean } };
    const follow = () => page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.follow().visible);

    await page.keyboard.press('Control+a');
    await page.keyboard.press('f');
    const pip = page.locator('#hud .pip');
    await expect(pip).toBeVisible();
    await expect.poll(follow).toBe(true);
    await expect(pip.locator('.pip__label')).toHaveText(/Tus 3 tropas/);

    const overlaps = await page.evaluate(() => {
      const box = document.querySelector('.pip')!.getBoundingClientRect();
      const hits = (selector: string): boolean => {
        const other = document.querySelector(selector)?.getBoundingClientRect();
        if (!other || !other.width) return false;
        return box.left < other.right - 1 && other.left < box.right - 1 && box.top < other.bottom - 1 && other.top < box.bottom - 1;
      };
      return ['.minimap', '.hud__unit', '.hud__orders', '.hud__pad', '.resourceBar', '.goal'].filter(hits);
    });
    expect(overlaps).toEqual([]);
    await testInfo.attach(`pip-${testInfo.project.name}`, { body: await page.screenshot(), contentType: 'image/png' });

    await pip.locator('.pip__view').click();
    await expect(pip.locator('.pip__label')).toHaveText('Donde estabas');
    // Abierto a mano con F queda fijo: el pin lo suelta y lo vuelve a fijar.
    await expect(pip).toHaveAttribute('data-pinned', 'true');
    await pip.locator('.pip__btn--pin').click();
    await expect(pip).toHaveAttribute('data-pinned', 'false');
    await pip.locator('.pip__btn--pin').click();
    await expect(pip).toHaveAttribute('data-pinned', 'true');
    await pip.locator('.pip__btn--close').click();
    await expect(pip).toBeHidden();
    await expect.poll(follow).toBe(false);
    expect(errors).toEqual([]);
  });
});

/** Girar el mundo: las pestañas de los costados y Z/X giran un cuarto y la cámara sigue mirando la misma casilla. */
test.describe('rotación del mapa', () => {
  test('gira a cada lado sin romper nada', async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('./');
    await expect(page.locator('#loader')).toBeHidden({ timeout: 15_000 });
    await play(page);
    type Tia = { getState(): { viewQuarter: number }; view(): { col: number; row: number } };
    const quarter = () => page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.getState().viewQuarter);
    const view = () => page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.view());

    const before = await view();
    await page.locator('#hud .turnEdge--right').click();
    await expect.poll(quarter).toBe(1);
    await page.waitForTimeout(700);
    const after = await view();
    expect(Math.abs(after.col - before.col)).toBeLessThan(2);
    expect(Math.abs(after.row - before.row)).toBeLessThan(2);
    await testInfo.attach(`giro-${testInfo.project.name}`, { body: await page.screenshot(), contentType: 'image/png' });

    await page.locator('#hud .turnEdge--left').click();
    await expect.poll(quarter).toBe(0);
    await page.waitForTimeout(700);
    await page.keyboard.press('z');
    await expect.poll(quarter).toBe(3);
    await page.waitForTimeout(700);
    await page.keyboard.press('x');
    await expect.poll(quarter).toBe(0);
    expect(errors).toEqual([]);
  });

  test('las pestañas de girar van a los costados, grandes y sin pisar nada', async ({ page, isMobile }, testInfo) => {
    await page.goto('./');
    await expect(page.locator('#loader')).toBeHidden({ timeout: 15_000 });
    await play(page);
    const sizes = isMobile ? [null] : [{ width: 1440, height: 900 }, { width: 1024, height: 768 }, { width: 844, height: 390 }, { width: 800, height: 1100 }];
    for (const size of sizes) {
      if (size) await page.setViewportSize(size);
      await page.waitForTimeout(250);
      const report = await page.evaluate(() => {
        const box = (selector: string) => Array.from(document.querySelectorAll<HTMLElement>(selector)).filter((el) => el.offsetParent !== null).map((el) => el.getBoundingClientRect());
        const [left] = box('#hud .turnEdge--left');
        const [right] = box('#hud .turnEdge--right');
        const others = box('#hud .resourceBar, #hud .matchBar, #hud .goal, #hud .minimap, #hud .unitPanel, #hud .commandCard, #hud .joystick, #hud .hud__pad');
        const hits = (r: DOMRect) => others.filter((o) => r.left < o.right - 1 && r.right > o.left + 1 && r.top < o.bottom - 1 && r.bottom > o.top + 1).length;
        return {
          leftEdge: Math.round(left.left),
          rightEdge: Math.round(window.innerWidth - right.right),
          big: left.width >= 44 && left.height >= 44 && right.width >= 44 && right.height >= 44,
          inside: left.top >= 0 && right.bottom <= window.innerHeight,
          overlaps: hits(left) + hits(right),
        };
      });
      const label = size ? `${size.width}x${size.height}` : 'celular';
      expect(report.leftEdge, label).toBeLessThanOrEqual(12);
      expect(report.rightEdge, label).toBeLessThanOrEqual(12);
      expect(report, label).toMatchObject({ big: true, inside: true, overlaps: 0 });
    }
    await testInfo.attach(`pestanas-${testInfo.project.name}`, { body: await page.screenshot(), contentType: 'image/png' });
    // Con el panel oculto siguen a la vista.
    await page.keyboard.press('h');
    await expect(page.locator('#hud .turnEdge--left')).toBeVisible();
  });
});

test.describe('menú de inicio a pantalla completa', () => {
  test('ocupa todo, deja ver la plaza y no deja pasar el HUD ni sus avisos', async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('./');
    await expect(page.locator('#loader')).toBeHidden({ timeout: 15_000 });
    const picker = page.locator('.picker');
    await expect(picker).toBeVisible();
    await page.waitForTimeout(1500);
    const cover = await page.evaluate(() => {
      const el = document.querySelector<HTMLElement>('.picker')!;
      const rect = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      return {
        left: rect.left,
        top: rect.top,
        right: rect.right - window.innerWidth,
        bottom: rect.bottom - window.innerHeight,
        image: style.backgroundImage,
        hud: getComputedStyle(document.querySelector('#hud')!).visibility,
        toasts: Array.from(document.querySelectorAll<HTMLElement>('.toast')).filter((t) => t.offsetParent !== null).length,
      };
    });
    expect(Math.abs(cover.left)).toBeLessThanOrEqual(1);
    expect(Math.abs(cover.top)).toBeLessThanOrEqual(1);
    expect(cover.right).toBeGreaterThanOrEqual(-1);
    expect(cover.bottom).toBeGreaterThanOrEqual(-1);
    // La portada va directo sobre la plaza, que sigue viva; el HUD espera escondido.
    expect(cover.image).toBe('none');
    expect(cover.hud).toBe('hidden');
    expect(cover.toasts).toBe(0);
    await testInfo.attach(`menu-${testInfo.project.name}`, { body: await page.screenshot(), contentType: 'image/png' });
    // Los pasos sí tapan: van sobre la pared.
    await picker.locator('.picker__start').click();
    expect(await picker.evaluate((el) => getComputedStyle(el).backgroundImage)).toContain('data:image/svg+xml');
    expect(errors).toEqual([]);
  });
});

/** Recolectables: una tropa a pie lo levanta, vuelve sola a la base y al llegar suma Influencia. */
test.describe('Recolectables', () => {
  test('el maletín se lleva a la base y paga', async ({ page }, testInfo) => {
    test.setTimeout(90_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('./');
    await expect(page.locator('#loader')).toBeHidden({ timeout: 15_000 });
    await play(page);
    type Tia = {
      relic(kind: string): boolean;
      relics(): { onMap: number; carried: number; delivered: { player: number } };
      getState(): { influence: number; minimap: { relics: unknown[] } };
    };
    const relics = () => page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.relics());
    await page.waitForTimeout(800);
    expect(await page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.relic('maletin'))).toBe(true);
    await expect(page.locator('#hud')).toContainText('Maletín con sobornos');
    await testInfo.attach(`recolectable-${testInfo.project.name}`, { body: await page.screenshot(), contentType: 'image/png' });
    // La tropa ya estaba parada encima: lo levanta, vuelve a la base y lo entrega.
    await expect.poll(async () => (await relics()).delivered.player, { timeout: 30_000 }).toBe(1);
    expect((await relics()).onMap).toBe(0);
    expect(await page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.getState().influence)).toBeGreaterThanOrEqual(300);
    expect(errors).toEqual([]);
  });

  test('hiperinflación: el cartel de precios se ve en el objetivo', async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('./');
    await expect(page.locator('#loader')).toBeHidden({ timeout: 15_000 });
    type Tia = { getState(): { chapterId: string | null; mapId: string }; chapter(id: string): void };
    await page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.chapter('hip1'));
    const state = await page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.getState());
    expect(state).toMatchObject({ chapterId: 'hip1', mapId: 'monumentoBandera' });
    await expect(page.locator('#hud .goal__title')).toHaveText('Sumá a la cuadra', { timeout: 5_000 });
    const price = page.locator('#hud .goal__price');
    await expect(price).toBeVisible();
    await expect(price.locator('.price__item')).toHaveText('Kilo de pan');
    await expect(price.locator('.price__value')).toContainText('A ');
    // El cartel entra en pantalla y no la tapa: queda dentro del ancho y arriba.
    const box = await price.boundingBox();
    const viewport = page.viewportSize();
    expect(box && viewport && box.x >= 0 && box.x + box.width <= viewport.width && box.y < viewport.height / 2).toBe(true);
    await testInfo.attach(`prices-${testInfo.project.name}`, { body: await page.screenshot(), contentType: 'image/png' });
    expect(errors).toEqual([]);
  });

  test('el campo: la ruta en la pampa con tractores y barro', async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('./');
    await expect(page.locator('#loader')).toBeHidden({ timeout: 15_000 });
    type Tia = { getState(): { chapterId: string | null; mapId: string }; chapter(id: string): void };
    await page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.chapter('cam1'));
    const state = await page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.getState());
    expect(state).toMatchObject({ chapterId: 'cam1', mapId: 'rutaPampa' });
    await expect(page.locator('#hud .goal__title')).toHaveText('Bajá a la ruta', { timeout: 5_000 });
    await expect(page.locator('#hud .goal__price')).toBeHidden();
    await page.waitForTimeout(1_500);
    await testInfo.attach(`campo-${testInfo.project.name}`, { body: await page.screenshot(), contentType: 'image/png' });
    expect(errors).toEqual([]);
  });

  test('las 14 toneladas: el Congreso y el suelo que cambia', async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('./');
    await expect(page.locator('#loader')).toBeHidden({ timeout: 15_000 });
    type Tia = { getState(): { chapterId: string | null; mapId: string }; chapter(id: string): void };
    await page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.chapter('ton1'));
    const state = await page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.getState());
    expect(state).toMatchObject({ chapterId: 'ton1', mapId: 'plazaCongreso' });
    await expect(page.locator('#hud .goal__title')).toHaveText('Juntá a los jubilados', { timeout: 5_000 });
    await expect(page.locator('#hud .goal__price')).toBeHidden();
    await page.waitForTimeout(1_500);
    await testInfo.attach(`toneladas-${testInfo.project.name}`, { body: await page.screenshot(), contentType: 'image/png' });
    expect(errors).toEqual([]);
  });

  test('vacunatorio VIP: guardias, alarma y credencial', async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('./');
    await expect(page.locator('#loader')).toBeHidden({ timeout: 15_000 });
    type Tia = { getState(): { chapterId: string | null; mapId: string }; chapter(id: string): void };
    await page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.chapter('vac1'));
    const state = await page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.getState());
    expect(state).toMatchObject({ chapterId: 'vac1', mapId: 'ministerio' });
    await expect(page.locator('#hud .goal__title')).toHaveText('Hacé la fila', { timeout: 5_000 });
    await expect(page.locator('#hud .goal__alarm')).toBeVisible();
    await page.waitForTimeout(1_500);
    await testInfo.attach(`vacunatorio-${testInfo.project.name}`, { body: await page.screenshot(), contentType: 'image/png' });
    expect(errors).toEqual([]);
  });

  test('la motosierra: recortes y ministerios', async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('./');
    await expect(page.locator('#loader')).toBeHidden({ timeout: 15_000 });
    type Tia = { getState(): { chapterId: string | null; mapId: string }; chapter(id: string): void };
    await page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.chapter('mot1'));
    const state = await page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.getState());
    expect(state).toMatchObject({ chapterId: 'mot1', mapId: 'nueveDeJulio' });
    await expect(page.locator('#hud .goal__title')).toHaveText('Sumá a Doña Chela', { timeout: 5_000 });
    await expect(page.locator('#hud .goal__cuts')).toBeVisible();
    await expect(page.locator('#hud .cuts__chip')).toHaveCount(3);
    await page.waitForTimeout(1_500);
    await testInfo.attach(`motosierra-${testInfo.project.name}`, { body: await page.screenshot(), contentType: 'image/png' });
    expect(errors).toEqual([]);
  });

  test('la scaloneta: festejo sin rival y amontonamientos', async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('./');
    await expect(page.locator('#loader')).toBeHidden({ timeout: 15_000 });
    type Tia = { getState(): { chapterId: string | null; mapId: string }; chapter(id: string): void };
    await page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.chapter('sca1'));
    const state = await page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.getState());
    expect(state).toMatchObject({ chapterId: 'sca1', mapId: 'puentePueyrredon' });
    await expect(page.locator('#hud .goal__title')).toHaveText('Buscá a tu nieta', { timeout: 5_000 });
    await page.waitForTimeout(1_500);
    await testInfo.attach(`scaloneta-${testInfo.project.name}`, { body: await page.screenshot(), contentType: 'image/png' });
    expect(errors).toEqual([]);
  });

  test('modos de varios bandos: 2 vs 2 con aliado y todos contra todos', async ({ page }, testInfo) => {
    test.setTimeout(90_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('./');
    await expect(page.locator('#loader')).toBeHidden({ timeout: 15_000 });
    const picker = page.locator('.picker');
    await picker.locator('.picker__start').click();
    await picker.locator('.picker__next').click();
    await picker.locator('.picker__next').click();
    await picker.locator('[data-mode="twoVsTwo"]').click();
    await expect(picker.locator('[data-mode="twoVsTwo"]')).toHaveAttribute('aria-checked', 'true');
    await expect(picker.locator('.picker__eyebrow')).toContainText('2 vs 2');
    await expect(picker.locator('.picker__modeHint')).toContainText('aliado');
    await picker.locator('.picker__play').click();
    await expect(picker).toBeHidden();

    type Tia = { getState(): { mode: string; seats: Record<string, { factionId: string }>; match: { phase: string; bases: Record<string, number> } }; finish(phase: 'won' | 'lost'): void };
    const state = await page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.getState());
    expect(state.mode).toBe('twoVsTwo');
    expect(Object.keys(state.match.bases).sort()).toEqual(['enemy', 'fourth', 'player', 'third']);
    expect(state.seats.third?.factionId).toBeTruthy();
    await expect(page.locator('#hud .matchBar__label').last()).toHaveText('Rivales');
    await page.waitForTimeout(3_000);
    expect(await page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.getState().match.phase)).toBe('playing');
    await testInfo.attach(`dosVsDos-${testInfo.project.name}`, { body: await page.screenshot(), contentType: 'image/png' });

    // Todos contra todos desde "Cambiar" en la pantalla final: cuatro bases y la partida sigue.
    await page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.finish('lost'));
    await page.locator('.endScreen__change').click();
    await picker.locator('.picker__start').click();
    await picker.locator('.picker__next').click();
    await picker.locator('.picker__next').click();
    await picker.locator('[data-mode="freeForAll"]').click();
    await picker.locator('.picker__play').click();
    await expect(picker).toBeHidden();
    await page.waitForTimeout(3_000);
    const ffa = await page.evaluate(() => (window as unknown as { __tia: Tia }).__tia.getState());
    expect(ffa.mode).toBe('freeForAll');
    expect(ffa.match.phase).toBe('playing');
    await testInfo.attach(`todosContraTodos-${testInfo.project.name}`, { body: await page.screenshot(), contentType: 'image/png' });
    expect(errors).toEqual([]);
  });
});
