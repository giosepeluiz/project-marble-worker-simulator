// Arranque e ciclo principal: estados (menu, briefing, jogo, pausa, resultado), gravação e ligações.
import { View } from './view.js';
import { Game, pickSeed } from './game.js';
import { UI } from './ui.js';
import { Input } from './input.js';
import { Screen, isFull, isPhone } from './screen.js';
import { AudioSys } from './audio.js';
import { setLang, t } from './i18n.js';
import { CATS, NW } from './data.js';
import { Portraits } from './chars.js';

const SAVE_KEY = 'marmorista_save_v1';
const EMPTY = { mx: 0, my: 0, dash: false, action: false, toss: false, adjust: false, swap: false, click: null, options: null };

const $splash = a => { addEventListener('pointerdown', () => a.smash()); addEventListener('keydown', e => { if (!e.repeat) a.smash(); }); };

const app = {
  state: 'menu', chars: 1, ai: false, game: null, count: 0,
  save: { stars: {}, lang: 0, music: true, sfx: true, unlockAll: false, looks: [0, 1], q: -1, diff: 1, full: true, vib: true, stick: false, tutOn: true, tut: {}, ver: 0, zoom: 1 },

  load() { try { Object.assign(this.save, JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch (e) { }
    if (this.save.ver < 4) { this.save.ver = 4; this.save.unlockAll = false; }   // as fases abrem-se a jogar; quem quiser tudo aberto liga nas opções
    this.applySave(); },
  applySave() {
    setLang(this.save.lang); if (this.game) this.setQ(); this.audio.musicOn = this.save.music; this.audio.sfxOn = this.save.sfx; this.input.vib = this.save.vib; document.body.classList.toggle('nostick', !this.save.stick); if (!this.save.stick) this.input.dropStick();
    document.title = this.save.lang === 2 ? 'Marble Worker Simulator' : this.save.lang === 3 ? 'Simulador de Marmolista' : 'Simulador de Marmorista';
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.save)); } catch (e) { }
    if (this.game && this.state !== 'menu') this.ui.newGame(this.game, this.view);
  },
  setQ() { const q = this.save.q; this.view.setQuality(q < 0 ? (isPhone() ? 1 : 2) : q, q < 0); this.view.fit(); },
  // estrelas guardadas por dificuldade (a normal mantém as chaves antigas)
  starKey(w, l, d = this.save.diff) { return (d === 1 ? '' : d + ':') + `${w}-${l}`; },
  unlocked(w, l) {
    if (this.save.unlockAll || (w === 1 && l === 1)) return true;
    const prev = l > 1 ? `${w}-${l - 1}` : `${w - 1}-6`;
    const [pw, pl] = prev.split('-'); return [0, 1, 2, 3].some(d => (this.save.stars[this.starKey(pw, pl, d)] || 0) >= 1);
  },

  hooks() {
    const a = this;
    return {
      sfx: n => a.audio.sfx(n),
      say: (anchor, who, text) => { a.ui.balloon(anchor, who, text); a.view.talk(anchor); a.audio.talk(who); },
      fx: (k, x, y, h) => { a.view.emit(k, x, y, h, k === 'coin' ? 14 : k === 'break' ? 26 : 8); if (k === 'coin') { a.view.emit('confetti', x, y, h + .3, 26); a.view.punch(1); a.input.rumble(.35, .7, 220); } },
      event: k => {
        if (k === 'sky') { a.audio.sky(a.game.wx); return a.ui.skyPop(); }
        if (k === 'bolt') { a.view.bolt(); a.view.shake(.25); return a.audio.sfx('thunder'); }
        if (k === 'patroaIn') return a.ui.closeCnc();
        if (k === 'knock') { a.view.shake(.16); a.view.knock = 1; a.view.doorFx('dust', 7); a.audio.sfx('hit'); a.input.rumble(.4, .2, 90); return a.ui.boom(t('knock'), 'kn'); }
        if (k === 'patroa') { if (a.game.scene > 0) { a.view.shake(.6); a.view.doorFx('dust', 46); a.view.doorFx('smoke', 12); a.view.doorFx('star', 26); a.audio.sfx('boom'); a.ui.flash(); a.ui.boom(t('bang'), 'bg'); } setTimeout(() => a.audio.sfx('patroa'), 260); }
        a.ui.event(k); a.input.rumble(.5, .5, 260); if (k === 'blackout') a.view.shake(.5); if (k === 'rush') a.view.punch(1.5); if (k === 'patroa') a.ui.closeCnc(); },
      flash: () => { a.ui.flash(); a.input.rumble(1, .6, 380); a.view.shake(.35); },
      float: (x, y, h, text, cls) => a.ui.float(a.view.project(x, y, h), text, cls),
      openCnc: s => a.ui.openCnc(s),
    };
  },

  skipTut() { const [w, l] = this.next; this.save.tut[w] = 1; this.applySave(); this.startLevel(w, l, false); },
  startLevel(w, l, tut = this.save.tutOn && !this.save.tut[w]) {
    this.next = [w, l];
    if (this.input.device === 'touch') this.goFull();
    this.game = tut ? new Game({ world: w, level: 1, chars: 1, tut: true, looks: this.save.looks, seed: 1, diff: this.save.diff }, this.hooks()) : new Game({ world: w, level: l, chars: this.chars, bots: this.ai ? [1] : [], skill: .72, looks: this.save.looks, seed: pickSeed(w, l, this.chars === 1 ? 0 : this.ai ? 1 : 2, this.save.diff), diff: this.save.diff }, this.hooks());
    this.view.zt = this.view.zk = this.save.zoom || 1; this.view.build(this.game); this.ui.newGame(this.game, this.view);
    this.audio.stopMusic(); this.state = 'brief'; this.ui.show('brief', { w, l });
  },
  goFull() { if (this.save.full) this.scr.enter(); },
  begin() { this.goFull(); this.scr.keepAwake(true); this.input.release(); this.state = 'count'; this.count = 2.6; this.lastN = 0; this.view.intro = 1; this.ui.show(null); this.audio.init(); this.audio.tempo = 1; this.audio.startMusic(); this.audio.sky(this.game.wx); },
  pause() { if (this.state !== 'play') return; this.state = 'pause'; this.input.release(); this.ui.closeCnc(); this.audio.stopMusic(); this.ui.show('pause'); },
  resume() { this.goFull(); this.input.release(); this.state = 'play'; this.ui.show(null); this.audio.playing = true; this.audio.sky(this.game.wx); },
  // abertura: cada clique, toque ou tecla é uma marretada; à última a placa de mármore explode
  smash() {
    if (this.state !== 'splash' || (this.warm || 0) < 5) return; this.audio.init();   // antes disso ainda se vê o carregamento
    this.ui.swing((n, last) => { this.audio.sfx(last ? 'boom' : 'hit'); this.input.rumble(last ? 1 : .5, .6, last ? 380 : 120); },
      // o menu só aceita comandos meio segundo depois, para um clique a mais não carregar num botão
      () => { this.state = 'smash'; this.ui.show('menu', { boom: true }); this.view.coverCheer(1.6, true); this.menuMusic(); setTimeout(() => { if (this.state === 'smash') this.state = 'menu'; }, 600); });
  },
  menuMusic() { this.audio.tempo = 1; this.audio.heat = 1; this.audio.startMusic(); },
  quit() { this.scr.keepAwake(false); this.audio.stopMusic(); this.state = 'menu'; this.backdrop(); this.ui.show('menu'); this.menuMusic(); },
  // menu vivo: dois ajudantes trabalham na fábrica por trás do ecrã
  backdrop() {
    const w = 1 + Math.floor(Math.random() * NW), h = this.hooks(), no = () => { };
    this.game = new Game({ world: w, level: [2, 4][Math.random() * 2 | 0], chars: 2, bots: [0, 1], skill: .8, looks: [1 + Math.random() * 6 | 0, 1 + Math.random() * 6 | 0], seed: Date.now() & 0xffff }, { sfx: no, say: a => this.view.talk(a), fx: h.fx, flash: no, openCnc: no, float: no, event: no });
    for (let i = 0; i < 500; i++) this.game.update(1 / 30, EMPTY); this.view.build(this.game); this.view.setCover(this.save.looks);
  },

  end() {
    if (this.game.result.tut) { this.save.tut[this.game.w] = 1; this.applySave(); this.audio.stopMusic(); this.audio.sfx('star'); this.ui.closeCnc(); this.state = 'result'; return this.ui.show('tutdone'); }
    const r = this.game.result, k = this.starKey(this.game.w, this.game.l);
    if (r.stars > (this.save.stars[k] || 0)) this.save.stars[k] = r.stars;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.save)); } catch (e) { }
    this.audio.stopMusic(); this.audio.sfx(r.stars ? 'star' : 'bad');
    this.ui.closeCnc(); this.state = 'result'; this.ui.show('result', r);
  },

  frame(ts) {
    const dt = Math.max(0, Math.min(.05, (ts - this.last) / 1000 || 0)); this.last = ts;
    const inp = this.input.poll(), ui = this.ui, g = this.game;
    if (this.state === 'play') {
      if (inp.pause && !ui.cncSt) this.pause();
      else if (g.players[g.active].stun > 0 && ui.cncSt) ui.closeCnc();
      else {
        if (ui.cncSt) {
          for (const d in inp.nav) if (inp.nav[d]) ui.nav(d);
          for (const n of inp.num) ui.cncKey(n);
          if (inp.action) ui.ok();
          if (inp.adjust || inp.pause || inp.back) ui.closeCnc();
          g.update(dt, { ...EMPTY, busy: true });
          if (ui.cncSt && ui.cncSt.running) ui.closeCnc();
        } else {
          inp.options = null;
          if (inp.click) {
            const c = inp.click, p = this.view.pick(c.cx, c.cy); inp.click = null;
            if (p && c.opt) { if (p.station != null) inp.options = p.station; } else inp.click = p;
          }
          g.update(dt, inp);
        }
        const saws = g.stations.filter(s => (s.type === 'saw' || s.type === 'sawcnc') && s.running);
        this.audio.setSaw(saws.length > 0 && !g.frozen, saws.some(s => { const o = g.order(s.orderId); return o && s.speed > CATS[o.cat].speed; }));
        this.audio.tempo = g.timeLeft < 20 ? 1.3 : g.rush > 0 ? 1.14 : 1; this.audio.heat = g.combo + (g.rush > 0 ? 2 : 0);
        if (g.over) this.end();
      }
    } else if (this.state === 'count') {
      this.count -= dt; const n = Math.ceil(this.count / .85); if (n !== this.lastN) { this.lastN = n; ui.count(n); this.audio.sfx(n > 0 ? 'count' : 'go'); this.input.rumble(n > 0 ? 0 : .5, n > 0 ? .3 : .8, n > 0 ? 70 : 240); }
      if (this.count <= 0) this.state = 'play';
    } else if (this.state === 'splash') { ui.splashTick(dt); if (this.input.device === 'pad' && (inp.action || inp.pause)) this.smash();
    } else if (this.state === 'smash') {   // a placa está a rebentar
    } else {
      if (this.state === 'menu') { g.update(dt, EMPTY); if (g.over) this.backdrop(); }
      for (const d in inp.nav) if (inp.nav[d]) ui.nav(d);
      if (inp.action) ui.ok();
      if (inp.pause || inp.back) ui.back();
      if (ui.screen === 'controls') ui.padTick(this.input);
    }
    const run = this.state === 'play' || this.state === 'menu' || this.state === 'smash' || this.state === 'count' ? dt : 0;
    this.view.sync(this.game, run, dt);
    document.body.classList.toggle('intro', this.view.intro > .02);
    if (this.state !== 'menu' && this.state !== 'splash' && this.state !== 'smash') ui.update(this.game, this.view, this.state === 'play' ? dt : 0);
    if (this.state !== 'splash' || (this.warm = (this.warm || 0) + 1) < 4) this.view.render(dt); else if (this.warm === 5) this.ready();   // tapado pela placa: basta aquecer os shaders
    requestAnimationFrame(t => this.frame(t));
  },

  // tira o ecrã de carregamento
  ready() { const e = document.getElementById('load'); if (e) { e.classList.add('off'); setTimeout(() => e.remove(), 400); } },
  init() {
    const canvas = document.getElementById('c');
    this.audio = new AudioSys();
    this.input = new Input(canvas, () => this.ui && this.ui.deviceChanged(), (on, mine) => { if (!this.ui) return; this.ui.toast('🎮 ' + t(on ? 'padOn' : 'padOff')); if (mine) this.pause(); });
    this.scr = new Screen({ onExit: () => this.pause(), onRefused: () => this.ui.toast(t('fullTap')) });
    this.view = new View(canvas); this.portraits = new Portraits();
    this.ui = new UI(this);
    this.load();
    this.backdrop(); this.setQ();
    this.state = 'splash'; this.ui.show('splash'); this.view.onGag = () => { if (this.state === 'menu') { this.audio.sfx('slip'); this.audio.sfx('crack'); } };
    $splash(this);
    const upright = () => { if (isPhone() && innerHeight > innerWidth) this.pause(); };
    addEventListener('resize', () => { upright(); this.view.fit(); if (!['menu', 'splash', 'smash'].includes(this.state)) this.ui.layout(this.game, this.view); });
    addEventListener('pointerdown', () => this.audio.init(), { once: true });
    addEventListener('keydown', () => this.audio.init(), { once: true });
    addEventListener('blur', () => this.pause());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.pause(); this.audio.sleep(document.hidden); });
    addEventListener('wheel', e => {
      if (e.ctrlKey || !e.deltaY || (this.state !== 'play' && this.state !== 'count')) return;
      this.save.zoom = this.view.wheel(e.deltaY * (e.deltaMode ? 33 : 1)); clearTimeout(this.zs); this.zs = setTimeout(() => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.save)); } catch (x) { } }, 600);
    }, { passive: true });
    document.getElementById('rotate').addEventListener('click', () => this.scr.enter());
    document.getElementById('full').addEventListener('click', () => { if (isFull()) this.scr.exit(); else this.scr.enter(); });
    this.last = performance.now();
    requestAnimationFrame(t => this.frame(t));
  },
};

window.__app = app;
requestAnimationFrame(() => setTimeout(() => app.init()));   // deixa o carregamento aparecer primeiro
