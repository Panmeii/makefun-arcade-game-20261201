// Starfall Harvest rules and state, with no drawing and no browser in it:
// the skiff, falling star shards and void meteors, plasma bolts, power-ups,
// waves, combo scoring and lives. step() advances one fixed step and returns
// what happened as bit flags, so the caller can react without the world
// knowing about screens or sound. Pools are allocated once, at boot.

import {
  BOLT, COMBO, EXTRA_LIFE_AT, FIELD, LIVES_MAX, LIVES_START, METEOR,
  POWERUP, SHARD, SHIP, WAVE,
} from './config.js';

export const EVENT_HIT = 1;
export const EVENT_CATCH = 2;
export const EVENT_OVER = 4;
export const EVENT_WAVE = 8;
export const EVENT_SHOOT = 16;
export const EVENT_POWERUP = 32;
export const EVENT_SHIELD = 64;
export const EVENT_BLAST = 128;

export const POWER_SHIELD = 'shield';
export const POWER_MAGNET = 'magnet';
export const POWER_RAPID = 'rapid';
const POWER_KINDS = [POWER_SHIELD, POWER_MAGNET, POWER_RAPID];

const POOL_SHARDS = 48;
const POOL_METEORS = 48;
const POOL_BOLTS = 32;
const POOL_POWERUPS = 6;
const POOL_PARTICLES = 160;
const STAR_COUNT = 90;

function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function createWorld(random) {
  const player = {
    x: 0, y: 0, w: SHIP.width, h: SHIP.height,
    invulnerable: 0, shield: false, fireTimer: 0,
  };
  const shards = [];
  const meteors = [];
  const bolts = [];
  const powerups = [];
  const particles = [];
  const stars = [];
  for (let i = 0; i < POOL_SHARDS; i += 1) shards.push({ active: false, x: 0, y: 0, w: 0, h: 0, vy: 0, spin: 0, angle: 0 });
  for (let i = 0; i < POOL_METEORS; i += 1) meteors.push({ active: false, x: 0, y: 0, w: 0, h: 0, vy: 0, vx: 0, split: false, spin: 0, angle: 0 });
  for (let i = 0; i < POOL_BOLTS; i += 1) bolts.push({ active: false, x: 0, y: 0, w: 0, h: 0, vy: 0 });
  for (let i = 0; i < POOL_POWERUPS; i += 1) powerups.push({ active: false, x: 0, y: 0, w: 0, h: 0, vy: 0, kind: POWER_SHIELD });
  for (let i = 0; i < POOL_PARTICLES; i += 1) particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, color: '#ffffff' });
  for (let i = 0; i < STAR_COUNT; i += 1) {
    stars.push({
      x: random() * FIELD.width, y: random() * FIELD.height * 0.85,
      size: 1 + random() * 2, phase: random() * Math.PI * 2,
    });
  }

  const state = {
    player, shards, meteors, bolts, powerups, particles, stars,
    score: 0, lives: LIVES_START, wave: 1, waveElapsed: 0,
    combo: 0, bestCombo: 0, multiplier: 1,
    shardsCaught: 0, meteorsDestroyed: 0, boltsFired: 0,
    magnetTimer: 0, rapidTimer: 0, shake: 0,
    banner: '', bannerTimer: 0, elapsed: 0,
    shardTimer: SHARD.interval, meteorTimer: METEOR.interval,
    powerTimer: POWERUP.interval, extraLifeIndex: 0,
  };

  function free(pool) {
    for (let i = 0; i < pool.length; i += 1) if (!pool[i].active) return pool[i];
    return null;
  }

  function burst(x, y, color, count, speed) {
    let made = 0;
    for (let i = 0; i < particles.length && made < count; i += 1) {
      const p = particles[i];
      if (p.active) continue;
      const angle = random() * Math.PI * 2;
      const v = speed * (0.4 + random() * 0.8);
      p.active = true;
      p.x = x; p.y = y;
      p.vx = Math.cos(angle) * v; p.vy = Math.sin(angle) * v - speed * 0.3;
      p.maxLife = 0.45 + random() * 0.35;
      p.life = p.maxLife;
      p.size = 2 + random() * 3;
      p.color = color;
      made += 1;
    }
  }

  function reset() {
    player.x = (FIELD.width - player.w) / 2;
    player.y = FIELD.floorY - player.h - 8;
    player.invulnerable = 0;
    player.shield = false;
    player.fireTimer = 0;
    for (const pool of [shards, meteors, bolts, powerups, particles]) {
      for (const item of pool) item.active = false;
    }
    state.score = 0;
    state.lives = LIVES_START;
    state.wave = 1;
    state.waveElapsed = 0;
    state.combo = 0;
    state.bestCombo = 0;
    state.multiplier = 1;
    state.shardsCaught = 0;
    state.meteorsDestroyed = 0;
    state.boltsFired = 0;
    state.magnetTimer = 0;
    state.rapidTimer = 0;
    state.shake = 0;
    state.banner = 'WAVE 1';
    state.bannerTimer = 2;
    state.elapsed = 0;
    state.shardTimer = SHARD.interval;
    state.meteorTimer = METEOR.interval;
    state.powerTimer = POWERUP.interval;
    state.extraLifeIndex = 0;
  }

  function shardInterval() {
    return Math.max(SHARD.minInterval, SHARD.interval * SHARD.intervalScale ** (state.wave - 1));
  }

  function meteorInterval() {
    return Math.max(METEOR.minInterval, METEOR.interval * METEOR.intervalScale ** (state.wave - 1));
  }

  function spawnShard() {
    const item = free(shards);
    if (item === null) return;
    item.active = true;
    item.w = SHARD.size; item.h = SHARD.size;
    item.x = random() * (FIELD.width - item.w);
    item.y = -item.h;
    item.vy = SHARD.fallSpeed + SHARD.fallSpeedPerWave * (state.wave - 1) + random() * 40;
    item.spin = (random() - 0.5) * 4;
    item.angle = random() * Math.PI * 2;
  }

  function spawnMeteor(splitFrom) {
    const item = free(meteors);
    if (item === null) return;
    item.active = true;
    if (splitFrom) {
      item.w = METEOR.splinterSize; item.h = METEOR.splinterSize;
      item.x = Math.max(0, Math.min(FIELD.width - item.w, splitFrom.x + (random() - 0.5) * 40));
      item.y = splitFrom.y;
      item.vy = METEOR.splinterSpeed;
      item.vx = (random() - 0.5) * 260;
      item.split = false;
    } else {
      item.w = METEOR.minSize + random() * (METEOR.maxSize - METEOR.minSize);
      item.h = item.w;
      item.x = random() * (FIELD.width - item.w);
      item.y = -item.h;
      item.vy = METEOR.fallSpeed + METEOR.fallSpeedPerWave * (state.wave - 1) + random() * METEOR.speedJitter;
      item.vx = (random() - 0.5) * 60;
      item.split = item.w >= 48;
    }
    item.spin = (random() - 0.5) * 3;
    item.angle = random() * Math.PI * 2;
  }

  function spawnPowerup() {
    const item = free(powerups);
    if (item === null) return;
    item.active = true;
    item.w = POWERUP.size; item.h = POWERUP.size;
    item.x = random() * (FIELD.width - item.w);
    item.y = -item.h;
    item.vy = POWERUP.fallSpeed;
    item.kind = POWER_KINDS[Math.floor(random() * POWER_KINDS.length)];
  }

  function fireBolt() {
    const bolt = free(bolts);
    if (bolt === null) return false;
    bolt.active = true;
    bolt.w = BOLT.width; bolt.h = BOLT.height;
    bolt.x = player.x + player.w / 2 - bolt.w / 2;
    bolt.y = player.y - bolt.h;
    bolt.vy = BOLT.speed;
    state.boltsFired += 1;
    return true;
  }

  function updateMultiplier() {
    state.multiplier = Math.min(COMBO.maxMultiplier, 1 + Math.floor(state.combo / COMBO.perTier));
  }

  function awardExtraLife() {
    if (state.extraLifeIndex >= EXTRA_LIFE_AT.length) return;
    if (state.score >= EXTRA_LIFE_AT[state.extraLifeIndex]) {
      state.extraLifeIndex += 1;
      if (state.lives < LIVES_MAX) state.lives += 1;
    }
  }

  /**
   * One fixed step. `control` is { dx, dy, firing, pointerX } where pointerX
   * is a field x the ship chases when no key steers it. With `harmless` set
   * (the title screen's backdrop) things fall but nothing touches the ship
   * and nothing scores.
   */
  function step(dt, control, harmless) {
    let events = 0;
    state.elapsed += dt;
    if (state.bannerTimer > 0) state.bannerTimer -= dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 3);
    if (state.magnetTimer > 0) state.magnetTimer -= dt;
    if (state.rapidTimer > 0) state.rapidTimer -= dt;

    // --- waves: a wave ends on the clock, pays a bonus, and speeds everything up.
    if (!harmless) {
      state.waveElapsed += dt;
      if (state.waveElapsed >= WAVE.seconds) {
        state.waveElapsed = 0;
        state.wave = Math.min(WAVE.max, state.wave + 1);
        state.score += WAVE.clearBonus;
        state.banner = `WAVE ${state.wave}`;
        state.bannerTimer = 2;
        events |= EVENT_WAVE;
      }
    }

    // --- steering: keys win; otherwise the ship chases the pointer.
    if (control.dx !== 0) {
      player.x += control.dx * SHIP.speed * dt;
    } else if (control.pointerX !== null && control.pointerX !== undefined) {
      const target = control.pointerX - player.w / 2;
      const diff = target - player.x;
      const maxMove = SHIP.speed * dt;
      player.x += Math.max(-maxMove, Math.min(maxMove, diff));
    }
    player.x = Math.max(0, Math.min(FIELD.width - player.w, player.x));
    player.y = Math.max(SHIP.minY, Math.min(FIELD.floorY - player.h, player.y + control.dy * SHIP.verticalSpeed * dt));
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);

    // --- firing.
    player.fireTimer -= dt;
    if (!harmless && control.firing && player.fireTimer <= 0) {
      if (fireBolt()) {
        player.fireTimer = state.rapidTimer > 0 ? SHIP.rapidCooldown : SHIP.fireCooldown;
        events |= EVENT_SHOOT;
      }
    }

    // --- spawning.
    state.shardTimer -= dt;
    if (state.shardTimer <= 0) { spawnShard(); state.shardTimer += shardInterval(); }
    state.meteorTimer -= dt;
    if (state.meteorTimer <= 0) { spawnMeteor(null); state.meteorTimer += meteorInterval(); }
    if (!harmless) {
      state.powerTimer -= dt;
      if (state.powerTimer <= 0) { spawnPowerup(); state.powerTimer += POWERUP.interval; }
    }

    // --- bolts fly up and blast meteors.
    for (const bolt of bolts) {
      if (!bolt.active) continue;
      bolt.y -= bolt.vy * dt;
      if (bolt.y + bolt.h < 0) { bolt.active = false; continue; }
      for (const meteor of meteors) {
        if (!meteor.active || !overlaps(bolt, meteor)) continue;
        bolt.active = false;
        meteor.active = false;
        burst(meteor.x + meteor.w / 2, meteor.y + meteor.h / 2, '#ff8fa3', 12, 260);
        if (meteor.split) { spawnMeteor(meteor); spawnMeteor(meteor); }
        if (!harmless) {
          state.score += METEOR.killPoints;
          state.meteorsDestroyed += 1;
          events |= EVENT_BLAST;
          awardExtraLife();
        }
        break;
      }
    }

    // --- shards fall; the magnet bends them toward the ship.
    for (const shard of shards) {
      if (!shard.active) continue;
      shard.angle += shard.spin * dt;
      if (state.magnetTimer > 0 && !harmless) {
        const cx = player.x + player.w / 2;
        const cy = player.y + player.h / 2;
        const dx = cx - (shard.x + shard.w / 2);
        const dy = cy - (shard.y + shard.h / 2);
        const dist = Math.hypot(dx, dy) || 1;
        if (dist < 320) {
          shard.x += (dx / dist) * 340 * dt;
          shard.y += (dy / dist) * 340 * dt;
        }
      }
      shard.y += shard.vy * dt;
      if (shard.y > FIELD.floorY) {
        shard.active = false;
        if (!harmless && SHARD.floorPenalty && state.combo > 0) {
          state.combo = 0;
          updateMultiplier();
        }
        continue;
      }
      if (harmless || !overlaps(shard, player)) continue;
      shard.active = false;
      state.combo += 1;
      state.bestCombo = Math.max(state.bestCombo, state.combo);
      updateMultiplier();
      state.score += SHARD.points * state.multiplier;
      state.shardsCaught += 1;
      burst(shard.x + shard.w / 2, shard.y + shard.h / 2, '#ffd94a', 8, 200);
      events |= EVENT_CATCH;
      awardExtraLife();
    }

    // --- meteors fall and drift; hitting the ship costs a life (or a shield).
    for (const meteor of meteors) {
      if (!meteor.active) continue;
      meteor.angle += meteor.spin * dt;
      meteor.y += meteor.vy * dt;
      meteor.x += meteor.vx * dt;
      if (meteor.x < 0) { meteor.x = 0; meteor.vx = Math.abs(meteor.vx); }
      if (meteor.x + meteor.w > FIELD.width) { meteor.x = FIELD.width - meteor.w; meteor.vx = -Math.abs(meteor.vx); }
      if (meteor.y > FIELD.floorY) { meteor.active = false; continue; }
      if (harmless || !overlaps(meteor, player)) continue;
      meteor.active = false;
      if (player.shield) {
        player.shield = false;
        burst(player.x + player.w / 2, player.y, '#6db7ff', 14, 260);
        events |= EVENT_SHIELD;
        continue;
      }
      if (player.invulnerable > 0) continue;
      state.lives -= 1;
      state.combo = 0;
      updateMultiplier();
      player.invulnerable = SHIP.invulnerable;
      state.shake = 1;
      burst(player.x + player.w / 2, player.y + player.h / 2, '#ff5d73', 18, 320);
      events |= EVENT_HIT;
      if (state.lives <= 0) {
        events |= EVENT_OVER;
        break;
      }
    }

    // --- power-ups fall; catching one arms it.
    for (const item of powerups) {
      if (!item.active) continue;
      item.y += item.vy * dt;
      if (item.y > FIELD.floorY) { item.active = false; continue; }
      if (harmless || !overlaps(item, player)) continue;
      item.active = false;
      if (item.kind === POWER_SHIELD) player.shield = true;
      else if (item.kind === POWER_MAGNET) state.magnetTimer = POWERUP.magnetSeconds;
      else state.rapidTimer = POWERUP.rapidSeconds;
      events |= EVENT_POWERUP;
    }

    // --- particles fade.
    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 300 * dt;
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
