// Astral Prospector: Survey of the Kestrel Reach. Boots the canvas, wires input
// to the simulation, and runs the fixed-step loop. A ?shot=start|play|scan|end
// query stages one deterministic scene instead, for reproducible screenshots.

import { SCREEN, STEP } from './config.js';
import { createWorld, stepWorld } from './world.js';
import { createInput } from './input.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, drawScene } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = SCREEN.width;
canvas.height = SCREEN.height;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shot = params.get('shot');

const world = createWorld(seed);
const input = createInput(canvas);

let screen = SCREEN_TITLE;
let thrusting = false;
let started = false;

if (shot) {
  // Deterministic screenshot scene: stage it, draw one frame, and stop.
  const staged = stageShot(shot, world);
  screen = staged.screen;
  thrusting = staged.thrusting;
  drawScene(ctx, world, screen, thrusting, world.time);
  document.title = `Astral Prospector — ${shot}`;
} else {
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    const read = input.read();
    if (!started && (read.scan || read.dock || read.thrust || read.turn !== 0)) started = true;
    if (screen === SCREEN_TITLE && started) screen = SCREEN_PLAY;
    if (screen === SCREEN_PLAY) {
      let first = true;
      while (acc >= STEP) {
        // One-shot actions (scan, dock) fire on the first step only; held keys stay live.
        stepWorld(world, first ? read : { turn: read.turn, thrust: read.thrust, scan: false, dock: false }, STEP);
        first = false;
        acc -= STEP;
        if (world.status !== 'playing') screen = SCREEN_OVER;
      }
      thrusting = read.thrust && world.ship.fuel > 0;
    } else if (screen === SCREEN_OVER) {
      if (read.scan || read.dock) {
        // R restarts; any key also restarts from the end screen.
      }
    }
    drawScene(ctx, world, screen, thrusting, world.time);
    requestAnimationFrame(frame);
  }
  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyR' && screen === SCREEN_OVER) {
      const fresh = createWorld(seed);
      Object.assign(world, fresh);
      screen = SCREEN_TITLE;
      started = false;
    }
    if (screen === SCREEN_TITLE) started = true;
  });
  canvas.addEventListener('mousedown', () => {
    if (screen === SCREEN_TITLE) started = true;
  });
  requestAnimationFrame(frame);
}

export { SCREEN_PLAY, SCREEN_TITLE, SCREEN_OVER };
