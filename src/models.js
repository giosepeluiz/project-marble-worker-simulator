// Máquinas, pedra e mobiliário. Procedural e original: volumes arredondados, silhueta única por estação e peças separadas para se mexerem.
import * as THREE from 'three';
import { BRANDS, CATS, MATERIALS } from './data.js';
import { mulberry32 } from './orders.js';
import { box, cyl, sph, cap, tor, lathe, tube, rot, scl, grp, at, bake, glow, fx, mat } from './kit.js';
import { makeChar } from './chars.js';

export const C = {
  steel: '#aeb8c4', dark: '#262a31', wood: '#C79A5B', woodL: '#e9c48b', orange: '#E2672A', blue: '#2F6FBE', teal: '#22A592',
  purple: '#8456DB', yellow: '#F2BC2B', white: '#F4F0E7', red: '#e04b3a', rubber: '#2b2e35', green: '#4caf50',
};
const ST = { r: .32, m: .75 }, PT = { r: .38, m: .1 }, RB = { r: .92 };   // aço, tinta de máquina, borracha

// ---------- pedra: código visual por categoria ----------
const texCache = new Map();
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
function stoneTex(m) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 512;
  const g = cv.getContext('2d'), r = mulberry32(hash(m.brand + m.name)), S = 512;
  g.fillStyle = m.c; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 40; i++) { const x = r() * S, y = r() * S, R = 50 + r() * 130, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, i % 2 ? 'rgba(255,255,255,.10)' : 'rgba(0,0,0,.08)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, S, S); }
  const dots = (n, sz, cols) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; g.globalAlpha = .3 + r() * .55; g.beginPath(); g.ellipse(r() * S, r() * S, sz * (.4 + r()), sz * (.3 + r() * .7), r() * 3, 0, 7); g.fill(); } g.globalAlpha = 1; };
  const veins = (n, lw, a) => {
    g.strokeStyle = m.v; g.lineCap = g.lineJoin = 'round';
    for (let i = 0; i < n; i++) {
      const pts = []; let x = r() * S * 1.4 - S * .2, y = -20, dx = (r() - .35) * 2.2;
      while (y < S + 20) { pts.push([x, y]); dx += (r() - .5) * 1.5; dx = Math.max(-2.2, Math.min(2.2, dx)); x += dx * 16; y += 16 + r() * 18; }
      const w = lw * (.5 + r());
      for (const [k, al] of [[7, .10], [3.2, .2], [1, 1]]) { g.lineWidth = w * k; g.globalAlpha = a * al; g.beginPath(); g.moveTo(...pts[0]); for (let j = 1; j < pts.length - 1; j++) g.quadraticCurveTo(pts[j][0], pts[j][1], (pts[j][0] + pts[j + 1][0]) / 2, (pts[j][1] + pts[j + 1][1]) / 2); g.stroke(); }
      if (r() < .6) { const j = 3 + Math.floor(r() * 8); if (pts[j]) { g.lineWidth = w * .6; g.globalAlpha = a * .7; g.beginPath(); g.moveTo(...pts[j]); g.quadraticCurveTo(pts[j][0] + 60 * (r() - .5), pts[j][1] + 50, pts[j][0] + 170 * (r() - .5), pts[j][1] + 120); g.stroke(); } }
    }
    g.globalAlpha = 1;
  };
  if (m.cat === 'ceramic') veins(3, 5, .5);
  else if (m.cat === 'quartz') dots(1100, 3.4, [m.v]);
  else if (m.cat === 'granite') dots(2600, 7, [m.v, '#17181b', '#f1efe9']);
  else if (m.cat === 'marble') veins(8, 3.2, .85);
  else { dots(1200, 3.4, [m.v]); veins(4, 5, .7); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; return tex;
}
export function stoneMat(m, polished = false) {
  const key = m.brand + m.name + (polished ? '*' : ''); if (texCache.has(key)) return texCache.get(key);
  const o = texCache.get(m.brand + m.name + (polished ? '' : '*'));
  const mm = new THREE.MeshStandardMaterial({ map: o ? o.map : stoneTex(m), roughness: polished ? .07 : Math.max(.3, CATS[m.cat].rough), metalness: polished ? .12 : 0, envMapIntensity: polished ? 1.7 : 1 });
  texCache.set(key, mm); return mm;
}

// ---------- chapas e peças ----------
const DIM = { TAMPO: [.95, .5], ILHA: [.8, .6], FORRA: [.95, .22], RT: [.95, .11], PARAPEITO: [.8, .17], ILHARGA: [.34, .6], CASCATA: [.4, .62], FRENTES: [.62, .15], PENINSULA: [.7, .45] };
const EDGE = { TAMPO: '#ffffff', ILHA: '#ffd166', FORRA: '#3fae6a', RT: '#3f7fd1', PARAPEITO: '#f2762e', ILHARGA: '#8a5bd6', CASCATA: '#d0668f', FRENTES: '#e04b3a', PENINSULA: '#1fae9b' };
export function itemMesh(it) {
  const g = new THREE.Group(), th = .035 + it.thick * .032;
  if (it.kind === 'slab') {
    const m = it.mat || { brand: it.brand, name: '#' + it.brand, cat: BRANDS[it.brand].cat, c: '#e6e1d6', v: BRANDS[it.brand].color };
    g.add(box(1.32, th, .8, 0, 0, 0, 0, { mat: stoneMat(m), rad: .014 }), box(1.36, .022, .84, BRANDS[it.brand].color, 0, -th / 2, 0, { rad: 0, r: .5 }));
    g.add(rot(box(.2, .006, .14, '#ffffff', .46, th / 2, .24, { rad: 0 }), 0, .1, 0), rot(box(.2, .007, .04, BRANDS[it.brand].color, .46, th / 2 + .001, .2, { rad: 0 }), 0, .1, 0));
    return g;
  }
  const [w, d] = DIM[it.type] || DIM.TAMPO, pol = it.def && it.def.steps.includes('polish') && !it.steps.includes('polish');
  g.add(box(w, th, d, 0, 0, 0, 0, { mat: stoneMat(it.mat, pol), rad: .014 }), box(w + .055, .024, d + .055, EDGE[it.type] || '#fff', 0, -th / 2, 0, { rad: 0, r: .5 }));
  it.holesDone.forEach((h, i) => { const x = -w / 2 + .15 + i * .15, big = h === 'bp' || h === 'bn'; g.add(big ? box(.17, th + .012, Math.min(.2, d * .6), '#15161a', x, 0, 0, { rad: 0 }) : cyl(.035, .035, th + .012, '#15161a', x, 0, 0)); if (h === 'bp') g.add(box(.2, th + .008, Math.min(.23, d * .68), '#dfe7ee', x, -.001, 0, { rad: 0, r: .1, m: .6 })); });
  if (it.def && it.def.steps.includes('glue') && !it.steps.includes('glue')) g.add(box(w, th + .012, .03, '#ffc94a', 0, 0, d / 2 - .03, { rad: 0, r: .25, m: .4 }));
  if (it.chip) g.add(rot(box(.1, th + .02, .1, '#ffffff', w / 2 - .03, 0, d / 2 - .03, { rad: 0 }), 0, .7, 0));
  if (it.grave) g.add(rot(box(w * .8, th + .02, .035, C.red, 0, 0, 0, { rad: 0 }), 0, .4, 0));
  return g;
}

// ---------- pormenores reutilizáveis ----------
const stripe = (w, y, z, x = 0) => { const g = []; const n = Math.max(2, Math.round(w / .1)); for (let i = 0; i < n; i++) g.push(box(w / n + .002, .07, .02, i % 2 ? C.dark : C.yellow, x - w / 2 + (i + .5) * w / n, y, z, { rad: 0, r: .5 })); return g; };
const feet = (L, d) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => cyl(.05, .06, .08, C.dark, a * (L / 2 - .12), .04, b * (d / 2 - .1), RB));
const bolts = (L, y, z) => [-1, 1].map(k => rot(cyl(.018, .018, .02, C.steel, k * (L / 2 - .1), y, z, ST), Math.PI / 2));
const body = (L, col) => [...feet(L, .94), box(L - .06, .36, .9, col, 0, .25, 0, { ...PT, rad: .08, seg: 3 }), box(L - .12, .06, .02, C.dark, 0, .15, .45, { rad: 0 }), box(L - .02, .05, .94, C.steel, 0, .43, 0, ST), ...bolts(L, .34, .455)];
function tower(u, x, z, y = 0) {
  u.lamp = glow('#ffb020', .3); const g = grp(cyl(.018, .018, .3, C.steel, 0, .15, 0, ST), cyl(.04, .04, .02, C.dark, 0, .3, 0), cyl(.036, .036, .09, '#fff', 0, .355, 0, { mat: u.lamp }), cyl(.04, .02, .02, C.dark, 0, .41, 0)); return at(g, x, y, z);
}
const screen = (u, w, h, x, y, z, ry = 0, col = '#39e6c8') => { u.scr = glow(col, 1.3); return at(grp(box(w + .05, h + .05, .05, C.dark, 0, 0, 0), box(w, h, .012, '#fff', 0, 0, .026, { mat: u.scr, rad: 0 }), box(w * .7, .012, .014, C.dark, -.01, h * .2, .028, { rad: 0 }), box(w * .5, .012, .014, C.dark, -.03, 0, .028, { rad: 0 })), x, y, z).rotateY(ry).rotateX(-.35); };
const hose = (pts, col = '#1c1f25') => tube(pts, .022, col, { r: .7 });
const wheel = (x, y, z, r = .14, w = .1) => grp(rot(cyl(r, r, w, '#1f2126', x, y, z, RB), 0, 0, Math.PI / 2), rot(cyl(r * .5, r * .5, w + .015, C.steel, x, y, z, ST), 0, 0, Math.PI / 2));

// ---------- estações ----------
// Cada construtor devolve um grupo centrado na estação; userData guarda as partes animadas.
export function buildStation(s) {
  const g = new THREE.Group(), u = { dyn: new THREE.Group(), top: .5 }, L = s.tw, k = new THREE.Group();
  g.add(k, u.dyn);
  switch (s.type) {
    case 'shelf': {
      const fr = '#3f5570', cols = MATERIALS.filter(m => m.brand === s.brand), bc = BRANDS[s.brand].color;
      k.add(box(.94, .12, .88, C.dark, 0, .07, 0, RB), box(.94, .08, .88, fr, 0, .15, 0, PT));
      for (const x of [-.43, .43]) k.add(box(.06, 1.2, .07, fr, x, .72, -.38, PT), box(.06, .95, .07, fr, x, .6, .36, PT), rot(box(.05, .06, .8, fr, x, 1.16, -.02, PT), .32));
      k.add(box(.9, .06, .06, fr, 0, 1.28, -.38, PT), box(.9, .05, .05, fr, 0, .75, -.4, PT));
      [-.29, -.17, -.05, .07, .19, .31].forEach((x, i) => k.add(rot(box(.055, .8, .66, cols[i % cols.length].c, x, .6, -.02, { r: .3, rad: .008 }), 0, 0, .06), rot(box(.057, .05, .665, bc, x - .022, .98, -.02, { rad: 0 }), 0, 0, .06)));
      k.add(box(.96, .22, .06, bc, 0, .28, .44, { ...PT, rad: .03 }), box(.6, .1, .02, '#fff', 0, .28, .475, { rad: .01 }), box(.4, .025, .02, bc, 0, .28, .482, { rad: 0 }));
      break;
    }
    case 'saw': case 'sawcnc': {
      const cnc = s.type === 'sawcnc', col = cnc ? C.blue : C.orange;
      k.add(...body(L, col), box(L - .22, .05, .7, C.rubber, 0, .475, 0, RB), ...stripe(L - .3, .27, .457));
      for (let i = 0; i < 7; i++) k.add(box(.03, .015, .66, '#4a4e58', -(L / 2) + .25 + i * (L - .5) / 6, .505, 0, { rad: 0 }));
      const arm = new THREE.Group(), hold = at(new THREE.Group(), 0, .76, .1), blade = new THREE.Group();
      hold.rotation.x = Math.PI / 2;
      blade.add(cyl(.225, .225, .022, '#eef3f7', 0, 0, 0, { m: .9, r: .18, seg: 32 }), cyl(.07, .07, .05, C.dark, 0, 0, 0)); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; blade.add(rot(box(.04, .024, .03, '#c9d2da', Math.cos(a) * .225, 0, Math.sin(a) * .225, { rad: 0, m: .8, r: .3 }), 0, -a, 0)); }
      hold.add(blade);
      if (cnc) { arm.add(box(.13, .96, .13, C.steel, 0, .92, -.43, ST), box(.13, .96, .13, C.steel, 0, .92, .43, ST), box(.24, .2, 1.02, col, 0, 1.42, 0, { ...PT, rad: .07 }), box(.26, .05, .6, '#ffffff', 0, 1.5, 0, PT), box(.24, .42, .24, C.dark, 0, 1.14, .1, PT)); arm.add(rot(scl(cyl(.27, .27, .1, col, 0, .84, .1, { ...PT, arc: 3 }), 1, 1, .7), Math.PI / 2)); }
      else { k.add(box(L - .3, .1, .12, C.steel, 0, 1.36, -.4, ST), box(.14, .95, .14, C.dark, -(L / 2 - .16), .9, -.4, PT), box(.14, .95, .14, C.dark, L / 2 - .16, .9, -.4, PT)); arm.add(box(.26, .22, .3, C.dark, 0, 1.36, -.36, PT), box(.24, .2, .6, col, 0, 1.38, -.02, { ...PT, rad: .08 }), box(.26, .36, .24, col, 0, 1.12, .12, { ...PT, rad: .08 }), rot(cyl(.09, .09, .22, C.dark, .2, 1.14, .1), 0, 0, Math.PI / 2), hose([[-.1, 1.4, -.1], [-.24, 1.3, .05], [-.16, .98, .12]], '#2c8fd6')); arm.add(rot(scl(tor(.24, .05, col, 0, .78, .1, { arc: Math.PI, ...PT }), 1, 1, 1), 0, 0, 0)); }
      arm.add(hold); g.add(arm); k.add(tower(u, L / 2 - .12, -.38, .45));
      if (cnc) k.add(box(.08, .5, .08, C.steel, L / 2 + .02 - .16, .7, .36, ST), screen(u, .22, .16, L / 2 - .14, 1.0, .38, -.2));
      Object.assign(u, { arm, blade, hold, x0: -(L / 2 - .36), x1: L / 2 - .4, top: .52 });
      break;
    }
    case 'polisher': {
      k.add(...body(L, C.teal), box(L - .22, .05, .74, '#dfe6ea', 0, .475, 0, { r: .3 }), box(.2, 1.0, .2, C.dark, 0, .92, -.38, PT), box(L - .5, .08, .1, C.steel, 0, 1.3, -.36, ST), box(.34, .16, .2, C.teal, 0, 1.42, -.36, PT));
      const head = grp(box(.16, .14, .5, C.steel, 0, 1.28, -.16, ST), scl(sph(.24, C.teal, 0, 1.0, 0, PT), 1, .85, 1), tor(.22, .025, '#ffffff', 0, .97, 0).rotateX(Math.PI / 2), cyl(.05, .05, .16, C.steel, 0, .82, 0, ST), hose([[.1, 1.25, -.2], [.28, 1.1, -.1], [.2, .95, .05]], '#f2bc2b'));
      const pad = at(grp(cyl(.28, .28, .07, C.white, 0, 0, 0, RB), cyl(.24, .28, .04, C.yellow, 0, .05, 0)), 0, .7, 0); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; pad.add(box(.05, .015, .16, '#b9b2a2', Math.cos(a) * .16, -.032, Math.sin(a) * .16, { rad: 0 })); }
      head.add(pad); g.add(head); k.add(tower(u, L / 2 - .12, -.38, .45)); Object.assign(u, { head, pad, top: .52 });
      break;
    }
    case 'cnc': {
      k.add(...body(L, C.purple), box(L - .16, .05, .7, C.rubber, 0, .475, 0, RB));
      u.rolls = []; for (let i = 0; i < 9; i++) { const r = rot(cyl(.03, .03, .68, '#5b606c', -(L / 2) + .2 + i * (L - .4) / 8, .495, 0, { m: .5, r: .4 }), Math.PI / 2); k.add(r); }
      const gan = grp(box(.12, .74, .12, C.steel, 0, .82, -.42, ST), box(.12, .74, .12, C.steel, 0, .82, .42, ST), box(.24, .18, 1.0, C.purple, 0, 1.24, 0, { ...PT, rad: .07 }), box(.26, .04, .7, '#ffffff', 0, 1.33, 0, PT));
      const sp = grp(box(.2, .28, .2, C.dark, 0, 1.02, 0, PT), cyl(.05, .035, .1, C.steel, 0, .84, 0, ST), cyl(.016, .01, .16, '#e9eef2', 0, .75, 0, ST)); gan.add(sp); g.add(gan);
      const lights = []; for (let i = 0; i < 7; i++) { const b = box(.13, .12, .05, '#3a3a40', -(L / 2) + .28 + i * .24, .26, .455, { mat: new THREE.MeshStandardMaterial({ color: '#3a3a40', emissive: '#000000', roughness: .3 }) }); lights.push(b); g.add(b); }
      k.add(tower(u, L / 2 - .12, -.38, .45)); Object.assign(u, { gan, spin: sp, lights, x0: -(L / 2 - .3), x1: L / 2 - .34, top: .525 });
      break;
    }
    case 'giro': case 'resm': {
      const gi = s.type === 'giro', col = gi ? '#7C6FD1' : '#E07A5F';
      k.add(box(.96, .09, .56, C.woodL, 0, .52, .19, { r: .6 }), box(.88, .4, .46, col, 0, .28, .19, { ...PT, rad: .07 }), box(.3, .14, .02, '#fff', -.2, .32, .43, { rad: .03 }), box(.3, .14, .02, '#fff', .2, .32, .43, { rad: .03 }), box(.1, .025, .02, C.dark, -.2, .32, .445), box(.1, .025, .02, C.dark, .2, .32, .445), box(.76, .14, .42, C.dark, 0, .07, -.28, RB), ...stripe(.76, .1, -.065));
      const npc = makeChar(s.type); at(npc, 0, .14, -.28); npc.scale.setScalar(1.12); g.add(npc);
      if (gi) k.add(box(.11, .13, .2, C.yellow, -.36, .635, .2, PT), rot(cyl(.02, .012, .16, C.steel, -.36, .645, .36, ST), Math.PI / 2), box(.1, .05, .1, C.dark, -.36, .58, .14));
      else k.add(cyl(.06, .06, .15, C.red, .37, .64, .16, PT), cyl(.012, .03, .1, C.dark, .37, .76, .16), cyl(.05, .05, .1, '#ffc94a', -.38, .61, .12, PT), rot(cyl(.012, .012, .2, C.wood, -.37, .7, .12), 0, 0, .3));
      Object.assign(u, { npc, top: .57 });
      break;
    }
    case 'rack': {
      const col = '#3E5F8F';
      k.add(box(L - .08, .1, .86, col, 0, .08, 0, PT), box(L - .3, .04, .74, '#5d7fb3', 0, .14, 0, RB), ...stripe(L - .3, .08, .44));
      for (const z of [-.3, .3]) k.add(rot(box(.08, 1.08, .08, C.wood, -.1, .66, z), 0, 0, -.18), rot(box(.08, 1.08, .08, C.wood, .1, .66, z), 0, 0, .18), box(.3, .07, .07, C.wood, 0, .5, z));
      k.add(box(.1, .09, .78, C.wood, 0, 1.17, 0), box(.36, .16, .03, '#fff', 0, 1.24, .38, { rad: .02 }));
      for (const x of [-L / 2 + .16, L / 2 - .16]) for (const z of [-.34, .34]) k.add(rot(cyl(.05, .05, .05, C.dark, x, .05, z), 0, 0, Math.PI / 2));
      break;
    }
    case 'forklift': {
      k.add(box(.62, .3, .78, C.yellow, 0, .32, -.1, { ...PT, rad: .1, seg: 3 }), box(.58, .22, .24, C.dark, 0, .5, -.38, { ...PT, rad: .08 }), box(.3, .08, .28, '#1f2126', 0, .52, -.08), rot(box(.3, .3, .07, '#1f2126', 0, .7, -.22), -.15), ...stripe(.5, .24, .3));
      k.add(rot(tor(.09, .015, C.dark, 0, .74, .14), -.9), cyl(.012, .012, .24, C.dark, 0, .62, .19)); k.add(box(.6, .045, .56, C.yellow, 0, 1.16, -.12, PT));
      for (const [x, z] of [[-.26, -.36], [.26, -.36], [-.26, .13], [.26, .13]]) k.add(box(.04, .62, .04, C.dark, x, .85, z)); for (const x of [-.18, .18]) k.add(box(.05, 1.05, .06, C.dark, x, .62, .36, ST)); k.add(box(.4, .05, .05, C.dark, 0, 1.12, .36));
      for (const [x, z] of [[-.3, -.36], [.3, -.36], [-.3, .16], [.3, .16]]) k.add(wheel(x, .14, z));
      u.fork = grp(box(.44, .16, .04, C.steel, 0, .24, .42, ST), box(.08, .035, .42, C.steel, -.13, .1, .62, ST), box(.08, .035, .42, C.steel, .13, .1, .62, ST)); g.add(u.fork);
      u.bm = glow('#ff7a10', 2); k.add(cyl(.055, .06, .08, '#fff', 0, 1.22, -.12, { mat: u.bm })); u.hl = glow('#fff4d0', 1.5); for (const x of [-.2, .2]) k.add(rot(cyl(.04, .04, .03, '#fff', x, .42, .3, { mat: u.hl }), Math.PI / 2));
      break;
    }
    case 'truck': {
      const v = new THREE.Group(), W = C.white;
      v.add(box(.94, .98, 1.3, W, 0, .76, .28, { ...PT, rad: .1, seg: 3 }), box(.9, .62, .6, W, 0, .56, -.6, { ...PT, rad: .12, seg: 3 }), rot(box(.8, .34, .04, '#22303f', 0, .86, -.72, { r: .08, m: .4 }), -.42), box(.92, .16, 1.32, C.orange, 0, .5, .28, { ...PT, rad: .02 }), box(.96, .1, .1, C.dark, 0, .28, -.9), box(.96, .1, .08, C.dark, 0, .28, .92), box(.42, .5, .02, '#dcd6c8', -.22, .78, .94, { rad: .02 }), box(.42, .5, .02, '#dcd6c8', .22, .78, .94, { rad: .02 }));
      for (const k2 of [-1, 1]) v.add(box(.02, .26, .3, '#22303f', k2 * .452, .7, -.55, { rad: .01, r: .1, m: .4 }), rot(tor(.17, .05, C.orange, k2 * .482, .84, .3, { arc: 6.28 }), 0, Math.PI / 2, 0), box(.05, .12, .06, C.dark, k2 * .5, .8, -.78));
      for (const [x, z] of [[-.44, -.55], [.44, -.55], [-.44, .62], [.44, .62]]) v.add(wheel(x, .17, z, .17, .11));
      u.hl = glow('#fff2c8', 2.2); u.tl = glow('#ff2d1a', 1.6); for (const x of [-.32, .32]) v.add(rot(cyl(.06, .06, .03, '#fff', x, .46, -.9, { mat: u.hl }), Math.PI / 2), box(.1, .07, .03, '#fff', x, .42, .94, { mat: u.tl }));
      g.add(v); u.van = v;
      break;
    }
    case 'counter':
      k.add(box(.92, .46, .9, '#c0577f', 0, .25, 0, { ...PT, rad: .08 }), box(1.0, .07, .98, C.woodL, 0, .51, 0, { r: .5 }), box(.24, .02, .32, '#fff', -.24, .555, .1), box(.2, .02, .28, C.wood, -.24, .548, .1), scl(sph(.085, C.yellow, .24, .555, .12, { m: .8, r: .2, arc: 1.57 }), 1, .9, 1), sph(.018, C.dark, .24, .64, .12), screen(u, .26, .18, .1, .72, -.26, 0, '#ffd34a'), box(.05, .14, .05, C.dark, .1, .6, -.3));
      break;
    case 'bin':
      k.add(cyl(.38, .31, .56, '#3f9a5c', 0, .33, 0, PT), tor(.375, .035, '#2f7a47', 0, .6, 0, PT).rotateX(Math.PI / 2), cyl(.34, .34, .02, '#121a15', 0, .6, 0), box(.26, .2, .02, '#ffffff', 0, .34, .345, { rad: .02 }), ...[-1, 1].map(q => wheel(q * .24, .07, -.16, .07, .06)));
      for (let i = 0; i < 5; i++) k.add(rot(box(.2, .05, .13, ['#e8e4da', '#8d9196', '#2b2d31', '#d8c9ae', '#c4a29a'][i], Math.cos(i * 1.4) * .16, .6 + (i % 2) * .03, Math.sin(i * 1.4) * .16, { rad: 0, r: .4 }), i * .3, i, .4));
      break;
    case 'table':
      for (const [x, z] of [[-.23, -.23], [.23, -.23], [-.23, .23], [.23, .23]]) { k.add(box(.4, .4, .4, '#a9793f', x, .2, z, { rad: .02 })); for (const y of [.08, .2, .32]) k.add(box(.43, .06, .43, '#bf8d50', x, y, z, { rad: .012 })); }
      k.add(box(1.0, .08, 1.0, C.woodL, 0, .455, 0, { r: .55, rad: .03 })); for (const x of [-.25, 0, .25]) k.add(box(.012, .004, .96, '#b98f58', x, .497, 0, { rad: 0 })); u.top = .53;
      break;
    case 'panel': {
      k.add(box(.8, 1.1, .34, '#5b6470', 0, .62, -.24, { ...PT, rad: .05 }), box(.7, .94, .03, '#6d7785', 0, .64, -.06, PT), box(.9, .1, .5, C.dark, 0, .05, -.2, RB), ...stripe(.7, .2, -.04), rot(box(.2, .2, .012, C.yellow, -.18, .86, -.035, { rad: 0 }), 0, 0, .78), box(.03, .12, .014, C.dark, -.18, .86, -.028, { rad: 0 }), hose([[.2, 1.17, -.25], [.22, 1.6, -.35], [.3, 2.0, -.45]]), hose([[0, 1.17, -.25], [.02, 1.5, -.38], [-.05, 2.0, -.45]], '#c0392b'));
      u.lamp = glow('#4dff7a', 2); k.add(sph(.045, '#fff', .2, .92, -.03, { mat: u.lamp })); u.lever = at(grp(box(.05, .26, .05, C.dark, 0, .1, 0), sph(.05, C.red, 0, .25, 0, PT)), .12, .55, 0); g.add(u.lever);
      break;
    }
  }
  bake(g, { rim: 'st' }); g.userData = u;
  return g;
}

export function pillar(x, y) {
  const g = grp(box(.98, .9, .98, '#b9b1a4', 0, .45, 0, { r: .85, rad: .07 }), box(1.0, .08, 1.0, '#8c867b', 0, .93, 0, { r: .7 }), ...stripe(.98, .22, .495));
  const v = (x * 7 + y * 13) % 4;
  if (v === 0) g.add(cyl(.16, .12, .22, '#c96f45', 0, 1.07, 0, { r: .8 }), ...[0, 1, 2, 3, 4, 5].map(i => rot(scl(sph(.13, i % 2 ? '#4f9d53' : '#6bbf5e', Math.cos(i) * .12, 1.3 + (i % 3) * .06, Math.sin(i) * .12, { r: .8 }), .6, 1.2, .6), Math.sin(i) * .6, 0, -Math.cos(i) * .6)));
  else if (v === 1) g.add(box(.4, .28, .4, '#c98f4c', -.12, 1.1, .05), box(.42, .05, .1, '#e6d3a8', -.12, 1.12, .05), box(.26, .2, .26, '#d9a35f', .24, 1.06, -.2));
  else if (v === 2) g.add(cyl(.13, .13, .26, C.blue, -.2, 1.1, .1, PT), cyl(.13, .13, .26, C.orange, .12, 1.1, -.12, PT), cyl(.13, .13, .2, C.white, .18, 1.07, .24, PT));
  return g;
}

// Portão de correr: afunda-se no chão quando abre.
export function gateMesh(g0) {
  const col = g0 ? '#e0503f' : '#2f9fd8', lamp = glow(col, 1.5), g = new THREE.Group(), door = grp(box(.94, .82, .2, col, 0, .43, 0, { ...PT, rad: .06 }), ...stripe(.86, .62, .11), ...stripe(.86, .24, .11), ...stripe(.86, .62, -.11), ...stripe(.86, .24, -.11));
  g.add(door, at(grp(box(.06, .06, 1, C.dark, -.5, .03, 0), box(.06, .06, 1, C.dark, .5, .03, 0), cyl(.05, .05, .06, '#fff', -.42, .04, .42, { mat: lamp }), cyl(.05, .05, .06, '#fff', .42, .04, -.42, { mat: lamp })), 0, 0, 0));
  bake(g, { rim: 'st' }); g.userData = { door, lamp }; return g;
}

// Robô de limpeza autónomo: original, simpático e sem travões.
export function robot() {
  const g = new THREE.Group(), u = {}, dk = '#23272f'; u.eye = glow('#5ff3ff', 2.2); u.bm = glow('#ff9a1f', 2);
  g.add(cyl(.36, .4, .16, '#ffffff', 0, .16, 0, PT), tor(.395, .035, C.orange, 0, .13, 0, PT).rotateX(Math.PI / 2), scl(sph(.33, '#f2f5f8', 0, .22, 0, { ...PT, arc: 1.57 }), 1, .95, 1), scl(box(.4, .16, .06, dk, 0, .34, .265, { r: .1, rad: .05 }), 1));
  for (const k of [-1, 1]) g.add(scl(sph(.035, '#fff', k * .085, .345, .295, { mat: u.eye }), 1, 1.4, .5));
  u.br = [-1, 1].map(k => at(grp(cyl(.14, .14, .03, '#3fa9f5', 0, 0, 0), ...[0, 1, 2, 3, 4, 5].map(i => rot(box(.2, .02, .03, '#8fd3ff', Math.cos(i * 1.047) * .1, -.01, Math.sin(i * 1.047) * .1, { rad: 0 }), 0, -i * 1.047, 0))), k * .22, .035, .32)); g.add(...u.br);
  g.add(cyl(.012, .012, .16, dk, 0, .58, -.05), sph(.04, '#fff', 0, .67, -.05, { mat: u.bm })); bake(g, { rim: 'st' }); g.userData = u; return g;
}
