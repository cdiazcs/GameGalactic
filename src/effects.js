const energyVertex = `
varying vec3 vNormalView;
varying vec3 vToCamera;
varying float vWorldY;

void main() {
  vec4 local = vec4(position, 1.0);
  vec4 inView = modelViewMatrix * local;
  vNormalView = normalize(normalMatrix * normal);
  vToCamera = -inView.xyz;
  vWorldY = (modelMatrix * local).y;
  gl_Position = projectionMatrix * inView;
}
`;

const energyFragment = `
uniform float uTime;
uniform vec3 uColor;
uniform float uIntensity;
varying vec3 vNormalView;
varying vec3 vToCamera;
varying float vWorldY;

void main() {
  float edge = pow(1.0 - clamp(dot(normalize(vNormalView), normalize(vToCamera)), 0.0, 1.0), 2.0);
  float pulse = 0.74 + 0.26 * sin(uTime * 9.0 + vWorldY * 16.0);
  vec3 color = mix(uColor, vec3(0.92, 0.98, 1.0), edge * 0.65);
  gl_FragColor = vec4(color, clamp(uIntensity * pulse * (0.12 + 0.78 * edge), 0.0, 1.0));
  #include <colorspace_fragment>
}
`;

const pointsVertex = `
attribute vec3 tint;
attribute float opacity;
varying vec3 vTint;
varying float vOpacity;

void main() {
  vTint = tint;
  vOpacity = opacity;
  vec4 inView = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * inView;
  gl_PointSize = clamp(9.0 / max(-inView.z, 0.1), 2.0, 12.0);
}
`;

const pointsFragment = `
varying vec3 vTint;
varying float vOpacity;

void main() {
  float radius = distance(gl_PointCoord, vec2(0.5));
  float falloff = 1.0 - smoothstep(0.08, 0.5, radius);
  gl_FragColor = vec4(vTint, vOpacity * falloff);
  #include <colorspace_fragment>
}
`;

export const particleLimit = 192;
const bursts = {
  impact: {count: 7, color: 0xffdd9d, speed: .14, life: .23},
  scout: {count: 14, color: 0x59ffe0, speed: .18, life: .40},
  interceptor: {count: 22, color: 0xb9a5ff, speed: .23, life: .52},
  destroyer: {count: 30, color: 0xff8548, speed: .24, life: .65},
  boss: {count: 110, color: 0xff638e, speed: .35, life: 1.25},
};

export function createParticles(T, root) {
  const array = Array.from({length: particleLimit}, () => ({
    position: new T.Vector3(), velocity: new T.Vector3(), color: new T.Color(), life: 0, remaining: 0,
  }));
  const geometry = new T.BufferGeometry();
  const position = new T.BufferAttribute(new Float32Array(particleLimit * 3), 3).setUsage(T.DynamicDrawUsage);
  const tint = new T.BufferAttribute(new Float32Array(particleLimit * 3), 3).setUsage(T.DynamicDrawUsage);
  const opacity = new T.BufferAttribute(new Float32Array(particleLimit), 1).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position', position);
  geometry.setAttribute('tint', tint);
  geometry.setAttribute('opacity', opacity);
  const material = new T.ShaderMaterial({vertexShader: pointsVertex, fragmentShader: pointsFragment,
    transparent: true, blending: T.AdditiveBlending, depthWrite: false});
  const points = new T.Points(geometry, material);
  points.frustumCulled = false;
  root.add(points);
  let active = 0;

  function upload() {
    for (let i = 0; i < active; i++) {
      const particle = array[i];
      position.setXYZ(i, particle.position.x, particle.position.y, particle.position.z);
      tint.setXYZ(i, particle.color.r, particle.color.g, particle.color.b);
      opacity.setX(i, particle.remaining / particle.life);
    }
    geometry.setDrawRange(0, active);
    points.visible = active > 0;
    if (active) position.needsUpdate = tint.needsUpdate = opacity.needsUpdate = true;
  }

  function emit(type, origin) {
    const {count, color, speed, life} = bursts[type];
    if (type === 'boss') active = Math.min(active, particleLimit - count);
    for (let i = 0; i < count && active < particleLimit; i++) {
      const particle = array[active++];
      const angle = 2 * Math.PI * (i + Math.random() * .5) / count;
      const velocity = speed * (.4 + Math.random() * .6);
      particle.position.copy(origin);
      particle.velocity.set(Math.cos(angle) * velocity, Math.sin(angle) * velocity, .022 + Math.random() * .07);
      particle.color.setHex(color).multiplyScalar(.8 + .2 * Math.random());
      particle.life = particle.remaining = life * (.60 + .40 * Math.random());
    }
    upload();
  }

  function update(dt) {
    if (!active) return;
    // Agrupamos las partículas vivas al principio del buffer de dibujo.
    for (let i = active - 1; i >= 0; i--) {
      const particle = array[i];
      particle.remaining -= dt;
      if (particle.remaining <= 0) {
        array[i] = array[--active];
        array[active] = particle;
      } else {
        particle.position.addScaledVector(particle.velocity, dt);
      }
    }
    upload();
  }

  function clear() {
    active = 0;
    upload();
  }

  function dispose() {
    points.removeFromParent();
    geometry.dispose();
    material.dispose();
  }

  clear();
  return {emit, update, clear, dispose, get count() { return active; }};
}

export function createEnergyEffects(T, defender) {
  const geometry = new T.SphereGeometry(1, 14, 10);

  function material(color) {
    return new T.ShaderMaterial({vertexShader: energyVertex, fragmentShader: energyFragment,
      uniforms: {uTime: {value: 0}, uColor: {value: new T.Color(color)}, uIntensity: {value: 0}},
      transparent: true, blending: T.AdditiveBlending, depthWrite: false});
  }

  function halo(parent, material, x, y, z, sx, sy, sz) {
    const mesh = new T.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.raycast = () => {};
    parent.add(mesh);
    return mesh;
  }

  const shieldMaterial = material(0x40d5ff);
  const bossMaterial = material(0xff3278);
  const motorMaterial = material(0x4f9dff);
  const engines = defender.getObjectByName('Motores');
  const motorHalos = [-1, 1].map(side => halo(engines, motorMaterial, side * .031, -.081, .011, .012, .027, .012));
  const shield = halo(defender, shieldMaterial, 0, .004, 0, .137, .107, .083);
  shield.visible = false;
  const bossHalos = [];
  let shieldTime = 0;
  let time = 0;
  let intensity = 0;
  let wireframe = false;

  function attachBoss(boss) {
    bossHalos.push(halo(boss.getObjectByName('Núcleo'), bossMaterial, 0, .012, .050, .058, .057, .036));
    for (const side of [-1, 1]) {
      bossHalos.push(halo(boss.getObjectByName('Generadores'), bossMaterial, side * .172, -.021, .029, .030, .030, .021));
    }
    for (const mesh of bossHalos) mesh.visible = !wireframe;
  }

  function setWireframe(enabled) {
    wireframe = enabled;
    for (const mesh of bossHalos) mesh.visible = !wireframe;
    for (const mesh of motorHalos) mesh.visible = !wireframe;
  }

  function update(dt, invulnerable, bossIntensity) {
    time += dt;
    shieldTime = Math.max(0, shieldTime - dt);
    shield.visible = shieldTime > 0 || invulnerable > 0;
    shieldMaterial.uniforms.uTime.value = time;
    shieldMaterial.uniforms.uIntensity.value = invulnerable > 0 ? .9 : intensity * shieldTime / .36;
    motorMaterial.uniforms.uTime.value = time;
    motorMaterial.uniforms.uIntensity.value = .66;
    bossMaterial.uniforms.uTime.value = time;
    bossMaterial.uniforms.uIntensity.value = bossIntensity;
  }

  function hit() {
    shieldTime = .36;
    intensity = 1;
  }

  function removeBoss() {
    for (const mesh of bossHalos) mesh.removeFromParent();
    bossHalos.length = 0;
  }

  function clear() {
    removeBoss();
    time = shieldTime = intensity = 0;
    shield.visible = false;
  }

  function dispose() {
    clear();
    shield.removeFromParent();
    for (const mesh of motorHalos) mesh.removeFromParent();
    geometry.dispose();
    shieldMaterial.dispose();
    bossMaterial.dispose();
    motorMaterial.dispose();
  }

  return {attachBoss, removeBoss, update, hit, clear, setWireframe, dispose};
}

export function createStarfield(T, scene) {
  const positions = [];
  const colors = [];
  const tint = new T.Color();
  for (let i = 0; i < 420; i++) {
    positions.push((Math.random() - .5) * 11, (Math.random() - .5) * 6, -1.3 - Math.random() * 4);
    tint.setHex(i % 4 ? 0xb9d7ff : 0x77a7ed).multiplyScalar(.45 + Math.random() * .55);
    colors.push(tint.r, tint.g, tint.b);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const material = new T.PointsMaterial({size: .014, vertexColors: true, transparent: true, opacity: .8, depthWrite: false});
  const points = new T.Points(geometry, material);
  scene.background = new T.Color(0x060d1c);
  scene.add(points);

  return () => {
    points.removeFromParent();
    geometry.dispose();
    material.dispose();
  };
}
