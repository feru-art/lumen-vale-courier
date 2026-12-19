// input-controls.js — keyboard and mouse, merged into one pilot intent.
// Keys give deliberate control; the mouse gives gentle steering. Both feed the
// same roll/pitch numbers so the flight model never cares which hand flew.

export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, active: false };
  const pressed = new Set();

  addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!keys.has(e.code)) pressed.add(e.code);
    keys.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    mouse.y = ((e.clientY - r.top) / r.height) * 2 - 1;
    mouse.active = true;
  });
  canvas.addEventListener('mouseleave', () => { mouse.active = false; mouse.x = 0; mouse.y = 0; });

  const down = (...codes) => codes.some((c) => keys.has(c));
  const dead = (v, zone) => (Math.abs(v) < zone ? 0 : v);

  return {
    read() {
      let roll = (down('KeyD', 'ArrowRight') ? 1 : 0) - (down('KeyA', 'ArrowLeft') ? 1 : 0);
      let pitch = (down('KeyW', 'ArrowUp') ? 1 : 0) - (down('KeyS', 'ArrowDown') ? 1 : 0);
      if (mouse.active) {
        roll += dead(mouse.x, 0.08) * 0.85;
        pitch += dead(-mouse.y, 0.08) * 0.7;
      }
      const intent = {
        roll: clamp(roll, -1, 1),
        pitch: clamp(pitch, -1, 1),
        throttleUp: down('KeyR', 'Equal'),
        throttleDown: down('KeyF', 'Minus'),
        boost: down('ShiftLeft', 'ShiftRight'),
        brake: down('Space'),
        dropCargo: pressed.has('KeyB'),
        toggleGear: pressed.has('KeyG'),
        toggleCamera: pressed.has('KeyC'),
        togglePause: pressed.has('KeyP'),
        toggleMute: pressed.has('KeyM'),
        confirm: pressed.has('Enter'),
        restart: pressed.has('KeyT'),
      };
      pressed.clear();
      return intent;
    },
  };
}

function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
