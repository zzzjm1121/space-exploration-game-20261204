// Kestrel Survey — keyboard and mouse input. Keys drive thrust, E scans,
// Space brakes, P pauses, M mutes, R restarts, Enter starts. A mouse click
// sets a navigation target the ship steers toward until a key is pressed.

export class Input {
  constructor(canvas, hooks) {
    this.keys = new Set();
    this.nav = null;
    this.hooks = hooks;
    this.canvas = canvas;
    this.onKeyDown = this.onKeyDown.bind(this);
    this.onKeyUp = this.onKeyUp.bind(this);
    this.onClick = this.onClick.bind(this);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    canvas.addEventListener('mousedown', this.onClick);
  }

  onKeyDown(event) {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    this.keys.add(key);
    if (key === 'enter' && this.hooks.onConfirm) this.hooks.onConfirm();
    if (key === 'p' && this.hooks.onPause) this.hooks.onPause();
    if (key === 'm' && this.hooks.onMute) this.hooks.onMute();
    if (key === 'r' && this.hooks.onRestart) this.hooks.onRestart();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
      this.nav = null;
    }
  }

  onKeyUp(event) {
    this.keys.delete(event.key.toLowerCase());
  }

  onClick(event) {
    const rect = this.canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (this.canvas.width / rect.width);
    const y = (event.clientY - rect.top) * (this.canvas.height / rect.height);
    if (this.hooks.onClick) this.hooks.onClick(x, y);
  }

  /** The frame's control state for the world step. */
  read() {
    const k = this.keys;
    return {
      left: k.has('a') || k.has('arrowleft'),
      right: k.has('d') || k.has('arrowright'),
      up: k.has('w') || k.has('arrowup'),
      down: k.has('s') || k.has('arrowdown'),
      brake: k.has(' '),
      scan: k.has('e'),
      nav: this.nav,
    };
  }

  setNav(point) {
    this.nav = point;
  }

  clearNav() {
    this.nav = null;
  }
}
