// Interface em HTML sobre o canvas: menus, HUD, rótulos das estações, balões e painel da CNC.
import { t, LANGS, getLang, nameOf, famOf } from './i18n.js';
import { pieceIcon, stepIcon, slabIcon, ST_ICON, COIN, TAPE } from './icons.js';
import { BRANDS, CATS, ST, CNC_OPTS } from './data.js';
import { CAST, PCOL } from './chars.js';
import { DIFFS, NW } from './data.js';
import { isApp, isIPhone, canFull } from './screen.js';
import { marbleSlab, swing, tickSplash } from './splash.js';

const $ = s => document.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const FACE = { tol: '♥', norm: '●', dem: '▲' };
const PC = { TAMPO: '#f4f1ea', ILHA: '#ffd166', FORRA: '#3fae6a', RT: '#5b9cf0', PARAPEITO: '#f2762e', ILHARGA: '#9a6be0', CASCATA: '#e07ba2', FRENTES: '#e8574a', PENINSULA: '#27c2ad' };
const WHO = { giro: ['Giro', '#3fae6a'], resm: ['st_resm', '#9a7b5c'], patroa: ['who_patroa', '#d0668f'], cli: ['who_cli', '#3f7fd1'], op: ['', '#f2762e'], mate: ['', '#d8503f'] };
const stars = (n, cls = '') => '★'.repeat(n) + `<span class="off">${'★'.repeat(3 - n)}</span>`;
const brandName = b => BRANDS[b].key ? t(BRANDS[b].key) : BRANDS[b].name;

export class UI {
  constructor(app) {
    this.app = app; this.world = $('#world'); this.screens = $('#screens'); this.cnc = $('#cnc');
    this.balloons = []; this.labels = []; this.plabs = []; this.tickets = new Map(); this.cncSt = null; this.screen = null;
    this.setRotate();
  }

  // ---------- ecrãs ----------
  show(name, data) {
    this.screen = name; this.sdata = data; this.setRotate(); this.app.input.stickFree = false;
    const S = this.screens; S.innerHTML = ''; S.className = name ? 'on' : '';
    document.body.classList.toggle('nogame', ['splash', 'menu', 'mode', 'levels', 'team', 'tutdone'].includes(name) || ((name === 'options' || name === 'controls') && data && data.from === 'menu'));
    if (!name) return;
    const card = el('div', 'card c-' + name); S.append(card);
    this['scr_' + name](card, data || {});
    const b = card.querySelector('button.def') || card.querySelector('button:not(:disabled)');
    if (b && this.app.input.device !== 'touch') b.focus();
  }
  btn(parent, html, fn, cls) { const b = el('button', cls || '', html); b.onclick = () => { this.app.audio.init(); this.app.audio.sfx('tick'); fn(); }; parent.append(b); return b; }

  scr_splash() { marbleSlab($('#smash'), this.logo(true), el('div', 'press', `<b>🔨</b> <i>${t('press')}</i>`), this.app.save.looks); }
  splashTick(dt) { tickSplash(dt); }
  swing(hit, done) { swing(hit, done); }
  logo(boom) {
    let k = 0; const L = s => [...s].map(ch => `<i style="--k:${k++}">${ch === ' ' ? '&nbsp;' : ch}</i>`).join('');
    const e = el('div', 'logo' + (boom ? ' boom' : ''), `<b class="blade"></b><span class="l1">${L(t('logo1'))}</span><span class="l2">${L(t('logo2'))}</span>`); e.setAttribute('aria-label', t('title'));
    if (boom) for (let i = 0; i < k; i += 2) setTimeout(() => this.app.audio.sfx('slam'), 180 + i * 55); return e;
  }
  scr_menu(c, d) {
    c.append(this.logo(d.boom), el('p', 'tagline', t('sub')));
    const col = el('div', 'planks'); c.append(col);
    const P = (ic, html, fn, cls) => { const b = this.btn(col, `<span class="ic">${ic}</span><span>${html}</span>`, fn, cls); b.style.setProperty('--i', col.children.length); b.addEventListener('focus', () => this.app.view.coverCheer(.5)); return b; };
    P('🔨', t('solo'), () => { this.app.view.coverCheer(1, true); this.show('mode'); }, 'big');
    P('👷', t('team'), () => this.show('team', { p: 0 }));
    P('⚙️', t('options'), () => this.show('options', { from: 'menu' }));
    P('🎮', t('controls'), () => this.show('controls', { from: 'menu' }));
    P('🌐', `${t('coop')}<small>${t('soon')}</small>`, () => { }).disabled = true;
  }
  scr_team(c, d) {
    const sv = this.app.save, P = this.app.portraits;
    const end = () => this.show(d.from || 'menu'); c.append(el('h2', '', t('pickP', d.p + 1)));
    const g = el('div', 'team'); c.append(g);
    CAST.forEach((q, i) => { const b = this.btn(g, `<img src="${P.get('op', i, sv.looks[d.p] === i ? 'good' : 'ok', PCOL[d.p])}"><b>${nameOf(q.id)}</b>`, () => { if (sv.looks[1 - d.p] === i) sv.looks[1 - d.p] = sv.looks[d.p]; sv.looks[d.p] = i; this.app.applySave(); d.p || d.one ? end() : this.show('team', { ...d, p: 1 }); }, sv.looks[d.p] === i ? 'def sel' : ''); b.style.setProperty('--pc', PCOL[d.p]); });
    this.btn(c, t('back'), end, 'alt');
  }
  scr_mode(c) {
    c.append(el('h2', '', t('chooseMode')));
    const col = el('div', 'col'); c.append(col);
    const go = (n, ai) => () => { this.app.chars = n; this.app.ai = ai; this.show('levels'); };
    this.btn(col, `${t('aiMode')}<small>${t('aiModeS')}</small>`, go(2, true));
    this.btn(col, t('oneChar'), go(1, false));
    this.btn(col, t('twoChar'), go(2, false));
    // quem joga: qualquer personagem do elenco, a um toque
    const sv = this.app.save, cr = el('div', 'crewpick'); c.append(cr);
    [0, 1].forEach(p => { const b = this.btn(cr, `<img src="${this.app.portraits.get('op', sv.looks[p], 'good', PCOL[p])}"><span><small>${p ? t('helper') + ' / P2' : t('youAre')}</small><b>${nameOf(CAST[sv.looks[p]].id)}</b><em>${t('changeP')} ↻</em></span>`, () => this.show('team', { p, one: true, from: 'mode' })); b.style.setProperty('--pc', PCOL[p]); });
    this.btn(col, t('back'), () => this.show('menu'), 'alt');
  }
  scr_levels(c, d) {
    c.append(el('h2', '', t('chooseLevel')));
    const sv = this.app.save, dr = el('div', 'diffs'); c.append(dr);
    DIFFS.forEach((q, i) => { const b = this.btn(dr, `<b>${'🔥'.repeat(i) || '🌱'}</b>${t('d' + i)}`, () => { sv.diff = i; this.app.applySave(); this.show('levels', { keep: i }); }, i === sv.diff ? 'on' : ''); b.style.setProperty('--dc', q.c); });
    c.append(el('p', 'dsub', t('d' + sv.diff + 's')));
    const g = el('div', 'lv'); c.append(g);
    for (let w = 1; w <= NW; w++) {
      g.append(el('div', 'wn', `${t('world')} ${w}<small>${t('w' + w)}</small>`));
      const tb = this.btn(g, `🎓<span>${sv.tut[w] ? '✔' : t('tut')}</span>`, () => this.app.startLevel(w, 1, true), 'tutb'); tb.disabled = !this.app.unlocked(w, 1); tb.title = t('tut');
      for (let l = 1; l <= 6; l++) {
        const st = this.app.save.stars[this.app.starKey(w, l)] || 0, open = this.app.unlocked(w, l);
        const b = this.btn(g, open ? `${w}-${l}<span>${stars(st)}</span>` : `🔒<span>&nbsp;</span>`, () => this.app.startLevel(w, l));
        b.disabled = !open;
      }
    }
    this.btn(c, t('back'), () => this.show('mode'), 'alt');
    if (d.keep != null) setTimeout(() => dr.children[d.keep].focus()); else { const f = [...g.querySelectorAll('button:not(:disabled):not(.tutb)')]; (f.find(b => b.innerHTML.includes('0/3')) || f[f.length - 1]).classList.add('def'); }
  }
  scr_options(c, d) {
    const a = this.app, sv = a.save;
    c.append(el('h2', '', t('options')));
    const col = el('div', 'col'); c.append(col);
    const re = () => { a.applySave(); this.show('options', d); };
    this.btn(col, `${t('lang')}: ${LANGS[getLang()]}`, () => { sv.lang = (sv.lang + 1) % 4; re(); });
    this.btn(col, `${t('music')}: ${t(sv.music ? 'on' : 'off')}`, () => { sv.music = !sv.music; re(); });
    this.btn(col, `${t('sfx')}: ${t(sv.sfx ? 'on' : 'off')}`, () => { sv.sfx = !sv.sfx; re(); });
    this.btn(col, `${t('quality')}: ${t(sv.q < 0 ? 'qa' : 'q' + sv.q)}`, () => { sv.q = { '-1': 2, 2: 1, 1: 0, 0: -1 }[sv.q]; re(); });
    if (canFull) this.btn(col, `${t('full')}: ${t(sv.full ? 'on' : 'off')}`, () => { sv.full = !sv.full; re(); });
    this.btn(col, `${t('stickOpt')}: ${t(sv.stick ? 'on' : 'off')}`, () => { sv.stick = !sv.stick; re(); });
    this.btn(col, `${t('vib')}: ${t(sv.vib ? 'on' : 'off')}`, () => { sv.vib = !sv.vib; re(); a.input.rumble(.6, .6, 250); });
    this.btn(col, `🎓 ${t('tutOpt')}: ${t(sv.tutOn ? 'on' : 'off')}`, () => { sv.tutOn = !sv.tutOn; if (sv.tutOn) sv.tut = {}; re(); });
    this.btn(col, `🎮 ${t('controls')}`, () => this.show('controls', { from: d.from || 'menu', opt: true }));
    this.btn(col, `${t('unlock')}: ${t(sv.unlockAll ? 'on' : 'off')}`, () => { sv.unlockAll = !sv.unlockAll; re(); });
    this.btn(col, t('back'), () => this.show(d.from || 'menu'), 'alt');
  }
  // como se joga com cada aparelho; no comando, o desenho acende o que se carrega
  scr_controls(c, d) {
    const inp = this.app.input, two = ` <small>${t('twoOnly')}</small>`; d.tab ??= inp.device; this.padSeen = null;
    inp.stickFree = d.tab === 'pad'; c.append(el('h2', '', t('controls')));
    const tabs = el('div', 'diffs'); c.append(tabs);
    for (const k of ['pad', 'touch', 'kb']) { const b = this.btn(tabs, `<b>${{ pad: '🎮', touch: '📱', kb: '⌨️' }[k]}</b>${t('tab_' + k)}`, () => this.show('controls', { ...d, tab: k }), k === d.tab ? 'on def' : ''); b.style.setProperty('--dc', '#3f7fd1'); }
    const box = el('div', 'ctl ctl-' + d.tab), rows = L => `<div class="rows">${L.map(([k, x]) => `<div><span>${k}</span><em>${x}</em></div>`).join('')}</div>`, K = (s, q = '') => `<kbd class="${q}">${s}</kbd>`; c.append(box);
    if (d.tab === 'pad') {
      const B = (i, x, y, s, q) => `<g data-i="${i}" class="${q}"><circle cx="${x}" cy="${y}" r="13"/><text x="${x}" y="${y + 5}">${s}</text></g>`, Q = (i, x, y, w, h, s = '') => `<g data-i="${i}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6"/><text x="${x + w / 2}" y="${y + h / 2 + 4}">${s}</text></g>`;
      box.innerHTML = `<div><svg class="xpad" viewBox="0 0 400 262">${Q(6, 78, 4, 54, 24, 'LT')}${Q(7, 268, 4, 54, 24, 'RT')}${Q(4, 70, 31, 74, 24, 'LB')}${Q(5, 256, 31, 74, 24, 'RB')}
        <path class="body" d="M110 52C60 52 40 90 25 160C12 224 30 250 58 244C88 238 100 198 132 190L268 190C300 198 312 238 342 244C370 250 388 224 375 160C360 90 340 52 290 52Z"/>
        <g data-i="10"><circle class="well" cx="112" cy="106" r="28"/><circle class="knob" cx="112" cy="106" r="18"/></g><g data-i="11"><circle class="well" cx="244" cy="156" r="24"/><circle cx="244" cy="156" r="16"/></g>
        ${Q(12, 147, 128, 18, 20)}${Q(13, 147, 164, 18, 20)}${Q(14, 128, 147, 20, 18)}${Q(15, 164, 147, 20, 18)}${Q(8, 166, 92, 24, 17, '⧉')}${Q(9, 210, 92, 24, 17, '☰')}
        ${B(3, 290, 80, 'Y', 'xy')}${B(2, 263, 107, 'X', 'xx')}${B(1, 317, 107, 'B', 'xb')}${B(0, 290, 134, 'A', 'xa')}</svg><p class="pst"></p></div>`
        + rows([[K('L') + K('✚'), t('h_move')], [K('A', 'xa'), t('h_act')], [K('B', 'xb') + K('RT'), t('h_run')], [K('RB'), t('h_toss')], [K('X', 'xx'), t('h_adj')], [K('Y', 'xy') + K('LB'), t('h_swap') + two], [K('☰'), t('h_pause')]]);
      this.padTick(inp);
    } else if (d.tab === 'touch') box.innerHTML = rows([[K('👆'), t('tapFloor')], [K('👆'), t('tapHint')], [K('◉'), t('stickHint') + (this.app.save.stick ? '' : ' ' + t('stickOff'))], [K('✋', 'xa'), t('h_act')], [K('💨', 'xb'), t('h_run')], [K('➶', 'xt'), t('h_toss')], [K('▭▭▭', 'xx'), t('barHint')], [K('🔄', 'xy'), t('h_swap') + two]]) + (isIPhone && !isApp() ? `<p class="ios">📲 ${t('iosTip')}</p>` : '');
    else box.innerHTML = rows([[K('WASD') + K('↑↓←→'), t('h_move')], [K(t('space')) + K('E'), t('h_act')], [K('Shift'), t('h_run')], [K('F'), t('h_toss')], [K('X'), t('h_adj')], [K('Tab'), t('h_swap') + two], [K('Esc'), t('h_pause')], [K('🖱️'), t('mouseHint')], [K('🖱️ ↕'), t('h_zoom')]]);
    this.btn(c, t('back'), () => this.back(), 'alt');
  }
  padTick(inp) {
    const s = this.screens.querySelector('.xpad'); if (!s) return; const p = inp.pad, st = this.screens.querySelector('.pst'), id = p ? p.id : '';
    if (id !== this.padSeen) { this.padSeen = id; st.textContent = p ? '✔ ' + t('padOn') : t('padNone'); st.classList.toggle('ok', !!p); s.classList.toggle('ok', !!p); }
    for (const g of s.querySelectorAll('[data-i]')) g.classList.toggle('dn', !!(p && p.now[g.dataset.i]));
    s.querySelector('.knob').style.transform = p ? `translate(${p.ax * 11}px,${p.ay * 11}px)` : '';
  }
  toast(s) { const e = $('#toast'); e.textContent = s; e.className = ''; void e.offsetWidth; e.className = 'on'; }
  deviceChanged() {
    this.setHint(); const k = this.screens.querySelector('.keys'); if (k) k.innerHTML = this.hintHtml(true);
    const a = this.app; if (a.game && !['menu', 'splash', 'smash'].includes(a.state)) { a.view.fit(); this.layout(a.game, a.view); }
    if (this.app.input.device !== 'touch' && (this.screen || this.cncSt)) this.focusDef();
  }
  root() { return this.cncSt ? this.cnc : this.screens; }
  // devolve true se nada estava escolhido e foi preciso escolher agora
  focusDef() { const r = this.root(), a = document.activeElement; if (a && a !== r && r.contains(a)) return false; const b = r.querySelector('button.def') || r.querySelector('button:not(:disabled)'); if (b) b.focus(); return !!b; }
  setRotate() { $('#rotate').innerHTML = `<b>📱</b>${t('rotate')}`; $('#padbar').innerHTML = `<kbd class="xa">A</kbd>${t('h_ok')}<kbd class="xb">B</kbd>${t('back')}`; }
  scr_pause(c) {
    c.append(el('h2', '', t('pause')));
    const col = el('div', 'col'); c.append(col);
    this.btn(col, t('resume'), () => this.app.resume());
    if (this.app.game.tut) this.btn(col, t('tutSkip'), () => this.app.skipTut());
    this.btn(col, t('restart'), () => this.app.startLevel(this.app.game.w, this.app.game.l, !!this.app.game.tut));
    this.btn(col, t('options'), () => this.show('options', { from: 'pause' }), 'alt');
    this.btn(col, t('quit'), () => this.app.quit(), 'alt');
  }
  scr_brief(c, d) {
    if (this.app.game.tut) {
      c.append(el('h2', '', `🎓 ${t('tut')} · ${t('world')} ${d.w}`), el('h1', '', t('w' + d.w)), el('p', '', t('brief' + d.w)), el('div', 'tip', t('tutSub')), el('div', 'keys', this.hintHtml(true)));
      const col = el('div', 'col'); c.append(col); this.btn(col, t('start'), () => this.app.begin(), 'def'); this.btn(col, t('tutSkip'), () => this.app.skipTut(), 'alt'); return;
    }
    c.append(el('h2', '', `${t('world')} ${d.w} · ${t('level')} ${d.l} <span class="dtag" style="background:${DIFFS[this.app.game.diff].c}">${t('d' + this.app.game.diff)}</span>`), el('h1', '', t('w' + d.w)), el('p', '', t('brief' + d.w)));
    const g = this.app.game; c.append(el('div', 'goals', [1, 2, 3].map(n => `<span>${stars(n)}<b>${g.goal(n)}</b></span>`).join('')));
    const ev = g.ev, chips = [ev.shifts.length && 'ev_shift', ev.blackouts.length && g.byType('panel') && 'ev_blackout', ev.rush.length && 'ev_rush', ev.flips.length && g.belts.length && 'ev_flip'].filter(Boolean); if (chips.length) c.append(el('div', 'evs', chips.map(k => `<span class="${k}">${t(k)}</span>`).join('')));
    c.append(el('div', 'tip', '💡 ' + t(['tipThrow', 'tipBoost', 'tipCombo'][(d.l - 1) % 3])));
    c.append(el('div', 'keys', this.hintHtml(true)));
    const col = el('div', 'col'); c.append(col);
    this.btn(col, t('start'), () => this.app.begin());
  }
  scr_tutdone(c) {
    const [w, l] = this.app.next; c.append(el('div', 'grad', '🎓'), el('h1', '', t('tutEnd')), el('p', '', t('tutPraise')));
    const col = el('div', 'col'); c.append(col);
    this.btn(col, t('tutGo', w + '-' + l), () => this.app.startLevel(w, l, false), 'def'); this.btn(col, t('retry'), () => this.app.startLevel(w, l, true), 'alt'); this.btn(col, t('quit'), () => this.app.quit(), 'alt');
  }
  scr_result(c, r) {
    const g = this.app.game;
    c.append(el('h2', '', t('shiftEnd')), el('div', 'bigstars', [1, 2, 3].map(n => `<i class="${n <= r.stars ? 'on' : ''}" style="animation-delay:${n * .28}s">★<small>${r.goals[n - 1]}</small></i>`).join('')));
    const st = el('div'); st.style.margin = '10px 0';
    st.innerHTML = `<div class="stat"><span>${t('points')}</span><b>${r.score}</b></div><div class="stat"><span>${t('tips')}</span><b>+${r.tips}</b></div>
      <div class="stat"><span>${t('total')}</span><b>${r.total} / ${r.max}</b></div><div class="stat"><span>${t('delivered')}</span><b>${r.delivered} / ${r.orders}</b></div>` + `<div class="stat"><span>${t('bestCombo')}</span><b>×${Math.max(1, r.combo)}</b></div>` + (r.cancelled ? `<div class="stat"><span>${t('cancelled')}</span><b>${r.cancelled}</b></div>` : '');
    c.append(st);
    const col = el('div', 'col'); c.append(col);
    const nx = g.l < 6 ? [g.w, g.l + 1] : g.w < NW ? [g.w + 1, 1] : null;
    if (nx && this.app.unlocked(nx[0], nx[1])) this.btn(col, t('next'), () => this.app.startLevel(nx[0], nx[1]), 'def');
    this.btn(col, t('retry'), () => this.app.startLevel(g.w, g.l), 'alt');
    this.btn(col, t('quit'), () => this.app.quit(), 'alt');
  }

  // navegação por teclado / D-pad: escolhe o botão mais próximo na direção pedida
  nav(dir) {
    const root = this.root(), list = [...root.querySelectorAll('button:not(:disabled)')];
    if (!list.length) return;
    const cur = document.activeElement;
    if (!list.includes(cur)) return list[0].focus();
    if (this.screen === 'menu' && (dir === 'up' || dir === 'down')) { const n = list[list.indexOf(cur) + (dir === 'up' ? -1 : 1)]; return n && n.focus(); }   // as tábuas podem ainda estar a entrar
    const r = cur.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const [ax, ay] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir];
    let best = null, bs = 1e9;
    for (const b of list) {
      if (b === cur) continue;
      const q = b.getBoundingClientRect(), dx = q.left + q.width / 2 - cx, dy = q.top + q.height / 2 - cy;
      const main = dx * ax + dy * ay, side = Math.abs(dx * ay) + Math.abs(dy * ax);
      if (main < 4) continue;
      const sc = main + side * 2.5; if (sc < bs) { bs = sc; best = b; }
    }
    if (best) best.focus();
  }
  ok() { if (this.focusDef()) return; const a = document.activeElement; if (a && a.tagName === 'BUTTON' && !a.disabled) a.click(); }
  back() {
    if (this.cncSt) return this.closeCnc();
    const s = this.screen;
    if (s === 'team') this.show(this.sdata.from || 'menu'); else if (s === 'mode' || s === 'tutdone') s === 'mode' ? this.show('menu') : this.app.quit(); else if (s === 'levels') this.show('mode');
    else if (s === 'controls') this.sdata.opt ? this.show('options', { from: this.sdata.from }) : this.show(this.sdata.from || 'menu');
    else if (s === 'brief') { this.app.quit(); this.show('levels'); }
    else if (s === 'options') this.show(this.sdata.from || 'menu'); else if (s === 'pause') this.app.resume();
  }

  hintHtml(full) {
    const d = this.app.input.device, two = this.app.chars === 2 && !this.app.ai;
    if (d === 'pad') return `<kbd>L</kbd>${t('h_move')}<kbd class="xa">A</kbd>${t('h_act')}<kbd class="xb">B</kbd>${t('h_run')}<kbd>RB</kbd>${t('h_toss')}<kbd class="xx">X</kbd>${t('h_adj')}${two ? `<kbd class="xy">Y</kbd>${t('h_swap')}` : ''}<kbd>☰</kbd>${t('h_pause')}`;
    if (d === 'touch') return full ? `<kbd class="xa">✋</kbd>${t('h_act')}<kbd class="xb">💨</kbd>${t('h_run')}<kbd class="xt">➶</kbd>${t('h_toss')}<kbd class="xx">▭▭▭</kbd>${t('barHint')}${two ? `<kbd class="xy">🔄</kbd>${t('h_swap')}` : ''} · ${t('tapFloor')} · ${t('tapHint')}${isIPhone && !isApp() ? '<br>📲 ' + t('iosTip') : ''}` : '';
    return `<kbd>WASD</kbd>${t('h_move')}<kbd>${t('space')}</kbd>${t('h_act')}<kbd>Shift</kbd>${t('h_run')}<kbd>F</kbd>${t('h_toss')}<kbd>X</kbd>${t('h_adj')}${two ? `<kbd>Tab</kbd>${t('h_swap')}` : ''}<kbd>Esc</kbd>${t('h_pause')}${full ? ' · ' + t('mouseHint') : ''}`;
  }

  // ---------- jogo ----------
  newGame(game, view) {
    this.world.innerHTML = ''; $('#tickets').innerHTML = ''; this.tickets.clear(); this.balloons = []; this.closeCnc();
    this.labels = game.stations.map(s => {
      const e = el('div', 'slab' + (s.type === 'giro' || s.type === 'resm' ? ' below' : '') + (s.type === 'table' ? ' tbl' : '') + (s.type === 'truck' ? ' van' : '')); e.style.setProperty('--c', s.type === 'shelf' ? BRANDS[s.brand].color : ST[s.type].c);
      e.innerHTML = '<span></span><div class="bar"><i></i></div>';
      this.world.append(e);
      return { e, txt: e.firstChild, bar: e.querySelector('i'), html: '', s };
    });
    this.plabs = game.players.map((p, i) => { const e = el('div', 'plab' + (p.brain ? ' ai' : ''), '<span class="it"></span><div class="bar"><i></i></div>'); e.style.setProperty('--pc', PCOL[i]); this.world.append(e); return { e, it: e.firstChild, bar: e.querySelector('i'), html: null }; });
    this.pmark = el('div', 'pmark', '❗ ' + t('who_patroa')); this.pmark.style.display = 'none'; this.world.append(this.pmark);
    $('#banner').textContent = t('stopped'); this.setRotate(); this.timeHtml = ''; this.skyPop();
    document.body.classList.toggle('two', game.nChars === 2 && !game.players.some(p => p.brain)); document.body.classList.toggle('tut', !!game.tut); document.body.classList.remove('cine'); $('#coach').className = ''; this.coachK = '';
    this.arrow = el('div', 'arrow', '<i></i>'); this.arrow.style.display = 'none'; this.world.append(this.arrow);
    for (const [k, h] of [['action', 'h_act'], ['dash', 'h_run'], ['toss', 'h_toss'], ['swap', 'h_swap']]) $(`#btns [data-b=${k}] small`).textContent = t(h);
    this.buildBar(game); this.layout(game, view); this.scoreHtml = null; this.comboV = -1; $('#event').className = ''; $('#count').className = ''; $('#hint').innerHTML = this.hintHtml();
  }

  layout(game, view) {
    for (const L of this.labels) if (L) {
      const g = L.s.mv && view.stG[game.stations.indexOf(L.s)], p = g ? view.project(g.position.x + view.W / 2, g.position.z + view.H / 2, ST[L.s.type].h + g.position.y) : L.e.classList.contains('below') ? view.project(L.s.cx, L.s.cy + .52, .1) : view.project(L.s.cx, L.s.cy, ST[L.s.type].h), up = L.s.type === 'shelf' && L.s.tiles[0].x % 2 === 0 ? 19 : 0;   // estantes alternadas para não se sobreporem
      L.e.style.left = p.x + 'px'; L.e.style.top = p.y - up + 'px';
    }
  }

  // máquinas que aceitam o que o jogador leva: ficam a saltar
  wants(s, c, game) {
    if (!c) return false;
    if (c.kind === 'slab') return s.type === CATS[BRANDS[c.brand].cat].saw && !s.slab && !s.out;
    if (s.type === 'rack') return s.present && !c.steps.length && game.rackSide(s, c.orderId, true) >= 0;
    return { polisher: 'polish', cnc: 'holes', giro: 'giro', resm: 'glue' }[s.type] === c.steps[0] && !s.item && s.type !== 'table';
  }
  stationHtml(s, game, tgt, carry) {
    const ok = '<span class="rdy">✔</span>', ic = `<span class="bub">${stepIcon(ST_ICON[s.type])}</span>`, nm = tgt || game.tut ? `<b>${t('st_' + s.type)}</b>` : '';
    const pc = it => `<span class="bub pc">${pieceIcon(it.type, it.mat.c)}</span>`, held = s.item && s.item.kind === 'piece' ? pc(s.item) : '';
    switch (s.type) {
      case 'shelf': return `<b>${brandName(s.brand)}</b>` + (tgt || s.thick !== 2 ? `<span class="chip key">${s.thick} cm</span>` : '');
      case 'table': return !s.item ? '' : held ? `${held}<em>#${s.item.orderId}</em>` : `<span class="bub pc">${slabIcon(BRANDS[s.item.brand].color)}</span><em>${s.item.thick}</em>`;
      case 'saw': case 'sawcnc': {
        const o = s.slab && game.order(s.orderId), cls = o ? (CATS[o.cat].speed === s.speed ? 'ok' : 'bad') : '';
        return `${s.out ? pc(s.out) + ok : ic}${nm}<span class="chip ${cls}">${'▮'.repeat(s.speed + 1)}${'▯'.repeat(2 - s.speed)}${tgt || cls === 'bad' ? ' ' + t('sp' + s.speed) : ''}</span>${o ? `<em>#${o.id}</em>` : ''}`;
      }
      case 'polisher': {
        const need = carry && carry.kind === 'piece' && carry.steps[0] === 'polish' ? carry.thick : 0;
        return `${s.done ? held + ok : ic}${nm}<span class="chip ${need ? (need === s.thick ? 'ok' : 'bad') : 'key'}">${s.thick} cm</span>`;
      }
      case 'truck': return game.truck.away ? `<span class="bub">${stepIcon('van')}</span><b>${game.truck.dur > 5 ? '🚦 ' : ''}${Math.ceil(game.truck.dur - game.truck.t)}s</b>` : '';
      case 'panel': return `${ic}${nm}${game.power ? '' : '<span class="chip bad">⚡</span>'}`;
      case 'cnc': return `${s.done ? held + ok : ic}${nm}${s.item && !s.running && !s.done ? '<span class="chip bad">?</span>' : ''}`;
      case 'giro': case 'resm': return `${s.done ? held + ok : ''}<b>${t('st_' + s.type)}</b>`;
      case 'rack': return `<b class="let">${s.letter}</b>` + (s.present ? s.sides.map(sd => sd ? `<span class="chip ${sd.done ? 'ok' : 'key'}">#${sd.orderId} ${sd.done ? '✔' : sd.count + '/' + sd.total}</span>` : '<span class="chip nil">+</span>').join('') : '<span class="chip bad">∅</span>');
      default: return ic + nm;
    }
  }

  // Pedido em ícones: em cima a pedra e o tempo; por baixo, uma coluna por peça com as máquinas por onde passa.
  ticketEl(o) {
    const e = el('div', 'ticket'), b = BRANDS[o.brand], P = this.app.portraits, look = o.id * 5 % 6, G = [];
    for (const p of o.pieces) { const k = [p.type, p.thick, p.steps.join(), p.holes.join()].join('|'), q = G.find(x => x.k === k); q ? q.L.push(p) : G.push({ k, p, L: [p] }); }
    e.style.setProperty('--bc', b.color); e.style.setProperty('--mc', o.mat.c); e.style.setProperty('--n', G.length);
    e.title = `${t('ob_' + o.obra)} ${famOf(o.who)} · ${o.mat.name} · ${o.tokens.join(' + ')}`;
    // cada peça numa linha escrita: nome e trabalhos por ordem, com a cor da máquina onde se fazem
    const job = (p, k) => `<s class="j j-${k}">${t('j_' + k)}${k === 'polish' && p.thick !== o.thick ? ` <u>${p.thick} cm</u>` : k === 'holes' ? p.holes.map(h => ` <u>${t('hs_' + h)}</u>`).join('') : ''}</s>`;
    e.innerHTML = `<div class="tb"><i></i></div>
      <div class="src"><b class="no">${o.id}</b><b class="mt">${brandName(o.brand)}</b><u>${o.thick} cm</u><span class="who"><img src="${P.get('client', look, 'ok')}"><span class="fc ${o.client}" title="${t('c_' + o.client)}">${FACE[o.client]}</span></span></div>
      <div class="cols">${G.map(({ p, L }) => `<div class="cl">${pieceIcon(p.type, o.mat.c)}<div><b>${L.length > 1 ? L.length + '× ' : ''}${t('pn_' + p.type)}</b><span class="js">${p.steps.length ? p.steps.map(k => job(p, k)).join('') : `<s class="j j-rack">${t('step_rack')}</s>`}</span></div></div>`).join('')}</div>`;
    $('#tickets').append(e);
    return { e, bar: e.querySelector('.tb i'), img: e.querySelector('img'), G, cols: [...e.querySelectorAll('.cl')], jobs: [...e.querySelectorAll('.cl')].map(c => [...c.querySelectorAll('.j')]), look, mood: 'ok' };
  }

  // Tutorial: caixa com o passo seguinte e seta sobre o sítio certo
  coach(game, view) {
    const q = $('#coach'); if (!game.tut || game.scene > 0) { q.classList.remove('on'); if (this.arrow) this.arrow.style.display = 'none'; return; }
    const s = game.tut.step(), d = this.app.input.device, K = { pad: ['A', 'X', 'RB'], touch: ['✋', '⚙️', '➶'], kb: [t('space'), 'X', 'F'] }[d] || [t('space'), 'X', 'F'];
    const key = [s.k, s.a, d, getLang()].join();
    if (key !== this.coachK) {
      this.coachK = key; const a = (s.a || []).map((x, i) => s.k === 't_shelf' && !i ? `<b>${brandName(x)}</b>` : `<b>${x}</b>`);
      q.innerHTML = '<span class="cap">🎓</span><p>' + t(d === 'touch' && /^t_(shelfThick|thick|speed)/.test(s.k) ? s.k + 'T' : s.k, ...a).replace(/\{([AXF])\}/g, (_, c) => `<kbd class="${{ A: 'xa', X: 'xx', F: 'xt' }[c]}">${K['AXF'.indexOf(c)]}</kbd>`) + '</p>'; q.className = ''; void q.offsetWidth; q.className = 'on';
    }
    const p = s.s; this.arrow.style.display = p ? '' : 'none'; if (p) { const y = p.type ? ST[p.type].h + .45 : p.it ? .5 : 2.1, v = view.project(p.cx ?? p.x, p.cy ?? p.y, y); this.arrow.style.left = v.x + 'px'; this.arrow.style.top = v.y - (p.type ? 26 : 6) + 'px'; }
  }

  // Barra de ajustes do telemóvel: um toque passa ao valor seguinte, sem ir até à máquina
  buildBar(game) {
    const b = $('#bar'); b.innerHTML = ''; this.barB = [];
    for (const k of ['shelf', 'saw', 'sawcnc', 'polisher', 'cnc']) {
      if (!game.byType(k)) continue; const e = el('button', '', `<small>${t('bar_' + k)}</small><span>${k === 'shelf' ? slabIcon('#e9e4da') : stepIcon(ST_ICON[k])}<b></b></span>`); e.style.setProperty('--c', k === 'shelf' ? '#5b7fa6' : ST[k].c);
      e.addEventListener('pointerdown', x => { x.preventDefault(); const g = this.app.game; if (this.app.state !== 'play' || g.scene > 0) return; g.tune(k); this.app.input.buzz(8); e.classList.add('down'); setTimeout(() => e.classList.remove('down'), 110); });
      b.append(e); this.barB.push({ k, e, v: e.querySelector('b'), L: game.stations.filter(s => s.type === k) });
    }
  }
  syncBar(game, carry) {
    for (const q of this.barB) {
      const s = q.L[0]; let v, c = '';
      if (q.k === 'shelf') v = q.L.every(x => x.thick === s.thick) ? s.thick + ' cm' : '≠';
      else if (q.k === 'polisher') { v = s.thick + ' cm'; if (carry && carry.kind === 'piece' && carry.steps[0] === 'polish') c = carry.thick === s.thick ? 'ok' : 'bad'; if (s.running) c = 'busy'; }
      else if (q.k === 'cnc') { v = s.running ? '…' : s.opts.size ? CNC_OPTS.filter(o => s.opts.has(o.id)).slice(0, 2).map(o => o.ab.length < 3 ? o.ab : o.icon).join(' ') + (s.opts.size > 2 ? ' +' + (s.opts.size - 2) : '') : t('bar_none'); c = s.running ? 'busy' : s.item && !s.done ? 'bad' : ''; }
      else { v = t('sp' + s.speed); const o = s.slab && game.order(s.orderId); if (o) c = CATS[o.cat].speed === s.speed ? 'ok' : 'bad'; }
      const h = v + c; if (h !== q.h) { q.h = h; q.v.textContent = v; q.e.className = c; }
    }
  }

  update(game, view, dt) {
    if (view.camMoved || this.camWas) this.layout(game, view); this.camWas = view.camMoved;   // etiquetas presas às máquinas durante o zoom
    // pedidos: as peças em curso dizem que trabalhos já estão feitos
    const live = new Map(), see = it => { if (it && it.kind === 'piece') live.set(it.def, it); };
    for (const p of game.players) see(p.carry); for (const q of game.stations) { see(q.item); see(q.out); } for (const q of game.loose) see(q.it);
    for (const o of game.orders) {
      let k = this.tickets.get(o.id); if (!k) this.tickets.set(o.id, k = this.ticketEl(o));
      const f = clamp(o.tLeft / o.tTotal, 0, 1);
      k.bar.style.width = f * 100 + '%'; k.bar.style.background = f > .5 ? '#43d17a' : f > .25 ? '#ffc233' : '#ff5a4a';
      const md = f > .6 ? 'good' : f > .25 ? 'ok' : 'bad'; if (md !== k.mood) { k.mood = md; k.img.src = this.app.portraits.get('client', k.look, md); }
      k.G.forEach(({ L }, i) => { const n = L.filter(p => o.doneDefs && o.doneDefs.includes(p)).length, c = 'cl' + (n === L.length ? ' ok' : L.every(p => o.toCut.includes(p)) ? '' : ' wip'); if (k.cols[i].className !== c) k.cols[i].className = c;
        k.jobs[i].forEach((j, n) => { const st = L[0].steps[n], dn = !!st && L.every(p => (o.doneDefs && o.doneDefs.includes(p)) || (live.has(p) && !live.get(p).steps.includes(st))); if (j.dn !== dn) j.classList.toggle('dn', j.dn = dn); }); });
      k.e.classList.toggle('first', o === game.orders[0]);
      k.e.classList.toggle('late', o.tLeft <= 0); k.e.classList.toggle('hurry', f > 0 && f < .2);
    }
    for (const [id, k] of this.tickets) if (!game.orders.some(o => o.id === id)) { k.e.classList.add('gone'); setTimeout(() => k.e.remove(), 320); this.tickets.delete(id); }

    // pontuação
    const tot = game.score + game.tips, g3 = game.goal(3), tl = Math.ceil(game.timeLeft), sh = game.tut ? '' : `${COIN}<div class="pn"><div class="pts">${tot}</div><div class="gb"><i style="width:${Math.min(100, tot / g3 * 100)}%"></i>${[1, 2, 3].map(n => `<b class="${tot >= game.goal(n) ? 'on' : ''}" style="left:${game.goal(n) / g3 * 100}%">★</b>`).join('')}</div></div>`;
    if (sh !== this.scoreHtml) $('#score').innerHTML = this.scoreHtml = sh;
    const th = game.tut ? `<div class="pn"><div class="time">🎓</div><small>${t('tut')} · ${t('world')} ${game.w}</small></div>` : `<div class="pn"><div class="time ${tl <= 30 ? 'low' : ''}">${Math.floor(tl / 60)}:${String(tl % 60).padStart(2, '0')}</div><div class="tl"><i style="width:${tl / game.duration * 100}%"></i></div><small>${game.w}-${game.l} · <span style="color:${DIFFS[game.diff].c}">${t('d' + game.diff)}</span></small></div>${TAPE}`;
    if (th !== this.timeHtml) $('#time').innerHTML = this.timeHtml = th;

    if (game.combo !== this.comboV) { const c = $('#combo'); this.comboV = game.combo; c.className = game.combo > 1 ? 'on' : ''; if (game.combo > 1) { c.innerHTML = `<b>×${game.combo}</b><span>${t('combo')}</span>`; c.style.animation = 'none'; void c.offsetWidth; c.style.animation = ''; } }
    document.body.classList.toggle('rush', game.rush > 0); document.body.classList.toggle('blackout', !game.power);
    if (game.stations.some(s => s.mv) || this.wasMv) { this.wasMv = game.stations.some(s => s.mv); this.layout(game, view); }

    // estações
    const tg = game.players[game.active].target, carry = game.players[game.active].carry;
    if (this.app.input.device === 'touch') this.syncBar(game, carry);
    if (this.lit !== !!tg) { this.lit = !!tg; $('#btns .ba').classList.toggle('lit', this.lit); }
    for (const L of this.labels) {
      if (!L) continue;
      const s = L.s, h = this.stationHtml(s, game, s === tg, game.players[game.active].carry);
      if (h !== L.html) L.txt.innerHTML = L.html = h;
      L.e.classList.toggle('run', s.running); L.e.classList.toggle('hot', s.heat > .6 || s.jam); L.e.classList.toggle('jam', s.jam); L.e.classList.toggle('warn', s.warn); L.e.classList.toggle('mini', !s.running && s !== tg && !s.jam && !s.done && !s.out && s.type !== 'shelf' && s.type !== 'rack' && !(s.type === 'panel' && !game.power) && !s.item && !(s.type === 'polisher' && carry && carry.kind === 'piece' && carry.steps[0] === 'polish') && !((s.type === 'saw' || s.type === 'sawcnc') && s.slab)); L.e.classList.toggle('tgt', s === tg); L.e.classList.toggle('want', this.wants(s, carry, game)); L.e.classList.toggle('empty', (s.type === 'table' && !s.item) || (s.type === 'truck' && !game.truck.away)); L.e.classList.toggle('off', s.type === 'rack' && !s.present);
      if (s.running) L.bar.style.width = s.prog * 100 + '%';
    }

    // jogadores
    game.players.forEach((p, i) => {
      const L = this.plabs[i], q = view.project(p.x, p.y, p.carry && p.carry.kind === 'slab' ? 2.05 : 1.75);
      L.e.style.left = q.x + 'px'; L.e.style.top = q.y + 'px';
      const c = p.carry, nx = !c ? '' : c.kind === 'slab' ? 'saw' : { polish: 'polish', holes: 'holes', giro: 'giro', glue: 'glue' }[c.steps[0]] || 'rack', who = p.brain ? `<b class="nm">${nameOf(CAST[game.looks[i]].id)}${game.strike ? ' 😤 ' + t('onStrike') : ''}</b>` : '';
      const h = who + (c ? `<span class="hold">${c.kind === 'slab' ? slabIcon(BRANDS[c.brand].color) + c.thick : `<em>#${c.orderId}</em>` + pieceIcon(c.type, c.mat.c)}${c.chip || c.grave ? '⚠' : ''}<u>➜</u>${stepIcon(nx)}</span>` : '');
      if (h !== L.html) { L.it.innerHTML = L.html = h; L.it.style.display = h ? '' : 'none'; }
      L.e.classList.toggle('work', !!p.work);
      if (p.work) L.bar.style.width = p.work.prog / p.work.dur * 100 + '%';
    });

    // Patroa e balões
    this.coach(game, view); document.body.classList.toggle('cine', game.scene > 0);
    const pa = game.patroa;
    this.pmark.style.display = pa && pa.state !== 'out' && !(game.scene > 0) ? '' : 'none';
    if (pa) { const q = view.project(pa.x, pa.y, 1.55); this.pmark.style.left = q.x + 'px'; this.pmark.style.top = q.y + 'px'; }
    document.body.classList.toggle('frozen', game.frozen);
    document.body.classList.toggle('lowtime', game.timeLeft <= 20 && !game.over);
    this.balloons = this.balloons.filter(b => {
      b.ttl -= dt; if (b.ttl <= 0) { b.e.remove(); return false; }
      const q = view.project(b.a.x, b.a.y, b.a.h || 1.4);
      b.e.style.left = clamp(q.x, 110, innerWidth - 110) + 'px'; b.e.style.top = Math.max(60, q.y) + 'px';
      return true;
    });
  }

  balloon(a, who, text) {
    const old = this.balloons.find(b => b.a === a); if (old) { old.e.remove(); this.balloons.splice(this.balloons.indexOf(old), 1); }
    const [nm, col] = WHO[who] || WHO.op, e = el('div', 'balloon', (nm || who === 'mate' ? `<small>${who === 'mate' ? nameOf(CAST[this.app.game.looks[1]].id) : t(nm)}</small>` : '') + text);
    e.style.setProperty('--bc', col); this.world.append(e);
    this.balloons.push({ e, a, ttl: 2.8 });
  }

  float(q, text, cls) {
    const e = el('div', 'float ' + (cls || ''), text); e.style.left = q.x + 'px'; e.style.top = q.y + 'px';
    this.world.append(e); setTimeout(() => e.remove(), 1300);
  }

  event(k) {
    const e = $('#event'), sub = ['shift', 'blackout', 'rush', 'patroa', 'strike'].includes(k) ? `<small>${t('ev_' + k + '_s')}</small>` : '';
    e.innerHTML = `<b>${t('ev_' + k)}</b>${sub}`; e.className = ''; void e.offsetWidth; e.className = 'on ev-' + k;
  }
  skyHtml(k) { return `<b>${{ sun: '☀️', cloud: '☁️', rain: '🌧️', storm: '⛈️', fog: '🌫️' }[k]}</b><span>${t('wx_' + k)}<small>${t('wx_' + k + '_s')}</small></span>`; }
  skyPop() { const e = $('#sky'), g = this.app.game; e.innerHTML = this.skyHtml(g.wx); e.className = g.tut ? 'off' : ''; void e.offsetWidth; e.classList.add('pop'); }
  count(n) { const c = $('#count'); c.textContent = n > 0 ? n : t('go'); c.className = ''; void c.offsetWidth; c.className = 'on' + (n > 0 ? '' : ' go'); }
  cncKey(n) { const b = this.cnc.querySelectorAll('.ops button')[n]; if (!b) return; b.click(); const go = this.cnc.querySelector('.go'); if (go) go.focus(); }

  // palavra de banda desenhada junto à porta
  boom(txt, cls) { const e = el('div', 'boomw ' + cls, txt); e.style.setProperty('--r', (Math.random() * 24 - 12) + 'deg'); e.style.left = 50 + (cls === 'kn' ? (Math.random() < .5 ? -1 : 1) * (13 + Math.random() * 7) : 0) + '%'; e.style.top = (cls === 'kn' ? 26 + Math.random() * 16 : 24) + '%'; document.body.append(e); setTimeout(() => e.remove(), 900); }
  flash() { const f = $('#flash'); f.classList.add('on'); requestAnimationFrame(() => requestAnimationFrame(() => f.classList.remove('on'))); }
  setHint() { $('#hint').innerHTML = this.hintHtml(); }

  // ---------- painel da CNC de furos ----------
  openCnc(s) {
    this.cncSt = s; const g = this.app.game, c = this.cnc; c.classList.remove('hidden');
    c.innerHTML = `<h3>${t('st_cnc')}${s.item ? ` · #${s.item.orderId} ${pieceIcon(s.item.type, s.item.mat.c)}` : ''}</h3>${s.item ? `<p class="want">${t('wants')}: ${s.item.holesReq.map(h => { const o = CNC_OPTS.find(x => x.id === h); return `<span class="chip key ${s.item.holesDone.includes(h) ? 'ok' : ''}">${o.icon} ${o.ab}</span>`; }).join('')}</p>` : ''}<div class="ops"></div><div class="row"></div>`;
    const ops = c.querySelector('.ops'), row = c.querySelector('.row');
    for (const [i, o] of CNC_OPTS.entries()) {
      const b = el('button', s.opts.has(o.id) ? 'on' : '', `<kbd>${i + 1}</kbd><span class="ic">${o.icon}</span><b>${o.ab}</b>${t(o.key).toUpperCase() === o.ab ? '' : t(o.key)}`);
      b.onclick = () => { g.cncToggle(s, o.id); b.classList.toggle('on', s.opts.has(o.id)); };
      ops.append(b);
    }
    const go = el('button', 'go', '▶ ' + t('cncGo')); go.disabled = !s.item || s.done;
    go.onclick = () => { if (g.cncStart(s)) this.closeCnc(); };
    const cl = el('button', '', t('cncClose')); cl.onclick = () => this.closeCnc();
    row.append(go, cl);
    if (this.app.input.device !== 'touch') ops.firstChild.focus();
  }
  closeCnc() { this.cncSt = null; this.cnc.classList.add('hidden'); if (document.activeElement) document.activeElement.blur(); }
}
