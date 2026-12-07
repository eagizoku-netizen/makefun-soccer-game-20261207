// Every tuning number and colour in one place for Lumen Strikers. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule depends on screen size.

export const FIELD = { width: 1280, height: 720 };

/** The pitch rectangle, with stands and the scoreboard living in the margin around it. */
export const PITCH = { x: 96, y: 96, width: 1088, height: 528 };
export const GOAL = { mouth: 132, depth: 26, post: 6 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A regulation match here is two minutes of play, then full time. */
export const MATCH_SECONDS = 120;

/** Seconds the crowd celebrates a goal before the kickoff restarts play. */
export const GOAL_CELEBRATION = 3;

export const PLAYER = {
  radius: 14,
  speed: 250,
  sprintSpeed: 335,
  /** Seconds of sprinting a full stamina bar buys; it refills while not sprinting. */
  staminaDrain: 26,
  staminaRegen: 13,
  /** How close the ball must be, and how slow, for a player to take control of it. */
  controlRadius: 26,
  controlBallSpeed: 170,
  tackleBoost: 130,
  tackleCooldown: 0.9,
};

export const BALL = {
  radius: 7,
  /** Rolling friction: velocity is multiplied by exp(-drag * dt) each step. */
  drag: 0.9,
  passSpeed: 560,
  shootSpeed: 860,
  maxSpeed: 980,
};

export const TEAM = {
  blue: { name: 'Lumen', short: 'LUM', color: '#2f7fe0', dark: '#1d4f96', trim: '#bfe0ff' },
  red: { name: 'Ember', short: 'EMB', color: '#e04a3a', dark: '#96281d', trim: '#ffd2c9' },
};

/** 5-a-side: one goalkeeper and four outfielders per side, in formation spots. */
export const FORMATION = {
  blue: [
    { x: 0.06, y: 0.5, keeper: true },
    { x: 0.3, y: 0.22 },
    { x: 0.3, y: 0.78 },
    { x: 0.48, y: 0.38 },
    { x: 0.48, y: 0.62 },
  ],
  red: [
    { x: 0.94, y: 0.5, keeper: true },
    { x: 0.7, y: 0.22 },
    { x: 0.7, y: 0.78 },
    { x: 0.52, y: 0.38 },
    { x: 0.52, y: 0.62 },
  ],
};

export const PALETTE = {
  backdrop: '#0d1a12',
  stand: '#12241a',
  grassA: '#2f9e4f',
  grassB: '#2a8f47',
  line: '#f4f8f2',
  goalNet: '#e8eef2',
  ball: '#ffffff',
  ballMark: '#22262b',
  text: '#f2f6f0',
  muted: '#b9c8b4',
  gold: '#f2c94c',
  panel: '#101d15',
  banner: '#f2c94c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result (biggest winning margin) is kept between visits, this browser only. */
export const BEST_KEY = 'lumen-strikers.best';
