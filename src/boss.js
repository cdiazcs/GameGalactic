export const bossConfig = {
  health: 30,
  points: 1500,
  fanStep: Math.PI / 12,
  phases: [
    {minimumHealth: 21, name: 'Disparo dirigido', count: 1, interval: 1.65, speed: .36, movement: 1, energy: .65},
    {minimumHealth: 11, name: 'Abanico', count: 5, interval: 1.45, speed: .41, movement: 1.4, energy: .90},
    {minimumHealth: 1, name: 'Ataque radial', count: 10, interval: 1.35, speed: .46, movement: 1.85, energy: 1.20},
  ],
};

export function bossPhase(health) {
  return bossConfig.phases.findIndex(phase => health >= phase.minimumHealth);
}

export function bossAttack(origin, target, phase, direction, launch) {
  const pattern = bossConfig.phases[phase];
  direction.subVectors(target, origin).setZ(0).normalize();
  if (!direction.lengthSq()) direction.set(0, -1, 0);
  const {x, y} = direction;
  // Rotamos la dirección central para el abanico y repartimos el círculo en la fase radial.
  for (let i = 0; i < pattern.count; i++) {
    if (phase === 2) {
      const angle = 2 * Math.PI * i / pattern.count;
      direction.set(Math.cos(angle), Math.sin(angle), 0);
    } else {
      const angle = (i - (pattern.count - 1) / 2) * bossConfig.fanStep;
      const cosine = Math.cos(angle);
      const sine = Math.sin(angle);
      direction.set(x * cosine - y * sine, x * sine + y * cosine, 0);
    }
    if (!launch(origin, direction, pattern.speed)) break;
  }
}
