// The plans for every player the human does not steer: the red side's team play and the
// blue side's off-ball movement. A plan is a move direction, whether to sprint, and whether
// to kick (and at what point). Keepers hold their line and track the ball; the nearest
// outfielders press the carrier, the rest hold a shifted formation; a carrier dribbles up
// the pitch, passes when pressed, and shoots when the goal is close.

import { GOAL, PITCH, PLAYER } from './config.js';

const CENTRE_Y = PITCH.y + PITCH.height / 2;

function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function toward(player, x, y) {
  const dx = x - player.x;
  const dy = y - player.y;
  const len = Math.hypot(dx, dy) || 1;
  return { mx: dx / len, my: dy / len };
}

function idle() {
  return { mx: 0, my: 0, sprint: false, kick: false, kx: 0, ky: 0 };
}

/** The goal a team defends: blue defends the left goal, red the right. */
function ownGoalX(team) {
  return team === 'blue' ? PITCH.x : PITCH.x + PITCH.width;
}

/** The goal a team attacks. */
function attackGoalX(team) {
  return team === 'blue' ? PITCH.x + PITCH.width : PITCH.x;
}

function keeperPlan(state, player) {
  const ball = state.ball;
  const gx = ownGoalX(player.team) + (player.team === 'blue' ? 26 : -26);
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  const ownX = ownGoalX(player.team);
  const incoming = !ball.owner && ballSpeed > 350
    && ((player.team === 'blue' && ball.vx < 0 && ball.x < ownX + 420)
      || (player.team === 'red' && ball.vx > 0 && ball.x > ownX - 420));
  if (incoming) {
    // Dive for where the ball will cross the line: the keeper is quick, but a shot at the
    // far corner from close in still beats him.
    const timeToLine = Math.abs((ownX - ball.x) / ball.vx);
    const predictedY = ball.y + ball.vy * timeToLine;
    const plan = toward(player, gx, clamp(predictedY, CENTRE_Y - GOAL.mouth / 2, CENTRE_Y + GOAL.mouth / 2));
    return { ...plan, sprint: true, kick: false, kx: 0, ky: 0 };
  }
  // A fast ball flying at the goal leaves no time to shuffle across: the keeper holds his
  // ground, so a well-placed shot at the far corner beats him. A slow ball he tracks.
  if (ballSpeed > 350 && !ball.owner) return idle();
  const gy = clamp(ball.y, CENTRE_Y - GOAL.mouth / 2 - 30, CENTRE_Y + GOAL.mouth / 2 + 30);
  // A keeper with the ball at his feet clears it upfield after a beat.
  if (ball.owner === player) {
    return { mx: 0, my: 0, sprint: false, kick: true, kx: attackGoalX(player.team), ky: CENTRE_Y };
  }
  // Step out to smother a loose ball rolling close to goal.
  if (!ball.owner && distance(player.x, player.y, ball.x, ball.y) < 150) {
    const plan = toward(player, ball.x, ball.y);
    return { ...plan, sprint: false, kick: false, kx: 0, ky: 0 };
  }
  const plan = toward(player, gx, gy);
  if (distance(player.x, player.y, gx, gy) < 6) return idle();
  return { ...plan, sprint: false, kick: false, kx: 0, ky: 0 };
}

function carrierPlan(state, player, random) {
  const ball = state.ball;
  const goalX = attackGoalX(player.team);
  const distToGoal = distance(player.x, player.y, goalX, CENTRE_Y);
  // Shoot when the goal is close and roughly ahead.
  if (distToGoal < 330) {
    return { mx: 0, my: 0, sprint: false, kick: true, kx: goalX, ky: CENTRE_Y };
  }
  // Pass when an opponent is breathing down the carrier's neck — but not every time:
  // sometimes the carrier takes the defender on and drives at the goal instead.
  let nearestFoe = Infinity;
  for (const foe of state.players) {
    if (foe.team === player.team) continue;
    nearestFoe = Math.min(nearestFoe, distance(foe.x, foe.y, player.x, player.y));
  }
  if (nearestFoe < 46 && random() < 0.45) {
    return { mx: 0, my: 0, sprint: false, kick: true, kx: goalX, ky: CENTRE_Y };
  }
  // Otherwise dribble up the pitch, drifting toward the open half.
  const drift = player.y < CENTRE_Y ? 40 : -40;
  const plan = toward(player, goalX, clamp(player.y + drift * 0.2, PITCH.y + 60, PITCH.y + PITCH.height - 60));
  return { ...plan, sprint: player.stamina > 40, kick: false, kx: 0, ky: 0 };
}

function supportPlan(state, player) {
  const ball = state.ball;
  const hasBall = ball.owner && ball.owner.team === player.team;
  const attackSign = player.team === 'blue' ? 1 : -1;
  // Shift the home spot up the pitch when the team has the ball, back when it does not.
  const shift = hasBall ? 90 * attackSign : -40 * attackSign;
  const tx = clamp(player.homeX + shift, PITCH.x + 30, PITCH.x + PITCH.width - 30);
  const ty = clamp(player.homeY + (ball.y - CENTRE_Y) * 0.25, PITCH.y + 30, PITCH.y + PITCH.height - 30);
  if (distance(player.x, player.y, tx, ty) < 10) return idle();
  const plan = toward(player, tx, ty);
  return { ...plan, sprint: false, kick: false, kx: 0, ky: 0 };
}

function pressPlan(state, player) {
  const ball = state.ball;
  const carrier = ball.owner;
  // The two nearest outfielders press the carrier (or chase a loose ball); the rest hold shape.
  const pressers = state.players
    .filter((p) => p.team === player.team && !p.keeper)
    .sort((a, b) => distance(a.x, a.y, ball.x, ball.y) - distance(b.x, b.y, ball.x, ball.y))
    .slice(0, 2);
  if (!pressers.includes(player)) return supportPlan(state, player);
  const tx = carrier ? carrier.x : ball.x;
  const ty = carrier ? carrier.y : ball.y;
  const plan = toward(player, tx, ty);
  const close = distance(player.x, player.y, ball.x, ball.y) < PLAYER.radius + PLAYER.controlRadius + 8;
  return {
    ...plan,
    sprint: distance(player.x, player.y, tx, ty) > 160 && player.stamina > 30,
    // Lunge at the ball — at a loose ball, or at the carrier's feet to knock it loose.
    kick: close,
    kx: ball.x,
    ky: ball.y,
  };
}

/**
 * One step's plan for an AI-steered player. `state` is the world's state, `random` the world's
 * seeded generator (so screenshot scenes repeat exactly).
 */
export function planMove(state, player, random) {
  if (player.keeper) return keeperPlan(state, player);
  const ball = state.ball;
  if (ball.owner === player) return carrierPlan(state, player, random);
  if (ball.owner && ball.owner.team === player.team) return supportPlan(state, player);
  return pressPlan(state, player);
}
