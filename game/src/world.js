// Golden Boot Arena — the match simulation: players, ball, AI, goals, clock.
// A fixed-step update (STEP seconds) keeps the game identical at any display rate.
import { BALL, FIELD, GOAL, MATCH_SECONDS, GOAL_FREEZE, PITCH, PLAYER, STEP, TEAMS } from './config.js';
import { clamp, createRandom, dist } from './random.js';

const goalTop = PITCH.y + (PITCH.h - GOAL.mouth) / 2;
const goalBottom = goalTop + GOAL.mouth;

function makePlayer(team, def, index) {
  return {
    team,
    role: def.role,
    num: index + 1,
    x: 0, y: 0, vx: 0, vy: 0,
    hx: 0, hy: 0, // home spot on the pitch
    face: team === 0 ? 0 : Math.PI, // direction the player faces
    kickCd: 0,
    aiCd: Math.random() * 0.2,
    decideCd: 0,
  };
}

export function makeWorld(seed = 1) {
  const rng = createRandom(seed);
  const players = [];
  for (let t = 0; t < 2; t++) {
    TEAMS[t].home.forEach((def, i) => players.push(makePlayer(t, def, i)));
  }
  const world = {
    rng,
    players,
    ball: { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2, vx: 0, vy: 0, owner: null, stealCd: 0, lastTouch: -1 },
    score: [0, 0],
    clock: 0,
    phase: 'title', // title | play | goal | fulltime
    phaseT: 0,
    controlled: 3, // an Ember forward at kickoff
    banner: null,
    events: [],
    particles: [],
    shake: 0,
    aiTimer: 0,
    switchTimer: 0,
    best: null,
  };
  placeKickoff(world, 1); // Azure kick off first, Ember receive
  return world;
}

function homeSpot(player) {
  const def = TEAMS[player.team].home[player.num - 1];
  return {
    x: PITCH.x + def.x * PITCH.w,
    y: PITCH.y + def.y * PITCH.h,
  };
}

/** Put everyone on their kickoff spots; the team that conceded restarts. */
export function placeKickoff(world, kickingTeam) {
  for (const p of world.players) {
    const s = homeSpot(p);
    p.hx = s.x;
    p.hy = s.y;
    p.x = s.x;
    p.y = s.y;
    p.vx = 0;
    p.vy = 0;
    p.face = p.team === 0 ? 0 : Math.PI;
    p.kickCd = 0;
  }
  // The kickoff taker stands beside the ball, the other forward a step behind.
  const taker = world.players.find((p) => p.team === kickingTeam && p.role === 'FW');
  taker.x = PITCH.x + PITCH.w / 2 - 26 * TEAMS[kickingTeam].attacks;
  taker.y = PITCH.y + PITCH.h / 2 + 14;
  const mate = world.players.find((p) => p.team === kickingTeam && p.role === 'FW' && p !== taker);
  if (mate) {
    mate.x = PITCH.x + PITCH.w / 2 - 70 * TEAMS[kickingTeam].attacks;
    mate.y = PITCH.y + PITCH.h / 2 - 30;
  }
  const b = world.ball;
  b.x = PITCH.x + PITCH.w / 2;
  b.y = PITCH.y + PITCH.h / 2;
  b.vx = 0;
  b.vy = 0;
  b.owner = taker;
  b.lastTouch = kickingTeam;
  // Control an Ember forward at kickoff.
  world.controlled = world.players.findIndex((p) => p.team === 0 && p.role === 'FW');
}

export function startMatch(world) {
  if (world.phase !== 'title') return;
  world.phase = 'play';
  world.phaseT = 0;
}

export function goalLineX(team) {
  // The goal the team defends: team 0 defends the left line, team 1 the right.
  return team === 0 ? PITCH.x : PITCH.x + PITCH.w;
}

export function attackGoalX(team) {
  return team === 0 ? PITCH.x + PITCH.w : PITCH.x;
}

function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) {
    p.vx *= 0.8;
    p.vy *= 0.8;
    return;
  }
  const want = Math.min(speed, (d / dt) * 0.55);
  const ax = (dx / d) * PLAYER.accel;
  const ay = (dy / d) * PLAYER.accel;
  p.vx += ax * dt;
  p.vy += ay * dt;
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > want) {
    p.vx = (p.vx / sp) * want;
    p.vy = (p.vy / sp) * want;
  }
  if (sp > 20) p.face = Math.atan2(p.vy, p.vx);
}

function shootBall(world, player, tx, ty, power, sounds) {
  const b = world.ball;
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = BALL.shootSpeed * power;
  b.vx = (dx / d) * speed;
  b.vy = (dy / d) * speed;
  b.owner = null;
  b.lastTouch = player.team;
  player.kickCd = 0.35;
  sounds?.kick(power);
}

function passBall(world, player, sounds) {
  const mates = world.players.filter((p) => p.team === player.team && p !== player && p.role !== 'GK');
  if (mates.length === 0) return false;
  // The most forward open mate: ahead of the carrier, far from opponents.
  let best = null;
  let bestScore = -Infinity;
  const dir = TEAMS[player.team].attacks;
  for (const m of mates) {
    const forward = (m.x - player.x) * dir;
    let nearestOpp = Infinity;
    for (const o of world.players) {
      if (o.team !== player.team) nearestOpp = Math.min(nearestOpp, dist(m.x, m.y, o.x, o.y));
    }
    const s = forward * 1.2 + nearestOpp * 0.8 - dist(m.x, m.y, player.x, player.y) * 0.2;
    if (s > bestScore) {
      bestScore = s;
      best = m;
    }
  }
  if (!best) return false;
  const b = world.ball;
  const dx = best.x - player.x;
  const dy = best.y - player.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = Math.min(BALL.passSpeed, 260 + d * 1.1);
  b.vx = (dx / d) * speed;
  b.vy = (dy / d) * speed;
  b.owner = null;
  b.lastTouch = player.team;
  player.kickCd = 0.3;
  sounds?.pass();
  return true;
}

function spawnGoalBurst(world, gx, gy) {
  const colours = ['#ffd23e', '#ffffff', TEAMS[0].colour, TEAMS[1].colour, '#7dff9e'];
  for (let i = 0; i < 110; i++) {
    const a = world.rng() * Math.PI * 2;
    const sp = 120 + world.rng() * 420;
    world.particles.push({
      x: gx, y: gy,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 160,
      life: 0.9 + world.rng() * 0.9,
      age: 0,
      size: 3 + world.rng() * 5,
      colour: colours[Math.floor(world.rng() * colours.length)],
      spin: (world.rng() - 0.5) * 12,
    });
  }
  world.shake = 9;
}

function onGoal(world, scoringTeam, sounds) {
  const other = 1 - scoringTeam;
  world.score[scoringTeam] += 1;
  const gx = attackGoalX(scoringTeam);
  const gy = (goalTop + goalBottom) / 2;
  spawnGoalBurst(world, gx, gy);
  const scorer = world.players.find((p) => p.team === scoringTeam && p.role === 'FW');
  world.events.push({
    min: Math.floor(world.clock) + 1,
    text: `${TEAMS[scoringTeam].name} — #${scorer ? scorer.num : 9} finds the net`,
  });
  world.banner = {
    text: 'GOAL!',
    sub: `${TEAMS[scoringTeam].name} score — ${world.score[0]} : ${world.score[1]}`,
    t: 0,
  };
  world.phase = 'goal';
  world.phaseT = 0;
  world.ball.owner = null;
  world.ball.vx = 0;
  world.ball.vy = 0;
  sounds?.cheer();
  // Remember the conceding team for the restart kickoff.
  world._kickoffTeam = other;
}

function updateParticles(world, dt) {
  for (const pt of world.particles) {
    pt.age += dt;
    pt.vy += 620 * dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= 0.985;
  }
  world.particles = world.particles.filter((pt) => pt.age < pt.life && pt.y < FIELD.height + 20);
  if (world.shake > 0) world.shake = Math.max(0, world.shake - 30 * dt);
}

function aiFor(world, p, dt, sounds) {
  const b = world.ball;
  const team = TEAMS[p.team];
  const ownGoalX = goalLineX(p.team);
  const atkGoalX = attackGoalX(p.team);
  const myGoalY = (goalTop + goalBottom) / 2;

  if (p.role === 'GK') {
    // A keeper who smothers the ball plays it out to a defender at once.
    if (b.owner === p) {
      if (!passBall(world, p, sounds)) {
        const dir = p.team === 0 ? 1 : -1;
        shootBall(world, p, p.x + 420 * dir, PITCH.y + PITCH.h / 2 + (world.rng() - 0.5) * 200, 0.7, sounds);
      }
      return;
    }
    // Track the ball along the goal line; rush out when it comes close and fast.
    const ballThreat = Math.abs(b.x - ownGoalX) < 260 && Math.abs(b.vy) + Math.abs(b.vx) > 200;
    const tx = ownGoalX + (p.team === 0 ? 26 : -26);
    const ty = clamp(b.y, goalTop + 24, goalBottom - 24);
    if (ballThreat && Math.abs(b.x - ownGoalX) < 170) {
      moveToward(p, b.x, b.y, PLAYER.keeperSpeed, dt);
    } else {
      moveToward(p, tx, ty, PLAYER.keeperSpeed * 0.8, dt);
    }
    // A keeper smothers a slow ball at his feet.
    if (b.owner == null && dist(p.x, p.y, b.x, b.y) < PLAYER.radius + BALL.radius + 6) {
      b.vx = (b.x - p.x) * 6;
      b.vy = (b.y - p.y) * 6;
      b.owner = p;
      b.lastTouch = p.team;
    }
    return;
  }

  const nearest = nearestToBall(world);
  const teamHasBall = b.owner ? b.owner.team === p.team : nearest.team === p.team;
  const dBall = dist(p.x, p.y, b.x, b.y);

  if (b.owner === p) {
    // Dribbling: run at the goal, shoot in range, pass when pressed.
    const dGoal = Math.abs(atkGoalX - p.x);
    p.decideCd -= dt;
    if (dGoal < 330 && p.decideCd <= 0) {
      p.decideCd = 1.1 + world.rng() * 0.8;
      const aimY = myGoalY + (world.rng() - 0.5) * (GOAL.mouth - 50);
      shootBall(world, p, atkGoalX, aimY, 0.9 + world.rng() * 0.2, sounds);
      return;
    }
    let presser = Infinity;
    for (const o of world.players) if (o.team !== p.team) presser = Math.min(presser, dist(p.x, p.y, o.x, o.y));
    if (presser < 55 && p.decideCd <= 0) {
      p.decideCd = 1.4;
      if (world.rng() < 0.65 && passBall(world, p, sounds)) return;
    }
    moveToward(p, atkGoalX, myGoalY + (p.y - myGoalY) * 0.35, PLAYER.speed, dt);
    return;
  }

  if (teamHasBall) {
    // Support: hold a spot ahead of the ball, spread across the pitch.
    const lane = p.role === 'DF' ? 0.16 : 0.42;
    const tx = clamp(p.hx + (b.x - p.hx) * lane, PITCH.x + 30, PITCH.x + PITCH.w - 30);
    const ty = clamp(p.hy + (b.y - p.hy) * lane, PITCH.y + 30, PITCH.y + PITCH.h - 30);
    moveToward(p, tx, ty, PLAYER.speed * 0.75, dt);
    return;
  }

  // Defending: the closest outfielders press, the rest drop goal-side.
  const mates = world.players.filter((q) => q.team === p.team && q.role !== 'GK');
  const sorted = [...mates].sort((a, c) => dist(a.x, a.y, b.x, b.y) - dist(c.x, c.y, b.x, b.y));
  const pressing = sorted.slice(0, 2).includes(p);
  if (pressing || b.owner == null) {
    moveToward(p, b.x, b.y, PLAYER.chaseSpeed, dt);
  } else {
    const gx = ownGoalX + (p.team === 0 ? 190 : -190);
    const tx = clamp((p.hx + gx) / 2 + (b.x - p.hx) * 0.18, PITCH.x + 30, PITCH.x + PITCH.w - 30);
    const ty = clamp((p.hy + myGoalY) / 2 + (b.y - p.hy) * 0.18, PITCH.y + 30, PITCH.y + PITCH.h - 30);
    moveToward(p, tx, ty, PLAYER.speed * 0.8, dt);
  }
}

function nearestToBall(world, team) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    if (team !== undefined && p.team !== team) continue;
    const d = dist(p.x, p.y, world.ball.x, world.ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function updateBall(world, dt, sounds) {
  const b = world.ball;
  b.stealCd = Math.max(0, b.stealCd - dt);

  if (b.owner) {
    // Dribble: the ball rides just ahead of its carrier.
    const o = b.owner;
    const tx = o.x + Math.cos(o.face) * PLAYER.dribbleOffset;
    const ty = o.y + Math.sin(o.face) * PLAYER.dribbleOffset;
    b.vx = (tx - b.x) * 14;
    b.vy = (ty - b.y) * 14;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    // A nearby opponent can steal it.
    if (b.stealCd <= 0) {
      for (const q of world.players) {
        if (q.team === o.team || q.kickCd > 0) continue;
        if (dist(q.x, q.y, b.x, b.y) < PLAYER.radius + BALL.radius + 2) {
          b.owner = q;
          b.lastTouch = q.team;
          b.stealCd = BALL.stealCooldown;
          q.kickCd = 0.25;
          sounds?.kick(0.4);
          break;
        }
      }
    }
    return;
  }

  b.x += b.vx * dt;
  b.y += b.vy * dt;
  const decay = Math.exp(-BALL.friction * dt);
  b.vx *= decay;
  b.vy *= decay;
  if (Math.hypot(b.vx, b.vy) < 6) {
    b.vx = 0;
    b.vy = 0;
  }

  // Top and bottom walls.
  if (b.y - BALL.radius < PITCH.y) {
    b.y = PITCH.y + BALL.radius;
    b.vy = Math.abs(b.vy) * 0.6;
  }
  if (b.y + BALL.radius > PITCH.y + PITCH.h) {
    b.y = PITCH.y + PITCH.h - BALL.radius;
    b.vy = -Math.abs(b.vy) * 0.6;
  }

  // Goal posts: four small circles the ball bounces off with a rattle.
  const posts = [
    { x: PITCH.x, y: goalTop },
    { x: PITCH.x, y: goalBottom },
    { x: PITCH.x + PITCH.w, y: goalTop },
    { x: PITCH.x + PITCH.w, y: goalBottom },
  ];
  for (const post of posts) {
    const d = dist(b.x, b.y, post.x, post.y);
    const min = BALL.radius + GOAL.post;
    if (d < min && d > 0.01) {
      const nx = (b.x - post.x) / d;
      const ny = (b.y - post.y) / d;
      b.x = post.x + nx * min;
      b.y = post.y + ny * min;
      const dot = b.vx * nx + b.vy * ny;
      if (dot < 0) {
        b.vx -= 2 * dot * nx;
        b.vy -= 2 * dot * ny;
        b.vx *= 0.7;
        b.vy *= 0.7;
        sounds?.post();
      }
    }
  }

  // Goal lines: inside the mouth is a goal, outside it the ball bounces back.
  if (b.x - BALL.radius < PITCH.x) {
    if (b.y > goalTop + 4 && b.y < goalBottom - 4) {
      onGoal(world, 1, sounds);
      return;
    }
    b.x = PITCH.x + BALL.radius;
    b.vx = Math.abs(b.vx) * 0.55;
  }
  if (b.x + BALL.radius > PITCH.x + PITCH.w) {
    if (b.y > goalTop + 4 && b.y < goalBottom - 4) {
      onGoal(world, 0, sounds);
      return;
    }
    b.x = PITCH.x + PITCH.w - BALL.radius;
    b.vx = -Math.abs(b.vx) * 0.55;
  }

  // A slow loose ball is picked up by the nearest player who reaches it.
  if (Math.hypot(b.vx, b.vy) < 240) {
    for (const p of world.players) {
      if (p.kickCd > 0) continue;
      if (dist(p.x, p.y, b.x, b.y) < PLAYER.radius + BALL.radius + 2) {
        b.owner = p;
        b.lastTouch = p.team;
        b.vx = 0;
        b.vy = 0;
        break;
      }
    }
  }
}

function updateControlled(world, input, dt, sounds, scale) {
  const p = world.players[world.controlled];
  if (!p || p.role === 'GK') return;
  const mv = input.moveVector();
  if (mv) {
    let dx;
    let dy;
    if (mv.touch) {
      // Steer toward the finger, mapped from canvas pixels to logical space.
      const r = input.canvas.getBoundingClientRect();
      const lx = ((input.touch.x / r.width) * FIELD.width - p.x);
      const ly = ((input.touch.y / r.height) * FIELD.height - p.y);
      const d = Math.hypot(lx, ly) || 1;
      if (d > 30) {
        dx = lx / d;
        dy = ly / d;
      } else {
        dx = 0;
        dy = 0;
      }
    } else {
      dx = mv.x;
      dy = mv.y;
    }
    if (dx !== 0 || dy !== 0) {
      p.vx += dx * PLAYER.accel * dt;
      p.vy += dy * PLAYER.accel * dt;
      const sp = Math.hypot(p.vx, p.vy);
      const max = world.ball.owner === p ? PLAYER.speed : PLAYER.speed * 1.05;
      if (sp > max) {
        p.vx = (p.vx / sp) * max;
        p.vy = (p.vy / sp) * max;
      }
      p.face = Math.atan2(dy, dx);
    }
  } else {
    p.vx *= 0.82;
    p.vy *= 0.82;
  }

  if (world.ball.owner === p) {
    if (input.wasPressed(' ') || input.wasPressed('Enter')) {
      // Shoot at the goal the player attacks, aiming a little off-centre.
      const gx = attackGoalX(p.team);
      const gy = (goalTop + goalBottom) / 2 + (p.y - (goalTop + goalBottom) / 2) * -0.35;
      shootBall(world, p, gx, gy, 1, sounds);
    } else if (input.wasPressed('Shift') || input.wasPressed('x')) {
      passBall(world, p, sounds);
    }
    const click = input.clickPoint();
    if (click && scale) {
      const lx = (click.x / scale.w) * FIELD.width;
      const ly = (click.y / scale.h) * FIELD.height;
      shootBall(world, p, lx, ly, 0.95, sounds);
    }
  } else {
    input.clickPoint(); // swallow clicks while not in possession
  }
}

/** Advance the world one fixed step. `input` may be null (attract mode). */
export function updateWorld(world, dt, input, sounds, scale) {
  updateParticles(world, dt);
  if (world.banner) {
    world.banner.t += dt;
    if (world.banner.t > 3.2) world.banner = null;
  }
  if (world.phase === 'goal') {
    world.phaseT += dt;
    if (world.phaseT >= GOAL_FREEZE) {
      placeKickoff(world, world._kickoffTeam ?? 1);
      world.phase = 'play';
      world.phaseT = 0;
    }
    return;
  }
  if (world.phase !== 'play') return;

  world.clock += dt;
  if (world.clock >= MATCH_SECONDS) {
    world.clock = MATCH_SECONDS;
    world.phase = 'fulltime';
    world.phaseT = 0;
    // No banner: the full-time overlay carries the result card.
    sounds?.whistle(true);
    const s = world.score;
    const key = s[0] > s[1] ? 'win' : s[0] < s[1] ? 'loss' : 'draw';
    try {
      const prev = JSON.parse(localStorage.getItem(BEST_KEY) || 'null');
      if (!prev || s[0] > prev.for) localStorage.setItem(BEST_KEY, JSON.stringify({ for: s[0], against: s[1], result: key }));
    } catch {
      // A browser that blocks storage still plays fine.
    }
    return;
  }

  for (const p of world.players) p.kickCd = Math.max(0, p.kickCd - dt);

  // The controlled player switches to the Ember outfielder nearest the ball.
  world.switchTimer -= dt;
  if (world.switchTimer <= 0) {
    world.switchTimer = 0.25;
    let best = null;
    let bestD = Infinity;
    for (let i = 0; i < world.players.length; i++) {
      const p = world.players[i];
      if (p.team !== 0 || p.role === 'GK') continue;
      const d = dist(p.x, p.y, world.ball.x, world.ball.y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    const cur = world.players[world.controlled];
    if (best !== null && best !== world.controlled) {
      const curD = cur ? dist(cur.x, cur.y, world.ball.x, world.ball.y) : Infinity;
      if (bestD < curD - 40) world.controlled = best;
    }
  }

  if (input) updateControlled(world, input, dt, sounds, scale);
  // Every outfield AI steers every step; shoot/pass decisions are rate-limited
  // inside aiFor by each player's decideCd.
  for (let i = 0; i < world.players.length; i++) {
    if (i === world.controlled) continue;
    aiFor(world, world.players[i], dt, sounds);
  }

  // Integrate everyone's movement.
  for (const p of world.players) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }

  // Everyone stays on the pitch.
  for (const p of world.players) {
    p.x = clamp(p.x, PITCH.x + PLAYER.radius * 0.4, PITCH.x + PITCH.w - PLAYER.radius * 0.4);
    p.y = clamp(p.y, PITCH.y + PLAYER.radius * 0.4, PITCH.y + PITCH.h - PLAYER.radius * 0.4);
  }

  updateBall(world, dt, sounds);
}

/** Advance in small fixed steps so a slow frame cannot tunnel the ball. */
export function stepWorld(world, dt, input, sounds, scale) {
  let remaining = Math.min(dt, 0.1);
  while (remaining > 0) {
    const h = Math.min(STEP, remaining);
    updateWorld(world, h, input, sounds, scale);
    remaining -= h;
  }
  if (input) input.endFrame();
}

export function fullTimeLine(world) {
  const [a, b] = world.score;
  if (a > b) return `${TEAMS[0].name} win ${a} — ${b}`;
  if (b > a) return `${TEAMS[1].name} win ${b} — ${a}`;
  return `Honours even at ${a} — ${b}`;
}

export { goalTop, goalBottom };
