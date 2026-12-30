# This Is Argentina

RTS web ligero por facciones. Tomá la Casa Rosada. Sátira con cariño: ninguna facción tiene toda la razón.

**Estado:** M2 en curso. 1v1 contra la IA en Plaza de Mayo con las **5 facciones** jugables (vos y la IA), cada una con sus pasivas y sus 3 habilidades, producción con Influencia, puntos estratégicos, construcción y destrucción de edificios, mejoras de nivel, **tienda de mejoras**, efectos pixel art dibujados en Pixelwright, victoria y derrota con revancha.

## Cómo se gana

- **Derribá el Centro de Mando rival** (1200 HP, tiene torreta), o
- **Controlá la Casa Rosada 30 s** sin tropas rivales cerca (si la disputan, el contador se pausa; si la dejás vacía, vuelve a cero).
- La Influencia entra sola cada segundo, sube con cada punto estratégico tomado y con cada baja rival. Para subir de nivel necesitás la Influencia acumulada y **2 puntos estratégicos**.
- La IA tiene tres dificultades (Fácil, Normal, Difícil); se elige al empezar y en la pantalla final.
- **N2** mejora la unidad básica (+25% vida, +20% daño) y **N3** el tanque (+25% vida y daño), también para la IA.

## Tienda de mejoras

Con el botón **Mejoras** (o la tecla T) gastás Influencia en mejoras que duran toda la partida. La IA también compra (más en Difícil, poco en Fácil) y avisa cuando lo hace.

| Mejora | Por nivel | Niveles y precios | Pide |
| --- | --- | --- | --- |
| Ataque | +10% de daño | 120 · 240 · 400 | II: N1 · III: N2 |
| Blindaje | −8% de daño recibido | 120 · 240 · 400 | II: N1 · III: N2 |
| Recaudación | +2 de Influencia por segundo | 150 · 300 · 450 | II: N1 · III: N2 |
| Reclutamiento | +20% de velocidad de producción | 150 · 300 | II: N1 |
| Marcha | +10% de velocidad de tropas | 100 · 220 | II: N1 |
| Convocatoria | +5 de población máxima | 100 · 200 | II: N1 |

## Efectos

Los efectos principales son tiras pixel art dibujadas a mano en Pixelwright (arte propio del proyecto) y viven en `public/fx`: golpe, explosión, nube de polvo, columna de habilidad y destellos. Están en blanco y grises para teñirlos con el color de cada facción; `src/world/fxSpriteDefs.ts` dice el tamaño y la duración de cada frame. Las partículas de Phaser quedan como acento y se reducen con movimiento reducido.

## Facciones

Al abrir el juego elegís tu facción, el rival (o al azar) y la dificultad. Se recuerda la última elección.

| Facción | Juega a | Pasivas destacadas | Habilidades (N1 · N2 · N3) |
| --- | --- | --- | --- |
| Peronismo | Muchos y juntos | Militantes pegan más en grupo, cánticos que bajan el daño rival, la Unidad Básica cura | Movilización (5 militantes 20 s) · Lealtad (mitad de daño 8 s) · 20 de junio (refuerzo masivo y +30% daño) |
| Zurdos | Cortar al rival | Piqueteros en grupo, cócteles con daño en área, Centros Sociales que aceleran la producción | Sabotaje (apaga un edificio 10 s; si es la base, frena su producción) · Barricada (corta el paso 20 s) · Huelga General (frena la producción rival 15 s y lo hace más lento) |
| Liberales | Economía | Analistas que marcan al blanco (+25% daño recibido), Fondo de Inversión con más Influencia por segundo | Ajuste (todo 40% más barato 10 s) · Privatización (un edificio rival pelea para vos 5 s o le sacás Influencia) · Milagro Económico (+400 y doble ingreso 20 s) |
| Derecha | Lento y blindado | Infantería y tanques reciben menos daño, Bunker con torreta | Orden Cerrado (−40% daño recibido 10 s) · Fuego de Supresión (3 andanadas de artillería) · Operativo (5 tropas de élite 30 s) |
| K | Moral y apoyo | Militante de Red más fuerte cerca de sus edificios, Vocero que cura al pegar, auras de daño | Cadena Nacional (el rival recibe +25% de daño y va más lento 10 s) · Relato (+35% daño 10 s) · Movilización Total (refuerzo con +25% daño y velocidad) |

Las habilidades caen donde está tu selección (o tu ejército si no elegiste nada). La IA usa las suyas: las de combate cuando pelea y las de economía apenas están listas.

## Correr el proyecto

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # Vitest (lógica + HUD en jsdom)
npm run build      # tipos + build a dist/
npm run test:e2e   # Playwright en 360 px (touch) y 1440 px (mouse); necesita `npx playwright install chromium`
npm run font       # rehace la letra del juego (src/assets/fonts) desde los glifos de src/ui/pixel
```

## Controles

| Acción | PC | Móvil |
| --- | --- | --- |
| Mover cámara | Flechas, borde de la pantalla o botón del medio | Joystick (aparece donde apoyás el pulgar) o arrastrar el mapa |
| Zoom | Rueda, + y - | Pellizcar |
| Girar la plaza | Z y X | Girar dos dedos sobre el mapa, o las pestañas de los costados |
| Elegir tropas | Clic, caja, Shift+clic, doble clic (todas las del tipo) | Tocar, dos toques (todas las del tipo), mantener y arrastrar o botón Área |
| Quedarse con un tipo | Clic en el dibujo de la vereda | Tocar el dibujo de la vereda; otra vez, una sola tropa |
| Mover / atacar | Clic derecho (o clic con tropas elegidas) | Tocar el destino o el rival |
| Avanzar peleando | A y clic | Dos toques en el piso |
| Soltar la selección o cancelar | Esc | Un toque con dos dedos |
| Órdenes | M A D G P B R S | Atacar, Defender, A base y Detener a mano; el resto en Más |
| Habilidades | Q · W · E | Los tres botones de arriba del pulgar derecho |
| Producir y construir | U I O · J K L · C V N | Botón Producir |
| Tienda de mejoras | T | Botón Mejoras |
| Todo el ejército | Ctrl+A | Botón Todos |
| Grupos | Ctrl o Shift + 1..9, luego 1..9 | — |
| Centrar | Espacio | Botón Centrar |
| Saltar a un punto | Clic en el minimapa | Tocar el minimapa; arrastrar lo recorre de un barrido |
| Seguir tropas en un recuadro | F | Se abre solo cuando se van lejos |
| Para qué sirve un botón | Dejar el mouse encima | Mantenerlo apretado |
| Ocultar panel | H | Pestaña ⌄ |
| Pausa | Esc | Botón de pausa |
| Elegir facción | ← → y Enter | Tocarla y seguir con el botón grande |
| Revancha (pantalla final) | Enter | Botón Revancha |

### En el celular

En **Ajustes** (y en la pausa) se elige la fuerza de la vibración (suave, media, fuerte o apagada), si hay joystick, mano zurda (espeja los botones) y pantalla completa al empezar. Los gestos se enseñan solos, de a uno, la primera vez que sirven.

La vibración anda en Android. En iPhone solo con iOS 17.4 a 26.4 y para los toques: en 26.5 Apple cerró la única forma de hacerlo desde la web, y los ajustes lo dicen.

## Estructura (GDD §10)

```
src/
  core/        estado (store propio), acciones, eventos, progresión, haptics, rng, preferencias
  factions/    las 5 facciones como datos (unidades, paleta, habilidades, mezcla de la IA)
  abilities/   las 15 habilidades como funciones chicas sobre un host (testeables sin Phaser)
  units/       tipos, stats base por rol, pasivas y simulación de combate
  maps/        definición de mapas (Plaza de Mayo) y layout de bases y slots de construcción
  match/       reglas de partida: captura, objetivo, cola de producción, tienda, IA rival, habilidades en vivo, director
  world/       render isométrico, cámara RTS, unidades, puntos estratégicos, FX
  scenes/      boot (texturas procedurales) y batalla de prueba
  ui/          HUD en DOM (ui/hud), menús (ui/setup), dibujos (ui/pixel), estilos por pieza (ui/styles), teclado
  assets/      la letra del juego; el resto del arte sale del código
tools/         buildPixelFont.mjs, que arma la letra
tests/         Vitest + e2e/ con Playwright
.github/workflows/ci.yml   tipos, tests, build, E2E y deploy a GitHub Pages desde main
```

## Decisiones de M0

- **Phaser 3 + Vite + TypeScript.** Phaser ya trae escenas, input, cámara y partículas.
- **Store propio** en `src/core/store.ts` en lugar de Zustand/Redux: ~50 líneas, tipado, con `select`.
- **HUD en DOM, no en canvas.** Texto nítido, breakpoints con CSS, accesibilidad (aria, foco, tamaños ≥44 px, texto escalable) y animaciones baratas. Se comunica con el juego solo vía store + eventos.
- **Comandos centralizados** en `GameActions`: HUD, teclado y mundo mutan el juego por una sola puerta que además dispara haptics y FX.
- **Influencia:** el nivel usa la Influencia *acumulada* (`influenceTotal`), separada del saldo gastable, para que gastar no baje la barra.
- **Haptics** vía `navigator.vibrate` con prioridades: un toque nunca tapa un "te atacan la base". Tres fuerzas, y donde el navegador no deja vibrar los ajustes lo dicen (GDD §8.4).
- **Movimiento reducido:** si el sistema lo pide, se cortan sacudidas, papelitos ambientales y animaciones largas.
- Stats de unidades y la economía del demo (+20 oro / +50 influencia cada 2 s, arrancando con 2 puntos) son provisorios para poder ver N1–N3 en ~100 s.
