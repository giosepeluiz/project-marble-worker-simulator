// Ecrã inteiro, orientação horizontal e ecrã sempre aceso durante o jogo.
const D = document, R = D.documentElement;
const req = R.requestFullscreen || R.webkitRequestFullscreen;
export const isIPhone = /iPhone|iPod/.test(navigator.userAgent);
export const canFull = !!req && !isIPhone && (D.fullscreenEnabled ?? D.webkitFullscreenEnabled ?? true);
export const isFull = () => !!(D.fullscreenElement || D.webkitFullscreenElement);
export const isApp = () => navigator.standalone === true || ['fullscreen', 'standalone'].some(m => matchMedia(`(display-mode: ${m})`).matches);
export const isPhone = () => matchMedia('(pointer: coarse)').matches;

export class Screen {
  constructor({ onExit, onRefused }) {
    this.pending = false; this.onRefused = onRefused; this.was = false; this.lock = null; this.awake = false;
    const ch = () => { const f = isFull(); if (f) this.pending = false; if (this.was && !f) onExit(); this.was = f; };
    D.addEventListener('fullscreenchange', ch); D.addEventListener('webkitfullscreenchange', ch);
    // os navegadores só aceitam o pedido num gesto: se for recusado (ex.: começou com o comando), tenta no gesto seguinte
    for (const k of ['click', 'keydown']) addEventListener(k, () => { if (this.pending) this.enter(true); });
    D.addEventListener('visibilitychange', () => { if (!D.hidden && this.awake) this.keepAwake(true); });
    D.body.classList.toggle('nofull', !canFull);
  }
  async enter(retry) {
    if (isFull() || !canFull || isApp()) return this.landscape();
    this.pending = false;
    try { await req.call(R, { navigationUI: 'hide' }); } catch (e) { this.err = String(e); if (!retry) { this.pending = true; if (!this.told) { this.told = true; this.onRefused(); } } return; }
    // Esc continua a pausar em vez de sair do ecrã inteiro (Chrome e Edge)
    try { await navigator.keyboard.lock(['Escape']); } catch (e) { }
    this.landscape();
  }
  exit() { this.pending = false; this.was = false; const f = D.exitFullscreen || D.webkitExitFullscreen; if (isFull() && f) { const p = f.call(D); if (p && p.catch) p.catch(() => { }); } }
  async landscape() { if (isPhone()) try { await screen.orientation.lock('landscape'); } catch (e) { } }
  async keepAwake(on) {
    this.awake = on;
    try { if (on && navigator.wakeLock && (!this.lock || this.lock.released)) this.lock = await navigator.wakeLock.request('screen'); else if (!on && this.lock) { this.lock.release(); this.lock = null; } } catch (e) { }
  }
}
