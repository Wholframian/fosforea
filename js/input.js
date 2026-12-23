// Gestos: tocar, arrastrar desde una colonia, lazo circular, pellizco para acercar.
export class Input {
  constructor(canvas, r, h) {
    this.r = r; this.h = h; this.pts = new Map(); this.mode = null; this.ui = {};
    canvas.addEventListener('pointerdown', e => this.down(e, canvas));
    canvas.addEventListener('pointermove', e => this.move(e));
    canvas.addEventListener('pointerup', e => this.up(e));
    canvas.addEventListener('pointercancel', e => { this.pts.delete(e.pointerId); this.reset(); });
    canvas.addEventListener('wheel', e => { e.preventDefault(); if (r.sim) r.zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
  }
  reset() { this.ui.lasso = this.ui.aim = null; if (!this.pts.size) this.mode = null; else this.mode = 'pinch'; }
  down(e, cv) {
    if (!this.h.active()) return;
    try { cv.setPointerCapture(e.pointerId); } catch {}
    this.pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (this.pts.size > 1) { this.reset(); this.mode = 'pinch'; this.pinch = this.measure(); return; }
    this.x0 = e.clientX; this.y0 = e.clientY; this.mode = 'tap';
    this.w0 = this.r.toWorld(e.clientX, e.clientY);
    this.from = this.h.ownColony(...this.w0, 26);
  }
  measure() { const [a, b] = [...this.pts.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; }
  move(e) {
    if (!this.pts.has(e.pointerId)) return;
    this.pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (this.mode === 'pinch') {
      if (this.pts.size < 2) return;
      const m = this.measure(); this.r.pan(m.x - this.pinch.x, m.y - this.pinch.y); this.r.zoomAt(m.x, m.y, m.d / (this.pinch.d || 1)); this.pinch = m; return;
    }
    if (this.mode === 'tap' && Math.hypot(e.clientX - this.x0, e.clientY - this.y0) > 14) this.mode = this.from ? 'aim' : 'lasso';
    const [x, y] = this.r.toWorld(e.clientX, e.clientY);
    if (this.mode === 'aim') this.ui.aim = { x0: this.from.x, y0: this.from.y, x1: x, y1: y, hit: this.h.colonyAt(x, y) };
    if (this.mode === 'lasso') { const [a, b] = this.w0; this.ui.lasso = { x: (a + x) / 2, y: (b + y) / 2, r: Math.hypot(a - x, b - y) / 2 }; }
  }
  up(e) {
    if (!this.pts.delete(e.pointerId)) return;
    const [x, y] = this.r.toWorld(e.clientX, e.clientY);
    if (this.mode === 'aim') { if (Math.hypot(x - this.from.x, y - this.from.y) > this.from.r + 8) this.h.dragSend(this.from, x, y); }
    else if (this.mode === 'lasso') this.h.lasso(this.ui.lasso);
    else if (this.mode === 'tap') {
      const now = performance.now(), dbl = now - (this.lastTap || 0) < 320 && Math.hypot(e.clientX - this.lx, e.clientY - this.ly) < 30;
      this.lastTap = dbl ? 0 : now; this.lx = e.clientX; this.ly = e.clientY;
      this.h.tap(x, y, dbl);
    }
    this.reset();
  }
}
