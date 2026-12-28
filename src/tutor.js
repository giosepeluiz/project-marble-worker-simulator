// Tutoriais: uma obra curta e sem pressa por mundo. O treinador olha para o estado da fábrica e diz sempre qual é o passo seguinte.
import { makeOrder, mulberry32 } from './orders.js';
import { CATS } from './data.js';

const has = (o, s) => o.pieces.some(p => p.steps.includes(s));
// Que obras servem para ensinar cada mundo
const PLAN = [
  [o => o.pieces.length === 1, o => o.pieces.length === 2 && o.pieces.some(p => p.type === 'RT') && o.cat === 'quartz'],
  [o => has(o, 'holes') && o.pieces.length <= 2],
  [o => has(o, 'giro') && o.pieces.length <= 2],
  [o => o.cat === 'ceramic' && o.pieces.length <= 2],
  [o => has(o, 'glue') && o.pieces.length <= 3],
  [o => o.pieces.length <= 2],
  [o => o.pieces.length === 2],
  [o => o.pieces.length === 2],
  [o => o.pieces.length <= 3 && has(o, 'holes')],
];

export class Tutor {
  constructor(g) {
    this.g = g; this.cut = 0; this.note = null; this.fin = 0; this.did = false; g.duration = g.timeLeft = 900; g.events = [];
    g.patroaTimes = []; const rng = mulberry32(77 + g.w); let id = 1;
    const mk = ok => { let o; for (let i = 0; i < 4000; i++) { o = makeOrder(rng, g.w, g.P, id); if (ok(o)) break; } id++; return o; };
    g.schedule = PLAN[g.w - 1].map((ok, i) => ({ t: .3 + i * .1, o: mk(ok) })); g.P.maxOpen = 1; g.nOrders = g.schedule.length;
  }
  tell(k, s, ...a) { this.note = { k, s, a, t: 7 }; }
  update(dt) {
    const g = this.g; for (const o of g.orders) o.tLeft = o.tTotal;
    if (this.note && (this.note.t -= dt) <= 0) this.note = null;
    // depois da primeira peça cortada acontece a novidade do mundo
    if (!this.did && g.stations.some(s => s.out)) {
      this.did = true;
      if (g.w === 3) g.trigger('blackout');
      if (g.w === 6) g.patroaTimes = [g.time + 1];
      if (g.w === 7) { g.trigger('flip'); this.tell('t_flip'); }
      if (g.w === 9) { g.trigger('flip'); this.tell('t_flip'); }
    }
    if (!g.schedule.length && !g.orders.length && !g.patroa && (g.w > 1 || g.shipped)) { if ((this.fin += dt) > 1.6) { g.over = true; g.result = { tut: true, stars: 0 }; } }
  }
  // { k: texto, a: valores, s: onde apontar }
  step() {
    const g = this.g, p = g.players[g.active], c = p.carry, by = g.byType;
    if (this.fin) return { k: 't_done' };
    if (g.patroa && g.patroa.state !== 'out') return { k: 't_patroa', s: g.patroa };
    if (!g.power) return { k: 't_power', s: by('panel') };
    if (this.note) return this.note;
    const jam = g.stations.find(s => s.jam); if (jam) return { k: 't_jam', s: jam };
    if (c) {
      if (c.kind === 'slab') {
        const o = g.orders.find(o => o.toCut.length && !o.onSaw); if (!o) return { k: 't_wait' };
        if (o.brand !== c.brand || o.thick !== c.thick) return { k: 't_wrong', s: g.stations.find(s => s.type === 'shelf' && s.brand === c.brand) };
        const s = by(CATS[o.cat].saw); return s.out ? { k: 't_drop' } : { k: s.type === 'sawcnc' ? 't_sawcnc' : 't_saw', s };
      }
      const st = c.steps[0], far = s => g.hasVoid && Math.hypot(s.cx - p.x, s.cy - p.y) > 4;
      if (!st) { const s = g.racks.find(r => r.sides.some(q => q && q.orderId === c.orderId)) || g.racks.find(r => r.present && r.sides.some(q => !q)); return { k: s && s.sides.some(q => q) ? 't_rackSame' : 't_rack', a: [s.letter], s }; }
      const s = by({ polish: 'polisher', holes: 'cnc', giro: 'giro', glue: 'resm' }[st]);
      if (s.item) { const f = g.stations.filter(q => q.type === 'table' && !q.item).sort((a, b) => Math.hypot(a.cx - p.x, a.cy - p.y) - Math.hypot(b.cx - p.x, b.cy - p.y))[0]; return f ? { k: 't_busy', s: f } : { k: 't_drop' }; }
      if (st === 'polish' && s.thick !== c.thick) return { k: 't_thick', a: [c.thick], s };
      return { k: far(s) ? 't_toss' : 't_' + st, s };
    }
    const cnc = g.stations.find(s => s.type === 'cnc' && s.item && !s.running && !s.done); if (cnc) return { k: 't_opts', s: cnc };
    const rdy = g.stations.find(s => s.item && s.done) || g.stations.find(s => s.out); if (rdy) return { k: 't_take', s: rdy };
    const li = g.loose.find(l => !l.fly); if (li) return { k: 't_floor', s: li };
    const tb = g.stations.find(s => s.type === 'table' && s.item); if (tb) return { k: 't_take', s: tb };
    const saw = g.stations.find(s => CATS[g.orders[0]?.cat]?.saw === s.type && s.slab && s.running), sp = saw && g.order(saw.orderId);
    if (saw && sp && CATS[sp.cat].speed !== saw.speed) return { k: 't_speed' + CATS[sp.cat].speed, s: saw };
    const run = g.stations.find(s => s.running); if (run) return { k: 't_run', s: run };
    const o = g.orders.find(o => o.toCut.length && !o.onSaw);
    if (o) { const s = g.stations.find(s => s.type === 'shelf' && s.brand === o.brand); return s.thick !== o.thick ? { k: 't_shelfThick', a: [o.thick], s } : { k: 't_shelf', a: [o.brand, o.thick], s }; }
    if (g.w === 1 && g.delivered && !g.orders.length && !g.shipped) return { k: 't_fork', s: by('forklift') };
    return { k: 't_wait' };
  }
}
