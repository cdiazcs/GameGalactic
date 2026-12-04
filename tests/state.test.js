import {test} from 'node:test';import assert from 'node:assert/strict';import {initialState,hit} from '../src/state.js';
test('pausa impide impactos',()=>assert.deepEqual(hit(initialState()),initialState()));
test('impacto suma 100',()=>assert.deepEqual(hit({...initialState(),tracking:true}),{score:100,remaining:8,tracking:true}));
test('victoria impide sumar',()=>{let s={...initialState(),tracking:true};for(let i=0;i<12;i++)s=hit(s);assert.equal(s.score,900);assert.equal(s.remaining,0);});

test('la misma partida conserva impactos al pausar o perder el seguimiento y se puede reiniciar', async () => {
  const T = await import('three');
  const {createGame} = await import('../src/game.js');
  const canvas = new EventTarget();
  canvas.getBoundingClientRect = () => ({left: 30, top: 40, width: 400, height: 400});
  const root = new T.Group();
  const camera = new T.PerspectiveCamera(45, 1, .01, 100);
  camera.position.z = 2;
  let state;
  const game = createGame(T, root, camera, {domElement: canvas}, value => { state = value; });
  const shoot = (x = 230, y = 225) => canvas.dispatchEvent(Object.assign(
    new Event('pointerdown'), {button: 0, isPrimary: true, clientX: x, clientY: y},
  ));
  const shipCount = () => root.children.filter(object => object.userData.id).length;

  assert.equal(shipCount(), 9);
  shoot();
  assert.equal(state.score, 0);
  game.setTracking(true);
  game.togglePause();
  shoot();
  assert.equal(state.score, 0);
  game.togglePause();
  shoot();
  shoot();
  assert.equal(state.score, 100);
  assert.equal(shipCount(), 8);

  game.setTracking(false);
  shoot(160);
  assert.equal(state.score, 100);
  game.setTracking(true);
  shoot(160);
  assert.equal(state.score, 200);

  game.reset();
  game.reset();
  assert.equal(shipCount(), 9);
  assert.equal(state.score, 0);
  shoot();
  assert.equal(state.score, 100);
  game.dispose();
  assert.equal(root.children.length, 0);
  shoot(160);
  assert.equal(state.score, 100);
});

test('las ayudas técnicas usan coordenadas mundiales y los modelos comparten recursos por sesión', async () => {
  const T = await import('three');
  const {createGame} = await import('../src/game.js');
  const scene = new T.Scene();
  const anchor = new T.Group();
  anchor.position.set(.04, -.03, -.1);
  anchor.rotation.z = .22;
  anchor.scale.setScalar(.88);
  const root = new T.Group();
  scene.add(anchor);
  anchor.add(root);

  const canvas = new EventTarget();
  canvas.getBoundingClientRect = () => ({left: 30, top: 40, width: 400, height: 400});
  const camera = new T.PerspectiveCamera(45, 1, .01, 100);
  camera.position.z = 2;
  camera.updateMatrixWorld();
  let readout;
  let state;
  const renderer = {domElement: canvas, info: {render: {triangles: 42, calls: 7}}};
  const game = createGame(T, root, camera, renderer, value => { state = value; },
    value => { readout = value; });
  const enemy = id => root.children.find(object => object.userData.id === id);
  const firstMesh = ship => ship.children[0].children[0];
  const fireAt = world => {
    const ndc = world.clone().project(camera);
    canvas.dispatchEvent(Object.assign(new Event('pointerdown'), {
      button: 0, isPrimary: true, clientX: 230 + ndc.x * 200, clientY: 240 - ndc.y * 200,
    }));
  };

  assert.deepEqual(new Set([enemy(1), enemy(4), enemy(7)].map(ship => ship.userData.type)),
    new Set(['scout', 'interceptor', 'destroyer']));
  const wing = enemy(4).getObjectByName('Alas').children[0].geometry;
  assert.ok(wing.index.count > 0);
  const normals = wing.getAttribute('normal');
  assert.equal(normals.getZ(0), 1);
  assert.equal(normals.getZ(3), -1);
  const material = firstMesh(enemy(4)).material;
  const geometry = firstMesh(enemy(4)).geometry;
  assert.equal(firstMesh(enemy(5)).material, material);
  assert.equal(firstMesh(enemy(5)).geometry, geometry);
  let disposed = 0;
  geometry.addEventListener('dispose', () => disposed++);

  game.setTracking(true);
  game.cycleTechnicalMode();
  fireAt(new T.Vector3(.65, .5, 0));
  assert.equal(state.score, 0);
  assert.equal(readout.shot.point, undefined);
  const target = enemy(5).getObjectByName('Cabina').children[0];
  fireAt(target.getWorldPosition(new T.Vector3()));
  assert.equal(state.score, 100);
  assert.equal(disposed, 0);
  assert.match(readout.shot.target, /Interceptor #5/);
  const {origin, direction, distance, point} = readout.shot;
  const expected = new T.Vector3(...origin).addScaledVector(new T.Vector3(...direction), distance);
  assert.ok(expected.distanceTo(new T.Vector3(...point)) < 1e-9);
  const aids = scene.children.find(object => object !== anchor);
  const marker = aids.children.find(object => object.isMesh);
  assert.ok(marker.getWorldPosition(new T.Vector3()).distanceTo(expected) < 1e-9);
  game.setTracking(false);
  assert.equal(aids.visible, false);
  assert.equal(readout.shot, undefined);
  game.setTracking(true);

  game.cycleTechnicalMode();
  const boxes = () => aids.children.filter(object => object.type === 'Box3Helper');
  assert.equal(boxes().length, 9);
  const firstBox = boxes()[0].box.clone();
  game.tick(.04);
  assert.equal(firstBox.equals(boxes()[0].box), false);
  game.afterRender(.4);
  assert.equal(readout.counters.activeEnemies, 8);
  assert.equal(readout.counters.triangles, 42);
  game.cycleTechnicalMode();
  assert.equal(boxes().length, 0);
  assert.equal(material.wireframe, true);
  game.reset();
  assert.equal(firstMesh(enemy(5)).material, material);
  assert.equal(material.wireframe, true);
  game.cycleTechnicalMode();
  assert.equal(material.wireframe, false);
  game.dispose();
  assert.equal(disposed, 1);
  assert.deepEqual(scene.children, [anchor]);
});

test('el movimiento usa la misma velocidad diagonal y respeta la región defensiva', async () => {
  const {Vector3} = await import('three');
  const {movePlayer, playerStart} = await import('../src/combat.js');
  const start = new Vector3(...playerStart);
  const horizontal = start.clone();
  const diagonal = start.clone();
  const direction = new Vector3();
  movePlayer(horizontal, direction, new Set(['KeyD']), .1);
  movePlayer(diagonal, direction, new Set(['ArrowRight', 'KeyD', 'ArrowUp']), .1);
  assert.ok(Math.abs(horizontal.distanceTo(start) - diagonal.distanceTo(start)) < 1e-10);
  assert.equal(diagonal.z, start.z);
  movePlayer(diagonal, direction, new Set(['ArrowRight', 'KeyW']), 20);
  assert.deepEqual(diagonal.toArray(), [.43, -.198, start.z]);
  movePlayer(diagonal, direction, new Set(['ArrowLeft', 'KeyS']), 20);
  assert.deepEqual(diagonal.toArray(), [-.43, -.414, start.z]);
});

test('los proyectiles avanzan por delta time, comprueban el segmento y se reciclan tras un impacto', async () => {
  const T = await import('three');
  const {createEnemyProjectiles, segmentIntersectsBox} = await import('../src/combat.js');
  const bounds = new T.Box3(new T.Vector3(-1, -1, -1), new T.Vector3(1, 1, 1));
  const ray = new T.Ray();
  const direction = new T.Vector3();
  const intersection = new T.Vector3();
  const intersects = (start, end) => segmentIntersectsBox(new T.Vector3(...start),
    new T.Vector3(...end), bounds, ray, direction, intersection);
  assert.equal(intersects([0, 3, 0], [0, -3, 0]), true);
  assert.equal(intersects([0, 3, 2], [0, -3, 2]), false);
  assert.equal(intersects([0, 3, 0], [0, 2, 0]), false);
  assert.equal(intersects([0, 0, 0], [0, 0, 0]), true);

  const root = new T.Group();
  const projectiles = createEnemyProjectiles(T, root, () => {});
  const player = new T.Vector3(0, -.351, .06);
  projectiles.launch(new T.Vector3(0, .14, .06), player, .5);
  const mesh = projectiles.active[0].mesh;
  const damage = [];
  const receive = value => damage.push(value);
  projectiles.update(.2, player, player, receive);
  assert.ok(Math.abs(mesh.position.y - .04) < 1e-10);
  assert.deepEqual(damage, []);
  projectiles.update(1, player, player, receive);
  projectiles.update(1, player, player, receive);
  assert.deepEqual(damage, [25]);
  assert.equal(projectiles.active.length, 0);
  projectiles.launch(new T.Vector3(.3, .14, .06), new T.Vector3(.3, -.35, .06), .5);
  assert.equal(projectiles.active[0].mesh, mesh);
  projectiles.update(2, player, player, receive);
  assert.deepEqual(damage, [25]);
  assert.equal(root.children.length, 0);
  projectiles.dispose();
});

test('el escudo protege tres vidas y la invulnerabilidad impide daño adicional', async () => {
  const {initialCampaign, damagePlayer} = await import('../src/state.js');
  let state = initialCampaign(true);
  for (const shield of [75, 50, 25, 100]) {
    state = damagePlayer(state, 25);
    assert.equal(state.shield, shield);
  }
  assert.equal(state.lives, 2);
  assert.equal(damagePlayer(state, 25, .9), state);
  state = damagePlayer(state, 25);
  assert.equal(state.shield, 75);
  for (let i = 0; i < 7; i++) state = damagePlayer(state, 25);
  assert.equal(state.lives, 0);
  assert.equal(state.shield, 0);
  assert.equal(state.phase, 'lost');
  assert.equal(damagePlayer(state, 25), state);
});

async function createTestCampaign() {
  const T = await import('three');
  const {createGame} = await import('../src/game.js');
  const root = new T.Group();
  new T.Scene().add(root);
  const canvas = new EventTarget();
  canvas.getBoundingClientRect = () => ({left: 0, top: 0, width: 800, height: 800});
  const camera = new T.PerspectiveCamera(45, 1, .01, 100);
  camera.position.z = 1.5;
  camera.updateMatrixWorld();
  let state;
  let paused;
  const game = createGame(T, root, camera, {domElement: canvas}, (value, manualPause) => {
    state = value;
    paused = manualPause;
  });
  game.setTracking(true);
  const enemies = () => root.children.filter(object => object.userData.id);
  const fireAt = ship => {
    const aim = (ship.getObjectByName('Cabina') ?? ship.getObjectByName('Núcleo')).children[0].getWorldPosition(new T.Vector3()).project(camera);
    canvas.dispatchEvent(Object.assign(new Event('pointerdown'), {
      button: 0, isPrimary: true, clientX: 400 * (1 + aim.x), clientY: 400 * (1 - aim.y),
    }));
  };
  const defender = root.getObjectByName('Defensora');
  const tick = seconds => {
    for (let i = 0; i < Math.round(seconds / .05); i++) game.tick(.05);
  };
  const projectiles = () => root.children.filter(object => object.material?.emissiveIntensity === 1);
  return {game, enemies, fireAt, defender, tick, projectiles, state: () => state, paused: () => paused};
}

test('la campaña conserva datos entre tres niveles y puntúa solo las eliminaciones', async () => {
  const {levels} = await import('../src/levels.js');
  const {game, enemies, fireAt, defender, tick, projectiles, state} = await createTestCampaign();
  assert.deepEqual(levels.slice(0, 3).map(level => level.columns * 3), [9, 12, 15]);
  assert.deepEqual(levels.slice(0, 3).map(level => level.health), [[1, 1, 1], [1, 2, 2], [1, 2, 3]]);

  tick(10.8);
  assert.equal(state().lives, 2);
  assert.equal(state().shield, 100);
  tick(2.4);
  assert.equal(state().shield, 75);
  tick(1);
  assert.ok(projectiles().length > 0);
  game.setMovement('KeyD', true);
  tick(.1);
  assert.ok(defender.position.x > 0);
  for (const ship of enemies()) fireAt(ship);
  assert.equal(state().phase, 'cleared');
  assert.equal(state().score, 900);
  assert.equal(projectiles().length, 0);
  game.setTracking(false);
  game.nextLevel();
  assert.equal(state().level, 0);
  game.setTracking(true);
  game.nextLevel();
  assert.equal(enemies().length, 12);
  assert.equal(state().lives, 2);
  assert.equal(state().shield, 75);
  assert.equal(defender.position.x, 0);

  for (const expected of [2100, 3600]) {
    for (const ship of enemies()) {
      const {health} = ship.userData;
      for (let i = 1; i < health; i++) {
        const score = state().score;
        fireAt(ship);
        assert.equal(state().score, score);
        assert.equal(ship.userData.health, health - i);
      }
      fireAt(ship);
      assert.equal(ship.userData.active, false);
    }
    assert.equal(state().score, expected);
    if (expected === 2100) {
      game.nextLevel();
      assert.equal(enemies().length, 15);
    }
  }
  assert.equal(state().phase, 'cleared');
  assert.equal(state().score, 3600);
  assert.equal(projectiles().length, 0);
  game.nextLevel();
  const [boss] = enemies();
  assert.equal(state().level, 3);
  assert.equal(state().lives, 2);
  assert.equal(state().shield, 75);
  assert.equal(state().remaining, 1);
  assert.equal(boss.userData.health, 30);
  for (let i = 0; i < 29; i++) {
    fireAt(boss);
    assert.equal(boss.userData.health, 29 - i);
    assert.equal(state().score, 3600);
  }
  fireAt(boss);
  assert.equal(state().phase, 'won');
  assert.equal(state().score, 5100);
  assert.equal(projectiles().length, 0);
  fireAt(boss);
  game.nextLevel();
  assert.equal(state().score, 5100);
  game.reset();
  assert.deepEqual([state().score, state().lives, state().shield, state().level, enemies().length], [0, 3, 100, 0, 9]);
  game.dispose();
});

test('pausa y pérdida de seguimiento congelan la ronda y la derrota bloquea el gameplay', async () => {
  const {game, enemies, fireAt, defender, tick, projectiles, state, paused} = await createTestCampaign();
  tick(2.5);
  assert.ok(projectiles().length > 0);
  const bolt = projectiles()[0];
  const position = bolt.position.clone();
  const start = defender.position.clone();
  const first = enemies()[0];
  game.setMovement('KeyD', true);
  game.togglePause();
  tick(8);
  fireAt(first);
  assert.equal(state().score, 0);
  assert.ok(bolt.position.equals(position));
  assert.ok(defender.position.equals(start));

  game.setTracking(false);
  tick(8);
  game.setTracking(true);
  assert.equal(paused(), true);
  game.togglePause();
  game.setTracking(false);
  tick(8);
  assert.equal(state().shield, 100);
  assert.ok(bolt.position.equals(position));
  game.setTracking(true);
  tick(1.5);
  assert.equal(state().shield, 75);
  assert.ok(defender.position.equals(start));
  tick(29);
  assert.equal(state().phase, 'lost');
  assert.equal(projectiles().length, 0);
  fireAt(first);
  game.setMovement('KeyD', true);
  tick(2);
  assert.equal(state().score, 0);
  assert.ok(defender.position.equals(start));
  game.reset();
  assert.equal(state().phase, 'playing');
  assert.equal(state().lives, 3);
  game.dispose();
});

test('el jefe cambia de patrón por resistencia y distribuye direcciones unitarias', async () => {
  const {Vector3} = await import('three');
  const {bossAttack, bossPhase} = await import('../src/boss.js');
  assert.deepEqual([30, 21, 20, 11, 10, 1, 0].map(bossPhase), [0, 0, 1, 1, 2, 2, -1]);
  const origin = new Vector3(0, 1, .06);
  const target = new Vector3(0, -1, .06);
  const vector = new Vector3();
  const collect = phase => {
    const shots = [];
    bossAttack(origin, target, phase, vector, (_, direction) => {
      assert.ok(Math.abs(direction.length() - 1) < 1e-12);
      shots.push(direction.clone());
      return true;
    });
    return shots;
  };
  const aimed = collect(0);
  assert.equal(aimed.length, 1);
  assert.ok(aimed[0].distanceTo(new Vector3(0, -1, 0)) < 1e-12);
  const fan = collect(1);
  assert.equal(fan.length, 5);
  assert.ok(fan[2].distanceTo(aimed[0]) < 1e-12);
  for (let i = 1; i < fan.length; i++) assert.ok(Math.abs(fan[i].angleTo(fan[i - 1]) - Math.PI / 12) < 1e-12);
  const radial = collect(2);
  assert.equal(radial.length, 10);
  for (let i = 0; i < radial.length; i++) {
    assert.ok(Math.abs(radial[i].angleTo(radial[(i + 1) % radial.length]) - Math.PI / 5) < 1e-12);
  }
});

test('el jefe conserva sus ataques durante pausa y seguimiento y puede derrotar al jugador', async () => {
  const {game, enemies, fireAt, tick, projectiles, state} = await createTestCampaign();
  for (let level = 0; level < 3; level++) {
    for (const ship of enemies()) while (ship.userData.active) fireAt(ship);
    game.nextLevel();
  }
  const [boss] = enemies();
  tick(1);
  game.togglePause();
  const before = boss.position.clone();
  tick(10);
  game.setTracking(false);
  game.setTracking(true);
  tick(10);
  assert.equal(projectiles().length, 0);
  assert.ok(boss.position.equals(before));
  game.togglePause();
  game.setTracking(false);
  tick(10);
  assert.equal(projectiles().length, 0);
  game.setTracking(true);
  tick(.7);
  assert.equal(projectiles().length, 1);
  for (let i = 0; i < 10; i++) fireAt(boss);
  tick(1.5);
  assert.ok(projectiles().length >= 5);
  for (let i = 0; i < 10; i++) fireAt(boss);
  tick(1.4);
  assert.ok(projectiles().length >= 10);
  tick(55);
  assert.equal(state().phase, 'lost');
  assert.equal(state().score, 3600);
  assert.equal(projectiles().length, 0);
  game.dispose();
});

test('la capacidad de proyectiles limita un ataque sin sobrescribir otros disparos', async () => {
  const T = await import('three');
  const {createEnemyProjectiles, maxProjectiles} = await import('../src/combat.js');
  const {bossAttack} = await import('../src/boss.js');
  const root = new T.Group();
  const projectiles = createEnemyProjectiles(T, root, () => {});
  const origin = new T.Vector3(0, .18, .06);
  const target = new T.Vector3(0, -.35, .06);
  const direction = new T.Vector3();
  bossAttack(origin, target, 2, direction, projectiles.launchDirection);
  const first = projectiles.active[0];
  const firstDirection = first.direction.clone();
  bossAttack(origin, target, 2, direction, projectiles.launchDirection);
  assert.equal(projectiles.active.length, maxProjectiles);
  assert.equal(projectiles.active[0], first);
  assert.ok(first.direction.equals(firstDirection));
  projectiles.clear();
  assert.equal(root.children.length, 0);
  projectiles.dispose();
});

test('la explosión reutiliza buffers y respeta el límite y la vida de las partículas', async () => {
  const T = await import('three');
  const {createParticles, particleLimit} = await import('../src/effects.js');
  const root = new T.Group();
  const particles = createParticles(T, root);
  const origin = new T.Vector3(0, 0, .06);
  const geometry = root.children[0].geometry;
  const buffer = geometry.getAttribute('position');
  for (let i = 0; i < 40; i++) particles.emit('impact', origin);
  assert.equal(particles.count, particleLimit);
  particles.emit('boss', origin);
  assert.equal(particles.count, particleLimit);
  particles.update(.3);
  assert.equal(particles.count, 110);
  assert.notEqual(buffer.getX(0), 0);
  assert.ok(geometry.getAttribute('opacity').getX(0) < 1);
  particles.update(1.3);
  assert.equal(particles.count, 0);
  particles.emit('scout', origin);
  assert.equal(particles.count, 14);
  assert.equal(geometry.getAttribute('position'), buffer);
  particles.dispose();
  assert.equal(root.children.length, 0);
});
