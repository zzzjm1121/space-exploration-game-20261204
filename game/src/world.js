// Kestrel Survey — the world: sector generation, ship physics, scanning,
// collecting, docking, hazards and the mission's win and loss conditions.
// Pure logic, no DOM and no drawing, so it can be driven by the game loop,
// by the screenshot autopilot, or by a headless test.

import { ARTIFACT_NAMES, BASE, PLANETS, SCORE, SHIP, STEP, WORLD } from './config.js';
import { clamp, distance, makeRandom, range, shuffle } from './random.js';

export const EVENT_SCAN_DONE = 1;
export const EVENT_COLLECT = 2;
export const EVENT_HIT = 4;
export const EVENT_DOCK = 8;
export const EVENT_OVER = 16;
export const EVENT_SCAN_START = 32;

const MIN_PLANET_GAP = 340;
const MIN_BASE_GAP = 420;

function scatterPlanets(random) {
  const placed = [];
  for (const def of PLANETS) {
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 200; tries += 1) {
      x = range(random, 220, WORLD.width - 220);
      y = range(random, 220, WORLD.height - 220);
      const clearOfBase = distance(x, y, BASE.x, BASE.y) > MIN_BASE_GAP + def.radius;
      const clearOfOthers = placed.every((p) => distance(x, y, p.x, p.y) > MIN_PLANET_GAP + def.radius + p.radius);
      if (clearOfBase && clearOfOthers) break;
    }
    const craters = [];
    const craterCount = 3 + Math.floor(random() * 5);
    for (let i = 0; i < craterCount; i += 1) {
      craters.push({ dx: range(random, -0.6, 0.6) * def.radius, dy: range(random, -0.6, 0.6) * def.radius, r: range(random, 3, 9) });
    }
    placed.push({ ...def, x, y, scanned: false, craters, ring: def.name === 'Pell' });
  }
  return placed;
}

function scatterAsteroids(random, planets) {
  const rocks = [];
  for (let i = 0; i < WORLD.asteroids; i += 1) {
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 60; tries += 1) {
      x = range(random, 120, WORLD.width - 120);
      y = range(random, 120, WORLD.height - 120);
      const clear = distance(x, y, BASE.x, BASE.y) > 260
        && planets.every((p) => distance(x, y, p.x, p.y) > p.radius + 90);
      if (clear) break;
    }
    const verts = [];
    const n = 7 + Math.floor(random() * 3);
    for (let v = 0; v < n; v += 1) {
      const a = (v / n) * Math.PI * 2;
      const r = range(random, 12, 26);
      verts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
    }
    rocks.push({
      x, y,
      vx: range(random, -9, 9), vy: range(random, -9, 9),
      rot: range(random, 0, Math.PI * 2), spin: range(random, -0.3, 0.3),
      radius: 20, verts,
    });
  }
  return rocks;
}

function scatterArtifacts(random, planets) {
  const names = shuffle(random, [...ARTIFACT_NAMES]);
  return names.map((name, i) => {
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 120; tries += 1) {
      x = range(random, 200, WORLD.width - 200);
      y = range(random, 200, WORLD.height - 200);
      const clear = distance(x, y, BASE.x, BASE.y) > 380
        && planets.every((p) => distance(x, y, p.x, p.y) > p.radius + 140);
      if (clear) break;
    }
    return { name, x, y, collected: false, pulse: i * 2.1 };
  });
}

function scatterStars(random) {
  const stars = [];
  for (let layer = 0; layer < WORLD.starLayers.length; layer += 1) {
    for (let i = 0; i < WORLD.starLayers[layer]; i += 1) {
      stars.push({
        x: random() * WORLD.width,
        y: random() * WORLD.height,
        layer,
        size: range(random, 0.6, 1.8 + layer * 0.5),
        twinkle: range(random, 0, Math.PI * 2),
      });
    }
  }
  return stars;
}

function scatterNebulae(random) {
  const clouds = [];
  for (let i = 0; i < WORLD.nebulae; i += 1) {
    clouds.push({
      x: range(random, 300, WORLD.width - 300),
      y: range(random, 300, WORLD.height - 300),
      radius: range(random, 420, 700),
      hue: [214, 268, 178][i % 3],
    });
  }
  return clouds;
}

export class World {
  constructor(seed = WORLD.seed) {
    this.seed = seed;
    this.reset();
  }

  reset() {
    const random = makeRandom(this.seed);
    this.planets = scatterPlanets(random);
    this.asteroids = scatterAsteroids(random, this.planets);
    this.artifacts = scatterArtifacts(random, this.planets);
    this.stars = scatterStars(random);
    this.nebulae = scatterNebulae(random);
    this.state = {
      ship: {
        x: BASE.x, y: BASE.y - BASE.radius - 60,
        vx: 0, vy: 0, angle: -Math.PI / 2,
        fuel: SHIP.fuel, hull: SHIP.hull,
      },
      credits: 0,
      ore: 0,
      scannedCount: 0,
      artifactsFound: 0,
      timeLeft: WORLD.missionSeconds,
      elapsed: 0,
      log: [],
      scan: null,
      docked: false,
      outcome: null,
      outcomeText: '',
      strandedTimer: 0,
      invulnerableUntil: 0,
      thrusting: false,
      finalScore: 0,
    };
    this.log('Departed Beacon Halcyon.');
    this.log('Survey 7 planets, recover 3 artifacts.');
  }

  log(text) {
    const s = this.state;
    const mm = String(Math.floor(s.elapsed / 60)).padStart(2, '0');
    const ss = String(Math.floor(s.elapsed % 60)).padStart(2, '0');
    s.log.push({ at: `${mm}:${ss}`, text });
    if (s.log.length > 40) s.log.splice(0, s.log.length - 40);
  }

  get ship() { return this.state.ship; }

  nearestUnscannedPlanet() {
    const s = this.state.ship;
    let best = null;
    let bestD = Infinity;
    for (const p of this.planets) {
      if (p.scanned) continue;
      const d = distance(s.x, s.y, p.x, p.y) - p.radius;
      if (d < bestD) { bestD = d; best = p; }
    }
    return best === null ? null : { planet: best, edgeDistance: bestD };
  }

  nearestArtifact() {
    const s = this.state.ship;
    let best = null;
    let bestD = Infinity;
    for (const a of this.artifacts) {
      if (a.collected) continue;
      const d = distance(s.x, s.y, a.x, a.y);
      if (d < bestD) { bestD = d; best = a; }
    }
    return best === null ? null : { artifact: best, dist: bestD };
  }

  dockedNow() {
    const s = this.state.ship;
    return distance(s.x, s.y, BASE.x, BASE.y) < BASE.dockRange;
  }

  score() {
    const s = this.state;
    let total = s.credits;
    if (s.outcome === 'complete') {
      total += SCORE.surveyCompleteBonus + Math.floor(s.timeLeft) * SCORE.timeBonusPerSecond;
    }
    return total;
  }

  finish(outcome, text) {
    const s = this.state;
    if (s.outcome) return EVENT_OVER;
    s.outcome = outcome;
    s.outcomeText = text;
    s.finalScore = this.score();
    this.log(text);
    return EVENT_OVER;
  }

  /** One fixed step. `input` carries thrust keys, brake, scan and a nav target. */
  step(dt, input) {
    const s = this.state;
    const ship = s.ship;
    if (s.outcome) return 0;
    let events = 0;
    s.elapsed += dt;
    s.timeLeft -= dt;
    if (s.timeLeft <= 0) {
      s.timeLeft = 0;
      return this.finish('timeup', `Mission clock expired. Sector ${s.scannedCount}/7 charted, ${s.artifactsFound}/3 artifacts.`);
    }

    // --- thrust: keyboard, or steering toward a clicked nav target ---
    let ax = 0;
    let ay = 0;
    if (input.left) ax -= 1;
    if (input.right) ax += 1;
    if (input.up) ay -= 1;
    if (input.down) ay += 1;
    if (input.nav) {
      const d = distance(ship.x, ship.y, input.nav.x, input.nav.y);
      if (d > 26) {
        ax = (input.nav.x - ship.x) / d;
        ay = (input.nav.y - ship.y) / d;
      }
    }
    if (input.brake) {
      ship.vx -= ship.vx * SHIP.brake * dt / 100;
      ship.vy -= ship.vy * SHIP.brake * dt / 100;
      if (Math.abs(ship.vx) < 4) ship.vx = 0;
      if (Math.abs(ship.vy) < 4) ship.vy = 0;
    }
    const wantThrust = (ax !== 0 || ay !== 0) && ship.fuel > 0;
    if (wantThrust) {
      const len = Math.sqrt(ax * ax + ay * ay);
      ship.vx += (ax / len) * SHIP.thrust * dt;
      ship.vy += (ay / len) * SHIP.thrust * dt;
      ship.fuel = Math.max(0, ship.fuel - SHIP.fuelDrainPerSecond * dt);
      s.thrusting = true;
    } else {
      s.thrusting = false;
    }
    ship.vx *= Math.max(0, 1 - SHIP.drag * dt);
    ship.vy *= Math.max(0, 1 - SHIP.drag * dt);
    const speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx *= SHIP.maxSpeed / speed;
      ship.vy *= SHIP.maxSpeed / speed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    ship.x = clamp(ship.x, 30, WORLD.width - 30);
    ship.y = clamp(ship.y, 30, WORLD.height - 30);
    if (speed > 12) ship.angle = Math.atan2(ship.vy, ship.vx);

    // --- docking: slow near the beacon refuels and repairs ---
    const docked = this.dockedNow() && speed < 90;
    if (docked && !s.docked) {
      this.log('Docked at Beacon Halcyon. Refuelling.');
      events |= EVENT_DOCK;
    }
    s.docked = docked;
    if (docked) {
      ship.fuel = Math.min(SHIP.fuel, ship.fuel + 30 * dt);
      ship.hull = Math.min(SHIP.hull, ship.hull + 6 * dt);
      s.strandedTimer = 0;
    }

    // --- stranded: out of fuel and barely drifting, away from the beacon ---
    if (ship.fuel <= 0 && speed < 8 && !docked) {
      s.strandedTimer += dt;
      if (s.strandedTimer > 2) {
        return this.finish('stranded', 'Fuel exhausted. The Kestrel drifts, dark, between the stars.');
      }
    } else {
      s.strandedTimer = 0;
    }

    // --- scanning: hold E near a planet to chart it ---
    if (s.scan) {
      const p = s.scan.planet;
      const edge = distance(ship.x, ship.y, p.x, p.y) - p.radius;
      if (edge > SHIP.scanRange + 30 || speed > 140) {
        if (s.scan.progress > 0.25) this.log(`Scan of ${p.name} interrupted.`);
        s.scan = null;
      } else {
        s.scan.progress += dt / SHIP.scanSeconds;
        if (s.scan.progress >= 1) {
          p.scanned = true;
          s.scannedCount += 1;
          s.credits += p.payout;
          s.ore += p.payout;
          this.log(`Charted ${p.name} — +${p.payout} cr`);
          s.scan = null;
          events |= EVENT_SCAN_DONE;
        }
      }
    } else if (input.scan) {
      const near = this.nearestUnscannedPlanet();
      if (near && near.edgeDistance <= SHIP.scanRange) {
        s.scan = { planet: near.planet, progress: 0 };
        this.log(`Scanning ${near.planet.name}…`);
        events |= EVENT_SCAN_START;
      } else {
        const art = this.nearestArtifact();
        if (art && art.dist <= SHIP.collectRange + 30) {
          art.artifact.collected = true;
          s.artifactsFound += 1;
          s.credits += SCORE.artifactBonus;
          this.log(`Recovered ${art.artifact.name} — +${SCORE.artifactBonus} cr.`);
          events |= EVENT_COLLECT;
        }
      }
    }

    // --- planets are solid: bounce the ship off their edge ---
    for (const p of this.planets) {
      const d = distance(ship.x, ship.y, p.x, p.y);
      const min = p.radius + SHIP.radius;
      if (d < min && d > 0.01) {
        const nx = (ship.x - p.x) / d;
        const ny = (ship.y - p.y) / d;
        ship.x = p.x + nx * min;
        ship.y = p.y + ny * min;
        const into = ship.vx * nx + ship.vy * ny;
        if (into < 0) {
          ship.vx -= into * nx * 1.4;
          ship.vy -= into * ny * 1.4;
        }
      }
    }

    // --- asteroids drift and hurt on impact ---
    for (const rock of this.asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.rot += rock.spin * dt;
      if (rock.x < 0) rock.x += WORLD.width;
      if (rock.x > WORLD.width) rock.x -= WORLD.width;
      if (rock.y < 0) rock.y += WORLD.height;
      if (rock.y > WORLD.height) rock.y -= WORLD.height;
      const d = distance(ship.x, ship.y, rock.x, rock.y);
      if (d < rock.radius + SHIP.radius && s.elapsed > s.invulnerableUntil) {
        ship.hull -= SHIP.asteroidDamage;
        s.invulnerableUntil = s.elapsed + 0.9;
        const nx = (ship.x - rock.x) / (d || 1);
        const ny = (ship.y - rock.y) / (d || 1);
        ship.vx += nx * 160;
        ship.vy += ny * 160;
        this.log('Hull strike! Asteroid impact.');
        events |= EVENT_HIT;
        if (ship.hull <= 0) {
          ship.hull = 0;
          return this.finish('lost', 'Hull breached. The Kestrel is lost with all hands… in the log, anyway.');
        }
      }
    }

    // --- win: every planet charted and every artifact home ---
    if (s.scannedCount === this.planets.length && s.artifactsFound === this.artifacts.length) {
      return this.finish('complete', 'Sector charted! All 7 planets, all 3 artifacts recovered.');
    }
    return events;
  }
}

export { STEP };
