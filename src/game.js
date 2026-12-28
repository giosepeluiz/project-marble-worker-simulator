// Simulação da fábrica (sem render): mapa, jogadores, estações, pedidos, pontuação, Patroa.
import { GOALS } from './goals.js';
import { WORLDS, BRANDS, CATS, T, ST, THICKS, SHELF_CH, BOOST, DIFFS, IDLE, SCENE, VAN_T, CALM, stationType, levelParams } from './data.js';
import { layoutFor, eventsFor } from './layouts.js';
import { buildLevel, buildSky, makeOrder, mulberry32 } from './orders.js';
import { Brain } from './ai.js';
import { Tutor } from './tutor.js';
import { t } from './i18n.js';

let UID = 1;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const NOOP = { sfx() { }, say() { }, fx() { }, flash() { }, openCnc() { }, float() { }, event() { } };
const BELT = { '>': [1, 0], '<': [-1, 0], '^': [0, -1], 'v': [0, 1] };
const MACHINES = new Set(['saw', 'sawcnc', 'polisher', 'cnc']);
export const BELT_V = 1.7, WALK = 4.3, SHIFT_T = 1.7;

export class Game {
  constructor(o, hooks) {
    this.w = o.world; this.l = o.level; this.nChars = o.chars || 1;
    this.mode = o.mode ?? (this.nChars === 1 ? 0 : (o.bots || []).length ? 1 : 2);   // 0 sozinho · 1 com ajudante · 2 a alternar
    this.looks = o.looks || [0, 1, 2, 3];
    this.h = hooks || NOOP;
    this.diff = o.diff ?? 1; this.P = levelParams(this.w, this.l, this.nChars, this.diff);
    this.duration = this.timeLeft = this.P.duration;
    this.time = 0;
    this.rng = mulberry32(o.seed || 1);
    this.orders = []; this.score = 0; this.tips = 0; this.delivered = 0; this.cancelled = 0;
    this.over = false; this.frozen = false; this.result = null;
    this.truck = { away: false, t: 0 };
    this.patroa = null;
    this.loose = []; this.puddles = []; this.power = true; this.beltDir = 1; this.idleT = 0; this.strike = false; this.combo = 0; this.bestCombo = 0; this.bonus = 0; this.rush = 0; this.extra = 0;
    this.ev = o.tut ? { shifts: [], blackouts: [], rush: [], flips: [], puddles: false, gate: 9 } : eventsFor(this.w, this.l, this.diff);
    this.layout = layoutFor(this.w, this.l);
    this.parse(this.layout.rows);
    this.sky = o.tut ? [{ t: 0, k: 'sun', zap: 0 }] : buildSky(o.seed, this.w, this.l, DIFFS[this.diff], this.duration); this.wx = this.sky[0].k; this.bolt = 6;
    const outs = this.ev.blackouts.map(f => f * this.duration), zaps = this.byType('panel') ? this.sky.map(s => s.zap).filter(z => z && outs.every(o => Math.abs(o - z) > 24)) : [];
    this.events = [
      ...this.sky.slice(1).map(s => ({ t: s.t, k: 'sky', v: s.k })), ...zaps.map(t => ({ t, k: 'zap' })),
      ...this.ev.shifts.map(f => ({ t: f * this.duration - 4, k: 'shiftWarn' })),
      ...(this.byType('panel') ? this.ev.blackouts.map(f => ({ t: f * this.duration, k: 'blackout' })) : []),
      ...(this.belts.length ? this.ev.flips.map(f => ({ t: f * this.duration, k: 'flip' })) : []),
      ...this.ev.rush.map(f => ({ t: f * this.duration, k: 'rush' })),
    ].sort((a, b) => a.t - b.t);
    this.players = [];
    for (let i = 0; i < this.nChars; i++) {
      const s = this.spawns[i] || this.spawns[0];
      this.players.push({ id: i, x: s.x + .5, y: s.y + .5, px: 0, py: 0, ang: Math.PI / 2, carry: null, work: null, dashT: 0, dashCd: 0, moving: false, path: null, pathAct: null, pathItem: null, target: null, h: 2.05,
        vx: 0, vy: 0, stun: 0, cheer: 0, sad: 0, toss: 0, brain: null });
    }
    this.active = 0;
    // ajudante com inteligência artificial (ou todos, nas simulações de equilíbrio)
    for (const i of o.bots || []) this.players[i].brain = new Brain(this, this.players[i], o.skill);
    if (this.mode === 1) { const m = DIFFS[this.diff].mate, p = this.players[1]; p.sp = m.sp; if (p.brain) { p.brain.skill = m.skill; p.brain.wait = m.wait; } }
    this.buildSchedule(); if (o.tut) this.tut = new Tutor(this);
  }

  // ---------- mapa ----------
  parse(rows) {
    const H = this.H = rows.length, W = this.W = rows[0].length;
    this.solid = rows.map(r => Array(W).fill(false));
    this.stations = []; this.pillars = []; this.spawns = []; this.door = null; this.belts = []; this.gates = []; this.agv = null;
    this.void = rows.map(r => [...r].map(c => c === '~')); this.hasVoid = this.void.some(r => r.includes(true));
    this.belt = rows.map(() => Array(W).fill(null)); const ends = [];
    const seen = rows.map(() => Array(W).fill(false));
    const brands = WORLDS[this.w - 1].racks;
    for (let y = 0; y < H; y++) {
      if (rows[y].length !== W) console.warn('layout: linha com largura errada', this.w, y);
      for (let x = 0; x < W; x++) {
        const c = rows[y][x];
        if (c === '.') continue;
        if (c === 'p') { this.spawns[0] = { x, y }; continue; }
        if (c === 'q') { this.spawns[1] = { x, y }; continue; }
        if (c === 'x') { this.door = { x, y }; continue; }
        if (BELT[c]) { this.belt[y][x] = BELT[c]; this.belts.push({ x, y, d: BELT[c] }); continue; }
        if (c === 'o') { ends.push({ x, y }); continue; }
        if (c === '|' || c === '=') { this.gates.push({ x, y, g: c === '|' ? 0 : 1, open: c === '|', k: c === '|' ? 1 : 0 }); if (c === '=') this.solid[y][x] = true; continue; }
        this.solid[y][x] = true;
        if (c === '~') continue;
        if (c === '#') { if (x > 0 && y > 0 && x < W - 1 && y < H - 1) this.pillars.push({ x, y }); continue; }
        if (seen[y][x]) continue;
        const tiles = [], q = [[x, y]]; seen[y][x] = true;
        while (q.length) {
          const [cx, cy] = q.pop(); tiles.push({ x: cx, y: cy });
          for (const [dx, dy] of D4) {
            const nx = cx + dx, ny = cy + dy;
            if (ny >= 0 && ny < H && nx >= 0 && nx < W && c !== 'M' && !seen[ny][nx] && rows[ny][nx] === c) { seen[ny][nx] = true; q.push([nx, ny]); }
          }
        }
        const xs = tiles.map(p => p.x), ys = tiles.map(p => p.y);
        const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
        const type = stationType(c);
        const s = { id: this.stations.length, ch: c, type, tiles, tw: x1 - x0 + 1, th: y1 - y0 + 1, cx: (x0 + x1 + 1) / 2, cy: (y0 + y1 + 1) / 2,
          item: null, running: false, done: false, prog: 0, dur: 1, heat: 0, jam: false, mv: null, warn: false, puff: 0 };
        s.a = { x: s.cx, y: s.cy, h: ST[type].h + .25 };
        if (type === 'shelf') { s.brand = brands[SHELF_CH.indexOf(c)]; s.thick = 2; }
        if (type === 'saw' || type === 'sawcnc') { s.speed = 1; s.slab = null; s.out = null; s.orderId = 0; s.passMax = 0; }
        if (type === 'polisher') s.thick = 2;
        if (type === 'cnc') s.opts = new Set();
        if (type === 'rack') { s.present = true; s.sides = [null, null]; s.letter = c.toUpperCase(); }
        if (type === 'resm') s.wait = 0;
        this.stations.push(s);
      }
    }
    this.hasDoor = !!this.door;
    if (!this.door) { const tr = this.stations.find(s => s.type === 'truck'); const x = tr.tiles[0].x; this.door = { x: x ? x - 1 : 1, y: tr.tiles[0].y }; }
    if (ends.length === 2) this.agv = { a: ends[0], b: ends[1], x: ends[0].x + .5, y: ends[0].y + .5, ang: 0, path: [], to: 1, wait: 6, moving: false };
    this.racks = this.stations.filter(s => s.type === 'rack');
    this.byType = ty => this.stations.find(s => s.type === ty);
  }

  bfs(sx, sy, goal) {
    const W = this.W, H = this.H, prev = new Int32Array(W * H).fill(-1), q = [sy * W + sx];
    prev[q[0]] = q[0];
    for (let i = 0; i < q.length; i++) {
      const c = q[i], x = c % W, y = (c / W) | 0;
      if (goal(x, y)) {
        const path = []; let k = c;
        while (k !== prev[k]) { path.unshift({ x: (k % W) + .5, y: ((k / W) | 0) + .5 }); k = prev[k]; }
        return path;
      }
      for (const [dx, dy] of D4) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || this.solid[ny][nx]) continue;
        const n = ny * W + nx;
        if (prev[n] >= 0) continue;
        prev[n] = c; q.push(n);
      }
    }
    return null;
  }

  // ---------- pedidos ----------
  buildSchedule() {
    const { sch, patroa } = buildLevel(this.rng, this.w, this.l, this.P);
    this.schedule = sch.sort((a, b) => a.t - b.t);
    // arranque sem tempo morto: o 1.º pedido cai no "JÁ!", o 2.º pouco depois e a fila toda adianta-se
    const lead = this.schedule.length > 1 ? Math.max(0, this.schedule[1].t - (this.w === 1 && this.l < 3 ? 18 : 12)) : 0;
    this.schedule.forEach((o, i) => { o.t = i ? Math.max(.4, o.t - lead * (1 - (i - 1) / this.schedule.length)) : .4; }); this.schedule.sort((a, b) => a.t - b.t); this.patroaTimes = patroa;
    this.totalPts = sch.reduce((a, s) => a + s.o.points, 0);
    this.nOrders = sch.length;
  }
  order(id) { return this.orders.find(o => o.id === id); }
  // Metas de estrelas: fixas por nível e modo e sempre alcançáveis. Cada turno sorteado vem de uma lista (goals.js)
  // em que todos foram jogados até ao fim, várias vezes, pelas regras do jogador, e a meta fica abaixo do pior resultado.
  goal(n) { const g = GOALS?.[this.diff]?.[this.mode]?.[this.w - 1]?.[this.l - 1]; return Math.max(5 * n, Math.round((g ? g[0] : this.totalPts) * [0, .35, .65, 1][n] / 5) * 5); }
  starsNow() { const v = this.score + this.tips; return v >= this.goal(3) ? 3 : v >= this.goal(2) ? 2 : v >= this.goal(1) ? 1 : 0; }

  say(s, who, key, ...a) { this.h.say(s.a || s, who, t(key, ...a)); }

  // ---------- ciclo ----------
  update(dt, inp) {
    if (this.over) return;
    if (this.scene > 0) { this.scene -= dt; if (inp.action) this.scene = 0; return this.updatePatroa(dt); }   // cena da Patroa: o relógio espera
    this.time += dt; this.timeLeft -= dt;
    if (this.timeLeft <= 0) { this.timeLeft = 0; return this.finish(); }

    // Só entram pedidos novos enquanto os que ainda estão dentro do prazo não passam do limite do nível.
    const live = () => this.orders.filter(o => o.tLeft > 0).length;
    const push = o => { o.tTotal = o.tLeft = o.prazo; this.orders.push(o); this.h.sfx('order'); };
    while (this.schedule.length && this.schedule[0].t <= this.time && live() < this.P.maxOpen && this.orders.length < 8) push(this.schedule.shift().o);
    // sem tempos mortos: com a fila quase vazia o pedido seguinte chega mais cedo e, no fim da agenda, entram obras extra
    if (this.tut) { this.tut.update(dt); if (this.over) return; }
    else if (live() < Math.min(2, this.P.maxOpen) && this.time > 6) {
      this.idle = (this.idle || 0) + dt;
      if (this.idle > 4) {
        this.idle = 0;
        if (this.schedule.length) push(this.schedule.shift().o);
        else if (this.timeLeft > 35) { this.extra++; push(makeOrder(this.rng, this.w, this.P, this.nOrders + this.extra)); }
      }
    } else this.idle = 0;
    for (const o of [...this.orders]) {
      const was = o.tLeft; o.tLeft -= dt * CALM[this.wx];
      if (was > 0 && o.tLeft <= 0) this.h.sfx('late');
      if (o.tLeft < -.35 * o.tTotal) this.cancel(o);   // atrasou demais: o cliente desiste
    }
    if (this.truck.away) { this.truck.t += dt; if (this.truck.t >= this.truck.dur) { this.truck.away = false; this.h.sfx('horn'); } }
    this.updatePatroa(dt); this.updateWorld(dt); this.updateIdle(dt, inp);

    if (inp.swap && this.nChars > 1 && !this.players.some(p => p.brain)) { this.active = (this.active + 1) % this.nChars; this.h.sfx('tick'); }
    if (inp.click) this.clickAt(inp.click);
    for (const p of this.players) if (p.brain && p.stun <= 0) p.brain.think(dt);
    this.players.forEach((p, i) => this.updatePlayer(p, i === this.active && !p.brain, inp, dt));
    for (const q of this.players) if (q.ghost > 0) q.ghost -= dt;
    this.separate();
    const p = this.players[this.active];
    if (p.stun > 0 || p.brain) inp = { ...inp, action: false, adjust: false, toss: false };
    if (inp.toss && !p.work) this.toss(p);
    if (inp.action && !p.work) this.interact(p);
    if (inp.adjust && !p.work && p.target) this.adjustStation(p.target);
    if (inp.options != null) this.adjustStation(this.stations[inp.options]);

    if (!this.frozen) for (const s of this.stations) this.updateStation(s, dt);
  }

  finish() {
    this.over = true;
    for (const r of this.racks) for (const sd of r.sides) if (sd && sd.done && sd.tip) this.tips += Math.round(sd.tip * .5);
    this.result = { cancelled: this.cancelled, score: this.score, tips: this.tips, total: this.score + this.tips, max: this.goal(3), goals: [1, 2, 3].map(n => this.goal(n)), combo: this.bestCombo, bonus: this.bonus, stars: this.starsNow(), delivered: this.delivered, orders: this.nOrders };
  }

  // ---------- trabalho de equipa ----------
  // Se o jogador não trabalha, o ajudante avisa, depois pára e reclama até ele fazer alguma coisa útil.
  worked(p) {
    if (p.brain) return; this.idleT = 0; if (!this.strike) return;
    this.strike = false; const m = this.players.find(q => q.brain); if (!m) return;
    m.brain.reset(); m.cheer = .9; this.say(m, 'mate', 'b_strikeEnd'); this.h.sfx('good'); this.h.event('strikeEnd');
  }
  updateIdle(dt, inp) {
    const m = this.players.find(q => q.brain), p = this.players[this.active];
    if (!m || p.brain || this.noStrike) return;
    if (p.carry !== p.had) { p.had = p.carry; this.worked(p); }
    if (p.work && p.work.st !== this.patroa) this.worked(p);
    if (this.frozen || p.stun > 0) return;
    const was = this.idleT; this.idleT += dt * (inp.busy || p.moving ? .5 : 1);   // passear sem fazer nada também conta, mais devagar
    if (!this.strike) {
      if (was < IDLE[0] && this.idleT >= IDLE[0]) this.say(m, 'mate', 'b_nag');
      if (this.idleT >= IDLE[1]) { this.strike = true; this.grump = 1.4; m.brain.reset(); this.say(m, 'mate', 'b_strike0'); this.h.sfx('alert'); this.h.event('strike'); }
    } else if ((this.grump -= dt) <= 0) {
      this.grump = 3.1 + Math.random() * .8; let s; for (let i = 0; i < 9 && (!s || (this.said || []).includes(s)); i++) s = t('b_strike');
      this.said = [...(this.said || []).slice(-4), s]; this.h.say(m, 'mate', s);
    }
  }

  // ---------- jogadores ----------
  updatePlayer(p, ctrl, inp, dt) {
    p.cheer -= dt; p.sad -= dt; p.toss -= dt;
    if (p.fell > 0) { if ((p.fell -= dt) <= 0) { p.x = p.px = p.safe.x; p.y = p.py = p.safe.y; p.vx = p.vy = 0; p.stun = 0; this.h.fx('dust', p.x, p.y, .3); } p.moving = false; p.target = null; return; }
    if (p.stun > 0) {
      p.stun -= dt; p.vx *= 1 - Math.min(1, dt * 5); p.vy *= 1 - Math.min(1, dt * 5);
      p.px = p.x; p.py = p.y; p.x += p.vx * dt; p.y += p.vy * dt; this.collide(p); p.moving = false; p.target = null; return;
    }
    let mx = ctrl ? inp.mx : 0, my = ctrl ? inp.my : 0, mag = Math.hypot(mx, my);
    if (mag > 1) { mx /= mag; my /= mag; mag = 1; }
    if (p.work) {
      if (mag > .35) p.work = null;
      else {
        p.work.prog += dt; p.moving = false;
        if (p.work.prog >= p.work.dur) { const fn = p.work.fn; p.work = null; fn(); }
        return;
      }
    }
    if (mag > .15) { p.path = null; p.pathAct = null; p.pathItem = null; }
    else if (p.path) {
      if (p.path.length) {
        const wp = p.path[0], dx = wp.x - p.x, dy = wp.y - p.y, d = Math.hypot(dx, dy);
        if (d < .14 || (p.path.length > 1 && d < .3)) p.path.shift(); else { mx = dx / d; my = dy / d; mag = 1; }
      }
      if (!p.path.length) {
        const s = p.pathAct, li = p.pathItem; p.path = null; p.pathAct = null; p.pathItem = null;
        if (li) { if (!p.carry && this.loose.includes(li) && Math.hypot(li.x - p.x, li.y - p.y) < 1.2) this.grab(p, li); return; }
        if (s) {
          let best = s.tiles[0], bd = 1e9;
          for (const tl of s.tiles) { const d = Math.hypot(tl.x + .5 - p.x, tl.y + .5 - p.y); if (d < bd) { bd = d; best = tl; } }
          p.ang = Math.atan2(best.y + .5 - p.y, best.x + .5 - p.x); p.target = s; p.moving = false; p.vx = p.vy = 0;
          if (p.brain) p.brain.arrive(s); else this.interact(p);
          return;
        }
        if (this.patroaNear(p) && !p.brain) { this.interact(p); return; }
      }
    }
    p.dashCd -= dt; p.dashT -= dt;
    if ((ctrl ? inp.dash : p.wantDash) && p.dashCd <= 0 && mag > .15) { p.dashT = .2; p.dashCd = .6; this.h.sfx('dash'); this.h.fx('dust', p.x, p.y, .1); }
    p.wantDash = false;
    const sp = WALK * (p.sp || 1) * (p.carry && p.carry.kind === 'slab' ? .82 : 1) * (p.dashT > 0 ? 2.35 : 1) * (this.combo >= 3 ? 1.1 : 1);
    // poças: a andar escorrega-se, a correr cai-se
    const wet = this.puddles.some(q => Math.hypot(q.x - p.x, q.y - p.y) < .48);
    if (wet && p.dashT > 0) return this.knock(p, mx * 5, my * 5, 'slip');
    const ac = 1 - Math.exp(-dt * (wet ? 2.2 : p.path ? 40 : 16));
    p.vx += (mx * sp - p.vx) * ac; p.vy += (my * sp - p.vy) * ac;
    p.px = p.x; p.py = p.y;
    const bt = this.belt[Math.floor(p.y)] && this.belt[Math.floor(p.y)][Math.floor(p.x)], bv = bt ? BELT_V * this.beltDir : 0;
    p.x += (p.vx + (bt ? bt[0] * bv : 0)) * dt; p.y += (p.vy + (bt ? bt[1] * bv : 0)) * dt;
    this.collide(p);
    p.moving = mag > .15;
    if (p.moving) {
      let d = Math.atan2(my, mx) - p.ang;
      while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      p.ang += d * Math.min(1, dt * 14);
    }
    p.target = this.findTarget(p);
  }

  // cair à água ou no vazio: perde-se o que se leva e volta-se à última beira segura
  lose(it) { if (it.kind === 'piece') { const o = this.order(it.orderId); if (o) o.toCut.push(it.def); } }
  fall(p) {
    if (p.fell > 0) return; p.fell = 1.5; p.stun = 1.5; p.work = null; p.path = null; p.pathAct = null; p.pathItem = null; p.dashT = 0;
    if (p.carry) { this.lose(p.carry); p.carry = null; }
    this.h.sfx('splash'); this.h.fx('splash', p.x, p.y, .1); if (p.brain) p.brain.reset(); this.say({ x: p.safe.x, y: p.safe.y, h: 1.2 }, 'op', 'b_fell');
  }
  collide(p) {
    const r = .3, bx = Math.floor(p.x), by = Math.floor(p.y);
    for (let ty = by - 1; ty <= by + 1; ty++) for (let tx = bx - 1; tx <= bx + 1; tx++) {
      if (ty >= 0 && ty < this.H && tx >= 0 && tx < this.W && (!this.solid[ty][tx] || this.void[ty][tx])) continue;
      const nx = clamp(p.x, tx, tx + 1), ny = clamp(p.y, ty, ty + 1), dx = p.x - nx, dy = p.y - ny, d2 = dx * dx + dy * dy;
      if (d2 >= r * r) continue;
      if (d2 > 1e-9) { const d = Math.sqrt(d2); p.x = nx + dx / d * r; p.y = ny + dy / d * r; }
      else { p.x = p.px; p.y = p.py; }
    }
    const fx = Math.floor(p.x), fy = Math.floor(p.y);
    if (this.hasVoid && fy >= 0 && fx >= 0 && fy < this.H && fx < this.W) { if (this.void[fy][fx]) return p.safe ? this.fall(p) : undefined; if (!this.solid[fy][fx]) p.safe = { x: fx + .5, y: fy + .5 }; }
    if (fy < 0 || fx < 0 || fy >= this.H || fx >= this.W || this.solid[fy][fx]) { const f = this.freeNear(p.x, p.y); p.x = f.x; p.y = f.y; p.path = null; }
  }

  free(x, y) { x = Math.floor(x); y = Math.floor(y); return y >= 0 && x >= 0 && y < this.H && x < this.W && !this.solid[y][x]; }
  freeNear(x, y) {
    let best = null, bd = 1e9;
    for (let ty = 0; ty < this.H; ty++) for (let tx = 0; tx < this.W; tx++) {
      if (this.solid[ty][tx]) continue;
      const d = Math.hypot(tx + .5 - x, ty + .5 - y); if (d < bd) { bd = d; best = { x: tx + .5, y: ty + .5 }; }
    }
    return best || { x, y };
  }
  separate() {
    for (let i = 0; i < this.players.length; i++) for (let j = i + 1; j < this.players.length; j++) {
      const a = this.players[i], b = this.players[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || .01;
      if (d >= .5 || a.ghost > 0 || b.ghost > 0) continue;
      const k = (.5 - d) / 2 / d; a.px = a.x; a.py = a.y; b.px = b.x; b.py = b.y;
      a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k; this.collide(a); this.collide(b);
    }
  }

  // Queda: larga o que leva e fica no chão um instante.
  knock(p, vx, vy, why) {
    if (p.stun > 0) return;
    p.stun = 1; p.vx = vx; p.vy = vy; p.dashT = 0; p.work = null; p.path = null; p.pathAct = null; p.pathItem = null;
    if (p.carry) { const c = p.carry; p.carry = null; this.fling(c, p.x, p.y, clamp(vx, -2, 2), clamp(vy, -2, 2), .35); }
    this.h.sfx('slip'); this.h.fx('star', p.x, p.y, 1.2);
    this.say(p, 'op', why === 'agv' ? 'b_agv' : 'b_slip');
  }

  // ---------- peças soltas e lançamentos ----------
  fling(it, x, y, vx, vy, T0, st = null) { this.loose.push({ it, x, y, h: 1.1, vx, vy, vh: (-1.1 + .5 * 14 * T0 * T0) / T0 + .4, fly: true, st, spin: 0, age: 0 }); }

  // Quem pode receber esta peça sem conversa: máquina certa livre, cavalete, bancada ou colega de mãos vazias.
  accepts(s, c) {
    if (s.type === 'table') return !s.item;
    if (c.kind !== 'piece') return false;
    if (s.type === 'rack') return s.present && !c.steps.length && this.rackSide(s, c.orderId, true) >= 0;
    const step = { polisher: 'polish', giro: 'giro', resm: 'glue', cnc: 'holes' }[s.type];
    return !!step && c.steps[0] === step && !s.item && !s.jam && (s.type !== 'polisher' || s.thick === c.thick);
  }
  tossAim(p) {
    if (!p.carry || p.carry.kind === 'slab') return null;
    const cx = Math.cos(p.ang), cy = Math.sin(p.ang); let best = null, bs = 0;
    const test = (x, y, o, w) => {
      const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy); if (d < .9 || d > 7) return;
      const dot = (dx * cx + dy * cy) / d; if (dot < .8) return;
      const sc = (dot - .7) * w - d * .02; if (sc > bs) { bs = sc; best = { x, y, ...o }; }
    };
    for (const s of this.stations) if (this.accepts(s, p.carry)) test(s.cx, s.cy, { st: s }, s.type === 'table' ? .8 : 1.25);
    for (const q of this.players) if (q !== p && !q.carry && q.stun <= 0) test(q.x, q.y, { pl: q }, 1);
    return best;
  }
  toss(p) {
    const c = p.carry; if (!c) return;
    if (c.kind === 'slab') { this.say(p, 'op', 'b_heavy'); return this.h.sfx('error'); }
    const a = this.tossAim(p);
    let tx = a ? a.x : p.x + Math.cos(p.ang) * 4, ty = a ? a.y : p.y + Math.sin(p.ang) * 4;
    tx = clamp(tx, 1.4, this.W - 1.4); ty = clamp(ty, 1.4, this.H - 1.4);
    if (a) { tx = a.x; ty = a.y; }
    const d = Math.hypot(tx - p.x, ty - p.y), T0 = .32 + d * .055;
    p.carry = null; p.toss = .3; this.fling(c, p.x, p.y, (tx - p.x) / T0, (ty - p.y) / T0, T0, a && a.st);
    const li = this.loose[this.loose.length - 1]; li.vh = (-1 + 7 * T0 * T0) / T0; li.by = p; this.h.sfx('throw');
  }
  grab(p, li) { this.loose = this.loose.filter(x => x !== li); p.carry = li.it; this.h.sfx('pick'); }
  looseNear(p, r) {
    let best = null, bd = r; const cx = Math.cos(p.ang), cy = Math.sin(p.ang);
    for (const li of this.loose) {
      if (li.fly) continue;
      const dx = li.x - p.x, dy = li.y - p.y, d = Math.hypot(dx, dy);
      if (d < bd && (d < .5 || (dx * cx + dy * cy) / d > .1)) { bd = d; best = li; }
    }
    return best;
  }
  insert(s, c) {
    s.item = c; if (s.type === 'table') return this.h.sfx('place');
    s.done = false; s.prog = 0; this.h.sfx('place');
    if (s.type === 'cnc') return;
    s.bad = s.type === 'polisher' && s.thick > c.thick;
    s.dur = s.type === 'polisher' ? T.polish : s.type === 'giro' ? T.giro : T.glue; s.running = true;
  }
  updateLoose(dt) {
    for (const li of [...this.loose]) {
      li.age += dt;
      if (li.fly) {
        li.x += li.vx * dt; li.y += li.vy * dt; li.vh -= 14 * dt; li.h += li.vh * dt; li.spin += dt * 9;
        const q = this.players.find(q => q !== li.by && !q.carry && !q.work && q.stun <= 0 && li.age > .15 && li.h < 1.7 && li.vh < 0 && Math.hypot(q.x - li.x, q.y - li.y) < .55);
        if (q && !li.st) { this.loose = this.loose.filter(x => x !== li); q.carry = li.it; this.h.sfx('catch'); this.h.float(q.x, q.y, 1.9, t('catchd'), 'good'); continue; }
        const lv = li.st ? .75 : .08;
        if (li.vh < 0 && li.h <= lv) {
          const s = li.st || this.stations.find(s => s.tiles.some(tl => tl.x === Math.floor(li.x) && tl.y === Math.floor(li.y)));
          if (s && this.accepts(s, li.it)) {
            this.loose = this.loose.filter(x => x !== li);
            if (s.type === 'rack') this.storeIt(li.it, s); else this.insert(s, li.it);
            if (li.by) { this.h.fx('star', s.cx, s.cy, 1); this.h.float(s.cx, s.cy, 1.5, t('nice'), 'good'); }
            continue;
          }
          if (this.void[Math.floor(li.y)]?.[Math.floor(li.x)]) { this.loose = this.loose.filter(x => x !== li); this.lose(li.it); this.h.sfx('splash'); this.h.fx('splash', li.x, li.y, .1); continue; }
          li.fly = false; li.h = 0; li.st = null; li.spin = Math.round(li.spin / Math.PI) * Math.PI;
          if (!this.free(li.x, li.y)) { const f = this.freeNear(li.x, li.y); li.x = f.x; li.y = f.y; }
          this.h.sfx('drop'); this.h.fx('dust', li.x, li.y, .1);
          const o = this.order(li.it.orderId);
          if (li.by && o && li.it.kind === 'piece' && !li.it.chip && CATS[o.cat].fragile && Math.random() < .3) { li.it.chip = true; this.say(li, 'op', 'b_chip'); this.h.sfx('crack'); }
        }
      } else {
        const b = this.belt[Math.floor(li.y)] && this.belt[Math.floor(li.y)][Math.floor(li.x)];
        if (b) {
          const nx = li.x + b[0] * BELT_V * this.beltDir * dt, ny = li.y + b[1] * BELT_V * this.beltDir * dt;
          if (this.free(nx, ny)) { li.x = nx; li.y = ny; }
          if (b[0]) li.y += (Math.floor(li.y) + .5 - li.y) * Math.min(1, dt * 5); else li.x += (Math.floor(li.x) + .5 - li.x) * Math.min(1, dt * 5);
        } else if (!this.free(li.x, li.y)) { const f = this.freeNear(li.x, li.y); li.x = f.x; li.y = f.y; }
      }
    }
  }

  // ---------- fábrica viva: portões, robô, poças, apagões, hora de ponta e reorganização ----------
  updateWorld(dt) {
    while (this.events.length && this.events[0].t <= this.time) { const e = this.events.shift(); this.trigger(e.k, e.v); }
    if (this.wx === 'storm' && (this.bolt -= dt) <= 0) { this.bolt = 5 + Math.random() * 8; this.h.event('bolt'); }
    if (this.rush > 0 && (this.rush -= dt) <= 0) this.h.event('rushEnd');
    if (this.shiftIn > 0 && (this.shiftIn -= dt) <= 0) this.doShift();
    for (const s of this.stations) if (s.mv && (s.mv.t += dt / SHIFT_T) >= 1) { s.mv = null; this.h.fx('dust', s.cx, s.cy, .1); this.h.sfx('thud'); }
    if (this.gates.length) {
      const c = this.time % (2 * this.ev.gate), a = c < this.ev.gate, left = this.ev.gate - (c % this.ev.gate);
      for (const g of this.gates) {
        const want = g.g === 0 ? a : !a; g.warn = left < 1.6;
        if (want !== g.open && (want || !this.players.some(p => Math.abs(p.x - g.x - .5) < .82 && Math.abs(p.y - g.y - .5) < .82))) {
          g.open = want; this.solid[g.y][g.x] = !want; if (g.g === 0) this.h.sfx('gate');
          for (const p of this.players) if (p.brain) p.path = null;
        }
        g.k += ((g.open ? 1 : 0) - g.k) * Math.min(1, dt * 7);
      }
    }
    if (this.agv) this.updateAgv(dt);
    this.puddles = this.puddles.filter(q => (q.life -= dt) > 0);
    if (this.ev.puddles && this.power && !this.frozen) for (const s of this.stations) if (s.type === 'saw' && s.running && !s.jam) {
      s.wet = (s.wet || 0) + dt;
      if (s.wet > 9) {
        s.wet = 0;
        const x = s.cx + (Math.random() - .5) * 2, y = s.cy + (Math.random() < .5 ? 1.2 : 1.7);
        if (this.free(x, y) && !this.belt[Math.floor(y)][Math.floor(x)] && this.puddles.length < 5) this.puddles.push({ x, y, life: this.wx === 'rain' || this.wx === 'storm' ? 19 : 13, max: this.wx === 'rain' || this.wx === 'storm' ? 19 : 13 });
      }
    }
    this.updateLoose(dt);
  }
  trigger(k, v) {
    if (k === 'sky') { this.wx = v; this.bolt = 4; return this.h.event('sky'); }
    if (k === 'zap') { this.h.event('bolt'); if (!this.power) return; k = 'blackout'; }
    if (k === 'blackout') {
      this.power = false; this.h.sfx('power'); this.h.event('blackout'); this.say(this.byType('panel'), 'op', 'b_dark');
    } else if (k === 'flip') { this.beltDir *= -1; this.h.event('flip'); this.h.sfx('gate');
    } else if (k === 'rush') { this.rush = 22; this.h.event('rush'); this.h.sfx('alarm'); }
    else if (k === 'shiftWarn') {
      // troca entre si estações com a mesma pegada
      const cls = [['saw', 'sawcnc', 'polisher', 'cnc'], ['giro', 'resm', 'bin', 'counter', 'panel']], r = this.rng, pairs = [];
      for (const c of cls) {
        const l = this.stations.filter(s => c.includes(s.type) && s.tw === (c === cls[0] ? 2 : 1) && s.th === 1).sort(() => r() - .5);
        if (l.length > 1) pairs.push([l[0], l[1]]);
        if (l.length > 3) pairs.push([l[2], l[3]]);
      }
      if (!pairs.length) return;
      this.pairs = pairs; for (const p of pairs) p[0].warn = p[1].warn = true;
      this.shiftIn = 4; this.h.event('shift'); this.h.sfx('alarm');
    }
  }
  doShift() {
    for (const [a, b] of this.pairs) {
      const A = { cx: a.cx, cy: a.cy, tiles: a.tiles };
      const go = (s, d) => { s.mv = { fx: s.cx, fy: s.cy, t: 0 }; s.cx = d.cx; s.cy = d.cy; s.tiles = d.tiles; s.a = { x: s.cx, y: s.cy, h: s.a.h }; s.warn = false; };
      const B = { cx: b.cx, cy: b.cy, tiles: b.tiles }; go(a, B); go(b, A);
    }
    for (const p of this.players) { if (p.pathAct) { p.path = null; p.pathAct = null; } if (p.work && p.work.st.type) p.work = null; if (p.brain) p.brain.reset(); }
    this.h.sfx('crane'); this.pairs = null;
  }
  updateAgv(dt) {
    const g = this.agv;
    if (g.wait > 0) { g.moving = false; if ((g.wait -= dt) > 0) return; const e = g.to ? g.b : g.a; g.path = this.bfs(Math.floor(g.x), Math.floor(g.y), (x, y) => x === e.x && y === e.y) || []; this.h.sfx('beep'); }
    const wp = g.path[0];
    if (!wp) { g.to = 1 - g.to; g.wait = 5; return; }
    const dx = wp.x - g.x, dy = wp.y - g.y, d = Math.hypot(dx, dy); g.moving = true;
    if (d < .06) g.path.shift(); else { g.x += dx / d * 2.7 * dt; g.y += dy / d * 2.7 * dt; g.ang = Math.atan2(dy, dx); }
    this.puddles = this.puddles.filter(q => Math.hypot(q.x - g.x, q.y - g.y) > .85);
    for (const p of this.players) if (p.stun <= 0 && Math.hypot(p.x - g.x, p.y - g.y) < .62) this.knock(p, Math.cos(g.ang) * 3 + (p.x - g.x) * 5, Math.sin(g.ang) * 3 + (p.y - g.y) * 5, 'agv');
  }

  findTarget(p) {
    let best = null, bs = .1;
    const cx = Math.cos(p.ang), cy = Math.sin(p.ang);
    for (const s of this.stations) {
      if (s.type === 'truck') continue;
      for (const tl of s.tiles) {
        const dx = tl.x + .5 - p.x, dy = tl.y + .5 - p.y, d = Math.hypot(dx, dy);
        if (d > 1.25) continue;
        const dot = (dx * cx + dy * cy) / d, sc = dot - d * .35;
        if (dot > .35 && sc > bs) { bs = sc; best = s; }
      }
    }
    return best;
  }

  clickAt(c) {
    const p = this.players[this.active];
    p.work = null;
    const sx = Math.floor(p.x), sy = Math.floor(p.y);
    if (c.station != null) {
      const s = this.stations[c.station];
      if (!s || s.type === 'truck') return;
      const path = this.bfs(sx, sy, (x, y) => s.tiles.some(tl => Math.abs(tl.x - x) + Math.abs(tl.y - y) === 1));
      if (path) { p.path = path; p.pathAct = s; }
    } else {
      const li = !p.carry && this.loose.find(q => !q.fly && Math.hypot(q.x - c.x, q.y - c.y) < .7);
      const tx = Math.floor(li ? li.x : c.x), ty = Math.floor(li ? li.y : c.y);
      if (tx < 0 || ty < 0 || tx >= this.W || ty >= this.H || this.solid[ty][tx]) return;
      p.path = this.bfs(sx, sy, (x, y) => x === tx && y === ty); p.pathAct = null; p.pathItem = li || null;
    }
  }

  startWork(p, s, dur, fn) { p.work = { st: s, prog: 0, dur, fn }; p.path = null; this.h.sfx('work'); }

  nextStep(it) { return it.kind === 'slab' ? t('step_saw') : t('step_' + (it.steps[0] || 'rack')); }

  // ---------- interação ----------
  patroaNear(p) { const pa = this.patroa; return pa && pa.state === 'wait' && Math.hypot(p.x - pa.x, p.y - pa.y) < 1.8 ? pa : null; }

  interact(p) {
    const s = p.target, c = p.carry, pa = this.patroaNear(p);
    if (pa) return this.startWork(p, pa, T.patroa, () => {
      if (this.patroa !== pa || pa.state !== 'wait') return;
      pa.state = 'out'; this.frozen = false;
      pa.path = this.bfs(Math.floor(pa.x), Math.floor(pa.y), (x, y) => x === this.door.x && y === this.door.y) || [];
      pa.path.push({ x: this.door.x + .5, y: this.door.y + 3 });   // sai pela porta por onde entrou
      this.say(pa, 'patroa', 'b_patroaGo'); this.h.sfx('good');
    });
    const H = this.h;
    if (!c) { const li = this.looseNear(p, s ? .75 : 1.15); if (li) return this.grab(p, li); }
    if (!s) {
      if (!c) return;
      const x = p.x + Math.cos(p.ang) * .6, y = p.y + Math.sin(p.ang) * .6, ok = this.free(x, y);
      p.carry = null; this.loose.push({ it: c, x: ok ? x : p.x, y: ok ? y : p.y, h: 0, vx: 0, vy: 0, vh: 0, fly: false, st: null, spin: 0, age: 0 });
      return H.sfx('place');
    }
    if (s.mv) return;
    if (s.jam) return this.startWork(p, s, T.fix, () => { s.jam = false; s.heat = 0; H.sfx('good'); H.fx('spark', s.cx, s.cy, .9); });
    if (!c && s.running && !s.out) return this.boost(p, s);
    switch (s.type) {
      case 'panel':
        if (this.power) { this.say(s, 'op', 'b_powerOk'); return; }
        return this.startWork(p, s, T.panel, () => { this.power = true; this.h.sfx('powerOn'); this.h.event('powerOn'); H.fx('spark', s.cx, s.cy, 1); });

      case 'shelf':
        if (c) { if (c.kind === 'slab') { p.carry = null; H.sfx('place'); } else { this.say(s, 'op', 'b_hands'); H.sfx('error'); } return; }
        return this.startWork(p, s, T.shelf, () => { p.carry = { kind: 'slab', uid: UID++, brand: s.brand, thick: s.thick, mat: null }; H.sfx('pick'); });

      case 'table':
        if (c || s.item) { p.carry = s.item; s.item = c; H.sfx(c ? 'place' : 'pick'); }
        return;

      case 'bin':
        if (!c) return;
        if (c.kind === 'piece') { const o = this.order(c.orderId); if (o) o.toCut.push(c.def); }
        p.carry = null; H.sfx('trash'); H.fx('dust', s.cx, s.cy, .6);
        return;

      case 'saw': case 'sawcnc': {
        if (c) {
          if (c.kind !== 'slab') { this.say(s, 'op', 'b_notHere', this.nextStep(c)); return H.sfx('error'); }
          if (s.slab || s.out) { this.say(s, 'op', 'b_busy'); return H.sfx('error'); }
          const cer = BRANDS[c.brand].cat === 'ceramic';
          if ((s.type === 'sawcnc') !== cer) { this.say(s, 'op', cer ? 'b_noCer' : 'b_onlyCer'); return H.sfx('error'); }
          const cand = this.orders.filter(o => !o.onSaw && o.toCut.length && o.brand === c.brand);
          const o = cand.find(o => o.thick === c.thick);
          if (!o) { if (cand.length) this.say(s, 'op', 'b_wrongThick', cand[0].thick); else this.say(s, 'op', 'b_noOrder'); return H.sfx('error'); }
          c.mat = o.mat; s.slab = c; s.orderId = o.id; o.onSaw = true; p.carry = null;
          H.sfx('place'); this.startPass(s);
        } else if (s.out) {
          p.carry = s.out; s.out = null; H.sfx('pick');
          const o = this.order(s.orderId);
          if (o && o.toCut.length) this.startPass(s);
          else { s.slab = null; s.orderId = 0; if (o) o.onSaw = false; }
        }
        return;
      }

      case 'polisher': case 'giro': case 'resm': case 'cnc': {
        const step = { polisher: 'polish', giro: 'giro', resm: 'glue', cnc: 'holes' }[s.type];
        const who = s.type === 'giro' ? 'giro' : s.type === 'resm' ? 'resm' : 'op';
        if (c) {
          if (c.kind === 'slab') { this.say(s, who, 'b_cutFirst'); return H.sfx('error'); }
          if (c.steps[0] !== step) {
            if (s.type === 'giro') this.say(s, 'giro', 'b_giroNo'); else if (s.type === 'resm') this.say(s, 'resm', 'b_resmNo');
            else this.say(s, 'op', 'b_notHere', this.nextStep(c));
            return H.sfx('error');
          }
          if (s.item) { this.say(s, who, 'b_busy'); return H.sfx('error'); }
          if (s.type === 'polisher' && s.thick < c.thick) { this.say(s, 'op', 'b_tooThin', c.thick); return H.sfx('alert'); }
          p.carry = null; this.insert(s, c);
          if (s.type === 'cnc' && !p.brain) H.openCnc(s);
        } else if (s.type === 'cnc' && s.item && !s.running && !s.done) { if (!p.brain) H.openCnc(s);
        } else if (s.item && !s.running) {
          p.carry = s.item; s.item = null; s.done = false; s.prog = 0; s.wait = 0; H.sfx('pick');
        }
        return;
      }

      case 'rack': {
        if (!s.present) { this.say(s, 'op', 'b_noRack'); return H.sfx('error'); }
        if (!c) return;
        if (c.kind === 'slab') { this.say(s, 'op', 'b_cutFirst'); return H.sfx('error'); }
        if (c.steps.length) { this.say(s, 'op', 'b_missing', this.nextStep(c)); return H.sfx('error'); }
        if (this.rackSide(s, c.orderId) < 0) return H.sfx('error');
        return this.startWork(p, s, T.rack, () => this.store(p, s));
      }

      case 'forklift': {
        const r = this.racks.find(r => r.present && r.sides[0] && r.sides[1] && r.sides[0].done && r.sides[1].done);
        if (!r) { this.say(s, 'op', 'b_needFull'); return H.sfx('error'); }
        if (this.truck.away) { this.say(s, 'op', 'b_noTruck'); return H.sfx('error'); }
        return this.startWork(p, s, T.fork, () => this.ship(r, s));
      }

      case 'counter':
        if (!this.racks.some(r => !r.present)) { this.say(s, 'op', 'b_racksOk'); return; }
        return this.startWork(p, s, T.counter, () => { for (const r of this.racks) r.present = true; this.say(s, 'op', 'b_racksNew'); H.sfx('good'); });
    }
  }

  // Turbo: dar gás à máquina (ou ao colega) em vez de ficar a olhar.
  boost(p, s) {
    if (!this.power && MACHINES.has(s.type)) { this.say(s, 'op', 'b_dark'); return this.h.sfx('error'); }
    if (this.frozen) return; this.worked(p);
    const mc = MACHINES.has(s.type);
    if (!mc && s.heat > .8) { this.say(s, s.type, s.type === 'giro' ? 'b_giroRush' : 'b_resmRush'); return this.h.sfx('error'); }
    s.prog = Math.min(.999, s.prog + BOOST.prog); s.heat += BOOST.heat * this.P.heat; s.puff = .25; p.toss = .2; this.h.sfx('boost'); this.h.fx(mc ? 'spark' : 'star', s.cx, s.cy, .8);
    if (mc && s.heat >= 1) { s.jam = true; s.heat = 1; this.h.sfx('jam'); this.h.fx('smoke', s.cx, s.cy, .9); this.say(s, 'op', 'b_jam'); }
  }

  // Barra do telemóvel: ajusta as máquinas de longe. As estantes mudam todas ao mesmo tempo.
  tune(k) {
    const L = this.stations.filter(s => s.type === k), s = L[0]; if (!s) return;
    if (k !== 'shelf') { if (s.running && (k === 'polisher' || k === 'cnc')) return this.h.sfx('error'); return this.adjustStation(s); }
    const v = THICKS[(THICKS.indexOf(s.thick) + 1) % 3]; for (const q of L) q.thick = v; this.h.sfx('tick');
  }

  adjustStation(s) {
    if (!s) return;
    if (s.type === 'shelf' || (s.type === 'polisher' && !s.running)) { s.thick = THICKS[(THICKS.indexOf(s.thick) + 1) % 3]; this.h.sfx('tick'); }
    else if (s.type === 'saw' || s.type === 'sawcnc') { s.speed = (s.speed + 1) % 3; this.h.sfx('tick'); }
    else if (s.type === 'cnc' && !s.running) this.h.openCnc(s);
  }

  // Lado do cavalete onde a obra entra: o que já a tem, senão o lado vazio. -1 se não der.
  rackSide(s, orderId, quiet) {
    for (const r of this.racks) {
      const i = r.sides.findIndex(sd => sd && sd.orderId === orderId);
      if (i >= 0) { if (r === s) return i; if (!quiet) this.say(s, 'op', 'b_otherRack', r.letter); return -1; }
    }
    const i = s.sides.findIndex(sd => !sd);
    if (i < 0 && !quiet) this.say(s, 'op', 'b_rackFull');
    return i;
  }

  store(p, s) {
    const c = p.carry;
    if (!c || c.kind !== 'piece' || !s.present || this.rackSide(s, c.orderId) < 0) return;
    p.carry = null; this.storeIt(c, s);
  }
  storeIt(c, s) {
    const i = this.rackSide(s, c.orderId), o = this.order(c.orderId);
    if (i < 0 || !o) return;
    const sd = s.sides[i] || (s.sides[i] = { orderId: o.id, count: 0, total: o.nPieces, done: false, tip: 0, mat: o.mat });
    sd.count++; o.stored++; (o.doneDefs = o.doneDefs || []).push(c.def); if (c.chip) o.chips++; if (c.grave) o.graves++;
    this.h.sfx('place'); s.puff = .25;
    if (o.stored >= o.nPieces) this.complete(o, s, sd);
  }

  complete(o, s, sd) {
    const late = o.tLeft < 0;
    const M = { tol: { late: .8, chip: 1, grave: .5 }, norm: { late: .5, chip: .7, grave: 0 }, dem: { late: .25, chip: 0, grave: 0 } }[o.client];
    let m = 1;
    if (late) m *= M.late; if (o.chips) m *= M.chip; if (o.graves) m *= M.grave;
    // entregar pela ordem da fila faz crescer o combo; furar a fila ou falhar corta-o
    const first = this.orders[0] === o;
    if (m >= 1 && first) this.combo = Math.min(5, this.combo + 1); else this.combo = m >= 1 ? Math.min(this.combo, 1) : 0;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    const rush = this.rush > 0 ? 1.5 : 1, extra = Math.round(o.points * m * (rush - 1) + (this.combo > 1 ? o.points * .1 * (this.combo - 1) : 0));
    this.score += Math.round(o.points * m) + extra; this.bonus += extra; this.delivered++;
    if (this.combo > 1) { this.h.float(s.cx, s.cy, 2.2, 'COMBO ×' + this.combo, 'tip'); this.h.sfx('combo'); }
    for (const p of this.players) if (m >= 1) p.cheer = 1.4; else p.sad = 1.4;
    sd.done = true;
    sd.tip = (m === 1 && !late) ? Math.round(o.points * .3 * rush * clamp(o.tLeft / o.tTotal * 2.5, .3, 1)) : 0;
    this.orders = this.orders.filter(x => x !== o);
    this.h.float(s.cx, s.cy, 1.5, '+' + (Math.round(o.points * m) + extra), m >= 1 ? 'good' : m > 0 ? 'meh' : 'bad');
    if (m >= 1) {
      this.say(s, 'cli', 'b_cliGood'); this.h.sfx('good'); this.h.fx('coin', s.cx, s.cy, 1);
      if (this.patroa && this.patroa.state === 'out') this.say(this.patroa, 'patroa', 'b_patroaPraise');
    }
    else if (m > 0) { this.say(s, 'cli', 'b_cliOk'); this.h.sfx('meh'); }
    else {
      this.say(s, 'cli', 'b_cliBad'); this.h.sfx('bad');
      const b = this.byType('counter'); if (b) this.say(b, 'patroa', 'b_patroaAngry');
    }
  }

  ship(r, s) {
    if (!r.present || this.truck.away) return;
    let tip = 0; for (const sd of r.sides) tip += sd.tip;
    this.tips += tip;
    r.present = false; r.sides = [null, null]; this.shipped = true;
    this.truck.away = true; this.truck.t = 0; this.truck.dur = VAN_T[this.wx];
    const tr = this.byType('truck');
    this.say(s, 'op', this.truck.dur > 5 ? 'b_traffic' : 'b_shipped'); this.h.sfx('horn'); this.h.sfx('coin'); this.h.fx('coin', tr.cx - .5, tr.cy, 1.2);
    if (tip) this.h.float(tr.cx - .5, tr.cy, 1.6, '+' + tip + ' 💰', 'tip');
  }

  // ---------- estações ----------
  sawTime(s) { return (s.type === 'sawcnc' ? T.sawcnc : T.saw)[s.speed]; }
  startPass(s) { s.running = true; s.prog = 0; s.passMax = s.speed; }

  updateStation(s, dt) {
    if (s.type === 'resm' && s.item && s.done) { s.wait += dt; if (s.wait > 9) { s.wait = -6; this.say(s, 'resm', 'b_resmWait'); } }
    s.puff -= dt; if (!s.jam) s.heat = Math.max(0, s.heat - BOOST.cool * dt);
    if (!s.running || s.jam || s.mv || (!this.power && MACHINES.has(s.type))) return;
    if (s.type === 'saw' || s.type === 'sawcnc') { s.passMax = Math.max(s.passMax, s.speed); s.prog += dt / this.sawTime(s); }
    else s.prog += dt / s.dur;
    if (s.prog < 1) return;
    s.running = false; s.prog = 0;
    const H = this.h;
    if (s.type === 'saw' || s.type === 'sawcnc') {
      const o = this.order(s.orderId);
      if (!o) { s.slab = null; return; }
      const C = CATS[o.cat], d = s.passMax - C.speed;
      let brk = C.brk, chip = C.chip;
      if (d > 0) { brk = brk * Math.pow(C.fragile ? 5 : 2.5, d) + (C.fragile ? .08 : .02) * d; chip *= 2; }
      else if (d < 0) { brk *= .4; chip *= .5; }
      if (Math.random() < brk) {
        H.sfx('crack'); H.flash(); H.fx('break', s.cx, s.cy, .7); this.say(s, 'op', 'b_broke'); for (const p of this.players) p.sad = 1.2;
        const rs = this.byType('resm'), gi = this.byType('giro');
        if (rs && Math.random() < .6) this.say(rs, 'resm', 'b_resmBroke'); else if (gi) this.say(gi, 'giro', 'b_giroCalm');
        return this.startPass(s);
      }
      const def = o.toCut.shift();
      s.out = { kind: 'piece', uid: UID++, type: def.type, def, orderId: o.id, steps: [...def.steps], thick: def.thick, mat: o.mat, holesReq: def.holes, holesDone: [], chip: Math.random() < chip, grave: false };
      if (s.out.chip) this.say(s, 'op', 'b_chip');
      return H.sfx('ding');
    }
    const it = s.item;
    if (s.type === 'cnc') {
      const sel = [...s.opts];
      it.holesDone = [...new Set([...it.holesDone, ...sel])];
      if (sel.some(x => !it.holesReq.includes(x))) { it.grave = true; this.say(s, 'op', 'b_extraHoles'); H.sfx('bad'); }
      if (it.holesReq.some(x => !it.holesDone.includes(x))) { this.say(s, 'op', 'b_missingHoles'); return H.sfx('alert'); }
      it.steps.shift(); s.done = true; return H.sfx('ding');
    }
    it.steps.shift(); s.done = true; s.wait = 0; H.sfx('ding');
    if (s.type === 'polisher' && s.bad) { it.chip = true; this.say(s, 'op', 'b_polishBad'); H.sfx('alert'); }
    if (s.type === 'giro') this.say(s, 'giro', 'b_giroDone');
    if (s.type === 'resm') this.say(s, 'resm', 'b_resmDone');
  }

  cncToggle(s, id) { if (s.running) return; s.opts.has(id) ? s.opts.delete(id) : s.opts.add(id); this.h.sfx('tick'); }
  cncStart(s, by) {
    if (!s.item || s.running || s.done) return false;
    if (!s.opts.size) { this.say(s, 'op', 'b_noOpts'); this.h.sfx('error'); return false; }
    let n = 0; for (const id of s.opts) n += s.item.def.holeN[id] || 1;
    s.dur = T.cncBase + T.cncHole * n; s.running = true; s.prog = 0; this.h.sfx('work'); if (!by) this.worked(this.players[this.active]);
    return true;
  }

  // O cliente desistiu: tudo o que era desta obra sai da fábrica.
  cancel(o) {
    this.orders = this.orders.filter(x => x !== o); this.cancelled++; this.combo = 0;
    const mine = it => it && it.orderId === o.id;
    this.loose = this.loose.filter(li => { if (mine(li.it)) this.h.fx('dust', li.x, li.y, .4); return !mine(li.it); });
    for (const p of this.players) if (mine(p.carry)) { p.carry = null; this.h.fx('dust', p.x, p.y, 1); }
    for (const s of this.stations) {
      if (s.orderId === o.id) { s.slab = null; s.out = null; s.orderId = 0; s.running = false; s.prog = 0; this.h.fx('dust', s.cx, s.cy, .7); }
      if (mine(s.item)) { s.item = null; s.running = false; s.done = false; s.prog = 0; this.h.fx('dust', s.cx, s.cy, .7); }
      if (s.type === 'rack') s.sides = s.sides.map(sd => sd && sd.orderId === o.id && !sd.done ? null : sd);
    }
    this.h.sfx('bad');
    const b = this.byType('counter'); if (b) this.say(b, 'patroa', 'b_patroaAngry');
  }

  // ---------- Patroa ----------
  // Sai do escritório, vai até ao jogador mais próximo e pára a produção até ser atendida (ação junto dela).
  updatePatroa(dt) {
    let pa = this.patroa;
    if (!pa) {
      if (!this.patroaTimes.length || this.patroaTimes[0] > this.time) return;
      this.patroaTimes.shift();
      pa = this.patroa = { x: this.door.x + .5, y: this.door.y + 2.7, ang: -Math.PI / 2, path: [{ x: this.door.x + .5, y: this.door.y + .5 }], state: 'enter', h: 1.9, rep: 0, moving: false };
      if (this.players.some(q => !q.brain)) { this.scene = SCENE.len; pa.e = 0; for (const q of this.players) q.moving = false; this.h.event('patroaIn'); }
      else { this.say(pa, 'patroa', 'b_patroaStop'); this.h.sfx('patroa'); }
    }
    // cena da chegada: cada marca de tempo dispara o seu som e efeito
    if (pa.state === 'enter' && this.scene > 0) {
      const was = pa.e, at = t => was < t && pa.e >= t; pa.e = SCENE.len - this.scene;
      if (SCENE.knocks.some(at)) this.h.event('knock'); if (at(SCENE.bang)) { pa.shown = true; this.h.event('patroa'); } if (at(SCENE.stop)) this.say(pa, 'patroa', 'b_patroaStop');
      if (pa.e < SCENE.walk) { pa.moving = false; return; }
    }
    if (pa.state === 'enter' && !(this.scene > 0)) { if (pa.e >= 0) { if (!pa.shown) this.h.event('patroa'); if (pa.e < SCENE.stop) this.say(pa, 'patroa', 'b_patroaStop'); } pa.state = 'in'; pa.y = Math.min(pa.y, this.door.y + .5); pa.path = []; }
    if (pa.state === 'in') {
      let p = this.players[0], bd = 1e9;
      for (const q of this.players) { if (q.brain && this.players.some(r => !r.brain)) continue; const d = Math.hypot(q.x - pa.x, q.y - pa.y); if (d < bd) { bd = d; p = q; } }
      if (bd < 1.25) { pa.state = 'wait'; pa.path = []; pa.ang = Math.atan2(p.y - pa.y, p.x - pa.x); this.frozen = true; }
      else if ((pa.rep -= dt) <= 0) {
        pa.rep = .4;
        const tx = Math.floor(p.x), ty = Math.floor(p.y);
        pa.path = this.bfs(Math.floor(pa.x), Math.floor(pa.y), (x, y) => x === tx && y === ty) || [];
      }
    }
    pa.moving = pa.path.length > 0;
    if (pa.moving) {
      const wp = pa.path[0], dx = wp.x - pa.x, dy = wp.y - pa.y, d = Math.hypot(dx, dy);
      if (d < .1) pa.path.shift(); else { const v = pa.state === 'enter' ? 1.2 : 3.3; pa.x += dx / d * v * dt; pa.y += dy / d * v * dt; pa.ang = Math.atan2(dy, dx); }
    } else if (pa.state === 'out') this.patroa = null;
  }
}
// Turno sorteado entre os verificados deste nível e modo.
export function pickSeed(w, l, mode, diff = 1) { const g = GOALS?.[diff]?.[mode]?.[w - 1]?.[l - 1]; return g ? g[1][Math.floor(Math.random() * g[1].length)] : (Date.now() & 0x7fffffff) || 1; }
