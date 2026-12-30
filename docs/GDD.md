# This Is Argentina · GDD vivo

Documento de diseño del juego, versionado en la repo. La v0.1 original es la de Hector; acá queda resumida para tener a mano lo que guía el código, y cada actualización grande suma su sección abajo.

## 1. Resumen (v0.1)

- **Género:** RTS ligero, partidas de 8 a 15 minutos, 1v1 contra la IA (fase 1), escaramuzas 1v1 y 2v2 (fase 2).
- **Plataforma:** web, full responsive de 360 px a 1440 px o más. PC con mouse y teclado, móvil táctil (joystick virtual, pinch).
- **Cámara:** isométrica 2.5D en pixel art.
- **Objetivo:** tomar la Casa Rosada. Se gana derribando el Centro de Mando rival (1200 HP) o sosteniendo el objetivo del mapa 30 s.
- **Tono:** sátira estructural con cariño, sin ataques personales. Líderes, unidades e historia usan nombres paródicos, sin nombres ni caras reales: "no queremos ofender a nadie".
- **Sensación buscada:** diseño agradable, ameno y disfrutable; sensaciones positivas, retención, efectos, haptics y full responsive siempre.

## 2. Facciones (v0.1)

| Facción | Colores | Cuerpo a cuerpo | Distancia | Blindado | Estructura |
| --- | --- | --- | --- | --- | --- |
| Peronismo | rojo, blanco, amarillo | Militante de Base | Agitador de Tribuna | Colectivo Blindado | Unidad Básica |
| Zurdos | violeta, negro, rojo | Piquetero | Militante de Organización | Camión de Logística Blindado | Centro Social |
| Liberales | verde, blanco, azul | Seguridad Privada | Analista de Mercado | Tanque de Inversión | Fondo de Inversión |
| Derecha | azul, blanco, dorado | Infantería de Línea | Francotirador de Elite | Tanque de Asalto | Bunker |
| K | celeste, blanco, amarillo | Militante de Red | Vocero | Móvil de Comunicaciones | Centro de Comunicación |

Cada facción tiene 3 habilidades (N1, N2, N3), 3 edificios de lore y 3 líderes paródicos.

## 3. Progresión y economía (v0.1)

- Recurso único: **Influencia**. Entra sola, sube con puntos estratégicos y bajas rivales.
- Niveles por Influencia **acumulada** y banderas tomadas: N1 500 y 1 bandera, N2 1200 y 2 banderas, N3 2500 y 2 banderas. (Antes N1 pedía 2 banderas: con 4 en el mapa el rival podía dejarte sin habilidades toda la partida.)
- Costos base: cuerpo a cuerpo 50, distancia 60, blindado 150, estructura 100.
- Fórmula de balance: **Eficiencia ≈ (DPS × HP) / (Costo^0.7 × Tiempo^0.3)**.
- Triángulo de roles: cuerpo a cuerpo le gana a distancia, distancia al blindado, blindado al cuerpo a cuerpo (+30%).

## 4. Mapas (v0.1 y M2)

Plaza de Mayo, 9 de Julio, Casa Rosada por dentro, Monumento a la Bandera, Córdoba y el bonus Banco Central. Cada mapa: puntos de spawn, cuellos de botella, cobertura, objetivo y props.

## 5. Hitos

M0 repo, CI y HUD · M1 una facción, un mapa, IA básica · M2 cinco facciones, mapas, líderes, historia, sonido · **M3 cámara y unidades nuevas (esta sección)** · M4 multijugador y ranking.

---

## 6. Actualización M3 (diciembre 2026): cámara, vista doble, rotación y 3 unidades por facción

Pedido de Hector, 12 de diciembre de 2026. Cuatro frentes:

### 6.1 Zoom suave y mapa siempre a la vista

**Problema:** el zoom salta por pasos y se puede arrastrar la cámara hasta perder el mapa.

**Diseño:**

- El zoom se interpola con una curva exponencial que no depende de los cuadros por segundo (llega al 90% en unos 180 ms). Siempre termina en un zoom entero para que el pixel art no se deforme.
- La rueda acerca **hacia el puntero**, no hacia el centro: lo que señalás queda debajo del mouse. Teclas `+` y `-` hacen lo mismo hacia el centro.
- La inercia del arrastre también es independiente de los cuadros por segundo.
- **Límites:** el centro de la cámara no puede salir del rombo del mapa más un margen de 1,5 casillas. Si un arrastre o la inercia lo pasan, la cámara vuelve con un resorte suave, sin golpe seco.
- El zoom más lejano es el que muestra el mapa entero en la pantalla, así nunca queda chiquito en un rincón.

### 6.2 Seguir tropas lejanas: recuadro de seguimiento

**Opciones evaluadas:** pantalla dividida en dos o un recuadro chico (picture in picture).

**Elegido: el recuadro.** En un celular vertical de 360 px, partir la pantalla deja dos franjas de unos 300 px donde no se distingue nada y el HUD tapa la mitad de cada una. El recuadro ocupa cerca de un tercio del ancho, se ubica donde no tapa el HUD, y en PC crece. Es el mismo gesto en las dos plataformas.

**Cómo funciona:**

- Cuando mandás tropas a un destino fuera de la pantalla, se abre solo un recuadro que las sigue (con un aviso corto y una vibración suave).
- El recuadro muestra el grupo en movimiento y su vida; se cierra solo cuando llegan y se quedan quietas unos segundos, o con su botón ✕.
- **Tocar el recuadro intercambia las vistas:** la cámara principal salta a las tropas y el recuadro pasa a mostrar el lugar donde estabas. Así se trabaja en dos partes del mapa a la vez, ida y vuelta con un toque.
- Botón 📌 para fijarlo y que no se cierre solo. Tecla `F` abre, intercambia o cierra.
- Si las tropas seguidas mueren, el recuadro muestra un aviso y se cierra.

### 6.3 Rotar el mundo

**Diseño:**

- Cuatro orientaciones, de a 90°. Una pestaña grande ⟲ / ⟳ pegada a cada lateral de la pantalla, a media altura (a mano del pulgar y visible aunque el panel esté oculto), y teclas `Z` y `X`.
- **Giro de maqueta (estilo Fez):** el mundo se congela y gira 90° sobre su eje vertical alrededor del punto que mira la cámara, como quien gira un diorama sobre la mesa. El piso gira entero y aplastado igual que se ve en isométrico, así que el rombo conserva su forma; edificios, árboles y tropas siguen parados y recorren su órbita. A los 45° el arte pasa a la orientación nueva y el giro termina con un leve rebote (unos 640 ms, con un pequeño impulso al arrancar y la cámara que se aleja apenas en el medio). La pestaña tocada se aplasta y rebota, suena un barrido y vibra una vez. Con movimiento reducido es un fundido corto.
- La simulación no cambia: solo cambia cómo se dibuja. Unidades, edificios, efectos, selección, órdenes y el minimapa giran juntos, y la cámara queda mirando el mismo punto del mapa.
- Los edificios de las manzanas y los monumentos se ven desde el otro lado (espejados) en las orientaciones de 90° y 270°, igual que en los isométricos clásicos.

### 6.4 Tres unidades nuevas por facción

Cada facción suma **una tropa terrestre, una de distancia y un blindado**. Se mantiene el triángulo de roles (la tropa terrestre es cuerpo a cuerpo, la de distancia es distancia, el blindado es blindado), pero cada una hace algo que la facción no tenía.

**Cuándo se abren:** la tropa terrestre y la de distancia con **N1**, el blindado nuevo con **N2**. Así cada subida de nivel trae algo nuevo para probar. En la bandeja de producción aparecen con candado y dicen en qué nivel se abren. Teclas: `J` tropa terrestre, `K` distancia, `L` blindado.

#### Peronismo: organización y aguante

| Unidad | Rol | Vida | Daño | Rango | Vel. | Costo | Tiempo | Pasiva |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Camionero del Gremio | terrestre | 200 | 15 | 1 | 0,95 | 90 | 12 | Pecho grande: recibe 20% menos de daño y frena al que golpea |
| Murguero del Bombo | distancia | 80 | 10 | 3,5 | 1 | 70 | 11 | El bombo arenga: +15% de daño a los aliados cerca |
| Ambulancia de la Obra Social | blindado | 380 | 10 | 3 | 0,9 | 160 | 24 | Cada vez que actúa cura 14 de vida al aliado más golpeado |

Lore: la columna sindical abre paso, la murga marca el ritmo y la obra social levanta a los caídos.

#### Zurdos: velocidad y fábrica recuperada

| Unidad | Rol | Vida | Daño | Rango | Vel. | Costo | Tiempo | Pasiva |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Estudiante de la Toma | terrestre | 105 | 10 | 1 | 1,45 | 45 | 7 | Barata y rápida; donde pega, frena al rival |
| Hondero del Barrio | distancia | 65 | 15 | 5,5 | 1,05 | 70 | 11 | La gomera que más lejos tira de la facción |
| Topadora de la Fábrica Recuperada | blindado | 520 | 32 | 1,5 | 0,55 | 175 | 28 | Embiste: daño en área alrededor del golpe y blindaje |

Lore: la facultad tomada se mueve rápido, el barrio tira desde lejos y la fábrica que volvió a funcionar pone la topadora.

#### Liberales: el mercado llega primero

| Unidad | Rol | Vida | Daño | Rango | Vel. | Costo | Tiempo | Pasiva |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Repartidor de App | terrestre | 85 | 10 | 1 | 1,75 | 40 | 6 | La tropa más rápida del juego y la más barata |
| Consultor Externo | distancia | 60 | 24 | 5 | 0,9 | 95 | 13 | Recorte de presupuesto: frena a los rivales alrededor del blanco |
| 4x4 Blindada de Country | blindado | 340 | 26 | 3 | 1,25 | 150 | 20 | Rápida y blindada: recibe 15% menos de daño |

Lore: la economía de plataformas, el informe que cobra caro y la camioneta del barrio cerrado.

#### Derecha: orden y escolta

| Unidad | Rol | Vida | Daño | Rango | Vel. | Costo | Tiempo | Pasiva |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Grupo Antidisturbios | terrestre | 210 | 9 | 1 | 0,9 | 75 | 11 | Escudo de línea: recibe 35% menos de daño |
| Artillero de Mortero | distancia | 60 | 20 | 7 | 0,7 | 100 | 15 | Fuego indirecto con daño en área, el de más alcance del juego |
| Blindado de Escolta | blindado | 480 | 20 | 3 | 0,75 | 165 | 26 | Escolta: los aliados cerca reciben 12% menos de daño |

Lore: la línea de escudos, el mortero que respalda desde atrás y el blindado que cuida la columna.

#### K: la transmisión no para

| Unidad | Rol | Vida | Daño | Rango | Vel. | Costo | Tiempo | Pasiva |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Joven de la Agrupación | terrestre | 115 | 12 | 1 | 1,35 | 50 | 8 | En barra pega más: +7% de daño por aliado cerca |
| Tuitero de Guardia | distancia | 65 | 12 | 5 | 1 | 65 | 10 | Tendencia: los rivales alrededor del blanco reciben 15% más de daño 4 s |
| Pantalla Gigante Móvil | blindado | 420 | 20 | 3 | 0,8 | 160 | 24 | La transmisión contagia: aliados cerca 20% más rápidos |

Lore: la juventud militante, la guardia en redes y el acto transmitido en pantalla grande.

#### Balance

- Con la fórmula de eficiencia, cada unidad nueva queda entre 0,6 y 1,5 veces el promedio de su rol, contando sus pasivas (el blindaje suma vida efectiva; curas, auras y debuffs suman como daño de apoyo; velocidad y alcance pesan poco). Un test lo verifica.
- Las unidades de apoyo (Murguero, Ambulancia, Tuitero, Pantalla) pegan poco solas y rinden en grupo, para premiar armar ejércitos mixtos.
- La IA también las produce, según la mezcla de cada facción y su nivel.

#### Arte

Pixel art por código, como el resto: cada persona nueva tiene su prop (bombo, gomera, mochila de reparto, notebook, escudo largo, mortero, celular) y algunas siluetas fijas (el camionero siempre es grandote). Cada blindado nuevo tiene su vehículo propio (ambulancia, topadora, 4x4, blindado de escolta, camión con pantalla), con disparo y efecto de impacto acordes.

### 6.5 Ficha de edificio

- Tocar un edificio sin tropas elegidas lo elige y el panel de selección muestra su ficha: vida, estado (en pie, en obra con su %, bajo ataque, reparándose), **para qué sirve** en una frase, **lo que aporta** mientras está en pie (Influencia por segundo, cura, producción, recarga, torreta) y **qué podés hacer**.
- Tu Centro de Mando trae los botones **Producir** y **Mejoras**. Un edificio golpeado explica cómo repararlo; uno rival, cómo atacarlo. Con tropas elegidas, tocar un edificio rival lo sigue atacando y uno propio golpeado lo sigue reparando.

### 6.6 Vehículos: golpe fuerte y lento

Los vehículos se sentían imposibles de frenar. Ahora pegan más fuerte por disparo pero tardan más entre disparos, así hay tiempo para reaccionar y rodearlos.

| | Antes | Ahora |
|---|---|---|
| Daño base por disparo | 30 | 44 (×1,45) |
| Segundos entre disparos | 1,8 | 3,0 |
| Daño por segundo base | 16,7 | 14,7 (−13%) |

- Todos los vehículos de las cinco facciones suben su daño ×1,45 (redondeado): Tanque de Asalto 58, Blindado de Escolta 29, Camión de Logística 44, Topadora 46, Colectivo Blindado 51, Ambulancia 15 (cura 20 por acción), Móvil de Comunicaciones 26, Pantalla Gigante 29, Tanque de Inversión 58, 4x4 Blindada 38.
- Como todos los vehículos cambian igual, la eficiencia (DPS × HP) / (Costo^0,7 × Tiempo^0,3) baja 13% para el rol entero y la relación entre ellos no cambia (siguen entre 0,6 y 1,5 del promedio del rol).
- La vida no cambia: el tanque sigue siendo el que aguanta, pero ya no gana solo una pelea pareja contra cuerpo a cuerpo, que le hace +30% por el triángulo de roles.


### 6.7 Mapas un 20% más grandes

- Los seis mapas pasan de 24×24 a 29×29 casillas. Se siguen escribiendo en 24×24 y el juego los agranda al cargarlos: calles, plazas, manzanas, puntos y bases van a su lugar proporcional, con el mismo redondeo en filas y columnas para que el mapa siga siendo espejo sobre la diagonal.
- El espacio extra queda entre las bases y el objetivo, que es donde aparecen los recolectables. Las partidas siguen en la franja de 8 a 15 minutos; si se alargan de más, el próximo ajuste es bajar la escala a 1,15.

### 6.8 Recolectables (al estilo de las reliquias)

En el medio del mapa aparecen cosas que cualquier bando quiere llevarse a su base. Una tropa **a pie** (cuerpo a cuerpo o distancia; los vehículos no) lo levanta al pasar por encima y vuelve sola a su base caminando 20% más lento. Si la voltean en el camino, queda tirado y lo levanta el primero que llegue. Al entrar en su base se entrega y paga.

| Recolectable | Qué da al llegar a la base |
|---|---|
| 🌭 Puesto de choripanes | +100 de Influencia y todas tus tropas recuperan 40% de vida |
| 💼 Maletín con sobornos | +300 de Influencia en el acto |
| 👴 Plata de los jubilados | +150 de Influencia y producís 30% más rápido por 60 s |
| 📰 Periodistas ensobrados | +100 de Influencia y tus tropas pegan 15% más por 45 s |

- **Cuándo y dónde:** el primero aparece a los 40 s y después uno cada 45 s, con dos como máximo en el mapa (tirados o en viaje). Salen en casillas libres casi a la misma distancia de las dos bases y a 7 o más de cada una, así nadie arranca con ventaja. Nunca salen dos iguales seguidos.
- **La IA** manda a su tropa a pie más cercana (hasta 14 casillas) a buscar cada uno, y quien lo levanta vuelve a su base. Se puede cortarle el paso y quedárselo.
- **Cómo se ve:** cada uno tiene su ícono pixel art que flota con un brillo dorado y sombra; cuando alguien lo lleva, viaja sobre su cabeza. En el minimapa es un rombo dorado (con borde blanco si va cargado). Aparecer, levantarlo y entregarlo avisan con un cartel, vibración y sonido; al entregarlo saltan chispas en la base y sube la Influencia.

### 6.9 Modos de varios bandos

En el modo libre, el paso del mapa suma una fila **Modo**: 1 vs 1 (el de siempre), 1 vs 2, 1 vs 3, 2 vs 2 y todos contra todos. El modo historia sigue siempre mano a mano.

| Modo | Asientos | Bandos |
|---|---|---|
| 1 vs 1 | vos, rival | cada uno por su lado |
| 1 vs 2 | vos, dos rivales | ellos dos juntos |
| 1 vs 3 | vos, tres rivales | ellos tres juntos |
| 2 vs 2 | vos y un aliado, dos rivales | dos contra dos |
| Todos contra todos | cuatro | cada uno por su lado |

- **Mapa**: con más de dos bandos se juega la versión grande del mismo mapa (×1,5, 36×36 casillas), con una base en cada esquina y de 8 a 10 banderas (antes 4). Las banderas nuevas van en espejo y entre bases vecinas, para que ninguna esquina arranque con ventaja (`src/maps/crowded.ts`).
- **Facciones**: elegís la tuya y un rival; los bots extra salen al azar sin repetir color mientras alcancen las cinco (`src/core/seats.ts`).
- **Bandos** (`src/core/teams.ts`, clase `Alliances`): el combate, la captura, las habilidades y los recolectables preguntan "¿es hostil?" en lugar de "¿es el otro color?". Las tropas de tu aliado no te pegan y suman para tomar una bandera.
- **Banderas**: el que la tiene la recupera; un rival primero la neutraliza y después la llena. Si hay dos bandos rivales encima, nadie avanza. La Casa Rosada cuenta para tu lado aunque la sostenga tu aliado.
- **IA**: cada bot tiene su propia IA. Primero cuida su base; si está tranquila y a su aliado (vos incluido) lo aprietan dos o más, manda hasta el 60% de su gente a ayudar. Apunta a la base rival más cercana y, si alguien le pega, se la agarra con ese (`src/match/rivalry.ts`). Así en todos contra todos los bots se pelean entre ellos y no solo con vos.
- **Fin**: si cae tu Centro de Mando, perdés. Si cae el de un bot, ese bando se rinde (sus tropas se retiran y sus obras se desarman). Ganás cuando no queda ningún rival en pie, o tomando la Casa Rosada.
- **Lectura**: anillo verde lo tuyo, celeste tu aliado, rojo los rivales. En el minimapa tu aliado va celeste y, con varios rivales, cada uno con el color de su facción. La barra de arriba muestra "Rivales" con el promedio de sus bases.
- **Economía del aliado**: juega con la economía pareja; los rivales usan la de la dificultad elegida.

### 6.10 Caricaturas de los líderes y música del menú

**Líderes.** Cada uno de los 15 líderes del modo libre tiene una caricatura pixel art dibujada por código (`src/world/pixel/leaderLooks.ts`, `leaderHead.ts`, `leaderProps.ts`, `leaderArt.ts`). Criterio aprobado por Hector:

- **Rasgos marca:** se exagera lo que todos asocian con la figura (peinado, bigote, barba, patillas, anteojos, banda presidencial). Nunca se copia una cara real y el nombre sigue siendo paródico.
- **Objeto y gesto:** cada uno lleva un objeto típico (volante de camión, megáfono, cartel del 4%, micrófono, birome, planilla, bastón, linterna, handy, motosierra, globo amarillo, tablet con el Excel, habano) y una pose (brazos en alto, saludo, puño, dedo arriba, sosteniendo, al costado).
- **Proporciones de juego:** lienzo de 32×40, cabeza grande (radio 8) y cuerpo chico, ropa en la paleta de su facción salvo uniformes y trajes que lo identifican.

Se ven en el paso "Elegí tu líder": grande en la ficha (con un respiro suave y un salto al cambiar) y chico en cada tarjeta. Un test exige que cada líder tenga su caricatura, que todas sean distintas y que cada una tenga un rasgo marca.

**Música del menú.** El menú de inicio y la elección de partida suenan con "Boleta de Pixel" (versión B, murga 8-bit) en loop (`public/music/boletaDePixel.mp3`, `src/audio/menuTrack.ts`). Sale por el bus de música, así que respeta el volumen de música de Ajustes; entra con un fundido de 1,2 s y se apaga con otro fundido al empezar la partida, donde vuelve el tema chiptune de la facción.

**Efectos grabados.** Los 20 efectos que más suenan (golpes, disparos, caídas, explosiones, derrumbes, agua, Influencia, recolectables, curación, banderas, subir de nivel y los botones y órdenes) son grabaciones 8-bit de SunoBoard en `public/sfx/<id>.mp3`, recortadas y niveladas a -16 dBFS. `src/audio/sampleDefs.ts` fija cuánto pesa cada una en la mezcla (lo frecuente bajito, lo raro grande) y `src/audio/sampleBank.ts` las carga después del primer gesto. El jitter de cada receta se vuelve variación de tono. Si un archivo falta o no carga, suena la receta por código de `sfxRecipes.ts`. Levantar o entregar un recolectable propio tiene sonido propio (`relicPickup`), y las explosiones de proyectiles y artillería ahora suenan (`WorldFx.boom`). Las obras, la reparación, el giro, los avisos y los jingles de ganar y perder siguen por código.

### 6.11 Edificios con personalidad

Cada edificio de facción y cada Centro de Mando tiene su diseño propio, inspirado en la arquitectura porteña (casa chorizo, PH, edificio de departamentos, fábrica recuperada, ministerio con columnas, canal de tele), sin copiar referencias. Se dibujan por código en `src/world/pixel/structures`, uno por facción, con piezas comunes en `facadeKit.ts` (rejas, persianas, toldos a rayas, tanques de agua, aires, ropa tendida, parrillas, grafitis, banderines).

- La huella no cambia (Centro de Mando 2×2, edificios 1×1): colisiones y selección siguen igual.
- Sin letras en las fachadas: el arte se espeja al girar la vista, así que los carteles son pictogramas.
- Dos cuadros en calma: bandera que flamea, humo de olla o parrilla, luces que titilan, pantallas LED.
- Tres estados de daño dibujados en píxeles (bien, golpeado con grietas y vidrios rotos, por caerse con hollín, silueta mordida y escombro).
- Al terminar la obra o cambiar de dueño da un saltito de a píxel; al caer se hunde de a píxel. Nada de escalas libres.

### 6.12 Balance entre facciones (13 dic 2026)

Medido con `tests/factionBalance.test.ts`: ejércitos espejo de igual costo (solo melee, solo distancia, solo vehículos, mixto, grande e infantería) en campo abierto, todas contra todas, 5 peleas por cruce. Antes: Derecha 100%, Liberales 75%, K 38%, Peronismo 27%, Zurdos 10%. Después: Liberales 62%, Peronismo 56%, Derecha 51%, K 44%, Zurdos 37%. El test exige que cada facción quede entre 30% y 70%.

| Tropa | Antes | Ahora | Por qué |
|---|---|---|---|
| Agitador de Tribuna (Peronismo) | 70 vida / 10 daño | 80 / 14 | Era la tropa de distancia más floja del juego y perdía todos los cruces de su rol |
| Militante de Base (Peronismo) | 120 vida | 130 | Aguanta un poco más mientras se arma el grupo |
| Infantería de Línea (Derecha) | 160 vida | 120 | Con blindaje 0,8 sigue siendo la más dura (150 efectiva) |
| Francotirador de Elite (Derecha) | 30 daño | 18 | Hacía el doble de daño por peso que cualquier otra tropa de distancia |
| Tanque de Asalto (Derecha) | 600 vida | 450 | Ganaba todas las peleas de vehículos |
| Seguridad Privada (Liberales) | 150 vida | 130 | Con blindaje 0,9 sigue arriba del promedio |
| Camión de Logística (Zurdos) | 300 vida | 420 | Llegaba primero por rápido y caía solo |
| Militante de Red (K) | 120 vida | 130 | Su bonus solo vale cerca de edificios |
| Móvil de Comunicaciones (K) | 26 daño | 34 | Casi no pegaba; el aura sigue igual |

Esta prueba no mide habilidades, líderes ni tienda; eso lo mide la de abajo.

#### 6.12.1 Balance con todo el juego encendido (14 dic 2026)

`tests/fullBalance.test.ts` juega partidas completas sin pantalla (`tests/balance/`): las dos IA en normal
usan habilidades N1–N3, líder, tienda, obras, captura de puntos y el objetivo de la Casa Rosada, igual
que en una partida real. Todas contra todas, en los dos lados, en los 6 mapas, rotando líderes
(240 partidas en CI, unos 8 s). El test exige que cada facción gane entre 35% y 65%.
`BALANCE_SEEDS=0,1,2,3,4,5 BALANCE_REPORT=1` mide 576 partidas y muestra cada líder.

| Facción | Antes | Ahora | Sin objetivo (partida larga) antes → ahora |
|---|---|---|---|
| Peronismo | 73% | 59% | 75% → 59% |
| Zurdos | 79% | 43% | 91% → 61% |
| Liberales | 45% | 48% | 41% → 42% |
| Derecha | 21% | 56% | 16% → 47% |
| K | 32% | 45% | 27% → 41% |

| Cambio | Antes | Ahora | Por qué |
|---|---|---|---|
| Sabotaje (Zurdos) sobre el Centro de Mando | frena la producción 10 s | 4 s | Con recarga de 14 s dejaba al rival sin producir casi todo el tiempo |
| Huelga General (Zurdos) | paraliza 15 s | 10 s | Misma razón, en partidas largas |
| Movilización (Peronismo) | 5 militantes 20 s, recarga 12 s | 3 militantes 12 s, recarga 20 s | Los temporales también alimentan el bonus de grupo; sola valía 20 puntos de victoria |
| 20 de junio (Peronismo) | refuerzo 25 s, recarga 24 s | 20 s, recarga 30 s | El refuerzo quedaba en la cancha todo el tiempo |
| Militante de Base (Peronismo) | 130 vida | 120 | Vuelve al valor previo a 6.12 |
| El Gremialista / La Delegada | +20% producción | +12% | Eran los líderes más ganadores de cada facción |
| Derecha, tiempos de producción | 10 / 12 / 32 s | 8 / 10 / 28 s | Perdía la carrera de economía en cualquier partida |
| La Ministra del Orden (Derecha) | tanques +20% vida | infantería +15% y tanques +25% de vida | La IA casi no hace tanques: el líder no rendía |
| El Comisario (Derecha) | tiradores +20% daño | +25% | Líder más flojo de su facción |
| Fuego de Supresión (Derecha) | 45 de daño, radio 1,8 | 55, radio 2 | Respuesta a las masas de melee |
| La Jefa de Campaña (Liberales) | recarga −20% | −30% | Líder más flojo del juego |
| Privatización (Liberales) | toma el edificio 5 s | 8 s | Casi no alcanzaba a rendir |
| La Presidenta (K) | recarga −25% | −30% y +1 de Influencia/s | Las habilidades se lanzan poco en partidas de 3 min |
| El Economista de Patillas (K) | −12% de costo | −15% | Igual que su par liberal |

En el modo historia solo cambian las tropas y habilidades (las misiones no usan líderes ni tienda):
la Derecha produce más rápido donde produce, Movilización, 20 de junio, Sabotaje y Huelga General
rinden menos donde aparecen, y el Militante de Base tiene 120 de vida. La prueba de ritmo de las
misiones (`tests/pacing.test.ts`) sigue pasando.

## 7. Modo historia: "Historia argentina" (diciembre 2026)

Campaña de siete capítulos sobre momentos que el país vivió en la calle. Cada capítulo tiene 3 o 4
misiones por objetivos y una mecánica propia. Tono épico con humor: sátira de situaciones, nombres
paródicos y ninguna cara ni nombre real. Rulo, militante veterano con bombo, es el hilo de toda la
campaña: presenta cada misión, comenta en combate y envejece capítulo a capítulo. El "Camino a la
Rosada" (escaramuzas contra la IA) sigue disponible como "Más historias".

### 7.1 Qué tomamos de las campañas que funcionaron (sin copiarlas)

- **Objetivos variados** (Age of Empires II, Warcraft III, StarCraft): llegar, escoltar, tomar,
  aguantar, romper. Nada de "construí base y destruí la del otro" en cada misión.
- **Presión suave antes que reloj visible**: oleadas que llegan, gas que va y viene, una toma que se
  enfría si la dejás vacía. El tiempo límite queda para pocas misiones.
- **El enemigo se mueve**: patrullas, refuerzos que avanzan, un hidrante que empuja. Nada esperando
  quieto a que llegues.
- **Tropa con nombre** (Company of Heroes, Warcraft III): un personaje que habla y aguanta más,
  pocas tropas y cada una importa.
- **Más de una solución**: rodear, esperar el hueco del gas, usar un colectivo de cubierta o la
  Barricada; el guion no exige un único camino.

### 7.2 Sistema de misiones (implementado)

- **Guion como dato** (`src/story/missionScript.ts`): tropas iniciales, estructuras, reclutas,
  peligros y pasos en orden. Cada paso tiene objetivo, pista, eventos al empezar y al terminar y
  oleadas a los N segundos.
- **Objetivos**: llegar (`reach`), sostener uno (`hold`) o varios a la vez (`holdAll`), destruir lo
  que tenga una etiqueta (`destroy`), derrotar N (`defeat`), aguantar (`survive`), escoltar con una
  parte mínima que tiene que llegar (`escort`), sumar reclutas (`recruit`) y pasar por varios
  lugares en cualquier orden (`collect`).
- **Lugares** normalizados (0..1) o por nombre de punto del mapa: aguantan que el mapa cambie de tamaño.
- **Sin bases, producción ni tienda**: la columna crece reclutando gente en el camino. El HUD
  esconde Influencia, producir y mejoras; muestra el paso, la pista y la barra de avance.
- **Piezas reutilizables**: gas que frena (con ciclo de aparecer y disiparse), colectivos cruzados
  que cortan el paso y protegen, hidrante que moja y empuja, caceroleras que no pelean pero dan
  velocidad y daño a los de al lado, vallas que cortan el paso, cierre en helicóptero, olla que
  cura a los de alrededor, apoyo que cura (la Tía Pocha), jefe con pistola de etiquetas, barro que
  frena a los dos bandos, tractores (barricada que se maneja: los suyos de al lado reciben 25% menos
  de daño y el barro no los frena) y jefe con retención (se queda con el 35% del daño de hasta 3
  rivales cercanos un rato). Las tropas de misión pueden tener dibujo propio (el tractor).
- **Precios en vivo** (`src/story/priceMeter.ts`, opcional por misión): un cartel que remarca solo;
  cada suba da +7% de daño al rival y −3,5% de velocidad a tu columna (piso 78%). Pasar por un
  lugar de un `collect` lo congela unos segundos; cada súper tomado (`stores`) lo frena en
  proporción y con todos tomados no se mueve. Si llega a la raya, se pierde.
- **Derrota**: cae toda la columna, no llegan suficientes de la escolta, se acaba el tiempo o el
  precio pasa la raya.
- **Motor puro y testeado** (`MissionRunner`): no conoce Phaser; `MissionDirector` lo conecta a la
  simulación, el HUD, los efectos y los haptics.

### 7.2.1 Reglas del modo historia (valen para todos los capítulos)

1. **Protagonistas con diseño propio.** Cada personaje con nombre (Rulo, Rulito, Tía Pocha, Doña
   Chela, El Comisario, La Patrona del Silo, El Remarcador, el Ministro de la Retención) pertenece a
   una facción del juego y tiene un dibujo único que solo aparece en el modo historia. Se dibuja con
   los colores de su facción aunque juegue del otro lado (el anillo y la barra marcan el bando), y su
   ficha empieza con el nombre de la facción. Implementado en `src/world/pixel/heroLooks.ts` (cómo es
   cada uno) y `heroArt.ts` (lo dibuja sobre el cuerpo base con peinado, accesorios y objeto en la
   mano); textura `hero:<id>`, retrato propio. Los jefes que eran vehículos pasan a ser personas
   (El Remarcador a distancia, el Ministro cuerpo a cuerpo); Don Cosecha conserva tractor, rojo y
   con sombrero de paja. Un test chequea que ningún héroe se parezca a una tropa del modo libre.
2. **Curarse con cosas nuestras.** Perder tropa no es definitivo si jugás bien: cada misión tiene al
   menos un lugar o un objeto para recuperarse, tomados del día a día argentino. Olla popular (cura
   de a poco a los de alrededor), hospital público (cura fuerte mientras lo tenés y devuelve de a una
   las tropas caídas), kiosco y milanesa o choripán (se agarran una vez y curan a los de cerca).
   Están en el camino, nunca en la línea de llegada, para que curarse sea una decisión.
   Implementado como peligro `cure` del guion: reglas puras en `src/story/cureField.ts` (hospital
   7%/s en 2,6 casillas y una caída de vuelta cada 9 s ocupado; kiosco 35% y vuelve a tener a los
   40 s; milanesa 60%; choripán 45%) y escena en `src/match/missionCures.ts` (anillo verde y barrita
   de vuelta en el hospital, comida que flota y late). Un test chequea que toda misión tenga cura.
3. **Misiones largas y con desafío.** Una misión dura entre 6 y 12 minutos. Mapa más largo que una
   pantalla, por lo menos tres pasos, refuerzos rivales que llegan durante el recorrido y un punto
   donde la columna arriesga (cruce, cordón, jefe). La dificultad sube dentro del capítulo y la
   primera misión enseña sin regalar. Aplicado a los capítulos 1 a 3: cada misión pasó a tener 3 a 5
   pasos (sumar gente, abrir la calle, romper la imprenta, bancar la plaza) con oleadas en casi
   todos; en Hiperinflación el cartel remarca cada 34 a 40 s (antes 18 a 20) para que el tiempo
   alcance. Un test chequea al menos tres pasos por misión y oleadas en la mitad o más.
4. **Nunca se arranca peleando.** Al empezar una misión, todo rival queda lejos de la columna
   (9 casillas si cuida o patrulla, 6 si se planta, 12 si avanza). Hay un momento para leer el
   objetivo y ordenar la tropa. Test `tests/storyCalmStart.test.ts`.
5. **Esperar también suma.** Ningún paso de aguantar queda en silencio: oleadas cada 10 a 20 s y
   vecinos propios que bajan a dar una mano (`reinforce` del paso: un grupito cada `every` segundos
   hasta `max`, armado con `neighborsJoin` en `src/story/campaign/reinforce.ts`). Aplicado a los
   capítulos 1 y 2; los refuerzos cuentan en "Se sumaron".
6. **Todo es pixel art, sin excepciones.** Pilar del sistema de arte: no se mezcla arte 2D liso con
   pixel art. Letras dentro de un arte, diarios, retratos, íconos y cinemáticas se dibujan pixel a
   pixel, sin suavizado, y se agrandan solo en escalas enteras. Nada de emojis ni fuentes del
   sistema; nada de rotaciones interpoladas (si algo gira, va por cuadros con vecino más cercano).
   La letra bitmap propia está en `src/ui/pixel/pixelFont.ts` (glifos 5×7 con tildes, eñe y signos
   de apertura en `pixelGlyphs.ts`; la versión grande pasa por Scale2x, no por un estirón) y es la
   misma en el mapa, los diarios y toda la interfaz (§8.6). Quien
   habla se muestra con su busto pixel (`src/ui/speakerPortrait.ts`: héroes recortados de su dibujo
   del juego, líderes de su caricatura) y los carteles de misión usan íconos propios
   (`src/ui/pixel/storyIcons.ts`). Un test chequea que no queden emojis en los datos de la historia.

### 7.2.2 Cómo se cuenta la historia

- **Diálogos con voz.** Cada personaje tiene una voz en `src/story/voices.ts`: velocidad, si sale
  letra por letra o palabra por palabra (Don Lentísimo y el Diputado Dormilón van de a palabras, el
  Relator vuela), tono del "blip" (grave, medio, agudo) y humor (calmo, a los gritos con temblor,
  dormido con bostezo, apurado). El globo escribe a ese ritmo con pausas en la puntuación; tocar
  completa la línea y tocar otra vez pasa. Sale de la cabeza de quien habla (§8.5).
- **Recortes de diario.** Al ganar una misión entra girando un recorte en pixel art que cuenta lo
  que pasó (por ejemplo "DON LENTÍSIMO SE FUE EN HELICÓPTERO"), de diarios con nombre de parodia
  (El Clarinete, La Noción, Página/13, Crónica Roja, Ámbito Gris). Textos en
  `src/story/clippings.ts`, dibujo a trama en `src/ui/hud/clippingArt.ts`. La tapa entera es un
  canvas de 160 pixeles de ancho armado en `src/ui/hud/clippingPaper.ts` (nombre y título en letra
  grande, bordes rotos y sombra en pixeles) que se agranda ×2 en celular y ×3 en escritorio. Entra
  girando dos vueltas a 12 cuadros por segundo con vecino más cercano (`pixelTransform.ts`), cae con
  un golpe por pasos y queda derecho para leerse bien.
- **Resumen con estrellas.** Después del recorte, el cierre cuenta de a una fila: tiempo, gente
  que se sumó, tropas perdidas, bajas rivales, ayudas encontradas y puntaje. Tres estrellas: ganar,
  rápido (dentro del tiempo par) y cuidadoso (pocas pérdidas). Los botones "Siguiente misión" y
  "Volver al menú" aparecen recién al terminar el conteo (tocar lo saltea). Las mejores estrellas
  se guardan y se ven en las tarjetas de misión. Reglas puras en `src/story/missionScore.ts`.

### 7.3 Capítulo 1 · Diciembre negro (2001) · implementado

Mecánica propia: **la columna crece sumando gente** (no se produce). Personajes: **Rulo** 🥁,
**Doña Chela** 🍳 (cacerolera, la voz del barrio), **Don Lentísimo** 🐢 (presidente que tarda en
todo) y **El Comisario** 🔦.

1. **El puente** (Puente Pueyrredón, 38×38, el mapa más largo del capítulo): Rulo y 6
   compañeros recorren Avellaneda. Sumar 4 columnas (galpones, estación, mercado y club) entre
   patrullas, pasar por el hospital del barrio si hace falta, llegar a la cabecera y aguantarla 45 s
   contra dos oleadas, romper el cordón (vallas, policías de cordón y El Comisario) y subir por la
   avenida hasta el cartel de la Capital mientras baja la Montada. Kiosco en el barrio, parrilla
   con choripán del otro lado.
2. **La 9 de Julio**: escoltar a 6 caceroleras hasta el Obelisco; gana si llega la mitad. Gas que
   va y viene, hidrante que empuja, colectivos como cubierta y refuerzos desde Retiro y Corrientes.
3. **La Plaza**: tomar la Pirámide, la Catedral y el Cabildo y tenerlos los tres juntos 90 s contra
   oleadas; la última es la Montada. Se enseña la Barricada.
4. **La Rosada**: romper el vallado y llegar a la puerta. **Final fijo**: la policía se repliega,
   Don Lentísimo se va en helicóptero desde la terraza y la plaza festeja con fuegos.

### 7.4 Capítulo 2 · Hiperinflación (1989) · implementado

Rulo cuenta cuando era **Rulito** 🥁 y estrenaba bombo. Mecánica propia: **precios en vivo**. El
cartel del objetivo muestra lo que se remarca, el precio, la raya del límite y la mecha a la
próxima suba; se sacude en rojo al subir y se pone celeste congelado. Personajes: **la Tía
Pocha** 🥘 (no pelea, cura a los de al lado), **El Remarcador** 🏷 (jefe que con su pistola de
etiquetas baja la velocidad o el daño de hasta 3 tropas tuyas por 5 s) y la Seguridad Privada.

1. **La olla** (Monumento a la Bandera, fácil): pasar por los almacenes de Pasaje Juramento,
   Parque a la Bandera y Plaza 25 de Mayo (cada uno congela 12 s), llevar la columna a la olla
   (se prende, cura y congela 20 s; llega la Tía Pocha) y cuidarla 60 s. Kilo de pan de ₳ 1.200 a ₳ 12.000.
2. **Remarcadas** (Córdoba): tomar los tres súper y tenerlos juntos 60 s; mientras los tenés el
   cartel va más lento y con los tres no se mueve. Oleadas a cada súper y un tanque de inversión.
3. **El Remarcador** (Banco Central): romper el camión de etiquetas (congela 15 s) y ganarle al
   jefe con la olla atrás para curarse.

### 7.5 Capítulo 3 · El campo (2008) · implementado

Rulo maneja un camión de fideos y queda varado en un corte de ruta: le toca ver la otra cara.
Mecánica propia: **tractorazo**. Los tractores tienen dibujo propio (capó largo, rueda grande atrás
y humo del caño) y son barricadas que se manejan; el **barro** del camino de tierra frena a todos,
de los dos bandos, salvo a ellos. Mapa nuevo solo de historia: **Ruta en la pampa** (ruta nacional
de norte a sur con puente sobre el arroyo, camino de tierra de la chacra al pueblo, silos y
fardos). Personajes: **Don Cosecha** 🚜 (habla con una palabra), **La Patrona del Silo** 🌾,
**El Ministro de la Retención** 📉 (jefe que retiene el 35% del daño) y **El Desempatador** 🔔.

1. **La ruta** (Ruta en la pampa, fácil): sumar a Rulo en su camión varado del cruce y cortar la
   ruta en el puente, el cruce y la ruta sur a la vez 70 s, con contrapiquetes del norte y del sur.
2. **Caravana** (Ruta en la pampa): llevar la caravana de tractores por el camino embarrado hasta el
   cruce y después a la plaza del pueblo (alcanza con dos de tres); a mitad aparece el Ministro.
3. **El desempate** (Monumento a la Bandera): llegar al Monumento y aguantar Pasaje Juramento,
   Parque a la Bandera y el Monumento 90 s mientras el Senado vota (avisos con el conteo que va y
   viene); cierre con El Desempatador votando de madrugada.

### 7.6 Capítulo 4 · Las 14 toneladas (2017) · implementado

Rulo, ya con canas, baja con los jubilados por la Avenida de Mayo hasta el Congreso. Mecánica
propia: **el suelo cambia**. Las pedradas dejan montones de adoquines (peligro `rubble` del guion:
reglas puras en `src/story/rubbleField.ts`, escena en `src/match/missionRubble.ts`). Un montón
frena a todos, de los dos bandos (×0,7), y protege al que está adentro (recibe ×0,8); no corta el
paso, así la plaza cambia de forma sin encerrar a nadie. Si llega durante la misión cae como
pedrada: piedras desde arriba, polvo, temblor corto y vibración. Mapa nuevo solo de historia:
**Plaza del Congreso** (Avenida de Mayo, confitería, sanatorio, la plaza con su monumento y la
fuente, y la escalinata del Congreso con su cúpula verde). Personajes nuevos con diseño propio:
**La Vendedora de Choripán** 🌭 (Peronismo, pañuelo, delantal y choripán en la pinza; no pelea y
cura a los de al lado) y **El Diputado Dormilón** 😴 (Derecha, traje y gorro de dormir con
almohada). Vuelven Rulo con canas y **El Comisario**.

1. **Sesión especial** (fácil, 10 min de límite): sumar a los jubilados de la confitería y del
   sanatorio, sumar a la Vendedora en Rivadavia, llegar a la fuente con la avenida cerrada por
   vallas y cruzar la plaza hasta la escalinata con El Comisario en el medio.
2. **Escombros** (normal): cruzar a la esquina, bancar la fuente 50 s con pedradas y un camión
   hidrante, y llevar a los jubilados hasta la escalinata (alcanza con la mitad) mientras la plaza
   se llena de escombros.
3. **Catorce** (difícil, 14 min de límite): juntar los 14 montones (siete de cada lado), sacar al
   Comisario y su hidrante, y llegar a la banca del Diputado Dormilón para despertarlo antes de que
   vote dormido. Se despierta, ve la plaza llena y pide un cuarto intermedio (y un choripán).

### 7.7 Capítulo 5 · Vacunatorio VIP (2021) · implementado

Rulo hace cuatro horas de fila para la vacuna y ve que por la puerta del costado entran señores de
traje sin hacer fila. Mecánica propia: **infiltración**. Los guardias marcados con `watch` miran en
un cono (4,5 casillas, ±0,6 rad): caminando miran hacia donde van y quietos barren a los costados.
Los muros, también los bajos del jardín, tapan la vista. Mientras ven a alguien propio sube la
alarma (más rápido con más gente a la vista, con tope ×2); si se llena, suena: aviso, temblor,
vibración, los guardias salen a buscar al último que vieron y el guion manda a la seguridad
(`alarm.onTrip`). Después hay unos segundos de calma para escaparse. La **credencial de amigo**
que se levanta del piso deja a todos invisibles un rato. El cartel de la alarma va en el panel del
objetivo ("Nadie te ve", "Te están viendo", "¡Corré!", "Sos amigo"). Las puertas son estructuras
con etiqueta que un evento abre (`open`). Reglas puras en `src/story/alarmMeter.ts`; escena en
`src/match/missionWatch.ts`; cartel en `src/ui/hud/alarmBoard.ts`. Mapa nuevo solo de historia:
**El Ministerio** (la fila que da vuelta a la manzana, el jardín con fuente y muros bajos, los
pasillos de mármol, el despacho y el archivo, y el móvil de la tele cruzando la calle). Personajes
nuevos con diseño propio: **La Enfermera Firme** 💉 (Peronismo, cofia, rodete y jeringa; no pelea,
cura y abre puertas), **El Ministro Amigable** 🤝 (K, sonrisa enorme y caja de vacunas) y **El
Padrino de la Lista** 📋 (K, anteojos negros, bigote y la carpeta). Son jefes que no hay que
matar: el objetivo es la lista. Juegan los Zurdos con La Delegada.

1. **La fila** (fácil, la alarma no hace perder): sumar dos grupos de la fila, sumar a la
   Enfermera en la calle del hospital, cruzar el jardín hasta la fuente (con la credencial cerca
   del portón) y llegar a la puerta, que la Enfermera abre.
2. **La lista** (normal, tres alarmas y perdés): adentro, recorrer el pasillo, pasar por el archivo
   y el despacho (aparece El Ministro Amigable) y escapar por la puerta de atrás con la seguridad
   detrás.
3. **Escándalo** (difícil): sumar a los periodistas (aparece El Padrino), bancar 45 s escondido en
   la fila mientras la revisan y llevar a Rulo con la lista hasta el móvil de la tele con la calle
   cortada. Curas: hospital, kiosco y milanesa.

### 7.8 Capítulo 6 · La motosierra (2023) · implementado

Rulo, jubilado, sale con los del miércoles y Doña Chela. Mecánica propia: **recortes**. Cada
tanto El Ajustador le corta algo a tu tropa: el **boleto** (todos más lentos, ×0,78), el
**presupuesto** (menos daño, ×0,78) o la **salita** (te lastiman más, ×1,25). Los recortes se
suman. Los **ministerios** celestes del mapa se recuperan quedándose unos segundos sin rivales
cerca (barra de avance en el anillo): cada uno devuelve lo último que te sacaron, o demora el
próximo recorte si no había nada cortado. Cada recorte llega con un tajo sobre la tropa, temblor y
vibración; cada recuperación con onda celeste y brillo. En el panel del objetivo, tres fichas que
se tachan en rojo y cuánto falta para el próximo tajo. Las fases del jefe cortan en el acto
(`cut` en un evento). Paso nuevo `offices` ("recuperá N ministerios"). Reglas puras en
`src/story/cutLedger.ts`; escena en `src/match/missionCuts.ts`; cartel en `src/ui/hud/cutBoard.ts`.
Juega K con El Pingüino contra los Liberales. Personajes nuevos con diseño propio: **El
Ajustador** 🪚 (Liberales, melena desordenada, campera y motosierra) y **La Contadora** 🧮
(Liberales, rodete, anteojos y calculadora). Vuelven Rulo con canas y **Doña Chela**.

1. **Ministerios** (fácil, 9 de Julio): sumar a Doña Chela, recuperar dos ministerios mientras el
   boleto, el presupuesto y la salita se van cayendo cada 55 s, y bancar el Obelisco 45 s.
2. **Licuadora** (normal, Banco Central): bancar una esquina y después otra mientras La Contadora
   recorta cada 40 s (y corta el presupuesto al moverse), y sacarla a ella.
3. **La motosierra** (difícil, Casa Rosada adentro): tres fases con un corte cada una (boleto,
   salita, presupuesto), recuperar dos salones y ganarle a El Ajustador, que se queda sin nafta.
   Olla en el Patio de Honor, hospital y milanesa.

### 7.9 Capítulo 7 · La Scaloneta (2022) · epílogo · implementado

Rulo, abuelo, con su nieta en los hombros. Zurdos con La Delegada, sin rival.
Mecánica: **festejo**. No hay pelea: todas las facciones salen mezcladas y el rival es el amontonamiento.

- **Amontonamientos** (hazard `crowd`, `src/story/crowdMeter.ts` puro + `src/match/missionCrowds.ts`): gente saltando con papelitos albicelestes. Adentro la tropa propia va al 40% de velocidad y se cansa (2,5% de vida por segundo, nunca baja del 35%: en un festejo nadie queda tirado). Con menos del 60% de vida anda cansada (82% de velocidad) también afuera: por eso sirven el kiosco, el choripán, la olla y el hospital.
- **Abrir paso**: quedarse cantando adentro llena el aro dorado (`seconds`, más voces cantan más rápido, hasta el doble; sin nadie se apaga despacio). Lleno, la gente se corre a los costados con papelitos y "¡Abran paso!". Objetivo `cheer`: abrir N desde que empieza el paso.
- **Vuelta olímpica** (cierre `party`, `src/world/partyFinale.ts`): los 15 personajes de la campaña, de las cinco facciones (villanos incluidos, de franco), salen de a uno a saludar y la plaza explota de papelitos.
- Personajes: **La Nieta** 🧒 (héroe propio: camiseta a bastones, colitas y banderita), **La Hinchada** 🥳, **El Relator** 🎙. Se suman Doña Chela, la Tía Pocha, la Vendedora, El Comisario de franco, La Patrona del Silo, el Ministro de la Retención y El Ajustador sin motosierra.

1. *El último penal* (fácil, Puente Pueyrredón, 7 min): buscar a la nieta, juntar tres grupos de vecinos, abrir paso a la puerta del club y mirar los penales con el relator.
2. *Al Obelisco* (normal, 9 de Julio, 10 min): sumar hinchas de todas las facciones, abrir cuatro amontonamientos en la avenida y llevar a la nieta al pie del Obelisco.
3. *La vuelta* (difícil, Plaza de Mayo, 9 min): reunir a cuatro personajes de otras historias, abrir cinco amontonamientos y tener Catedral, Cabildo y el centro a la vez 45 s; cierre con la vuelta olímpica.

### 7.10 Retención y sensaciones

- Avance por capítulo en la portada ("2 de 4 misiones") con barra, y el año grande como arte.
- Cada misión cierra con una línea de Rulo que adelanta la siguiente y el botón "Seguir la historia".
- Momentos de festejo al cumplir cada paso (onda dorada, chispas, haptic) y al sumar gente (+N).
- Tres estrellas por misión (ganar, rápido, cuidadoso) para volver a jugarlas; ver §7.2.2.

### 7.11 Ritmo: difícil por estrategia, nunca por esperar

Regla pedida por Hector: el jugador tiene que estar peleando, decidiendo o festejando; una misión puede ser difícil si obliga a pensar, no porque haya que esperar. Se controla con partidas simuladas (`tests/pacing.test.ts`), que juegan las 21 misiones con el mismo motor del juego y fallan en CI si:

- Pasan más de 35 s sin pelea ni novedad (llegar, sumar gente, oleada, paso cumplido), o más de 20 s esperando en un paso de "sostené/aguantá".
- Una partida queda trabada (no se gana ni se pierde).
- Un grupo aparece encerrado y no puede llegar a donde lo mandan.
- Se gana con menos del 10% del tiempo límite de margen.
- En el modo libre (1v1 y 2v2, normal) el primer choque tarda más de 60 s.

Reglas del motor que salieron de esas pruebas:

- **Reloj despejado:** en "sostené", "sostené todos" y "aguantá", cuando ya salieron todas las oleadas, no viene nadie en camino y no hay rivales cerca, el reloj corre ×3 después de 2 s de calma, con el aviso "¡Despejado! El reloj corre más rápido". La tensión es la pelea, no el tiempo que queda.
- **Sostené todos con poca gente:** si quedan menos tropas que lugares, los refuerzos del paso siguen bajando (cada medio intervalo) aunque se pase el máximo, para que la misión no quede sin salida.
- **Escoltas en varios pasos:** las llegadas se cuentan por lugar; si la misma escolta sigue en un paso siguiente, los que llegan se quedan en el mapa (antes los tractores de "Caravana" desaparecían en el cruce y se salteaba "Al pueblo").
- **Tropas que no se traban:** una esquina del camino cuenta como pasada a 0,6 casillas si ya se ve la siguiente (los grupos no se quedan empujándose en una esquina), y una unidad sin camino hasta un rival lo deja por 4 s y sigue su orden en vez de quedarse quieta.

Misiones que el jugador simulado no gana "a lo bruto" (ton3, vac2, vac3, mot1, mot2, mot3): piden sigilo, curas y habilidades. Se les mide el ritmo pero no se les exige ganar.

### 7.12 Changas, favores, entradas y dificultad (29 dic 2026)

Pedido de Hector: tomar las bases de las campañas de Age of Empires, Age of Mythology y Command & Conquer y sumarlas a la nuestra. Lo que ya teníamos y lo que faltaba:

| Base | De dónde | En This Is Argentina |
| --- | --- | --- |
| Pasos en orden, eventos y refuerzos | Los tres | Ya estaba (§7.2) |
| Una mecánica nueva por capítulo | Age of Mythology | Ya estaba (§7.3 a §7.9) |
| Tropa fija en vez de base | Age of Mythology, Command & Conquer | Ya estaba |
| Objetivos secundarios | Age of Empires II | **Nuevo: changas** |
| Lo opcional ayuda en la misión siguiente | Tiberian Sun | **Nuevo: favores** |
| Elegir por dónde se ataca | Command & Conquer | **Nuevo: entradas** |
| Dificultad con medalla | Age of Empires II: DE | **Nuevo: bronce, plata y oro** |
| Contraataque antes del asalto final | Los tres | **Nuevo en La Rosada y El Remarcador** |

- **Changas** (`src/story/sideGoals.ts` puro, `src/match/missionSideGoals.ts` escena, textos en `src/story/campaign/changas.ts`). Una o dos por misión, fuera del camino y marcadas en celeste (en el minimapa, el rombo). Nunca hacen falta para ganar. Pagan en el acto: gente, una cura, precios quietos, una credencial. Algunas están escondidas y aparecen a 6 casillas. Tipos: pasar por un lugar, aguantarlo unos segundos, romper algo, sumar gente, ganar con pocas bajas.
- **Favores.** La changa de una misión que no cierra el capítulo deja algo para la siguiente: tropa al arrancar, un kiosco, rivales que no se presentan o segundos de más. Se guardan, así que rejugar una misión para hacer su changa sirve.
- **Entradas** (`src/story/campaign/routes.ts`). El cierre de los capítulos 1, 2, 3, 4 y 6 se puede encarar por dos lados, cada uno con algo a favor y algo en contra.
- **Dificultad** (`src/story/missionSetup.ts`). Normal es el guion escrito. Fácil: 35% menos rivales, 20% más blandos y 25% más de tiempo. Difícil: 25% más rivales, 12% más duros y 8% menos de tiempo. La medalla es la de la dificultad más alta ganada.
- **Cierres más largos.** La Rosada y El Remarcador terminaban en 27 s jugados a lo bruto, antes de que salieran las oleadas. Ahora hay que bancar un contraataque antes del último asalto (68 s).
- Todo se arma con funciones puras (`buildMissionScript`): guion escrito + entrada + favores + dificultad. El motor juega el resultado sin saber de dónde salió.
- Tests: se llega caminando a todas las changas desde cada entrada, ninguna está al lado del arranque, y las 21 misiones simuladas en Fácil y Difícil por todas las entradas no se traban.
- **Bug que apareció con esas simulaciones:** tres tropas que habían perseguido al mismo rival se quedaban empujándose donde había caído y la escolta no llegaba nunca (Escombros, 15 minutos trabada). Arreglado en `battleSim.ts`.

## 8. Interfaz: el HUD es la calle (30 dic 2026)

Pedido de Hector: que se juegue mejor en el celular (distribución del HUD, tamaños, haptics, UX y UI), que la interfaz se integre con el arte y que se vayan los cuadros de diálogo genéricos.

### 8.1 La idea

No hay un marco de HUD repetido. Cada mensaje es un objeto que podría estar en la plaza, con los mismos pixeles, la misma tinta (`#1a1c2c`) y los mismos dibujos del mapa. Rutas desde `src/ui`:

| Qué dice | Objeto | Dónde |
| --- | --- | --- |
| Objetivo de la partida o de la misión | Pancarta de tela entre dos palos | `hud/goalTracker.ts` |
| Avisos ("El rival tomó Cabildo") | Placa de noticiero, de a una | `hud/toasts.ts`, `hud/newsDesk.ts` |
| Lo que dice un personaje | Globo de historieta que sale de su cabeza | `hud/storyBubble.ts`, `hud/balloonPlacement.ts` |
| Tropas elegidas | La vereda: los mismos muñecos parados en un pedazo de plaza | `hud/selectionPanel.ts`, `hud/squadStacks.ts` |
| Datos de una tropa o un edificio | Ficha de papel con sello | `hud/unitSheet.ts`, `hud/buildingSheet.ts` |
| Mejoras y capítulos | Afiches pegados en una pared | `hud/shopPanel.ts`, `setup/storyCards.ts` |
| Pausa y elegir dónde construir | Valla de obra | `hud/pauseMenu.ts`, `hud/placementBar.ts` |
| Final de la partida | Tapa del diario "La Plaza" | `hud/endScreen.ts` |
| Subir de nivel | Una bandera que se despliega | `hud/toasts.ts` |
| Recuadro que sigue a la tropa | Una tele con su "VIVO" | `hud/followFrame.ts` |
| Botones | Chapa enlozada, como la numeración de las casas; bajan al apretarlos | `.plate` en `styles/materials.css` |

Los números (Influencia, banderas, tropas, reloj) van sueltos sobre el mapa, con contorno de tinta y sin caja.

### 8.2 Distribución

Tres plantillas (`getHudLayout` en `src/ui/layout.ts`), elegidas por forma de pantalla y tipo de puntero, no por ancho:

- **`tall`** (celular o tablet parados): arriba, números, cinchada, pancarta y minimapa; abajo a la derecha la botonera de 4 × 2 para el pulgar y a la izquierda el joystick. La vereda y las órdenes aparecen encima solo con algo elegido.
- **`wide`** (acostado): todo lo de arriba en un renglón, los pulgares en las puntas y la tropa en el medio.
- **`desk`** (mouse y pantalla grande): una franja abajo con minimapa, tropa y botones, y la tecla de cada uno a la vista.

Reglas:

- **La plaza manda.** Cuánto de la pantalla tapa el HUD, antes y ahora:

  | Pantalla | Sin nada elegido | Con tropas y órdenes |
  | --- | --- | --- |
  | 360 × 740 | 42% → 25% | 53% → 39% |
  | 412 × 915 | 33% → 20% | 42% → 31% |
  | 844 × 390 | 44% → 22% | 47% → 37% |

  Un test falla si en 360 px pasa de un tercio (o de 48% con tropas elegidas).
- Nada que se toque mide menos de 44 px. Los botones del pulgar crecen con la pantalla: de 52 px en un celular chico a 88 en una tablet, y Producir es un poco más ancho que el resto.
- Un pixel de interfaz (`--px`) mide 2 px en el celular y 3 en tablet y PC. Siempre entero.
- Producir abre una bandeja con las tropas y los edificios dibujados; tocar el mapa la cierra y ese toque no le ordena nada a nadie.
- Las órdenes que más se usan están a mano y el resto detrás de "Más". La ficha y las órdenes de más se turnan el lugar.
- Mano zurda cambia de lado la botonera y el joystick.

### 8.3 Jugar con los dedos

- **Joystick flotante:** aparece donde apoya el pulgar. Se puede apagar y la cámara queda para el arrastre.
- **Un toque** en el piso mueve y en un rival ataca. **Dos toques** en el piso mandan a avanzar peleando (`charge`). El tiempo entre toques es el del dedo, no el del cuadro, así anda igual en un celular lento.
- **Mantener y arrastrar** (o el botón Área) dibuja la caja, que muestra cuántas tropas lleva y se siente cada una que entra. Vale aunque se suelte encima del HUD.
- **Dos dedos:** pellizcar es zoom, girarlos unos 32° da vuelta la plaza y un toque corto suelta la selección o cancela la orden (`src/world/touchGestures.ts`).
- **El minimapa se barre** con el dedo y la cámara lo sigue.
- **Mantener apretado un botón** cuenta para qué sirve, sin apretarlo.
- Los gestos se enseñan en el momento en que sirven, de a uno y una sola vez (`hud/touchCoach.ts`).
- Al empezar una partida el celular pasa a pantalla completa (se apaga en Ajustes) y la pantalla no se duerme mientras se juega (`src/ui/mobileShell.ts`).

### 8.4 Haptics

Cada momento tiene su patrón, su prioridad y un respiro mínimo (`src/core/haptics.ts`):

- **Prioridad.** Vibrar corta lo que esté vibrando. Por eso un roce (0) no tapa la respuesta a una orden (1), y ninguna de las dos tapa un "te atacan la base" (2) ni una victoria (3).
- **Respiro.** Lo que pasa muchas veces por segundo no se vuelve un zumbido: las explosiones esperan 260 ms y las tropas que caen, 420.
- **Lo que se siente sin tocar nada:** un latido cuando le pegan a tu Centro de Mando, un golpecito por cada tropa que sale, un paso por cada marca de la bandera que se llena, explosiones cerca de lo que mirás y tropas tuyas que caen a la vista.
- **Fuerza** suave, media o fuerte. La web no deja regular el motor, así que cambia la duración de los pulsos, nunca la de las pausas. Ningún pulso baja de 8 ms porque muchos Android no llegan a moverse.
- **Dónde anda.** Android, completo. iPhone, solo los toques y solo de iOS 17.4 a 26.4: Apple cerró el truco en 26.5. Donde no se puede, los ajustes y la pausa lo dicen.

### 8.5 Avisos y globos

- **Mesa de noticias** (`NewsDesk`, sin DOM): un aviso por vez. Lo urgente interrumpe, lo parecido espera a que se lea el anterior, lo repetido estira el que está y lo que esperó más de 5 s ya no sale.
- La placa va debajo del HUD de arriba. Nunca tapa una ficha abierta (va al borde de arriba) ni la tele que sigue a la tropa (se corre).
- **El globo** sale de la cabeza de quien habla y lo sigue. Si no está a la vista, si lo tapa el HUD o si el globo caería en el centro de la pelea, asoma con su retrato en la esquina. Dentro de una línea puede pasar de la cabeza a la esquina, nunca al revés, así no salta mientras se lee. Si arriba falta poco lugar se aprieta hasta 12 px contra la cabeza antes de irse.
- La pancarta muestra solo el título. La pista se abre cuando hay un paso nuevo y se guarda sola; tocarla la vuelve a abrir.

### 8.6 Letra y materiales

- **Letra propia.** "Tia Pixel" sale de los mismos glifos que usan los diarios y el mapa: `npm run font` arma los `.woff2` de `src/assets/fonts`. El cuadratín es de 8 puntos, así que a 16 px cada punto mide 2 px, a 24 px 3, y a 12 px cae justo en pantallas de mucha densidad. Un test chequea que ningún texto use un signo que la letra no tenga.
- **Materiales por código** (`src/ui/pixel/materials.ts`): papel, tela, vereda, cordón, valla, pared, cinta, medalla, globo y trama se dibujan una vez al arrancar y quedan como variables CSS (`--imgPaper`, `--imgSidewalk`).
- **Estilos por pieza** en `src/ui/styles`: `tokens`, `materials`, y una hoja por parte del HUD, de las ventanas y de los menús.

### 8.7 Que el celular no se caliente

- **Telón.** Los menús que tapan toda la plaza avisan (`curtain` en el estado) y la escena deja de dibujarla: cada cuadro pasa de unos 7 ms de trabajo a menos de 2. La portada sí va sobre la plaza viva.
- **Sin `:has()` en los estilos.** El HUD cambia varias veces por segundo y cada `:has()` obligaba a revisarlo entero: en partida eran 69 ms de cálculo por segundo y ahora son 6. Lo que el CSS necesita saber se marca con un `data-*` en `<body>` (`data-phase`, `data-tray`, `data-follow`).
- **Escribir solo lo que cambió.** Lo que se refresca seguido usa `setText` y `setHidden` (`src/ui/dom.ts`), y la bandeja de producir no trabaja cerrada.

### 8.8 Pruebas

`tests/e2e/mobile.spec.ts` juega con toques reales en 360 px: cuánto tapa el HUD, joystick, giro, toque de dos dedos, dos toques en el piso, ayuda al mantener, mano zurda, pantalla completa, plaza que no se dibuja detrás de un menú, acostado sin nada pisado y globo que sigue al personaje. `tests/e2e/hudPixel.spec.ts` revisa que no haya nada redondo, difuminado ni con otra letra. Lo que no se puede probar acá es cómo se siente la vibración: eso va en un teléfono.
