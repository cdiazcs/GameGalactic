import {
  AmbientLight, BoxGeometry, BufferGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight,
  Float32BufferAttribute, Group, LineBasicMaterial, LineSegments, Mesh, MeshPhongMaterial, PerspectiveCamera,
  Points, PointsMaterial, Scene, SphereGeometry, WebGLRenderer,
} from 'three';
import {createShipModels} from './spaceship.js';

export function createMenuPreview(container) {
  const renderer = new WebGLRenderer({alpha: true, antialias: true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  const scene = new Scene();
  const camera = new PerspectiveCamera(43, 1, .1, 35);
  const models = createShipModels({SphereGeometry, BoxGeometry, CylinderGeometry, ConeGeometry, BufferGeometry,
    Float32BufferAttribute, Color, Group, Mesh, MeshPhongMaterial});
  const rim = new DirectionalLight(0x7bcffc, 2.1);
  const fill = new DirectionalLight(0xbf9cff, 2.4);
  rim.position.set(-2, 2, 4);
  fill.position.set(3, -1.5, 2);
  scene.add(new AmbientLight(0x6f8faa, 1), rim, fill);

  const fleet = new Group();
  scene.add(fleet);
  const boss = models.create('boss');
  boss.scale.setScalar(3.2);
  boss.rotation.set(.54, -.30, -.33);
  boss.position.set(.06, .15, .2);
  fleet.add(boss);

  const escorts = [
    {type: 'interceptor', position: [-.73, -.27, .36], roll: -.45, size: 1.45},
    {type: 'scout', position: [.69, .33, -.22], roll: .24, size: 1.25},
    {type: 'destroyer', position: [.52, -.46, .03], roll: -.25, size: 1.3},
  ];
  for (const {type, position, roll, size} of escorts) {
    const ship = models.create(type);
    ship.position.set(...position);
    ship.rotation.set(.42, -.24, roll);
    ship.scale.setScalar(size);
    fleet.add(ship);
  }

  const orbitGeometry = new BufferGeometry();
  const vertices = [];
  for (let radius = .99; radius <= 1.43; radius += .21) {
    for (let i = 0; i < 72; i++) {
      const start = i * Math.PI / 36;
      const end = (i + .88) * Math.PI / 36;
      vertices.push(radius * Math.cos(start), radius * Math.sin(start), -.4,
        radius * Math.cos(end), radius * Math.sin(end), -.4);
    }
  }
  orbitGeometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  const orbitMaterial = new LineBasicMaterial({color: 0x819bff, transparent: true, opacity: .25, depthWrite: false});
  const rings = new LineSegments(orbitGeometry, orbitMaterial);
  rings.rotation.set(.34, -.14, 0);
  scene.add(rings);

  const starGeometry = new BufferGeometry();
  const stars = [];
  for (let i = 0; i < 240; i++) {
    stars.push((((i * 73) % 251) / 250 - .5) * 10,
      (((i * 131) % 263) / 262 - .5) * 8, -1.1 - (i % 7) * .32);
  }
  starGeometry.setAttribute('position', new Float32BufferAttribute(stars, 3));
  const starMaterial = new PointsMaterial({size: .018, color: 0xacbaff, transparent: true, opacity: .65, depthWrite: false});
  scene.add(new Points(starGeometry, starMaterial));

  container.append(renderer.domElement);
  const resize = () => {
    const {clientWidth: width, clientHeight: height} = container;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.position.z = 3.68 / Math.min(1, camera.aspect + .12);
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
    renderer.render(scene, camera);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();

  return () => {
    observer.disconnect();
    models.dispose();
    orbitGeometry.dispose();
    orbitMaterial.dispose();
    starGeometry.dispose();
    starMaterial.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
  };
}
