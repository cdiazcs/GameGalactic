# Galactic Defense — AR Space Invaders

Proyecto de Computación Gráfica de la Universidad Nacional de Ingeniería (UNI).

**Autor:** Cristian Díaz  
**Carrera:** Ciencia de la Computación  
**Curso:** Computación Gráfica  
**Periodo:** 2026-II

## Descripción

Galactic Defense es un videojuego de combate espacial tridimensional que integra realidad aumentada mediante MindAR y selección de objetos mediante Raycasting.

El jugador controla una nave defensora, elimina enemigos, esquiva proyectiles y supera cuatro niveles hasta enfrentarse a Galactic Overlord.

El proyecto aplica conceptos de Computación Gráfica mediante el modelado procedural de naves, transformaciones geométricas, iluminación, shaders, animaciones y detección de colisiones.

## Tecnologías

| Tecnología | Aplicación |
|---|---|
| JavaScript | Lógica del videojuego |
| HTML y CSS | Interfaz gráfica |
| Three.js 0.160.0 | Modelado y renderizado 3D |
| MindAR 1.2.5 | Realidad aumentada |
| WebGL | Renderizado mediante GPU |
| GLSL | Shaders personalizados |
| Vite 6.4.6 | Desarrollo y compilación |
| GitHub Actions | Despliegue automatizado |

## Características

- Modelado procedural de naves tridimensionales.
- Raycasting para seleccionar y eliminar enemigos.
- Realidad aumentada mediante reconocimiento de imágenes.
- Campaña de cuatro niveles con dificultad progresiva.
- Sistema de vidas, escudo, proyectiles y colisiones.
- Jefe final con tres patrones de ataque.
- Shaders personalizados y sistema de partículas.
- Modos académicos para visualizar rayos, cajas envolventes y mallas.
- Interfaz adaptable y modo de pantalla completa.

## Arquitectura

El proyecto utiliza una arquitectura modular que separa el renderizado, la lógica del videojuego, la interfaz y los efectos gráficos.

Los modos convencional y realidad aumentada comparten el mismo motor de juego. La diferencia principal está en la cámara y el sistema de coordenadas utilizado para posicionar la escena.

```mermaid
flowchart TD
    A[Interfaz de usuario] --> B[main.js]

    B --> C[Modo convencional]
    B --> D[Modo realidad aumentada]

    C --> E[Cámara Three.js]
    D --> F[MindAR - Image Tracking]
    F --> G[Anclaje 3D]

    E --> H[Motor del videojuego]
    G --> H

    H --> I[Modelado procedural]
    H --> J[Raycasting]
    H --> K[Combate y colisiones]
    H --> L[Niveles y estados]
    H --> M[Shaders y partículas]

    I --> N[Three.js / WebGL]
    J --> N
    K --> N
    L --> N
    M --> N

    N --> O[Renderizado final]
```

## Estructura del proyecto

```text
AR-Space-Invaders/
├── .github/
│   └── workflows/
│       └── deploy.yml
├── public/
│   └── targets/
│       ├── game_target.png
│       └── game_target.mind
├── src/
│   ├── main.js
│   ├── game.js
│   ├── spaceship.js
│   ├── raycast.js
│   ├── combat.js
│   ├── levels.js
│   ├── boss.js
│   ├── effects.js
│   ├── technical.js
│   ├── interface.js
│   ├── menu-preview.js
│   ├── state.js
│   └── style.css
├── tests/
│   └── state.test.js
├── index.html
├── package.json
├── package-lock.json
├── vite.config.js
├── .gitignore
└── README.md
```

### Módulos principales

| Archivo | Responsabilidad |
|---|---|
| `main.js` | Inicialización de escenas, cámara y MindAR |
| `game.js` | Simulación y lógica general del videojuego |
| `spaceship.js` | Generación procedural de naves |
| `raycast.js` | Selección e intersección con objetos 3D |
| `combat.js` | Movimiento, proyectiles y colisiones |
| `levels.js` | Configuración de niveles |
| `boss.js` | Comportamiento y ataques del jefe final |
| `effects.js` | Shaders, partículas y efectos visuales |
| `technical.js` | Visualización de conceptos gráficos |
| `interface.js` | HUD, menús y controles |
| `menu-preview.js` | Vista previa de los modelos 3D |
| `state.js` | Puntuación, vidas y estados de la partida |

## Instalación y ejecución

Requisitos:

- Node.js 22.
- npm.
- Navegador compatible con WebGL.
- Cámara para utilizar realidad aumentada.

```bash
npm ci
npm run dev
```

Abrir la dirección indicada por Vite, normalmente:

```text
http://127.0.0.1:5173/
```

## Controles

| Control | Acción |
|---|---|
| WASD / Flechas | Mover la nave |
| Clic | Disparar mediante Raycasting |
| P | Pausar o reanudar |
| T | Cambiar modo académico |
| Reiniciar | Iniciar una nueva campaña |
| Pantalla completa | Ampliar el área de juego |

## Realidad aumentada

MindAR reconoce una imagen previamente registrada y estima su posición y orientación respecto a la cámara.

Las naves se agrupan dentro de un anclaje tridimensional, permitiendo que el escenario acompañe el movimiento de la imagen.

Para utilizar este modo:

1. Descargar `public/targets/game_target.png` al celular.
2. Seleccionar **Jugar en realidad aumentada**.
3. Activar la cámara y conceder los permisos.
4. Mostrar la imagen desde el celular frente a la cámara.
5. Interactuar con las naves mediante el ratón.

El repositorio incluye el archivo `game_target.mind` compilado. Puede regenerarse utilizando el [compilador oficial de MindAR](https://hiukim.github.io/mind-ar-js-doc/tools/compile/).

Cuando se pierde el seguimiento, la lógica del juego pausa la partida y conserva su estado para continuar al recuperar la imagen.

La cámara requiere localhost o una conexión HTTPS.

## Niveles

| Nivel | Nombre | Enemigos | Puntos |
|---|---|---:|---:|
| 1 | Invasión | 9 | 900 |
| 2 | Contraataque | 12 | 1200 |
| 3 | Resistencia | 15 | 1500 |
| 4 | Galactic Overlord | 1 | 1500 |
| **Total** | | **37** | **5100** |

La partida comienza con tres vidas y 100 puntos de escudo. La dificultad aumenta mediante la velocidad de movimiento, resistencia de los enemigos y frecuencia de los proyectiles.

El jefe final tiene 30 puntos de resistencia y utiliza tres patrones de ataque: dirigido, abanico y radial.

## Conceptos de Computación Gráfica

| Concepto | Implementación |
|---|---|
| Vértices, índices y triangulación | Geometrías personalizadas mediante BufferGeometry |
| Normales | Iluminación de superficies |
| Transformaciones geométricas | Traslación, rotación y escalado de naves |
| Transformaciones jerárquicas | Composición de fuselaje, alas y motores |
| Matrices de vista y proyección | Visualización de la escena |
| Raycasting | Intersección del rayo con las mallas |
| Coordenadas NDC | Conversión de la posición del cursor |
| AABB | Cajas envolventes y detección de colisiones |
| Vectores unitarios | Movimiento y dirección de proyectiles |
| Funciones sinusoidales | Animaciones de enemigos |
| Delta time | Movimiento independiente de los FPS |
| Iluminación Phong | Materiales de las naves |
| Vertex Shader | Transformación de vértices |
| Fragment Shader | Color, intensidad y transparencia |
| Alpha y Additive Blending | Escudos, partículas y efectos de energía |
| Z-buffer | Prueba de profundidad |
| Image Tracking | Seguimiento de imágenes con MindAR |

### Fundamentos matemáticos

**Transformación de objetos**

```text
M = T · R · S
```

**Pipeline gráfico**

```text
Pclip = P · V · M · Plocal
```

**Raycasting**

```text
R(t) = O + tD
```

El rayo parte de la cámara y permite identificar la malla intersectada por el cursor.

**Movimiento**

```text
P(t + dt) = P(t) + V · dt
```

**Distribución angular de proyectiles**

```text
θ = 2πi / n
D = (cos θ, sin θ, 0)
```

**Composición alfa**

```text
Cfinal = α · Cfuente + (1 − α) · Cfondo
```

## Modos académicos

La tecla **T** permite alternar entre cuatro modos de visualización.

| Modo | Descripción |
|---|---|
| Normal | Renderizado con materiales e iluminación |
| Raycasting | Visualización del rayo y punto de impacto |
| Bounding Box | Cajas envolventes de los objetos |
| Wireframe | Triangulación de las mallas |

El panel técnico también muestra coordenadas NDC, origen y dirección del rayo, distancia de intersección, FPS, triángulos y llamadas de dibujo.

## Optimización

Para reducir el consumo de recursos gráficos se utilizan:

- Geometrías y materiales compartidos.
- Pool de hasta 16 proyectiles.
- Buffer reutilizable de hasta 192 partículas.
- Un único bucle de animación por sesión.
- Delta time limitado a 50 ms.
- Liberación de recursos WebGL y cámara al cambiar de modo.

## Pruebas

```bash
npm test
npm run build
```

La versión actual cuenta con 14 pruebas automatizadas superadas y una compilación de producción exitosa.

Se validó la campaña completa, incluyendo la victoria con 5100 puntos, las colisiones, los modos académicos y el funcionamiento de los shaders.

La inicialización y liberación de la cámara fueron comprobadas. Queda pendiente validar el seguimiento físico de la imagen desde un celular y la interacción con el anclaje activo.

## Despliegue

El proyecto incluye un workflow de GitHub Actions para ejecutar las pruebas, compilar y publicar automáticamente la carpeta `dist/` en GitHub Pages.

Para generar la versión de producción localmente:

```bash
npm run build
npm run preview
```

Para publicar en GitHub Pages, seleccionar **Settings → Pages → GitHub Actions** y ejecutar el workflow de despliegue.

## Conclusión

El desarrollo de Galactic Defense permitió integrar los fundamentos de Computación Gráfica en un videojuego interactivo, aplicando modelado procedural, transformaciones, Raycasting, colisiones y shaders.

La integración con MindAR permite reutilizar la misma lógica tridimensional en un entorno de realidad aumentada, diferenciando el procesamiento de la escena virtual del seguimiento de imágenes reales.

---

