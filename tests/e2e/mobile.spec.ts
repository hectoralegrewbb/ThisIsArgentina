import { expect, test, type CDPSession, type Page } from '@playwright/test';

/**
 * Jugar con los dedos de verdad: toques por CDP (joystick, girar, doble toque, mantener apretado),
 * cuánta plaza queda a la vista y los globos que salen de quien habla.
 */
interface Tia {
  getState(): { viewQuarter: number; shopOpen: boolean; selection: Array<{ status: string }>; hudCollapsed: boolean };
  view(): { col: number; row: number };
  chapter(id: string): void;
  worldDrawn(): boolean;
}
type Point = { x: number; y: number };

const tia = <T>(page: Page, read: (game: Tia) => T): Promise<T> => page.evaluate(`(${read.toString()})(window.__tia)`) as Promise<T>;

async function start(page: Page, preferences?: object): Promise<void> {
  if (preferences) await page.addInitScript((saved) => localStorage.setItem('tia.preferences', saved), JSON.stringify(preferences));
  await page.goto('./');
  await expect(page.locator('#loader')).toBeHidden({ timeout: 15_000 });
}

async function play(page: Page): Promise<void> {
  for (const button of ['.picker__start', '.picker__next', '.picker__next', '.picker__play']) await page.locator(button).tap();
  await expect(page.locator('.picker')).toBeHidden();
}

/** Manda los dedos que se le pasan (vacío: se levantan todos). */
const touch = (client: CDPSession, type: 'touchStart' | 'touchMove' | 'touchEnd', points: Point[]) =>
  client.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((point, id) => ({ ...point, id })) });

const middle = async (page: Page, selector: string): Promise<Point> => {
  const box = (await page.locator(selector).first().boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

/** Qué parte de la pantalla tapa el HUD, contando puntos cada 4 px. */
const covered = (page: Page): Promise<number> =>
  page.evaluate(() => {
    const solid = '.resourceBar > *, .matchBar, .goal__cloth, .minimap__canvas, .hud__pad .plate, .joystick__base, .unitPanel__body, .commandCard .order:not(.order--extra), .turnEdge__face';
    const boxes = [...document.querySelectorAll<HTMLElement>(solid)].filter((el) => el.getClientRects().length).map((el) => el.getBoundingClientRect());
    let hit = 0;
    let all = 0;
    for (let y = 2; y < window.innerHeight; y += 4)
      for (let x = 2; x < window.innerWidth; x += 4) {
        all += 1;
        if (boxes.some((box) => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom)) hit += 1;
      }
    return hit / all;
  });

test.describe('con los dedos', () => {
  test.beforeEach(({ isMobile }) => test.skip(!isMobile, 'solo en táctil'));

  test('la plaza manda: el HUD tapa menos de un tercio, y menos de la mitad con tropas elegidas', async ({ page }) => {
    await start(page);
    await play(page);
    expect(await covered(page)).toBeLessThan(0.33);
    await page.locator('#hud .action--all').tap();
    await expect(page.locator('#hud .commandCard')).toBeVisible();
    expect(await covered(page)).toBeLessThan(0.48);
  });

  test('el joystick aparece donde apoya el pulgar y mueve la cámara hasta que se suelta', async ({ page }) => {
    await start(page);
    await play(page);
    const client = await page.context().newCDPSession(page);
    const zone = (await page.locator('.joystick').boundingBox())!;
    const thumb = { x: zone.x + zone.width * 0.62, y: zone.y + zone.height * 0.4 };
    const before = await tia(page, (game) => game.view());
    await touch(client, 'touchStart', [thumb]);
    await expect(page.locator('.joystick')).toHaveClass(/is-active/);
    const base = await middle(page, '.joystick__base');
    expect(Math.hypot(base.x - thumb.x, base.y - thumb.y)).toBeLessThan(8);
    await touch(client, 'touchMove', [{ x: thumb.x + 60, y: thumb.y }]);
    await expect.poll(async () => Math.abs((await tia(page, (game) => game.view())).col - before.col)).toBeGreaterThan(1);
    await touch(client, 'touchEnd', []);
    await expect(page.locator('.joystick')).not.toHaveClass(/is-active/);
  });

  test('girar dos dedos sobre el mapa gira la plaza; un toque de dos dedos suelta la selección', async ({ page }) => {
    await start(page);
    await play(page);
    const client = await page.context().newCDPSession(page);
    const center = { x: 180, y: 330 };
    const pair = (angle: number): Point[] => [0, Math.PI].map((side) => ({ x: center.x + Math.cos(angle + side) * 70, y: center.y + Math.sin(angle + side) * 70 }));
    await touch(client, 'touchStart', [pair(0)[0]]);
    await touch(client, 'touchStart', pair(0));
    for (let i = 1; i <= 12; i += 1) {
      await touch(client, 'touchMove', pair((i / 12) * 0.8));
      await page.waitForTimeout(16);
    }
    await touch(client, 'touchEnd', []);
    await expect.poll(() => tia(page, (game) => game.getState().viewQuarter)).toBe(1);
    await page.waitForTimeout(800);

    await page.locator('#hud .action--all').tap();
    await expect(page.locator('#hud .unitPanel')).toBeVisible();
    await touch(client, 'touchStart', [pair(0)[0]]);
    await touch(client, 'touchStart', pair(0));
    await touch(client, 'touchEnd', []);
    await expect(page.locator('#hud .unitPanel')).toBeHidden();
  });

  test('dos toques en el piso mandan a avanzar peleando', async ({ page }) => {
    await start(page);
    await play(page);
    await page.locator('#hud .action--all').tap();
    const orders = await page.evaluateHandle(() => {
      const seen: string[] = [];
      new MutationObserver(() => document.querySelectorAll('.order.is-confirmed').forEach((el) => seen.push(el.getAttribute('data-order') ?? ''))).observe(document.querySelector('.commandCard')!, { subtree: true, attributes: true });
      return seen;
    });
    const client = await page.context().newCDPSession(page);
    const ground = { x: 250, y: 330 };
    // Sin esperar la respuesta de cada uno: lo que cuenta es cuándo cae el dedo, no cuánto tarda el cuadro.
    await Promise.all([touch(client, 'touchStart', [ground]), touch(client, 'touchEnd', []), touch(client, 'touchStart', [ground]), touch(client, 'touchEnd', [])]);
    await expect.poll(() => orders.evaluate((seen) => seen.at(-1))).toBe('attack');
  });

  test('mantener apretado un botón explica para qué sirve, sin apretarlo', async ({ page }) => {
    await start(page);
    await play(page);
    const client = await page.context().newCDPSession(page);
    await touch(client, 'touchStart', [await middle(page, '#hud .action--shop')]);
    const tip = page.locator('.tooltip');
    await expect(tip).toBeVisible();
    await expect(tip).toContainText('Mejoras que duran toda la partida');
    await touch(client, 'touchEnd', []);
    await expect(tip).toBeHidden();
    await page.waitForTimeout(300);
    expect(await tia(page, (game) => game.getState().shopOpen)).toBe(false);
    await page.locator('#hud .action--shop').tap();
    await expect(page.locator('.shop')).toBeVisible();
  });

  test('mano zurda: los botones pasan a la izquierda; sin joystick, su lugar es mapa', async ({ page }) => {
    await start(page, { haptics: true, reducedMotion: false, sfxVolume: 0, musicVolume: 0, leftHanded: true });
    await play(page);
    const pad = (await page.locator('.hud__pad').boundingBox())!;
    const stick = (await page.locator('.joystick').boundingBox())!;
    expect(pad.x).toBeLessThan(12);
    expect(stick.x).toBeGreaterThanOrEqual(pad.x + pad.width - 1);
    // Se cambia en la pausa y vale en el acto.
    await page.locator('#hud .iconButton--pause').tap();
    await page.locator('.pauseOption--joystick').tap();
    await expect(page.locator('.pauseOption--joystick')).toContainText('No');
    await page.locator('.pauseOption--leftHanded').tap();
    await page.locator('.pauseOption--resume').tap();
    await expect(page.locator('.joystick')).toBeHidden();
    const moved = (await page.locator('.hud__pad').boundingBox())!;
    expect(moved.x + moved.width).toBeGreaterThan(345);
  });

  test('al empezar pasa a pantalla completa y en Ajustes se apaga en el acto', async ({ page }) => {
    const full = () => page.evaluate(() => Boolean(document.fullscreenElement));
    await start(page, { fullscreen: true });
    expect(await full()).toBe(false);
    await play(page);
    await expect.poll(full).toBe(true);
    await page.locator('#hud .iconButton--pause').tap();
    await page.locator('.pauseOption--setup').tap();
    await page.locator('.picker__settings').tap();
    await page.locator('.settings__toggle--fullscreen').tap();
    await expect.poll(full).toBe(false);
    await expect(page.locator('.settings__toggle--fullscreen')).toHaveAttribute('aria-pressed', 'false');
  });

  test('con la tele abierta el aviso sigue cruzando de lado a lado, sin pisarla', async ({ page }) => {
    await start(page);
    await play(page);
    const news = page.locator('.toast');
    await expect(news).toBeVisible();
    await page.locator('#hud .action--all').tap();
    await page.keyboard.press('f');
    await expect(page.locator('.pip')).toBeVisible();
    await page.locator('.pip').evaluate((el) => Promise.all(el.getAnimations().map((animation) => animation.finished)));
    const strip = (await news.first().boundingBox())!;
    const tv = (await page.locator('.pip').boundingBox())!;
    expect(strip.width).toBe(360);
    expect(strip.y + strip.height).toBeLessThanOrEqual(tv.y);
  });

  test('un menú que tapa la plaza no la sigue dibujando; la portada sí', async ({ page }) => {
    await start(page);
    const drawn = () => tia(page, (game) => game.worldDrawn());
    await expect.poll(drawn).toBe(true);
    await page.locator('.picker__settings').tap();
    await expect.poll(drawn).toBe(false);
    await page.locator('.picker__back').tap();
    await expect.poll(drawn).toBe(true);
    await page.locator('.picker__story').tap();
    await expect(page.locator('.story')).toBeVisible();
    await expect.poll(drawn).toBe(false);
    await page.locator('.story__back').tap();
    await expect.poll(drawn).toBe(true);
  });

  test('acostado entra todo: nada se pisa y los botones siguen grandes', async ({ page }) => {
    await start(page);
    for (const size of [{ width: 844, height: 390 }, { width: 740, height: 360 }]) {
      await page.setViewportSize(size);
      if (await page.locator('.picker').isVisible()) await play(page);
      await page.locator('#hud .action--all').tap();
      await expect(page.locator('#hud .commandCard')).toBeVisible();
      const report = await page.evaluate(() => {
        const names = ['.resourceBar > .iconButton', '.matchBar', '.goal__cloth', '.minimap__canvas', '.hud__pad', '.joystick', '.unitPanel__body', '.commandCard'];
        const boxes = names.map((name) => ({ name, box: document.querySelector(name)!.getBoundingClientRect() }));
        const clash = boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => a.box.left < b.box.right - 1 && b.box.left < a.box.right - 1 && a.box.top < b.box.bottom - 1 && b.box.top < a.box.bottom - 1).map((b) => `${a.name} con ${b.name}`));
        const small = [...document.querySelectorAll<HTMLElement>('#hud button')].filter((el) => el.offsetParent !== null).map((el) => el.getBoundingClientRect()).filter((box) => box.width < 44 || box.height < 44 || box.right > window.innerWidth + 1 || box.bottom > window.innerHeight + 1).length;
        return { clash, small };
      });
      expect(report, `${size.width}×${size.height}`).toEqual({ clash: [], small: 0 });
      await page.locator('#hud .unitPanel__close').tap();
    }
  });

  test('el globo sale de la cabeza de quien habla y no de un cuadro fijo', async ({ page }) => {
    await start(page);
    await page.locator('.picker__settings').tap();
    await tia(page, (game) => game.chapter('dic1'));
    const bubble = page.locator('.storyBubble');
    await expect(bubble).toBeVisible({ timeout: 8_000 });
    await expect(bubble).toHaveAttribute('data-place', 'anchored');
    await expect(bubble.locator('.storyBubble__speaker')).toHaveText('Rulo');
    const before = (await bubble.boundingBox())!;
    // Se mueve la cámara y el globo se va con el personaje.
    const client = await page.context().newCDPSession(page);
    await touch(client, 'touchStart', [{ x: 200, y: 520 }]);
    for (let i = 1; i <= 8; i += 1) await touch(client, 'touchMove', [{ x: 200, y: 520 + i * 8 }]);
    await touch(client, 'touchEnd', []);
    await expect.poll(async () => (await bubble.boundingBox())!.y - before.y).toBeGreaterThan(20);
  });
});
