import {levels, maxShield, startingLives} from './levels.js';

export function initialState() {
  return {score: 0, remaining: 9, tracking: false};
}

export function hit(state, points = 100) {
  if (!state.tracking || !state.remaining) return state;
  return {...state, score: state.score + points, remaining: state.remaining - 1};
}

export function initialCampaign(tracking = false) {
  return {...initialState(), tracking, level: 0, lives: startingLives, shield: maxShield, phase: 'playing'};
}

export function defeatEnemy(state, points) {
  if (state.phase !== 'playing') return state;
  const next = hit(state, points);
  if (next.remaining > 0) return next;
  return {...next, phase: state.level === levels.length - 1 ? 'won' : 'cleared'};
}

export function advanceLevel(state) {
  if (state.phase !== 'cleared' || !state.tracking) return state;
  const level = state.level + 1;
  const configuration = levels[level];
  return {...state, level, remaining: configuration.boss ? 1 : configuration.columns * 3, phase: 'playing'};
}

export function damagePlayer(state, damage, invulnerable = 0) {
  if (invulnerable > 0 || !state.tracking || state.phase !== 'playing') return state;
  const shield = Math.max(0, state.shield - damage);
  if (shield > 0) return {...state, shield};
  const lives = state.lives - 1;
  return {...state, lives, shield: lives ? maxShield : 0, phase: lives ? 'playing' : 'lost'};
}
