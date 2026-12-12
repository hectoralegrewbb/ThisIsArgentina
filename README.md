# This Is Argentina

RTS web ligero por facciones. Tomá la Casa Rosada. Sátira con cariño: ninguna facción tiene toda la razón.

**Estado:** M1 jugable: 1v1 contra la IA en Plaza de Mayo (Peronismo vs Derecha), producción con Influencia, puntos estratégicos, construcción y destrucción de edificios, victoria y derrota con revancha.

## Cómo se gana

- **Derribá el Centro de Mando rival** (1200 HP, tiene torreta), o
- **Controlá la Casa Rosada 30 s** sin tropas rivales cerca (si la disputan, el contador se pausa; si la dejás vacía, vuelve a cero).
- La Influencia entra sola cada segundo, sube con cada punto estratégico tomado y con cada baja rival. Para subir de nivel necesitás la Influencia acumulada y **2 puntos estratégicos**.
- La IA tiene tres dificultades (Fácil, Normal, Difícil); se elige en la pantalla final antes de la revancha.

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
| Mover cámara | Flechas / arrastrar | Joystick virtual o arrastrar |
| Zoom | Rueda | Pinch |
| Seleccionar | Clic, caja, Shift+clic, doble clic | Tocar, mantener y arrastrar |
| Mover / atacar | Clic derecho (o clic con tropas elegidas) | Tocar destino o enemigo |
| Órdenes | M A D G P B S | Panel de órdenes |
| Habilidades | Q · W · E | Carrusel de habilidades |
| Producir melee / ranged / tanque | U · I · O | Botón Producir → elegir |
| Construir estructura | C | Botón Producir → estructura |
| Todo el ejército | Ctrl+A | Botón Todos |
| Grupos | Ctrl o Shift + 1..9, luego 1..9 | — |
| Centrar en la base | Espacio | Botón Centrar |
| Ocultar panel | H | Botón ⌄ |
| Revancha (pantalla final) | Enter | Botón Revancha |
| Saltar a un punto | Clic en minimapa | Tocar minimapa |

## Estructura (GDD §10)

```
src/
  core/        estado (store propio), acciones, eventos, progresión, haptics, rng, preferencias
  factions/    las 5 facciones como datos (unidades, paleta, habilidades)
  units/       tipos y stats base por rol
  maps/        definición de mapas (Plaza de Mayo) y layout de bases y slots de construcción
  match/       reglas de partida: captura, objetivo, cola de producción, IA rival, director de la partida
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
