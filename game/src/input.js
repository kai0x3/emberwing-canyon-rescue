// Keyboard + mouse controls. Mouse position steers like a stick; keys add.
export class Controls {
  constructor(canvas, onAction) {
    this.keys = new Set(); this.mouseX = 0; this.mouseY = 0; this.mouseActive = false;
    this.onAction = onAction;
    addEventListener('keydown', e => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) onAction(e.code);
      this.keys.add(e.code);
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    canvas.addEventListener('mousemove', e => {
      const r = canvas.getBoundingClientRect();
      this.mouseX = ((e.clientX - r.left) / r.width - 0.5) * 2;
      this.mouseY = ((e.clientY - r.top) / r.height - 0.5) * 2;
      this.mouseActive = true;
    });
    canvas.addEventListener('mousedown', () => onAction('MouseClick'));
    canvas.addEventListener('mouseleave', () => { this.mouseActive = false; });
  }
  read() {
    const k = this.keys;
    let roll = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0);
    let pitch = (k.has('ArrowUp') ? 1 : 0) - (k.has('ArrowDown') ? 1 : 0);
    if (this.mouseActive && Math.abs(this.mouseX) > 0.08) roll += this.mouseX * 1.15;
    if (this.mouseActive && Math.abs(this.mouseY) > 0.1) pitch += -this.mouseY * 1.05;
    const throttleDelta = (k.has('KeyW') ? 1 : 0) - (k.has('KeyS') ? 1 : 0);
    return {
      pitch: Math.max(-1, Math.min(1, pitch)),
      roll: Math.max(-1, Math.min(1, roll)),
      throttleDelta,
      boost: k.has('ShiftLeft') || k.has('ShiftRight')
    };
  }
}
