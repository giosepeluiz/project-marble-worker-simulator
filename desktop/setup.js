// Instalador do Windows com a cara do jogo. Instala por utilizador, sem administrador.
process.noAsar = true;
const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron'), fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto'), { execFile, spawn } = require('child_process');
const NOME = 'Simulador de Marmorista', EXE = 'Marmorista.exe', LISTA = 'conteudo.json', CHAVE = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\SimuladorDeMarmorista';
const src = path.dirname(process.execPath), dados = path.join(app.getPath('appData'), NOME), log = path.join(os.tmpdir(), 'marmorista-instalador.log');
const menu = path.join(app.getPath('appData'), 'Microsoft/Windows/Start Menu/Programs', NOME + '.lnk'), area = path.join(app.getPath('desktop'), NOME + '.lnk');
const diz = m => { try { fs.appendFileSync(log, `${new Date().toISOString()} ${m}\n`); } catch (e) { } };
const corre = (f, a) => new Promise(ok => execFile(f, a, { windowsHide: true, encoding: 'utf8' }, (e, out) => ok({ e, out: out || '' })));
const ps = c => corre('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', c]), aspas = s => `'${s.replace(/'/g, "''")}'`;
const le = async v => { const { out } = await corre('reg.exe', ['query', CHAVE, '/v', v]); const m = out.match(/REG_\w+\s+(.+)/); return m ? m[1].trim() : ''; };
const lista = d => { try { return JSON.parse(fs.readFileSync(path.join(d, LISTA), 'utf8')); } catch (e) { return null; } };
// só conta a cópia instalada: o próprio instalador também se chama Marmorista.exe
// ao desinstalar, os processos auxiliares são os do próprio desinstalador: aí contam só as janelas
const abertos = async d => +(await ps(`@(Get-Process Marmorista -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq ${aspas(path.join(d, EXE))} -and $_.Id -ne ${process.pid}${path.resolve(d) === path.resolve(src) ? ' -and $_.MainWindowHandle -ne 0' : ''} }).Count`)).out.trim() || 0;
async function fecha(d) {   // pede para fechar; nunca encerra à força
  await ps(`Get-Process Marmorista -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq ${aspas(path.join(d, EXE))} -and $_.Id -ne ${process.pid} -and $_.MainWindowHandle -ne 0 } | ForEach-Object { [void]$_.CloseMainWindow() }`);
  for (let i = 0; i < 20; i++) { if (!await abertos(d)) return true; await new Promise(r => setTimeout(r, 500)); } return false;
}
async function estado() { const pasta = await le('InstallLocation'), versao = await le('DisplayVersion'), ha = !!(pasta && fs.existsSync(path.join(pasta, EXE))); return { ha, versao: ha ? versao : '', pasta: ha ? pasta : path.join(process.env.LOCALAPPDATA, 'Programs', NOME), dados: fs.existsSync(dados), nova: app.getVersion(), lingua: app.getLocale() }; }
// uma pasta com outras coisas nunca é usada diretamente: cria-se uma subpasta
const destino = d => { d = path.resolve(d); return fs.existsSync(d) && fs.readdirSync(d).length && !lista(d) ? path.join(d, NOME) : d; };
function apaga(d) {   // apaga só o que o instalador pôs lá, ficheiro a ficheiro
  const l = lista(d); if (!l) return; const pastas = new Set();
  for (const f in l) { const p = path.resolve(d, f); if (!p.startsWith(path.resolve(d) + path.sep)) continue; fs.rmSync(p, { force: true }); for (let q = path.dirname(p); q.length > d.length; q = path.dirname(q)) pastas.add(q); }
  fs.rmSync(path.join(d, LISTA), { force: true }); for (const q of [...pastas].sort((a, b) => b.length - a.length)) try { fs.rmdirSync(q); } catch (e) { } try { fs.rmdirSync(d); } catch (e) { }
}
async function instala(o, passo) {
  const d = destino(o.pasta), novo = d + '.novo', velho = d + '.antigo', l = lista(src); if (!l) throw new Error('conteudo.json em falta'); diz(`instalar ${app.getVersion()} em ${d}`);
  if (fs.existsSync(novo)) { if (!lista(novo)) throw new Error('A pasta já existe: ' + novo); apaga(novo); }
  if (await abertos(d)) { if (!o.fechar) throw new Error('aberto'); if (!await fecha(d)) throw new Error('aberto'); }
  let feito = 0; const total = Object.values(l).reduce((a, v) => a + v.n, 0); let trocado = false;
  try {
    fs.mkdirSync(novo, { recursive: true }); fs.copyFileSync(path.join(src, LISTA), path.join(novo, LISTA));
    for (const f in l) {
      const b = await fs.promises.readFile(path.join(src, f)); if (crypto.createHash('sha256').update(b).digest('hex') !== l[f].h) throw new Error('Ficheiro danificado: ' + f);
      fs.mkdirSync(path.dirname(path.join(novo, f)), { recursive: true }); await fs.promises.writeFile(path.join(novo, f), b); feito += l[f].n; passo(feito / total * .95);
    }
    if (fs.existsSync(d)) { if (fs.readdirSync(d).length) { fs.renameSync(d, velho); trocado = true; } else fs.rmdirSync(d); }
    fs.renameSync(novo, d);
  } catch (e) { diz('erro ' + e.stack); if (trocado && !fs.existsSync(d)) fs.renameSync(velho, d); try { apaga(novo); } catch (x) { } throw e; }   // volta ao que estava
  if (trocado) try { apaga(velho); } catch (e) { diz('limpeza ' + e.message); }
  if (o.limpar && fs.existsSync(dados)) fs.rmSync(dados, { recursive: true, force: true });
  const exe = path.join(d, EXE), at = { target: exe, cwd: d, icon: exe, iconIndex: 0, description: NOME, appUserModelId: 'com.giosepeluiz.marmorista' };
  if (o.menu) shell.writeShortcutLink(menu, 'create', at); if (o.area) shell.writeShortcutLink(area, 'create', at);
  const R = [['DisplayName', NOME], ['DisplayVersion', app.getVersion()], ['DisplayIcon', exe], ['Publisher', 'Giosepe Luiz dos Santos'], ['InstallLocation', d], ['UninstallString', `"${exe}" --desinstalar`], ['URLInfoAbout', 'https://github.com/giosepeluiz']];
  for (const [k, v] of R) await corre('reg.exe', ['add', CHAVE, '/v', k, '/t', 'REG_SZ', '/d', v, '/f']); for (const [k, v] of [['EstimatedSize', Math.round(total / 1024)], ['NoModify', 1], ['NoRepair', 1]]) await corre('reg.exe', ['add', CHAVE, '/v', k, '/t', 'REG_DWORD', '/d', String(v), '/f']);
  passo(1); diz('instalado'); return exe;
}
async function remove(o) {
  const d = src; if (!lista(d)) throw new Error('Esta cópia não foi instalada'); diz('desinstalar ' + d); if (await abertos(d) && !(o.fechar && await fecha(d))) throw new Error('aberto');
  for (const f of [menu, area]) fs.rmSync(f, { force: true });
  if (o.limpar && fs.existsSync(dados)) fs.rmSync(dados, { recursive: true, force: true });
  await corre('reg.exe', ['delete', CHAVE, '/f']);
  // o programa não se apaga a si próprio enquanto está aberto: um pequeno script acaba o trabalho
  const s = path.join(os.tmpdir(), 'marmorista-remover.ps1');
  fs.writeFileSync(s, `\ufeff$d = ${aspas(d)}\nWait-Process -Id ${process.pid} -Timeout 30 -ErrorAction SilentlyContinue\nStart-Sleep 2\n$l = Get-Content -LiteralPath (Join-Path $d '${LISTA}') -Raw | ConvertFrom-Json\n$l.PSObject.Properties.Name | ForEach-Object { Remove-Item -LiteralPath (Join-Path $d $_) -Force -ErrorAction SilentlyContinue }\nRemove-Item -LiteralPath (Join-Path $d '${LISTA}') -Force\nGet-ChildItem -LiteralPath $d -Directory -Recurse | Sort-Object { $_.FullName.Length } -Descending | Where-Object { -not (Get-ChildItem -LiteralPath $_.FullName -Force) } | Remove-Item -Force\nif (-not (Get-ChildItem -LiteralPath $d -Force)) { Remove-Item -LiteralPath $d -Force }\n`);
  // "start" separa o script deste programa; sem isso ele termina junto com a janela
  spawn('cmd.exe', ['/d', '/c', 'start', '""', '/min', 'powershell.exe', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', `"${s}"`], { detached: true, stdio: 'ignore', windowsHide: true, windowsVerbatimArguments: true, cwd: os.tmpdir() }).unref();
}
exports.run = ({ remove: tirar, silent }) => app.whenReady().then(async () => {
  if (silent) { try { if (tirar) await remove({}); else { const e = await estado(); await instala({ pasta: e.pasta, fechar: false, menu: !e.ha }, () => { }); } app.exit(0); } catch (e) { diz('silencioso ' + e.message); app.exit(1); } return; }
  const win = new BrowserWindow({ width: 880, height: 620, useContentSize: true, resizable: false, maximizable: false, fullscreenable: false, show: false, backgroundColor: '#2a2233', title: tirar ? 'Desinstalar ' + NOME : 'Instalar ' + NOME, icon: path.join(__dirname, '../dist/img/icone-512.png'), webPreferences: { preload: path.join(__dirname, 'setup/preload.js'), contextIsolation: true, sandbox: true } });
  win.removeMenu(); let ocupado = false, exe = ''; const trava = async f => { ocupado = true; try { return await f(); } finally { ocupado = false; } };
  win.on('close', e => { if (ocupado) e.preventDefault(); }); app.on('window-all-closed', () => app.quit());
  ipcMain.handle('estado', async () => ({ ...await estado(), tirar }));
  ipcMain.handle('aberto', async () => { const e = await estado(); return e.ha && await abertos(e.pasta) > 0; });
  ipcMain.handle('escolher', async (e, p) => { const r = await dialog.showOpenDialog(win, { defaultPath: p, properties: ['openDirectory', 'createDirectory'] }); return r.canceled ? null : destino(r.filePaths[0]); });
  const res = f => trava(async () => { try { return { ok: true, v: await f() }; } catch (e) { return { ok: false, m: e.message }; } });
  ipcMain.handle('instalar', (e, o) => res(async () => { exe = await instala(o, v => win.webContents.send('passo', v)); })); ipcMain.handle('remover', (e, o) => res(() => remove(o)));
  ipcMain.handle('registo', () => { try { return fs.readFileSync(log, 'utf8').slice(-4000); } catch (e) { return ''; } });
  ipcMain.handle('abrir', () => { const env = { ...process.env }; for (const k in env) if (k.startsWith('PORTABLE_EXECUTABLE')) delete env[k]; if (exe) spawn(exe, [], { detached: true, stdio: 'ignore', cwd: path.dirname(exe), env }).unref(); app.quit(); }); ipcMain.handle('sair', () => app.quit());
  win.once('ready-to-show', () => win.show()); win.loadFile(path.join(__dirname, 'setup/index.html'));
});
