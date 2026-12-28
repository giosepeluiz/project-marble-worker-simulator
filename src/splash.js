// Abertura: o Luiz espera de marreta na mão; cada clique, toque ou tecla é uma marretada
// numa placa de mármore, que racha cada vez mais até rebentar em estilhaços.
import * as THREE from 'three';
import { box, cyl, grp, at, bake } from './kit.js';
import { makeChar, animChar, PCOL } from './chars.js';

const HITS = 4;   // marretadas até a placa rebentar
let slab = null, S = null;
const R = (a, b) => a + Math.random() * (b - a), calmQ = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- pedra ----------
function vein(g, x, y, a, len, w, col, depth) {
  const pts = [[x, y, w]]; let turn = 0;
  for (let i = 0; i < len; i++) { turn = turn * .86 + R(-.022, .022); a += turn; if (Math.random() < .05) a += R(-.3, .3); a += (.82 - a) * .05; x += Math.cos(a) * 13; y += Math.sin(a) * 13; pts.push([x, y, w * (.45 + .55 * Math.abs(Math.sin(i * .13 + w))) * (1 - i / len * .6)]); if (depth && Math.random() < .018) vein(g, x, y, a + (Math.random() < .5 ? -1 : 1) * R(.25, .55), len * .4, w * .45, col, depth - 1); }
  // cada veio é uma fita contínua com largura variável: um halo largo e um miolo escuro
  for (const [k, al] of [[5, .07], [2.4, .16], [1, .6]]) {
    const l = [], r = []; pts.forEach((p, i) => { const q = pts[Math.min(i + 1, pts.length - 1)], o = pts[Math.max(i - 1, 0)], d = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1, nx = -(q[1] - o[1]) / d * p[2] * k / 2, ny = (q[0] - o[0]) / d * p[2] * k / 2; l.push([p[0] + nx, p[1] + ny]); r.unshift([p[0] - nx, p[1] - ny]); });
    g.globalAlpha = al; g.fillStyle = col; g.beginPath(); [...l, ...r].forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.fill();
  }
  g.globalAlpha = 1;
}
function draw(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, w, h); bg.addColorStop(0, '#fffaf0'); bg.addColorStop(.5, '#efe6d8'); bg.addColorStop(1, '#fbf3e6'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) { const x = R(0, w), y = R(0, h), r = R(90, 330), q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, i % 3 ? 'rgba(150,140,140,.13)' : 'rgba(222,170,96,.17)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); }
  const n = Math.round(w / 330); for (let i = -n; i < n; i++) vein(g, i * 330 + R(-60, 60), R(-60, 0), R(.6, 1.2), 130, R(6, 17), i % 3 ? '#7d7a86' : '#c8964c', 1);
  for (let i = 0; i < 9; i++) vein(g, R(-w * .4, w), -10, R(.5, 1.3), 120, R(1, 2.4), i % 2 ? '#8d8890' : '#cf9c50', 1);
  const v = g.createRadialGradient(w / 2, h * .45, h * .3, w / 2, h * .5, Math.hypot(w, h) * .6); v.addColorStop(0, 'rgba(255,236,190,.2)'); v.addColorStop(.6, 'rgba(120,60,20,.12)'); v.addColorStop(1, 'rgba(60,22,20,.62)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 8; g.strokeRect(0, 0, w, h);
  return c.toDataURL('image/jpeg', .86);
}

// ---------- equipa em 3D, ao vivo por cima da pedra ----------
function cast(cv, looks) {
  const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15; r.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, .1, 60), H = [];
  sc.add(new THREE.HemisphereLight('#ffffff', '#c9a98a', 1.7)); const a = new THREE.DirectionalLight('#fff0dc', 3); a.position.set(-2, 3, 4); const b = new THREE.DirectionalLight('#ffb060', 2.6); b.position.set(3, 2, -3); sc.add(a, b);
  const add = (kind, look, col, x, z, s, ry, st) => { const c = makeChar(kind, col, look); c.position.set(x, 0, z); c.scale.setScalar(s); c.rotation.y = ry; if (c.userData.spot) c.userData.spot.intensity = 0; sc.add(c); const o = { c, x, st, hop: 0, in: .35 + H.length * .16 }; H.push(o); return o; };
  const luiz = add('op', 0, PCOL[0], -.42, .5, 1.62, .95, { happy: 1 });
  // marreta presa à mão direita
  const m = bake(grp(cyl(.022, .026, .62, '#b9793a', 0, -.2, 0), box(.17, .17, .32, '#4b525e', 0, -.52, 0, { r: .35, m: .6 }), box(.18, .18, .05, '#ffcf3a', 0, -.52, .14), box(.18, .18, .05, '#ffcf3a', 0, -.52, -.14))) || null;
  const ham = m && m.isObject3D ? m : null, hold = at(new THREE.Group(), 0, -.17, .02); if (ham) hold.add(ham); hold.rotation.x = -1.15; luiz.c.userData.aR.userData.el.add(hold);
  add('giro', 0, '', -1.75, 0, 1.4, .35, { happy: 1 }); add('resm', 0, '', 1.72, .1, 1.45, -.5, { crossed: 1, angry: 1 }); add('patroa', 0, '', 2.75, -.5, 1.42, -.55, { wait: 1, angry: 1 }); add('op', looks[1] || 1, PCOL[1], -2.8, -.5, 1.38, .5, { thumb: 1, happy: 1 });
  const run = add('op', 5, PCOL[2], -9, -1.5, 1.3, Math.PI / 2, { carry: 'slab', v: 1.2, run: 1 }), tile = box(1.15, .07, .7, '#3f7d63', 0, 1.18, 0, { r: .25 }); run.c.add(tile); run.free = true; run.c.position.y = -.36;
  return { r, sc, cam, H, luiz, run, hold };
}
function fitCast() {
  const w = innerWidth, h = innerHeight, C = S.cast; S.w = w; S.h = h; S.dpr = Math.min(devicePixelRatio || 1, 2); S.fx.width = w * S.dpr; S.fx.height = h * S.dpr;
  C.r.setSize(w, h, false); C.cam.aspect = w / h;
  // altura visível: a equipa ocupa cerca de metade; em ecrãs estreitos cabem pelo menos os três da frente
  const vh = Math.max(3.55, 4.7 / C.cam.aspect), led = S.ledge.offsetHeight / h, d = vh / 2 / Math.tan(12 * Math.PI / 180), cy = vh * (.5 - led) - .03; C.cam.position.set(0, cy, d); C.cam.lookAt(0, cy, 0); C.cam.updateProjectionMatrix();
  S.wide = vh * C.cam.aspect / 2;
}

// Monta a abertura. `logo` e `text` vêm da interface, já no idioma certo.
export function marbleSlab(root, logo, text, looks = []) {
  drop(); root.innerHTML = ''; root.className = 'on';
  const k = 1600 / Math.max(innerWidth, innerHeight); slab = draw(Math.round(innerWidth * k), Math.round(innerHeight * k)); root.style.backgroundImage = `url(${slab})`;
  const deco = document.createElement('div'); deco.className = 'deco'; deco.innerHTML = '<b class="sheen"></b><canvas class="fx"></canvas><canvas class="cast"></canvas><div class="ledge"></div>';
  deco.insertBefore(logo, deco.children[1]); deco.querySelector('.ledge').append(text); root.append(deco);
  S = { root, deco, logo, fx: deco.querySelector('.fx'), ledge: deco.querySelector('.ledge'), t: 0, sw: -1, queue: 0, k: .2, hits: 0, ix: .56, iy: .6, P: [], C: [], shake: 0, calm: calmQ(), runT: 2.2 };
  S.cast = cast(deco.querySelector('.cast'), looks); fitCast();
}
function drop() { if (!S) return; const r = S.cast.r; S.cast.sc.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); r.dispose(); r.forceContextLoss(); S.deco.remove(); S = null; }

// Pede uma marretada (cliques seguidos ficam em fila). hit(n, última) toca o som; done() abre o menu.
export function swing(hit, done) { if (!S || S.hits + S.queue >= HITS) return; S.queue++; S.hit = hit; S.done = done; }

// marretada: rachas novas a partir do ponto de impacto, lascas e pó
function strike(x, y) {
  S.hits++; if (!S.calm) S.shake = 1;
  { const a0 = R(0, 6.28), n = 4 + S.hits * 2; for (let i = 0; i < n; i++) { let a = a0 + i / n * 6.283 + R(-.3, .3), px = x / S.w, py = y / S.h; const p = [[px, py]], L = R(6, 11) + S.hits * 5; for (let j = 0; j < L; j++) { a += R(-.5, .5); const q = R(12, 34); px += Math.cos(a) * q / S.w; py += Math.sin(a) * q / S.h; p.push([px, py]); } S.C.push({ p, g: 0 }); } }
  for (let i = 0; i < (S.calm ? 6 : 46); i++) { const a = R(0, 6.283), v = R(80, 620), chip = i % 3; S.P.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 180, l: R(.4, 1), t: 1, k: chip ? 'chip' : 'dust', s: chip ? R(3, 11) : R(14, 34), r: R(0, 6), c: ['#fff8ea', '#d8cbb8', '#a99f97', '#e0a850'][i % 4] }); }
}
const V = new THREE.Vector3();
export function tickSplash(dt) {
  if (!S) return; if (S.w !== innerWidth || S.h !== innerHeight) fitCast();
  const C = S.cast, t = S.t += dt;
  if (S.sw < 0 && S.queue && t > .5) { S.sw = 0; S.from = S.k; S.queue--; }
  let hit = false; if (S.sw >= 0) { const was = S.sw; S.sw += dt / (S.queue ? .3 : .46); hit = was < .5 && S.sw >= .5; }
  const p = S.sw;
  for (const h of C.H) {
    if (h.free) continue; const q = Math.min(1, Math.max(0, (t - h.in) / .5)), e = q >= 1 ? 1 : 1 + 2.2 * Math.pow(q - 1, 3) + 1.2 * Math.pow(q - 1, 2);
    h.hop = Math.max(0, h.hop - dt * 3); const st = { v: 0, ...h.st }; if (h !== C.luiz && h.hop > 0 && h.st.happy) { st.cheer = h.hop; st.thumb = 0; } if (h.st.angry) st.talk = Math.sin(t * .9 + h.x) > .1;
    animChar(h.c, st, dt); h.c.position.y = -2.4 * (1 - e) + Math.min(0, h.c.position.z) * .24 + Math.sin(h.hop * Math.PI) * .16;
  }
  // golpe do Luiz: arma devagar, bate depressa, recua; parado, fica de marreta pronta a balançar
  const L = C.luiz.c.userData, E = v => v * v * (3 - 2 * v), rest = .2 + Math.sin(t * 2.6) * .07, k = S.k = p < 0 ? rest : p < .32 ? S.from + (1 - S.from) * E(p / .32) : p < .5 ? 1 - Math.pow((p - .32) / .18, 2) : p < .68 ? 0 : rest * E(Math.min(1, (p - .68) / .32)), arm = -1.05 - k * 1.75;
  L.aR.rotation.set(arm, 0, .12); L.aL.rotation.set(arm * .94, 0, -.3); L.aR.userData.el.rotation.x = L.aL.userData.el.rotation.x = -.25 - k * .7; L.torso.rotation.x = .2 - k * .42; L.torso.rotation.y = -.15 - k * .3; L.head.rotation.x = -.1 + k * .2; L.head.rotation.y = -.45;
  const run = C.run; S.runT -= dt; if (S.runT < 0) { run.c.position.x += dt * 3.4; animChar(run.c, run.st, dt); if (run.c.position.x > S.wide + 1.6) { S.runT = R(2, 4.5); run.c.position.x = -S.wide - 1.6; } } else run.c.position.x = -S.wide - 1.6;
  C.r.render(C.sc, C.cam);
  if (p >= 1) S.sw = -1;
  if (hit) { C.hold.getWorldPosition(V); V.y -= .1; V.x += .55; V.project(C.cam); S.ix = (V.x + 1) / 2; S.iy = (1 - V.y) / 2; strike(S.ix * S.w, S.iy * S.h); const last = S.hits >= HITS; S.hit(S.hits, last); if (last) return burst(S.done); for (const h of C.H) if (h !== C.luiz) h.hop = 1; }
  S.shake = Math.max(0, S.shake - dt * 4.5); S.root.style.transform = S.shake ? `translate(${R(-9, 9) * S.shake}px,${R(-9, 9) * S.shake}px) scale(${1 + S.shake * .014})` : '';
  // faíscas da serra do logótipo
  const bl = S.logo.querySelector('.blade'); if (bl && t > .9 && !S.calm) { const b = bl.getBoundingClientRect(); for (let i = 0; i < 3; i++) { const a = R(2.5, 3.5), v = R(200, 760); S.P.push({ x: b.left + b.width * .22, y: b.top + b.height * .8, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 60, l: R(.25, .7), t: 1, k: 'spark', s: R(1.5, 3.6), c: ['#ff6a1a', '#ffa21f', '#ffd23c'][i] }); } }
  paint(dt);
}
function paint(dt) {
  const g = S.fx.getContext('2d'); g.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); g.clearRect(0, 0, S.w, S.h); g.lineJoin = 'round'; g.lineCap = 'round';
  for (const c of S.C) { c.g = Math.min(1, c.g + dt * 7); const n = Math.max(2, Math.ceil(c.p.length * c.g)); for (const [o, col, w] of [[1.6, 'rgba(255,255,255,.85)', 3], [0, '#33291f', 2.6]]) { g.strokeStyle = col; g.beginPath(); c.p.slice(0, n).forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](q[0] * S.w + o, q[1] * S.h + o)); g.lineWidth = w; g.stroke(); } }
  S.P = S.P.filter(q => (q.t -= dt / q.l) > 0);
  for (const q of S.P) {
    q.x += q.vx * dt; q.y += q.vy * dt; q.vy += (q.k === 'dust' ? -30 : 1300) * dt; if (q.k === 'dust') { q.vx *= 1 - 4 * dt; q.vy *= 1 - 4 * dt; }
    g.globalAlpha = q.k === 'dust' ? q.t * .4 : Math.min(1, q.t * 2);
    if (q.k === 'spark') { g.strokeStyle = q.c; g.lineWidth = q.s; g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(q.x - q.vx * .035, q.y - q.vy * .035); g.stroke(); }
    else if (q.k === 'dust') { g.fillStyle = '#e9dcc8'; g.beginPath(); g.arc(q.x, q.y, q.s * (1.6 - q.t), 0, 7); g.fill(); }
    else { g.save(); g.translate(q.x, q.y); g.rotate(q.r += dt * 9); g.fillStyle = q.c; g.strokeStyle = 'rgba(60,45,35,.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-q.s, q.s * .6); g.lineTo(q.s * .2, -q.s); g.lineTo(q.s, q.s * .5); g.closePath(); g.fill(); g.stroke(); g.restore(); }
  }
  g.globalAlpha = 1;
}

// Estilhaços em anéis irregulares à volta do impacto.
function shards(cx, cy) {
  const N = 14, RR = [0, 11, 26, 48, 130], pt = RR.map((r, i) => Array.from({ length: N }, (_, k) => { const a = (k + (i % 2) * .5 + (i ? (Math.random() - .5) * .6 : 0)) / N * 6.283, q = r * (i && i < 4 ? .75 + Math.random() * .5 : 1); return [cx + Math.cos(a) * q, cy + Math.sin(a) * q * 1.5]; }));
  const out = []; for (let i = 0; i < RR.length - 1; i++) for (let k = 0; k < N; k++) { const n = (k + 1) % N; out.push(i ? [pt[i][k], pt[i][n], pt[i + 1][n], pt[i + 1][k]] : [[cx, cy], pt[1][k], pt[1][n]]); } return out;
}
// Última marretada: a placa rebenta a partir do sítio onde ele bateu.
function burst(done) {
  const root = S.root, calm = S.calm, cx = S.ix * 100, cy = S.iy * 100, Q = shards(cx, cy); drop();
  {
    root.style.transform = ''; root.style.backgroundImage = 'none'; root.className = 'on bust'; root.innerHTML = `<b class="blast" style="left:${cx}%;top:${cy}%"></b>`;
    for (const p of Q) {
      const e = document.createElement('div'); e.className = 'shard'; e.style.cssText = `background-image:url(${slab});clip-path:polygon(${p.map(q => q[0].toFixed(2) + '% ' + q[1].toFixed(2) + '%').join()})`;
      const mx = p.reduce((a, q) => a + q[0], 0) / p.length, my = p.reduce((a, q) => a + q[1], 0) / p.length, dx = mx - cx, dy = my - cy, d = Math.hypot(dx, dy) || 1, f = 60 + Math.random() * 90; e.style.transformOrigin = mx + '% ' + my + '%'; root.append(e);
      const r = () => (Math.random() - .5) * 900;
      e.animate(calm ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: 'none', opacity: 1 }, { transform: `translate3d(${dx / d * f * .55}vw,${dy / d * f * .5 - 14}vh,${200 + Math.random() * 500}px) rotate3d(1,.6,.3,${r() * .5}deg)`, opacity: 1, offset: .55, easing: 'ease-in' }, { transform: `translate3d(${dx / d * f}vw,${dy / d * f * .7 + 90}vh,${300 + Math.random() * 600}px) rotate3d(1,.6,.3,${r()}deg)`, opacity: 0 }], { duration: 950 + Math.random() * 500, easing: 'cubic-bezier(.1,.8,.4,1)', fill: 'forwards' });
    }
    done(); setTimeout(() => { root.className = ''; root.innerHTML = ''; }, 1500);
  }
}
