// Kestrel Survey — rendering. Everything is drawn on one canvas: the sector
// (parallax starfield, nebulae, planets, asteroids, artifacts, the beacon),
// the ship, and the interface (top bar, log, minimap, hints, title and end
// screens). No images and no fonts are loaded; it is all canvas primitives.

import { BASE, SHIP, VIEW, WORLD } from './config.js';
import { clamp } from './random.js';

const BG = '#050914';
const PANEL = 'rgba(6, 18, 34, 0.85)';
const PANEL_EDGE = '#1e4a66';
const TEXT = '#cfe8f5';
const DIM = '#7fa8bd';
const ACCENT = '#57d8e8';
const AMBER = '#ffc357';
const RED = '#ff6b5e';
const GREEN = '#7ee2a0';
const FONT = "13px ui-monospace, 'SF Mono', Menlo, Consolas, monospace";
const FONT_BIG = "bold 15px ui-monospace, 'SF Mono', Menlo, Consolas, monospace";

function cameraFor(world) {
  const ship = world.ship;
  const x = clamp(ship.x - VIEW.width / 2, 0, WORLD.width - VIEW.width);
  const y = clamp(ship.y - VIEW.height / 2, 0, WORLD.height - VIEW.height);
  return { x, y };
}

function bar(ctx, x, y, w, h, frac, colour, label) {
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = colour;
  ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
  ctx.strokeStyle = PANEL_EDGE;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  if (label) {
    ctx.fillStyle = TEXT;
    ctx.font = FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w + 8, y + h / 2);
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
}

function drawStars(ctx, world, cam, time) {
  for (const star of world.stars) {
    const par = 0.25 + star.layer * 0.25;
    const sx = star.x * par - cam.x * par;
    const sy = star.y * par - cam.y * par;
    if (sx < -4 || sx > VIEW.width + 4 || sy < -4 || sy > VIEW.height + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(time * 1.7 + star.twinkle);
    ctx.globalAlpha = tw * (0.5 + star.layer * 0.2);
    ctx.fillStyle = star.layer === 2 ? '#ffe9b0' : '#dfeeff';
    ctx.fillRect(sx, sy, star.size, star.size);
  }
  ctx.globalAlpha = 1;
}

function drawNebulae(ctx, world, cam) {
  for (const cloud of world.nebulae) {
    const sx = cloud.x - cam.x;
    const sy = cloud.y - cam.y;
    if (sx < -cloud.radius || sx > VIEW.width + cloud.radius) continue;
    if (sy < -cloud.radius || sy > VIEW.height + cloud.radius) continue;
    const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, cloud.radius);
    grad.addColorStop(0, `hsla(${cloud.hue}, 60%, 45%, 0.16)`);
    grad.addColorStop(1, `hsla(${cloud.hue}, 60%, 45%, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(sx, sy, cloud.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBase(ctx, cam) {
  const sx = BASE.x - cam.x;
  const sy = BASE.y - cam.y;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, BASE.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 195, 87, 0.15)';
  ctx.fill();
  ctx.fillStyle = AMBER;
  ctx.fillRect(-14, -3, 28, 6);
  ctx.fillRect(-3, -14, 6, 28);
  ctx.restore();
  ctx.fillStyle = AMBER;
  ctx.font = FONT_BIG;
  ctx.textAlign = 'center';
  ctx.fillText('BEACON HALCYON', sx, sy - BASE.radius - 12);
  ctx.fillStyle = DIM;
  ctx.font = FONT;
  ctx.fillText('dock to refuel + repair', sx, sy + BASE.radius + 16);
}

function drawPlanet(ctx, planet, cam, time) {
  const sx = planet.x - cam.x;
  const sy = planet.y - cam.y;
  if (sx < -planet.radius - 80 || sx > VIEW.width + planet.radius + 80) return;
  if (sy < -planet.radius - 80 || sy > VIEW.height + planet.radius + 80) return;
  ctx.save();
  ctx.translate(sx, sy);
  if (planet.ring) {
    ctx.strokeStyle = 'rgba(176, 143, 216, 0.55)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(0, 0, planet.radius * 1.7, planet.radius * 0.45, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  const grad = ctx.createRadialGradient(-planet.radius * 0.35, -planet.radius * 0.35, planet.radius * 0.1, 0, 0, planet.radius);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.25, planet.colour);
  grad.addColorStop(1, '#0a0f1e');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, planet.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  for (const c of planet.craters) {
    ctx.beginPath();
    ctx.arc(c.dx, c.dy, c.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = planet.scanned ? GREEN : 'rgba(207, 232, 245, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, planet.radius + 3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  const labelX = clamp(sx, 80, VIEW.width - 80);
  ctx.textAlign = 'center';
  ctx.fillStyle = planet.scanned ? GREEN : TEXT;
  ctx.font = FONT_BIG;
  ctx.fillText(planet.scanned ? `✓ ${planet.name}` : planet.name, labelX, sy - planet.radius - 26);
  ctx.fillStyle = DIM;
  ctx.font = FONT;
  ctx.fillText(planet.scanned ? `charted · ${planet.kind}` : planet.kind, labelX, sy + planet.radius + 16);
}

function drawAsteroids(ctx, world, cam) {
  ctx.fillStyle = '#6d7686';
  ctx.strokeStyle = '#3d4454';
  ctx.lineWidth = 1;
  for (const rock of world.asteroids) {
    const sx = rock.x - cam.x;
    const sy = rock.y - cam.y;
    if (sx < -40 || sx > VIEW.width + 40 || sy < -40 || sy > VIEW.height + 40) continue;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(rock.rot);
    ctx.beginPath();
    ctx.moveTo(rock.verts[0].x, rock.verts[0].y);
    for (let i = 1; i < rock.verts.length; i += 1) ctx.lineTo(rock.verts[i].x, rock.verts[i].y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawArtifacts(ctx, world, cam, time) {
  for (const art of world.artifacts) {
    if (art.collected) continue;
    const sx = art.x - cam.x;
    const sy = art.y - cam.y;
    if (sx < -30 || sx > VIEW.width + 30 || sy < -30 || sy > VIEW.height + 30) continue;
    const pulse = 0.6 + 0.4 * Math.sin(time * 2 + art.pulse);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(Math.PI / 4);
    ctx.strokeStyle = AMBER;
    ctx.globalAlpha = pulse;
    ctx.lineWidth = 2;
    ctx.strokeRect(-9, -9, 18, 18);
    ctx.fillStyle = 'rgba(255, 195, 87, 0.25)';
    ctx.fillRect(-9, -9, 18, 18);
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.fillStyle = AMBER;
    ctx.font = FONT;
    ctx.textAlign = 'center';
    ctx.fillText('◆ signal', sx, sy + 26);
  }
}

function drawShip(ctx, world, cam) {
  const ship = world.ship;
  const s = world.state;
  const sx = ship.x - cam.x;
  const sy = ship.y - cam.y;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  if (s.thrusting && ship.fuel > 0) {
    // Time-based flicker, so the same frame renders the same flame.
    const flick = 14 + 6 * Math.sin(s.elapsed * 31) + 4 * Math.sin(s.elapsed * 47);
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.moveTo(-SHIP.radius, 6);
    ctx.lineTo(-SHIP.radius - flick, 0);
    ctx.lineTo(-SHIP.radius, -6);
    ctx.closePath();
    ctx.fill();
  }
  const blink = s.elapsed < s.invulnerableUntil && Math.floor(s.elapsed * 12) % 2 === 0;
  ctx.globalAlpha = blink ? 0.35 : 1;
  ctx.fillStyle = '#dfeeff';
  ctx.strokeStyle = ACCENT;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(SHIP.radius + 6, 0);
  ctx.lineTo(-SHIP.radius, 10);
  ctx.lineTo(-SHIP.radius + 5, 0);
  ctx.lineTo(-SHIP.radius, -10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = ACCENT;
  ctx.beginPath();
  ctx.arc(2, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = TEXT;
  ctx.font = FONT_BIG;
  ctx.textAlign = 'center';
  ctx.fillText('KESTREL', sx, sy - SHIP.radius - 12);
}

function drawNavMarker(ctx, world, cam, nav) {
  if (!nav) return;
  const sx = nav.x - cam.x;
  const sy = nav.y - cam.y;
  if (sx < 0 || sx > VIEW.width || sy < 0 || sy > VIEW.height) return;
  ctx.strokeStyle = ACCENT;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(sx, sy, 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(sx - 18, sy);
  ctx.lineTo(sx - 6, sy);
  ctx.moveTo(sx + 6, sy);
  ctx.lineTo(sx + 18, sy);
  ctx.moveTo(sx, sy - 18);
  ctx.lineTo(sx, sy - 6);
  ctx.moveTo(sx, sy + 6);
  ctx.lineTo(sx, sy + 18);
  ctx.stroke();
}

function drawScanRing(ctx, world, cam) {
  const scan = world.state.scan;
  if (!scan) return;
  const sx = scan.planet.x - cam.x;
  const sy = scan.planet.y - cam.y;
  ctx.strokeStyle = ACCENT;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(sx, sy, scan.planet.radius + 14, -Math.PI / 2, -Math.PI / 2 + scan.progress * Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = ACCENT;
  ctx.font = FONT_BIG;
  ctx.textAlign = 'center';
  ctx.fillText(`SCANNING ${scan.planet.name}… ${Math.floor(scan.progress * 100)}%`, sx, sy - scan.planet.radius - 44);
}

function drawEdgeArrow(ctx, world, cam) {
  const near = world.nearestUnscannedPlanet();
  if (!near) return;
  const p = near.planet;
  const sx = p.x - cam.x;
  const sy = p.y - cam.y;
  if (sx > 40 && sx < VIEW.width - 40 && sy > 40 && sy < VIEW.height - 40) return;
  const cx = clamp(sx, 30, VIEW.width - 30);
  const cy = clamp(sy, 30, VIEW.height - 30);
  const angle = Math.atan2(sy - cy, sx - cx);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(-8, 8);
  ctx.lineTo(-8, -8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = AMBER;
  ctx.font = FONT;
  ctx.textAlign = 'center';
  ctx.fillText(`${p.name} ${Math.round(near.edgeDistance)}m`, clamp(cx, 90, VIEW.width - 90), cy + 26);
}

function drawTopBar(ctx, world) {
  const s = world.state;
  panel(ctx, 0, 0, VIEW.width, 46);
  ctx.fillStyle = ACCENT;
  ctx.font = 'bold 16px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('KESTREL SURVEY', 14, 24);
  ctx.fillStyle = DIM;
  ctx.font = FONT;
  ctx.fillText('Veil Sector', 168, 24);
  const mm = String(Math.floor(Math.max(0, s.timeLeft) / 60)).padStart(2, '0');
  const ss = String(Math.floor(Math.max(0, s.timeLeft) % 60)).padStart(2, '0');
  ctx.fillStyle = s.timeLeft < 60 ? RED : TEXT;
  ctx.textAlign = 'right';
  ctx.fillText(`T-${mm}:${ss}`, VIEW.width - 14, 24);
  ctx.textAlign = 'left';
  ctx.fillStyle = TEXT;
  ctx.fillText(`◈ ${s.credits} cr`, 300, 24);
  ctx.fillText(`⬡ ${s.ore} ore`, 420, 24);
  ctx.fillText(`Survey ${s.scannedCount}/7`, 540, 24);
  ctx.fillText(`Artifacts ${s.artifactsFound}/3`, 660, 24);
  bar(ctx, 800, 18, 110, 10, s.ship.fuel / 100, s.ship.fuel < 25 ? RED : AMBER, `FUEL ${Math.round(s.ship.fuel)}`);
  bar(ctx, 1000, 18, 110, 10, s.ship.hull / 100, s.ship.hull < 30 ? RED : GREEN, `HULL ${Math.round(s.ship.hull)}`);
}

function drawLog(ctx, world) {
  const s = world.state;
  const x = VIEW.width - 354;
  const y = 58;
  const w = 340;
  const h = 216;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = ACCENT;
  ctx.font = FONT_BIG;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('SHIP’S LOG', x + 10, y + 16);
  ctx.font = FONT;
  const entries = s.log.slice(-8);
  entries.forEach((entry, i) => {
    const ly = y + 40 + i * 20;
    ctx.fillStyle = DIM;
    ctx.fillText(entry.at, x + 10, ly);
    ctx.fillStyle = i === entries.length - 1 ? TEXT : DIM;
    const text = entry.text.length > 38 ? entry.text.slice(0, 37) + '…' : entry.text;
    ctx.fillText(text, x + 52, ly);
  });
  if (s.scan) {
    ctx.fillStyle = ACCENT;
    ctx.fillText(`▸ scanning ${s.scan.planet.name}…`, x + 10, y + h - 12);
  } else if (s.docked) {
    ctx.fillStyle = GREEN;
    ctx.fillText('▸ docked — refuelling', x + 10, y + h - 12);
  }
}

function drawMinimap(ctx, world) {
  const w = 210;
  const h = 150;
  const x = 14;
  const y = VIEW.height - h - 40;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = ACCENT;
  ctx.font = FONT;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('SECTOR MAP', x + 8, y + 12);
  const kx = (w - 16) / WORLD.width;
  const ky = (h - 28) / WORLD.height;
  const dot = (wx, wy) => [x + 8 + wx * kx, y + 20 + wy * ky];
  ctx.fillStyle = AMBER;
  const [bx, by] = dot(BASE.x, BASE.y);
  ctx.fillRect(bx - 3, by - 3, 6, 6);
  for (const p of world.planets) {
    const [px, py] = dot(p.x, p.y);
    ctx.fillStyle = p.scanned ? GREEN : p.colour;
    ctx.beginPath();
    ctx.arc(px, py, p.scanned ? 3 : 4, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const a of world.artifacts) {
    if (a.collected) continue;
    const [ax, ay] = dot(a.x, a.y);
    ctx.fillStyle = AMBER;
    ctx.fillRect(ax - 2, ay - 2, 4, 4);
  }
  const [sx, sy] = dot(world.ship.x, world.ship.y);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(sx, sy, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawHints(ctx, muted) {
  ctx.fillStyle = DIM;
  ctx.font = FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('WASD / arrows thrust · E scan + collect · Space brake · click to navigate · P pause · M sound ' + (muted ? '(muted)' : '(on)'), VIEW.width / 2, VIEW.height - 14);
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(3, 6, 14, 0.88)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = ACCENT;
  ctx.font = 'bold 54px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('KESTREL SURVEY', VIEW.width / 2, 190);
  ctx.fillStyle = TEXT;
  ctx.font = '20px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('Chart the Veil Sector', VIEW.width / 2, 232);
  ctx.fillStyle = DIM;
  ctx.font = '15px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('Seven uncharted planets. Three lost artifacts. One tank of fuel.', VIEW.width / 2, 272);
  ctx.fillText('Six minutes on the mission clock. Spend them wisely.', VIEW.width / 2, 296);
  ctx.fillStyle = TEXT;
  ctx.font = FONT_BIG;
  ctx.fillText('WASD / arrows — thrust      E — scan a planet, collect an artifact', VIEW.width / 2, 360);
  ctx.fillText('Space — brake      Click — set a course      Dock at Beacon Halcyon to refuel', VIEW.width / 2, 388);
  ctx.fillStyle = AMBER;
  ctx.font = 'bold 20px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('Press ENTER or click to launch', VIEW.width / 2, 460);
  ctx.fillStyle = DIM;
  ctx.font = FONT;
  ctx.fillText('Beware the asteroid belt. A hull at 0% ends the expedition.', VIEW.width / 2, 510);
}

function outcomeTitle(outcome) {
  if (outcome === 'complete') return { title: 'SECTOR CHARTED', colour: GREEN };
  if (outcome === 'lost') return { title: 'KESTREL LOST', colour: RED };
  if (outcome === 'stranded') return { title: 'STRANDED', colour: RED };
  return { title: 'TIME EXPIRED', colour: AMBER };
}

function drawOver(ctx, world) {
  const s = world.state;
  const { title, colour } = outcomeTitle(s.outcome);
  ctx.fillStyle = 'rgba(3, 6, 14, 0.86)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = colour;
  ctx.font = 'bold 48px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(title, VIEW.width / 2, 240);
  ctx.fillStyle = TEXT;
  ctx.font = '17px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(s.outcomeText, VIEW.width / 2, 292);
  ctx.fillStyle = ACCENT;
  ctx.font = 'bold 26px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(`FINAL SCORE  ${s.finalScore}`, VIEW.width / 2, 350);
  ctx.fillStyle = DIM;
  ctx.font = FONT_BIG;
  ctx.fillText(`Planets charted ${s.scannedCount}/7 · Artifacts ${s.artifactsFound}/3 · Credits ${s.credits}`, VIEW.width / 2, 392);
  ctx.fillStyle = AMBER;
  ctx.font = 'bold 18px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('Press R to fly again', VIEW.width / 2, 452);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(3, 6, 14, 0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = TEXT;
  ctx.font = 'bold 40px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2);
  ctx.fillStyle = DIM;
  ctx.font = FONT_BIG;
  ctx.fillText('Press P to resume', VIEW.width / 2, VIEW.height / 2 + 40);
}

/** Draw one frame. `view` carries the world, the screen and the nav target. */
export function render(ctx, view) {
  const { world, screen, nav, muted, time } = view;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cam = cameraFor(world);
  drawStars(ctx, world, cam, time);
  drawNebulae(ctx, world, cam);
  drawBase(ctx, cam);
  for (const planet of world.planets) drawPlanet(ctx, planet, cam, time);
  drawAsteroids(ctx, world, cam);
  drawArtifacts(ctx, world, cam, time);
  drawShip(ctx, world, cam);
  drawNavMarker(ctx, world, cam, nav);
  drawScanRing(ctx, world, cam);
  drawTopBar(ctx, world);
  drawLog(ctx, world);
  drawMinimap(ctx, world);
  drawHints(ctx, muted);
  drawEdgeArrow(ctx, world, cam);
  if (screen === 'title') drawTitle(ctx, world);
  else if (screen === 'over') drawOver(ctx, world);
  else if (screen === 'paused') drawPaused(ctx);
}
