// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the stands.
// Flat shapes and canvas text: mown stripes and chalk lines on the pitch, goals with nets,
// numbered shirts, a ball that stays readable at speed, the scoreboard and clock, the crowd
// that lights up when a goal goes in, and the panels for title, pause and full time.

import { BALL, FIELD, FONT, GOAL, MATCH_SECONDS, PALETTE, PITCH, PLAYER, TEAM } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const CENTRE = { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };
const PANEL = { width: 640, top: 150, line: 34, bottom: 76 };
const CROWD_COLORS = ['#e8dcc8', '#d8b25a', '#7fa8d8', '#d87f7f', '#8fd08f', '#e8e8e8', '#c9a86a'];

function cachedLabel(prefix) {
  let value = null;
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
  const scoreLabel = cachedLabel('');
  const clockLabel = cachedLabel('');

  // The crowd is fixed at boot (a seeded shuffle of dots), so the stands never flicker.
  let seed = 1234567;
  const crowdRandom = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  const crowd = [];
  for (let row = 0; row < 4; row += 1) {
    for (let x = 16; x < FIELD.width - 16; x += 15) {
      crowd.push({ x: x + crowdRandom() * 8, y: 14 + row * 19, color: CROWD_COLORS[Math.floor(crowdRandom() * CROWD_COLORS.length)], phase: crowdRandom() * Math.PI * 2 });
    }
  }
  for (let row = 0; row < 2; row += 1) {
    for (let x = 16; x < FIELD.width - 16; x += 15) {
      crowd.push({ x: x + crowdRandom() * 8, y: FIELD.height - 46 + row * 19, color: CROWD_COLORS[Math.floor(crowdRandom() * CROWD_COLORS.length)], phase: crowdRandom() * Math.PI * 2 });
    }
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${weight || ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? `${weight} ` : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function drawStands(state, now) {
    context.fillStyle = PALETTE.stand;
    context.fillRect(0, 0, FIELD.width, PITCH.y);
    context.fillRect(0, PITCH.y + PITCH.height, FIELD.width, FIELD.height - PITCH.y - PITCH.height);
    context.fillRect(0, PITCH.y, PITCH.x, PITCH.height);
    context.fillRect(PITCH.x + PITCH.width, PITCH.y, FIELD.width - PITCH.x - PITCH.width, PITCH.height);
    const excited = state.crowdExcitement;
    for (const dot of crowd) {
      const wave = excited > 0 ? Math.sin(now / 130 + dot.phase) * 4 * excited : 0;
      context.fillStyle = excited > 0 && (dot.phase * 7) % 1 < excited * 0.5 ? PALETTE.gold : dot.color;
      context.beginPath();
      context.arc(dot.x, dot.y + wave, 4.5, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = 'rgba(0,0,0,0.35)';
    context.fillRect(0, PITCH.y - 4, FIELD.width, 4);
    context.fillRect(0, PITCH.y + PITCH.height, FIELD.width, 4);
  }

  function drawPitch() {
    for (let stripe = 0; stripe < 12; stripe += 1) {
      context.fillStyle = stripe % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      context.fillRect(PITCH.x + (stripe * PITCH.width) / 12, PITCH.y, PITCH.width / 12, PITCH.height);
    }
    context.strokeStyle = PALETTE.line;
    context.lineWidth = 3;
    context.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    // Halfway line, centre circle and spot.
    context.beginPath();
    context.moveTo(CENTRE.x, PITCH.y);
    context.lineTo(CENTRE.x, PITCH.y + PITCH.height);
    context.stroke();
    context.beginPath();
    context.arc(CENTRE.x, CENTRE.y, 78, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = PALETTE.line;
    context.beginPath();
    context.arc(CENTRE.x, CENTRE.y, 4, 0, Math.PI * 2);
    context.fill();
    // Penalty boxes, six-yard boxes and penalty spots, both ends.
    for (const side of [0, 1]) {
      const edge = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const dir = side === 0 ? 1 : -1;
      context.strokeRect(Math.min(edge, edge + dir * 150), CENTRE.y - 160, 150, 320);
      context.strokeRect(Math.min(edge, edge + dir * 62), CENTRE.y - 92, 62, 184);
      context.beginPath();
      context.arc(edge + dir * 108, CENTRE.y, 4, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.arc(edge + dir * 150, CENTRE.y, 62, side === 0 ? -Math.PI / 3.2 : Math.PI - Math.PI / 3.2, side === 0 ? Math.PI / 3.2 : Math.PI + Math.PI / 3.2);
      context.stroke();
    }
    // Corner arcs.
    for (const cx of [PITCH.x, PITCH.x + PITCH.width]) {
      for (const cy of [PITCH.y, PITCH.y + PITCH.height]) {
        context.beginPath();
        context.arc(cx, cy, 18, cx === PITCH.x ? 0 : Math.PI / 2, cx === PITCH.x ? Math.PI / 2 : Math.PI);
        context.stroke();
      }
    }
  }

  function drawGoals() {
    for (const side of [0, 1]) {
      const edge = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const dir = side === 0 ? -1 : 1;
      const gx0 = Math.min(edge, edge + dir * GOAL.depth);
      const gy0 = CENTRE.y - GOAL.mouth / 2;
      // Net: light grid fading back from the goal line.
      context.fillStyle = 'rgba(232,238,242,0.16)';
      context.fillRect(gx0, gy0, GOAL.depth, GOAL.mouth);
      context.strokeStyle = 'rgba(232,238,242,0.55)';
      context.lineWidth = 1;
      for (let gx = gx0; gx <= gx0 + GOAL.depth; gx += 8) {
        context.beginPath();
        context.moveTo(gx, gy0);
        context.lineTo(gx, gy0 + GOAL.mouth);
        context.stroke();
      }
      for (let gy = gy0; gy <= gy0 + GOAL.mouth; gy += 8) {
        context.beginPath();
        context.moveTo(gx0, gy);
        context.lineTo(gx0 + GOAL.depth, gy);
        context.stroke();
      }
      // Posts and crossbar.
      context.fillStyle = PALETTE.goalNet;
      context.fillRect(edge - GOAL.post / 2, gy0 - GOAL.post / 2, GOAL.post, GOAL.post);
      context.fillRect(edge - GOAL.post / 2, gy0 + GOAL.mouth - GOAL.post / 2, GOAL.post, GOAL.post);
      context.fillRect(edge - GOAL.post / 2, gy0, GOAL.post, GOAL.mouth);
    }
  }

  function drawPlayers(state, controlledIndex) {
    const players = state.players;
    // Sort so lower players draw over higher ones, like a camera looking down the pitch.
    const order = [...players].sort((a, b) => a.y - b.y);
    for (const player of order) {
      const team = TEAM[player.team];
      const speed = Math.hypot(player.vx, player.vy);
      // Shadow, stretched a little in the run direction.
      context.fillStyle = 'rgba(0,0,0,0.28)';
      context.beginPath();
      context.ellipse(player.x + 3, player.y + PLAYER.radius * 0.75, PLAYER.radius * 0.9, PLAYER.radius * 0.4, 0, 0, Math.PI * 2);
      context.fill();
      // The controlled player gets a gold ring so the eye finds them at once.
      if (players.indexOf(player) === controlledIndex) {
        context.strokeStyle = PALETTE.gold;
        context.lineWidth = 3;
        context.beginPath();
        context.arc(player.x, player.y, PLAYER.radius + 6, 0, Math.PI * 2);
        context.stroke();
      }
      context.fillStyle = team.color;
      context.beginPath();
      context.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = team.dark;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
      context.stroke();
      // A facing tick and the shirt number.
      context.strokeStyle = team.trim;
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(player.x, player.y);
      context.lineTo(player.x + player.faceX * (PLAYER.radius + 5), player.y + player.faceY * (PLAYER.radius + 5));
      context.stroke();
      context.textBaseline = 'middle';
      text(String(player.number), player.x, player.y + 0.5, 15, '#ffffff', 'center', '700');
      // Stamina bar under the controlled player, gold when fresh, red when spent.
      if (players.indexOf(player) === controlledIndex) {
        const w = 44;
        context.fillStyle = 'rgba(0,0,0,0.45)';
        context.fillRect(player.x - w / 2, player.y + PLAYER.radius + 8, w, 5);
        context.fillStyle = player.stamina > 30 ? PALETTE.gold : '#e05a4a';
        context.fillRect(player.x - w / 2, player.y + PLAYER.radius + 8, w * (player.stamina / 100), 5);
      }
      void speed;
    }
  }

  function drawBall(state) {
    const ball = state.ball;
    const speed = Math.hypot(ball.vx, ball.vy);
    context.fillStyle = 'rgba(0,0,0,0.3)';
    context.beginPath();
    context.ellipse(ball.x + 2, ball.y + BALL.radius * 0.8, BALL.radius, BALL.radius * 0.45, 0, 0, Math.PI * 2);
    context.fill();
    if (speed > 240) {
      // A short trail keeps a fast shot readable.
      const len = Math.hypot(ball.vx, ball.vy) || 1;
      context.strokeStyle = 'rgba(255,255,255,0.5)';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(ball.x - (ball.vx / len) * 22, ball.y - (ball.vy / len) * 22);
      context.lineTo(ball.x, ball.y);
      context.stroke();
    }
    context.fillStyle = PALETTE.ball;
    context.beginPath();
    context.arc(ball.x, ball.y, BALL.radius, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.ballMark;
    context.lineWidth = 1.5;
    context.beginPath();
    context.arc(ball.x, ball.y, BALL.radius, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = PALETTE.ballMark;
    context.beginPath();
    context.arc(ball.x, ball.y, 2.5, 0, Math.PI * 2);
    context.fill();
  }

  function formatClock(seconds) {
    const total = Math.max(0, Math.ceil(seconds));
    const minutes = Math.floor(total / 60);
    const secs = total % 60;
    return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function drawScoreboard(state) {
    const w = 360;
    const h = 52;
    const x = (FIELD.width - w) / 2;
    const y = 18;
    context.fillStyle = 'rgba(10,18,13,0.88)';
    context.fillRect(x, y, w, h);
    context.strokeStyle = PALETTE.line;
    context.lineWidth = 2;
    context.strokeRect(x, y, w, h);
    context.textBaseline = 'middle';
    text('LUM', x + 16, y + h / 2 + 1, 24, TEAM.blue.color, 'left', '800');
    text(String(state.score.blue), x + 88, y + h / 2 + 1, 30, PALETTE.text, 'center', '800');
    text('-', x + w / 2, y + h / 2 + 1, 26, PALETTE.muted, 'center', '800');
    text(String(state.score.red), x + w - 88, y + h / 2 + 1, 30, PALETTE.text, 'center', '800');
    text('EMB', x + w - 16, y + h / 2 + 1, 24, TEAM.red.color, 'right', '800');
    text(formatClock(state.clock), FIELD.width / 2, y + h + 14, 22, PALETTE.text, 'center', '700');
    void scoreLabel;
    void clockLabel;
  }

  function drawGoalBanner(state) {
    const scorer = state.goalScorer;
    const team = TEAM[scorer];
    const alpha = Math.min(1, state.goalTimer / 0.6);
    context.save();
    context.globalAlpha = alpha;
    context.fillStyle = 'rgba(10,18,13,0.72)';
    context.fillRect(0, CENTRE.y - 78, FIELD.width, 156);
    context.textBaseline = 'middle';
    text('GOAL!', FIELD.width / 2, CENTRE.y - 18, 84, PALETTE.banner, 'center', '900');
    text(`${team.name} score — the crowd goes wild`, FIELD.width / 2, CENTRE.y + 44, 26, PALETTE.text, 'center', '600');
    context.restore();
  }

  function drawHint() {
    context.textBaseline = 'alphabetic';
    text('Move: WASD / arrows   •   Pass or shoot: Space or click   •   Sprint: Shift   •   Pause: P', FIELD.width / 2, FIELD.height - 14, 17, PALETTE.muted, 'center');
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.line;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 48, PALETTE.text, 'center', '900');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 40, 24, PALETTE.gold, 'center', '700');
  }

  const TITLE_LINES = [
    'Five-a-side under the floodlights at Meadow Lane.',
    'You are Lumen in blue — Ember in red want the same ball.',
    'Move with WASD or the arrow keys. Space or click passes,',
    'and shoots when you are close to goal. Shift sprints —',
    'watch the gold stamina bar under your player.',
    'Two minutes on the clock. Most goals wins.',
    '',
  ];
  const PAUSED_LINES = ['The floodlights wait for you.'];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: the stands, the pitch, the players, the ball, then the HUD or a panel. */
  function draw(state, screen, best, now) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawStands(state, now);
    drawPitch();
    drawGoals();
    drawPlayers(state, state.controlled);
    drawBall(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[6] = best > 0 ? `Best winning margin: ${best} goal${best === 1 ? '' : 's'}` : 'First match under the lights — make it count.';
      drawPanel('LUMEN STRIKERS', TITLE_LINES, 'Press Space or click to kick off');
      return;
    }
    drawScoreboard(state);
    if (state.phase === 'goal') drawGoalBanner(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      const winner = state.score.blue > state.score.red ? 'Lumen win!' : state.score.blue < state.score.red ? 'Ember win.' : 'A draw.';
      OVER_LINES[0] = winner;
      OVER_LINES[1] = `Lumen ${state.score.blue} — ${state.score.red} Ember`;
      OVER_LINES[2] = `Full time after ${MATCH_SECONDS / 60} minutes.`;
      drawPanel('Full time', OVER_LINES, 'Press Space or click to play again');
    } else {
      drawHint();
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toField(clientX, clientY) {
    // Undo the renderer's letterbox transform: client pixels -> device pixels -> field units.
    const rect = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    const px = (clientX - rect.left) * ratio;
    const py = (clientY - rect.top) * ratio;
    return { x: (px - view.x) / view.scale, y: (py - view.y) / view.scale };
  } };
}
