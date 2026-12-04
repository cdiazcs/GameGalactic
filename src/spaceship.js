export const enemyTypes = ['scout', 'interceptor', 'destroyer'];

export const shipNames = {
  scout: 'Explorador',
  interceptor: 'Interceptor',
  destroyer: 'Destructor',
  defender: 'Defensora',
  boss: 'Galactic Overlord',
};

function makeWings(T) {
  const geometry = new T.BufferGeometry();
  // Los triángulos se orientan hacia fuera en cada cara del ala.
  const vertices = [[.018, .036], [.108, -.058], [.018, -.034]];
  const positions = [];
  const indices = [];
  function face(points, triangles) {
    const start = positions.length / 3;
    positions.push(...points.flat());
    indices.push(...triangles.map(index => start + index));
  }
  for (const side of [1, -1]) {
    const top = vertices.map(([x, y]) => [x * side, y, .009]);
    const bottom = top.map(([x, y]) => [x, y, -.009]);
    const front = side === 1 ? [0, 2, 1] : [0, 1, 2];
    face(top, front);
    face(bottom, [...front].reverse());
    for (let i = 0; i < 3; i++) {
      const a = front[i];
      const b = front[(i + 1) % 3];
      face([top[a], bottom[a], bottom[b], top[b]], [0, 1, 2, 0, 2, 3]);
    }
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function createShipModels(T) {
  const geometries = {
    sphere: new T.SphereGeometry(1, 12, 8),
    box: new T.BoxGeometry(1, 1, 1),
    cylinder: new T.CylinderGeometry(1, 1, 1, 12),
    cone: new T.ConeGeometry(1, 1, 6),
    wings: makeWings(T),
  };
  const materials = new Set();
  const engines = new Map();

  function phong(options) {
    const material = new T.MeshPhongMaterial(options);
    materials.add(material);
    return material;
  }

  function build(type, color, energy) {
    const group = new T.Group();
    const hull = new T.Group();
    const wings = new T.Group();
    const enginesGroup = new T.Group();
    const cockpit = new T.Group();
    const lights = new T.Group();
    hull.name = 'Fuselaje';
    wings.name = 'Alas';
    enginesGroup.name = 'Motores';
    cockpit.name = 'Cabina';
    lights.name = 'Luces';
    group.add(hull, wings, enginesGroup, cockpit, lights);
    group.name = shipNames[type];

    const metal = phong({color, specular: 0xb2cae5, shininess: 85});
    const armor = phong({color: new T.Color(color).multiplyScalar(.42), specular: 0x7397b5, shininess: 35});
    const glow = phong({color: energy, emissive: energy, emissiveIntensity: .55, shininess: 65});
    engines.set(type, glow);

    function part(parent, shape, material, x, y, z, sx, sy, sz, rx = 0) {
      const mesh = new T.Mesh(geometries[shape], material);
      mesh.position.set(x, y, z);
      mesh.scale.set(sx, sy, sz);
      mesh.rotation.x = rx;
      parent.add(mesh);
    }

    if (type === 'boss') {
      cockpit.name = 'Núcleo';
      lights.name = 'Generadores';
      part(hull, 'sphere', metal, 0, 0, 0, .114, .127, .045);
      part(hull, 'cone', armor, 0, .088, .007, .072, .14, .047);
      part(wings, 'wings', metal, 0, .018, -.02, 2.48, 1.62, 1.9);
      part(cockpit, 'sphere', glow, 0, .012, .043, .049, .048, .029);
      for (const side of [-1, 1]) {
        part(hull, 'box', armor, side * .092, -.022, .025, .061, .132, .044);
        part(wings, 'box', metal, side * .182, -.035, -.004, .079, .065, .038);
        part(lights, 'cylinder', glow, side * .172, -.021, .022, .022, .023, .022, Math.PI / 2);
        part(enginesGroup, 'cylinder', armor, side * .081, -.095, 0, .029, .085, .029);
        part(enginesGroup, 'sphere', glow, side * .081, -.135, .004, .021, .022, .022);
      }
    } else if (type === 'scout') {
      part(hull, 'sphere', metal, 0, 0, 0, .096, .068, .022);
      part(hull, 'cylinder', armor, 0, 0, -.013, .064, .016, .047, Math.PI / 2);
      part(cockpit, 'sphere', glow, 0, 0, .021, .026, .025, .018);
      for (const side of [-1, 1]) {
        part(lights, 'sphere', glow, side * .069, .009, .016, .012, .012, .009);
        part(enginesGroup, 'sphere', glow, side * .048, -.036, .006, .010, .008, .008);
      }
    } else if (type === 'destroyer') {
      part(hull, 'box', metal, 0, 0, 0, .088, .124, .046);
      part(hull, 'box', armor, 0, .037, .028, .063, .040, .020);
      part(cockpit, 'box', glow, 0, .015, .039, .044, .013, .008);
      for (const side of [-1, 1]) {
        part(wings, 'box', metal, side * .069, -.016, 0, .045, .091, .043);
        part(wings, 'box', armor, side * .069, .003, .028, .032, .050, .017);
        part(enginesGroup, 'box', glow, side * .069, -.056, .014, .031, .019, .026);
        part(lights, 'box', glow, side * .069, .014, .039, .009, .017, .006);
      }
    } else {
      part(wings, 'wings', metal, 0, 0, 0, 1, 1, 1);
      part(hull, 'cone', metal, 0, .012, 0, .034, .164, .032);
      part(hull, 'sphere', armor, 0, -.022, 0, .034, .043, .026);
      part(cockpit, 'sphere', glow, 0, .011, .021, .017, .029, .013);
      for (const side of [-1, 1]) {
        part(enginesGroup, 'cylinder', armor, side * .031, -.042, .003, .014, .048, .014);
        part(enginesGroup, 'sphere', glow, side * .031, -.059, .011, .011, .016, .012);
        part(lights, 'sphere', glow, side * .074, -.038, .009, .008, .008, .005);
      }
    }
    return group;
  }

  const templates = {
    scout: build('scout', 0x169f85, 0x59ffe0),
    interceptor: build('interceptor', 0x654bd6, 0xb9a5ff),
    destroyer: build('destroyer', 0xa02c39, 0xff7d4c),
    boss: build('boss', 0x584472, 0xff538c),
    defender: build('defender', 0x3272c9, 0x8edbff),
  };

  return {
    create(type) {
      const ship = templates[type].clone();
      ship.userData.type = type;
      return ship;
    },
    animate(time) {
      let phase = 0;
      for (const material of engines.values()) {
        material.emissiveIntensity = .47 + .26 * Math.sin(time * (3 + phase) + phase);
        phase++;
      }
    },
    setWireframe(enabled) {
      for (const material of materials) material.wireframe = enabled;
    },
    dispose() {
      for (const geometry of Object.values(geometries)) geometry.dispose();
      for (const material of materials) material.dispose();
    },
  };
}
