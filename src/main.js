const canvas = document.querySelector('#game');
const context = canvas.getContext('2d');
context.imageSmoothingEnabled = false;

const LOGICAL_WIDTH = 960;
const LOGICAL_HEIGHT = 540;
const FRAME_SIZE = 48;
const DISPLAY_SIZE = FRAME_SIZE * 2.5;
const WALK_FRAME_DURATIONS = [0.15, 0.2, 0.15, 0.2];
const JUMP_FRAME_DURATION = 0.08;
const JUMP_ACTIVE_FRAMES = 7;
const PLAYER_SPEED = 180;

const spriteSources = {
  front: '/assets/front-walk.png',
  back: '/assets/back-walk.png',
  left: '/assets/left-walk.png',
  right: '/assets/right-walk.png',
  idle: '/assets/idle.png',
  jump: '/assets/jump.png',
};

const sprites = Object.fromEntries(
  Object.entries(spriteSources).map(([name, source]) => {
    const image = new Image();
    image.src = source;
    return [name, image];
  }),
);

const state = {
  player: {
    x: LOGICAL_WIDTH / 2,
    y: LOGICAL_HEIGHT / 2,
    facing: 'front',
    animation: 'idle',
    frame: 0,
    frameElapsed: 0,
  },
  pressed: new Set(),
  lastPressed: 'front',
};

const directionForKey = {
  KeyW: 'back',
  KeyS: 'front',
  KeyA: 'left',
  KeyD: 'right',
  ArrowUp: 'back',
  ArrowDown: 'front',
  ArrowLeft: 'left',
  ArrowRight: 'right',
};

// Use the resting first pose from the same directional sheet that was last
// played, so idle preserves the player's facing consistently.
const idlePoseForDirection = {
  front: { sprite: 'front', frame: 0 },
  back: { sprite: 'back', frame: 0 },
  left: { sprite: 'left', frame: 0 },
  right: { sprite: 'right', frame: 0 },
};

function resize() {
  const devicePixelRatio = window.devicePixelRatio || 1;
  canvas.width = Math.round(window.innerWidth * devicePixelRatio);
  canvas.height = Math.round(window.innerHeight * devicePixelRatio);
  context.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
}

function activeDirection() {
  const { pressed, lastPressed } = state;
  if (pressed.has(lastPressed)) return directionForKey[lastPressed];
  return [...pressed].map((key) => directionForKey[key]).find(Boolean) || null;
}

function update(dt) {
  const player = state.player;
  if (player.animation === 'jump') {
    player.frameElapsed += dt;
    while (player.frameElapsed >= JUMP_FRAME_DURATION) {
      player.frameElapsed -= JUMP_FRAME_DURATION;
      player.frame += 1;
      if (player.frame >= JUMP_ACTIVE_FRAMES) {
        player.animation = 'idle';
        player.frame = 0;
        player.frameElapsed = 0;
        return;
      }
    }
    return;
  }

  let horizontal = 0;
  let vertical = 0;
  if (state.pressed.has('KeyA') || state.pressed.has('ArrowLeft')) horizontal -= 1;
  if (state.pressed.has('KeyD') || state.pressed.has('ArrowRight')) horizontal += 1;
  if (state.pressed.has('KeyW') || state.pressed.has('ArrowUp')) vertical -= 1;
  if (state.pressed.has('KeyS') || state.pressed.has('ArrowDown')) vertical += 1;

  const isMoving = horizontal !== 0 || vertical !== 0;
  if (isMoving) {
    const magnitude = Math.hypot(horizontal, vertical);
    player.x += (horizontal / magnitude) * PLAYER_SPEED * dt;
    player.y += (vertical / magnitude) * PLAYER_SPEED * dt;
    player.x = Math.max(DISPLAY_SIZE / 2, Math.min(LOGICAL_WIDTH - DISPLAY_SIZE / 2, player.x));
    player.y = Math.max(DISPLAY_SIZE / 2, Math.min(LOGICAL_HEIGHT - DISPLAY_SIZE / 2, player.y));
    player.facing = activeDirection() || player.facing;
  }

  const nextAnimation = isMoving ? player.facing : 'idle';
  if (nextAnimation !== player.animation) {
    player.animation = nextAnimation;
    player.frame = 0;
    player.frameElapsed = 0;
  }

  if (player.animation === 'idle') {
    player.frame = 0;
    player.frameElapsed = 0;
    return;
  }

  const durations = WALK_FRAME_DURATIONS;
  player.frameElapsed += dt;
  while (player.frameElapsed >= durations[player.frame]) {
    player.frameElapsed -= durations[player.frame];
    player.frame = (player.frame + 1) % 4;
  }
}

function render() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  context.clearRect(0, 0, width, height);

  const scale = Math.min(width / LOGICAL_WIDTH, height / LOGICAL_HEIGHT);
  const offsetX = (width - LOGICAL_WIDTH * scale) / 2;
  const offsetY = (height - LOGICAL_HEIGHT * scale) / 2;
  const player = state.player;
  const idlePose = idlePoseForDirection[player.facing];
  const sprite = sprites[player.animation === 'idle' ? idlePose.sprite : player.animation];
  const sourceFrame = player.animation === 'idle' ? idlePose.frame : player.frame;

  context.save();
  context.translate(offsetX, offsetY);
  context.scale(scale, scale);
  if (sprite.complete) {
    context.drawImage(
      sprite,
      sourceFrame * FRAME_SIZE,
      0,
      FRAME_SIZE,
      FRAME_SIZE,
      Math.round(player.x - DISPLAY_SIZE / 2),
      Math.round(player.y - DISPLAY_SIZE / 2),
      DISPLAY_SIZE,
      DISPLAY_SIZE,
    );
  }
  context.restore();
}

function step(dt) {
  update(Math.min(dt, 0.05));
  render();
}

let previousTime = performance.now();
function loop(now) {
  step((now - previousTime) / 1000);
  previousTime = now;
  requestAnimationFrame(loop);
}

window.advanceTime = (milliseconds) => {
  const steps = Math.max(1, Math.round(milliseconds / (1000 / 60)));
  for (let index = 0; index < steps; index += 1) step(1 / 60);
};

window.render_game_to_text = () => JSON.stringify({
  coordinateSystem: 'origin at top-left; x increases right; y increases down',
  player: {
    x: Math.round(state.player.x),
    y: Math.round(state.player.y),
    facing: state.player.facing,
    animation: state.player.animation,
    frame: state.player.frame + 1,
  },
});

window.addEventListener('keydown', (event) => {
  if (event.code === 'Space') {
    event.preventDefault();
    if (!event.repeat && state.player.animation !== 'jump') {
      state.player.animation = 'jump';
      state.player.frame = 0;
      state.player.frameElapsed = 0;
    }
    return;
  }
  if (!directionForKey[event.code]) return;
  event.preventDefault();
  state.pressed.add(event.code);
  state.lastPressed = event.code;
});

window.addEventListener('keyup', (event) => {
  if (event.code === 'Space') {
    event.preventDefault();
    return;
  }
  if (!directionForKey[event.code]) return;
  event.preventDefault();
  state.pressed.delete(event.code);
});

window.addEventListener('blur', () => state.pressed.clear());
window.addEventListener('resize', () => {
  resize();
  render();
});

resize();
Promise.all(Object.values(sprites).map((sprite) => sprite.decode().catch(() => {}))).then(render);
requestAnimationFrame(loop);
