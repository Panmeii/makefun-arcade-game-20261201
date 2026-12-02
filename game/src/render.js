// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred, the margin
// filled with the backdrop colour. All art is drawn shapes — no image files.

import { FIELD, FONT, LIVES_MAX, PALETTE, POWERUP } from './config.js';
import { POWER_MAGNET, POWER_RAPID, POWER_SHIELD } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 150, line: 34, bottom: 76 };

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const waveLabel = cachedLabel('WAVE ');
  const finalLabel = cachedLabel('FINAL SCORE ');
  const bestLabel = cachedLabel('BEST ');
  const comboLabel = cachedLabel('COMBO x');
  let skyGradient = null;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
    skyGradient = null;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function drawSky(state, now) {
    if (skyGradient === null) {
      skyGradient = context.createLinearGradient(0, 0, 0, FIELD.height);
      skyGradient.addColorStop(0, PALETTE.skyTop);
      skyGradient.addColorStop(1, PALETTE.skyBottom);
    }
    context.fillStyle = skyGradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const star of state.stars) {
      const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(now / 700 + star.phase));
      context.globalAlpha = twinkle;
      context.fillStyle = '#dfe6ff';
      context.fillRect(star.x, star.y, star.size, star.size);
    }
    context.globalAlpha = 1;
    context.fillStyle = PALETTE.floor;
    context.fillRect(0, FIELD.floorY, FIELD.width, FIELD.height - FIELD.floorY);
    context.fillStyle = PALETTE.floorLine;
    context.fillRect(0, FIELD.floorY, FIELD.width, 3);
  }

  function drawShard(item) {
    const cx = item.x + item.w / 2;
    const cy = item.y + item.h / 2;
    context.save();
    context.translate(cx, cy);
    context.rotate(item.angle);
    context.fillStyle = PALETTE.shard;
    context.beginPath();
    context.moveTo(0, -item.w / 2);
    context.lineTo(item.w / 2, 0);
    context.lineTo(0, item.w / 2);
    context.lineTo(-item.w / 2, 0);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.shardCore;
    context.beginPath();
    context.moveTo(0, -item.w / 5);
    context.lineTo(item.w / 5, 0);
    context.lineTo(0, item.w / 5);
    context.lineTo(-item.w / 5, 0);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawMeteor(item) {
    const cx = item.x + item.w / 2;
    const cy = item.y + item.h / 2;
    const r = item.w / 2;
    context.save();
    context.translate(cx, cy);
    context.rotate(item.angle);
    context.fillStyle = PALETTE.meteor;
    context.beginPath();
    // A jagged rock: eight points, alternating radius.
    for (let i = 0; i < 8; i += 1) {
      const angle = (i / 8) * Math.PI * 2;
      const radius = r * (i % 2 === 0 ? 1 : 0.72);
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      if (i === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.meteorDark;
    context.beginPath();
    context.arc(-r * 0.25, -r * 0.2, r * 0.28, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(r * 0.3, r * 0.25, r * 0.18, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawShip(player) {
    if (player.invulnerable > 0 && Math.floor(player.invulnerable * 10) % 2 === 0) return;
    const x = player.x;
    const y = player.y;
    const w = player.w;
    const h = player.h;
    if (player.shield) {
      context.strokeStyle = PALETTE.shield;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(x + w / 2, y + h / 2, w * 0.68, 0, Math.PI * 2);
      context.stroke();
    }
    // Sleek dart hull with a glowing cockpit and twin fins.
    context.fillStyle = PALETTE.ship;
    context.beginPath();
    context.moveTo(x + w / 2, y);
    context.lineTo(x + w, y + h);
    context.lineTo(x + w * 0.72, y + h * 0.72);
    context.lineTo(x + w * 0.28, y + h * 0.72);
    context.lineTo(x, y + h);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.shipTrim;
    context.beginPath();
    context.arc(x + w / 2, y + h * 0.42, w * 0.11, 0, Math.PI * 2);
    context.fill();
    // Engine glow.
    context.fillStyle = '#ffb347';
    context.beginPath();
    context.moveTo(x + w * 0.32, y + h);
    context.lineTo(x + w * 0.5, y + h + 12);
    context.lineTo(x + w * 0.68, y + h);
    context.closePath();
    context.fill();
  }

  function drawPowerup(item) {
    const cx = item.x + item.w / 2;
    const cy = item.y + item.h / 2;
    const color = item.kind === POWER_SHIELD ? PALETTE.shield
      : item.kind === POWER_MAGNET ? PALETTE.magnet : PALETTE.rapid;
    const letter = item.kind === POWER_SHIELD ? 'S' : item.kind === POWER_MAGNET ? 'M' : 'R';
    context.fillStyle = color;
    context.beginPath();
    context.arc(cx, cy, item.w / 2, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#0b0d1e';
    context.font = `bold 16px ${FONT}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(letter, cx, cy + 1);
    context.textBaseline = 'alphabetic';
  }

  function drawField(state, now) {
    drawSky(state, now);
    for (const item of state.shards) if (item.active) drawShard(item);
    for (const item of state.meteors) if (item.active) drawMeteor(item);
    for (const item of state.powerups) if (item.active) drawPowerup(item);
    for (const bolt of state.bolts) {
      if (!bolt.active) continue;
      context.fillStyle = PALETTE.bolt;
      context.fillRect(bolt.x, bolt.y, bolt.w, bolt.h);
      context.fillStyle = '#fff6c9';
      context.fillRect(bolt.x + 1, bolt.y, bolt.w - 2, bolt.h * 0.4);
    }
    for (const p of state.particles) {
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life / p.maxLife);
      context.fillStyle = p.color;
      context.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    context.globalAlpha = 1;
    drawShip(state.player);
  }

  function drawMiniShip(x, y, size, lit) {
    context.fillStyle = lit ? PALETTE.ship : '#3a4060';
    context.beginPath();
    context.moveTo(x + size / 2, y);
    context.lineTo(x + size, y + size * 0.8);
    context.lineTo(x, y + size * 0.8);
    context.closePath();
    context.fill();
  }

  function drawHud(state, best) {
    context.textBaseline = 'top';
    // Score dead centre at the top; wave at the left; lives in the right corner.
    text(scoreLabel(state.score), FIELD.width / 2, 16, 32, PALETTE.text, 'center');
    text(waveLabel(state.wave), 24, 20, 26, PALETTE.text, 'left');
    text('LIVES', FIELD.width - 24 - LIVES_MAX * 30, 20, 26, PALETTE.text, 'left');
    for (let life = 0; life < LIVES_MAX; life += 1) {
      drawMiniShip(FIELD.width - 24 - (LIVES_MAX - life) * 30 + 4, 52, 22, life < state.lives);
    }
    if (state.combo >= 2) {
      text(comboLabel(state.multiplier), FIELD.width / 2, 56, 22, PALETTE.shard, 'center');
      text(`${state.combo} catch streak`, FIELD.width / 2, 82, 16, PALETTE.muted, 'center');
    }
    if (state.magnetTimer > 0) text(`MAGNET ${Math.ceil(state.magnetTimer)}s`, 24, 56, 18, PALETTE.magnet, 'left');
    if (state.rapidTimer > 0) text(`RAPID ${Math.ceil(state.rapidTimer)}s`, 24, 80, 18, PALETTE.rapid, 'left');
    if (state.player.shield) text('SHIELD READY', 24, 104, 18, PALETTE.shield, 'left');
    if (state.bannerTimer > 0) {
      context.globalAlpha = Math.min(1, state.bannerTimer);
      text(state.banner, FIELD.width / 2, 200, 54, PALETTE.shard, 'center');
      context.globalAlpha = 1;
    }
    void best;
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.floorLine;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 23, PALETTE.shard, 'center');
  }

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, now) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 14 : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 14 : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawField(state, now);
    if (screen === SCREEN_TITLE) {
      const lines = [
        'Catch falling star shards. Blast the void meteors.',
        'Shards build your combo — a shard on the floor breaks it.',
        'Move: arrows / WASD / mouse.  Fire: Space or click.  Pause: P.  Mute: M.',
        '',
        bestLabel(best),
      ];
      drawPanel('STARFALL HARVEST', lines, 'Press Space or click to launch');
      return;
    }
    drawHud(state, best);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The starfall will wait for you.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      const lines = [
        finalLabel(state.score),
        bestLabel(best),
        '',
        `Shards caught ${state.shardsCaught}   Meteors blasted ${state.meteorsDestroyed}`,
        `Best combo ${state.bestCombo}   Reached wave ${state.wave}`,
      ];
      drawPanel('GAME OVER', lines, 'Press Space or click to fly again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
