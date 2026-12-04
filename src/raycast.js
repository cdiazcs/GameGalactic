export function pick(event, canvas, camera, objects, ray, cursor) {
  const {left, top, width, height} = canvas.getBoundingClientRect();
  if (!width || !height) return null;

  // Convertimos la posición del cursor del canvas al intervalo NDC [-1, 1].
  cursor.set(2 * (event.clientX - left) / width - 1, 1 - 2 * (event.clientY - top) / height);
  if (Math.abs(cursor.x) > 1 || Math.abs(cursor.y) > 1) return null;
  camera.updateWorldMatrix(true, false);
  ray.setFromCamera(cursor, camera);
  const [nearest] = ray.intersectObjects(objects, true);
  let object = nearest?.object;
  while (object && !objects.includes(object)) object = object.parent;
  return {ship: object ?? null, intersection: object ? nearest : null};
}
