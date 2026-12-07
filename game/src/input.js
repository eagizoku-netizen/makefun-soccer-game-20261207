// Keyboard and pointer input. Held keys steer the controlled player; Space passes or
// shoots, Shift sprints, and a mouse click passes or shoots toward the clicked point (or
// tackles when the player has no ball). One-shot presses are queued as bit flags and taken
// once by the loop, so a press between two frames is never lost and never counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const KICK = new Set(['Space']);
const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const RESTART = new Set(['KeyR']);

export function createInput(target, toField) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let sprint = false;
  let actions = 0;
  // The last kick request: the point it was aimed at, in field coordinates.
  let kick = null;

  function queueKick(clientX, clientY) {
    const point = toField(clientX, clientY);
    kick = { x: point.x, y: point.y };
  }

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (SPRINT.has(event.code)) sprint = true;
    else if (KICK.has(event.code)) {
      if (!event.repeat) kick = { x: null, y: null };
      // Space also confirms, like a click: it starts the match from the title screen and
      // restarts from full time. During play the confirm flag is ignored, so a kick stays
      // just a kick.
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (SPRINT.has(event.code)) sprint = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    up = false;
    down = false;
    left = false;
    right = false;
    sprint = false;
  });
  target.addEventListener('pointerdown', (event) => {
    queueKick(event.clientX, event.clientY);
    actions |= ACTION_CONFIRM;
  });

  return {
    /** The steering direction (-1..1 on each axis) and whether to sprint. */
    move() {
      return {
        mx: (right ? 1 : 0) - (left ? 1 : 0),
        my: (down ? 1 : 0) - (up ? 1 : 0),
        sprint,
      };
    },
    /** The queued kick, if any, and clear it: {x, y} aimed, or {x: null, y: null} for Space. */
    takeKick() {
      const taken = kick;
      kick = null;
      return taken;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
