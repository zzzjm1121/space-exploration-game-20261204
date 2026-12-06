// Kestrel Survey — screenshot staging. Each named scene plays the real rules
// forward from a fresh sector for a fixed number of steps, steered by a
// simple autopilot, so the frame is what a short game really looks like and
// the same seed always gives the same frame. The start scene idles near the
// beacon on the title screen; play surveys a planet mid-mission; discovery
// catches a scan finishing; end flies carelessly until the mission is lost.

import { BASE, SHIP, STEP } from './config.js';
import { distance } from './random.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 34;
const DISCOVERY_SECONDS = 58;
const END_SECONDS = 300;
const SAMPLE = STEP;

/** Steer toward a point: thrust along the direction that closes the gap. */
function steerToward(world, tx, ty) {
  const ship = world.ship;
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 30) return { left: false, right: false, up: false, down: false, brake: false, scan: false, nav: null };
  const speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
  const wantX = (dx / d) * 220;
  const wantY = (dy / d) * 220;
  return {
    left: wantX - ship.vx < -30,
    right: wantX - ship.vx > 30,
    up: wantY - ship.vy < -30,
    down: wantY - ship.vy > 30,
    brake: speed > 240 && d < 220,
    scan: false,
    nav: null,
  };
}

/** The competent pilot: visit unscanned planets, scan them, grab artifacts. */
function pilot(world) {
  const ship = world.ship;
  const s = world.state;
  if (s.scan) return { left: false, right: false, up: false, down: false, brake: true, scan: true, nav: null };
  const near = world.nearestUnscannedPlanet();
  const speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
  if (near && near.edgeDistance <= SHIP.scanRange) {
    // Slow down first: a scan at speed only interrupts itself.
    if (speed > 120) return { left: false, right: false, up: false, down: false, brake: true, scan: false, nav: null };
    return { left: false, right: false, up: false, down: false, brake: true, scan: true, nav: null };
  }
  const art = world.nearestArtifact();
  if (art && art.dist <= SHIP.collectRange + 20) {
    return { left: false, right: false, up: false, down: false, brake: false, scan: true, nav: null };
  }
  if (ship.fuel < 22 && !s.docked) return steerToward(world, BASE.x, BASE.y);
  if (near) return steerToward(world, near.planet.x, near.planet.y);
  if (art) return steerToward(world, art.artifact.x, art.artifact.y);
  return steerToward(world, BASE.x, BASE.y);
}

/** The careless pilot: full thrust at the farthest planet, never refuels. */
function carelessPilot(world) {
  const ship = world.ship;
  let far = null;
  let farD = -1;
  for (const p of world.planets) {
    const d = distance(ship.x, ship.y, p.x, p.y);
    if (d > farD) { farD = d; far = p; }
  }
  if (!far) return { left: false, right: false, up: false, down: false, brake: false, scan: false, nav: null };
  const dx = far.x - ship.x;
  const dy = far.y - ship.y;
  const d = Math.sqrt(dx * dx + dy * dy) || 1;
  return {
    left: dx / d < -0.4,
    right: dx / d > 0.4,
    up: dy / d < -0.4,
    down: dy / d > 0.4,
    brake: false,
    scan: false,
    nav: null,
  };
}

function runFor(world, seconds, drive) {
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    if (world.state.outcome) break;
    world.step(SAMPLE, drive(world));
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Unknown names stage the title scene.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    runFor(world, PLAY_SECONDS, pilot);
    return { screen: 'play', nav: null };
  }
  if (name === 'discovery') {
    // Fly until the third planet is charted, then hold the frame: the log's
    // last line is a fresh discovery and the survey stands at 3/7.
    const steps = Math.floor(DISCOVERY_SECONDS / SAMPLE);
    for (let i = 0; i < steps; i += 1) {
      if (world.state.outcome) break;
      world.step(SAMPLE, pilot(world));
      if (world.state.scannedCount >= 3) {
        for (let j = 0; j < 30; j += 1) world.step(SAMPLE, { left: false, right: false, up: false, down: false, brake: true, scan: false, nav: null });
        break;
      }
    }
    return { screen: 'play', nav: null };
  }
  if (name === 'end') {
    runFor(world, END_SECONDS, carelessPilot);
    if (!world.state.outcome) {
      // The careless run should end lost; if it somehow survived, let the
      // clock finish the story rather than fake an outcome.
      world.state.timeLeft = 0.5;
      runFor(world, 2, carelessPilot);
    }
    return { screen: world.state.outcome ? 'over' : 'play', nav: null };
  }
  runFor(world, START_SECONDS, (w) => steerToward(w, BASE.x + 220, BASE.y - 160));
  return { screen: 'title', nav: null };
}
