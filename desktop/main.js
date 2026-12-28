// Versão de PC (Windows e Linux): abre o jogo numa janela própria, sem internet.
// O mesmo executável é o instalador (--instalar ou "Setup" no nome) e o desinstalador (--desinstalar).
const { app, BrowserWindow, protocol, net, session, shell, powerSaveBlocker } = require('electron'), path = require('path'), fs = require('fs'), { pathToFileURL } = require('url');
const args = process.argv, setup = process.platform === 'win32' && (args.includes('--instalar') || args.includes('--desinstalar') || /setup/i.test(process.env.PORTABLE_EXECUTABLE_FILE || ''));
const dist = path.join(__dirname, '../dist');
protocol.registerSchemesAsPrivileged([{ scheme: 'jogo', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
// portátil: o progresso fica na própria pasta
const portable = path.join(path.dirname(app.getPath('exe')), 'portatil.txt');
if (setup) app.setPath('userData', path.join(app.getPath('temp'), 'marmorista-setup'));
else if (app.isPackaged && fs.existsSync(portable)) app.setPath('userData', path.join(path.dirname(portable), 'dados'));
else app.setPath('userData', path.join(app.getPath('appData'), 'Simulador de Marmorista'));
if (process.platform === 'win32') app.setAppUserModelId('com.giosepeluiz.marmorista');
app.commandLine.appendSwitch('ignore-gpu-blocklist');

if (setup) require('./setup.js').run({ remove: args.includes('--desinstalar'), silent: args.includes('/S') || args.includes('--silent') });
else if (!app.requestSingleInstanceLock()) app.quit();
else {
  let win; app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(() => {
    const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'";
    protocol.handle('jogo', async q => {
      const f = path.normalize(path.join(dist, decodeURIComponent(new URL(q.url).pathname).replace(/^\/$/, '/index.html')));
      if (!f.startsWith(dist + path.sep)) return new Response('', { status: 403 });
      try { const r = await net.fetch(pathToFileURL(f).href), h = new Headers(r.headers); h.set('Content-Security-Policy', CSP); return new Response(r.body, { headers: h }); } catch (e) { return new Response('', { status: 404 }); }
    });
    // o jogo não precisa de rede nem de permissões especiais
    session.defaultSession.setPermissionRequestHandler((w, p, cb) => cb(['fullscreen', 'keyboardLock', 'screen-wake-lock'].includes(p)));
    session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, (d, cb) => cb({ cancel: true }));
    win = new BrowserWindow({ width: 1280, height: 720, minWidth: 800, minHeight: 480, show: false, autoHideMenuBar: true, backgroundColor: '#15131d', icon: path.join(dist, 'img/icone-512.png'), title: 'Simulador de Marmorista', webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false } });
    win.removeMenu(); win.once('ready-to-show', () => { win.maximize(); win.show(); });
    win.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) shell.openExternal(url); return { action: 'deny' }; });
    win.webContents.on('will-navigate', (e, u) => { if (!u.startsWith('jogo://jogo/')) e.preventDefault(); });
    win.webContents.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && i.key === 'F11') win.setFullScreen(!win.isFullScreen()); });
    powerSaveBlocker.start('prevent-display-sleep');
    if (args.includes('--teste')) setTimeout(async () => { const r = await win.webContents.executeJavaScript("({estado:__app.state,letra:document.fonts.check('800 20px \"Baloo 2\"'),gl:!!document.querySelector('#c').getContext('webgl2'),dados:!!localStorage.getItem('marmorista_save_v1')})"); fs.writeFileSync(path.join(app.getPath('temp'), 'marmorista-teste.json'), JSON.stringify({ ...r, versao: app.getVersion(), dados_em: app.getPath('userData') })); fs.writeFileSync(path.join(app.getPath('temp'), 'marmorista-teste.png'), (await win.webContents.capturePage()).toPNG()); app.quit(); }, 7000);
    win.loadURL('jogo://jogo/');
  });
}
