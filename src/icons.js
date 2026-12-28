// Ícones próprios (SVG): cada peça e cada máquina têm o mesmo desenho no pedido, na fábrica e nas mãos do jogador.
const K = '#2b2530', svg = (s, c = '') => `<svg class="ico ${c}" viewBox="0 0 32 32" aria-hidden="true">${s}</svg>`;
const st = `stroke="${K}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"`, P = (d, f = 'var(--m,#eee)', x = '') => `<path d="${d}" fill="${f}" ${st} ${x}/>`;
const dk = 'color-mix(in srgb, var(--m,#ccc) 72%, #000)';
// peças: var(--m) é a cor da pedra
const PIECE = {
  TAMPO: P('M3 14L11 7H29L21 14Z') + P('M3 14H21V19H3Z', dk) + P('M21 14L29 7V12L21 19Z', dk),
  ILHA: P('M6 14V26H9V14M20 14V26H23V14', '#c98d52') + P('M2 12L9 6H30L23 12Z') + P('M2 12H23V16H2Z', dk) + P('M23 12L30 6V10L23 16Z', dk),
  PENINSULA: P('M18 13V26H22V13', '#c98d52') + P('M2 5H7V26H2Z', '#e9dcc3') + P('M7 12L12 7H29L24 12Z') + P('M7 12H24V16H7Z', dk) + P('M24 12L29 7V11L24 16Z', dk),
  FORRA: P('M4 5H28V25H4Z') + `<path d="M4 12H28M12 5V12M20 5V12M8 12V25" stroke="#0003" stroke-width="1.2" fill="none"/>` + P('M17 16H24V22H17Z', '#fff') + `<circle cx="19.3" cy="19" r=".9" fill="${K}"/><circle cx="21.7" cy="19" r=".9" fill="${K}"/>`,
  RT: P('M2 17H30V22H2Z') + P('M2 17L5 14H30V17Z', dk) + `<path d="M4 26H28" stroke="#fff8" stroke-width="2"/>`,
  PARAPEITO: P('M7 4H25V21H7Z', '#9ed3f0') + `<path d="M16 4V21M7 12H25" stroke="${K}" stroke-width="1.6"/>` + P('M3 21H29V26H3Z'),
  ILHARGA: P('M10 7L20 3V25L10 29Z') + P('M20 3H24V25H20Z', dk),
  CASCATA: P('M4 6H27V11H9V28H4Z') + P('M4 6L8 3H30L27 6Z', dk) + P('M27 6L30 3V8L27 11Z', dk),
  FRENTES: P('M4 11L11 5H29L22 11Z') + P('M4 11H22V24H4Z', dk) + P('M22 11L29 5V18L22 24Z', dk) + `<path d="M4 15H22" stroke="#fff9" stroke-width="1.4"/>`,
};
// máquinas e pessoas
const STEP = {
  saw: `<circle cx="16" cy="16" r="10" fill="#dfe6ec" ${st}/><path d="M16 3L19 7H13ZM29 16L25 19V13ZM16 29L13 25H19ZM3 16L7 13V19ZM25 7L25 12L20 7ZM25 25L20 25L25 20ZM7 25L7 20L12 25ZM7 7L12 7L7 12Z" fill="${K}"/><circle cx="16" cy="16" r="3.4" fill="#ff7a2e" ${st}/>`,
  polish: `<ellipse cx="15" cy="20" rx="12" ry="7" fill="#2E9C8A" ${st}/><path d="M7 20C9 15 21 15 22 19C22 23 12 23 12 20" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/><path d="M25 2L26.6 6.4L31 8L26.6 9.6L25 14L23.4 9.6L19 8L23.4 6.4Z" fill="#ffd23c" ${st}/>`,
  holes: P('M3 7H29V25H3Z', '#8a5bd6') + P('M7 11H17V21H7Z', '#241c33') + `<circle cx="23.5" cy="16" r="2.8" fill="#241c33" ${st}/>`,
  giro: `<circle cx="16" cy="18" r="9.5" fill="#8f5b3c" ${st}/><path d="M6 15C4 8 10 5 12 7C13 3 20 3 21 7C25 5 28 10 26 15C20 11 12 11 6 15Z" fill="#3A2A22" ${st}/><circle cx="12.5" cy="17.5" r="1.4" fill="${K}"/><circle cx="19.5" cy="17.5" r="1.4" fill="${K}"/><path d="M11.5 21.5C13 25 19 25 20.5 21.5Z" fill="#fff" ${st}/>`,
  glue: `<circle cx="16" cy="17" r="10" fill="#eebd9a" ${st}/><path d="M5 12C6 4 26 4 27 12Z" fill="#7A5A3A" ${st}/><path d="M3 12H25" stroke="${K}" stroke-width="2.6" stroke-linecap="round"/><path d="M9 15L14 16.5M23 15L18 16.5" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><circle cx="12.4" cy="18.4" r="1.3" fill="${K}"/><circle cx="19.6" cy="18.4" r="1.3" fill="${K}"/><path d="M8 24C10 20 14 20 16 22C18 20 22 20 24 24C20 25 18 25 16 24C14 25 12 25 8 24Z" fill="#fff" ${st}/>`,
  rack: P('M16 4L27 27H23L16 12L9 27H5Z', '#e0a75c') + P('M3 24H29V28H3Z', '#3E5F8F'),
  van: P('M2 9H19V23H2Z', '#fff') + P('M19 13H25L30 18V23H19Z', '#ff7a2e') + `<circle cx="8" cy="24" r="3" fill="${K}"/><circle cx="24" cy="24" r="3" fill="${K}"/>`,
  slab: P('M9 4L26 7V28L9 25Z') + P('M5 6L9 4V25L5 27Z', dk),
  forklift: P('M10 6H20L23 17H10Z', '#E8B730') + P('M6 16H24V23H6Z', '#E8B730') + `<path d="M27 5V26H31" fill="none" stroke="${K}" stroke-width="2.4"/><circle cx="10" cy="25" r="3.2" fill="${K}"/><circle cx="21" cy="25" r="3.2" fill="${K}"/>`,
  counter: P('M16 3L22 17H18L16 11L14 17H10Z', '#e0a75c') + P('M4 18H28V27H4Z', '#d0668f') + `<path d="M16 19.5V25.5M13 22.5H19" stroke="#fff" stroke-width="2.4"/>`,
  bin: P('M7 10H25L23 28H9Z', '#4b8f5a') + P('M5 6H27V10H5Z', '#64b277') + `<path d="M13 14V24M19 14V24" stroke="${K}" stroke-width="1.8"/>`,
  panel: P('M5 3H27V29H5Z', '#444a57') + P('M18 5L9 18H15L13 27L23 13H17Z', '#ffd23c'),
};
export const pieceIcon = (type, color) => `<span class="pi" style="--m:${color}">${svg(PIECE[type] || PIECE.TAMPO)}</span>`;
export const stepIcon = k => svg(STEP[k] || STEP.rack, 'st');
export const slabIcon = color => `<span class="pi" style="--m:${color}">${svg(STEP.slab)}</span>`;
export const ST_ICON = { saw: 'saw', sawcnc: 'saw', polisher: 'polish', cnc: 'holes', giro: 'giro', resm: 'glue', rack: 'rack', forklift: 'forklift', counter: 'counter', bin: 'bin', panel: 'panel' };
// moeda da casa (disco de mármore com M) e fita métrica para o tempo
export const COIN = `<svg viewBox="0 0 64 64" class="coin"><circle cx="32" cy="32" r="29" fill="#ffb81f" stroke="#a45a08" stroke-width="4"/><circle cx="32" cy="32" r="21" fill="#fff7e2" stroke="#d98a12" stroke-width="3"/><path d="M15 27C24 22 30 34 49 24M17 40C27 35 34 46 46 38" stroke="#cfc3b0" stroke-width="2" fill="none"/><path d="M21 43V22L32 34L43 22V43" fill="none" stroke="#d9480f" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
export const TAPE = `<svg viewBox="0 0 64 64" class="tape"><path d="M8 20Q8 8 20 8H40Q56 8 56 24V52H16Q8 52 8 44Z" fill="#ff7a2e" stroke="#7a2f08" stroke-width="4"/><circle cx="32" cy="29" r="13" fill="#fff" stroke="#7a2f08" stroke-width="3"/><path class="hand" d="M32 29V20" stroke="#d6336c" stroke-width="4" stroke-linecap="round"/><path d="M52 44H64V52H52Z" fill="#ffd23c" stroke="#7a2f08" stroke-width="3"/></svg>`;
