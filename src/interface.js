import {technicalModes} from './technical.js';
import {levels} from './levels.js';
import {bossConfig, bossPhase} from './boss.js';

export function createInterface() {
  const byId = id => document.getElementById(id);
  const menu = byId('menu');
  const header = byId('game-hud');
  const footer = byId('game-controls');
  const status = byId('status');
  const menuFeedback = byId('menu-feedback');
  const hud = byId('hud');
  const level = byId('level');
  const levelName = byId('level-name');
  const remaining = byId('remaining');
  const lives = byId('lives');
  const lifeIcons = [...lives.children];
  const shield = byId('shield');
  const shieldValue = byId('shield-value');
  const bossHud = byId('boss-hud');
  const bossHealthBar = byId('boss-health');
  const bossPattern = byId('boss-pattern');

  const overlay = byId('state-overlay');
  const stateTitle = byId('state-title');
  const stateDescription = byId('state-description');
  const summary = byId('state-summary');
  const resultScore = byId('result-score');
  const resultLevel = byId('result-level');
  const resultLives = byId('result-lives');
  const statePrimary = byId('state-primary');
  const stateMenu = byId('state-menu');
  const next = byId('next');
  const pause = byId('pause');
  const exit = byId('exit');
  const reset = byId('reset');
  const controlsExit = byId('controls-exit');

  const technicalPanel = byId('technical');
  const technicalButton = byId('technical-mode');
  const technicalToggle = byId('technical-toggle');
  const technicalTitle = byId('technical-title');
  const technicalStats = byId('technical-stats');
  const shotDetails = byId('shot-details');
  const shotDiagram = byId('shot-diagram');

  let view = 'menu';
  let action = 'reset';
  let playing = false;
  let technicalOpen = true;
  let currentTechnicalMode = 0;

  function setText(element, value) {
    const content = String(value);
    if (element.textContent !== content) element.textContent = content;
  }

  function setView(nextView) {
    view = nextView;
    playing = false;
    document.body.dataset.view = view;
    menu.hidden = view !== 'menu';
    header.hidden = footer.hidden = view !== 'game';
    overlay.hidden = true;
    status.hidden = menuFeedback.hidden = true;
    reset.hidden = controlsExit.hidden = view !== 'game';
    updateTechnicalVisibility();
  }

  function updateTechnicalVisibility() {
    const available = view === 'game' && currentTechnicalMode !== 0;
    technicalPanel.hidden = !available || !technicalOpen;
    technicalToggle.hidden = !available;
    technicalToggle.setAttribute('aria-expanded', String(!technicalPanel.hidden));
    setText(technicalToggle, technicalOpen ? 'Ocultar datos' : 'Mostrar datos');
  }

  function showMessage(message) {
    const messageElement = view === 'menu' ? menuFeedback : status;
    setText(messageElement, message);
    messageElement.hidden = !message;
  }

  function present(title, description, {primary, nextLabel, canContinue = true, canExit = true, result} = {}) {
    setText(stateTitle, title);
    setText(stateDescription, description);
    summary.hidden = !result;
    if (result) {
      setText(resultScore, result.score);
      setText(resultLevel, `${result.level + 1} / ${levels.length}`);
      setText(resultLives, result.lives);
    }
    statePrimary.hidden = !primary;
    if (primary) {
      action = primary.action;
      setText(statePrimary, primary.label);
    }
    next.hidden = !nextLabel;
    next.disabled = !canContinue;
    if (nextLabel) setText(next, nextLabel);
    stateMenu.hidden = !canExit;
    overlay.hidden = false;
  }

  function showNotice(title, description, canExit = false) {
    present(title, description, {canExit});
  }

  function updateHud(mode, trackingStatus, state, paused, bossHealth) {
    setText(hud, state.score);
    setText(level, `Nivel ${state.level + 1} / ${levels.length}`);
    setText(levelName, levels[state.level].name);
    setText(remaining, state.remaining);
    lives.setAttribute('aria-label', `${state.lives} de 3 vidas`);
    lifeIcons.forEach((icon, index) => icon.toggleAttribute('data-alive', index < state.lives));
    if (shield.value !== state.shield) shield.value = state.shield;
    setText(shieldValue, `${state.shield}%`);
    pause.disabled = !state.tracking || state.phase !== 'playing';
    setText(pause, paused ? 'Continuar' : 'Pausar');
    setText(exit, mode === 'ar' ? 'Salir de AR' : 'Inicio');
    setText(controlsExit, mode === 'ar' ? 'Salir de AR' : 'Volver al inicio');

    bossHud.hidden = bossHealth === undefined;
    if (bossHealth !== undefined) {
      if (bossHealthBar.value !== bossHealth) bossHealthBar.value = bossHealth;
      const phase = bossPhase(bossHealth);
      setText(bossPattern, phase >= 0
        ? `Fase ${phase + 1} · ${bossConfig.phases[phase].name} · ${bossHealth}/${bossConfig.health}`
        : 'Jefe derrotado');
    }

    if (view !== 'game') return;
    playing = state.tracking && !paused && state.phase === 'playing';
    const arStatus = mode === 'ar' && (state.tracking ? trackingStatus
      : `${trackingStatus} · ${trackingStatus === 'Seguimiento perdido' ? 'Partida pausada · vuelve a mostrar el PNG' : 'Muestra el PNG desde tu celular'}`);
    showMessage(mode === 'ar' ? arStatus : '');
    const incomingBoss = Boolean(levels[state.level + 1]?.boss);

    if (state.phase === 'won' || state.phase === 'lost') {
      const won = state.phase === 'won';
      present(won ? '¡Victoria! Misión completada' : 'Game Over',
        won ? 'Galactic Overlord ha caído.' : 'La defensora se quedó sin vidas.',
        {result: state, primary: {action: 'reset', label: 'Nueva partida'}});
    } else if (state.phase === 'cleared') {
      present(incomingBoss ? 'Galactic Overlord se aproxima' : 'Nivel completado',
        incomingBoss ? 'Resistencia completada. El jefe final aguarda.' : `Has despejado ${levels[state.level].name}.`,
        {nextLabel: incomingBoss ? 'Enfrentar al jefe' : 'Siguiente nivel', canContinue: state.tracking});
    } else if (paused && state.tracking) {
      present('Partida pausada', 'Pulsa P o continúa cuando estés listo.',
        {primary: {action: 'togglePause', label: 'Continuar'}});
    } else {
      overlay.hidden = true;
    }
  }

  const formatVector = values => values.map(value => value.toFixed(3)).join(', ');
  let displayedShot;

  function updateTechnical({mode, shot, counters}) {
    currentTechnicalMode = mode;
    setText(technicalButton, `Modo · ${technicalModes[mode]}`);
    setText(technicalTitle, technicalModes[mode]);
    updateTechnicalVisibility();
    setText(technicalStats, counters
      ? `${counters.fps} FPS · ${counters.activeEnemies} enemigos · ${counters.triangles} triángulos · ${counters.calls} llamadas de dibujo${counters.geometries === undefined ? '' : ` · ${counters.geometries} geometrías · ${counters.textures} texturas`}`
      : 'Midiendo rendimiento…');
    if (!shot && !displayedShot) return;
    if (shot === displayedShot) return;
    displayedShot = shot;
    shotDiagram.hidden = !shot;
    shotDetails.textContent = shot
      ? [
          `NDC (${formatVector(shot.ndc)})`,
          `Origen (${formatVector(shot.origin)})`,
          `Dirección (${formatVector(shot.direction)})`,
          shot.target ? `${shot.target} · t = ${shot.distance.toFixed(3)}` : 'Disparo sin impacto',
          shot.maxHealth > 1 ? `Resistencia ${shot.health}/${shot.maxHealth}` : '',
          shot.point ? `Impacto mundial (${formatVector(shot.point)})` : '',
        ].filter(Boolean).join('\n')
      : '';

    if (!shot) return;
    // La vista lateral deja ver el segmento que la cámara de juego mira de frente.
    const context = shotDiagram.getContext('2d');
    context.clearRect(0, 0, 240, 80);
    const length = Math.hypot(...shot.end.map((value, index) => value - shot.origin[index]));
    if (!length) return;
    const scale = 34 / length;
    const x = 120 + (shot.end[0] - shot.origin[0]) * scale;
    const y = 40 - (shot.end[2] - shot.origin[2]) * scale;
    context.strokeStyle = context.fillStyle = shot.point ? '#73ffd7' : '#ff9560';
    context.beginPath();
    context.moveTo(120, 40);
    context.lineTo(x, y);
    context.stroke();
    context.beginPath();
    context.arc(x, y, shot.point ? 4 : 2, 0, Math.PI * 2);
    context.fill();
    context.fillText('O', 125, 39);
    context.fillText('Vista XZ', 8, 14);
  }

  return {
    setView, showNotice, showMessage, updateHud, updateTechnical,
    isPlaying: () => playing,
    stateAction: () => action,
    toggleTechnical() {
      technicalOpen = !technicalOpen;
      updateTechnicalVisibility();
    },
  };
}

export function fitDemoCamera(camera, renderer, stage, hud, controls, technical) {
  const rect = stage.getBoundingClientRect();
  const width = Math.max(1, rect.width);
  const height = Math.max(1, rect.height);
  const top = hud.getBoundingClientRect().bottom - rect.top + 8;
  const controlsRect = controls.getBoundingClientRect();
  const technicalRect = technical.getBoundingClientRect();
  const sidePanel = !technical.hidden && width >= 1000;
  const left = sidePanel ? technicalRect.right - rect.left + 12 : 8;
  const right = width - 8;
  const bottom = (!technical.hidden && !sidePanel ? technicalRect.top : controlsRect.top) - rect.top - 8;
  const availableWidth = Math.max(width * .40, right - left);
  const availableHeight = Math.max(height * .34, bottom - top);
  const focal = height / (2 * Math.tan(camera.fov * Math.PI / 360));
  const distance = focal * Math.max(1.07 / availableWidth, 1.02 / availableHeight);

  // Desplazamos la cámara para centrar la formación entre el HUD y los controles.
  camera.aspect = width / height;
  camera.position.set((width / 2 - (left + right) / 2) * distance / focal,
    ((top + bottom) / 2 - height / 2) * distance / focal, distance + .12);
  camera.updateProjectionMatrix();
  const canvas = renderer.domElement;
  if (canvas.width !== width || canvas.height !== height) renderer.setSize(width, height);
}
