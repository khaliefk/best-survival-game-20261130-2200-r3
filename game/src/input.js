// Keyboard + mouse input. Tracks held keys, fresh presses (one frame only),
// and clicks in canvas coordinates. The game polls this once per frame and
// then calls endFrame() so a press never fires twice.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    pressed: new Set(),
    mouse: { x: 0, y: 0, clicked: false, down: false },
    anyKey: false,
  };

  function keyName(e) {
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }

  window.addEventListener('keydown', (e) => {
    const k = keyName(e);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
      e.preventDefault();
    }
    if (!e.repeat) {
      input.pressed.add(k);
      input.anyKey = true;
    }
    input.keys.add(k);
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(keyName(e));
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
  });

  function toCanvas(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * canvas.width,
      y: ((e.clientY - r.top) / r.height) * canvas.height,
    };
  }
  canvas.addEventListener('mousemove', (e) => {
    const p = toCanvas(e);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = toCanvas(e);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.down = true;
    input.mouse.clicked = true;
    input.anyKey = true;
  });
  window.addEventListener('mouseup', () => {
    input.mouse.down = false;
  });
  return input;
}

export function held(input, ...names) {
  return names.some((n) => input.keys.has(n));
}

export function wasPressed(input, ...names) {
  return names.some((n) => input.pressed.has(n));
}

export function endFrame(input) {
  input.pressed.clear();
  input.mouse.clicked = false;
  input.anyKey = false;
}
