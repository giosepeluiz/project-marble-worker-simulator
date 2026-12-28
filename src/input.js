// Entrada unificada: teclado + rato, comando Xbox (Gamepad API) e toque (stick virtual + botões).
const KEYS = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  Space: 'action', KeyE: 'action', Enter: 'action', ShiftLeft: 'dash', ShiftRight: 'dash', KeyX: 'adjust', KeyF: 'toss', KeyQ: 'toss', KeyR: 'toss', Digit1: 'n0', Digit2: 'n1', Digit3: 'n2', Digit4: 'n3', Digit5: 'n4', Digit6: 'n5', Digit7: 'n6', Tab: 'swap', Escape: 'pause',
};
// mapa padrão dos comandos Xbox: A0 B1 X2 Y3 LB4 RB5 LT6 RT7 View8 Menu9 L10 R11 cruz 12-15
const PAD = { 0: 'action', 1: 'back', 2: 'adjust', 3: 'swap', 4: 'swap', 5: 'toss', 9: 'pause' };
const DEAD = .2, WAKE = .5, TAP_MS = 260, TAP_PX = 12;

export class Input {
  constructor(canvas, onDevice, onPad) {
    this.held = new Set(); this.edges = new Set(); this.click = null;
    this.device = 'kb'; this.onDevice = onDevice; this.vib = true;
    this.stick = { x: 0, y: 0, id: null, ox: 0, oy: 0 };
    this.padIdx = -1; this.padPrev = new Map(); this.navHold = {}; this.pad = null;
    addEventListener('keydown', e => {
      const a = KEYS[e.code]; if (!a || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault(); this.setDevice('kb');
      if (!e.repeat) { this.held.add(a); this.edges.add(a); }
    });
    addEventListener('keyup', e => { const a = KEYS[e.code]; if (a) this.held.delete(a); });
    addEventListener('blur', () => this.release());
    canvas.addEventListener('pointerdown', e => { this.setDevice(e.pointerType === 'touch' ? 'touch' : 'kb'); this.click = { cx: e.clientX, cy: e.clientY, opt: e.pointerType === 'mouse' && e.button === 0 }; });
    addEventListener('touchstart', () => this.setDevice('touch'), { passive: true });
    addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('gesturestart', e => e.preventDefault());   // iOS: sem zoom de pinça
    addEventListener('gamepadconnected', e => onPad && onPad(true, false));
    addEventListener('gamepaddisconnected', e => {
      const mine = this.padIdx === e.gamepad.index; this.padPrev.delete(e.gamepad.index);
      if (mine) { this.padIdx = -1; this.pad = null; }
      onPad && onPad(false, mine && this.device === 'pad');
    });

    // stick virtual: nasce onde o polegar toca; um toque curto vale como toque na máquina
    const zone = document.getElementById('stickZone'), el = this.stickEl = document.getElementById('stick'), knob = el.firstElementChild, st = this.stick;
    zone.addEventListener('pointerdown', e => {
      if (st.id !== null) return;
      st.id = e.pointerId; st.ox = e.clientX; st.oy = e.clientY; st.t = performance.now(); st.far = 0; st.R = el.offsetWidth * .43 || 52;
      try { zone.setPointerCapture(e.pointerId); } catch (_) { }
      el.classList.add('on'); el.style.left = st.ox + 'px'; el.style.top = st.oy + 'px';
    });
    zone.addEventListener('pointermove', e => {
      if (e.pointerId !== st.id) return;
      let dx = (e.clientX - st.ox) / st.R, dy = (e.clientY - st.oy) / st.R; const m = Math.hypot(dx, dy);
      st.far = Math.max(st.far, m * st.R);
      if (m > 1) { dx /= m; dy /= m; }
      knob.style.transform = `translate(${dx * st.R}px,${dy * st.R}px)`;
      const k = m < .15 ? 0 : 1; st.x = dx * k; st.y = dy * k;
    });
    const end = tap => e => {
      if (e.pointerId !== st.id) return;
      if (tap && st.far < TAP_PX && performance.now() - st.t < TAP_MS) this.click = { cx: e.clientX, cy: e.clientY, opt: false };
      this.dropStick();
    };
    zone.addEventListener('pointerup', end(true)); zone.addEventListener('pointercancel', end(false));
    for (const b of document.querySelectorAll('#btns button')) {
      const a = b.dataset.b;
      b.addEventListener('pointerdown', e => { e.preventDefault(); this.held.add(a); this.edges.add(a); b.classList.add('down'); this.buzz(8); });
      const up = () => { this.held.delete(a); b.classList.remove('down'); };
      for (const k of ['pointerup', 'pointercancel', 'pointerleave', 'lostpointercapture']) b.addEventListener(k, up);
    }
    document.getElementById('tPause').addEventListener('pointerdown', () => this.edges.add('pause'));
    if (matchMedia('(pointer: coarse)').matches) this.setDevice('touch');
  }

  dropStick() { const st = this.stick, e = this.stickEl; st.id = null; st.x = st.y = 0; e.classList.remove('on'); e.style.left = e.style.top = ''; e.firstElementChild.style.transform = ''; }
  // larga tudo: sem isto uma tecla ou um dedo podia ficar preso ao pausar ou mudar de janela
  release() { this.held.clear(); this.dropStick(); for (const b of document.querySelectorAll('#btns .down')) b.classList.remove('down'); }
  setDevice(d) { if (d !== this.device) { this.device = d; document.body.dataset.device = d; this.onDevice && this.onDevice(d); } }

  buzz(ms) { if (this.vib && this.device === 'touch' && navigator.vibrate && navigator.userActivation?.hasBeenActive !== false) try { navigator.vibrate(ms); } catch (e) { } }
  // vibração do comando (motores forte e fraco) ou do telemóvel
  rumble(strong, weak, ms) {
    if (!this.vib) return;
    if (this.device === 'touch') return this.buzz(Math.round(ms * .35));
    const g = this.device === 'pad' && this.gamepads().find(x => x.index === this.padIdx), v = g && g.vibrationActuator;
    if (v && v.playEffect) try { const p = v.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }); if (p && p.catch) p.catch(() => { }); } catch (e) { }
  }
  gamepads() { try { return [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter(g => g && g.connected && g.buttons.length >= 4); } catch (e) { return []; } }

  poll() {
    const E = this.edges, Hd = this.held;
    let mx = (Hd.has('right') ? 1 : 0) - (Hd.has('left') ? 1 : 0), my = (Hd.has('down') ? 1 : 0) - (Hd.has('up') ? 1 : 0);
    if (mx && my) { mx *= .7071; my *= .7071; }
    if (this.stick.id !== null) { mx = this.stick.x; my = this.stick.y; }
    let dash = Hd.has('dash');
    const nav = { up: E.has('up'), down: E.has('down'), left: E.has('left'), right: E.has('right') };

    // com vários comandos ligados manda o último em que se mexeu
    const pads = this.gamepads(), on = b => !!b && (b.pressed || b.value > .45);
    for (const g of pads) if (g.buttons.some(on) || Math.hypot(g.axes[0] || 0, g.axes[1] || 0) > WAKE) { this.padIdx = g.index; this.setDevice('pad'); }
    const gp = pads.find(g => g.index === this.padIdx) || pads[0];
    this.pad = null;
    if (gp) {
      const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0, m = Math.hypot(ax, ay), now = gp.buttons.map(on), pr = this.padPrev.get(gp.index) || [];
      this.pad = { id: gp.id, now, ax, ay };
      const cx = (now[15] ? 1 : 0) - (now[14] ? 1 : 0), cy = (now[13] ? 1 : 0) - (now[12] ? 1 : 0);
      if (m > DEAD) { const k = Math.min(1, (m - DEAD) / (.95 - DEAD)) / m; mx = ax * k; my = ay * k; } else if (cx || cy) { const k = cx && cy ? .7071 : 1; mx = cx * k; my = cy * k; }
      for (const i in PAD) if (now[i] && !pr[i]) E.add(PAD[i]);
      if (now[1] || now[7]) dash = true;
      // menus: repete enquanto se segura a direção
      const hz = Math.abs(ax) > Math.abs(ay), sx = hz && !this.stickFree ? ax : 0, sy = hz || this.stickFree ? 0 : ay,   // stickFree: no ecrã de teste o analógico não muda de botão
        tm = performance.now();
      const dirs = { up: now[12] || sy < -.55, down: now[13] || sy > .55, left: now[14] || sx < -.55, right: now[15] || sx > .55 };
      for (const d in dirs) {
        if (!dirs[d]) this.navHold[d] = 0;
        else if (!this.navHold[d]) { nav[d] = true; this.navHold[d] = tm + 380; }
        else if (tm > this.navHold[d]) { nav[d] = true; this.navHold[d] = tm + 130; }
      }
      this.padPrev.set(gp.index, now);
    }
    const out = { mx, my, dash, action: E.has('action'), adjust: E.has('adjust'), swap: E.has('swap'), toss: E.has('toss'), num: [0, 1, 2, 3, 4, 5, 6].filter(i => E.has('n' + i)), pause: E.has('pause'), back: E.has('back'), click: this.click, nav };
    E.clear(); this.click = null;
    return out;
  }
}
