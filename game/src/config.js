// Every tuning number, colour and piece of fiction in one place.
// The playfield is a fixed 1280x800 logical screen; the world the ship flies
// through is WORLD wide and tall, and the camera follows the ship.

export const SCREEN = { width: 1280, height: 800 };

export const WORLD = { width: 3600, height: 2400 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Mission length in seconds: catalogue all seven worlds before the clock runs out. */
export const MISSION_SECONDS = 480;

export const SHIP = {
  radius: 14,
  accel: 300,
  turnRate: 3.4,
  maxSpeed: 460,
  drag: 0.12,
  fuelMax: 100,
  fuelDrain: 1.05,
  energyMax: 100,
  scanCost: 8,
  energyRegen: 1.2,
};

export const SCAN_RANGE = 340;
export const DOCK_MARGIN = 52;

export const RESOURCES = {
  helium: { key: 'helium', name: 'Helium-3', short: 'He-3', color: '#7fd4ff', value: 60 },
  titanium: { key: 'titanium', name: 'Titanium', short: 'Ti', color: '#c8ccd4', value: 40 },
  xeno: { key: 'xeno', name: 'Xenocrystals', short: 'Xe', color: '#c58cff', value: 120 },
  ice: { key: 'ice', name: 'Water ice', short: 'H2O', color: '#9fe8d8', value: 35 },
};

export const PALETTE = {
  space: '#04060e',
  nebulaA: '#1b2a55',
  nebulaB: '#3a1f4d',
  nebulaC: '#0e3a3a',
  ship: '#e8f2ff',
  shipAccent: '#57e6c9',
  thrust: '#ffb347',
  panel: 'rgba(8, 16, 32, 0.86)',
  panelBorder: '#2b4a63',
  text: '#dfe9f5',
  muted: '#8fa3bd',
  accent: '#57e6c9',
  warning: '#ffb347',
  danger: '#ff6b6b',
  gold: '#f2c94c',
};

export const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';
export const FONT_MONO = '"SF Mono", "Cascadia Mono", Consolas, monospace';
