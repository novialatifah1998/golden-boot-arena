// Deterministic screenshot scenes: each one sets the world to an exact state
// (score, clock, positions) and freezes it there, so the same query always
// renders the same frame. Every scene is a real render of the game's own code.
import { FIELD, GOAL, PITCH, TEAMS } from './config.js';
import { placeKickoff } from './world.js';

const CX = PITCH.x + PITCH.w / 2;
const CY = PITCH.y + PITCH.h / 2;

function setPlayer(world, team, role, x, y, face = 0) {
  const p = world.players.find((q) => q.team === team && q.role === role && !q._used);
  if (!p) return null;
  p._used = true;
  p.x = x;
  p.y = y;
  p.vx = 0;
  p.vy = 0;
  p.face = face;
  return p;
}

function clearUsed(world) {
  for (const p of world.players) delete p._used;
}

function setBall(world, x, y, owner = null) {
  world.ball.x = x;
  world.ball.y = y;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.owner = owner;
  if (owner) world.ball.lastTouch = owner.team;
}

/** Kickoff: both teams in formation, 0-0, the title card over it. */
export function sceneStart(world) {
  placeKickoff(world, 1);
  world.phase = 'title';
  world.clock = 0;
  world.score = [0, 0];
}

/** Open play: 1-0 up, 47 minutes gone, an Ember forward driving at the goal. */
export function scenePlay(world) {
  clearUsed(world);
  world.phase = 'play';
  world.clock = 47;
  world.score = [1, 0];
  world.events = [{ min: 23, text: 'Ember Foxes — #9 finds the net' }];
  const fwd = setPlayer(world, 0, 'FW', CX + 250, CY - 60, -0.2);
  setPlayer(world, 0, 'FW', CX + 60, CY + 110, 0);
  setPlayer(world, 0, 'DF', CX - 60, CY - 150, 0.3);
  setPlayer(world, 0, 'DF', CX - 140, CY + 150, 0.1);
  setPlayer(world, 0, 'GK', PITCH.x + 26, CY + 20, 0);
  setPlayer(world, 1, 'DF', CX + 330, CY - 130, Math.PI);
  setPlayer(world, 1, 'DF', CX + 300, CY + 90, Math.PI - 0.3);
  setPlayer(world, 1, 'FW', CX + 150, CY - 170, Math.PI);
  setPlayer(world, 1, 'FW', CX + 90, CY + 170, Math.PI + 0.2);
  setPlayer(world, 1, 'GK', PITCH.x + PITCH.w - 26, CY - 40, Math.PI);
  setBall(world, CX + 278, CY - 52, fwd);
  world.controlled = world.players.indexOf(fwd);
}

/** The moment after a goal: 2-0, the ball in the net, confetti in the air. */
export function sceneGoal(world) {
  clearUsed(world);
  world.phase = 'goal';
  world.phaseT = 0.5;
  world.clock = 72;
  world.score = [2, 0];
  world.events = [
    { min: 23, text: 'Ember Foxes — #9 finds the net' },
    { min: 72, text: 'Ember Foxes — #10 finds the net' },
  ];
  world.banner = { text: 'GOAL!', sub: 'Ember Foxes score — 2 : 0', t: 0.5 };
  const gx = PITCH.x + PITCH.w;
  const gy = CY;
  // Confetti, placed by hand so the frame is identical every time.
  const colours = ['#ffd23e', '#ffffff', TEAMS[0].colour, TEAMS[1].colour, '#7dff9e'];
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * Math.PI * 2;
    const r = 20 + ((i * 37) % 160);
    world.particles.push({
      x: gx - 30 + Math.cos(a) * r,
      y: gy + Math.sin(a) * r * 0.7,
      vx: 0, vy: 0,
      life: 2, age: 0.4 + (i % 5) * 0.08,
      size: 3 + (i % 4),
      colour: colours[i % colours.length],
      spin: (i % 7) - 3,
    });
  }
  setPlayer(world, 0, 'FW', gx - 150, CY - 90, 0.4);
  setPlayer(world, 0, 'FW', gx - 210, CY + 70, 0.2);
  setPlayer(world, 0, 'DF', CX + 40, CY - 140, 0);
  setPlayer(world, 0, 'DF', CX - 60, CY + 130, 0);
  setPlayer(world, 0, 'GK', PITCH.x + 26, CY, 0);
  setPlayer(world, 1, 'DF', gx - 90, CY - 140, Math.PI);
  setPlayer(world, 1, 'DF', gx - 120, CY + 120, Math.PI);
  setPlayer(world, 1, 'FW', CX + 120, CY + 40, Math.PI);
  setPlayer(world, 1, 'FW', CX + 40, CY - 90, Math.PI);
  setPlayer(world, 1, 'GK', gx - 24, CY + 60, Math.PI);
  setBall(world, gx - 12, CY + 10, null);
}

/** Full time: 2-1 to the Foxes, the result card over the pitch. */
export function sceneEnd(world) {
  clearUsed(world);
  world.phase = 'fulltime';
  world.phaseT = 0;
  world.clock = 90;
  world.score = [2, 1];
  world.events = [
    { min: 23, text: 'Ember Foxes — #9 finds the net' },
    { min: 58, text: 'Azure Herons — #10 finds the net' },
    { min: 72, text: 'Ember Foxes — #10 finds the net' },
  ];
  // No banner here: the full-time overlay already carries the result card.
  setPlayer(world, 0, 'FW', CX - 40, CY - 60, 0.3);
  setPlayer(world, 0, 'FW', CX + 80, CY + 90, -0.2);
  setPlayer(world, 0, 'DF', CX - 180, CY - 120, 0);
  setPlayer(world, 0, 'DF', CX - 160, CY + 140, 0);
  setPlayer(world, 0, 'GK', PITCH.x + 26, CY, 0);
  setPlayer(world, 1, 'DF', CX + 200, CY - 100, Math.PI);
  setPlayer(world, 1, 'DF', CX + 180, CY + 120, Math.PI);
  setPlayer(world, 1, 'FW', CX + 60, CY - 140, Math.PI);
  setPlayer(world, 1, 'FW', CX - 20, CY + 150, Math.PI);
  setPlayer(world, 1, 'GK', PITCH.x + PITCH.w - 26, CY, Math.PI);
  setBall(world, CX + 10, CY - 20, null);
}

export const SCENES = {
  start: sceneStart,
  play: scenePlay,
  goal: sceneGoal,
  end: sceneEnd,
};
