// Kestrel Survey — the game loop and screen state. Title, play, pause and
// the end screens; ?shot=<name>&seed=<n> stages a screenshot scene instead
// of waiting for a player, using the same world and the same rules.

import { STEP, VIEW, WORLD } from './config.js';
import { Sound } from './audio.js';
import { Input } from './input.js';
import { render } from './render.js';
import { stageShot } from './shots.js';
import { EVENT_COLLECT, EVENT_DOCK, EVENT_HIT, EVENT_OVER, EVENT_SCAN_DONE, EVENT_SCAN_START, World } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || WORLD.seed) || WORLD.seed;
const shot = params.get('shot');

const world = new World(seed);
const sound = new Sound();
let screen = 'title';
let last = performance.now();
let acc = 0;
let shotStaged = false;

const input = new Input(canvas, {
  onConfirm: () => {
    if (screen === 'title') startGame();
  },
  onPause: () => {
    if (screen === 'play') screen = 'paused';
    else if (screen === 'paused') screen = 'play';
  },
  onMute: () => {
    sound.toggleMute();
  },
  onRestart: () => {
    if (screen === 'over') startGame();
  },
  onClick: (x, y) => {
    sound.ensure();
    if (screen === 'title') {
      startGame();
      return;
    }
    if (screen !== 'play') return;
    const cam = camera();
    input.setNav({ x: x + cam.x, y: y + cam.y });
  },
});

function camera() {
  const ship = world.ship;
  return {
    x: Math.min(Math.max(ship.x - VIEW.width / 2, 0), WORLD.width - VIEW.width),
    y: Math.min(Math.max(ship.y - VIEW.height / 2, 0), WORLD.height - VIEW.height),
  };
}

function startGame() {
  world.reset();
  screen = 'play';
  input.clearNav();
  sound.ensure();
}

function playEvents(events) {
  if (events & EVENT_SCAN_START) sound.scanStart();
  if (events & EVENT_SCAN_DONE) sound.scanDone();
  if (events & EVENT_COLLECT) sound.collect();
  if (events & EVENT_HIT) sound.hit();
  if (events & EVENT_DOCK) sound.dock();
  if (events & EVENT_OVER) sound.stopThrust();
}

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (shot && !shotStaged) {
    const staged = stageShot(shot, world);
    screen = staged.screen;
    shotStaged = true;
  } else if (shot) {
    // A staged screenshot scene is frozen: the frame is the render of the
    // simulation above, not a game that keeps running after it.
  } else if (screen === 'play') {
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      const events = world.step(STEP, input.read());
      playEvents(events);
      if (world.state.outcome) {
        screen = 'over';
        break;
      }
    }
    if (world.state.thrusting) sound.startThrust();
    else sound.stopThrust();
  }
  render(ctx, { world, screen, nav: input.read().nav, muted: sound.muted, time: now / 1000 });
  requestAnimationFrame(frame);
}

window.addEventListener('error', (event) => {
  window.__gameErrors = window.__gameErrors || [];
  window.__gameErrors.push(String(event.message));
});

requestAnimationFrame(frame);
