// Starfall Harvest — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// fit the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, floorY: 668 };

/** Fixed simulation step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

export const SHIP = {
  width: 64,
  height: 30,
  speed: 620,
  verticalSpeed: 420,
  /** Lowest and highest y the ship's top edge may reach. */
  minY: 380,
  invulnerable: 1.6,
  /** Seconds between plasma bolts at base fire rate. */
  fireCooldown: 0.22,
  rapidCooldown: 0.09,
};

export const LIVES_START = 3;
export const LIVES_MAX = 5;
/** Score thresholds that award one extra life (each only once). */
export const EXTRA_LIFE_AT = [2500, 6000, 12000];

export const SHARD = {
  size: 22,
  fallSpeed: 170,
  fallSpeedPerWave: 16,
  interval: 0.85,
  intervalScale: 0.93,
  minInterval: 0.3,
  /** Base points; multiplied by the combo multiplier. */
  points: 10,
  /** A shard that hits the floor breaks the combo. */
  floorPenalty: true,
};

export const METEOR = {
  minSize: 30,
  maxSize: 62,
  fallSpeed: 175,
  fallSpeedPerWave: 20,
  speedJitter: 90,
  interval: 1.5,
  intervalScale: 0.92,
  minInterval: 0.45,
  /** Points for blasting one out of the sky. */
  killPoints: 25,
  /** A blasted big meteor splits into this many fast splinters. */
  splitCount: 2,
  splinterSize: 18,
  splinterSpeed: 330,
};

export const BOLT = { width: 6, height: 18, speed: 880 };

/** One wave lasts this long; clearing it pays a bonus and the next wave is faster. */
export const WAVE = { seconds: 22, max: 99, clearBonus: 100 };

export const POWERUP = {
  size: 26,
  fallSpeed: 140,
  interval: 14,
  /** Seconds a magnet / rapid-fire pickup lasts. */
  magnetSeconds: 7,
  rapidSeconds: 7,
};

export const COMBO = {
  /** Every 5 catches the multiplier grows by one. */
  perTier: 5,
  maxMultiplier: 5,
};

export const PALETTE = {
  backdrop: '#070812',
  skyTop: '#0d1030',
  skyBottom: '#1a1440',
  floor: '#241a4d',
  floorLine: '#4d3f8f',
  ship: '#5ef2d6',
  shipTrim: '#b8fff1',
  bolt: '#ffe066',
  shard: '#ffd94a',
  shardCore: '#fff6c9',
  meteor: '#ff5d73',
  meteorDark: '#a32e4a',
  splinter: '#ff8fa3',
  shield: '#6db7ff',
  magnet: '#c58cff',
  rapid: '#7dff9e',
  panel: '#12142acc',
  text: '#f2f4ff',
  muted: '#9aa3c7',
  danger: '#ff5d73',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Best score between visits (this browser only). */
export const BEST_KEY = 'starfall-harvest.best';
