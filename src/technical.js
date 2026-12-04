export const technicalModes = ['Normal', 'Raycasting', 'Cajas envolventes', 'Wireframe'];

export function createTechnicalView(T, root, publish) {
  const group = new T.Object3D();
  // Las coordenadas del rayo y de las cajas ya están en el espacio mundial.
  let scene = root;
  while (scene.parent) scene = scene.parent;
  scene.add(group);

  const lineGeometry = new T.BufferGeometry();
  const vertices = new T.BufferAttribute(new Float32Array(6), 3);
  lineGeometry.setAttribute('position', vertices);
  const line = new T.Line(lineGeometry, new T.LineBasicMaterial({depthTest: false, depthWrite: false}));
  line.frustumCulled = false;
  line.renderOrder = 2;
  const marker = new T.Mesh(new T.SphereGeometry(1, 10, 8),
    new T.MeshBasicMaterial({color: 0x73ffd7, depthTest: false, depthWrite: false}));
  marker.renderOrder = 3;
  group.add(line, marker);

  const boxes = new Map();
  const end = new T.Vector3();
  const cameraDirection = new T.Vector3();
  let mode = 0;
  let shot;
  let remaining = 0;
  let hasTracking = false;
  let age = 0;
  let frames = 0;
  let counters;
  const notify = () => publish({mode, shot, counters});

  function removeBox(ship) {
    const helper = boxes.get(ship);
    if (!helper) return;
    helper.removeFromParent();
    helper.dispose();
    boxes.delete(ship);
  }

  function updateVisibility() {
    group.visible = hasTracking && mode !== 0;
    line.visible = mode === 1 && remaining > 0;
    marker.visible = line.visible && Boolean(shot?.point);
  }

  function reset() {
    for (const ship of boxes.keys()) removeBox(ship);
    shot = undefined;
    remaining = 0;
    counters = undefined;
    age = frames = 0;
    updateVisibility();
    notify();
  }

  function setMode(value) {
    mode = value;
    reset();
  }

  function setTracking(tracking) {
    hasTracking = tracking;
    if (!tracking) {
      remaining = 0;
      shot = undefined;
    }
    updateVisibility();
    notify();
  }

  function recordShot(camera, cursor, ray, {ship, intersection}) {
    if (mode !== 1) return;
    const distance = intersection?.distance ?? Math.min(camera.far, root.getWorldPosition(end).distanceTo(ray.ray.origin) * 1.45);
    ray.ray.at(distance, end);
    const {origin, direction} = ray.ray;
    const forwardCosine = direction.dot(camera.getWorldDirection(cameraDirection));
    const startDistance = Math.min(distance, camera.near * 1.5 / forwardCosine);
    marker.position.copy(origin).addScaledVector(direction, startDistance);
    vertices.setXYZ(0, marker.position.x, marker.position.y, marker.position.z);
    vertices.setXYZ(1, end.x, end.y, end.z);
    vertices.needsUpdate = true;
    marker.position.copy(end);
    marker.scale.setScalar(Math.max(.003, distance * .008));
    line.material.color.setHex(intersection ? 0x73ffd7 : 0xff9560);
    shot = {
      ndc: cursor.toArray(), origin: origin.toArray(), direction: direction.toArray(),
      distance: intersection?.distance, point: intersection?.point.toArray(),
      target: ship ? `${ship.name} #${ship.userData.id}` : undefined,
      health: ship?.userData.health, maxHealth: ship?.userData.maxHealth,
      end: end.toArray(),
    };
    remaining = .65;
    updateVisibility();
    notify();
  }

  function updateBox(object, color) {
    if (!boxes.has(object)) {
      const helper = new T.Box3Helper(new T.Box3(), color);
      boxes.set(object, helper);
      group.add(helper);
    }
    boxes.get(object).box.setFromObject(object, true);
  }

  function update(dt, ships, defender, projectiles) {
    if (remaining > 0) {
      remaining -= dt;
      if (remaining <= 0) updateVisibility();
    }
    if (mode !== 2 || !hasTracking) return;
    root.updateWorldMatrix(true, true);
    for (const ship of ships) updateBox(ship, 0xffca62);
    updateBox(defender, 0x73ffd7);
    for (const {mesh} of projectiles) updateBox(mesh, 0xff785d);
  }

  function measure(dt, info, activeEnemies) {
    if (mode === 0 || !info) return;
    age += dt;
    frames++;
    if (age < .35) return;
    counters = {fps: Math.round(frames / age), activeEnemies, triangles: info.render.triangles,
      calls: info.render.calls, geometries: info.memory?.geometries, textures: info.memory?.textures};
    age = frames = 0;
    notify();
  }

  function dispose() {
    for (const ship of boxes.keys()) removeBox(ship);
    group.removeFromParent();
    for (const helper of [line, marker]) {
      helper.geometry.dispose();
      helper.material.dispose();
    }
  }

  return {setMode, setTracking, recordShot, removeBox, reset, update, measure, dispose};
}
