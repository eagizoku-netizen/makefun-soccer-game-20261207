// The screenshot scenes behind ?shot=cover|title|goal|fulltime. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple autopilot
// (chase the ball, pass when pressed, shoot when the goal is close), so the frame is what a
// short game really looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_GOAL_BLUE, EVENT_GOAL_RED, EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const TITLE_SECONDS = 5;
const COVER_SECONDS = 34;
const GOAL_LIMIT_SECONDS = 600;
const FULLTIME_LIMIT_SECONDS = 900;
const SAMPLE = 1 / 30;

/** Where the autopilot wants the controlled player to go, and whether it should kick. */
function autopilot(state) {
  const controlled = state.players[state.controlled];
  const ball = state.ball;
  const goalX = 1184;
  const goalY = 360;
  if (ball.owner === controlled) {
    const distToGoal = Math.hypot(goalX - controlled.x, goalY - controlled.y);
    if (distToGoal < 330) return { mx: 0, my: 0, sprint: false, kick: true, kx: goalX, ky: goalY };
    // Dribble up the pitch toward the goal.
    const dx = goalX - controlled.x;
    const dy = goalY - controlled.y;
    const len = Math.hypot(dx, dy) || 1;
    return { mx: dx / len, my: dy / len, sprint: distToGoal > 500, kick: false, kx: 0, ky: 0 };
  }
  // Chase the ball (or the carrier) and tackle when close.
  const dx = ball.x - controlled.x;
  const dy = ball.y - controlled.y;
  const len = Math.hypot(dx, dy) || 1;
  return {
    mx: dx / len,
    my: dy / len,
    sprint: len > 200,
    kick: len < 40,
    kx: ball.x,
    ky: ball.y,
  };
}

function simulate(world, seconds, untilGoal) {
  let events = 0;
  const steps = Math.floor(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    events = world.step(STEP, autopilot(world.state), false);
    if (events & EVENT_OVER) break;
    if (untilGoal && (events & (EVENT_GOAL_BLUE | EVENT_GOAL_RED))) break;
  }
  return events;
}

/**
 * Set `world` to the named scene (cover, title, goal or fulltime; any other name is title)
 * and return the screen to draw over it and the best margin to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'title') {
    for (let index = 0; index < TITLE_SECONDS / STEP; index += 1) {
      world.step(STEP, { mx: 0, my: 0, sprint: false, kick: false, kx: 0, ky: 0 }, true);
    }
    return { screen: SCREEN_TITLE, best: 2 };
  }
  if (name === 'goal') {
    const events = simulate(world, GOAL_LIMIT_SECONDS, true);
    if (!(events & (EVENT_GOAL_BLUE | EVENT_GOAL_RED))) {
      // No goal fell in ten simulated minutes: stage one by hand, ball in the net.
      const ball = world.state.ball;
      ball.owner = null;
      ball.x = 1200;
      ball.y = 360;
      ball.vx = 0;
      ball.vy = 0;
      world.state.score.blue += 1;
      world.state.goalScorer = 'blue';
      world.state.phase = 'goal';
      world.state.goalTimer = 2.4;
      world.state.crowdExcitement = 1;
    }
    return { screen: SCREEN_PLAY, best: 2 };
  }
  if (name === 'fulltime') {
    simulate(world, FULLTIME_LIMIT_SECONDS, false);
    return { screen: SCREEN_OVER, best: Math.max(0, world.state.score.blue - world.state.score.red) };
  }
  // cover: a live mid-match action frame.
  simulate(world, COVER_SECONDS, false);
  return { screen: SCREEN_PLAY, best: 2 };
}

void SAMPLE;
