// Inteligência do ajudante. Vê o mesmo que o jogador, usa as mesmas ações (andar, pegar, lançar, turbo) e
// escolhe a cada momento a tarefa mais útil: valor da tarefa + urgência do pedido − distância − o que o colega já está a fazer.
import { CATS } from './data.js';

const STEP = { polish: 'polisher', giro: 'giro', glue: 'resm', holes: 'cnc' };

export class Brain {
  constructor(game, p, skill = .8, wait = 0) { this.wait = wait; this.g = game; this.p = p; this.skill = skill; this.cool = 1; this.act = null; this.claim = null; this.still = 0; this.lx = p.x; this.ly = p.y; this.mood = 'idle'; }

  reset() { this.act = null; this.claim = null; this.cool = .3; this.p.path = null; this.p.pathAct = null; this.p.pathItem = null; }

  think(dt) {
    const p = this.p, g = this.g;
    if (g.strike && p !== g.players[g.active]) return this.protest(dt);
    if (p.work) return;
    if (p.path) {
      this.still = Math.hypot(p.x - this.lx, p.y - this.ly) < .02 ? this.still + dt : 0; this.lx = p.x; this.ly = p.y;
      // colega à frente no corredor: esgueira-se em vez de ficar a empurrar
      if (this.still > .25 && g.players.some(q => q !== p && Math.hypot(q.x - p.x, q.y - p.y) < .75)) p.ghost = .9;
      if (this.still > .9) { this.still = 0; return this.reset(); }
      if (p.path.length > 4 && p.dashCd <= 0 && Math.random() < this.skill * dt * 3 && !g.puddles.length) p.wantDash = true;
      return;
    }
    if ((this.cool -= dt) > 0) return;
    this.cool = .12 + (1 - this.skill) * .5;
    this.claim = null; this.act = null;
    if (p.carry) this.deliver(p.carry); else this.seek();
  }

  // chegou à estação: executa o que tinha planeado
  arrive(s) { const f = this.act; this.act = null; this.cool = .08 + (1 - this.skill) * .4 + this.wait * (.6 + Math.random() * .8); if (f) f(s); }

  // greve: vai ter com o jogador parado, planta-se à frente dele e reclama até ele trabalhar
  protest(dt) {
    const g = this.g, p = this.p, h = g.players[g.active], d = Math.hypot(h.x - p.x, h.y - p.y);
    p.work = null; if (p.pathAct || p.pathItem) this.reset();
    if (d < 1.7 || (p.path && !p.path.length)) { p.path = null; p.ang = Math.atan2(h.y - p.y, h.x - p.x); }
    else if (!p.path && (this.cool -= dt) <= 0) { this.cool = .8; p.path = g.bfs(Math.floor(p.x), Math.floor(p.y), (x, y) => Math.hypot(x + .5 - h.x, y + .5 - h.y) < 1.55); }
  }

  go(s, act, key) {
    const p = this.p, g = this.g;
    if (s.mv) return false;
    const path = g.bfs(Math.floor(p.x), Math.floor(p.y), (x, y) => s.tiles.some(t => Math.abs(t.x - x) + Math.abs(t.y - y) === 1));
    if (!path) return false;
    p.path = path; p.pathAct = s; p.pathItem = null; this.act = act; this.claim = key || 's' + s.id; return true;
  }
  goItem(li) {
    const p = this.p, path = this.g.bfs(Math.floor(p.x), Math.floor(p.y), (x, y) => x === Math.floor(li.x) && y === Math.floor(li.y));
    if (!path) return false;
    p.path = path; p.pathAct = null; p.pathItem = li; this.claim = 'i' + li.it.uid; return true;
  }
  near(list) { const p = this.p; return list.sort((a, b) => Math.hypot(a.cx - p.x, a.cy - p.y) - Math.hypot(b.cx - p.x, b.cy - p.y)); }
  use = () => this.g.interact(this.p);

  // Estação seguinte para uma peça, se puder recebê-la agora.
  next(it) {
    const g = this.g;
    if (it.kind === 'slab') {
      const o = g.orders.find(o => !o.onSaw && o.toCut.length && o.brand === it.brand && o.thick === it.thick);
      if (!o) return null;
      return g.stations.find(s => s.type === CATS[o.cat].saw && !s.slab && !s.out && !s.jam && !s.mv) || null;
    }
    if (it.steps.length) return g.stations.find(s => s.type === STEP[it.steps[0]] && !s.item && !s.jam && !s.mv) || null;
    return this.near(g.racks.filter(r => r.present && g.rackSide(r, it.orderId, true) >= 0))[0] || null;
  }

  deliver(c) {
    const g = this.g, p = this.p, tables = () => this.near(g.stations.filter(s => s.type === 'table' && !s.item));
    const park = () => { for (const s of tables().slice(0, 3)) if (this.go(s, this.use)) return true; return false; };
    const drop = () => { p.target = null; g.loose.push({ it: c, x: p.x, y: p.y, h: 0, vx: 0, vy: 0, vh: 0, fly: false, st: null, spin: 0, age: 0 }); p.carry = null; this.cool = .3; };
    if (c.kind === 'slab') {
      if (!g.orders.some(o => !o.onSaw && o.toCut.length && o.brand === c.brand && o.thick === c.thick)) {
        const sh = g.stations.find(s => s.type === 'shelf' && s.brand === c.brand); return this.go(sh, this.use) || drop();
      }
      const s = this.next(c); if (s && this.go(s, this.use)) return;
      return park() || drop();
    }
    if (!g.order(c.orderId)) { const b = g.byType('bin'); return b && this.go(b, this.use) || drop(); }
    const s = this.next(c);
    if (s) {
      // lançar em vez de andar, quando está longe e a máquina apanha
      const d = Math.hypot(s.cx - p.x, s.cy - p.y);
      if (d > 2.4 && d < 6.5 && Math.random() < this.skill * .55) {
        const a0 = p.ang; p.ang = Math.atan2(s.cy - p.y, s.cx - p.x);
        const a = g.tossAim(p); if (a && a.st === s) { g.toss(p); this.cool = .35; return; }
        p.ang = a0;
      }
      if (this.go(s, () => this.feed(s, c))) return;
    }
    return park() || drop();
  }
  feed(s, c) {
    const g = this.g, p = this.p;
    if (s.type === 'polisher' && !s.running) for (let i = 0; i < 3 && s.thick !== c.thick; i++) g.adjustStation(s);
    if (s.type === 'cnc' && s.item) return;
    g.interact(p);
    if (s.type === 'cnc') this.setCnc(s);
  }
  setCnc(s) {
    const it = s.item; if (!it || s.running || s.done) return;
    s.opts.clear(); for (const h of it.holesReq) if (!it.holesDone.includes(h)) s.opts.add(h);
    this.g.cncStart(s, this.p);
  }

  seek() {
    const g = this.g, p = this.p, L = [], humans = g.players.filter(q => q !== p && !q.brain);
    const taken = k => g.players.some(q => q !== p && q.brain && q.brain.claim === k);
    const urg = id => { const i = g.orders.findIndex(o => o.id === id), o = g.orders[i]; return o ? Math.max(0, 1 - o.tLeft / o.tTotal) * 16 + (i === 0 ? 9 : 0) : 0; };
    const add = (v, s, act, key) => {
      key = key || 's' + s.id; if (taken(key)) return;
      for (const q of humans) if (Math.hypot(s.cx - q.x, s.cy - q.y) < 1.4 || q.pathAct === s) v -= 26;   // o jogador já lá está
      L.push({ v: v - (Math.abs(s.cx - p.x) + Math.abs(s.cy - p.y)) * 2.2, go: () => this.go(s, act, key) });
    };
    // sem jogador humano, alguém tem de atender a Patroa
    if (!humans.length && g.frozen && g.patroa) {
      if (g.patroaNear(p)) return this.use();
      const pa = g.patroa, path = g.bfs(Math.floor(p.x), Math.floor(p.y), (x, y) => Math.abs(x + .5 - pa.x) + Math.abs(y + .5 - pa.y) < 1.6);
      if (path) { p.path = path; return; }
    }
    if (!g.power) { const q = g.byType('panel'); if (q) add(110, q, this.use); }
    const canPark = g.stations.some(s => s.type === 'table' && !s.item);
    for (const s of g.stations) {
      if (s.mv) continue;
      if (s.jam) { add(75, s, this.use); continue; }
      const it = s.out || (s.type !== 'saw' && s.type !== 'sawcnc' && s.item);
      if (s.type === 'cnc' && s.item && !s.running && !s.done) { add(68, s, () => this.setCnc(s)); continue; }
      if (it && (s.out || s.done || s.type === 'table')) {
        const nx = this.next(it), tb = s.type === 'table';
        if (nx) add((tb ? 44 : 58) + urg(it.orderId), s, this.use); else if (!tb && canPark) add(34 + urg(it.orderId), s, this.use);
      }
      if (s.running && s.heat < .55 && (g.power || s.type === 'giro' || s.type === 'resm')) add(9, s, () => { for (let i = 0; i < 1 + (Math.random() < this.skill); i++) if (s.running && s.heat < .75) g.boost(p, s); });
    }
    for (const li of g.loose) {
      if (li.fly || taken('i' + li.it.uid)) continue;
      if (this.next(li.it)) L.push({ v: 50 + urg(li.it.orderId) - (Math.abs(li.x - p.x) + Math.abs(li.y - p.y)) * 2.2, go: () => this.goItem(li) });
    }
    // chapas: só busca para pedidos que ninguém está a tratar
    const coming = [...g.players.map(q => q.carry), ...g.loose.map(l => l.it), ...g.stations.filter(s => s.type === 'table').map(s => s.item)].filter(i => i && i.kind === 'slab');
    for (const o of g.orders) {
      if (o.onSaw || !o.toCut.length || coming.some(c => c.brand === o.brand && c.thick === o.thick)) continue;
      const saw = g.stations.find(s => s.type === CATS[o.cat].saw), sh = g.stations.find(s => s.type === 'shelf' && s.brand === o.brand);
      if (!saw || saw.jam) continue;
      const free = !saw.slab && !saw.out;
      if (!free && !canPark) continue;
      add((free ? 46 : 14) + urg(o.id), sh, () => { sh.thick = o.thick; g.interact(p); if (free) this.preset(saw, o); }, 'o' + o.id);
    }
    const sides = g.racks.reduce((a, r) => a + (r.present ? r.sides.filter(x => !x).length : 0), 0), gone = g.racks.filter(r => !r.present).length;
    if (!g.truck.away && g.racks.some(r => r.present && r.sides[0] && r.sides[1] && r.sides[0].done && r.sides[1].done)) add(sides <= 2 ? 70 : 36, g.byType('forklift'), this.use);
    if (gone && sides <= 3) add(sides <= 1 ? 72 : 38, g.byType('counter'), this.use);
    L.sort((a, b) => b.v - a.v);
    for (const k of L.slice(0, 5)) if (k.v > -40 && k.go()) return;
    this.cool = .35;
  }
  preset(saw, o) { if (!saw.running) saw.speed = CATS[o.cat].speed; }
}
