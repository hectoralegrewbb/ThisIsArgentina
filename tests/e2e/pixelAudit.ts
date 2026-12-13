import type { Page } from '@playwright/test';

/**
 * Regla del arte: busca dentro de `rootSelector` lo que rompe el pixel art
 * (esquinas redondas, sombras o fondos difuminados, degradés radiales o cónicos).
 * Devuelve una línea por elemento visible que la rompe.
 */
export function pixelOffenders(page: Page, rootSelector: string): Promise<string[]> {
  return page.evaluate((selector) => {
    const splitShadows = (value: string): string[] => value.split(/,(?![^(]*\))/).map((part) => part.trim());
    const blurOf = (shadow: string): number => {
      const lengths = shadow.replace(/rgba?\([^)]*\)/g, '').match(/-?[\d.]+px/g) ?? [];
      return lengths.length >= 3 ? Math.abs(parseFloat(lengths[2])) : 0;
    };
    const root = document.querySelector(selector);
    if (!root) return [`sin ${selector}`];
    const found: string[] = [];
    for (const el of [root, ...root.querySelectorAll('*')]) {
      if (!(el instanceof HTMLElement) || el.getClientRects().length === 0) continue;
      const style = getComputedStyle(el);
      if (style.visibility === 'hidden') continue;
      const name = `${el.tagName.toLowerCase()}.${[...el.classList].join('.')}`;
      const radii = [style.borderTopLeftRadius, style.borderTopRightRadius, style.borderBottomLeftRadius, style.borderBottomRightRadius];
      if (radii.some((r) => parseFloat(r) > 0)) found.push(`${name} redondo`);
      if (style.backdropFilter.includes('blur') || style.filter.includes('blur')) found.push(`${name} difuminado`);
      if (/radial-gradient|conic-gradient/.test(style.backgroundImage)) found.push(`${name} degradé suave`);
      for (const prop of ['boxShadow', 'textShadow'] as const) {
        const value = style[prop];
        if (value !== 'none' && splitShadows(value).some((s) => blurOf(s) > 0)) found.push(`${name} ${prop} difuminada`);
      }
    }
    return found;
  }, rootSelector);
}
