import {createShipModels, enemyTypes} from './spaceship.js';
import {createTechnicalView, technicalModes} from './technical.js';
import {pick} from './raycast.js';
import {advanceLevel, damagePlayer, defeatEnemy, initialCampaign} from './state.js';
import {invulnerabilityTime, levels} from './levels.js';
import {bossAttack, bossPhase} from './boss.js';
import {createEnergyEffects, createParticles} from './effects.js';
import {createEnemyProjectiles, movePlayer, movementKeys, playerStart} from './combat.js';

export function createGame(T, root, camera, renderer, onHud, onTechnical = () => {}) {
  let state = initialCampaign();
  let paused = false;
  let elapsed = 0;
  let mode = 0;
  let attackTime = 0;
  let nextColumn = 0;
  let invulnerable = 0;
  const keys = new Set();
  const playerDirection = new T.Vector3();
  const previousPlayer = new T.Vector3();
  const ships = [];
  const attackDirection = new T.Vector3();
  const attackOrigin = new T.Vector3();
  const impactPosition = new T.Vector3();
  let boss;
  const canvas = renderer.domElement;
  const ray = new T.Raycaster();
  const cursor = new T.Vector2();
  const gameCanRun = () => state.tracking && !paused && state.phase === 'playing';
  const notify = () => onHud(state, paused, boss?.userData.health);

  const light = new T.DirectionalLight(0xffffff, 2);
  light.position.set(1, 2, 3);
  const ambient = new T.AmbientLight(0xaacfff, 1);
  const ring = new T.Mesh(
    new T.RingGeometry(.49, .5, 64),
    new T.MeshBasicMaterial({color: 0x46cfff, side: T.DoubleSide, transparent: true, opacity: .5}),
  );
  root.add(light, ambient, ring);


  const models = createShipModels(T);
  const technical = createTechnicalView(T, root, onTechnical);
  const defender = models.create('defender');
  const projectiles = createEnemyProjectiles(T, root, technical.removeBox);
  defender.position.set(...playerStart);
  defender.scale.setScalar(.55);
  root.add(defender);
  const particles = createParticles(T, root);
  const energy = createEnergyEffects(T, defender);

  function releaseShip(ship) {
    technical.removeBox(ship);
    ship.removeFromParent();
  }

  function clearRound() {
    projectiles.clear();
    energy.clear();
    particles.clear();
    ships.forEach(releaseShip);
    ships.length = 0;
    boss = undefined;
  }

  function startLevel() {
    clearRound();
    elapsed = 0;
    paused = false;
    nextColumn = 0;
    invulnerable = 0;
    keys.clear();
    technical.reset();
    models.animate(0);
    defender.rotation.y = 0;
    defender.scale.setScalar(.55);
    defender.position.set(...playerStart);

    const level = levels[state.level];
    if (level.boss) {
      boss = models.create('boss');
      Object.assign(boss.userData, {id: 1, health: level.boss.health, maxHealth: level.boss.health,
        points: level.boss.points, active: true, flash: 0, scale: 1});
      boss.position.set(0, .18, .06);
      energy.attachBoss(boss);
      energy.update(0, 0, level.boss.phases[0].energy);
      root.add(boss);
      ships.push(boss);
      attackTime = level.boss.phases[0].interval;
      notify();
      return;
    }
    attackTime = level.interval;
    for (let i = 0; i < state.remaining; i++) {
      const row = Math.floor(i / level.columns);
      const column = i % level.columns;
      const ship = models.create(enemyTypes[row]);
      const health = level.health[row];
      const x = (column - (level.columns - 1) / 2) * level.spacing;
      const base = new T.Vector3(x, .24 - row * .18, .06);
      Object.assign(ship.userData, {id: i + 1, column, base, health, maxHealth: health,
        points: 100, active: true, flash: 0, scale: level.scale, phase: i});
      ship.position.copy(base);
      ship.scale.setScalar(level.scale);
      root.add(ship);
      ships.push(ship);
    }
    notify();
  }

  function reset() {
    state = initialCampaign(state.tracking);
    startLevel();
  }

  function nextLevel() {
    const next = advanceLevel(state);
    if (next === state) return;
    state = next;
    startLevel();
  }

  function setTracking(tracking) {
    state = {...state, tracking};
    if (!tracking) keys.clear();
    technical.setTracking(tracking);
    notify();
  }

  function togglePause() {
    if (!state.tracking || state.phase !== 'playing') return;
    paused = !paused;
    keys.clear();
    notify();
  }

  function setMovement(code, pressed) {
    if (!Object.hasOwn(movementKeys, code)) return false;
    if (!pressed) keys.delete(code);
    else if (gameCanRun()) keys.add(code);
    return true;
  }

  function shoot(event) {
    if (event.button !== 0 || !event.isPrimary || !gameCanRun()) return;
    root.updateWorldMatrix(true, true);
    const result = pick(event, canvas, camera, ships, ray, cursor);
    if (!result) return;
    const {ship, intersection} = result;
    if (ship) {
      const data = ship.userData;
      const previousPhase = ship === boss ? bossPhase(data.health) : -1;
      data.health--;
      data.flash = .16;
      ship.scale.setScalar(data.scale * 1.1);
      const currentPhase = ship === boss ? bossPhase(data.health) : -1;
      if (currentPhase >= 0 && currentPhase !== previousPhase) {
        attackTime = levels[state.level].boss.phases[currentPhase].interval;
      }
    }
    technical.recordShot(camera, cursor, ray, result);
    if (!ship) return;
    if (ship.userData.health > 0) {
      impactPosition.copy(intersection.point);
      particles.emit('impact', root.worldToLocal(impactPosition));
      if (ship === boss) notify();
      return;
    }

    if (ship === boss) energy.removeBoss();
    particles.emit(ship.userData.type, ship.position);
    ships.splice(ships.indexOf(ship), 1);
    releaseShip(ship);
    ship.userData.active = false;
    state = defeatEnemy(state, ship.userData.points);
    if (state.phase !== 'playing') {
      keys.clear();
      projectiles.clear();
    }
    notify();
  }

  function cycleTechnicalMode() {
    mode = (mode + 1) % technicalModes.length;
    models.setWireframe(mode === 3);
    energy.setWireframe(mode === 3);
    technical.setMode(mode);
    technical.update(0, ships, defender, projectiles.active);
  }

  function tick(dt) {
    const step = Math.min(Math.max(dt, 0), .05);
    if (gameCanRun()) {
      const level = levels[state.level];
      previousPlayer.copy(defender.position);
      movePlayer(defender.position, playerDirection, keys, step);
      invulnerable = Math.max(0, invulnerable - step);
      defender.scale.setScalar(invulnerable > 0 ? .55 * (1 + .10 * Math.sin(invulnerable * 20)) : .55);
      const phase = boss ? bossPhase(boss.userData.health) : -1;
      const pattern = phase >= 0 ? level.boss.phases[phase] : level;
      animateShips(step, pattern.movement);
      attackTime -= step;
      if (attackTime <= 0) {
        if (boss) {
          attackOrigin.copy(boss.position);
          if (phase < 2) attackOrigin.y -= .15;
          bossAttack(attackOrigin, defender.position, phase, attackDirection, projectiles.launchDirection);
        } else {
          fireEnemy(level);
        }
        attackTime += pattern.interval;
      }
      projectiles.update(step, previousPlayer, defender.position, receiveHit);
    }
    if (state.tracking && !paused) {
      particles.update(step);
      const phase = boss ? bossPhase(boss.userData.health) : -1;
      const protection = state.phase === 'playing' ? invulnerable : 0;
      energy.update(step, protection, phase >= 0 ? levels[state.level].boss.phases[phase].energy : 0);
    }
    technical.update(dt, ships, defender, projectiles.active);
  }

  function fireEnemy(level) {
    let shooter;
    let closestColumn = level.columns;
    for (let i = ships.length - 1; i >= 0; i--) {
      const ship = ships[i];
      const offset = (ship.userData.column - nextColumn + level.columns) % level.columns;
      if (offset >= closestColumn) continue;
      closestColumn = offset;
      shooter = ship;
    }
    if (!shooter) return;
    nextColumn = (shooter.userData.column + 1) % level.columns;
    projectiles.launch(shooter.position, defender.position, level.projectileSpeed);
  }

  function receiveHit(damage) {
    const next = damagePlayer(state, damage, invulnerable);
    if (next === state) return;
    energy.hit();
    const previousLives = state.lives;
    state = next;
    if (state.lives < previousLives && state.lives > 0) invulnerable = invulnerabilityTime;
    if (state.phase === 'lost') {
      keys.clear();
      projectiles.clear();
      notify();
      return false;
    }
    notify();
  }

  function animateShips(step, movement) {
    elapsed += step * movement;
    models.animate(elapsed);
    defender.rotation.y = .12 * Math.sin(elapsed * 1.8);
    const lateral = .035 * Math.sin(elapsed * 2);
    for (const ship of ships) {
      const data = ship.userData;
      const {base, phase, type} = data;
      if (data.flash > 0) {
        data.flash = Math.max(0, data.flash - step);
        ship.scale.setScalar(data.scale * (1 + .10 * data.flash / .16));
      }
      if (ship === boss) {
        ship.position.x = .118 * Math.sin(elapsed * 1.45);
        ship.position.y = .18 + .032 * Math.sin(elapsed * 2.2 + .5);
        ship.rotation.y = .24 * Math.sin(elapsed * 1.65);
        ship.rotation.z = .11 * Math.sin(elapsed * 1.12);
        continue;
      }
      ship.position.x = base.x + lateral;
      if (type === 'scout') {
        ship.position.y = base.y + .016 * Math.sin(elapsed * 3.2 + phase);
        ship.rotation.z = .14 * Math.sin(elapsed * 2 + phase);
      } else if (type === 'interceptor') {
        ship.position.y = base.y + .012 * Math.sin(elapsed * 4 + phase);
        ship.rotation.y = .30 * Math.sin(elapsed * 2.8 + phase);
      } else {
        ship.position.y = base.y + .010 * Math.sin(elapsed * 2 + phase);
        ship.rotation.x = .16 * Math.sin(elapsed * 1.6 + phase);
      }
    }
  }

  function dispose() {
    canvas.removeEventListener('pointerdown', shoot);
    clearRound();
    projectiles.dispose();
    technical.dispose();
    models.dispose();
    defender.removeFromParent();
    particles.dispose();
    energy.dispose();
    ring.geometry.dispose();
    ring.material.dispose();
    root.remove(light, ambient, ring);
    root.removeFromParent();
  }

  function afterRender(dt) {
    technical.measure(dt, renderer.info, state.remaining);
  }

  reset();
  canvas.addEventListener('pointerdown', shoot);
  return {reset, nextLevel, setTracking, togglePause, setMovement, clearMovement: () => keys.clear(),
    cycleTechnicalMode, tick, afterRender, dispose};
}
