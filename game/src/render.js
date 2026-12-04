// Everything the player sees: the star system, the ship, the HUD with its
// resource figure and discovery log, and the title and end screens.
// Top-level code is constants only, so the module also imports cleanly in Node.

import { FONT, FONT_MONO, PALETTE, RESOURCES, SCAN_RANGE, SCREEN, WORLD } from './config.js';
import { SITE_ANOMALY, SITE_BASE, SITE_BELT, SITE_DERELICT, STATUS_OVER, missionClock, missionSummary } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function text(ctx, str, x, y, size, color, weight = 600, font = FONT, align = 'left') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

/** Camera that follows the ship, clamped so it never shows outside the world. */
function followCamera(state) {
  const x = Math.max(0, Math.min(WORLD.width - SCREEN.width, state.ship.x - SCREEN.width / 2));
  const y = Math.max(0, Math.min(WORLD.height - SCREEN.height, state.ship.y - SCREEN.height / 2));
  return { x, y, scale: 1 };
}

/** Camera that fits the whole system on screen, for the title. */
function fitCamera() {
  const scale = Math.min(SCREEN.width / WORLD.width, SCREEN.height / WORLD.height) * 0.94;
  return {
    x: (WORLD.width - SCREEN.width / scale) / 2,
    y: (WORLD.height - SCREEN.height / scale) / 2,
    scale,
  };
}

function drawSky(ctx, state, cam) {
  ctx.fillStyle = PALETTE.space;
  ctx.fillRect(0, 0, SCREEN.width, SCREEN.height);
  for (const n of state.sky.nebulae) {
    const sx = (n.x - cam.x) * cam.scale;
    const sy = (n.y - cam.y) * cam.scale;
    const r = n.r * cam.scale;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
    g.addColorStop(0, n.color);
    g.addColorStop(1, 'rgba(4,6,14,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, TAU);
    ctx.fill();
  }
  for (const s of state.sky.stars) {
    const sx = (s.x - cam.x) * cam.scale;
    const sy = (s.y - cam.y) * cam.scale;
    if (sx < -4 || sx > SCREEN.width + 4 || sy < -4 || sy > SCREEN.height + 4) continue;
    const twinkle = 0.55 + 0.45 * Math.sin(state.time * 1.6 + s.tw);
    ctx.fillStyle = s.warm ? `rgba(255, 214, 160, ${twinkle})` : `rgba(214, 230, 255, ${twinkle})`;
    ctx.beginPath();
    ctx.arc(sx, sy, s.r * cam.scale, 0, TAU);
    ctx.fill();
  }
}

function drawPlanet(ctx, site, cam) {
  const sx = (site.x - cam.x) * cam.scale;
  const sy = (site.y - cam.y) * cam.scale;
  const r = site.radius * cam.scale;
  if (sx < -r - 80 || sx > SCREEN.width + r + 80 || sy < -r - 80 || sy > SCREEN.height + r + 80) return;

  const glow = ctx.createRadialGradient(sx, sy, r * 0.4, sx, sy, r * 1.7);
  glow.addColorStop(0, site.glow + '44');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sx, sy, r * 1.7, 0, TAU);
  ctx.fill();

  const g = ctx.createRadialGradient(sx - r * 0.35, sy - r * 0.35, r * 0.1, sx, sy, r);
  g.addColorStop(0, site.glow);
  g.addColorStop(0.45, site.color);
  g.addColorStop(1, site.dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, TAU);
  ctx.fill();

  if (site.bands) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, TAU);
    ctx.clip();
    const bandColors = ['rgba(242,205,138,0.55)', 'rgba(138,90,36,0.5)', 'rgba(230,180,110,0.45)', 'rgba(120,70,30,0.45)'];
    for (let i = 0; i < 7; i += 1) {
      ctx.fillStyle = bandColors[i % bandColors.length];
      const by = sy - r + (i * 2 * r) / 7;
      ctx.fillRect(sx - r, by, 2 * r, r / 4.2);
    }
    ctx.restore();
  }
  if (site.craters && site.craters.length > 0) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    for (const c of site.craters) {
      ctx.beginPath();
      ctx.arc(sx + c.dx * cam.scale, sy + c.dy * cam.scale, c.r * cam.scale, 0, TAU);
      ctx.fill();
    }
  }
  ctx.strokeStyle = site.glow;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(sx, sy, r + 1, 0, TAU);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawBase(ctx, site, cam) {
  const sx = (site.x - cam.x) * cam.scale;
  const sy = (site.y - cam.y) * cam.scale;
  const r = site.radius * cam.scale;
  ctx.strokeStyle = PALETTE.accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(sx, sy, r * 0.72, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = '#123a33';
  ctx.beginPath();
  ctx.arc(sx, sy, r * 0.4, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#8ff5dd';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sx, sy, r * 0.4, 0, TAU);
  ctx.stroke();
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2 + 0.4;
    ctx.beginPath();
    ctx.moveTo(sx + Math.cos(a) * r * 0.4, sy + Math.sin(a) * r * 0.4);
    ctx.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r);
    ctx.stroke();
  }
  const blink = 0.5 + 0.5 * Math.sin(stateTime(ctx));
  ctx.fillStyle = `rgba(143,245,221,${0.5 + 0.5 * blink})`;
  ctx.beginPath();
  ctx.arc(sx, sy - r * 0.72, 3.5, 0, TAU);
  ctx.fill();
}

// The renderer's clock: the caller sets it each frame so the title and the
// live game share one time source.
let clockTime = 0;
function stateTime() {
  return clockTime;
}

function drawDerelict(ctx, site, cam) {
  const sx = (site.x - cam.x) * cam.scale;
  const sy = (site.y - cam.y) * cam.scale;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(-0.5);
  ctx.fillStyle = '#8a743f';
  ctx.fillRect(-26, -8, 52, 16);
  ctx.fillStyle = '#5a4a26';
  ctx.fillRect(-34, -4, 10, 8);
  ctx.fillStyle = '#3f6ea8';
  ctx.fillRect(-14, -22, 10, 12);
  ctx.fillRect(6, 12, 12, 10);
  ctx.strokeStyle = '#c8b070';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(26, 0);
  ctx.lineTo(40, -16);
  ctx.stroke();
  const blink = 0.5 + 0.5 * Math.sin(clockTime * 2.2);
  ctx.fillStyle = `rgba(255,120,90,${blink})`;
  ctx.beginPath();
  ctx.arc(40, -16, 3, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawAnomaly(ctx, site, cam) {
  const sx = (site.x - cam.x) * cam.scale;
  const sy = (site.y - cam.y) * cam.scale;
  const r = site.radius * cam.scale;
  const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * 1.5);
  g.addColorStop(0, 'rgba(201,201,255,0.5)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, sy, r * 1.5, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#e8e8ff';
  ctx.lineWidth = 2;
  for (let arm = 0; arm < 3; arm += 1) {
    ctx.beginPath();
    for (let t = 0; t <= 1.001; t += 0.08) {
      const a = arm * (TAU / 3) + t * 4.5 + clockTime * 0.7;
      const rr = 6 + t * r * 0.85;
      const px = sx + Math.cos(a) * rr;
      const py = sy + Math.sin(a) * rr;
      if (t === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(sx, sy, 5, 0, TAU);
  ctx.fill();
}

function drawRocks(ctx, state, cam) {
  ctx.fillStyle = '#7d858f';
  for (const rock of state.sky.rocks) {
    const sx = (rock.x - cam.x) * cam.scale;
    const sy = (rock.y - cam.y) * cam.scale;
    if (sx < -20 || sx > SCREEN.width + 20 || sy < -20 || sy > SCREEN.height + 20) continue;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(rock.rot);
    ctx.beginPath();
    ctx.moveTo(-rock.r, -rock.r * 0.6);
    ctx.lineTo(rock.r * 0.7, -rock.r);
    ctx.lineTo(rock.r, rock.r * 0.5);
    ctx.lineTo(-rock.r * 0.4, rock.r);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawSiteLabel(ctx, site, cam) {
  const sx = (site.x - cam.x) * cam.scale;
  const sy = (site.y - cam.y) * cam.scale;
  const top = sy - (site.radius + 14) * cam.scale;
  if (sx < 0 || sx > SCREEN.width || top < 70 || top > SCREEN.height) return;
  const status = site.collected
    ? 'CATALOGUED'
    : site.scanned
      ? site.resources.map((r) => `${r.units}x ${RESOURCES[r.key].short}`).join('  ')
      : 'UNSURVEYED';
  const color = site.collected ? PALETTE.accent : site.scanned ? PALETTE.gold : PALETTE.muted;
  text(ctx, site.name.toUpperCase(), sx, top, 13, PALETTE.text, 700, FONT, 'center');
  text(ctx, status, sx, top + 16, 11, color, 600, FONT_MONO, 'center');
}

function drawShip(ctx, state, cam, thrusting) {
  const ship = state.ship;
  const sx = (ship.x - cam.x) * cam.scale;
  const sy = (ship.y - cam.y) * cam.scale;

  if (state.trail.length > 1) {
    for (let i = 1; i < state.trail.length; i += 1) {
      const p0 = state.trail[i - 1];
      const p1 = state.trail[i];
      const a = Math.max(0, 0.55 * (1 - p1.t / 0.9));
      ctx.strokeStyle = `rgba(255, 179, 71, ${a})`;
      ctx.lineWidth = 3.5 * (1 - p1.t / 0.9) + 0.5;
      ctx.beginPath();
      ctx.moveTo((p0.x - cam.x) * cam.scale, (p0.y - cam.y) * cam.scale);
      ctx.lineTo((p1.x - cam.x) * cam.scale, (p1.y - cam.y) * cam.scale);
      ctx.stroke();
    }
  }

  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  if (thrusting) {
    const flick = 14 + Math.sin(clockTime * 42) * 4;
    const fg = ctx.createLinearGradient(-12, 0, -12 - flick, 0);
    fg.addColorStop(0, 'rgba(255, 220, 130, 0.95)');
    fg.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-12 - flick, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.ship;
  ctx.strokeStyle = '#5a7ea8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-12, 11);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, -11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.shipAccent;
  ctx.beginPath();
  ctx.arc(4, 0, 3.5, 0, TAU);
  ctx.fill();
  ctx.restore();

  // Faint scan-range ring, so the player can feel what a scan reaches.
  ctx.strokeStyle = 'rgba(87, 230, 201, 0.10)';
  ctx.setLineDash([4, 10]);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(sx, sy, SCAN_RANGE * cam.scale, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawScanFx(ctx, state, cam) {
  const fx = state.scanFx;
  if (!fx) return;
  const sx = (fx.x - cam.x) * cam.scale;
  const sy = (fx.y - cam.y) * cam.scale;
  const p = fx.t / 1.4;
  const r = (fx.r + 30 + p * 260) * cam.scale;
  ctx.strokeStyle = `rgba(87, 230, 201, ${0.9 * (1 - p)})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = `rgba(242, 201, 76, ${0.7 * (1 - p)})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(sx, sy, r * 0.82, 0, TAU);
  ctx.stroke();
}

function drawBeacon(ctx, state, cam) {
  if (!state.beacon) return;
  const sx = (state.beacon.x - cam.x) * cam.scale;
  const sy = (state.beacon.y - cam.y) * cam.scale;
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sx - 10, sy);
  ctx.lineTo(sx + 10, sy);
  ctx.moveTo(sx, sy - 10);
  ctx.lineTo(sx, sy + 10);
  ctx.stroke();
  text(ctx, 'BEACON', sx + 14, sy - 8, 11, PALETTE.gold, 700, FONT_MONO);
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(ctx, x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = color;
  if (frac > 0) {
    roundRect(ctx, x, y, Math.max(4, w * frac), h, 4);
    ctx.fill();
  }
  text(ctx, label, x, y - 5, 10, PALETTE.muted, 700, FONT_MONO);
}

function drawHud(ctx, state) {
  // Top bar: credits, cargo, clock, fuel and energy.
  panel(ctx, 8, 8, SCREEN.width - 16, 56);
  text(ctx, 'ASTRAL PROSPECTOR', 22, 30, 13, PALETTE.accent, 800, FONT_MONO);
  text(ctx, 'KESTREL REACH SURVEY', 22, 48, 10, PALETTE.muted, 600, FONT_MONO);
  const credits = `◈ ${state.credits.toLocaleString('en-US')} cr`;
  text(ctx, credits, 250, 40, 22, PALETTE.gold, 800, FONT_MONO);
  let cx = 430;
  for (const key of ['helium', 'titanium', 'xeno', 'ice']) {
    const res = RESOURCES[key];
    ctx.fillStyle = res.color;
    ctx.beginPath();
    ctx.arc(cx, 34, 5, 0, TAU);
    ctx.fill();
    text(ctx, `${res.short} ${state.cargo[key]}`, cx + 10, 38, 13, PALETTE.text, 700, FONT_MONO);
    cx += 86;
  }
  const mins = Math.floor(state.timeLeft / 60);
  const secs = Math.floor(state.timeLeft % 60);
  const clock = `T-${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const clockColor = state.timeLeft < 60 ? PALETTE.danger : PALETTE.text;
  text(ctx, clock, 800, 40, 22, clockColor, 800, FONT_MONO, 'center');
  text(ctx, `WORLDS ${state.catalogued}/7`, 800, 56, 11, PALETTE.muted, 700, FONT_MONO, 'center');
  bar(ctx, 920, 36, 130, 10, state.ship.fuel / 100, state.ship.fuel < 25 ? PALETTE.danger : PALETTE.accent, 'FUEL');
  bar(ctx, 1075, 36, 130, 10, state.ship.energy / 100, '#7fd4ff', 'ENERGY');
  if (state.ship.fuel < 25) {
    text(ctx, 'LOW FUEL — DOCK AT BASE', 1215, 30, 11, PALETTE.danger, 800, FONT_MONO, 'right');
  }

  // Discovery log, right side.
  panel(ctx, 972, 76, 300, 400);
  text(ctx, 'DISCOVERY LOG', 988, 100, 13, PALETTE.accent, 800, FONT_MONO);
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.beginPath();
  ctx.moveTo(988, 110);
  ctx.lineTo(1256, 110);
  ctx.stroke();
  let ly = 132;
  for (const entry of state.log.slice(0, 11)) {
    text(ctx, entry.at, 988, ly, 11, PALETTE.gold, 700, FONT_MONO);
    const wrapped = wrapLog(ctx, entry.text, 988, ly + 15, 252);
    ly += 15 + wrapped * 14 + 8;
    if (ly > 460) break;
  }

  // Minimap, bottom right.
  const mw = 218;
  const mh = 146;
  const mx = SCREEN.width - mw - 8;
  const my = SCREEN.height - mh - 8;
  panel(ctx, mx, my, mw, mh);
  text(ctx, 'SYSTEM MAP', mx + 10, my + 16, 10, PALETTE.muted, 700, FONT_MONO);
  const sx = (mw - 16) / WORLD.width;
  const sy = (mh - 30) / WORLD.height;
  const ox = mx + 8;
  const oy = my + 22;
  ctx.strokeStyle = 'rgba(143,163,189,0.35)';
  ctx.strokeRect(ox, oy, mw - 16, mh - 30);
  for (const site of state.sites) {
    ctx.fillStyle = site.collected ? PALETTE.accent : site.color;
    ctx.beginPath();
    ctx.arc(ox + site.x * sx, oy + site.y * sy, site.kind === SITE_BASE ? 4 : 3, 0, TAU);
    ctx.fill();
  }
  const ship = state.ship;
  ctx.fillStyle = '#ffffff';
  ctx.save();
  ctx.translate(ox + ship.x * sx, oy + ship.y * sy);
  ctx.rotate(ship.angle);
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-4, 4);
  ctx.lineTo(-4, -4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  const vx = ox + Math.max(0, Math.min(WORLD.width - SCREEN.width, ship.x - SCREEN.width / 2)) * sx;
  const vy = oy + Math.max(0, Math.min(WORLD.height - SCREEN.height, ship.y - SCREEN.height / 2)) * sy;
  ctx.strokeStyle = 'rgba(223,233,245,0.5)';
  ctx.strokeRect(vx, vy, SCREEN.width * sx, SCREEN.height * sy);

  // Controls hint, bottom left.
  text(ctx, 'W thrust   ·   A / D steer   ·   SPACE scan   ·   E dock / refuel   ·   right-click beacon', 22, SCREEN.height - 16, 12, PALETTE.muted, 600, FONT_MONO);

  // Flash message under the top bar.
  if (state.flash) {
    const a = state.flash.t < 2.4 ? 1 : Math.max(0, 1 - (state.flash.t - 2.4) / 0.6);
    ctx.globalAlpha = a;
    const w = ctx.measureText(state.flash.text).width;
    void w;
    text(ctx, state.flash.text, SCREEN.width / 2, 96, 16, '#ffffff', 700, FONT, 'center');
    ctx.globalAlpha = 1;
  }
}

/** Wrap one log line into the log panel; returns the number of lines drawn. */
function wrapLog(ctx, str, x, y, maxWidth) {
  ctx.font = `600 12px ${FONT}`;
  const words = str.split(' ');
  const lines = [''];
  for (const word of words) {
    const trial = lines[lines.length - 1] === '' ? word : `${lines[lines.length - 1]} ${word}`;
    if (ctx.measureText(trial).width > maxWidth && lines[lines.length - 1] !== '') lines.push(word);
    else lines[lines.length - 1] = trial;
  }
  lines.forEach((line, i) => {
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(line, x, y + i * 14);
  });
  return lines.length;
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(3, 5, 12, 0.55)';
  ctx.fillRect(0, 0, SCREEN.width, SCREEN.height);
  panel(ctx, 290, 130, 700, 470);
  text(ctx, 'ASTRAL PROSPECTOR', 640, 200, 44, PALETTE.text, 800, FONT, 'center');
  text(ctx, '— SURVEY OF THE KESTREL REACH —', 640, 232, 15, PALETTE.accent, 700, FONT_MONO, 'center');
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.beginPath();
  ctx.moveTo(360, 254);
  ctx.lineTo(920, 254);
  ctx.stroke();
  const brief = [
    'You are the survey pilot of the Kestrel Reach, a star system nobody',
    'has charted. Seven worlds wait out there, each hiding resources the',
    'home base will pay good credits for — Helium-3, Titanium,',
    'Xenocrystals and Water ice. Scan a world to learn what it holds,',
    'dock to harvest it, and catalogue all seven before the clock runs out.',
    '',
    'Thrust burns fuel. Fuel only comes back at Meridian Anchorage.',
    'Fly too far, too fast, and you will drift home on empty tanks.',
  ];
  ctx.font = `600 15px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'center';
  brief.forEach((line, i) => ctx.fillText(line, 640, 288 + i * 24));
  ctx.textAlign = 'left';
  text(ctx, 'W  thrust      A / D  steer      SPACE  scan      E  dock / refuel', 640, 520, 14, PALETTE.muted, 700, FONT_MONO, 'center');
  const pulse = 0.6 + 0.4 * Math.sin(clockTime * 2.4);
  ctx.globalAlpha = pulse;
  text(ctx, 'PRESS ANY KEY OR CLICK TO LAUNCH', 640, 566, 16, PALETTE.gold, 800, FONT_MONO, 'center');
  ctx.globalAlpha = 1;
}

function drawEnd(ctx, state) {
  const s = missionSummary(state);
  ctx.fillStyle = 'rgba(3, 5, 12, 0.6)';
  ctx.fillRect(0, 0, SCREEN.width, SCREEN.height);
  panel(ctx, 340, 120, 600, 500);
  const title = s.won ? 'SURVEY COMPLETE' : 'MISSION CLOCK EXPIRED';
  const titleColor = s.won ? PALETTE.accent : PALETTE.danger;
  text(ctx, title, 640, 188, 36, titleColor, 800, FONT, 'center');
  const rank = s.won
    ? (s.credits >= 2000 ? 'MASTER SURVEYOR OF THE REACH' : 'CHARTERED SURVEYOR')
    : (s.catalogued >= 5 ? 'SEASONED PROSPECTOR' : 'ROOKIE PROSPECTOR');
  text(ctx, rank, 640, 222, 15, PALETTE.gold, 800, FONT_MONO, 'center');
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.beginPath();
  ctx.moveTo(400, 244);
  ctx.lineTo(880, 244);
  ctx.stroke();
  const rows = [
    ['Worlds catalogued', `${s.catalogued} / 7`],
    ['Sites found by scan', `${s.sitesFound} / 11`],
    ['Credits banked', `${s.credits.toLocaleString('en-US')} cr`],
    ['Helium-3', `${s.cargo.helium} units`],
    ['Titanium', `${s.cargo.titanium} units`],
    ['Xenocrystals', `${s.cargo.xeno} units`],
    ['Water ice', `${s.cargo.ice} units`],
    ['Scans made', `${s.scans}`],
    ['Dockings', `${s.dockings}`],
    ['Mission time', `${Math.floor(s.timeUsed / 60)}:${String(s.timeUsed % 60).padStart(2, '0')}`],
  ];
  let ry = 282;
  for (const [label, value] of rows) {
    text(ctx, label, 420, ry, 15, PALETTE.muted, 600, FONT);
    text(ctx, value, 860, ry, 15, PALETTE.text, 700, FONT_MONO, 'right');
    ry += 30;
  }
  const pulse = 0.6 + 0.4 * Math.sin(clockTime * 2.4);
  ctx.globalAlpha = pulse;
  text(ctx, 'PRESS R TO FLY AGAIN', 640, 592, 15, PALETTE.gold, 800, FONT_MONO, 'center');
  ctx.globalAlpha = 1;
}

/**
 * Draw one frame. `screen` is SCREEN_TITLE, SCREEN_PLAY or SCREEN_OVER.
 * `thrusting` lights the engine glow; `time` drives twinkle, blinking and pulses.
 */
export function drawScene(ctx, state, screen, thrusting, time) {
  clockTime = time;
  const cam = screen === SCREEN_TITLE ? fitCamera() : followCamera(state);
  ctx.save();
  drawSky(ctx, state, cam);
  drawRocks(ctx, state, cam);
  for (const site of state.sites) {
    if (site.kind === SITE_BASE) drawBase(ctx, site, cam);
    else if (site.kind === SITE_DERELICT) drawDerelict(ctx, site, cam);
    else if (site.kind === SITE_ANOMALY) drawAnomaly(ctx, site, cam);
    else if (site.kind === SITE_BELT) {
      ctx.strokeStyle = 'rgba(154,163,173,0.25)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.ellipse((site.x - cam.x) * cam.scale, (site.y - cam.y) * cam.scale, site.radius * cam.scale, site.radius * 0.72 * cam.scale, 0, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    } else drawPlanet(ctx, site, cam);
  }
  for (const site of state.sites) drawSiteLabel(ctx, site, cam);
  drawBeacon(ctx, state, cam);
  drawShip(ctx, state, cam, thrusting);
  drawScanFx(ctx, state, cam);
  ctx.restore();
  drawHud(ctx, state);
  if (screen === SCREEN_TITLE) drawTitle(ctx, state);
  if (screen === SCREEN_OVER) drawEnd(ctx, state);
}
