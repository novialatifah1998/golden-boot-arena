// Golden Boot Arena — boot and game loop. A normal visit plays the match; a
// ?shot=<start|play|goal|end> visit renders one frozen scene instead, which is
// how the screenshots are taken (see shots.json in the repo root).
import { BEST_KEY } from './config.js';
import { Sounds } from './audio.js';
import { Input } from './input.js';
import { render } from './render.js';
import { SCENES } from './scenes.js';
import { makeWorld, placeKickoff, startMatch, stepWorld } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || '7') || 7;

const sounds = new Sounds();
const input = new Input(canvas);

let world = makeWorld(seed);
try {
  world.best = JSON.parse(localStorage.getItem(BEST_KEY) || 'null');
} catch {
  world.best = null;
}

const shot = params.get('shot');
let frozen = false;
if (shot && SCENES[shot]) {
  SCENES[shot](world);
  frozen = true;
  document.title = 'Golden Boot Arena — shot ready';
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  canvas.width = Math.max(1, Math.round(w * dpr));
  canvas.height = Math.max(1, Math.round(h * dpr));
}
window.addEventListener('resize', resize);
resize();

let paused = false;
let last = performance.now();
let announced = '';

function announce(text) {
  if (text === announced) return;
  announced = text;
  status.textContent = text;
}

function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;

  if (!frozen) {
    if (input.wasPressed('Enter') && world.phase === 'title') {
      sounds.unlock();
      sounds.whistle();
      startMatch(world);
    }
    if (input.wasPressed('p') || input.wasPressed('P')) {
      if (world.phase === 'play') paused = !paused;
    }
    if (input.wasPressed('m') || input.wasPressed('M')) {
      sounds.toggleMute();
    }
    if (input.wasPressed('r') || input.wasPressed('R')) {
      world = makeWorld((Date.now() % 100000) | 0);
      try {
        world.best = JSON.parse(localStorage.getItem(BEST_KEY) || 'null');
      } catch {
        world.best = null;
      }
      paused = false;
      sounds.click();
    }
    if (world.phase === 'title' && (input.wasPressed(' ') || input.mouse.clicked)) {
      sounds.unlock();
      sounds.whistle();
      startMatch(world);
    }
    if (!paused) {
      stepWorld(world, dt, input, sounds, { w: canvas.clientWidth, h: canvas.clientHeight });
    } else {
      input.endFrame();
    }
    const mm = String(Math.floor(world.clock / 60)).padStart(2, '0');
    const ss = String(Math.floor(world.clock % 60)).padStart(2, '0');
    announce(
      world.phase === 'fulltime'
        ? `Full time. Ember Foxes ${world.score[0]}, Azure Herons ${world.score[1]}.`
        : world.phase === 'title'
          ? 'Golden Boot Arena. Press Enter to kick off.'
          : `Ember Foxes ${world.score[0]}, Azure Herons ${world.score[1]}, ${mm}:${ss} played.`,
    );
  }

  render(canvas, ctx, world, now / 1000, paused);
  requestAnimationFrame(frame);
}

window.addEventListener('keydown', () => sounds.unlock(), { once: true });
window.addEventListener('pointerdown', () => sounds.unlock(), { once: true });
requestAnimationFrame(frame);
