// Áudio sintetizado com Web Audio: efeitos curtos, "vozes" dos balões e música que acelera no fim.
export class AudioSys {
  constructor() { this.ctx = null; this.musicOn = true; this.sfxOn = true; this.tempo = 1; this.playing = false; this.step = 0; this.nextT = 0; }

  init() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.sg = c.createGain(); this.sg.gain.value = .5; this.sg.connect(c.destination);
    this.mg = c.createGain(); this.mg.gain.value = .13; this.mg.connect(c.destination);
    const n = c.sampleRate, buf = c.createBuffer(1, n, n), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
    // ruído contínuo da serra
    const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
    this.sawF = c.createBiquadFilter(); this.sawF.type = 'bandpass'; this.sawF.frequency.value = 1800; this.sawF.Q.value = 2;
    this.sawG = c.createGain(); this.sawG.gain.value = 0;
    src.connect(this.sawF); this.sawF.connect(this.sawG); this.sawG.connect(this.sg); src.start();
    setInterval(() => this.tick(), 60);
  }

  tone(f, d, type = 'sine', v = .3, when = 0, f2 = 0, dest) {
    const c = this.ctx; if (!c) return;
    const t0 = c.currentTime + when, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + d);
    g.gain.setValueAtTime(v, t0); g.gain.exponentialRampToValueAtTime(.001, t0 + d);
    o.connect(g); g.connect(dest || this.sg); o.start(t0); o.stop(t0 + d + .02);
  }
  noise(d, v, freq, when = 0, dest) {
    const c = this.ctx; if (!c) return;
    const t0 = c.currentTime + when, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1;
    g.gain.setValueAtTime(v, t0); g.gain.exponentialRampToValueAtTime(.001, t0 + d);
    s.connect(f); f.connect(g); g.connect(dest || this.sg); s.start(t0, Math.random() * .5, d + .05);
  }

  sfx(n) {
    if (!this.ctx || !this.sfxOn) return;
    const T = (...a) => this.tone(...a);
    switch (n) {
      case 'thunder': this.noise(.18, .8, 2400); this.noise(1.6, .9, 130, .12); T(70, 1.5, 'sine', .6, .1, 28); break;
      case 'splash': this.noise(.5, .5, 700); T(420, .4, 'sine', .3, 0, 90); break;
      case 'patroa': [392, 370, 349, 196].forEach((f, i) => { T(f, i < 3 ? .2 : .6, 'sawtooth', .16, i * .24); T(f / 2, i < 3 ? .2 : .6, 'square', .12, i * .24); }); break;
      case 'pick': T(440, .09, 'triangle', .3, 0, 700); break;
      case 'place': T(520, .09, 'triangle', .3, 0, 300); break;
      case 'tick': T(900, .04, 'square', .12); break;
      case 'work': T(300, .06, 'triangle', .2, 0, 380); break;
      case 'dash': this.noise(.12, .18, 900); break;
      case 'ding': T(988, .25, 'sine', .3); T(1480, .3, 'sine', .2, .08); break;
      case 'error': T(170, .18, 'square', .18, 0, 120); break;
      case 'alert': T(700, .1, 'square', .16); T(700, .1, 'square', .16, .16); break;
      case 'crack': this.noise(.25, .7, 2600); T(90, .3, 'sine', .6, 0, 40); break;
      case 'trash': this.noise(.2, .3, 500); break;
      case 'coin': T(1320, .08, 'square', .14); T(1760, .16, 'square', .14, .08); break;
      case 'good': [660, 880, 1100, 1320].forEach((f, i) => T(f, .16, 'triangle', .25, i * .07)); break;
      case 'meh': T(440, .2, 'triangle', .25, 0, 392); break;
      case 'bad': T(300, .25, 'sawtooth', .2, 0, 150); T(200, .35, 'sawtooth', .2, .2, 90); break;
      case 'order': T(784, .12, 'sine', .25); T(1047, .2, 'sine', .25, .12); break;
      case 'late': T(220, .3, 'sawtooth', .18); break;
      case 'horn': T(330, .3, 'square', .14); T(415, .3, 'square', .14); break;
      case 'alarm': [0, .25, .5].forEach(w => { T(880, .12, 'square', .15, w); T(660, .12, 'square', .15, w + .12); }); break;
      case 'throw': this.noise(.16, .22, 1400); T(300, .16, 'sine', .22, 0, 760); break;
      case 'catch': T(620, .07, 'triangle', .3, 0, 900); T(930, .1, 'triangle', .22, .06); break;
      case 'drop': this.noise(.08, .3, 700); T(150, .1, 'sine', .35, 0, 80); break;
      case 'boost': { const f = 340 + (this.bst = ((this.bst || 0) + 1) % 8) * 55; T(f, .07, 'sawtooth', .11, 0, f * 1.5); this.noise(.05, .14, 2600); break; }
      case 'jam': T(240, .4, 'sawtooth', .22, 0, 60); this.noise(.4, .35, 900); break;
      case 'slip': T(900, .3, 'sine', .24, 0, 180); this.noise(.12, .3, 500, .28); break;
      case 'power': T(420, .9, 'sawtooth', .22, 0, 40); this.noise(.3, .4, 300); break;
      case 'powerOn': T(80, .5, 'sawtooth', .16, 0, 420); [523, 784].forEach((f, i) => T(f, .18, 'triangle', .22, .3 + i * .09)); break;
      case 'gate': this.noise(.28, .16, 420); T(130, .25, 'triangle', .18, 0, 95); break;
      case 'hit': T(160, .3, 'sine', .8, 0, 45); this.noise(.09, .8, 3200); this.noise(.25, .3, 700); break;
      case 'boom': T(120, 1.1, 'sine', 1, 0, 26); T(70, .9, 'sawtooth', .3, 0, 30); this.noise(1.1, .9, 420); this.noise(.5, .7, 2600, .02); for (let i = 0; i < 14; i++) this.noise(.05, .25, 3000 + Math.random() * 4000, .15 + Math.random() * .8); break;
      case 'slam': T(180, .16, 'sine', .5, 0, 60); this.noise(.06, .3, 1500); break;
      case 'thud': T(95, .25, 'sine', .55, 0, 42); this.noise(.14, .35, 260); break;
      case 'crane': T(110, 1.4, 'sawtooth', .09, 0, 190); break;
      case 'beep': [0, .22].forEach(w => T(1250, .08, 'sine', .12, w)); break;
      case 'combo': [523, 659, 784, 1047, 1319].forEach((f, i) => T(f, .12, 'square', .1, i * .05)); break;
      case 'count': T(523, .16, 'triangle', .35); break;
      case 'go': [784, 1047, 1319].forEach(f => T(f, .4, 'triangle', .22)); break;
      case 'star': [784, 988, 1175, 1568].forEach((f, i) => T(f, .25, 'triangle', .3, i * .1)); break;
    }
  }

  // Sons curtos e expressivos em vez de fala, para não depender do idioma.
  // som de chuva: mais forte na trovoada
  sky(k) {
    if (!this.ctx) return; if (!this.rainG) { const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(); s.buffer = this.noiseBuf; s.loop = true; f.type = 'lowpass'; f.frequency.value = 1500; this.rainG = c.createGain(); this.rainG.gain.value = 0; s.connect(f); f.connect(this.rainG); this.rainG.connect(this.sg); s.start(); }
    this.rainG.gain.setTargetAtTime(this.sfxOn ? { rain: .07, storm: .13 }[k] || 0 : 0, this.ctx.currentTime, 1.2);
  }
  talk(who) {
    if (!this.ctx || !this.sfxOn) return;
    const base = { resm: 130, giro: 340, patroa: 520, cli: 260, op: 400 }[who] || 300;
    for (let i = 0; i < 4; i++) this.tone(base * (1 + (Math.random() - .5) * .35), .07, who === 'resm' ? 'sawtooth' : 'square', .08, i * .075);
  }

  setSaw(on, wrong) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.sawG.gain.setTargetAtTime(on && this.sfxOn ? .09 : 0, t, .05);
    this.sawF.frequency.setTargetAtTime(wrong ? 3400 : 1800, t, .1);
  }

  sleep(on) { if (this.ctx) on ? this.ctx.suspend() : this.ctx.resume(); }
  startMusic() { this.playing = true; this.step = 0; if (this.ctx) this.nextT = this.ctx.currentTime + .1; }
  stopMusic() { this.sky(''); this.playing = false; this.setSaw(false); }

  // Groove em camadas: bateria e baixo sempre; metais e melodia entram com o combo e com o relógio.
  tick() {
    const c = this.ctx; if (!c || !this.playing || !this.musicOn) { if (c) this.nextT = c.currentTime + .1; return; }
    const CH = [[0, 4, 7, 11], [-3, 0, 4, 7], [2, 5, 9, 12], [-5, -1, 2, 5]], hz = s => 130.81 * Math.pow(2, s / 12), hot = this.heat || 0, M = this.mg;
    const BASS = [0, null, 0, 7, null, 12, null, 7, 0, null, 0, null, 10, null, 7, 5], LEAD = [12, null, 16, 19, null, 16, 21, null, 19, null, 16, null, 14, 12, null, 7];
    if (this.nextT < c.currentTime - .5) this.nextT = c.currentTime + .05;
    while (this.nextT < c.currentTime + .15) {
      const d = 60 / (124 * this.tempo) / 4, s = this.step++, i = s & 15, bar = (s >> 4) & 3, ch = CH[bar], w = this.nextT - c.currentTime + (i & 1 ? d * .22 : 0);
      if (i % 4 === 0) this.tone(135, .16, 'sine', 1.1, w, 42, M);
      if (i === 4 || i === 12) { this.noise(.13, .7, 1900, w, M); this.tone(210, .08, 'triangle', .35, w, 130, M); }
      this.noise(i % 4 === 2 ? .07 : .025, i & 1 ? .16 : .3, 8200, w, M);
      if (BASS[i] != null) this.tone(hz(ch[0] - 24 + BASS[i]), d * 1.7, 'sawtooth', .3, w, 0, M);
      if (i === 3 || i === 6 || i === 11 || (hot > 1 && i === 14)) for (const n of ch) this.tone(hz(n + 12), d * 1.2, 'triangle', .17, w, 0, M);
      if (LEAD[i] != null && (hot > 0 || (s >> 6) & 1)) this.tone(hz(LEAD[(i + bar * 2) % 16] ?? 12) * (hot > 2 ? 2 : 1), d * 1.3, 'square', .1 + hot * .015, w, 0, M);
      this.nextT += d;
    }
  }
}
