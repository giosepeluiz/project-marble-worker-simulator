// Gerador procedural de pedidos: porte para JS de marmoraria_pedidos.py.
// Sorteia um material real (peso da planilha), um dos 126 pedidos reais compatível com o mundo, e aplica pequenas mutações.
import { MATERIALS, CATS, WORLDS, CORPUS, EST, LOTES, SKY } from './data.js';

export function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const wpick = (rng, arr, wf) => {
  let r = rng() * arr.reduce((a, x) => a + wf(x), 0);
  for (const x of arr) { r -= wf(x); if (r <= 0) return x; }
  return arr[arr.length - 1];
};

function parse(s) {
  const cnt = tok => { let n = 0; for (const m of s.matchAll(new RegExp('(?:(\\d)\\s*)?' + tok + '(?![A-Z])', 'g'))) n += +(m[1] || 1); return n; };
  return {
    tampos: s.includes('TAMPOS') ? 2 : /\bTAMPO\b/.test(s) ? 1 : 0,
    forras: s.includes('FORRAS') ? 2 : /\bFORRA\b/.test(s) ? 1 : 0,
    rt: +/\bRT\b/.test(s),
    ilhargas: s.includes('ILHARGAS') ? 2 : s.includes('ILHARGA') ? 1 : 0,
    ilha: +/\bILHA\b/.test(s), peninsula: +s.includes('PENINSULA'), cascata: +s.includes('CASCATA'), frentes: +s.includes('FRENTES'),
    bp: cnt('BP'), bn: cnt('BN'), torneira: +s.includes('TORNEIRA'), doseador: +s.includes('DOSEADOR'), rasgos: +s.includes('RASGOS'),
    caixa: +s.includes('CAIXA'), tomada_bancada: +s.includes('TOMADA DE BANCADA'), tomada_forra: +s.replace('TOMADA DE BANCADA', '').includes('TOMADA'),
  };
}
const passadas = f => f.tampos + f.forras + f.rt + f.ilhargas + f.ilha + f.peninsula + f.cascata + f.frentes;
const nFuros = f => f.bp + f.bn + f.torneira + f.doseador + f.rasgos + f.tomada_bancada;
const nCola = f => f.ilhargas + f.cascata + f.frentes + (f.peninsula ? 1 : 0);
const complexity = f => passadas(f) + .5 * nFuros(f) + (nCola(f) ? 1 : 0) + (f.frentes ? 1 : 0);
const TEMPLATES = CORPUS.map(([qtd, cat, frente, txt]) => ({ qtd, cat, frente, f: parse(txt) }));

function templateOk(t, cfg, cat) {
  const f = t.f, cq = cat === 'ceramic' || cat === 'quartz';
  if (passadas(f) > cfg.maxPass) return false;
  if (f.frentes && !(cfg.frentes && cq && t.frente)) return false;
  if ((f.forras || f.tomada_forra) && !cfg.forras) return false;
  if (!cfg.furos && nFuros(f) > 0) return false;
  if (nCola(f) > 0 && !cfg.cola) return false;
  return true;
}

const SOBRENOMES = ['Silva', 'Santos', 'Ferreira', 'Pereira', 'Costa', 'Oliveira', 'Martins', 'Rodrigues', 'Sousa', 'Fernandes', 'Gomes', 'Lopes', 'Marques', 'Alves', 'Ribeiro', 'Carvalho'];
const OBRAS = ['kitchen', 'kitchen', 'kitchen', 'laundry', 'wc', 'bbq'];

export function makeOrder(rng, w, P, id) {
  const cfg = WORLDS[w - 1];
  const mat = wpick(rng, MATERIALS.filter(m => cfg.racks.includes(m.brand)), m => m.w);
  const cat = mat.cat, C = CATS[cat];
  let cands = TEMPLATES.filter(t => C.grp.includes(t.cat) && templateOk(t, cfg, cat));
  if (!cands.length) cands = TEMPLATES.filter(t => passadas(t.f) <= 2 && !nFuros(t.f) && !t.f.forras && !nCola(t.f) && t.f.tampos === 1);
  const f = { ...wpick(rng, cands, t => t.qtd).f };
  // mutações pequenas: trocar 1 ↔ 2 tampos ou forras
  if (f.tampos && rng() < (f.tampos === 1 ? .12 : .25)) { const g = { ...f, tampos: 3 - f.tampos }; if (passadas(g) <= cfg.maxPass) f.tampos = g.tampos; }
  if (cfg.forras && f.forras && rng() < .15) { const g = { ...f, forras: 3 - f.forras }; if (passadas(g) <= cfg.maxPass) f.forras = g.forras; }

  const tampoCm = f.frentes ? 1.2 : C.tampo, forraCm = f.frentes ? 1.2 : C.forra;
  const cola = nCola(f) > 0, nT = f.tampos;
  const ids = (o) => Object.keys(o).filter(k => o[k]);
  const A = { bp: f.bp, bn: f.bn, tap: f.torneira, soap: f.doseador, grooves: f.rasgos, socket: f.tomada_bancada };
  let h0 = A, h1 = {};
  if (nT === 2 && f.bp && f.bn) { h0 = { bp: f.bp, tap: f.torneira, soap: f.doseador, grooves: f.rasgos }; h1 = { bn: f.bn, socket: f.tomada_bancada }; }
  else if (nT === 2 && f.bn >= 2) { h0 = { bn: 1, tap: f.torneira, soap: f.doseador, grooves: f.rasgos }; h1 = { bn: f.bn - 1, socket: f.tomada_bancada }; }

  const pieces = [];
  const add = (type, thick, steps, h = {}) => pieces.push({ type, thick, steps: steps.filter(Boolean), holes: ids(h), holeN: h });
  for (let i = 0; i < nT; i++) { const h = i ? h1 : h0; add('TAMPO', tampoCm, ['polish', ids(h).length && 'holes', cola && i === 0 && 'glue'], h); }
  if (f.ilha) add('ILHA', tampoCm, ['polish', !nT && nFuros(f) && 'holes', f.ilhargas && !nT && 'glue'], nT ? {} : A);
  if (f.peninsula) add('PENINSULA', tampoCm, ['polish', !nT && !f.ilha && nFuros(f) && 'holes', 'glue'], nT || f.ilha ? {} : A);
  for (let i = 0; i < f.forras; i++) add('FORRA', forraCm, ['giro']);
  if (f.rt) add('RT', forraCm, ['polish']);
  for (let i = 0; i < f.ilhargas; i++) add('ILHARGA', tampoCm, ['glue']);
  if (f.cascata) add('CASCATA', tampoCm, ['glue']);
  if (f.frentes) add('FRENTES', tampoCm, ['glue']);
  if (!pieces.length) add('TAMPO', tampoCm, ['polish']);
  const parapeito = cfg.cola && !f.frentes && pieces.length < cfg.maxPass && rng() < .08;
  if (parapeito) add('PARAPEITO', tampoCm, ['polish', 'glue']);

  // ticket com as abreviaturas reais da planilha
  const n2 = (n, one, two) => n ? [n === 2 ? two : one] : [];
  const tokens = [...n2(f.tampos, 'TAMPO', '2 TAMPOS'), ...n2(f.forras, 'FORRA', '2 FORRAS'), ...(f.ilha ? ['ILHA'] : []), ...(f.peninsula ? ['PENINSULA'] : []),
    ...n2(f.ilhargas, 'ILHARGA', '2 ILHARGAS'), ...(f.cascata ? ['CASCATA'] : []), ...(f.frentes ? ['FRENTES'] : []), ...(parapeito ? ['PARAPEITO'] : []),
    ...(f.bp ? [f.bp > 1 ? f.bp + ' BP' : 'BP'] : []), ...(f.bn ? [f.bn > 1 ? f.bn + 'BN' : 'BN'] : []), ...(f.torneira ? ['FURO DE TORNEIRA'] : []),
    ...(f.doseador ? ['DOSEADOR'] : []), ...(f.rasgos ? ['RASGOS'] : []), ...(f.tomada_bancada ? ['TOMADA DE BANCADA'] : []),
    ...(f.tomada_forra && f.forras ? ['TOMADA'] : []), ...(f.caixa ? ['CAIXA'] : []), ...(f.rt ? ['RT'] : [])];
  if (!tokens.length) tokens.push('TAMPO');

  // tempo de trabalho e prazo, como no script: (trabalho + 30 s) × fator ÷ √capacidade, mínimo 45 s
  let work = EST.armazem + EST.empilhador + EST.cavalete;
  for (const p of pieces) {
    work += EST[cat];
    for (const s of p.steps) work += s === 'holes' ? EST.cncBase + EST.cncHole * Object.values(p.holeN).reduce((a, b) => a + b, 0) : EST[s];
  }
  const cx = complexity(f) + (parapeito ? 1 : 0), ex = cfg.exig;
  const client = wpick(rng, [['tol', .6 - ex], ['norm', .4], ['dem', ex]], x => x[1])[0];
  return {
    id, mat, cat, brand: mat.brand, thick: tampoCm,
    obra: OBRAS[Math.floor(rng() * OBRAS.length)], who: SOBRENOMES[Math.floor(rng() * SOBRENOMES.length)], lot: '',
    pieces, toCut: [...pieces], nPieces: pieces.length, stored: 0, chips: 0, graves: 0,
    tokens, complexity: cx, points: Math.round(10 * cx + 10), client,
    prazo: Math.round(P.prazo * Math.max(45, (work + 30) * P.factor / Math.sqrt(P.capacity))),
    onSaw: false, tLeft: 0, tTotal: 0,
  };
}

// Clima do turno, sorteado com o próprio turno: [{ t, k, zap }]; zap é o instante do raio que deita a luz abaixo.
export function buildSky(seed, w, l, D, dur) {
  const r = mulberry32((seed || 1) * 7919 + w * 31 + l), S = []; let last = -1;
  const wt = D.sky.map((x, i) => (w === 1 && l < 3 && i > 1 ? 0 : i > 1 && w === 4 ? x * 1.8 : x));   // o mundo 4 é o mais chuvoso
  for (let t = 0; t < dur;) {
    const i = wpick(r, [0, 1, 2, 3, 4].filter(i => i !== last), i => wt[i]), len = 38 + r() * 34; last = i;
    S.push({ t, k: SKY[i], zap: i === 3 && r() < D.volt && dur - t > 45 ? t + 10 + r() * 14 : 0 }); t += len;
  }
  return S;
}

// Agenda do nível: instantes de chegada dos pedidos (com lotes de prédio no mundo 6) e visitas da Patroa.
export function buildLevel(rng, w, l, P) {
  const cfg = WORLDS[w - 1], sch = [];
  let t = 3, id = 1;
  while (t < P.duration - 25) {
    // O limite de pedidos em simultâneo é aplicado em jogo: quem despacha depressa recebe o pedido seguinte a horas.
    if (cfg.lote && l >= 4 && rng() < .12) {
      const n = Math.min(LOTES[Math.floor(rng() * LOTES.length)], 2 + P.players), base = makeOrder(rng, w, P, id), who = SOBRENOMES[Math.floor(rng() * SOBRENOMES.length)];
      for (let k = 0; k < n; k++) sch.push({ t: t + 2 * k, o: { ...base, id: id++, toCut: [...base.pieces], who, obra: 'building', lot: `${(k >> 1) + 1}º ${k % 2 ? 'D' : 'E'}` } });
    } else sch.push({ t, o: makeOrder(rng, w, P, id++) });
    t += P.interval * (.8 + .4 * rng());
  }
  const patroa = [];
  if (P.patroaPerMin > 0) for (let tp = 25; ;) { tp += -Math.log(1 - rng()) / (P.patroaPerMin / 60); if (tp >= P.duration - 15) break; patroa.push(tp); }
  return { sch, patroa };
}
