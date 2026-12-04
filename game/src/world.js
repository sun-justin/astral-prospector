// The survey simulation: one star system, a Newtonian survey ship, seven worlds
// to catalogue, and the mission clock. No DOM here, so the same code runs in the
// browser and in a headless Node play-test.

import {
  DOCK_MARGIN,
  MISSION_SECONDS,
  RESOURCES,
  SCAN_RANGE,
  SHIP,
  STEP,
  WORLD,
} from './config.js';
import { makeRng, rangeFloat, rangeInt } from './random.js';

export const SITE_PLANET = 'planet';
export const SITE_BASE = 'base';
export const SITE_BELT = 'belt';
export const SITE_DERELICT = 'derelict';
export const SITE_ANOMALY = 'anomaly';

export const STATUS_PLAYING = 'playing';
export const STATUS_OVER = 'over';

/** Credits a site pays when its cargo is collected at the dock. */
function siteValue(site) {
  return site.resources.reduce((sum, r) => sum + r.units * RESOURCES[r.key].value, 0);
}

/** The seven worlds, the belt, the derelict and the anomaly of the Kestrel Reach. */
function buildSites(rng) {
  const sites = [
    {
      id: 'vireo', kind: SITE_PLANET, name: 'Vireo', x: 430, y: 690, radius: 46,
      color: '#c96a3b', dark: '#7a3a1e', glow: '#e08a52',
      flavor: 'A rust-red rock world. Old lava tubes riddle its crust.',
      resources: [{ key: 'titanium', units: 3 }],
      bands: false, cratered: true,
    },
    {
      id: 'thessaly', kind: SITE_PLANET, name: 'Thessaly', x: 780, y: 1560, radius: 62,
      color: '#3f7fd0', dark: '#1d4a86', glow: '#6fa8e8',
      flavor: 'A blue ocean world. Storms the size of continents roll across it.',
      resources: [{ key: 'ice', units: 4 }],
      bands: false, cratered: false,
    },
    {
      id: 'kargath', kind: SITE_PLANET, name: 'Kargath', x: 1180, y: 600, radius: 54,
      color: '#d0552f', dark: '#6e2410', glow: '#ff8a4d',
      flavor: 'A volcanic world. Rivers of lava glow through the dark side.',
      resources: [{ key: 'titanium', units: 2 }, { key: 'helium', units: 2 }],
      bands: false, cratered: true,
    },
    {
      id: 'nivalis', kind: SITE_PLANET, name: 'Nivalis', x: 1520, y: 1680, radius: 58,
      color: '#cfe8f2', dark: '#7fa8c0', glow: '#eaf7ff',
      flavor: 'An ice world. Frozen seas hide gas pockets under the crust.',
      resources: [{ key: 'ice', units: 3 }, { key: 'helium', units: 2 }],
      bands: false, cratered: true,
    },
    {
      id: 'aurel', kind: SITE_PLANET, name: 'Aurel', x: 2020, y: 880, radius: 112,
      color: '#d9a45b', dark: '#8a5a24', glow: '#f2cd8a',
      flavor: 'A banded gas giant. Its upper clouds are rich in Helium-3.',
      resources: [{ key: 'helium', units: 5 }],
      bands: true, cratered: false,
    },
    {
      id: 'mordain', kind: SITE_PLANET, name: 'Mordain', x: 2470, y: 1740, radius: 50,
      color: '#7a4fd0', dark: '#3d2270', glow: '#a87fe8',
      flavor: 'A violet twilight world. Xenocrystals grow in its deep caves.',
      resources: [{ key: 'xeno', units: 3 }],
      bands: false, cratered: true,
    },
    {
      id: 'halcyon', kind: SITE_PLANET, name: 'Halcyon', x: 3080, y: 820, radius: 66,
      color: '#4fae62', dark: '#226636', glow: '#7fd492',
      flavor: 'A green garden world at the far edge. The richest find of the Reach.',
      resources: [{ key: 'xeno', units: 2 }, { key: 'ice', units: 3 }],
      bands: false, cratered: false,
    },
    {
      id: 'belt', kind: SITE_BELT, name: 'The Shatter Belt', x: 1780, y: 1290, radius: 210,
      color: '#9aa3ad', dark: '#565e68', glow: '#c8ccd4',
      flavor: 'A broken ring of rock. A rich titanium seam runs through it.',
      resources: [{ key: 'titanium', units: 4 }],
      bands: false, cratered: false,
    },
    {
      id: 'derelict', kind: SITE_DERELICT, name: "Kestrel's Rest", x: 2140, y: 1420, radius: 44,
      color: '#b8a06a', dark: '#6e5a30', glow: '#e8cf8a',
      flavor: 'A derelict survey station, dark for forty years. Its vault is intact.',
      resources: [{ key: 'titanium', units: 2 }, { key: 'xeno', units: 1 }],
      bands: false, cratered: false,
    },
    {
      id: 'anomaly', kind: SITE_ANOMALY, name: 'The Whisper', x: 3260, y: 1920, radius: 58,
      color: '#e8e8ff', dark: '#5a5ab0', glow: '#c9c9ff',
      flavor: 'Something out here sings back on the scan band. Nobody knows what it is.',
      resources: [{ key: 'xeno', units: 3 }, { key: 'helium', units: 2 }],
      bands: false, cratered: false,
    },
    {
      id: 'base', kind: SITE_BASE, name: 'Meridian Anchorage', x: 260, y: 1200, radius: 52,
      color: '#57e6c9', dark: '#1d7a68', glow: '#8ff5dd',
      flavor: 'Home base. Dock here to refuel and recharge.',
      resources: [],
      bands: false, cratered: false,
    },
  ];
  for (const site of sites) {
    site.scanned = false;
    site.collected = false;
    site.value = siteValue(site);
    site.craters = [];
    if (site.cratered) {
      const count = rangeInt(rng, 4, 7);
      for (let i = 0; i < count; i += 1) {
        const a = rng() * Math.PI * 2;
        const d = rng() * site.radius * 0.62;
        site.craters.push({ dx: Math.cos(a) * d, dy: Math.sin(a) * d, r: rangeFloat(rng, 4, 10) });
      }
    }
  }
  return sites;
}

/** Stars and nebula blobs scattered across the world, seeded so a seed always looks the same. */
function buildSky(rng) {
  const stars = [];
  for (let i = 0; i < 420; i += 1) {
    stars.push({
      x: rng() * WORLD.width,
      y: rng() * WORLD.height,
      r: rangeFloat(rng, 0.6, 2.1),
      tw: rangeFloat(rng, 0, Math.PI * 2),
      warm: rng() < 0.22,
    });
  }
  const nebulae = [
    { x: 700, y: 500, r: 520, color: '#1b2a55' },
    { x: 2600, y: 600, r: 620, color: '#3a1f4d' },
    { x: 1500, y: 2000, r: 560, color: '#0e3a3a' },
    { x: 3200, y: 1700, r: 480, color: '#2a1f55' },
  ];
  const rocks = [];
  for (let i = 0; i < 90; i += 1) {
    const a = rng() * Math.PI * 2;
    const d = 120 + rng() * 170;
    rocks.push({
      x: 1780 + Math.cos(a) * d,
      y: 1290 + Math.sin(a) * d * 0.72,
      r: rangeFloat(rng, 3, 13),
      rot: rng() * Math.PI * 2,
      spin: rangeFloat(rng, -0.2, 0.2),
    });
  }
  return { stars, nebulae, rocks };
}

/** A fresh mission state for `seed`. */
export function createWorld(seed) {
  const rng = makeRng(seed);
  const sky = buildSky(rng);
  const state = {
    seed,
    time: 0,
    timeLeft: MISSION_SECONDS,
    status: STATUS_PLAYING,
    won: false,
    ship: { x: 340, y: 1200, vx: 0, vy: 0, angle: 0, fuel: SHIP.fuelMax, energy: SHIP.energyMax },
    sites: buildSites(rng),
    sky,
    log: [],
    credits: 0,
    cargo: { helium: 0, titanium: 0, xeno: 0, ice: 0 },
    catalogued: 0,
    scans: 0,
    dockings: 0,
    flash: null,
    scanFx: null,
    trail: [],
    beacon: null,
  };
  addLog(state, 'Survey launched from Meridian Anchorage. Catalogue all 7 worlds.');
  return state;
}

/** Mission clock, "T+MM:SS". */
export function missionClock(state) {
  const t = Math.floor(state.time);
  const mm = String(Math.floor(t / 60)).padStart(2, '0');
  const ss = String(t % 60).padStart(2, '0');
  return `T+${mm}:${ss}`;
}

/** Add a dated entry to the discovery log (newest first, capped). */
export function addLog(state, text) {
  state.log.unshift({ at: missionClock(state), text });
  if (state.log.length > 14) state.log.length = 14;
}

function flash(state, text) {
  state.flash = { text, t: 0 };
}

function describeResources(site) {
  return site.resources
    .map((r) => `${r.units}x ${RESOURCES[r.key].name}`)
    .join(', ');
}

function nearestSite(state, maxDist) {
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

function doScan(state) {
  const ship = state.ship;
  if (ship.energy < SHIP.scanCost) {
    flash(state, 'Not enough energy to scan — dock at base to recharge');
    return;
  }
  const site = nearestSite(state, SCAN_RANGE);
  if (!site) {
    flash(state, 'Scan found only dust — no site in range');
    return;
  }
  ship.energy -= SHIP.scanCost;
  state.scans += 1;
  state.scanFx = { x: site.x, y: site.y, r: site.radius, t: 0 };
  if (site.scanned) {
    flash(state, `${site.name} already surveyed — its secrets are known`);
    return;
  }
  site.scanned = true;
  if (site.kind === SITE_BASE) {
    addLog(state, `Scanned ${site.name}: home base. Fuel and energy recharge here.`);
    flash(state, `${site.name} — home base. Dock (E) to refuel.`);
  } else if (site.resources.length > 0) {
    addLog(state, `Scanned ${site.name}: ${describeResources(site)} detected.`);
    flash(state, `Discovery! ${site.name} holds ${describeResources(site)}.`);
  } else {
    addLog(state, `Scanned ${site.name}: nothing of value.`);
    flash(state, `${site.name} scanned — nothing of value.`);
  }
}

function doDock(state) {
  const ship = state.ship;
  const site = nearestSite(state, DOCK_MARGIN);
  if (!site) {
    flash(state, 'Nothing to dock with — fly closer to a world or station');
    return;
  }
  if (site.kind === SITE_BASE) {
    ship.fuel = SHIP.fuelMax;
    ship.energy = SHIP.energyMax;
    state.dockings += 1;
    addLog(state, 'Docked at Meridian Anchorage — tanks full, cells charged.');
    flash(state, 'Refuelled at Meridian Anchorage. Tanks full.');
    return;
  }
  if (site.collected) {
    flash(state, `${site.name} already harvested — nothing left to take`);
    return;
  }
  site.collected = true;
  state.dockings += 1;
  for (const r of site.resources) state.cargo[r.key] += r.units;
  state.credits += site.value;
  if (site.kind === SITE_PLANET) {
    state.catalogued += 1;
    addLog(state, `Catalogued ${site.name} (${state.catalogued}/7) — banked ${site.value} cr.`);
    flash(state, `${site.name} catalogued! +${site.value} credits.`);
  } else if (site.kind === SITE_ANOMALY) {
    addLog(state, `The Whisper answered the dock — banked ${site.value} cr of strange matter.`);
    flash(state, `The Whisper sang back. +${site.value} credits.`);
  } else if (site.kind === SITE_DERELICT) {
    addLog(state, `Salvaged ${site.name} — banked ${site.value} cr.`);
    flash(state, `Salvage from ${site.name}! +${site.value} credits.`);
  } else {
    addLog(state, `Mined the Shatter Belt seam — banked ${site.value} cr.`);
    flash(state, `Belt seam mined! +${site.value} credits.`);
  }
}

/** Advance the world one fixed step. `input` is { turn, thrust, scan, dock }. */
export function stepWorld(state, input, dt = STEP) {
  if (state.status !== STATUS_PLAYING) return;
  const ship = state.ship;
  state.time += dt;
  state.timeLeft = Math.max(0, MISSION_SECONDS - state.time);

  ship.angle += input.turn * SHIP.turnRate * dt;
  const thrusting = input.thrust && ship.fuel > 0;
  if (thrusting) {
    ship.vx += Math.cos(ship.angle) * SHIP.accel * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.accel * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelDrain * dt);
  }
  const drag = Math.exp(-SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD.width - 40) { ship.x = WORLD.width - 40; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD.height - 40) { ship.y = WORLD.height - 40; ship.vy = -Math.abs(ship.vy) * 0.5; }
  ship.energy = Math.min(SHIP.energyMax, ship.energy + SHIP.energyRegen * dt);

  if (thrusting) {
    state.trail.push({ x: ship.x, y: ship.y, t: 0 });
    if (state.trail.length > 42) state.trail.shift();
  }
  for (const p of state.trail) p.t += dt;
  while (state.trail.length > 0 && state.trail[0].t > 0.9) state.trail.shift();
  for (const rock of state.sky.rocks) rock.rot += rock.spin * dt;

  if (state.flash) {
    state.flash.t += dt;
    if (state.flash.t > 3) state.flash = null;
  }
  if (state.scanFx) {
    state.scanFx.t += dt;
    if (state.scanFx.t > 1.4) state.scanFx = null;
  }

  if (input.scan) doScan(state);
  if (input.dock) doDock(state);

  if (state.catalogued >= 7) {
    state.status = STATUS_OVER;
    state.won = true;
    addLog(state, `All 7 worlds catalogued — survey complete! ${state.credits} cr banked.`);
  } else if (state.timeLeft <= 0) {
    state.status = STATUS_OVER;
    state.won = false;
    addLog(state, `Mission clock expired — ${state.catalogued}/7 worlds catalogued.`);
  }
}

/** One-line summary of the mission for the end screen. */
export function missionSummary(state) {
  const found = state.sites.filter((s) => s.scanned).length;
  return {
    won: state.won,
    credits: state.credits,
    catalogued: state.catalogued,
    sitesFound: found,
    scans: state.scans,
    dockings: state.dockings,
    cargo: { ...state.cargo },
    timeUsed: Math.floor(state.time),
  };
}
