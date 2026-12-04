# Galactic Defense — AR Space Invaders

Proyecto de Computación Gráfica de la Universidad Nacional de Ingeniería. El objetivo es demostrar selección tridimensional mediante Raycasting, geometría procedural y seguimiento de una imagen en una campaña jugable de cuatro niveles.

**Tecnologías** · JavaScript, HTML y CSS, Three.js 0.160.0, MindAR 1.2.5, Vite 6.4.6, WebGL y GLSL. El modo convencional usa Three.js desde npm. AR carga la misma versión de Three.js y MindAR desde el CDN.

## Instalación, ejecución y controles

Usa Node.js 22, la misma rama que ejecuta el workflow.

```bash
npm ci
npm run dev
```

Abre `http://127.0.0.1:5173/` y pulsa **Jugar sin cámara**. Muévete con **WASD** o las **flechas**, y haz clic o toca un enemigo para disparar. **P** alterna entre pausa y juego activo. **T** cambia la vista académica. **Siguiente nivel** aparece al despejar una formación y **Enfrentar al jefe** abre la batalla final y **Reiniciar** vuelve a Invasión con la campaña restaurada. La barra inferior permite abrir **Controles**, cambiar a **Pantalla completa**, mostrar u ocultar los datos técnicos y volver al inicio. El combate está orientado a teclado y ratón. El toque permite apuntar y disparar.

Para generar y revisar la distribución, ejecuta `npm run build` y `npm run preview`.

## Fase I · Juego sin cámara

La escena convencional usa una cámara en perspectiva y un renderer WebGL. El encuadre se ajusta al área debajo de la interfaz. El movimiento y los efectos usan delta time limitado a 50 ms. La ronda se puede pausar y reiniciar sin duplicar el bucle ni los controles.

## Fase II · Seguimiento de imagen

**Activar AR** requiere una cámara, localhost o HTTPS y acceso al CDN. Vite usa Three.js 0.160.0 desde npm para el modo convencional. MindAR 1.2.5 y los módulos de Three.js del mismo número de versión se cargan desde el CDN al activar AR. El import map incluye `three/addons/` para las dependencias de MindAR.

1. Descarga o abre `public/targets/game_target.png`. Conserva el PNG original para mostrarlo desde el celular.
2. El repositorio incluye `public/targets/game_target.mind`, generado con MindAR 1.2.5 a partir del PNG original. Si necesitas regenerarlo, abre el [compilador oficial de MindAR](https://hiukim.github.io/mind-ar-js-doc/tools/compile/), añade solo el PNG, inicia la compilación y descarga el resultado. Guárdalo como `public/targets/game_target.mind` o selecciónalo en **Archivo .mind**.
3. Pulsa **Jugar en realidad aumentada**, abre **Activar cámara** y concede el permiso. Muestra el PNG completo desde el celular. Usa **Salir de AR** para volver al menú y detener la cámara.

MindAR captura los fotogramas, compara características con el archivo compilado, estima la pose de la imagen plana y actualiza la matriz del anclaje de índice 0. El juego coloca un grupo local de naves en el plano XY de ese anclaje y usa la escena, la cámara y el renderer de MindAR. Al perder la imagen se oculta el grupo y se bloquean los impactos y el movimiento. Al recuperarla continúa la misma ronda. Three.js se encarga de la proyección, el renderizado y las intersecciones. La aplicación gestiona el grupo, la interacción, la puntuación y el ciclo de vida de ambos modos.

## Fase III · Raycasting y modos académicos

| Modo | Qué muestra |
| --- | --- |
| 0 · Normal | Partida con materiales sólidos |
| 1 · Raycasting | Rayo temporal, marca de impacto y vista lateral XZ. Cian para impactos y naranja para fallos |
| 2 · Cajas envolventes | Límites de cada enemigo en coordenadas mundiales, alineados con los ejes |
| 3 · Wireframe | Aristas de los triángulos de las naves. Al volver a Normal se recupera el acabado sólido |

Si el canvas empieza en `(left, top)` y mide `(w, h)`, el cursor `(x, y)` se transforma a NDC con `nx = 2(x - left)/w - 1` y `ny = 1 - 2(y - top)/h`. El signo de `ny` cambia porque las coordenadas de pantalla crecen hacia abajo.

Three.js usa la proyección inversa y la matriz mundial de la cámara para obtener el rayo de perspectiva `R(t) = O + tD`, con origen `O`, dirección unitaria `D` y `t ≥ 0`. La aplicación toma la primera intersección y sube desde la malla hasta su nave. El panel registra NDC, origen, dirección, distancia, punto mundial y tipo e identificador del enemigo. El tramo termina en el impacto o en un alcance calculado a partir de la distancia al escenario. Las ayudas viven en la escena para aplicar las coordenadas mundiales una sola vez.

`Box3` engloba los vértices transformados de cada nave en una caja alineada con los ejes. `Box3Helper` dibuja sus límites y se actualiza con la posición y orientación de la nave. La puntuación depende de la intersección del rayo con los triángulos. El panel obtiene los triángulos y las llamadas de dibujo desde `renderer.info` tras renderizar y estima los FPS con el bucle existente.

## Fase IV · Modelado y animación procedural

La formación conserva tres filas de tres naves. El explorador verde cian usa un platillo con núcleo luminoso, el interceptor violeta tiene alas triangulares y el destructor rojo usa blindaje y secciones rectangulares. La defensora azul comienza debajo de la formación. En Invasión cada enemigo requiere un impacto. Las naves de las tres formaciones valen 100 puntos cada una.

Las alas del interceptor y de la defensora son una `BufferGeometry` propia. Sus posiciones e índices forman triángulos con caras orientadas hacia fuera. `computeVertexNormals()` calcula las normales de iluminación. Las alas usan colores de material sin texturas. El modelo agrupa fuselaje, alas, cabina, motores y luces. La matriz local `M = T · R · S` se combina con la del padre para colocar cada pieza en el mundo.

Los materiales Phong combinan color base, brillo especular y emisividad. La emisividad aporta brillo visible a las piezas y la iluminación de la escena proviene de las luces compartidas. El desplazamiento lateral está coordinado y cada modelo tiene su propia oscilación y rotación, por ejemplo `y(t) = y₀ + A · sin(ωt + φ)`. El tiempo activo controla también los pulsos de los motores y se congela al pausar o perder el seguimiento. Las naves comparten geometrías y materiales durante la sesión y esos recursos se liberan al cambiar de modo de juego.

## Fase V · Movimiento, escudo y proyectiles

La defensora se mueve en el plano local XY a 0.36 unidades por segundo. La dirección del teclado se normaliza para igualar la velocidad diagonal y axial. La integración usa `p(t + dt) = p(t) + D · v · dt` y limita el centro de la nave a `x ∈ [−0.43, 0.43]` e `y ∈ [−0.414, −0.198]`. En AR, la matriz del anclaje coloca la escena local en el mundo de la cámara.

La campaña comienza con tres vidas y 100 de escudo. Cada proyectil enemigo quita 25. Agotar el escudo consume una vida, lo recarga si quedan vidas y concede 0.9 segundos de invulnerabilidad. Con cero vidas se detiene el combate y aparece **Game Over**.

Los enemigos activos disparan por turno de columna hacia la posición local de la defensora en el instante de disparo. Los proyectiles usan la dirección normalizada `Pjugador − Penemigo`, su velocidad y el tiempo activo. Se reciclan tras impactar, salir de los límites o alcanzar tres segundos de vida. El límite es de 16 proyectiles.

Para evitar saltos sobre la nave, se comprueba si el segmento recorrido intersecta la AABB de la defensora expandida por el radio del proyectil. Se resta el movimiento relativo del jugador y se verifica que el impacto quede dentro de la longitud del segmento. Three.js aporta `Box3` y la intersección rayo-caja. El ataque del jugador sigue usando la intersección rayo-malla. Las cajas técnicas distinguen enemigos en amarillo, defensora en cian y proyectiles en naranja.

## Fase VI · Campaña

| Nivel | Formación | Movimiento | Resistencia por fila | Intervalo de ataque | Velocidad del proyectil |
| --- | --- | --- | --- | --- | --- |
| 1 · Invasión | 3 × 3 | 1.0× | 1 / 1 / 1 | 2.30 s | 0.30 u/s |
| 2 · Contraataque | 3 × 4 | 1.5× | 1 / 2 / 2 | 1.55 s | 0.42 u/s |
| 3 · Resistencia | 3 × 5 | 2.0× | 1 / 2 / 3 | 1.05 s | 0.54 u/s |

Las columnas se centran con `x = (columna − (columnas − 1)/2) · separación`. Las separaciones horizontales son 0.28, 0.224 y 0.178, con escalas de nave 1.00, 0.86 y 0.72. Cada impacto reduce la resistencia y produce un pulso visual. Solo una eliminación suma 100 puntos. Los acumulados por nivel son 900, 2100 y 3600.

La interfaz distingue espera inicial, juego activo, pausa, espera de seguimiento, nivel completado, victoria y derrota. Al avanzar se limpia la ronda, se reinicia la posición de la defensora y se conservan los puntos, las vidas, el escudo y el modo técnico. La pausa manual y la disponibilidad de seguimiento se controlan por separado. Al perder la imagen se conservan enemigos, proyectiles y temporizadores. Recuperarla permite continuar si el juego estaba activo.

## Fase VII · Galactic Overlord

Tras Resistencia se conservan los 3600 puntos, las vidas y el escudo. **Enfrentar al jefe** inicia el cuarto nivel y limpia los proyectiles. El jefe tiene 30 puntos de resistencia y vale 1500 puntos. La victoria definitiva da **5100 puntos**.

El modelo jerárquico reúne fuselaje, alas, blindaje, núcleo, generadores y motores. El movimiento usa `x = 0.118 sin(1.45t)`, `y = 0.18 + 0.032 sin(2.2t + 0.5)` y rotaciones suaves. Aquí `t` es el tiempo activo acumulado con el multiplicador de cada fase.

| Resistencia | Ataque | Proyectiles | Intervalo | Velocidad | Movimiento |
| --- | --- | ---: | ---: | ---: | ---: |
| 21–30 | Dirigido | 1 | 1.65 s | 0.36 u/s | 1.00× |
| 11–20 | Abanico | 5 | 1.45 s | 0.41 u/s | 1.40× |
| 1–10 | Radial | 10 | 1.35 s | 0.46 u/s | 1.85× |

La dirección central es `normalize(Pjugador − Porigen)`. El abanico la rota por múltiplos de 15° con `(dx cos a − dy sin a, dx sin a + dy cos a)`. El radial usa `a = 2πi/n` y la dirección `(cos a, sin a, 0)`. Los tres patrones comparten el pool de 16 proyectiles, el daño de 25 y la colisión segmento–caja. Cambiar de fase reinicia el temporizador del siguiente ataque. Los impactos sobre las mallas del jefe reducen su resistencia una vez por disparo.

## Fase VIII · Shaders y efectos

El shader de energía se aplica al núcleo y los generadores del jefe, el escudo y los motores de la defensora. El vertex shader usa las matrices de Three.js para calcular `pclip = P · V · M · plocal`. Sus varyings interpolan la normal y dirección de vista y la altura mundial. El fragment shader calcula el pulso con `uTime`, mezcla tonos a partir de `uColor` y escala la transparencia con `uIntensity`. Los cascos conservan sus materiales Phong y los halos son auxiliares excluidos del raycasting.

El sistema de partículas dibuja hasta 192 puntos con un único `THREE.Points`. Cada punto integra `p += v · dt` y reduce su alfa según la proporción de vida restante. Los exploradores, interceptores y destructores emiten 14, 22 y 30 partículas de colores distintos. La explosión del jefe reserva espacio para 110 y puede terminar después de la victoria en el mismo bucle. El campo de 420 estrellas se genera una vez y se usa en el modo convencional. AR conserva el fondo transparente y el video.

En mezcla alfa convencional, `Cfinal = α·Cfuente + (1−α)·Cfondo`. Los halos, partículas y estelas usan mezcla aditiva, que suma `α·Cfuente` al fondo. Conservan la prueba de profundidad y desactivan `depthWrite` para que una superficie translúcida no bloquee los efectos dibujados detrás de ella. El material brillante aporta color a sus propios fragmentos. La iluminación de los cascos proviene de las luces compartidas.

## Fase IX · Interfaz y optimización

El menú ofrece vistas previas de los modelos procedurales, instrucciones AR y una sección académica. La vista previa renderiza al abrirse o cambiar de tamaño y libera su contexto al iniciar una sesión. El canvas de juego ocupa la ventana y el HUD se superpone. `fitDemoCamera` encuadra la formación con el espacio disponible entre el HUD, los controles y el panel técnico. En AR, el encuadre y la proyección los gestiona MindAR. Pantalla completa se activa desde el botón, sin solicitud automática.

Los indicadores cambian por eventos de campaña. El panel académico obtiene FPS, triángulos, llamadas, geometrías y texturas de `renderer.info` y del tiempo entre fotogramas. Cada sesión tiene un solo bucle y limita el delta a 50 ms. Se conservan los pools de 16 proyectiles y 192 partículas. El render convencional mantiene una relación de píxeles de 1 para acotar el coste. El menú carga su vista previa bajo demanda y Vite empaqueta los efectos aparte. Esta versión funciona en silencio y usa una configuración gráfica fija para mantener acotado el alcance.

## Arquitectura y estructura

```text
index.html              Menú, HUD, diálogos y panel técnico
src/                    Interfaz, escenas, campaña, modelos, combate y shaders
public/targets/         PNG original y .mind compilado
tests/state.test.js     Pruebas automatizadas
.github/workflows/      Workflow de GitHub Pages
vite.config.js          Compilación con rutas relativas
```

`main.js` crea y cierra una sesión convencional o AR. Ambas usan `createGame` para simular la campaña y publican eventos al HUD. En AR, la aplicación monta el juego como hijo del anclaje. Three.js renderiza la jerarquía y MindAR actualiza la pose a partir de la cámara.

### Módulos

| Archivo | Responsabilidad |
| --- | --- |
| `src/main.js` | Escenas, renderizado, cambios de modo, controles, cámara y anclaje |
| `src/interface.js` | HUD, pantallas de estado, panel técnico y encuadre convencional |
| `src/menu-preview.js` | Vista previa estática con los modelos de la campaña |
| `src/game.js` | Formación, simulación, combate, progresión y recursos de sesión |
| `src/combat.js` | Movimiento, proyectiles reutilizables y colisión segmento–AABB |
| `src/levels.js` | Formación, resistencia e intervalos por nivel |
| `src/boss.js` | Umbrales y direcciones de los ataques del jefe |
| `src/effects.js` | Shaders de energía y partículas, escudo y fondo estelar |
| `src/spaceship.js` | Modelos procedurales, geometría de alas y materiales compartidos |
| `src/technical.js` | Rayo y punto de impacto, cajas mundiales y métricas |
| `src/raycast.js` | Conversión a NDC, intersección y resolución de la nave |
| `src/state.js` | Puntuación, transiciones, escudo y vidas |
| `tests/state.test.js` | Pruebas de puntuación, raycasting y ciclo de la ronda |

## Mapa académico

| Concepto | Archivo y función o shader | Aplicación |
| --- | --- | --- |
| Vértices, índices, triangulación, normales y `BufferGeometry` | `src/spaceship.js` · `makeWings` y su función `face` | El proyecto define caras, orientación e índices. Three.js calcula las normales |
| Transformaciones jerárquicas y matriz de modelo | `src/spaceship.js` · `createShipModels`, `build` y `part` | Los grupos componen las matrices locales `T · R · S` de cada pieza |
| Matrices de vista y proyección | `src/interface.js` · `fitDemoCamera`; `src/effects.js` · `energyVertex` | Three.js actualiza la cámara convencional y suministra las matrices al shader |
| NDC, Raycasting e intersección rayo–malla | `src/raycast.js` · `pick` | El proyecto calcula NDC y resuelve la nave raíz. Three.js calcula el rayo y la intersección con la malla |
| AABB | `src/technical.js` · `updateBox`; `src/combat.js` · `createEnemyProjectiles` → `update` | `Box3` limita mallas visibles y representa el volumen de colisión expandido |
| Intersección segmento–caja | `src/combat.js` · `segmentIntersectsBox` | Se limita la intersección de Three.js al desplazamiento del proyectil |
| Vectores unitarios y distribución angular | `src/combat.js` · `movePlayer`; `src/boss.js` · `bossAttack` | Normalización del movimiento, rotación del abanico y direcciones del ataque radial |
| Funciones sinusoidales y delta time | `src/game.js` · `tick` y `animateShips`; `src/main.js` · `startLoop` | Oscilaciones dependientes del tiempo activo e integración limitada por fotograma |
| Vertex shader, fragment shader, uniforms y varyings | `src/effects.js` · `energyVertex`, `energyFragment` y `createEnergyEffects` → `update` | Transformación a clip, interpolación de normal, pulso, color y transparencia |
| Iluminación Phong | `src/spaceship.js` · `phong` dentro de `createShipModels` | Three.js calcula el sombreado a partir del material y de las luces |
| Alpha, mezcla aditiva y Z-buffer | `src/effects.js` · `createEnergyEffects` → `material`, `createParticles`; `src/game.js` · `createGame` | El aro usa alfa convencional. Los efectos aditivos respetan la prueba de profundidad y desactivan la escritura |
| Partículas y tiempo de vida | `src/effects.js` · `createParticles` → `emit`, `update` y `upload` | La aplicación integra posiciones, atenúa la opacidad y actualiza un buffer fijo |
| Image Tracking y anclajes | `src/main.js` · `startAR` | MindAR estima la pose y actualiza el anclaje 0. La aplicación monta la escena y pausa el combate al perder seguimiento |

## Fase X · GitHub Pages

1. Lleva el código y [el workflow](.github/workflows/deploy.yml) a la rama `main` del repositorio.
2. Abre **Settings → Pages → Build and deployment → Source** y elige **GitHub Actions**. [Guía oficial de GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
3. En **Actions**, ejecuta **Publicar en GitHub Pages** con **Run workflow**, o actualiza `main`. El workflow usa Node 22, ejecuta `npm ci`, `npm test` y `npm run build`, y publica `dist/` como artefacto de Pages.
4. Consulta la URL que devuelve el despliegue en Actions o en Pages. Para usar la cámara, abre el sitio mediante HTTPS o usa localhost en desarrollo.

Para verificar localmente la misma salida en un subdirectorio:

```bash
npm run build
npm run preview -- --host 127.0.0.1 --base /galactic-defense/
```

Abre `http://127.0.0.1:4173/galactic-defense/`. La base relativa de Vite, los enlaces del PNG y la carga del .mind funcionan bajo la ruta del proyecto.

## Preguntas para la exposición

- **¿Qué diferencia hay entre disparar y recibir un impacto?** El jugador proyecta un rayo desde la cámara y selecciona la malla más cercana. Los proyectiles enemigos prueban su recorrido contra la AABB expandida de la defensora.
- **¿Qué aporta el anclaje?** La formación vive en coordenadas locales. MindAR estima la pose y transforma el grupo completo respecto de la cámara.
- **¿Cómo se conserva la partida al perder el objetivo?** Los eventos de seguimiento bloquean la simulación y ocultan su grupo. Los temporizadores siguen el tiempo activo y la pausa manual se conserva aparte.
- **¿Qué modifica GLSL?** Calcula el pulso, el color y la transparencia de efectos auxiliares. El Raycaster sigue operando sobre los vértices de las superficies sólidas.

## Validación y limitaciones

- La instalación limpia con `npm ci` completó con Vite 6.4.6 y npm reportó 0 vulnerabilidades. Las 14 pruebas verifican puntuación, modos técnicos, colisiones, pausa, campaña completa, patrones del jefe, límites y recursos reutilizables. `npm run build` genera HTML, JavaScript, CSS y ambas representaciones del objetivo en `dist/`.
- Chrome headless comprobó la versión compilada en raíz y subdirectorio, cinco tamaños de ventana, pausa, cuatro modos técnicos, Raycasting a 380 px, los cuatro niveles, la victoria de 5100 puntos, Game Over y el reinicio. Pantalla completa se comprobó en ambos modos.
- La muestra de la interfaz final, con Invasión en pausa y cajas a 1000 × 800, registró 38 y 37 FPS, 8876 triángulos, 109 llamadas, 18 geometrías y 0 texturas. Las dos muestras previas fueron de 46 y 57 FPS con los mismos conteos de triángulos y llamadas. La interfaz final dibuja sobre un canvas de ventana completa y agrega una capa de pausa. Estas lecturas aisladas no establecen una mejora de FPS.
- Chrome comprobó el mensaje de permiso denegado y, tras concederlo, abrió la cámara, cargó el objetivo, inició la búsqueda y liberó el track al regresar al menú. También comprobó la liberación del contexto WebGL convencional. Se observó el aviso de compatibilidad de MindAR por `outputEncoding`. Queda comprobar con webcam y celular el reconocimiento real del PNG, el anclaje, el giro y desplazamiento de la imagen, Raycasting con el anclaje activo y la recuperación de la misma campaña.
- El despliegue queda preparado en el workflow. Su ejecución en GitHub depende de habilitar Pages en el repositorio.
