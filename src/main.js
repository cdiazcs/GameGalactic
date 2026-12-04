import * as LocalThree from 'three';
import {createGame} from './game.js';
import {movementKeys} from './combat.js';
import {createStarfield} from './effects.js';
import {createInterface, fitDemoCamera} from './interface.js';
import './style.css';

const stage = document.querySelector('#stage');
const menuArt = document.querySelector('#menu-art');
const header = document.querySelector('#game-hud');
const footer = document.querySelector('#game-controls');
const technicalPanel = document.querySelector('#technical');
const targetInput = document.querySelector('#target');
const arDialog = document.querySelector('#ar-dialog');
const demoButton = document.querySelector('#demo');
const arButton = document.querySelector('#ar');
const fullscreenButtons = [...document.querySelectorAll('#fullscreen, #menu-fullscreen, #controls-fullscreen')];
const ui = createInterface();
let menuPreview;
let switching = false;

const threeURL = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
const mindBase = 'https://cdn.jsdelivr.net/npm/mind-ar@1.2.5/dist/';
let session;

function closeSession() {
  if (!session) return;
  const {renderer, game, cleanup} = session;
  session = undefined;
  renderer.setAnimationLoop(null);
  try {
    game.dispose();
    ui.updateTechnical({mode: 0});
    cleanup();
  } finally {
    renderer.dispose();
    renderer.forceContextLoss();
    stage.replaceChildren();
  }
}

function startLoop(renderer, scene, camera, game) {
  let previous;
  renderer.setAnimationLoop(now => {
    const dt = previous === undefined ? 0 : (now - previous) / 1000;
    game.tick(dt);
    previous = now;
    renderer.render(scene, camera);
    game.afterRender(dt);
  });
}

function startDemo() {
  closeSession();
  const T = LocalThree;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(45, 1, .01, 100);
  const renderer = new T.WebGLRenderer({antialias: true});
  const root = new T.Group();
  scene.add(root);
  const removeStars = createStarfield(T, scene);
  stage.append(renderer.domElement);
  const resize = () => fitDemoCamera(camera, renderer, stage, header, footer, technicalPanel);
  const observer = new ResizeObserver(() => {
    document.documentElement.style.setProperty('--controls-height', `${footer.offsetHeight}px`);
    resize();
  });
  for (const element of [stage, header, footer, technicalPanel]) observer.observe(element);
  const game = createGame(T, root, camera, renderer,
    (state, paused, bossHealth) => ui.updateHud('demo', '', state, paused, bossHealth), ui.updateTechnical);
  session = {renderer, game, resize, cleanup() {
    observer.disconnect();
    removeStars();
  }};
  ui.setView('game');
  game.setTracking(true);
  resize();
  stage.focus();
  startLoop(renderer, scene, camera, game);
}

async function loadTarget() {
  const file = targetInput.files[0];
  if (file) return file.arrayBuffer();
  const response = await fetch(import.meta.env.BASE_URL + 'targets/game_target.mind');
  if (!response.ok || response.headers.get('content-type')?.includes('text/html')) {
    throw new Error('Compila game_target.png con el enlace «Compilar imagen» y selecciona el archivo .mind.');
  }
  return response.arrayBuffer();
}

async function loadAR() {
  try {
    const threeModule = mindBase + 'mindar-image-three.prod.js';
    const compilerModule = mindBase + 'mindar-image.prod.js';
    const [T, {Compiler}] = await Promise.all([
      import(/* @vite-ignore */ threeURL),
      import(/* @vite-ignore */ compilerModule),
    ]);
    const {MindARThree} = await import(/* @vite-ignore */ threeModule);
    if (T.REVISION !== '160' || T.sRGBEncoding === undefined || !MindARThree || !Compiler) {
      throw new Error('Dependencias incompatibles');
    }
    return {T, MindARThree, Compiler};
  } catch (error) {
    throw new Error('No se pudieron cargar MindAR 1.2.5 y Three.js 0.160.0. Revisa la conexión al CDN y la compatibilidad del navegador.', {cause: error});
  }
}

function createAR(MindARThree, imageTargetSrc, signal) {
  // MindAR 1.2.5 registra un resize que stop() no retira.
  const addListener = window.addEventListener;
  window.addEventListener = function (type, listener, options) {
    addListener.call(this, type, listener, type === 'resize' ? {signal} : options);
  };
  try {
    return new MindARThree({container: stage, imageTargetSrc, maxTrack: 1,
      uiLoading: 'no', uiScanning: 'no', uiError: 'no'});
  } finally {
    window.addEventListener = addListener;
  }
}

async function startCamera(ar) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {facingMode: 'environment'},
  });
  const video = document.createElement('video');
  ar.video = video;
  video.muted = true;
  video.playsInline = true;
  stage.append(video);
  video.srcObject = stream;
  await video.play();
}

function stopAR(ar) {
  try {
    if (ar.controller && ar.video?.srcObject) ar.stop();
  } finally {
    ar.video?.srcObject?.getTracks().forEach(track => track.stop());
    if (ar.video) ar.video.srcObject = null;
    ar.controller?.dispose();
  }
}

async function startAR() {
  closeSession();
  if (!window.isSecureContext) throw new Error('Abre la aplicación en localhost o HTTPS para usar la cámara.');
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('El navegador no ofrece acceso a la cámara.');
  ui.showNotice('Preparando realidad aumentada', 'Cargando MindAR y la imagen objetivo.');
  const buffer = await loadTarget();
  const {T, MindARThree, Compiler} = await loadAR();
  try {
    const [target] = new Compiler().importData(buffer);
    if (!target?.targetImage.width || !target.targetImage.height
      || !target.trackingData?.length || !target.matchingData?.length) throw new Error();
  } catch {
    throw new Error('Archivo .mind inválido o incompatible. Vuelve a compilar game_target.png.');
  }

  const url = URL.createObjectURL(new Blob([buffer]));
  const resize = new AbortController();
  let ar;
  let game;
  let timeout;
  let starting = true;
  let trackingStatus = 'Buscando imagen objetivo';
  try {
    ar = createAR(MindARThree, url, resize.signal);
    const {renderer, scene, camera, cssRenderer} = ar;
    cssRenderer.domElement.style.pointerEvents = 'none';
    const anchor = ar.addAnchor(0);
    const root = new T.Group();
    root.scale.setScalar(.88);
    root.visible = false;
    // Colocamos la formación en el plano XY del anclaje.
    anchor.group.add(root);
    game = createGame(T, root, camera, renderer, (state, paused, bossHealth) => {
      if (!starting) ui.updateHud('ar', trackingStatus, state, paused, bossHealth);
    }, ui.updateTechnical);
    anchor.onTargetFound = () => {
      root.visible = true;
      trackingStatus = 'Imagen detectada';
      game.setTracking(true);
    };
    anchor.onTargetLost = () => {
      root.visible = false;
      trackingStatus = 'Seguimiento perdido';
      game.setTracking(false);
    };
    ui.showNotice('Solicitando permiso de cámara', 'Autoriza el acceso en el navegador.');
    // El límite empieza cuando la cámara ya tiene permiso.
    const startTracking = ar._startAR.bind(ar);
    // La distribución de MindAR descarta el error original de la cámara.
    ar._startVideo = () => startCamera(ar);
    ar._startAR = () => Promise.race([
      startTracking(),
      new Promise((_, reject) => {
        timeout = setTimeout(() => reject(new Error('MindAR no pudo iniciar el seguimiento. Revisa el archivo .mind y WebGL.')), 30000);
      }),
    ]);
    await ar.start();
    starting = false;
    session = {renderer, game, resize: () => ar.resize(), cleanup() {
      anchor.onTargetFound = anchor.onTargetLost = null;
      resize.abort();
      stopAR(ar);
    }};
    ui.setView('game');
    game.setTracking(anchor.visible);
    stage.focus();
    startLoop(renderer, scene, camera, game);
  } catch (error) {
    resize.abort();
    if (ar) {
      for (const anchor of ar.anchors) anchor.onTargetFound = anchor.onTargetLost = null;
      game?.dispose();
      stopAR(ar);
      ar.renderer.dispose();
      ar.renderer.forceContextLoss();
    }
    stage.replaceChildren();
    throw error;
  } finally {
    clearTimeout(timeout);
    URL.revokeObjectURL(url);
  }
}

function cameraError(error) {
  const cameraErrors = {
    NotAllowedError: 'Permiso de cámara denegado. Habilítalo en el navegador e inténtalo de nuevo.',
    NotFoundError: 'No se encontró una cámara disponible.',
    NotReadableError: 'No se pudo abrir la cámara. Comprueba si otra aplicación la está usando.',
    OverconstrainedError: 'La cámara disponible no admite la configuración solicitada.',
    SecurityError: 'El navegador bloqueó el acceso a la cámara.',
  };
  return cameraErrors[error?.name] ?? error?.message ?? 'No se pudo iniciar la cámara.';
}

async function showMenu() {
  if (switching) return;
  closeSession();
  ui.setView('menu');
  demoButton.focus({preventScroll: true});
  if (menuPreview) return;
  try {
    const {createMenuPreview} = await import('./menu-preview.js');
    if (!menuPreview && document.body.dataset.view === 'menu') menuPreview = createMenuPreview(menuArt);
  } catch {
    // El menú sigue disponible si el navegador no puede crear un contexto WebGL.
  }
}

async function switchMode(start, errorTitle) {
  if (switching) return;
  switching = true;
  menuPreview?.();
  menuPreview = undefined;
  ui.setView('loading');
  ui.showNotice('Preparando la partida', 'Cargando el escenario.');
  try {
    await start();
  } catch (error) {
    closeSession();
    ui.showNotice(errorTitle, cameraError(error), true);
  } finally {
    switching = false;
  }
}

function runGameAction(action) {
  if (!session) return;
  session.game[action]();
  stage.focus();
}

demoButton.onclick = () => switchMode(startDemo, 'No se pudo iniciar el juego');
arButton.onclick = () => arDialog.showModal();
document.querySelector('#ar-start').onclick = () => {
  arDialog.close();
  switchMode(startAR, 'Error de cámara o seguimiento');
};
document.querySelector('#pause').onclick = () => runGameAction('togglePause');
document.querySelector('#state-primary').onclick = () => runGameAction(ui.stateAction());
document.querySelector('#reset').onclick = () => {
  document.querySelector('#controls-dialog').close();
  runGameAction('reset');
};
document.querySelector('#next').onclick = () => runGameAction('nextLevel');
document.querySelector('#technical-mode').onclick = () => runGameAction('cycleTechnicalMode');
document.querySelector('#technical-toggle').onclick = () => {
  ui.toggleTechnical();
  stage.focus();
};
for (const id of ['exit', 'state-menu', 'controls-exit']) {
  document.querySelector(`#${id}`).onclick = () => {
    document.querySelector('#controls-dialog').close();
    showMenu();
  };
}
for (const trigger of document.querySelectorAll('[data-dialog]')) {
  trigger.onclick = () => {
    if (session && ui.isPlaying()) session.game.togglePause();
    session?.game.clearMovement();
    document.getElementById(trigger.dataset.dialog).showModal();
  };
}
for (const button of fullscreenButtons) {
  button.hidden = !document.fullscreenEnabled;
  button.onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      ui.showMessage('Pantalla completa no disponible');
    }
    if (session && !button.closest('dialog')) stage.focus();
  };
}
document.addEventListener('fullscreenchange', () => {
  const fullscreen = Boolean(document.fullscreenElement);
  for (const button of fullscreenButtons) {
    button.setAttribute('aria-pressed', String(fullscreen));
    button.textContent = fullscreen ? 'Salir de pantalla completa' : 'Pantalla completa';
  }
  requestAnimationFrame(() => session?.resize());
});

window.addEventListener('keydown', event => {
  const game = session?.game;
  if (!game || event.ctrlKey || event.metaKey || event.altKey
    || event.target.closest?.('button, a, summary, input, textarea, select, dialog, [contenteditable]')) return;
  if (Object.hasOwn(movementKeys, event.code)) {
    event.preventDefault();
    if (!event.repeat) game.setMovement(event.code, true);
  } else if (!event.repeat && event.code === 'KeyT') {
    game.cycleTechnicalMode();
  } else if (!event.repeat && event.code === 'KeyP') {
    game.togglePause();
  }
});
window.addEventListener('keyup', event => session?.game.setMovement(event.code, false));
window.addEventListener('blur', () => session?.game.clearMovement());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) session?.game.clearMovement();
});

showMenu();
