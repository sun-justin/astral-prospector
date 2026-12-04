// Keyboard and mouse state for the survey ship. Listens on the window and the
// canvas, and hands the simulation one clean input object per step.

export function createInput(canvas) {
  const keys = new Set();
  const state = {
    /** A scan was requested (Space or mouse click) since the last read. */
    scanQueued: false,
    /** A dock was requested (E) since the last read. */
    dockQueued: false,
    /** A nav beacon was set with a right-click; world coordinates or null. */
    beacon: null,
  };

  const KEYMAP = {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'thrust', KeyW: 'thrust',
  };

  function onKeyDown(event) {
    if (event.code === 'Space') {
      state.scanQueued = true;
      event.preventDefault();
      return;
    }
    if (event.code === 'KeyE') {
      state.dockQueued = true;
      return;
    }
    const mapped = KEYMAP[event.code];
    if (mapped) {
      keys.add(mapped);
      event.preventDefault();
    }
  }

  function onKeyUp(event) {
    const mapped = KEYMAP[event.code];
    if (mapped) keys.delete(mapped);
  }

  function onMouseDown(event) {
    if (event.button === 2) return; // right-click is the nav beacon, handled below
    state.scanQueued = true;
  }

  function onContextMenu(event) {
    event.preventDefault();
    const rect = canvas.getBoundingClientRect();
    state.beacon = {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 800,
    };
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('contextmenu', onContextMenu);

  /** Read and clear the one-shot actions; held keys stay live. */
  function read() {
    const input = {
      turn: (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0),
      thrust: keys.has('thrust'),
      scan: state.scanQueued,
      dock: state.dockQueued,
    };
    state.scanQueued = false;
    state.dockQueued = false;
    return input;
  }

  return { state, read };
}
