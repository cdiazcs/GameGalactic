import {enemyDamage} from './levels.js';

export const playerStart = [0, -.351, .06];
const playerSpeed = .36;
const projectileRadius = .014;
export const maxProjectiles = 16;

export const movementKeys = {
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
  KeyW: [0, 1], ArrowUp: [0, 1],
  KeyS: [0, -1], ArrowDown: [0, -1],
};

export function movePlayer(position, direction, keys, dt) {
  let left = false;
  let right = false;
  let up = false;
  let down = false;
  for (const key of keys) {
    const [x, y] = movementKeys[key];
    left ||= x < 0;
    right ||= x > 0;
    up ||= y > 0;
    down ||= y < 0;
  }
  // Normalizamos los ejes para mantener la velocidad diagonal.
  direction.set(Number(right) - Number(left), Number(up) - Number(down), 0).normalize();
  position.addScaledVector(direction, playerSpeed * dt);
  position.x = Math.max(-.43, Math.min(.43, position.x));
  position.y = Math.max(-.414, Math.min(-.198, position.y));
}

export function segmentIntersectsBox(start, end, box, ray, direction, intersection) {
  if (box.containsPoint(start)) return true;
  direction.subVectors(end, start);
  const length = direction.length();
  if (!length) return false;
  ray.set(start, direction.multiplyScalar(1 / length));
  return Boolean(ray.intersectBox(box, intersection)) && intersection.distanceToSquared(start) <= length * length;
}

export function createEnemyProjectiles(T, root, onRemove) {
  const active = [];
  const pool = [];
  const geometry = new T.SphereGeometry(projectileRadius, 8, 6);
  const material = new T.MeshPhongMaterial({color: 0xff9760, emissive: 0xff451f, emissiveIntensity: 1});
  const trailGeometry = new T.ConeGeometry(.009, .044, 6);
  const trailMaterial = new T.MeshBasicMaterial({color: 0xff7035, transparent: true,
    opacity: .43, blending: T.AdditiveBlending, depthWrite: false});
  const aim = new T.Vector3();
  const playerBounds = new T.Box3();
  const playerHalfSize = new T.Vector3(.060, .047, .025);
  const ray = new T.Ray();
  const direction = new T.Vector3();
  const intersection = new T.Vector3();
  const start = new T.Vector3();
  const playerStep = new T.Vector3();

  function createProjectile() {
    const mesh = new T.Mesh(geometry, material);
    const trail = new T.Mesh(trailGeometry, trailMaterial);
    trail.position.y = -.022;
    trail.rotation.z = Math.PI;
    mesh.add(trail);
    return {mesh, direction: new T.Vector3(), damage: enemyDamage};
  }

  function launchDirection(origin, direction, speed) {
    if (active.length >= maxProjectiles || !direction.lengthSq()) return false;
    const projectile = pool.pop() ?? createProjectile();
    projectile.mesh.position.copy(origin);
    projectile.direction.copy(direction).normalize();
    projectile.mesh.rotation.z = Math.atan2(direction.y, direction.x) - Math.PI / 2;
    projectile.speed = speed;
    projectile.life = 3;
    projectile.active = true;
    root.add(projectile.mesh);
    active.push(projectile);
    return true;
  }

  function launch(origin, target, speed) {
    aim.subVectors(target, origin).setZ(0);
    return launchDirection(origin, aim, speed);
  }

  function remove(index) {
    const [projectile] = active.splice(index, 1);
    projectile.active = false;
    onRemove(projectile.mesh);
    projectile.mesh.removeFromParent();
    pool.push(projectile);
  }

  function clear() {
    while (active.length) remove(active.length - 1);
  }

  function update(dt, previousPlayer, player, onHit) {
    playerBounds.min.copy(player).sub(playerHalfSize);
    playerBounds.max.copy(player).add(playerHalfSize);
    playerBounds.expandByScalar(projectileRadius);
    playerStep.subVectors(player, previousPlayer);
    for (let i = active.length - 1; i >= 0; i--) {
      const projectile = active[i];
      const position = projectile.mesh.position;
      // Compensamos el movimiento del jugador durante el segmento del proyectil.
      start.copy(position).add(playerStep);
      position.addScaledVector(projectile.direction, projectile.speed * dt);
      projectile.life -= dt;
      if (segmentIntersectsBox(start, position, playerBounds, ray, direction, intersection)) {
        remove(i);
        if (onHit(projectile.damage) === false) return;
      } else if (projectile.life <= 0 || Math.abs(position.x) > .53 || Math.abs(position.y) > .49) {
        remove(i);
      }
    }
  }

  function dispose() {
    clear();
    pool.length = 0;
    geometry.dispose();
    material.dispose();
    trailGeometry.dispose();
    trailMaterial.dispose();
  }

  return {active, launch, launchDirection, update, clear, dispose};
}
