// Golden Boot Arena — canvas rendering. The logical field is 1280x720; the
// renderer scales it to the window and letterboxes, so the game looks right at
// any window size, including the 1280x480 screenshot frame.
import { FIELD, FONT, GOAL, PALETTE, PITCH, PLAYER, BALL, TEAMS } from './config.js';
import { clamp, createRandom } from './random.js';
import { goalBottom, goalTop } from './world.js';

// The crowd is one fixed set of dots, seeded once, so every frame agrees.
const crowdRng = createRandom(99);
const CROWD = [];
for (let i = 0; i < 900; i++) {
  CROWD.push({
    x: crowdRng() * FIELD.width,
    y: crowdRng() * FIELD.height,
    r: 1.6 + crowdRng() * 2.2,
    c: ['#e8dcc8', '#c8d8e8', '#e8c8c8', '#d8e8c8', '#f0e0b0', '#b8c8d8'][Math.floor(crowdRng() * 6)],
    a: 0.35 + crowdRng() * 0.5,
  });
}

export function layout(canvas) {
  const w = canvas.width;
  const h = canvas.height;
  const scale = Math.min(w / FIELD.width, h / FIELD.height);
  return {
    scale,
    ox: (w - FIELD.width * scale) / 2,
    oy: (h - FIELD.height * scale) / 2,
    w,
    h,
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPitch(ctx) {
  // Grass stripes.
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
    ctx.fillRect(PITCH.x + (i * PITCH.w) / stripes, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
  }
  ctx.strokeStyle = PALETTE.line;
  ctx.fillStyle = PALETTE.line;
  ctx.lineWidth = 3;
  // Boundary.
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and arcs, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 150), PITCH.y + 108, 150, PITCH.h - 216);
    ctx.strokeRect(Math.min(x0, x0 + dir * 62), PITCH.y + 178, 62, PITCH.h - 356);
    ctx.beginPath();
    ctx.arc(x0 + dir * 150, PITCH.y + PITCH.h / 2, 72, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
    ctx.stroke();
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(x0 + dir * 108, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    for (const cy of [PITCH.y, PITCH.y + PITCH.h]) {
      ctx.beginPath();
      ctx.arc(x0, cy, 16, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? -1 : 1;
    const gx = x0 + dir * GOAL.depth;
    // Net: a shallow box behind the line, drawn with a mesh.
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(Math.min(x0, gx), goalTop, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = PALETTE.net;
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = goalTop + (i * GOAL.mouth) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.min(x0, gx), y);
      ctx.lineTo(Math.max(x0, gx), y);
      ctx.stroke();
    }
    for (let i = 0; i <= 3; i++) {
      const x = Math.min(x0, gx) + (i * GOAL.depth) / 3;
      ctx.beginPath();
      ctx.moveTo(x, goalTop);
      ctx.lineTo(x, goalBottom);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x0, goalTop, GOAL.post, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x0, goalBottom, GOAL.post, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, p, world, time) {
  const team = TEAMS[p.team];
  const kit = p.role === 'GK' ? team.keeper : team.colour;
  const dark = p.role === 'GK' ? '#1d5c33' : team.dark;
  // Shadow.
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.ellipse(p.x + 3, p.y + PLAYER.radius - 3, PLAYER.radius * 0.95, PLAYER.radius * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player marker.
  if (world.players[world.controlled] === p && world.phase === 'play') {
    const bob = Math.sin(time * 5) * 2;
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - PLAYER.radius - 16 + bob);
    ctx.lineTo(p.x - 7, p.y - PLAYER.radius - 26 + bob);
    ctx.lineTo(p.x + 7, p.y - PLAYER.radius - 26 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius + 4, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Body.
  ctx.fillStyle = kit;
  ctx.strokeStyle = dark;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Facing tick.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x + Math.cos(p.face) * (PLAYER.radius - 4), p.y + Math.sin(p.face) * (PLAYER.radius - 4));
  ctx.lineTo(p.x + Math.cos(p.face) * (PLAYER.radius + 5), p.y + Math.sin(p.face) * (PLAYER.radius + 5));
  ctx.stroke();
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 0.5);
}

function drawBall(ctx, b, time) {
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.ellipse(b.x + 3, b.y + BALL.radius + 2, BALL.radius, BALL.radius * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f8f8f8';
  ctx.strokeStyle = '#22252a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(b.x, b.y, BALL.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Pentagons, rotating slowly so the spin reads.
  ctx.fillStyle = '#22252a';
  const rot = time * 2.2;
  for (let i = 0; i < 3; i++) {
    const a = rot + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(b.x + Math.cos(a) * 4.5, b.y + Math.sin(a) * 4.5, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawScoreboard(ctx, world) {
  const w = 470;
  const h = 78;
  const x = (FIELD.width - w) / 2;
  const y = 6;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textBaseline = 'middle';
  // Team names and score on the top row, the clock on the row below, all
  // inside the panel so nothing collides with the pitch lines.
  ctx.font = `bold 21px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillStyle = TEAMS[0].colour;
  ctx.fillText(TEAMS[0].short, x + 118, y + 24);
  ctx.textAlign = 'left';
  ctx.fillStyle = TEAMS[1].colour;
  ctx.fillText(TEAMS[1].short, x + w - 118, y + 24);
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'center';
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText(`${world.score[0]} : ${world.score[1]}`, x + w / 2, y + 24);
  const mm = String(Math.floor(world.clock / 60)).padStart(2, '0');
  const ss = String(Math.floor(world.clock % 60)).padStart(2, '0');
  ctx.font = `bold 17px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(`${mm}:${ss}`, x + w / 2, y + 56);
}

function drawBanner(ctx, world) {
  if (!world.banner) return;
  const t = world.banner.t;
  const pop = t < 0.25 ? 0.6 + (t / 0.25) * 0.4 : 1;
  const alpha = t > 2.4 ? Math.max(0, 1 - (t - 2.4) / 0.8) : 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(FIELD.width / 2, FIELD.height / 2 - 40);
  ctx.scale(pop, pop);
  ctx.font = `900 92px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.strokeText(world.banner.text, 0, 0);
  ctx.fillStyle = world.banner.text === 'GOAL!' ? PALETTE.gold : PALETTE.text;
  ctx.fillText(world.banner.text, 0, 0);
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 6;
  ctx.strokeText(world.banner.sub, 0, 62);
  ctx.fillText(world.banner.sub, 0, 62);
  ctx.restore();
}

function drawOverlay(ctx, world) {
  ctx.fillStyle = 'rgba(4, 10, 7, 0.62)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (world.phase === 'title') {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `900 64px ${FONT}`;
    ctx.fillText('GOLDEN BOOT ARENA', FIELD.width / 2, FIELD.height / 2 - 120);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText('Ember Foxes  vs  Azure Herons  ·  5-a-side  ·  90 seconds', FIELD.width / 2, FIELD.height / 2 - 62);
    ctx.font = `19px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('WASD / Arrows — move      Space — shoot      Shift / X — pass      Click — shoot at cursor', FIELD.width / 2, FIELD.height / 2 - 18);
    ctx.fillText('P — pause      M — mute      R — restart', FIELD.width / 2, FIELD.height / 2 + 12);
    const pulse = 0.65 + Math.sin(Date.now() / 350) * 0.35;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText('Press ENTER to kick off', FIELD.width / 2, FIELD.height / 2 + 66);
    ctx.globalAlpha = 1;
    if (world.best) {
      ctx.font = `16px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(`Best result here: ${world.best.for} — ${world.best.against} (${world.best.result})`, FIELD.width / 2, FIELD.height / 2 + 104);
    }
  } else if (world.phase === 'fulltime') {
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 58px ${FONT}`;
    ctx.fillText('FULL TIME', FIELD.width / 2, FIELD.height / 2 - 118);
    ctx.font = `bold 34px ${FONT}`;
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(`${TEAMS[0].name}  ${world.score[0]} — ${world.score[1]}  ${TEAMS[1].name}`, FIELD.width / 2, FIELD.height / 2 - 58);
    ctx.font = `20px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(fullTimeLine(world), FIELD.width / 2, FIELD.height / 2 - 16);
    if (world.events.length > 0) {
      ctx.font = `17px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      world.events.forEach((ev, i) => {
        ctx.fillText(`${ev.min}'  ${ev.text}`, FIELD.width / 2, FIELD.height / 2 + 22 + i * 26);
      });
    }
    const pulse = 0.65 + Math.sin(Date.now() / 350) * 0.35;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillText('Press R to play again', FIELD.width / 2, FIELD.height / 2 + 110);
    ctx.globalAlpha = 1;
  }
}

function fullTimeLine(world) {
  const [a, b] = world.score;
  if (a > b) return `${TEAMS[0].name} take the win`;
  if (b > a) return `${TEAMS[1].name} take the win`;
  return 'Honours even — a draw';
}

export function render(canvas, ctx, world, time, paused) {
  const { scale, ox, oy } = layout(canvas);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // Backdrop fills the whole canvas, whatever its shape.
  const bg = ctx.createLinearGradient(0, 0, 0, canvas.height);
  bg.addColorStop(0, PALETTE.backdropTop);
  bg.addColorStop(1, PALETTE.backdropBottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.setTransform(scale, 0, 0, scale, ox, oy);
  // A little shake on a goal, inside the logical field.
  if (world.shake > 0.5) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }

  // The stands: the whole logical field, crowd dotted over it.
  ctx.fillStyle = PALETTE.stand;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  for (const dot of CROWD) {
    // No crowd on the pitch itself.
    if (dot.x > PITCH.x - 8 && dot.x < PITCH.x + PITCH.w + 8 && dot.y > PITCH.y - 8 && dot.y < PITCH.y + PITCH.h + 8) continue;
    ctx.globalAlpha = dot.a;
    ctx.fillStyle = dot.c;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Stand boards.
  ctx.strokeStyle = PALETTE.standLine;
  ctx.lineWidth = 2;
  ctx.strokeRect(6, 6, FIELD.width - 12, FIELD.height - 12);

  drawPitch(ctx);
  drawGoals(ctx);
  // Players, far side first so the near side overlaps naturally.
  const sorted = [...world.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, p, world, time);
  drawBall(ctx, world.ball, time);
  // Goal confetti.
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, 1 - pt.age / pt.life);
    ctx.fillStyle = pt.colour;
    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.spin * pt.age);
    ctx.fillRect(-pt.size / 2, -pt.size / 2, pt.size, pt.size * 0.6);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  drawScoreboard(ctx, world);
  if (world.phase !== 'fulltime') drawBanner(ctx, world);

  // Hints along the bottom, inside the lower stand band.
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('WASD move · Space shoot · Shift pass · Click shoot at cursor · P pause · M mute', FIELD.width / 2, FIELD.height - 26);

  if (world.phase === 'title' || world.phase === 'fulltime') drawOverlay(ctx, world);
  if (paused && world.phase === 'play') {
    ctx.fillStyle = 'rgba(4, 10, 7, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 54px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2 - 10);
    ctx.font = `20px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Press P to resume', FIELD.width / 2, FIELD.height / 2 + 34);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}
