// Golden Boot Arena — tuning, teams, palette. The playfield is a fixed 1280x720
// logical area; the renderer scales it to the window, so no rule below depends
// on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The pitch rectangle inside the logical area (goals sit outside it). */
export const PITCH = { x: 96, y: 88, w: 1088, h: 544 };
export const GOAL = { mouth: 190, depth: 34, post: 7 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A match lasts 90 real seconds; the clock shows it as 00:00 -> 01:30. */
export const MATCH_SECONDS = 90;

/** Goal celebration freeze, in seconds, before the next kickoff. */
export const GOAL_FREEZE = 2.6;

export const BALL = {
  radius: 9,
  friction: 0.4, // per-second velocity decay factor (applied as exp decay)
  maxSpeed: 980,
  dribbleSpeed: 340,
  shootSpeed: 820,
  passSpeed: 560,
  stealCooldown: 0.45,
};

export const PLAYER = {
  radius: 16,
  speed: 235,
  keeperSpeed: 265,
  accel: 2600,
  chaseSpeed: 252,
  dribbleOffset: 24,
};

export const TEAMS = [
  {
    id: 0,
    name: 'Ember Foxes',
    short: 'EMB',
    colour: '#ff7a1a',
    dark: '#c24e00',
    trim: '#ffd23e',
    keeper: '#f2c94c',
    attacks: 1, // attacks the right-hand goal
    home: [
      // [x, y] kickoff spots, pitch-relative fractions
      { role: 'GK', x: 0.06, y: 0.5 },
      { role: 'DF', x: 0.3, y: 0.26 },
      { role: 'DF', x: 0.3, y: 0.74 },
      { role: 'FW', x: 0.44, y: 0.38 },
      { role: 'FW', x: 0.44, y: 0.62 },
    ],
  },
  {
    id: 1,
    name: 'Azure Herons',
    short: 'AZU',
    colour: '#2f7fe0',
    dark: '#14519e',
    trim: '#bfe3ff',
    keeper: '#37d67a',
    attacks: -1, // attacks the left-hand goal
    home: [
      { role: 'GK', x: 0.94, y: 0.5 },
      { role: 'DF', x: 0.7, y: 0.26 },
      { role: 'DF', x: 0.7, y: 0.74 },
      { role: 'FW', x: 0.56, y: 0.38 },
      { role: 'FW', x: 0.56, y: 0.62 },
    ],
  },
];

export const PALETTE = {
  backdropTop: '#0d1f16',
  backdropBottom: '#07120d',
  stand: '#12291d',
  standLine: '#1d3a2a',
  grassA: '#2f9e4f',
  grassB: '#2a8f47',
  line: 'rgba(255,255,255,0.92)',
  lineSoft: 'rgba(255,255,255,0.55)',
  net: 'rgba(255,255,255,0.85)',
  text: '#f4f7f2',
  muted: '#b9c8bd',
  panel: 'rgba(8, 18, 12, 0.82)',
  panelEdge: 'rgba(255,255,255,0.22)',
  gold: '#ffd23e',
  shadow: 'rgba(0,0,0,0.28)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'golden-boot-arena.best';
