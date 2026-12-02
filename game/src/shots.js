// The screenshot scenes behind ?shot=start|play|wave|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot (dodge the nearest meteor, chase the lowest shard,
// fire at anything straight above the ship), so the frame is what a real
// game looks like and the same seed always gives the same frame.

import { FIELD, SHIP, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const WAVE_SECONDS = 34;
const END_LIMIT_SECONDS = 600;
const HORIZON_PLAY = 0.7;
const HORIZON_END = 0.22;
const SAMPLE = 1 / 30;
const DIRECTIONS = [0, -1, 1];
const MARGIN = 12;

/** Seconds until moving in `direction` runs the ship into a meteor; Infinity when it never does. */
function timeToHit(state, direction, horizon) {
  const player = state.player;
  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    const x = Math.min(FIELD.width - player.w, Math.max(0, player.x + direction * SHIP.speed * t));
    for (const meteor of state.meteors) {
      if (!meteor.active) continue;
      const y = meteor.y + meteor.vy * t;
      if (y + meteor.h > player.y && y < player.y + player.h
        && meteor.x < x + player.w + MARGIN && meteor.x + meteor.w > x - MARGIN) return t;
    }
  }
  return Infinity;
}

function autopilot(state, horizon, canFire) {
  const player = state.player;
  let shard = null;
  for (const item of state.shards) {
    if (item.active && (shard === null || item.y > shard.y)) shard = item;
  }
  const target = shard === null ? FIELD.width / 2 : shard.x + shard.w / 2;
  const centre = player.x + player.w / 2;
  const wanted = target > centre + 8 ? 1 : target < centre - 8 ? -1 : 0;
  let best = wanted;
  let bestTime = timeToHit(state, wanted, horizon);
  for (const direction of DIRECTIONS) {
    if (bestTime === Infinity) break;
    const time = timeToHit(state, direction, horizon);
    if (time > bestTime) {
      bestTime = time;
      best = direction;
    }
  }
  let firing = false;
  if (canFire) {
    for (const meteor of state.meteors) {
      if (!meteor.active) continue;
      const overlapsX = meteor.x + meteor.w > player.x && meteor.x < player.x + player.w;
      if (overlapsX && meteor.y + meteor.h < player.y && player.y - (meteor.y + meteor.h) < 420) {
        firing = true;
        break;
      }
    }
  }
  return { dx: best, dy: 0, firing, pointerX: null };
}

/** Run the world forward for `seconds`, steering with the autopilot. */
function playFor(world, seconds, horizon, canFire) {
  const steps = Math.round(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    if (world.step(STEP, autopilot(world.state, horizon, canFire), false) & EVENT_OVER) return true;
  }
  return world.state.lives === 0;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best score to show. Any unknown name stages the title screen.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    playFor(world, PLAY_SECONDS, HORIZON_PLAY, true);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'wave') {
    playFor(world, WAVE_SECONDS, HORIZON_PLAY, true);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'end') {
    // The weak pilot dodges for a while, then stands still: the ship must
    // genuinely run out of lives, so the frame is a real game over (lives 0),
    // never a panel pasted over a living ship.
    for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
      if (world.step(STEP, autopilot(world.state, HORIZON_END, false), false) & EVENT_OVER) break;
    }
    if (world.state.lives > 0) {
      const still = { dx: 0, dy: 0, firing: false, pointerX: null };
      for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
        if (world.step(STEP, still, false) & EVENT_OVER) break;
      }
    }
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, { dx: 0, dy: 0, firing: false, pointerX: null }, true);
  return { screen: SCREEN_TITLE, best: 0 };
}
