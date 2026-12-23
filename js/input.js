// Gestos. Un jugador: tocar, arrastrar desde una colonia, lazo y pellizco.
// Dos en el mismo móvil: cada dedo es un envío independiente (solo arrastrar).
export class Input {
  constructor(canvas, r, h) {
    this.r = r; this.h = h; this.pts = new Map(); this.drags = new Map(); this.mode = null; this.shared = false; this.ui = {};
    canvas.addEventListener('pointerdown', e => this.down(e, canvas));
    canvas.addEventListener('pointermove', e => this.move(e));
    canvas.addEventListener('pointerup', e => this.up(e));
    canvas.addEventListener('pointercancel', e => { this.pts.delete(e.pointerId); this.drags.delete(e.pointerId); this.reset(); });
    canvas.addEventListener('wheel', e => { e.preventDefault(); if (r.sim && !this.shared) r.zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
  }
  clear() { this.pts.clear(); this.drags.clear(); this.reset(); this.ui.cast = this.ui.castAt = null; }
  reset() { this.ui.lasso = null; this.aims(); this.mode = this.pts.size ? 'pinch' : null; }
  // Mantener el dedo quieto sobre una colonia mientras arrastras fija una ruta automática
  hold(d, now) {
    if (d.hit !== d.was || !d.hit) { d.was = d.hit; d.since = now; d.held = false; }
    else if (!d.held && now - d.since > 650) { d.held = true; this.h.held(); }
  }
  tick(now, dt) {
    if (this.shared) { for (const d of this.drags.values()) if (d.x1 !== undefined) this.hold(d, now); return; }
    if (this.mode === 'tap' && this.from && now - this.t0 > 650) { this.mode = 'done'; this.h.unroute(this.from); return; }
    if (this.mode !== 'aim' || !this.ui.aims[0]) return;
    const a = this.ui.aims[0]; this.hold(a, now);
    if (!this.r.big) return;
    const [px, py] = this.last, M = 70, k = 420 * dt, dx = px < M ? 1 : px > this.r.W - M ? -1 : 0, dy = py < M * 0.6 ? 1 : py > this.r.H - M * 0.6 ? -1 : 0;
    if (dx || dy) { this.r.pan(dx * k, dy * k); const [x, y] = this.r.toWorld(px, py); a.x1 = x; a.y1 = y; a.hit = this.h.target(x, y); }
  }
  aims(one) { this.ui.aims = one ? [one] : [...this.drags.values()].filter(d => d.x1 !== undefined); }
  down(e, cv) {
    if (!this.h.active()) return;
    try { cv.setPointerCapture(e.pointerId); } catch {}
    const w = this.r.toWorld(e.clientX, e.clientY);
    if (this.shared) { const f = this.h.grab(...w); if (f) this.drags.set(e.pointerId, { ...f, x0: f.x, y0: f.y }); return; }
    this.pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (this.pts.size > 1) { this.reset(); this.mode = 'pinch'; this.pinch = this.measure(); return; }
    this.t0 = performance.now(); this.last = [e.clientX, e.clientY]; this.x0 = e.clientX; this.y0 = e.clientY; this.w0 = w; this.mode = this.ui.cast ? 'cast' : 'tap';
    if (this.mode === 'cast') this.ui.castAt = w;
    this.from = this.h.ownColony(...w, 26);
  }
  measure() { const [a, b] = [...this.pts.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; }
  move(e) {
    const [x, y] = this.r.toWorld(e.clientX, e.clientY);
    if (this.shared) { const d = this.drags.get(e.pointerId); if (d) { d.x1 = x; d.y1 = y; d.hit = this.h.target(x, y); this.aims(); } return; }
    if (!this.pts.has(e.pointerId)) return;
    this.pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (this.mode === 'pinch') {
      if (this.pts.size < 2 || !this.pinch) return;
      const m = this.measure(); this.r.pan(m.x - this.pinch.x, m.y - this.pinch.y); this.r.zoomAt(m.x, m.y, m.d / (this.pinch.d || 1)); this.pinch = m; return;
    }
    if (this.mode === 'cast') { this.ui.castAt = [x, y]; return; }
    if (this.mode === 'tap' && Math.hypot(e.clientX - this.x0, e.clientY - this.y0) > 14) this.mode = this.from ? 'aim' : 'lasso';
    this.last = [e.clientX, e.clientY];
    if (this.mode === 'aim') { const old = this.ui.aims[0] || {}; this.aims({ ...old, x0: this.from.x, y0: this.from.y, x1: x, y1: y, hit: this.h.target(x, y) }); }
    if (this.mode === 'lasso') { const [a, b] = this.w0; this.ui.lasso = { x: (a + x) / 2, y: (b + y) / 2, r: Math.hypot(a - x, b - y) / 2 }; }
  }
  up(e) {
    const [x, y] = this.r.toWorld(e.clientX, e.clientY);
    if (this.shared) { const d = this.drags.get(e.pointerId); this.drags.delete(e.pointerId); this.aims(); if (d && Math.hypot(x - d.x0, y - d.y0) > d.r + 8) this.h.sharedSend(d, x, y, d.held ? d.hit : null); return; }
    if (!this.pts.delete(e.pointerId)) return;
    if (this.mode === 'cast') { const p = this.ui.cast; this.ui.cast = this.ui.castAt = null; this.h.cast(p, x, y); }
    else if (this.mode === 'aim') { if (Math.hypot(x - this.from.x, y - this.from.y) > this.from.r + 8) { const a = this.ui.aims[0]; if (a?.held && a.hit && a.hit.i !== undefined) this.h.route(this.from, a.hit); else this.h.dragSend(this.from, x, y); } }
    else if (this.mode === 'lasso') this.h.lasso(this.ui.lasso);
    else if (this.mode === 'tap') {
      const now = performance.now(), dbl = now - (this.lastTap || 0) < 320 && Math.hypot(e.clientX - this.lx, e.clientY - this.ly) < 30;
      this.lastTap = dbl ? 0 : now; this.lx = e.clientX; this.ly = e.clientY; this.h.tap(x, y, dbl);
    }
    this.reset();
  }
}
