// The match rules and state, with no drawing and no browser in it: the pitch, the players,
// the ball, stamina, passing and shooting, goals, kickoffs and the match clock. step() advances
// one fixed step and returns what happened as bit flags, so the caller can react (sounds, the
// crowd, the screens) without the world knowing about them. Nothing here allocates after
// createWorld returns, except the small input objects the caller reuses.

import { BALL, FORMATION, GOAL, GOAL_CELEBRATION, MATCH_SECONDS, PITCH, PLAYER, STEP, TEAM } from './config.js';
import { planMove } from './ai.js';

export const EVENT_GOAL_BLUE = 1;
export const EVENT_GOAL_RED = 2;
export const EVENT_KICK = 4;
export const EVENT_OVER = 8;
export const EVENT_KICKOFF = 16;
export const EVENT_TACKLE = 32;

const CENTRE = { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };

function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Where a team's goal mouth is: blue attacks the right-hand goal, red the left-hand. */
export function goalCentre(team) {
  return team === 'blue'
    ? { x: PITCH.x + PITCH.width, y: CENTRE.y }
    : { x: PITCH.x, y: CENTRE.y };
}

function makePlayer(team, index, spot) {
  return {
    team,
    index,
    number: index + 1,
    keeper: Boolean(spot.keeper),
    homeX: PITCH.x + spot.x * PITCH.width,
    homeY: PITCH.y + spot.y * PITCH.height,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    faceX: team === 'blue' ? 1 : -1,
    faceY: 0,
    stamina: 100,
    tackleCooldown: 0,
    speedBoost: 0,
    boostX: 0,
    boostY: 0,
  };
}

export function createWorld(random) {
  const players = [];
  for (const team of ['blue', 'red']) {
    FORMATION[team].forEach((spot, index) => players.push(makePlayer(team, index, spot)));
  }
  const ball = { x: CENTRE.x, y: CENTRE.y, vx: 0, vy: 0, owner: null };
  const state = {
    players,
    ball,
    score: { blue: 0, red: 0 },
    clock: MATCH_SECONDS,
    phase: 'play',
    goalTimer: 0,
    goalScorer: null,
    controlled: 3,
    kickoffTeam: 'blue',
    crowdExcitement: 0,
  };

  function placeForKickoff(teamWithBall) {
    for (const player of players) {
      player.x = player.homeX + (random() - 0.5) * 12;
      player.y = player.homeY + (random() - 0.5) * 12;
      player.vx = 0;
      player.vy = 0;
      player.faceX = player.team === 'blue' ? 1 : -1;
      player.faceY = 0;
      player.stamina = Math.max(player.stamina, 60);
      player.tackleCooldown = 0;
      player.speedBoost = 0;
      player.boostX = 0;
      player.boostY = 0;
    }
    const taker = players.find((p) => p.team === teamWithBall && p.index === 3);
    ball.x = CENTRE.x;
    ball.y = CENTRE.y;
    ball.vx = 0;
    ball.vy = 0;
    ball.owner = taker;
    state.phase = 'play';
    state.goalTimer = 0;
    state.goalScorer = null;
  }

  function reset() {
    state.score.blue = 0;
    state.score.red = 0;
    state.clock = MATCH_SECONDS;
    state.kickoffTeam = 'blue';
    state.crowdExcitement = 0;
    for (const player of players) player.stamina = 100;
    placeForKickoff('blue');
    state.controlled = 3;
  }

  function nearestBlueOutfielder() {
    let best = null;
    let bestDistance = Infinity;
    for (const player of players) {
      if (player.team !== 'blue' || player.keeper) continue;
      const d = distance(player.x, player.y, ball.x, ball.y);
      if (d < bestDistance) {
        bestDistance = d;
        best = player;
      }
    }
    return best;
  }

  /** Pick the teammate a pass should go to: the one best aligned with the aim point, else the most open one ahead. */
  function pickPassTarget(kicker, aimX, aimY) {
    const mates = players.filter((p) => p.team === kicker.team && p !== kicker);
    let best = null;
    let bestScore = -Infinity;
    for (const mate of mates) {
      const dx = mate.x - kicker.x;
      const dy = mate.y - kicker.y;
      const dist = Math.hypot(dx, dy) || 1;
      const aimDx = aimX - kicker.x;
      const aimDy = aimY - kicker.y;
      const aimDist = Math.hypot(aimDx, aimDy) || 1;
      const alignment = (dx * aimDx + dy * aimDy) / (dist * aimDist);
      let nearestFoe = Infinity;
      for (const foe of players) {
        if (foe.team === kicker.team) continue;
        nearestFoe = Math.min(nearestFoe, distance(foe.x, foe.y, mate.x, mate.y));
      }
      const forward = kicker.team === 'blue' ? mate.x - kicker.x : kicker.x - mate.x;
      const score = alignment * 2 + Math.min(nearestFoe, 220) / 220 + forward / 500;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    return best;
  }

  function kickBall(kicker, aimX, aimY, shoot) {
    const target = goalCentre(kicker.team);
    let tx;
    let ty;
    let speed;
    if (shoot) {
      // Aim at the far corner from the keeper: a shot that can beat the dive. A longer shot
      // is a wilder one: the aim wobbles more the further out the shooter is.
      const keeper = players.find((p) => p.team !== kicker.team && p.keeper);
      const corner = keeper && keeper.y < target.y ? target.y + GOAL.mouth / 2 - 16 : target.y - GOAL.mouth / 2 + 16;
      const dist = distance(kicker.x, kicker.y, target.x, target.y);
      const wobble = (random() - 0.5) * (0.03 + (dist / 400) * 0.09);
      const dx0 = target.x + (kicker.team === 'blue' ? 14 : -14) - ball.x;
      const dy0 = corner - ball.y;
      const baseAngle = Math.atan2(dy0, dx0);
      const angle = baseAngle + wobble;
      tx = ball.x + Math.cos(angle) * 1000;
      ty = ball.y + Math.sin(angle) * 1000;
      speed = BALL.shootSpeed;
    } else {
      const mate = pickPassTarget(kicker, aimX, aimY);
      if (!mate) return false;
      tx = mate.x;
      ty = mate.y;
      const dist = distance(kicker.x, kicker.y, tx, ty);
      speed = clamp(dist * 2.4, 320, BALL.passSpeed);
    }
    const dx = tx - ball.x;
    const dy = ty - ball.y;
    const len = Math.hypot(dx, dy) || 1;
    ball.vx = (dx / len) * speed;
    ball.vy = (dy / len) * speed;
    ball.owner = null;
    kicker.faceX = dx / len;
    kicker.faceY = dy / len;
    return true;
  }

  function tryKick(player, aimX, aimY) {
    if (ball.owner === player) {
      const target = goalCentre(player.team);
      const distToGoal = distance(player.x, player.y, target.x, target.y);
      return kickBall(player, aimX, aimY, distToGoal < 320);
    }
    // No ball: a tackle lunge toward it, with a cooldown so it cannot be spammed.
    if (player.tackleCooldown <= 0) {
      const dx = ball.x - player.x;
      const dy = ball.y - player.y;
      const len = Math.hypot(dx, dy) || 1;
      player.boostX = (dx / len) * PLAYER.tackleBoost;
      player.boostY = (dy / len) * PLAYER.tackleBoost;
      player.speedBoost = 0.3;
      player.tackleCooldown = PLAYER.tackleCooldown;
      return 'tackle';
    }
    return false;
  }

  function movePlayer(player, mx, my, sprint, dt) {
    const len = Math.hypot(mx, my);
    const wantSprint = sprint && player.stamina > 1 && len > 0;
    if (wantSprint) player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * dt);
    else player.stamina = Math.min(100, player.stamina + PLAYER.staminaRegen * dt);
    const speed = wantSprint ? PLAYER.sprintSpeed : PLAYER.speed;
    const staminaFactor = 0.85 + 0.15 * (player.stamina / 100);
    const nx = len > 0 ? mx / len : 0;
    const ny = len > 0 ? my / len : 0;
    const boost = player.speedBoost > 0 ? 1 : 0;
    player.vx = nx * speed * staminaFactor + boost * player.boostX;
    player.vy = ny * speed * staminaFactor + boost * player.boostY;
    if (len > 0) {
      player.faceX = nx;
      player.faceY = ny;
    }
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.x = clamp(player.x, PITCH.x + PLAYER.radius, PITCH.x + PITCH.width - PLAYER.radius);
    player.y = clamp(player.y, PITCH.y + PLAYER.radius, PITCH.y + PITCH.height - PLAYER.radius);
    if (player.speedBoost > 0) player.speedBoost = Math.max(0, player.speedBoost - dt);
    if (player.tackleCooldown > 0) player.tackleCooldown -= dt;
  }

  function stepBall(dt) {
    if (ball.owner) {
      const owner = ball.owner;
      ball.x = owner.x + owner.faceX * (PLAYER.radius + BALL.radius + 2);
      ball.y = owner.y + owner.faceY * (PLAYER.radius + BALL.radius + 2);
      ball.vx = 0;
      ball.vy = 0;
      return 0;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const drag = Math.exp(-BALL.drag * dt);
    ball.vx *= drag;
    ball.vy *= drag;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > BALL.maxSpeed) {
      ball.vx = (ball.vx / speed) * BALL.maxSpeed;
      ball.vy = (ball.vy / speed) * BALL.maxSpeed;
    }
    // A slow ball at a player's feet is taken under control.
    for (const player of players) {
      if (speed < PLAYER.controlBallSpeed && distance(player.x, player.y, ball.x, ball.y) < PLAYER.radius + PLAYER.controlRadius) {
        ball.owner = player;
        ball.vx = 0;
        ball.vy = 0;
        return 0;
      }
    }
    // A fast ball is deflected off a player; a keeper smothers a tame shot.
    for (const player of players) {
      if (distance(player.x, player.y, ball.x, ball.y) < PLAYER.radius + BALL.radius + 2) {
        if (player.keeper && speed < 470) {
          ball.owner = player;
          ball.vx = 0;
          ball.vy = 0;
          return 0;
        }
        const dx = ball.x - player.x;
        const dy = ball.y - player.y;
        const len = Math.hypot(dx, dy) || 1;
        const dot = (ball.vx * dx + ball.vy * dy) / len;
        if (dot < 0) {
          ball.vx -= 2 * dot * (dx / len);
          ball.vy -= 2 * dot * (dy / len);
          ball.vx *= 0.55;
          ball.vy *= 0.55;
        }
      }
    }
    return 0;
  }

  function checkGoal() {
    const inMouth = Math.abs(ball.y - CENTRE.y) < GOAL.mouth / 2 - BALL.radius;
    if (inMouth && ball.x > PITCH.x + PITCH.width + GOAL.depth) return 'blue';
    if (inMouth && ball.x < PITCH.x - GOAL.depth) return 'red';
    return null;
  }

  function bounceWalls() {
    const inMouth = Math.abs(ball.y - CENTRE.y) < GOAL.mouth / 2;
    // Inside the goal mouth the ball runs into the net, never off the line: a goal is
    // decided by checkGoal once the ball is past the goal's depth. Everywhere else the
    // boards bounce the ball back into play.
    if (!inMouth) {
      if (ball.x < PITCH.x + BALL.radius) {
        ball.x = PITCH.x + BALL.radius;
        ball.vx = Math.abs(ball.vx) * 0.6;
      } else if (ball.x > PITCH.x + PITCH.width - BALL.radius) {
        ball.x = PITCH.x + PITCH.width - BALL.radius;
        ball.vx = -Math.abs(ball.vx) * 0.6;
      }
    }
    if (ball.y < PITCH.y + BALL.radius) {
      ball.y = PITCH.y + BALL.radius;
      ball.vy = Math.abs(ball.vy) * 0.6;
    } else if (ball.y > PITCH.y + PITCH.height - BALL.radius) {
      ball.y = PITCH.y + PITCH.height - BALL.radius;
      ball.vy = -Math.abs(ball.vy) * 0.6;
    }
  }

  /**
   * One fixed step. `input` steers the human-controlled blue player: mx/my is the move
   * direction (-1..1), kick fires a pass, shot or tackle toward kx/ky, sprint runs. With
   * `harmless` set (the title screen's backdrop) the clock never runs and no goal counts.
   */
  function step(dt, input, harmless) {
    let events = 0;
    if (state.crowdExcitement > 0) state.crowdExcitement = Math.max(0, state.crowdExcitement - dt);

    if (state.phase === 'goal') {
      state.goalTimer -= dt;
      stepBall(dt);
      // The ball stays in the net while the crowd celebrates.
      ball.vx *= 0.8;
      ball.vy *= 0.8;
      ball.x = clamp(ball.x, PITCH.x - GOAL.depth - 4, PITCH.x + PITCH.width + GOAL.depth + 4);
      ball.y = clamp(ball.y, CENTRE.y - GOAL.mouth / 2, CENTRE.y + GOAL.mouth / 2);
      if (state.goalTimer <= 0) {
        state.kickoffTeam = state.goalScorer === 'blue' ? 'red' : 'blue';
        placeForKickoff(state.kickoffTeam);
        events |= EVENT_KICKOFF;
      }
      return events;
    }
    if (state.phase === 'over') return events;

    if (!harmless) {
      state.clock -= dt;
      if (state.clock <= 0) {
        state.clock = 0;
        state.phase = 'over';
        return events | EVENT_OVER;
      }
    }

    // The human's player, then the red side and the other blue players by their own plans.
    const controlled = players[state.controlled];
    if (controlled) {
      movePlayer(controlled, input.mx, input.my, input.sprint, dt);
      if (input.kick) {
        const result = tryKick(controlled, input.kx, input.ky);
        if (result === true) events |= EVENT_KICK;
        else if (result === 'tackle') events |= EVENT_TACKLE;
      }
    }
    for (const player of players) {
      if (player === controlled) continue;
      const plan = planMove(state, player, random);
      movePlayer(player, plan.mx, plan.my, plan.sprint, dt);
      if (plan.kick) {
        const result = tryKick(player, plan.kx, plan.ky);
        if (result === true) events |= EVENT_KICK;
        else if (result === 'tackle') events |= EVENT_TACKLE;
      }
    }

    stepBall(dt);
    bounceWalls();
    // A tackle that reaches the carrier knocks the ball loose: defending wins the ball back.
    for (const player of players) {
      if (player.speedBoost <= 0.15 || !ball.owner || ball.owner.team === player.team) continue;
      if (distance(player.x, player.y, ball.owner.x, ball.owner.y) < PLAYER.radius + 22) {
        const owner = ball.owner;
        ball.owner = null;
        ball.x = owner.x + player.faceX * (PLAYER.radius + BALL.radius + 2);
        ball.y = owner.y + player.faceY * (PLAYER.radius + BALL.radius + 2);
        ball.vx = player.faceX * 260;
        ball.vy = player.faceY * 260;
      }
    }
    const scorer = harmless ? null : checkGoal();
    if (scorer) {
      state.score[scorer] += 1;
      state.goalScorer = scorer;
      state.phase = 'goal';
      state.goalTimer = GOAL_CELEBRATION;
      state.crowdExcitement = 1;
      ball.owner = null;
      events |= scorer === 'blue' ? EVENT_GOAL_BLUE : EVENT_GOAL_RED;
      return events;
    }

    // Control switches to the blue outfielder nearest the ball.
    const next = nearestBlueOutfielder();
    if (next) state.controlled = players.indexOf(next);
    return events;
  }

  reset();
  return { state, reset, step, goalCentre };
}
