import {bossConfig} from './boss.js';

export const levels = [
  {name: 'Invasión', columns: 3, spacing: .28, scale: 1, movement: 1, health: [1, 1, 1], interval: 2.3, projectileSpeed: .30},
  {name: 'Contraataque', columns: 4, spacing: .224, scale: .86, movement: 1.5, health: [1, 2, 2], interval: 1.55, projectileSpeed: .42},
  {name: 'Resistencia', columns: 5, spacing: .178, scale: .72, movement: 2, health: [1, 2, 3], interval: 1.05, projectileSpeed: .54},
  {name: 'Galactic Overlord', boss: bossConfig},
];

export const startingLives = 3;
export const maxShield = 100;
export const enemyDamage = 25;
export const invulnerabilityTime = .9;
