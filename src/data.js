// Dados e regras do GDD v2 e de regras_pedidos.json / marmoraria_pedidos.py.
export { MATERIALS } from './materials.js';

// Ritmo v3: pegar é quase imediato e as máquinas correm a 70% do tempo base (o jogador nunca fica à espera).
export const MS = 0.1, VM = 0.7;
export const T = {
  shelf: 4 * MS, rack: .15, fork: .7, counter: .6, patroa: .9, panel: .8, fix: 1,
  saw: [9 * VM, 7 * VM, 5 * VM], sawcnc: [10 * VM, 8 * VM, 6 * VM],
  polish: 5 * VM, giro: 5 * VM, glue: 8 * VM, cncBase: 5 * VM, cncHole: 1.2 * VM,
};
// Turbo: cada toque de ação numa máquina a trabalhar adianta-a mas aquece-a; no máximo, encrava.
export const BOOST = { prog: .05, heat: .17, cool: .24 };
// Tempos do script, usados só para calcular o prazo (trabalho + 30 s) × fator.
export const EST = { armazem: 4, ceramic: 10, granite: 7, marble: 7, quartz: 5, eclos: 5, polish: 5, giro: 5, glue: 8, cncBase: 6, cncHole: 2, cavalete: 3, empilhador: 4 };

// Categoria decide a serra, a velocidade ideal (0 lenta, 1 normal, 2 rápida), o risco e as espessuras.
export const CATS = {
  ceramic: { saw: 'sawcnc', speed: 0, brk: .01, chip: .01, fragile: true, rough: .9, icon: '▭', tampo: 2, forra: 1.2, grp: ['c'] },
  quartz: { saw: 'saw', speed: 2, brk: .01, chip: .02, rough: .45, icon: '◆', tampo: 2, forra: 1.2, grp: ['q'] },
  granite: { saw: 'saw', speed: 1, brk: .01, chip: .07, rough: .35, icon: '⬣', tampo: 3, forra: 2, grp: ['g'] },
  marble: { saw: 'saw', speed: 1, brk: .12, chip: .08, fragile: true, rough: .15, icon: '〰', tampo: 3, forra: 3, grp: ['g'] },
  eclos: { saw: 'saw', speed: 2, brk: .02, chip: .02, rough: .45, icon: '✦', tampo: 2, forra: 2, grp: ['e', 'q'] },
};
export const THICKS = [1.2, 2, 3];

// Marcas (estantes) com a cor da faixa definida no GDD v2.
export const BRANDS = {
  silestone: { name: 'Silestone', cat: 'quartz', color: '#C8962E' },
  compac: { name: 'Compac', cat: 'quartz', color: '#C0503A' },
  granito: { name: 'Granito', key: 'br_granito', cat: 'granite', color: '#4A4C52' },
  eclos: { name: 'Eclos', cat: 'eclos', color: '#7A4DB8' },
  dekton: { name: 'Dekton', cat: 'ceramic', color: '#2F9E8F' },
  laminam: { name: 'Laminam', cat: 'ceramic', color: '#3B6EA5' },
  venux: { name: 'Venux', cat: 'ceramic', color: '#D1793A' },
  neolith: { name: 'Neolith', cat: 'ceramic', color: '#8A8F96' },
  marmore: { name: 'Mármore', key: 'br_marmore', cat: 'marble', color: '#C98AA2' },
  ceratop: { name: 'Ceratop', cat: 'ceramic', color: '#5C7A3A' },
  infinity: { name: 'Infinity', cat: 'ceramic', color: '#B0489A' },
};

// Mundos: estantes disponíveis, limite de passadas na serra e mecânicas ligadas.
const R3 = ['silestone', 'compac', 'granito'], R8 = [...R3, 'dekton', 'laminam', 'venux', 'neolith', 'marmore'];
export const WORLDS = [
  { racks: ['silestone', 'granito'], maxPass: 2, furos: false, forras: false, cola: false, frentes: false, patroa: 0, exig: 0, lote: false },
  { racks: R3, maxPass: 3, furos: true, forras: false, cola: false, frentes: false, patroa: 0, exig: .05, lote: false },
  { racks: R3, maxPass: 5, furos: true, forras: true, cola: false, frentes: false, patroa: 0, exig: .1, lote: false },
  { racks: R8, maxPass: 6, furos: true, forras: true, cola: false, frentes: false, patroa: 0, exig: .15, lote: false },
  { racks: [...R8, 'eclos'], maxPass: 7, furos: true, forras: true, cola: true, frentes: true, patroa: 0, exig: .2, lote: false },
  { racks: [...R8, 'eclos', 'ceratop', 'infinity'], maxPass: 9, furos: true, forras: true, cola: true, frentes: true, patroa: 1, exig: .3, lote: true },
  { racks: ['granito', 'marmore', 'silestone', 'compac', 'eclos', 'dekton'], maxPass: 7, furos: true, forras: true, cola: true, frentes: true, patroa: .5, exig: .25, lote: true },
  { racks: ['silestone', 'dekton', 'granito', 'laminam', 'marmore', 'neolith', 'compac'], maxPass: 8, furos: true, forras: true, cola: true, frentes: true, patroa: .6, exig: .3, lote: true },
  { racks: [...R8, 'eclos', 'ceratop', 'infinity'], maxPass: 9, furos: true, forras: true, cola: true, frentes: true, patroa: 1, exig: .35, lote: true },
];
export const NW = WORLDS.length;
// Chegada da Patroa (s): três batidas, a porta abre de rompante, ela entra a marchar e pára.
export const SCENE = { len: 5, knocks: [.25, .55, .85], bang: 1.25, walk: 1.5, stop: 3.35 };
// Clima: com chuva há trânsito e a carrinha demora (s) a voltar; com trovoada a luz pode ir abaixo; com sol os clientes têm mais paciência.
// Em cada dificuldade, sky é o peso de [sol, nublado, chuva, trovoada, nevoeiro] e volt o risco de apagão por trovoada.
export const SKY = ['sun', 'cloud', 'rain', 'storm', 'fog'];
export const VAN_T = { sun: 4.5, cloud: 4.5, fog: 7, rain: 9, storm: 13 }, CALM = { sun: .92, cloud: 1, fog: 1, rain: 1, storm: 1 };
// jogador sem trabalhar (s): aos primeiros o ajudante avisa, aos segundos cruza os braços
export const IDLE = [8, 14];
export const LOTES = [5, 5, 7, 8, 9, 12];

// Opções da CNC de furos. BP = buraco polido (lava-loiça por baixo); BN = buraco normal (placa ou lava-loiça de encastre).
export const CNC_OPTS = [
  { id: 'bp', ab: 'BP', key: 'o_bp', icon: '▣' },
  { id: 'bn', ab: 'BN', key: 'o_bn', icon: '◎' },
  { id: 'tap', ab: 'FURO DE TORNEIRA', key: 'o_tap', icon: '●' },
  { id: 'soap', ab: 'DOSEADOR', key: 'o_soap', icon: '∘' },
  { id: 'grooves', ab: 'RASGOS', key: 'o_grooves', icon: '≡' },
  { id: 'socket', ab: 'TOMADA DE BANCADA', key: 'o_socket', icon: '⏻' },
  { id: 'recess', ab: 'REBAIXE', key: 'o_recess', icon: '⬓' },
];

// Cor de cada estação (paleta do GDD v2) e altura do rótulo.
export const ST = {
  shelf: { c: '#5b7fa6', h: 1.5 }, saw: { c: '#D9672B', h: 1.6 }, sawcnc: { c: '#3B6EA5', h: 1.6 },
  polisher: { c: '#2E9C8A', h: 1.3 }, cnc: { c: '#8a5bd6', h: 1.45 }, giro: { c: '#7C6FD1', h: 1.25 },
  resm: { c: '#E07A5F', h: 1.25 }, rack: { c: '#3E5F8F', h: 1.3 }, forklift: { c: '#E8B730', h: 1.3 },
  counter: { c: '#d0668f', h: .95 }, bin: { c: '#4b8f5a', h: .85 }, table: { c: '#C79A5B', h: .78 }, truck: { c: '#F1EDE4', h: 1.5 }, panel: { c: '#f2b632', h: 1.35 },
};
export const SHELF_CH = '123456789XY';
export const stationType = ch => SHELF_CH.includes(ch) ? 'shelf'
  : ({ S: 'saw', C: 'sawcnc', P: 'polisher', F: 'cnc', G: 'giro', R: 'resm', E: 'forklift', T: 'truck', B: 'counter', L: 'bin', M: 'table', Q: 'panel' })[ch]
  || ('abcd'.includes(ch) ? 'rack' : null);

// Parâmetros de nível (params_nivel do script). chars: 1 ou 2 personagens a solo.
// mate: ajudante (velocidade a andar, segundos a pensar entre tarefas, perícia). Quanto mais difícil, menos ele faz por ti.
// Dificuldades: prazo e intervalo entre pedidos (multiplicadores), fila, visitas da Patroa e avarias.
export const DIFFS = [
  { id: 'easy', c: '#35b86b', prazo: 1.5, gap: 1.2, open: 0, patroa: .5, heat: .75, mate: { sp: .74, wait: 1, skill: .55 }, sky: [5, 3, 2, .5, 1], volt: .3 },
  { id: 'normal', c: '#3f8fe8', prazo: 1, gap: 1, open: 0, patroa: 1, heat: 1, mate: { sp: .72, wait: 1.15, skill: .5 }, sky: [4, 3, 3, 1.5, 1], volt: .5 },
  { id: 'hard', c: '#ff7a2e', prazo: .85, gap: .86, open: 1, patroa: 1.25, heat: 1.1, mate: { sp: .64, wait: 1.6, skill: .35 }, sky: [2.5, 3, 3.5, 3, 1.5], volt: .75 },
  { id: 'chaos', c: '#d6336c', prazo: .74, gap: .74, open: 2, patroa: 1.6, heat: 1.25, mate: { sp: .56, wait: 2.1, skill: .2 }, sky: [1.5, 2, 3.5, 5, 1.5], volt: 1 },
];
export function levelParams(w, l, chars, diff = 1) {
  const D = DIFFS[diff], cfg = WORLDS[w - 1], k = w; w = Math.min(w, 6);
  const capacity = chars === 2 ? 1.4 : 1, rate = chars === 2 ? 1.2 : 1;
  return {
    capacity, rate, players: 1,
    duration: 150 + 25 * (w - 1) + 12 * (l - 1) + 5 * (k - w),
    interval: Math.max(15, 34 - 2 * (w - 1) - 1.5 * (l - 1)) * D.gap / rate, prazo: D.prazo, heat: D.heat,
    maxOpen: Math.min(8, D.open + 2 + ((w - 1) >> 1) + Math.floor((l - 1) / 3)),
    factor: Math.max(1.25, 2.2 - .1 * (w - 1) - .05 * (l - 1)),
    patroaPerMin: cfg.patroa * (.5 + .1 * l) * (chars === 2 ? 1.1 : 1) * D.patroa,
  };
}

// 126 pedidos reais da planilha: [n.º de vezes, categoria (q c g e), frente em cm, texto do ticket].
export const CORPUS = [
  [1, 'q', 0, 'TAMPOS + BP + BN + LL + FURO DE TORNEIRA + RT'], [1, 'q', 0, 'TAMPO + BP + BN + RT'], [1, 'c', 0, 'TAMPO + FORRA + BP + BN + TOMADA'],
  [1, 'q', 0, 'ILHA + ILHARGAS'], [1, 'e', 0, 'PENINSULA COM ILHARGA + TAMPOS + BP + BN + FURO DE TORNEIRA + TOMADA + RT'], [2, 'g', 0, 'TAMPO + RT + BN + BP'],
  [1, 'c', 0, 'TAMPO + FORRA + BP + BN + FURO DE TORNEIRA'], [1, 'c', 4, 'TAMPO + RT + FRENTES'], [1, 'c', 5, 'TAMPO + FORRA + RT + FRENTES'], [1, 'g', 0, 'TAMPO'],
  [1, 'e', 0, 'TAMPO + FORRA + ILHA + ILHARGAS + RT'], [1, 'q', 0, 'TAMPO + FORRA + RT + BP + BN'], [2, 'q', 0, 'TAMPOS + BP + BN + TOMADA + RT'],
  [1, 'q', 0, 'TAMPO + FORRA + BP + BN + 2 ILHARGAS'], [1, 'c', 0, 'TAMPO + PENINSULA + ILHARGA'],
  [2, 'q', 0, 'TAMPO + RT + 2BN'], [1, 'c', 0, 'TAMPO + FORRAS + BP + BN + RT'], [1, 'q', 0, 'TAMPO + RT + BP + BN + RASGOS + TOMADA DE BANCADA'],
  [1, 'q', 0, 'TAMPO + FORRA + ILHA + ILHARGAS'], [1, 'c', 0, 'TAMPO'], [1, 'c', 5, 'TAMPOS + FRENTES + BP + BN + FURO DE TORNEIRA + TOMADA'],
  [2, 'q', 0, 'TAMPO + BP + FURO DE TORNEIRA'], [1, 'q', 0, 'TAMPO + BN + BP + RT'], [1, 'q', 0, 'TAMPOS + FORRA + BP + BN + TOMADA + RT + RASGOS'],
  [1, 'c', 4, 'TAMPO + ILHARGA + BP + RT + FRENTES'], [1, 'q', 0, 'TAMPO + ILHA + CASCATA + FORRA'], [1, 'c', 0, 'TAMPO + BP + BN + RT'],
  [1, 'e', 0, 'TAMPO + FORRA + BP + BN + RT + TOMADA'], [1, 'q', 4, 'TAMPO + FRENTES'], [1, 'c', 0, 'ILHA + BP + BN + TOMADA + DOSEADOR + FURO DE TORNEIRA'],
  [1, 'q', 0, 'TAMPOS + FORRAS + RT + BP + BN'], [1, 'c', 3, 'TAMPOS + BP + BN + FURO DE TORNEIRA + FRENTES'], [1, 'q', 0, 'TAMPO + PENINSULA + CASCATA'],
  [1, 'g', 0, 'TAMPO + RT + BN + BP'], [1, 'c', 0, 'TAMPO + ILHA + BP + BN + RASGOS'], [1, 'q', 0, 'TAMPO + FORRA + RT'], [1, 'e', 0, 'TAMPOS + BP + BN + RT'],
  [1, 'g', 0, 'TAMPO + BP + ILHARGAS + RT'], [1, 'g', 0, 'TAMPOS + ILHARGA + BN + BP + RT'], [1, 'q', 0, 'TAMPOS + FORRA + RT'],
  [2, 'c', 0, 'TAMPO + FORRA + BP + BN + PENINSULA + ILHARGA + FURO DE TORNEIRA + RT + TOMADA'],
  [1, 'q', 0, 'TAMPO + FORRA'], [1, 'q', 0, 'TAMPO + BP + BN + RT'], [1, 'q', 0, 'ILHA + BP + BN + TOMADA DE BANCADA + TOMADA + RT'], [2, 'g', 0, 'TAMPO + 2BN + RT'],
  [1, 'q', 0, 'TAMPOS + FORRA + 2 ILHARGAS + RT + 2BN'], [1, 'q', 0, 'TAMPOS + PENINSULA + FORRAS + ILHARGA + RT + BP + BN'],
  [1, 'q', 0, 'TAMPOS + ILHA + 2 ILHARGAS + RT + BP + BN'], [1, 'c', 3, 'TAMPOS + FORRAS + RT + BP + BN + TOMADA + FRENTES'], [1, 'q', 0, 'TAMPOS + FORRAS + RT + BP + BN'],
  [1, 'g', 0, 'TAMPOS'], [2, 'q', 0, 'TAMPO + FORRA + BP + BN + FURO DE TORNEIRA + TOMADA'], [1, 'q', 0, 'TAMPOS + FORRAS + BP + BN + FURO DE TORNEIRA + TOMADA'],
  [1, 'q', 0, 'TAMPOS + FORRA + ILHARGA + BP + BN + FURO DE TORNEIRA + TOMADA'], [1, 'q', 0, 'TAMPOS + PENINSULA + FORRA + RT + BP + BN + FURO DE TORNEIRA + TOMADA'],
  [1, 'e', 0, 'TAMPO + ILHA + 2 ILHARGAS + BP + BN + TOMADA DE BANCADA'], [1, 'g', 0, 'TAMPO'], [1, 'q', 0, 'TAMPOS + FORRAS + ILHARGA + BP + BN'],
  [1, 'q', 0, 'TAMPO + FORRA + ILHA + 2 ILHARGAS + BP + BN'], [1, 'e', 0, 'TAMPO + FORRA + PENINSULA + BP + BN'], [1, 'e', 0, 'TAMPO + RT + BP + BN + RASGOS + CAIXA'],
  [1, 'c', 0, 'TAMPO + ILHA + 2 ILHARGAS + FORRA + RT + BP + BN + TOMADA + TOMADA DE BANCADA + DOSEADOR'],
  [1, 'c', 5, 'TAMPO + FORRA + RT + FRENTES'], [1, 'q', 0, 'TAMPO + BP + BN + FURO DE TORNEIRA + RT'], [1, 'e', 0, 'TAMPO + RT + BN + BP + RASGOS'],
  [1, 'q', 0, 'TAMPOS + FORRAS + RT + BP + BN'], [1, 'q', 0, 'FORRAS + TOMADA'], [1, 'q', 0, 'TAMPO + ILHA + BP + BN + FORRA'], [1, 'q', 0, 'TAMPOS + FORRAS + RT + BP + BN'],
  [1, 'q', 0, 'TAMPOS + BP + BN + DOSEADOR'], [1, 'e', 0, 'TAMPOS + FORRA + BP + BN + FURO DE TORNEIRA + TOMADA + RT'], [1, 'q', 0, 'TAMPO + ILHARGA'],
  [1, 'q', 0, 'TAMPO + BP + BN + FURO DE TORNEIRA + RASGOS + RT'], [1, 'q', 0, 'TAMPOS + BP + BN + RT'], [1, 'q', 0, 'TAMPO + BP + RASGOS + RT'], [1, 'c', 0, 'TAMPOS'],
  [1, 'c', 4, 'TAMPO + RT + ILHARGA + FRENTES'], [1, 'q', 0, 'TAMPO + RT + 2BN'], [1, 'q', 0, 'TAMPO + FORRA + BN + BP + RT'], [1, 'q', 0, 'TAMPO + BP + BN + RT'],
  [1, 'e', 0, 'TAMPO + ILHARGA + BP + BN + RT'], [1, 'q', 0, 'TAMPO + BP + RT'], [1, 'c', 0, 'TAMPO + ILHA + FORRA + BN + BP + RT'],
  [1, 'q', 0, 'TAMPO + FORRA + PENINSULA + BP + BN + RT'], [1, 'q', 0, 'TAMPOS + BP + BN + DOSEADOR + RT'], [1, 'c', 4, 'TAMPO + FORRA + FRENTES'],
  [1, 'q', 0, 'TAMPO + RT + BN + BP'], [1, 'g', 0, 'TAMPO + RT + BN + BP'], [1, 'q', 0, 'TAMPOS + ILHARGA + BP + BN + TOMADA DE BANCADA + RASGOS'], [1, 'e', 0, 'TAMPO + FORRA'],
  [1, 'g', 0, 'TAMPO + RT + BN + BP'], [1, 'c', 4, 'TAMPO + FORRA + PENINSULA + 2 ILHARGAS + 2 BP + TOMADA DE BANCADA + FRENTES'], [1, 'q', 3, 'TAMPO + FORRA + FRENTES'],
  [3, 'q', 0, 'TAMPO + FORRA + BP + BN + TOMADA + RT'], [1, 'q', 5, 'TAMPO + RT + FRENTES'], [1, 'q', 0, 'TAMPO + FORRA + BP + BN + RT + TOMADA'],
  [1, 'c', 0, 'TAMPO + ILHA + BP + BN + TOMADA DE BANCADA'], [1, 'c', 0, 'TAMPOS + FORRA + 2 BP + FURO DE TORNEIRA + DOSEADOR + BN + TOMADA + RT'],
  [5, 'q', 0, 'TAMPOS + FORRAS + RT + BP + BN'], [1, 'q', 0, 'TAMPOS + FORRAS + RT + BP + BN + ILHA'], [1, 'q', 0, 'TAMPOS + FORRA'], [1, 'g', 0, 'TAMPO + RT'],
  [1, 'c', 0, 'TAMPOS + FORRAS'], [1, 'q', 0, 'TAMPO + RT'], [1, 'q', 0, 'TAMPO + PENINSULA + ILHARGA + FORRA + BP + BN + TOMADA + RT'],
  [1, 'c', 0, 'TAMPO + PENINSULA + ILHARGA + FORRA + BP + BN + RT'], [1, 'c', 0, 'TAMPO + FORRA + BN + RT'], [1, 'q', 0, 'TAMPO + FORRAS'], [2, 'q', 0, 'TAMPO'],
  [1, 'q', 5, 'TAMPO + ILHA + CASCATA + FORRA + FRENTES'], [1, 'g', 0, 'TAMPO + 2BN + RT'], [1, 'q', 0, 'TAMPO + 2BN + RT'],
];
