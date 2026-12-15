'use client';

import { useEffect } from 'react';

// A console easter egg: each user interaction (mouse movement included) prints
// one line in the next rainbow colour, so the text keeps scrolling upward and
// shifting hue. Lines just stream in (no per-print clear, so no white flicker);
// only once every CLEAR_EVERY lines do we clear, to keep the console tidy. A
// throttle keeps the print rate light.
const MESSAGE = 'Wép phun vai cót đừng có chéc ní ơiii - xDre4m524';
const RAINBOW = [
  '#ff3b30', // red
  '#ff9500', // orange
  '#ffcc00', // yellow
  '#34c759', // green
  '#0a84ff', // blue
  '#5e5ce6', // indigo
  '#bf5af2', // violet
];
const THROTTLE_MS = 100; // ~10 lines per second
const CLEAR_EVERY = 100; // clear once every 100 lines
const STYLE = 'font-weight:700;font-size:13px;text-shadow:0 1px 0 rgba(0,0,0,.35)';

export function ConsoleEgg() {
  useEffect(() => {
    let colorIndex = 0;
    let printed = 0;
    let last = 0;
    const events = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'] as const;

    function onInteract() {
      const now = performance.now();
      if (now - last < THROTTLE_MS) return;
      last = now;
      console.log(
        `%c${MESSAGE}`,
        `color:${RAINBOW[colorIndex % RAINBOW.length]};${STYLE}`,
      );
      colorIndex += 1;
      printed += 1;
      if (printed >= CLEAR_EVERY) {
        console.clear();
        printed = 0;
      }
    }

    for (const type of events) {
      window.addEventListener(type, onInteract, { passive: true });
    }
    return () => {
      for (const type of events) window.removeEventListener(type, onInteract);
    };
  }, []);

  return null;
}
