// Elenco e animação. Tudo original: operadores de cabeça grande e corpo curto, com membros articulados, rosto vivo e roupa de trabalho atual.
import * as THREE from 'three';
import { box, cyl, sph, cap, tor, lathe, tube, rot, scl, grp, at, bake, glow, mat } from './kit.js';

export const CAST = [
  { id: 'luiz', name: 'Luiz', skin: '#eeb896', hair: '#1d1512', style: 'bald', gear: 'rect', full: true, helmet: null, wear: { top: '#1f2f5c', pants: '#26272d', shoe: '#55524d' } },
  { id: 'duda', name: 'Duda', skin: '#c98d63', hair: '#2a1b18', style: 'pony', gear: 'phones', helmet: '#ffffff' },
  { id: 'nilo', name: 'Nilo', skin: '#7a4a30', hair: '#17110f', style: 'fade', gear: 'glasses', beard: true, helmet: '#ffd23c' },
  { id: 'cora', name: 'Cora', skin: '#f3c6a2', hair: '#c8502a', style: 'braids', gear: 'scarf', freckles: true, helmet: '#36d1c4' },
  { id: 'tito', name: 'Tito', skin: '#e0a878', hair: '#5a3a20', style: 'curly', gear: 'goggles', helmet: '#ff7a3d' },
  { id: 'bia', name: 'Bia', skin: '#5d3726', hair: '#1c1213', style: 'puffs', gear: 'visor', helmet: null },
  { id: 'kai', name: 'Kai', skin: '#edbd92', hair: '#e9e3f5', style: 'swept', gear: 'mask', helmet: null },
];
export const PCOL = ['#3F7FD8', '#D8503F', '#4FB06A', '#E8B730'];
const NPC = {
  giro: { skin: '#8f5b3c', hair: '#3A2A22', style: 'curlytop', top: '#F2B84B', pants: '#3b4a78', shoe: '#ffffff', apron: '#7C6FD1', grin: true },
  resm: { skin: '#eebd9a', hair: '#e8e6e2', style: 'old', top: '#6B6F76', pants: '#6B6F76', shoe: '#4a3728', apron: '#E07A5F', cap: '#7A5A3A', stache: true, brow: '#e8e6e2' },
  patroa: { skin: '#f6cfae', hair: '#F2D16B', style: 'bob', top: '#FFFFFF', pants: '#f7f4ee', shoe: '#d0305a', suit: true, lips: true },
};
const CLIENTS = [
  { skin: '#f0c39d', hair: '#4b2f22', style: 'fade', top: '#4a7fb0', beard: true }, { skin: '#9a6544', hair: '#1b1412', style: 'puffs', top: '#e0633e', lips: true },
  { skin: '#e9b48c', hair: '#8d8f96', style: 'old', top: '#597a52', stache: true }, { skin: '#f7d3b6', hair: '#a4452c', style: 'bob', top: '#7b58b0', lips: true },
  { skin: '#6b4230', hair: '#120d0c', style: 'fade', top: '#e8b730', specs: true }, { skin: '#eec09a', hair: '#241a1a', style: 'pony', top: '#2f9e8f', specs: true, lips: true },
];

const EYE = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .25 });
function face(head, d) {
  const L = [], brow = d.brow || d.hair;
  for (const k of [-1, 1]) {
    const e = grp(scl(sph(.058, '#fff', 0, 0, 0, { mat: EYE }), 1, 1.22, .5), scl(sph(.035, d.style === 'bob' ? '#2f7f8f' : '#3b2417', -k * .006, -.002, .022, { r: .2 }), 1, 1.15, .5), scl(sph(.02, '#0c0808', -k * .006, -.002, .034, { r: .15 }), 1, 1.15, .5), sph(.011, '#fff', -k * .006 + .014, .02, .043, { mat: glow('#ffffff', .8) }));
    at(e, k * .085, .015, .192); e.rotation.y = k * .3; head.add(e); L.push(e);
  }
  const bl = rot(box(.085, .024, .03, brow, 0, 0, 0), 0, -.3, .08), br = rot(box(.085, .024, .03, brow, 0, 0, 0), 0, .3, -.08);
  const bL = at(grp(bl), -.09, .115, .2), bR = at(grp(br), .09, .115, .2);
  head.add(bL, bR, scl(sph(.028, d.skin, 0, -.035, .232), 1.1, .9, .9), scl(sph(.05, d.skin, -.228, -.01, 0), .5, 1, .8), scl(sph(.05, d.skin, .228, -.01, 0), .5, 1, .8));
  for (const k of [-1, 1]) head.add(scl(sph(.036, '#ff8d7a', k * .145, -.055, .172, { r: .9 }), 1, .6, .3));
  const lip = d.lips ? '#c23350' : '#7a2f28';
  const m = {
    smile: tube([[-.055, .008, .216], [-.028, -.018, .23], [0, -.026, .234], [.028, -.018, .23], [.055, .008, .216]], .0095, lip),
    open: grp(scl(sph(.05, '#5a1620', 0, -.012, .208), 1, .78, .42), scl(sph(.034, '#ff8f8f', 0, -.032, .218), 1, .45, .4), box(.06, .016, .012, '#ffffff', 0, .013, .226)),
    sad: tube([[-.045, -.03, .216], [0, -.004, .234], [.045, -.03, .216]], .0095, lip),
    oh: scl(sph(.028, '#5a1620', 0, -.012, .224), 1, 1.25, .4),
  };
  const mo = at(new THREE.Group(), 0, -.092, 0); for (const k in m) { const g = grp(m[k]); m[k] = g; mo.add(g); g.visible = k === 'smile'; } head.add(mo);
  return { eyes: L, brows: [bL, bR], mouths: m };
}
function hair(head, d) {
  const c = d.hair, o = { r: .55 }, H = (r, x, y, z, a = 1, b = 1, e = 1) => head.add(scl(sph(r, c, x, y, z, o), a, b, e));
  const cap0 = () => head.add(rot(at(scl(sph(.242, c, 0, 0, 0, { ...o, arc: 1.75 }), 1.02, 1.04, 1.04), 0, .015, -.018), -.28));
  switch (d.style) {
    case 'pony': cap0(); H(.075, 0, .1, -.27); H(.085, 0, .0, -.33, .8, 1.5, .8); H(.055, 0, -.12, -.345, .7, 1.3, .7); break;
    case 'fade': cap0(); break;
    case 'braids': cap0(); for (const k of [-1, 1]) for (let i = 0; i < 4; i++) H(.052 - i * .005, k * (.225 + i * .006), -.06 - i * .07, -.03 + i * .012); break;
    case 'curly': cap0(); for (let i = 0; i < 11; i++) { const a = i / 11 * 6.28; H(.065, Math.cos(a) * .2, .05 + Math.sin(i * 2.1) * .03 + (Math.sin(a) > .3 ? .1 : 0), Math.sin(a) * .2 - .03); } break;
    case 'curlytop': cap0(); for (let i = 0; i < 16; i++) { const a = i * 2.4, r = .045 + i * .0095; H(.068, Math.cos(a) * r, .225 - r * .28, Math.sin(a) * r + .02); } break;
    case 'puffs': cap0(); H(.125, -.19, .19, -.07); H(.125, .19, .19, -.07); H(.05, 0, .21, .1, 2.6, .5, .8); break;
    case 'swept': cap0(); for (let i = 0; i < 6; i++) head.add(rot(scl(sph(.075, c, -.13 + i * .052, .185 + Math.sin(i / 5 * 3.1) * .045, .1 - i * .012, o), .8, .75, 1.6), -.5, .5, .1)); break;
    case 'bob': cap0(); H(.15, -.17, -.03, -.05, .7, 1.35, 1.1); H(.15, .17, -.03, -.05, .7, 1.35, 1.1); H(.19, 0, -.01, -.13, 1.1, 1.15, .75); head.add(rot(scl(sph(.11, c, -.07, .185, .13, o), 1.6, .55, .8), .3, 0, .35)); break;
    case 'old': for (const k of [-1, 1]) { H(.075, k * .2, .02, -.06, .6, 1.1, 1.3); } H(.12, 0, 0, -.17, 1.5, .8, .5); break;
  }
}
function helmet(head, d, lamp) {
  const c = d.helmet || '#ffffff', o = { r: .28 };
  const h = grp(scl(sph(.27, c, 0, 0, 0, { ...o, arc: 1.5 }), 1, 1, 1.08), scl(cyl(.275, .285, .028, c, 0, .012, .02, o), 1, 1, 1.13), scl(cyl(.13, .2, .02, c, 0, .008, .24, o), 1.15, 1, .8));
  for (const x of [-.075, 0, .075]) h.add(rot(at(scl(tor(.27, .013, c, 0, 0, 0, { ...o, arc: 2.3 }), 1.06, 1, 1), x, 0, 0), 0, Math.PI / 2, 0).rotateZ(.42));
  h.add(box(.1, .075, .05, '#23262d', 0, .12, .268, { r: .4 }), rot(cyl(.028, .032, .04, '#eee', 0, .12, .305, { mat: lamp }), Math.PI / 2));
  h.add(box(.3, .02, .012, '#2b2f38', 0, .045, .27));
  at(h, 0, .085, -.012); h.rotation.x = -.1; head.add(h);
}
function gear(head, d, col) {
  const dk = '#22252c';
  switch (d.gear) {
    case 'phones': head.add(rot(at(tor(.262, .02, dk, 0, 0, 0, { arc: Math.PI }), 0, .07, -.01), 0, 0, 0)); for (const k of [-1, 1]) head.add(rot(cyl(.075, .075, .06, col, k * .252, 0, 0, { r: .35 }), 0, 0, Math.PI / 2), rot(cyl(.05, .05, .07, dk, k * .256, 0, 0), 0, 0, Math.PI / 2)); break;
    case 'glasses': for (const k of [-1, 1]) head.add(rot(at(scl(tor(.066, .011, dk), 1.1, .95, 1), k * .086, .012, .236), 0, k * .25, 0)); head.add(box(.04, .012, .012, dk, 0, .02, .248)); break;
    case 'goggles': head.add(scl(tor(.245, .02, dk, 0, .1, 0, {}), 1, 1, 1).rotateX(Math.PI / 2 - .12)); for (const k of [-1, 1]) head.add(rot(cyl(.062, .066, .05, dk, k * .07, .122, .235, { r: .4 }), Math.PI / 2 - .2), rot(cyl(.05, .05, .054, '#ffb52e', k * .07, .122, .24, { r: .1, m: .3 }), Math.PI / 2 - .2)); break;
    case 'rect': for (const k of [-1, 1]) {
      const g = at(new THREE.Group(), k * .088, .012, .238), W2 = .064, H2 = .047, q = { r: .25, rad: .006 };
      g.add(box(W2 * 2 + .014, .02, .02, '#111216', 0, H2, 0, q), box(W2 * 2 - .006, .013, .016, '#111216', 0, -H2, 0, q), box(.014, H2 * 2 - .004, .018, '#111216', -W2, 0, 0, q), box(.014, H2 * 2 - .004, .018, '#111216', W2, 0, 0, q));
      g.rotation.y = k * .22; head.add(g, rot(box(.012, .016, .24, '#111216', k * .205, .032, .115, q), 0, -k * .32, 0));
    } head.add(box(.045, .014, .016, '#111216', 0, .03, .25, { r: .25 })); break;
    case 'visor': head.add(at(tor(.25, .024, col, 0, 0, 0), 0, .09, -.01).rotateX(Math.PI / 2 - .1), rot(scl(cyl(.2, .22, .018, col, 0, .1, .2, { r: .35 }), 1.1, 1, .85), .16)); break;
  }
}

// kind: 'op' (look = índice do elenco, color = cor do jogador), 'giro', 'resm', 'patroa' ou 'client'.
export function makeChar(kind, color = '#3F7FD8', look = 0) {
  const op = kind === 'op', d = op ? CAST[look % CAST.length] : kind === 'client' ? CLIENTS[look % CLIENTS.length] : NPC[kind];
  const root = new THREE.Group(), body = new THREE.Group(), torso = at(new THREE.Group(), 0, .36, 0), head = at(new THREE.Group(), 0, .56, .01);
  const wr = op && d.wear, uni = op && !wr;   // roupa própria ou a jardineira da equipa
  const top = wr ? wr.top : op ? '#e9ecf2' : d.top, pants = wr ? wr.pants : op ? color : d.pants || '#3a4056', shoe = wr ? wr.shoe : op ? '#ffffff' : d.shoe || '#333', glove = uni ? '#2c313b' : d.skin;
  const lamp = glow('#fff2c4', 1.2);
  // tronco: camisola + jardineira (ou bata / fato), colete refletor e cinto de ferramentas
  torso.add(scl(lathe([[0, 0], [.17, .005], [.19, .06], [.182, .16], [.172, .25], [.13, .325], [.06, .35], [0, .352]], top, 0, 0, 0, { r: .85 }), 1, 1, .82));
  if (wr) {
    // polo com gola, carcela e botões; cinto e calças de trabalho
    torso.add(scl(lathe([[0, -.02], [.196, -.015], [.204, .05], [.196, .15], [.18, .25], [.135, .325], [.07, .35], [0, .35]], top, 0, 0, 0, { r: .9 }), 1.04, 1, .88));
    torso.add(scl(lathe([[0, -.05], [.16, -.045], [.187, -.01], [.187, .012], [0, .012]], pants, 0, 0, 0, { r: .85 }), 1.04, 1, .88), scl(tor(.196, .009, '#16203f', 0, -.008, 0), 1.04, .88, 1).rotateX(Math.PI / 2));
    for (const k of [-1, 1]) torso.add(rot(box(.105, .05, .022, '#263a70', k * .058, .312, .112, { r: .9, rad: .01 }), -.75, k * .35, -k * .42));
    torso.add(at(scl(tor(.098, .024, '#263a70', 0, 0, 0, { r: .9 }), 1.05, .95, 1), 0, .33, -.005).rotateX(Math.PI / 2 - .22), rot(box(.036, .11, .012, '#1a2850', 0, .235, .158, { r: .9 }), -.26), sph(.008, '#0f1730', 0, .262, .16), sph(.008, '#0f1730', 0, .218, .172));
  }
  if (uni) {
    torso.add(scl(lathe([[0, -.045], [.15, -.04], [.182, .03], [.188, .09], [.184, .15], [0, .15]], pants, 0, 0, 0, { r: .8 }), 1, 1, .84), box(.2, .15, .04, pants, 0, .19, .137, { r: .8 }));
    for (const k of [-1, 1]) torso.add(rot(box(.042, .2, .02, pants, k * .092, .27, .125, { r: .8 }), -.42, 0, 0), rot(box(.042, .24, .02, pants, k * .092, .25, -.14, { r: .8 }), .28), sph(.018, '#ffd45a', k * .08, .235, .162, { r: .3, m: .7 }));
    torso.add(scl(tor(.188, .017, '#f5ff7a', 0, .095, 0, { r: .35 }), 1, .84, 1).rotateX(Math.PI / 2), box(.09, .06, .016, '#ffffff', 0, .185, .16), box(.05, .02, .02, color, 0, .185, .163));
    torso.add(scl(tor(.176, .021, '#7a4b2a', 0, .022, 0), 1, .85, 1).rotateX(Math.PI / 2), box(.06, .09, .05, '#7a4b2a', .172, -.03, .04), box(.018, .08, .018, '#c9ced6', .175, .04, .04, { m: .6, r: .3 }), box(.05, .07, .05, '#7a4b2a', -.172, -.025, .04));
    // gola do capuz
    torso.add(at(scl(tor(.115, .04, top, 0, 0, 0, { r: .9 }), 1.05, .95, 1), 0, .315, -.02).rotateX(Math.PI / 2 - .25), rot(scl(sph(.13, top, 0, .27, -.15, { r: .9 }), 1, .85, .55), .3));
  } else if (d.apron) torso.add(box(.25, .28, .03, d.apron, 0, .15, .152, { r: .8 }), box(.14, .07, .02, '#ffffff', 0, .1, .172), rot(tor(.11, .013, d.apron, 0, .29, .02), Math.PI / 2 - .6));
  else if (d.suit) { torso.add(scl(cyl(.13, .235, .2, d.top, 0, .0, 0, { r: .6 }), 1, 1, .85), rot(box(.05, .19, .02, '#ece7de', -.052, .24, .135), -.3, 0, .28), rot(box(.05, .19, .02, '#ece7de', .052, .24, .135), -.3, 0, -.28), sph(.017, '#e8b730', 0, .13, .158, { m: .8, r: .25 }), box(.045, .045, .02, '#d0305a', .1, .22, .135), scl(tor(.09, .012, '#f6e7c0', 0, .325, .02, { m: .6, r: .3 }), 1, 1, 1).rotateX(1.2)); }
  if (op && d.gear === 'scarf') torso.add(at(scl(tor(.11, .045, '#ff5d73', 0, 0, 0, { r: .9 }), 1.05, 1, 1.1), 0, .335, 0).rotateX(Math.PI / 2 - .1), rot(box(.08, .13, .03, '#ff5d73', .06, .25, .165, { r: .9 }), -.2, 0, .2));
  if (op && d.gear === 'mask') torso.add(rot(scl(cyl(.1, .12, .08, '#20242c', 0, .345, .035, { r: .8 }), 1.1, 1, 1), .2));
  torso.add(cyl(.062, .07, .08, d.skin, 0, .365, 0, { r: .65 }));
  // cabeça
  head.add(scl(sph(.238, d.skin, 0, 0, 0, { r: .62, seg: 28, seg2: 22 }), 1, .98, .95), scl(sph(.15, d.skin, 0, -.1, .045, { r: .62 }), 1.12, .8, 1));
  const f = face(head, d); hair(head, d);
  if (d.beard) head.add(scl(sph(.17, d.hair, 0, -.125, .03, { r: .85 }), 1.12, .72, 1), scl(sph(.05, d.skin, 0, -.1, .185, { r: .62 }), 1.35, .62, .6));
  if (d.full) {
    // barba cheia: queixo, patilhas até às orelhas e bigode
    const B = (r, x, y, z, a, b, c) => head.add(scl(sph(r, d.hair, x, y, z, { r: .95 }), a, b, c));
    B(.185, 0, -.135, .022, 1.13, .74, 1.06); B(.1, 0, -.215, .085, 1.15, .7, .95);
    for (const k of [-1, 1]) { B(.07, k * .19, -.07, .045, .55, 1.35, .95); head.add(rot(scl(sph(.05, d.hair, k * .043, -.066, .222, { r: .95 }), 1.35, .42, .5), 0, 0, -k * .28)); }
    head.add(scl(sph(.03, '#d98a80', 0, -.112, .216, { r: .5 }), 1.5, .5, .5));
  }
  if (d.stache) for (const k of [-1, 1]) head.add(rot(scl(sph(.055, d.hair, k * .05, -.072, .222, { r: .8 }), 1.35, .62, .6), 0, 0, -k * .35));
  if (d.freckles) for (const [x, y] of [[-.13, -.02], [-.1, -.035], [.13, -.02], [.1, -.035]]) head.add(sph(.008, '#c2713f', x, y, .205));
  if (d.specs) for (const k of [-1, 1]) head.add(rot(at(tor(.062, .009, '#2a2a30'), k * .086, .012, .236), 0, k * .25, 0));
  if (d.grin) f.base = 'open';
  if (d.lips) for (const k of [-1, 1]) head.add(sph(.02, '#f4d060', k * .24, -.075, .01, { m: .8, r: .2 }));
  if (op) { if (d.helmet) helmet(head, d, lamp); gear(head, d, color); }
  if (d.cap) head.add(scl(sph(.25, d.cap, 0, .07, -.01, { arc: 1.45, r: .9 }), 1.03, .85, 1.05), rot(scl(cyl(.15, .17, .022, d.cap, 0, .1, .2, { r: .9 }), 1.15, 1, .9), .15));
  torso.add(head);
  // braços e pernas articulados
  const arm = k => {
    const el = at(grp(cap(wr ? .043 : .047, .1, wr ? d.skin : op ? top : d.top, 0, -.062, 0, { r: .85 }), wr ? tor(.044, .009, color, 0, -.118, 0).rotateX(Math.PI / 2) : tor(.045, .012, op ? color : d.top, 0, -.115, 0).rotateX(Math.PI / 2), sph(.06, glove, 0, -.165, .005, { r: .7 }), rot(scl(sph(.026, glove, -k * .045, -.15, .025, { r: .7 }), 1, 1.5, 1), 0, 0, -k * .5)), 0, -.15, 0);
    const sh = at(grp(sph(.058, top, 0, 0, 0, { r: .85 }), cap(.051, wr ? .07 : .11, top, 0, wr ? -.06 : -.075, 0, { r: .85 }), wr && cyl(.06, .064, .03, '#263a70', 0, -.118, 0, { r: .9 }), el), k * .185, .27, 0); sh.userData.el = el; torso.add(sh); return sh;
  };
  const leg = k => {
    const kn = at(grp(cap(.06, .09, pants, 0, -.05, 0, { r: .8 }), scl(sph(.075, shoe, 0, -.142, .035, { r: .5 }), .92, .66, 1.4), box(.13, .035, .215, uni ? '#ff8a3c' : wr ? '#1a1a1c' : '#2a2a2e', 0, -.178, .035, { r: .6 }), uni && box(.1, .015, .06, color, 0, -.105, .08), wr && cyl(.066, .07, .06, shoe, 0, -.108, .008, { r: .8 }), ...(wr ? [-.13, -.112].map(y => box(.055, .008, .02, '#c9b27a', 0, y, .075 - (y + .13) * .8)) : [])), 0, -.15, 0);
    const hp = at(grp(cap(.068, .08, pants, 0, -.06, 0, { r: .8 }), ...(wr ? [box(.03, .085, .09, '#2f3138', k * .07, -.09, .005, { r: .9, rad: .008 }), box(.036, .026, .098, '#383a42', k * .071, -.055, .005, { r: .9, rad: .008 })] : []), kn), k * .085, .35, 0); hp.userData.el = kn; body.add(hp); return hp;
  };
  const u = root.userData = { kind, body, torso, head, face: f, lamp, aL: arm(1), aR: arm(-1), lL: leg(1), lR: leg(-1), ph: Math.random() * 6, blink: 2, look: 0, pose: {}, mouth: '', hold: at(new THREE.Group(), 0, .6, .4) };
  if (kind === 'patroa') { const pap = at(grp(box(.2, .26, .02, '#7a4b2a'), box(.17, .22, .012, '#ffffff', 0, -.005, .014), box(.06, .02, .02, '#c9ced6', 0, .115, .016), ...[0, 1, 2, 3].map(i => box(.12, .01, .004, '#9aa0aa', 0, .05 - i * .04, .021))), 0, -.17, .07); pap.rotation.x = -1.2; u.aL.userData.el.add(pap); }
  body.add(torso); root.add(body);
  if (kind === 'giro' || kind === 'resm') scl(root, .93);
  bake(root, { rim: 'char' }); root.add(u.hold);
  if (op) { const sp = new THREE.SpotLight('#fff0c8', 0, 7, .55, .6, 1.2); sp.position.set(0, .3, .1); sp.target.position.set(0, -.35, 2); head.add(sp, sp.target); u.spot = sp; }
  return root;
}

const damp = (a, b, k) => a + (b - a) * k;
// s: { v (0..1.5), run, carry: 'slab'|'piece'|null, work, stun, cheer, sad, toss, talk, angry, wait, happy }
export function animChar(ch, s, dt) {
  const u = ch.userData, P = u.pose, k = 1 - Math.exp(-dt * 16), T = {}; u.ph += dt * (s.v > .1 ? 9.5 + s.v * 4 : 2.4);
  const c = Math.sin(u.ph), cc = Math.cos(u.ph), mv = Math.min(1, s.v * 1.3);
  Object.assign(T, { y: 0, lean: 0, roll: 0, twist: 0, hx: 0, hy: 0, hz: 0, aLx: .06, aLz: .16, eL: -.25, aRx: .06, aRz: -.16, eR: -.25, lL: 0, kL: 0, lR: 0, kR: 0, sq: 1, arm: 1 });
  if (mv > .05) {
    T.y = Math.abs(cc) * .055 * mv; T.lean = .12 * mv + (s.run ? .3 : 0); T.roll = c * .05 * mv; T.twist = c * .16 * mv; T.hy = -c * .1;
    T.lL = -c * .85 * mv; T.lR = c * .85 * mv; T.kL = Math.max(0, cc) * 1.15 * mv; T.kR = Math.max(0, -cc) * 1.15 * mv;
    T.aLx = c * .9 * mv; T.aRx = -c * .9 * mv; T.eL = T.eR = -.9;
  } else { T.sq = 1 + c * .012; T.aLz = .17 + c * .02; T.aRz = -.17 - c * .02; T.hy = Math.sin(u.ph * .23) * .22; }
  if (s.carry === 'slab') { T.aLx = T.aRx = -2.85; T.aLz = .3; T.aRz = -.3; T.eL = T.eR = -.18; T.arm = 1.45; T.lean = mv * .04; T.hx = .1; T.roll *= 1.8; }
  else if (s.carry) { T.aLx = T.aRx = -1.02; T.aLz = .05; T.aRz = -.05; T.eL = T.eR = -.55; T.lean = -.07 + mv * .06; T.arm = 1.1; }
  if (s.work) { const q = Math.sin(u.ph * 6.2); T.aLx = -1.25 + q * .3; T.aRx = -1.25 - q * .3; T.eL = T.eR = -.45; T.lean = .22; T.y = Math.abs(q) * .012; T.hx = .15; }
  if (s.toss > 0) { T.aLx = T.aRx = -1.9; T.eL = T.eR = -.1; T.lean = .3; }
  if (s.wait) { T.aLx = T.aRx = -.72; T.aLz = -.5; T.aRz = .5; T.eL = T.eR = -1.75; T.hy = Math.sin(u.ph * 1.8) * .35; T.hx = .1; T.kR = 0; }
  if (s.crossed) { T.aLx = T.aRx = -.95; T.aLz = -.42; T.aRz = .42; T.eL = T.eR = -1.55; T.hy = Math.sin(u.ph * 1.3) * .22; T.hx = -.06; T.lR = -Math.max(0, Math.sin(u.ph * 4)) * .3; T.roll = .04; }
  if (s.thumb) { T.aRx = -1.55; T.eR = -.9; T.aRz = -.25; T.y = Math.abs(Math.sin(u.ph * 2)) * .07; }
  if (s.cheer > 0) { const j = Math.abs(Math.sin(s.cheer * 7.5)); T.y = j * .2; T.aLx = T.aRx = -2.8; T.aLz = .5 + j * .2; T.aRz = -.5 - j * .2; T.eL = T.eR = -.3; T.kL = T.kR = j * .7; T.lL = T.lR = -j * .35; T.hx = -.2; if (s.carry) { T.aLx = T.aRx = -1.02; T.aLz = .05; T.aRz = -.05; } }
  else if (s.sad > 0) { T.hx = .42; T.lean = .2; if (!s.carry) { T.aLx = T.aRx = -2.5; T.aLz = -.15; T.aRz = .15; T.eL = T.eR = -1.25; } }
  if (s.stun > 0) { T.lean = -1.42; T.y = .05; T.aLz = 1.25; T.aRz = -1.25; T.aLx = T.aRx = 0; T.lL = -.35; T.lR = -.15; T.hx = .25; T.hz = Math.sin(u.ph * 3) * .2; }
  for (const n in T) P[n] = P[n] === undefined ? T[n] : damp(P[n], T[n], n === 'y' && mv > .05 ? 1 : k);
  u.body.position.y = P.y; u.body.rotation.x = s.stun > 0 || P.lean < -.3 ? P.lean : 0; u.torso.rotation.set(P.lean < -.3 ? 0 : P.lean, P.twist, P.roll); u.torso.scale.set(2 - P.sq, P.sq, 2 - P.sq);
  u.head.rotation.set(P.hx - P.lean * (P.lean > 0 ? .7 : 0), P.hy - P.twist, P.hz - P.roll);
  u.aL.rotation.set(P.aLx, 0, P.aLz); u.aR.rotation.set(P.aRx, 0, P.aRz); u.aL.userData.el.rotation.x = P.eL; u.aR.userData.el.rotation.x = P.eR; u.aL.scale.y = u.aR.scale.y = P.arm;
  u.lL.rotation.x = P.lL; u.lR.rotation.x = P.lR; u.lL.userData.el.rotation.x = P.kL; u.lR.userData.el.rotation.x = P.kR;
  // rosto: piscar, sobrancelhas e boca
  if ((u.blink -= dt) < -.13) u.blink = 1.4 + Math.random() * 3.2;
  const eye = s.stun > 0 ? .25 : u.blink < 0 ? .08 : s.cheer > 0 ? .55 : s.angry ? .72 : 1; for (const e of u.face.eyes) e.scale.y = damp(e.scale.y, eye, .6);
  const b = s.angry || s.wait ? .42 : s.sad > 0 || s.stun > 0 ? -.4 : 0, up = s.cheer > 0 ? .03 : s.angry || s.wait ? -.022 : 0;
  u.face.brows[0].rotation.z = damp(u.face.brows[0].rotation.z, -b, k); u.face.brows[1].rotation.z = damp(u.face.brows[1].rotation.z, b, k); for (const q of u.face.brows) q.position.y = damp(q.position.y, .115 + up, k);
  const mouth = s.stun > 0 ? 'oh' : s.talk && Math.sin(u.ph * 9) > 0 ? 'open' : s.cheer > 0 || s.happy ? 'open' : s.sad > 0 || s.angry || s.wait ? 'sad' : s.run ? 'oh' : u.face.base || 'smile';
  if (mouth !== u.mouth) { u.mouth = mouth; for (const m in u.face.mouths) u.face.mouths[m].visible = m === mouth; }
}

// Retratos renderizados uma vez para os menus e os tickets.
export class Portraits {
  constructor() { this.cache = new Map(); }
  get(kind, look, mood = 'ok', color = PCOL[0], size = 160) {
    const key = [kind, look, mood, color].join(); if (this.cache.has(key)) return this.cache.get(key);
    if (!this.r) {
      this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); this.r.setPixelRatio(1); this.r.setSize(size, size);
      this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.15;
      this.s = new THREE.Scene(); this.s.add(new THREE.HemisphereLight('#ffffff', '#c9a98a', 1.9)); const l = new THREE.DirectionalLight('#fff0dc', 3); l.position.set(-2, 3, 4); const b = new THREE.DirectionalLight('#7fb8ff', 2.4); b.position.set(3, 2, -3); this.s.add(l, b);
      this.c = new THREE.PerspectiveCamera(26, 1, .1, 20);
    }
    const ch = makeChar(kind, color, look), op = kind === 'op'; ch.rotation.y = -.32; this.s.add(ch);
    for (let i = 0; i < 40; i++) { ch.userData.blink = 2; animChar(ch, { v: 0, cheer: 0, sad: mood === 'bad' ? 0 : 0, angry: mood === 'bad', happy: mood === 'good', toss: 0 }, .05); } ch.userData.blink = 2;
    this.c.position.set(0, op ? 1.05 : 1.0, op ? 2.55 : 1.75); this.c.lookAt(0, op ? .74 : .9, 0); this.r.render(this.s, this.c);
    const url = this.r.domElement.toDataURL(); this.s.remove(ch); this.cache.set(key, url); return url;
  }
}
