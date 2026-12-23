// Partidas en línea: conexión directa entre móviles (WebRTC) con PeerJS para encontrarse.
// El anfitrión reparte por turnos las órdenes de todos; cada móvil simula la misma partida.
export const TURN = 3; // pasos de simulación por turno (100 ms)
const PREFIX = 'fosforea-v2-', ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const extra = () => { const p = new URLSearchParams(location.search).get('peer'); return p ? { host: 'localhost', port: +p, path: '/', secure: false, config: { iceServers: [] } } : {}; };
let lib;
const load = () => window.Peer ? Promise.resolve() : lib ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/peerjs.min.js'; s.onload = ok; s.onerror = () => { lib = null; no(Error('red')); }; document.head.append(s); });
const makeCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), b => ABC[b % ABC.length]).join('');

export class Net {
  // on: { join(id), leave(id), msg(id, data), closed(motivo) }
  constructor(on) { this.on = on; this.conns = new Map(); this.seen = new Map();
    // Latido: si alguien calla 12 s, se da por desconectado
    this.beat = setInterval(() => { this.send({ t: 'hb' }); const now = Date.now(); for (const id of [...this.conns.keys()]) if (now - this.seen.get(id) > 12000) this.gone(id); }, 2000);
  }
  gone(id) { const c = this.conns.get(id); if (!this.conns.delete(id)) return; try { c.close(); } catch {} this.isHost ? this.on.leave(id) : this.on.closed(); }
  async host() {
    await load();
    for (let k = 0; k < 4; k++) {
      const code = makeCode();
      try { await this.open(PREFIX + code); this.code = code; break; } catch (e) { if (e.type !== 'unavailable-id') throw e; }
    }
    if (!this.code) throw Error('sala');
    this.isHost = true;
    this.peer.on('connection', c => c.on('open', () => this.attach(c)));
    return this.code;
  }
  async join(code) {
    await load(); await this.open();
    await new Promise((ok, no) => {
      const c = this.peer.connect(PREFIX + code, { reliable: true, serialization: 'binary' });
      const fail = e => { clearTimeout(t); no(e); }, t = setTimeout(() => no(Error('tiempo')), 15000);
      this.peer.on('error', fail); c.on('error', fail); c.on('open', () => { clearTimeout(t); this.attach(c); ok(); });
    });
  }
  open(id) {
    return new Promise((ok, no) => {
      const p = this.peer = id ? new window.Peer(id, extra()) : new window.Peer(extra()), t = setTimeout(() => { p.destroy(); no(Error('tiempo')); }, 12000);
      p.on('open', () => { clearTimeout(t); ok(); });
      p.on('error', e => { clearTimeout(t); no(e); });
      // Si se pierde el servidor de encuentro, la partida sigue; solo hace falta para nuevas entradas.
      p.on('disconnected', () => { if (!p.destroyed && this.code) setTimeout(() => { try { p.reconnect(); } catch {} }, 2000); });
    });
  }
  attach(c) {
    this.conns.set(c.peer, c); this.seen.set(c.peer, Date.now());
    const gone = () => this.gone(c.peer);
    c.on('data', d => { this.seen.set(c.peer, Date.now()); if (d && typeof d === 'object' && d.t !== 'hb') this.on.msg(c.peer, d); });
    c.on('close', gone); c.on('error', gone);
    const pc = c.peerConnection; pc?.addEventListener('connectionstatechange', () => { if (['failed', 'closed'].includes(pc.connectionState)) gone(); });
    if (this.isHost) this.on.join(c.peer);
  }
  send(d, id) { for (const [k, c] of this.conns) if (!id || k === id) try { c.send(d); } catch {} }
  drop(id) { const c = this.conns.get(id); this.conns.delete(id); try { c?.close(); } catch {} }
  close() { clearInterval(this.beat); const p = this.peer; this.conns.clear(); this.on = { join() {}, leave() {}, msg() {}, closed() {} }; try { p?.destroy(); } catch {} }
}
