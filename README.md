# This Is Argentina

RTS web ligero por facciones. Tomá la Casa Rosada. Sátira con cariño: ninguna facción tiene toda la razón.

**Estado:** M0 (scaffold + HUD responsive). Ver el GDD v0.1 y el roadmap M0–M4.

## Correr el proyecto

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # Vitest (lógica + HUD en jsdom)
npm run build      # tipos + build a dist/
npm run test:e2e   # Playwright en 360 px (touch) y 1440 px (mouse); necesita `npx playwright install chromium`
```

## Controles

| Acción | PC | Móvil |
| --- | --- | --- |
| Mover cámara | WASD / flechas / arrastrar | Joystick virtual o arrastrar |
| Zoom | Rueda | Pinch |
| Seleccionar | Clic | Tocar |
| Habilidades | 1 · 2 · 3 | Carrusel de habilidades |
| Producir Militante | P | Botón ✊ |
| Centrar en la base | Espacio | Botón ⌖ |
| Ocultar panel | H | Botón ⌄ |
| Saltar a un punto | Clic en minimapa | Tocar minimapa |

## Estructura (GDD §10)

```
src/
  core/        estado (store propio), acciones, eventos, progresión, haptics, rng, preferencias
  factions/    las 5 facciones como datos (unidades, paleta, habilidades)
  units/       tipos y stats base por rol
  maps/        definición de mapas (Plaza de Mayo placeholder)
  world/       render isométrico, cámara RTS, unidades, puntos estratégicos, FX
  scenes/      boot (texturas procedurales) y batalla de prueba
  ui/          HUD en DOM, loader, teclado, estilos
  assets/      (vacío en M0: todo es procedural)
tests/         Vitest + e2e/ con Playwright
.github/workflows/ci.yml   tipos, tests, build, E2E y deploy a GitHub Pages desde main
```

## Decisiones de M0

- **Phaser 3 + Vite + TypeScript.** Phaser ya trae escenas, input, cámara y partículas.
- **Store propio** en `src/core/store.ts` en lugar de Zustand/Redux: ~50 líneas, tipado, con `select`.
- **HUD en DOM, no en canvas.** Texto nítido, breakpoints con CSS, accesibilidad (aria, foco, tamaños ≥44 px, texto escalable) y animaciones baratas. Se comunica con el juego solo vía store + eventos.
- **Comandos centralizados** en `GameActions`: HUD, teclado y mundo mutan el juego por una sola puerta que además dispara haptics y FX.
- **Influencia:** el nivel usa la Influencia *acumulada* (`influenceTotal`), separada del saldo gastable, para que gastar no baje la barra.
- **Haptics** vía `navigator.vibrate` con fallback silencioso (iOS y escritorio no vibran), desactivable desde la barra superior.
- **Movimiento reducido:** si el sistema lo pide, se cortan sacudidas, papelitos ambientales y animaciones largas.
- Stats de unidades y la economía del demo (+20 oro / +50 influencia cada 2 s, arrancando con 2 puntos) son provisorios para poder ver N1–N3 en ~100 s.
