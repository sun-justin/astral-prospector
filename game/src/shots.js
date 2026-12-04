// The screenshot scenes behind ?shot=start|play|scan|end. Each one plays the real
// rules forward from a fresh world for a fixed time, steered by a simple autopilot
// (point at the next unscanned world, thrust when lined up, scan in range, dock
// to harvest, refuel at base when the tanks run low), so the frame is what a real
// game looks like and the same seed always gives the same frame.

import { DOCK_MARGIN, SCREEN, SHIP, STEP } from './config.js';
import { SITE_BASE, STATUS_OVER, createWorld, stepWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 40;
const SCAN_SECONDS = 62;
const END_LIMIT_SECONDS = 480;

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/** The autopilot's target: base when fuel is low, else the nearest world not yet harvested. */
function pickTarget(state) {
  const ship = state.ship;
  if (ship.fuel < 28) {
    return state.sites.find((s) => s.kind === SITE_BASE);
  }
  let best = null;
  let bestD = Infinity;
  for (const site of state.sites) {
    if (site.kind === SITE_BASE || site.collected) continue;
    const d = Math.hypot(site.x - ship.x, site.y - ship.y);
    if (d < bestD) {
      bestD = d;
      best = site;
    }
  }
  if (best) return best;
  return state.sites.find((s) => s.kind === SITE_BASE);
}

function nearestSiteIn(state, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const site of state.sites) {
    const d = Math.hypot(site.x - state.ship.x, site.y - state.ship.y) - site.radius;
    if (d < bestD) {
      bestD = d;
      best = site;
    }
  }
  return best;
}

/** One autopilot decision for the current state. Velocity-based control: aim for a
 * speed toward the target that shrinks with distance, thrust along the gap
 * between that and the real velocity, so the ship brakes as it arrives. */
export function autopilot(state) {
  const ship = state.ship;
  const target = pickTarget(state);
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy);
  const wantSpeed = Math.min(320, Math.max(0, (dist - target.radius - 30) * 0.85));
  const ux = dist > 0 ? dx / dist : 0;
  const uy = dist > 0 ? dy / dist : 0;
  const dvx = ux * wantSpeed - ship.vx;
  const dvy = uy * wantSpeed - ship.vy;
  const dv = Math.hypot(dvx, dvy);
  const desired = Math.atan2(dvy, dvx);
  const diff = wrapAngle(desired - ship.angle);
  const turn = dv < 25 ? 0 : diff > 0.12 ? 1 : diff < -0.12 ? -1 : 0;
  const thrust = dv > 25 && Math.abs(diff) < 0.5;

  let scan = false;
  let dock = false;
  const speed = Math.hypot(ship.vx, ship.vy);
  const near = nearestSiteIn(state, 340);
  if (near && !near.scanned) scan = true;
  const dockable = nearestSiteIn(state, DOCK_MARGIN);
  if (dockable && dockable === target && speed < 170) dock = true;
  return { turn, thrust, scan, dock };
}

/**
 * Set `world` to the named scene (start, play, scan or end) and return the
 * screen to draw over it. The world is the caller's; it is reset first.
 */
export function stageShot(name, world) {
  const fresh = createWorld(world.seed);
  Object.assign(world, fresh);
  if (name !== 'play' && name !== 'scan' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) stepWorld(world, { turn: 0, thrust: false, scan: false, dock: false });
    return { screen: SCREEN_TITLE, thrusting: false };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : name === 'scan' ? SCAN_SECONDS : PLAY_SECONDS;
  let lastInput = { turn: 0, thrust: false, scan: false, dock: false };
  for (let i = 0; i < limit / STEP; i += 1) {
    if (world.status === STATUS_OVER) break;
    lastInput = autopilot(world);
    stepWorld(world, lastInput);
    if (name === 'scan' && world.scans >= 3) {
      // Freeze on a fresh scan ring over the next target for the shot.
      const target = pickTarget(world);
      world.scanFx = { x: target.x, y: target.y, r: target.radius, t: 0.55 };
      break;
    }
    if (name === 'play' && world.time > 8) {
      // Hold the frame only once a world is in view and the engine is lit,
      // so the shot shows ship, planet, HUD and log together.
      const nearPlanet = world.sites.some(
        (s) => s.kind === 'planet' && Math.hypot(s.x - world.ship.x, s.y - world.ship.y) < 520,
      );
      if (nearPlanet && lastInput.thrust) break;
    }
  }
  if (name === 'play') {
    // Keep the engine lit for the shot: nudge the ship into a thrusting pose.
    lastInput = { ...lastInput, thrust: true };
  }
  return {
    screen: world.status === STATUS_OVER ? SCREEN_OVER : SCREEN_PLAY,
    thrusting: lastInput.thrust,
  };
}

export { SCREEN };
export { SHIP };
