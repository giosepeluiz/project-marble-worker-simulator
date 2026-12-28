// Cenário vivo: luz por mundo, chão pintado, paredes, adereços, rua com trânsito e pátio de blocos.
import * as THREE from 'three';
import { ST } from './data.js';
import { mulberry32 } from './orders.js';
import { box, cyl, sph, cap, tor, tube, rot, scl, grp, at, bake, glow, fx } from './kit.js';

// Cada mundo tem a sua hora do dia. sun: cor, força, posição; hemi: céu, chão, força; lamp: força dos candeeiros.
const KH = .62, KS = .78;   // ambiente e sol, afinados em conjunto com o mapeamento de tom
export const THEMES = [
  { id: 'manhã', sun: ['#ffe2b0', 3.1, [-8, 13, 7]], hemi: ['#dff0ff', '#c79f72', 1.0], env: .42, lamp: 3, exp: 1.0, grass: '#7dab55', road: '#5d626c', wall: '#E3D5B6', trim: '#B5562B', bg: '#a9d4ea', shaft: .10, sat: 1.12, win: '#cfeaff', floor: 'wood|#e2b97f|#d6a969' },
  { id: 'meio-dia', sun: ['#fff4de', 3.4, [-4, 16, 8]], hemi: ['#e6f4ff', '#b7a27e', 1.05], env: .45, lamp: 2, exp: .98, grass: '#74b04e', road: '#646973', wall: '#d9dccf', trim: '#2f8f86', bg: '#9fd6f2', shaft: .08, sat: 1.12, win: '#dff3ff', floor: 'tile|#e9ddc4|#cfe0d6' },
  { id: 'pôr do sol', sun: ['#ffad5e', 3.5, [-13, 8.5, 6]], hemi: ['#ffd9b8', '#8d6a78', .85], env: .36, lamp: 9, exp: 1.03, grass: '#9a9a4c', road: '#5e5560', wall: '#e6c49c', trim: '#a8433a', bg: '#ffb27a', shaft: .15, sat: 1.16, win: '#ffd59a', floor: 'wood|#d99a62|#cb8a54' },
  { id: 'chuva', sun: ['#c9ddf0', 1.6, [6, 15, 6]], hemi: ['#bcd3e6', '#6d747c', 1.15], env: .55, lamp: 13, exp: 1.06, grass: '#4f7f58', road: '#3e464f', wall: '#c3cbce', trim: '#33617f', bg: '#8298aa', shaft: .04, sat: 1.06, win: '#b8d4e8', floor: 'tile|#b9c9d3|#9fb4c2' },
  { id: 'noite', sun: ['#8fb0ff', 1.15, [7, 14, 5]], hemi: ['#7f95d8', '#3a2f4a', .75], env: .3, lamp: 26, exp: 1.12, grass: '#2f5147', road: '#282c3a', wall: '#8f86a8', trim: '#5a3fa0', bg: '#1a1f3d', shaft: .05, sat: 1.18, win: '#38508c', night: true, floor: 'tile|#8f86b8|#7c73a6' },
  { id: 'crepúsculo', sun: ['#ff9fae', 2.3, [-11, 10, 7]], hemi: ['#d3b7ff', '#6a4a5c', .85], env: .4, lamp: 18, exp: 1.06, grass: '#5c7a58', road: '#443e55', wall: '#cdb4bd', trim: '#8a2f5c', bg: '#b184c9', shaft: .11, sat: 1.16, win: '#ffc4d8', night: true, floor: 'tile|#e3c3cf|#c99fb4' },
  { id: 'pedreira', sun: ['#ffe6b8', 3.7, [-9, 14, 8]], hemi: ['#ffeccb', '#c08a55', 1.05], env: .42, lamp: 2, exp: .98, grass: '#d9b684', road: '#a98e6d', wall: '#f0d9ae', trim: '#c2571f', bg: '#8fd0ee', shaft: .09, sat: 1.16, win: '#dff3ff', floor: 'tile|#ecd3a2|#dfc08a', quarry: true },
  { id: 'cais', sun: ['#fff3d0', 3.6, [-6, 15, 8]], hemi: ['#dff4ff', '#7fa8a8', 1.1], env: .5, lamp: 2, exp: .99, grass: '#74b04e', road: '#6b7078', wall: '#f3efe2', trim: '#1f6fa8', bg: '#8ed6f5', shaft: .07, sat: 1.18, win: '#dff3ff', floor: 'wood|#dcae74|#cf9d62', water: true },
  { id: 'nuvens', sun: ['#fff0cf', 3.5, [-7, 15, 7]], hemi: ['#d9efff', '#a9c4e8', 1.1], env: .5, lamp: 3, exp: .99, grass: '#5aa9e8', road: '#e8b730', wall: '#ffd9a0', trim: '#e2503f', bg: '#5fb2ee', shaft: .06, sat: 1.18, win: '#ffffff', floor: 'wood|#f0c078|#e4ae62', sky: true },
];
// Cada tempo: sol, céu, cinzento do fundo, chuva, raios de luz, nevoeiro, trânsito
const SKYV = { sun: { sun: 1.08, hemi: 1, grey: 0, wet: 0, shaft: 1.7, near: 38, far: 85, jam: 1 }, cloud: { sun: .5, hemi: 1.12, grey: .5, wet: 0, shaft: .1, near: 34, far: 80, jam: 1 }, rain: { sun: .36, hemi: 1.02, grey: .68, wet: .62, shaft: 0, near: 27, far: 70, jam: .45 }, storm: { sun: .2, hemi: .82, grey: .9, wet: 1, shaft: 0, near: 24, far: 62, jam: .22 }, fog: { sun: .5, hemi: 1.2, grey: .55, wet: 0, shaft: .2, near: 15, far: 44, jam: .6 } };
for (const t of THEMES) { t.hemi[2] *= KH; t.sun[1] *= KS; t.shaft *= .5; }

function floorTex(game, th) {
  const S = 72, W = game.W, H = game.H, cv = document.createElement('canvas'), rv = document.createElement('canvas'); cv.width = rv.width = W * S; cv.height = rv.height = H * S;
  const g = cv.getContext('2d'), q = rv.getContext('2d'), r = mulberry32(W * 31 + game.w * 7 + H), X = () => r() * cv.width, Y = () => r() * cv.height;
  g.fillStyle = '#CFC6B4'; g.fillRect(0, 0, cv.width, cv.height); q.fillStyle = '#8a8a8a'; q.fillRect(0, 0, cv.width, cv.height);
  for (let i = 0; i < 90; i++) { const x = X(), y = Y(), R = 30 + r() * 130; for (const [c, a, b] of [[g, r() < .5 ? 'rgba(168,154,128,.20)' : 'rgba(240,232,214,.20)', 'rgba(0,0,0,0)'], [q, r() < .5 ? 'rgba(60,60,60,.3)' : 'rgba(190,190,190,.25)', 'rgba(0,0,0,0)']]) { const k = c.createRadialGradient(x, y, 0, x, y, R); k.addColorStop(0, a); k.addColorStop(1, b); c.fillStyle = k; c.fillRect(x - R, y - R, 2 * R, 2 * R); } }
  for (let i = 0; i < 5200; i++) { g.fillStyle = r() < .5 ? 'rgba(255,255,255,.10)' : 'rgba(60,45,30,.07)'; g.fillRect(X(), Y(), 1 + r() * 3, 1 + r() * 3); }
  // piso de cada mundo: tábuas ou ladrilho, em cores vivas
  const [fk, fa, fb] = th.floor.split('|');
  if (fk === 'wood') for (let y = 0; y < H * 2; y++) for (let x = -r() * 3; x < W;) { const l = 2 + r() * 2.4; g.fillStyle = r() < .5 ? fa : fb; g.globalAlpha = .82; g.fillRect(x * S, y * S / 2, l * S, S / 2); g.globalAlpha = 1; g.fillStyle = 'rgba(80,45,15,.3)'; g.fillRect(x * S, y * S / 2, l * S, 2.5); g.fillRect(x * S, y * S / 2, 2.5, S / 2); g.fillStyle = 'rgba(80,45,15,.35)'; for (const e of [7, l * S - 9]) g.fillRect(x * S + e, y * S / 2 + S / 4 - 2, 4, 4); x += l; }
  else for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { g.fillStyle = (x + y) % 2 ? fa : fb; g.globalAlpha = .8 + r() * .1; g.fillRect(x * S, y * S, S, S); g.globalAlpha = 1; g.strokeStyle = 'rgba(60,45,40,.16)'; g.lineWidth = 3; g.strokeRect(x * S, y * S, S, S); }
  // juntas da laje
  g.strokeStyle = 'rgba(90,76,58,.28)'; g.lineWidth = 2; q.strokeStyle = '#d0d0d0'; q.lineWidth = 3;
  for (let x = 0; x <= W; x += 2) for (const c of [q]) { c.beginPath(); c.moveTo(x * S, 0); c.lineTo(x * S, H * S); c.stroke(); }
  for (let y = 0; y <= H; y += 2) for (const c of [q]) { c.beginPath(); c.moveTo(0, y * S); c.lineTo(W * S, y * S); c.stroke(); }
  // rachas e marcas de pneus
  g.lineCap = 'round';
  for (let i = 0; i < 7; i++) { let x = X(), y = Y(); g.strokeStyle = 'rgba(80,66,50,.4)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 7; j++) g.lineTo(x += (r() - .5) * 46, y += (r() - .3) * 34); g.stroke(); }
  for (let i = 0; i < 4; i++) { const x = X(), y = Y(), a = r() * 6; for (const d of [0, 26]) { g.strokeStyle = 'rgba(50,45,45,.10)'; g.lineWidth = 9; g.beginPath(); g.arc(x, y, 90 + d, a, a + 1.4); g.stroke(); } }
  for (const s of game.stations) {
    if (s.type === 'truck') continue;
    const x = (s.cx - s.tw / 2 - .3) * S, y = (s.cy - s.th / 2 - .3) * S, w = (s.tw + .6) * S, h = (s.th + .6) * S;
    g.fillStyle = ST[s.type].c; g.globalAlpha = .34; g.beginPath(); g.roundRect(x, y, w, h, 16); g.fill();
    g.globalAlpha = .5; g.strokeStyle = '#fff'; g.lineWidth = 4; g.setLineDash([]); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
  }
  g.globalAlpha = .85; g.strokeStyle = '#E8B730'; g.lineWidth = 6; g.strokeRect(S + 6, S + 6, (W - 2) * S - 12, (H - 2) * S - 12); g.globalAlpha = 1;
  for (let i = 0; i < 260; i++) { g.fillStyle = 'rgba(207,198,180,.7)'; const e = r() * 4 | 0; g.fillRect(e < 2 ? X() : (e === 2 ? S + 4 : (W - 1) * S - 10), e < 2 ? (e ? S + 4 : (H - 1) * S - 10) : Y(), 3 + r() * 8, 3 + r() * 5); }   // tinta gasta
  // buracos para a água ou para o céu, com rebordo de aviso
  if (game.hasVoid) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (game.void[y][x]) { for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!game.void[y + dy]?.[x + dx]) for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#2b2530' : '#ffcf3a'; dx ? g.fillRect((x + (dx > 0 ? 1 : 0)) * S - (dx > 0 ? 0 : 9), y * S + i * S / 6, 9, S / 6) : g.fillRect(x * S + i * S / 6, (y + (dy > 0 ? 1 : 0)) * S - (dy > 0 ? 0 : 9), S / 6, 9); } }
  if (game.hasVoid) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (game.void[y][x]) g.clearRect(x * S, y * S, S, S);
  const a = new THREE.CanvasTexture(cv); a.colorSpace = THREE.SRGBColorSpace; a.anisotropy = 8;
  return [a, new THREE.CanvasTexture(rv)];
}

function car(col, kind) {
  const u = { }, g = new THREE.Group(), L = kind ? 2.5 : 1.9, P = { r: .25, m: .15 };
  g.add(box(L, .42, .92, col, 0, .4, 0, { ...P, rad: .12, seg: 3 }), kind ? box(L * .62, .8, .9, '#f3efe6', -.38, .86, 0, { ...P, rad: .08 }) : box(L * .55, .4, .8, col, -.08, .75, 0, { ...P, rad: .14, seg: 3 }));
  if (!kind) g.add(box(L * .57, .24, .7, '#1d2a38', -.08, .76, 0, { r: .08, m: .4 }), box(L * .4, .26, .82, '#1d2a38', -.08, .76, 0, { r: .08, m: .4 })); else g.add(box(.5, .4, .84, col, .9, .78, 0, { ...P, rad: .1 }), box(.3, .26, .86, '#1d2a38', 1.0, .84, 0, { r: .08, m: .4 }));
  for (const x of [-L * .31, L * .31]) for (const z of [-.42, .42]) g.add(rot(cyl(.18, .18, .12, '#1c1e23', x, .19, z), Math.PI / 2), rot(cyl(.09, .09, .13, '#b9c2cb', x, .19, z, { m: .7, r: .3 }), Math.PI / 2));
  for (const z of [-.3, .3]) g.add(box(.05, .1, .16, '#fff', L / 2, .42, z, { mat: glow('#fff1c4', 2.4) }), box(.05, .1, .16, '#fff', -L / 2, .42, z, { mat: glow('#ff2a1a', 1.6) }));
  return bake(g, { rim: 'st' });
}
function tree(h, c1, c2) { const g = [cyl(.09, .13, h * .5, '#7a5436', 0, h * .25, 0, { r: .9 })]; for (let i = 0; i < 5; i++) g.push(sph(.42 + (i % 2) * .12, i % 2 ? c1 : c2, Math.cos(i * 2.4) * .28 * (i > 0), h * .55 + i * .17, Math.sin(i * 2.4) * .28 * (i > 0), { r: .9, seg: 10, seg2: 8 })); return grp(...g); }

// Bandeirinhas e gente a ver: a fábrica é um palco.
function festa(sc, st, u, W, H, X0, Z0, th, r, dx0, open) {
  const C = ['#ff5a4a', '#ffcf3a', '#3fb8a8', '#5b9cf0', '#ff8a2e', '#e0589a'], tri = new THREE.Shape(); tri.moveTo(-.17, 0); tri.lineTo(.17, 0); tri.lineTo(0, -.36); const tg = new THREE.ShapeGeometry(tri);
  const line = (a, b, sag) => { const n = Math.round(a.distanceTo(b) / .46), P = t => new THREE.Vector3().lerpVectors(a, b, t).setY(a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * sag); st.add(tube(Array.from({ length: 9 }, (_, i) => P(i / 8).toArray()), .018, '#5b4a3a')); for (let i = 1; i < n; i++) { const m = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ color: C[i % 6], roughness: .8, side: THREE.DoubleSide })); m.position.copy(P(i / n)); m.userData.b = i; m.castShadow = false; g.add(m); } };
  const g = new THREE.Group(), z = Z0 + .5, seg = Math.round(W / 6), V = (x, y, q) => new THREE.Vector3(x, y, q); for (let i = 0; i < seg; i++) line(V(X0 + W * i / seg, 2.35, z), V(X0 + W * (i + 1) / seg, 2.35, z), .34);
  // uma malha por cor, para não pesar
  const by = C.map(() => []); for (const m of g.children) by[m.userData.b % 6].push(m); by.forEach((L, i) => { if (!L.length) return; const im = new THREE.InstancedMesh(tg, L[0].material, L.length); L.forEach((m, j) => { m.updateMatrix(); im.setMatrixAt(j, m.matrix); }); im.frustumCulled = false; sc.add(im); });
  // mirones: baralhados em dois grupos que saltam à vez
  u.crowd = [new THREE.Group(), new THREE.Group()]; const skin = ['#f0c39d', '#9a6544', '#eebd9a', '#5d3726', '#e0a878'], hair = ['#4b2f22', '#1b1412', '#c8502a', '#e9e3f5', '#6b4a2a'];
  const one = (x, y, z, i) => { const s = .8 + r() * .22, c = C[r() * 6 | 0], g = grp(cap(.17, .26, c, 0, .32, 0, { r: .8 }), sph(.2, skin[r() * 5 | 0], 0, .8, 0, { r: .7 }), scl(sph(.215, hair[r() * 5 | 0], 0, .85, -.03, { arc: 1.75 }), 1, 1, 1), sph(.028, '#222', -.07, .8, .185), sph(.028, '#222', .07, .8, .185), rot(cap(.05, .2, c, -.22, .52, 0), 0, 0, 2.5), rot(cap(.05, .2, c, .22, .52, 0), 0, 0, -2.5)); for (const m of [...g.children]) { m.position.multiplyScalar(s).add(new THREE.Vector3(x, y, z)); m.scale.multiplyScalar(s); u.crowd[i % 2].add(m); } };
  if (!open) for (let i = 0; i < 9; i++) { const x = X0 + 1 + (W - 2) * (i + r() * .6) / 9; if (dx0 === null || Math.abs(x - dx0) > 1.5) one(x, -.02, -Z0 + 1.05 + r() * .4, i); }
  if (!th.sky) for (let i = 0; i < 8; i++) one(X0 + 1 + (W - 2) * (i + r() * .7) / 8, 0, Z0 - 1.5 - r() * .3, i);
  for (const c of u.crowd) { bake(c); sc.add(c); }
}

// Mundos abertos: a fábrica assenta num cais sobre o rio, ou no topo de uma obra acima das nuvens.
function openGround(sc, st, u, game, th, G, wx, wz, dx0) {
  const W = game.W, H = game.H, deck = th.water ? '#8a5f3a' : '#e8b730', dk = th.water ? '#6b4729' : '#a8730f', Y = th.water ? -.62 : -1.1, h = -Y, B = (w, d, x, z) => st.add(box(w, h, d, deck, x, Y / 2 - .02, z, { r: .85, rad: 0 }), box(w + .04, .1, d + .04, dk, x, -.09, z, { r: .8, rad: 0 }));
  // saias: contorno exterior e bordas dos vazios
  B(W + 1.4, .7, 0, H / 2 + .35); B(.7, H, -W / 2 - .35, 0); B(.7, H, W / 2 + .35, 0); st.add(G(W + 1.4, 1, '#c9b48e', 0, H / 2 + .5, -.03));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (!game.void[y][x]) continue; const V = (a, b) => game.void[y + b]?.[x + a]; if (!V(0, -1)) B(1, .12, wx(x), wz(y) - .5); if (!V(-1, 0)) B(.12, 1, wx(x) - .5, wz(y)); if (!V(1, 0)) B(.12, 1, wx(x) + .5, wz(y)); if (!V(0, 1)) B(1, .12, wx(x), wz(y) + .5); }
  // pontes: tábuas sob os portões; passadeira até à porta
  for (const g of game.gates) for (let i = 0; i < 4; i++) st.add(box(1, .05, .2, i % 2 ? '#c98d52' : '#b87c42', wx(g.x), .012, wz(g.y) - .375 + i * .25, { rad: .01 }));
  if (dx0 !== null) { st.add(G(2.6, 4, '#c9b48e', dx0, H / 2 + 2, -.02)); B(2.6, .3, dx0, H / 2 + 3.9); for (const k of [-1.2, 1.2]) st.add(cyl(.07, .07, .8, dk, dx0 + k, .3, H / 2 + 3.8)); }
  const flow = `varying vec2 v;uniform float t;uniform vec3 a,b;float n(vec2 p){return sin(p.x*1.7+t)*sin(p.y*2.3-t*.8)+sin(p.x*3.1-t*1.3+p.y*1.9)*.5;}void main(){float k=n(v*.9)+n(v*2.1+3.)*.5;float f=smoothstep(.95,1.15,k);gl_FragColor=vec4(mix(mix(a,b,.5+.35*sin(v.y*.35+k*.4)),vec3(1.),f*.55),1.);\n#include <colorspace_fragment>\n}`;
  if (th.water) {
    const m = u.flow = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, a: { value: new THREE.Color('#1f8fc4') }, b: { value: new THREE.Color('#3cc0dc') } }, vertexShader: 'varying vec2 v;void main(){v=(modelMatrix*vec4(position,1.)).xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: flow });
    const w = new THREE.Mesh(new THREE.PlaneGeometry(130, 90).rotateX(-Math.PI / 2), m); w.position.y = Y; sc.add(fx(w)); st.add(box(130, .7, 14, '#b9a585', 0, -.42, -H / 2 - 8.2, { r: .9, rad: 0 }));
    // barcos com chapas, boias e nenúfares
    const boat = (x, z, c) => { const g = grp(scl(cap(.6, 1.9, c, 0, 0, 0), .42, 1, 1), box(1, .5, .7, '#fff', -.7, .5, 0), box(.7, .06, .9, c, -.7, .78, 0), ...[0, 1, 2].map(i => rot(box(.9, .6, .06, ['#f4f1ea', '#3b3d42', '#c4a29a'][i], .55, .5, -.15 + i * .15), 0, 0, .1))); g.children[0].rotation.z = Math.PI / 2; at(g, x, Y + .1, z); bake(g); sc.add(g); u.boats.push(g); };
    u.boats = []; boat(-W / 2 - 4.5, 2, '#e2503f'); boat(W / 2 + 4.6, -1.5, '#ffcf3a'); boat(-3, H / 2 + 4.6, '#3fb8a8');
    for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, x = s * (W / 2 + 1.6 + (i * 1.7) % 5), z = -H / 2 + 1 + (i * 2.3) % H; st.add(cyl(.34, .34, .04, i % 3 ? '#5fae4a' : '#7cc75a', x, Y + .03, z)); if (i % 3 === 0) st.add(sph(.12, '#ff8ab8', x, Y + .12, z)); }
  } else {
    // prédios lá em baixo, nuvens a passar e uma grua
    for (let x = -30; x <= 30; x += 4.6) for (let z = -26; z <= 18; z += 5.2) { const k = Math.abs(Math.sin(x * 3.1 + z * 1.7)), hh = 3 + k * 6; st.add(box(3, hh, 3, ['#9cc3e6', '#b5cfe8', '#86b2dc', '#c9d8ea'][k * 4 | 0], x, -15 + hh / 2, z, { r: .95, rad: 0 })); }
    for (const [x, z] of [[-W / 2, -H / 2], [W / 2, -H / 2], [-W / 2, H / 2], [W / 2, H / 2]]) st.add(box(.5, 14, .5, '#c0503a', x, -8, z, { rad: 0 }));
    for (let i = 0; i < 8; i++) st.add(box(.12, .12, 1.2, '#ffcf3a', -W / 2 + i * 2.4, 3.9, -H / 2 - 2.6), rot(box(.1, 1.1, .1, '#ffcf3a', -W / 2 + i * 2.4, 3.4, -H / 2 - 2.6), 0, 0, i % 2 ? .8 : -.8)); st.add(box(W + 4, .16, .16, '#ffcf3a', 0, 3.95, -H / 2 - 2.6), box(W + 4, .16, .16, '#ffcf3a', 0, 2.95, -H / 2 - 2.6), box(.05, 1.6, .05, '#333', 2, 2.2, -H / 2 - 2.6), box(1.8, 1.1, .2, '#f4f1ea', 2, 1, -H / 2 - 2.6, { r: .3 }));
    u.clouds = []; for (let i = 0; i < 13; i++) { const g = new THREE.Group(); for (let j = 0; j < 5; j++) g.add(sph(.7 + (j * 7 + i) % 3 * .25, '#ffffff', j * .85 - 1.7, Math.sin(j * 2 + i) * .2, Math.cos(j + i) * .4, { r: 1 })); bake(g); g.children.forEach(m => { m.castShadow = false; }); at(g, -26 + i * 4.3, i % 3 ? -3.4 - i % 4 : -2.2, -12 + (i * 5.7) % 25); g.scale.set(1.2, .7, 1); sc.add(g); u.clouds.push(g); }
  }
}

export function buildScenery(sc, game) {
  const W = game.W, H = game.H, th = THEMES[game.w - 1], r = mulberry32(game.w * 97 + game.l), X0 = -W / 2, Z0 = -H / 2, u = { th, cars: [], fans: [], lamps: [], fx: [], tm: 0 };
  sc.background = new THREE.Color(th.bg); sc.fog = new THREE.Fog(th.bg, 38, 85);
  u.hemi = new THREE.HemisphereLight(th.hemi[0], th.hemi[1], th.hemi[2]); sc.add(u.hemi);
  const sun = u.sun = new THREE.DirectionalLight(th.sun[0], th.sun[1]); sun.position.set(...th.sun[2]); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  const sh = sun.shadow.camera; sh.left = -W / 2 - 3; sh.right = W / 2 + 3; sh.top = H / 2 + 5; sh.bottom = -H / 2 - 5; sh.near = 1; sh.far = 45; sun.shadow.bias = -.0004; sun.shadow.normalBias = .025; sun.shadow.radius = 4; sc.add(sun);
  const back = u.back = new THREE.DirectionalLight('#9cc4ff', th.night ? .9 : .6); back.position.set(5, 7, -12); sc.add(back);

  // chão interior
  const [ft, rt] = floorTex(game, th);
  const floor = u.floor = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ map: ft, alphaTest: game.hasVoid ? .5 : 0, color: th.night ? '#b4acc4' : '#cfc6bc', roughnessMap: rt, roughness: 1, envMapIntensity: .9 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; sc.add(floor);

  // paredes: atrás altas com janelas; à frente só um muro baixo
  const st = new THREE.Group(), isSt = (x, y) => game.stations.some(s => s.tiles.some(t => t.x === x && t.y === y)), wx = x => X0 + x + .5, wz = y => Z0 + y + .5;
  const HB = 2.0, cap = '#f3ead6', dkTrim = th.trim;
  st.add(box(W + .1, HB, .5, th.wall, 0, HB / 2, Z0 + .22, { r: .92, rad: .04 }), box(W + .3, .12, .66, dkTrim, 0, HB + .03, Z0 + .22, { r: .6, rad: .03 }), box(W, .3, .1, dkTrim, 0, .15, Z0 + .5, { r: .7, rad: .02 }));
  for (let i = 0; i < 70; i++) st.add(box(.24, .1, .03, i % 3 ? '#d9b98e' : '#c98d62', X0 + .6 + r() * (W - 1.2), .45 + Math.floor(r() * 11) * .13, Z0 + .475, { rad: .01, r: .9 }));
  for (const [sx, k] of [[0, -1], [W - 1, 1]]) for (let y = 1; y < H; y++) if (!isSt(sx, y)) st.add(box(.5, 1.0, 1.0, th.wall, wx(sx) + k * .22, .5, wz(y), { r: .92, rad: .02 }), box(.62, .1, 1.01, dkTrim, wx(sx) + k * .22, 1.03, wz(y), { r: .6, rad: .02 }), box(.5, .02, 1, '#b8ad98', wx(sx) - k * .24, .01, wz(y), { rad: 0 }));
  // muro da frente, aberto onde fica a porta da Patroa
  const dx0 = game.hasDoor ? wx(game.door.x) : null, wallSeg = (a, b) => st.add(box(b - a, .34, .5, th.wall, (a + b) / 2, .17, -Z0 - .25, { r: .92 }), box(b - a + .1, .08, .62, dkTrim, (a + b) / 2, .36, -Z0 - .25, { r: .6, rad: .02 }));
  if (dx0 === null) wallSeg(X0, -X0); else {
    wallSeg(X0, dx0 - .72); wallSeg(dx0 + .72, -X0); const z = -Z0 - .25, pk = '#d0305a';
    st.add(box(.2, 1.62, .5, '#fff3e0', dx0 - .7, .81, z), box(.2, 1.62, .5, '#fff3e0', dx0 + .7, .81, z), box(1.75, .24, .6, pk, dx0, 1.7, z), box(1.3, .03, 3, pk, dx0, .012, z + 1.2, { r: .95, rad: 0 }), box(1.14, .035, 3, '#f0567c', dx0, .014, z + 1.2, { r: .95, rad: 0 }));
    for (const k of [-.45, 0, .45]) st.add(sph(.08, '#ffcf3a', dx0 + k, 1.88, z, { m: .5, r: .3 }));
    for (const k of [-1.15, 1.15]) st.add(cyl(.2, .15, .3, '#fff3e0', dx0 + k, .15, z + .75), sph(.26, '#5f9e48', dx0 + k, .48, z + .75), sph(.07, '#ff7aa8', dx0 + k + .1, .66, z + .9));
    const leaf = k => { const g = grp(box(.58, 1.4, .08, pk, k * .29, .74, 0), box(.36, .62, .1, '#bfe6ff', k * .29, 1.0, 0, { r: .1 }), sph(.05, '#ffcf3a', k * .49, .62, .07, { m: .5, r: .3 }), sph(.05, '#ffcf3a', k * .49, .62, -.07, { m: .5, r: .3 })); at(g, dx0 - k * .6, 0, z); return bake(g); };
    u.door = { x: dx0, z, k: 0, l: leaf(1), r: leaf(-1) }; sc.add(u.door.l, u.door.r);
  }
  for (const x of [X0 + .2, -X0 - .2]) st.add(box(.7, HB + .3, .7, dkTrim, x, (HB + .3) / 2, Z0 + .22, { r: .7 }));
  // janelas, tubos, candeeiros, cartazes, relógio, ventoinhas
  const winM = glow(th.win, th.night ? .55 : 1.0); let k = 0;
  for (let x = X0 + 2.1; x < -X0 - 1.4; x += 3.15, k++) {
    if (k % 3 !== 2) { st.add(box(1.7, .92, .12, '#5b4a3a', x, 1.36, Z0 + .46, { rad: .03 }), box(1.54, .76, .04, '#fff', x, 1.36, Z0 + .51, { mat: winM, rad: 0 }), box(.05, .8, .06, '#5b4a3a', x, 1.36, Z0 + .53, { rad: 0 }), box(1.56, .05, .06, '#5b4a3a', x, 1.36, Z0 + .53, { rad: 0 }), box(1.8, .06, .2, cap, x, .87, Z0 + .54)); }
    else {
      const c = ['#d0305a', '#2f8f86', '#e8a030'][k % 2 + (game.w % 2)];
      st.add(box(.8, .9, .04, '#fff8ea', x - .5, 1.3, Z0 + .49, { rad: .01 }), box(.7, .5, .02, c, x - .5, 1.42, Z0 + .515, { rad: 0 }), rot(box(.34, .2, .02, '#f3f1ec', x - .5, 1.42, Z0 + .53, { rad: 0 }), 0, 0, .2), box(.5, .05, .02, '#3a3340', x - .5, 1.05, Z0 + .515, { rad: 0 }), box(.36, .04, .02, '#9a917f', x - .5, .96, Z0 + .515, { rad: 0 }));
      const fan = at(grp(...[0, 1, 2, 3].map(i => rot(box(.34, .1, .02, '#d7dde3', Math.cos(i * 1.57) * .17, Math.sin(i * 1.57) * .17, 0, { rad: .01, m: .5, r: .4 }), .3, 0, i * 1.57)), sph(.05, '#333', 0, 0, .02)), x + .55, 1.35, Z0 + .56); u.fans.push(fan); sc.add(bake(fan)); st.add(box(.86, .86, .06, '#3b4048', x + .55, 1.35, Z0 + .48), tor(.4, .03, '#9aa5b1', x + .55, 1.35, Z0 + .57, { m: .6, r: .35 }));
    }
    const lx = x + 1.57, lg = glow('#ffd58a', th.night ? 3.6 : 1.8); if (lx < -X0 - 1) { st.add(box(.06, .06, .5, '#2b2f38', lx, 1.85, Z0 + .7), cyl(.05, .2, .16, '#2b2f38', lx, 1.76, Z0 + .95, { r: .5, m: .3 }), sph(.075, '#fff', lx, 1.68, Z0 + .95, { mat: lg })); u.lamps.push({ x: lx, m: lg, i: lg.emissiveIntensity }); }
  }
  st.add(rot(cyl(.055, .055, W - 1, '#c0503a', 0, .62, Z0 + .53, { r: .4, m: .3 }), 0, 0, Math.PI / 2), rot(cyl(.035, .035, W - 1, '#8f99a5', 0, .76, Z0 + .52, { r: .35, m: .6 }), 0, 0, Math.PI / 2));
  for (let x = X0 + 1.5; x < -X0 - 1; x += 2.4) st.add(cyl(.085, .085, .06, '#a33f2d', x, .62, Z0 + .53).rotateZ(Math.PI / 2));

  // exterior: passeio, relva, estrada, casas, pátio com blocos de mármore
  const G = (w, d, c, x, z, y) => { const m = box(w, .1, d, c, x, y - .05, z, { rad: 0, r: .9 }); m.castShadow = false; return m; };
  const open = th.water || th.sky; if (open) openGround(sc, st, u, game, th, G, wx, wz, dx0); else st.add(G(120, 90, th.grass, 0, 0, -.12), G(W + 3.4, H + 2.6, th.quarry ? '#cba97a' : '#b8ad9c', 0, .3, -.03));
  if (!th.sky) st.add(G(120, 4.4, th.road, 0, Z0 - 4.8, -.06), G(120, .5, '#c9c2b4', 0, Z0 - 2.4, -.02), G(120, .5, '#c9c2b4', 0, Z0 - 7.2, -.02));
  if (!th.sky) for (let x = -40; x < 40; x += 2.2) st.add(G(1.1, .14, '#f3e7c0', x, Z0 - 4.8, -.045));
  if (th.quarry) for (let k = 0; k < 4; k++) for (let x = -36; x < 38; x += 5 + r() * 2) { const c = ['#f4efe4', '#e6dcc8', '#d8c7a6', '#efe6d4'][r() * 4 | 0], hh = 1.3 + k * 1.5; st.add(box(5.4 + r() * 2, hh, 3, c, x, hh / 2, Z0 - 9.4 - k * 2.6, { r: .9, rad: .08 })); if (r() < .5) st.add(box(1.4, 1, 1.2, '#fffaf0', x + r() * 2, hh + .5, Z0 - 9.2 - k * 2.6, { r: .5 })); }
  else if (!th.sky) for (let x = -34; x < 36; x += 4.2) { const hh = 2.6 + r() * 2.4, c = ['#e8b98a', '#c7d3c0', '#e3988a', '#efe0b8', '#9fb8c8'][r() * 5 | 0], z = Z0 - 10.2; st.add(box(3.7, hh, 3, c, x, hh / 2, z, { r: .9 }), box(4, .3, 3.3, dkTrim, x, hh + .1, z, { r: .7 })); for (const dx of [-1, 0, 1]) st.add(box(.6, .75, .06, '#fff', x + dx * 1.1, hh * .62, z + 1.51, { mat: glow(r() < .6 && th.night ? '#ffc766' : '#6d8fa6', th.night ? 1.8 : .25), rad: 0 })); }
  if (!open && !th.quarry) for (let i = 0; i < 22; i++) { const l = i % 2 ? -1 : 1, x = l * (W / 2 + 3 + r() * 9), z = -H / 2 + r() * (H + 4), t = tree(1.6 + r() * 1.1, th.night ? '#2f6350' : '#5f9e48', th.night ? '#3b7758' : '#7cbc58'); if (Math.abs(x) > W / 2 + 4) { at(t, x, -.1, z); for (const c of [...t.children]) { c.position.add(t.position); st.add(c); } } }
  const marb = ['#f1f0ec', '#d9d4c8', '#8e9196', '#3b3d42', '#c4a29a', '#e8dfd0'];
  if (!open) for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) { const x = sx * (W / 2 + 1.7 + (i % 2) * 1.25), z = -H / 2 + 1.4 + Math.floor(i / 2) * 2.7; if (sx > 0 && !game.layout.flip && z > H / 2 - 5) continue; if (sx < 0 && game.layout.flip && z > H / 2 - 5) continue; st.add(rot(box(1.05, .7, .85, marb[r() * 6 | 0], x, .35, z, { r: .35, rad: .05 }), 0, (r() - .5) * .3, 0)); if (r() < .6) st.add(rot(box(.9, .55, .75, marb[r() * 6 | 0], x, .98, z, { r: .35, rad: .05 }), 0, (r() - .5) * .5, 0)); st.add(box(1.2, .08, .16, '#a9793f', x, .02, z - .25), box(1.2, .08, .16, '#a9793f', x, .02, z + .25)); }
  festa(sc, st, u, W, H, X0, Z0, th, r, dx0, open);
  if (!open) for (let i = 0; i < 4; i++) { const x = X0 + 1 + r() * (W - 2), z = -Z0 + 1; if (dx0 !== null && Math.abs(x - dx0) < 1.6) continue; st.add(cyl(.02, .13, .34, '#ff7a2e', x, .17, z, { r: .6 }), box(.3, .04, .3, '#ff7a2e', x, .02, z), cyl(.075, .09, .06, '#fff', x, .19, z)); }
  // cais da carrinha
  const tr = game.stations.find(s => s.type === 'truck'), sgn = tr.cx > W / 2 ? 1 : -1; st.add(G(9, 2.6, th.road, (tr.cx - W / 2) + sgn * 4.6, tr.cy - H / 2, -.02));
  sc.add(bake(st));

  // trânsito
  const cols = ['#e2503f', '#3f7fd8', '#f2bc2b', '#4fb06a', '#f4f0e7', '#8456db'];
  if (!th.sky) for (let i = 0; i < 5; i++) { const dir = i % 2 ? 1 : -1, c = car(cols[r() * 6 | 0], i % 3 === 2); c.position.set(-30 + r() * 60, -.06, Z0 - 4.8 + dir * 1.05); c.rotation.y = dir > 0 ? 0 : Math.PI; sc.add(c); u.cars.push({ c, v: dir * (3 + r() * 2.4) }); }

  // luzes pontuais quentes sobre as zonas de trabalho
  u.pts = []; const n = 4; for (let i = 0; i < n; i++) { const p = new THREE.PointLight('#ffc27a', th.lamp, 11, 1.7); p.position.set(X0 + W * (i + .5) / n, 2.9, (i % 2 ? 1 : -1) * H * .16); sc.add(p); u.pts.push(p); }
  u.red = new THREE.PointLight('#ff2a1a', 0, 30, 1); u.red.position.set(0, 4, 0); sc.add(u.red);

  // raios de luz e poeira no ar
  const sm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(th.sun[0]) }, a: { value: th.shaft }, t: { value: 0 } },
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 v;uniform vec3 c;uniform float a,t;void main(){float e=smoothstep(0.,.35,v.x)*smoothstep(1.,.65,v.x);float s=.75+.25*sin(v.x*22.+t*.4);gl_FragColor=vec4(c,a*e*s*smoothstep(0.,.5,v.y)*smoothstep(1.,.75,v.y));}' });
  u.shaft = sm; for (let i = 0; i < 4; i++) { const m = fx(new THREE.Mesh(new THREE.PlaneGeometry(2.6, 9), sm)); m.position.set(X0 + W * (i + .4) / 4, 2.7, -1 + (i % 2) * 1.6); m.rotation.set(-.35, 0, th.sun[2][0] < 0 ? -.55 : .55); m.renderOrder = 5; sc.add(m); }
  const N = 130, pos = new Float32Array(N * 3); for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - .5) * W; pos[i * 3 + 1] = Math.random() * 3.4; pos[i * 3 + 2] = (Math.random() - .5) * H; }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  u.air = new THREE.Points(pg, new THREE.PointsMaterial({ color: th.sun[0], size: .035, transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending })); u.air.frustumCulled = false; sc.add(u.air);
  // chuva em riscos, raio e estado do céu
  const RN = 620, rp = new Float32Array(RN * 6); u.drops = Array.from({ length: RN }, () => [(Math.random() - .5) * (W + 24), Math.random() * 11, (Math.random() - .5) * (H + 16)]);
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); u.rain = fx(new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: '#d6ecff', transparent: true, opacity: 0, depthWrite: false }))); u.rain.frustumCulled = false; u.rain.visible = false; sc.add(u.rain);
  u.boltM = new THREE.MeshBasicMaterial({ color: '#f3f0ff' }); u.boltG = new THREE.Group(); u.boltG.visible = false; sc.add(u.boltG); u.flash = 0; u.sc = sc; u.bg0 = new THREE.Color(th.bg); u.wx = { ...SKYV[game.wx] }; u.Z0 = Z0; u.W = W;
  u.inside = (x, z) => Math.abs(x) < W / 2 && Math.abs(z) < H / 2;
  return u;
}

const GREY = new THREE.Color('#5d6874'), MIST = new THREE.Color('#c9d3da');
export function strike(u) {
  u.flash = 1; u.boltG.clear(); let x = (Math.random() - .5) * u.W * .9, y = 9, z = u.Z0 - 3 - Math.random() * 3; const P = [[x, y, z]]; while (y > 0) P.push([x += (Math.random() - .5) * 1.5, y -= .8 + Math.random() * .7, z]);
  for (let i = 1; i < P.length; i++) { const a = new THREE.Vector3(...P[i - 1]), b = new THREE.Vector3(...P[i]), m = new THREE.Mesh(new THREE.CylinderGeometry(.045, .06, a.distanceTo(b), 5), u.boltM); m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize()); u.boltG.add(fx(m)); }
}
export function tickScenery(u, dt, dark, alarm, wx = 'sun') {
  const S = u.wx, T = SKYV[wx], ks = 1 - Math.exp(-dt * .9); for (const k in T) S[k] += (T[k] - S[k]) * ks;
  u.flash = Math.max(0, u.flash - dt * 2.6); u.boltG.visible = u.flash > .55; const fl = u.flash > .8 || (u.flash > .35 && u.flash < .55) ? 1 : u.flash * .4;
  u.sc.background.copy(u.bg0).lerp(GREY, S.grey * (u.th.night ? .35 : .8)); u.sc.fog.color.copy(u.sc.background).lerp(MIST, Math.max(0, (30 - S.near) / 30) * (u.th.night ? .25 : .7)); u.sc.fog.near = S.near; u.sc.fog.far = S.far;
  u.rain.visible = S.wet > .02; if (u.rain.visible) { u.rain.material.opacity = S.wet * .55; const a = u.rain.geometry.attributes.position.array, v = (13 + S.wet * 6) * dt; u.drops.forEach((d, i) => { d[1] -= v; d[0] -= v * .16; if (d[1] < (u.inside(d[0], d[2]) ? 2.4 : 0)) { d[1] = 9 + Math.random() * 2; d[0] = (Math.random() - .5) * (u.W + 26); } a[i * 6] = d[0]; a[i * 6 + 1] = d[1]; a[i * 6 + 2] = d[2]; a[i * 6 + 3] = d[0] + .07; a[i * 6 + 4] = d[1] + .42; a[i * 6 + 5] = d[2]; }); u.rain.geometry.attributes.position.needsUpdate = true; }
  u.tm += dt; u.shaft.uniforms.t.value = u.tm;
  if (u.flow) u.flow.uniforms.t.value = u.tm; if (u.crowd) u.crowd.forEach((c, i) => { c.position.y = Math.max(0, Math.sin(u.tm * 5.2 + i * Math.PI)) * .09; });
  if (u.boats) u.boats.forEach((b, i) => { b.position.y = -.5 + Math.sin(u.tm * 1.3 + i * 2) * .06; b.rotation.z = Math.sin(u.tm + i) * .03; }); if (u.clouds) u.clouds.forEach((c, i) => { c.position.x += dt * (.25 + i % 3 * .12); if (c.position.x > 30) c.position.x = -30; });
  for (const c of u.cars) { c.c.position.x += c.v * dt * S.jam; if (Math.abs(c.c.position.x) > 34) c.c.position.x = -Math.sign(c.v) * 34; c.c.position.y = -.06 + Math.sin(u.tm * 9 + c.v) * .008; }
  for (const f of u.fans) f.rotation.z -= dt * (dark > .5 ? .6 : 7);
  const p = u.air.geometry.attributes.position, a = p.array;
  for (let i = 0; i < p.count; i++) { a[i * 3 + 1] += dt * .05 * (1 + (i % 3)); a[i * 3] += Math.sin(u.tm * .4 + i) * dt * .06; if (a[i * 3 + 1] > 3.4) a[i * 3 + 1] = 0; } p.needsUpdate = true;
  // apagão: a luz da fábrica cai e ficam os frontais e a luz de emergência
  const L = 1 - dark, th = u.th; u.hemi.intensity = th.hemi[2] * S.hemi * (.16 + .84 * L) + fl * 2.2; u.sun.intensity = th.sun[1] * S.sun * (.10 + .90 * L) + fl * 1.5; u.shaft.uniforms.a.value = th.shaft * S.shaft * L;
  for (const q of u.pts) q.intensity = (th.lamp + S.grey * 9) * L; for (const q of u.lamps) q.m.emissiveIntensity = q.i * (dark > .02 && dark < .98 ? Math.random() : L);
  u.red.intensity = dark * (7 + Math.sin(u.tm * 5) * 6) + alarm * (4 + Math.sin(u.tm * 9) * 4);
}
