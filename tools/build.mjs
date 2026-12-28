// Gera a versão de publicação em dist/ (ou na pasta indicada): um só ficheiro JS, com o three.js e a letra incluídos.
// Uso: node tools/build.mjs [pasta de saída] [pasta com node_modules]
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { createRequire } from 'node:module';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), out = path.resolve(process.argv[2] || path.join(root, 'dist')), mods = path.resolve(process.argv[3] || root);
const esbuild = (await import(pathToFileURL(createRequire(path.join(mods, 'x.js')).resolve('esbuild')))).default;
const { version } = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
const three = path.join(mods, 'node_modules/three');
const r = await esbuild.build({ entryPoints: [path.join(root, 'src/main.js')], bundle: true, minify: true, format: 'esm', target: ['chrome100', 'safari15', 'firefox110'], outfile: path.join(out, 'game.js'), alias: { 'three/addons': path.join(three, 'examples/jsm'), three: path.join(three, 'build/three.module.js') }, legalComments: 'none', banner: { js: `/* Marble Worker Simulator ${version} | three.js (MIT) https://threejs.org */` }, metafile: true });
await esbuild.build({ entryPoints: [path.join(root, 'css/style.css')], minify: true, outfile: path.join(out, 'css/style.css') , external: ['*.woff2'], bundle: true });
let h = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(/<script type="importmap">[\s\S]*?<\/script>\s*/, '').replace('src/main.js', 'game.js?v=' + version).replace('css/style.css', 'css/style.css?v=' + version);
if (/cdn\.|googleapis/.test(h)) throw new Error('ficou uma dependência externa no index.html');
// na Vercel, a imagem de partilha precisa do endereço completo
const site = process.env.VERCEL_PROJECT_PRODUCTION_URL; if (site) h = h.replace('content="img/capa.jpg"', `content="https://${site}/img/capa.jpg"`);
fs.writeFileSync(path.join(out, 'index.html'), h);
for (const f of ['img', 'fonts', 'manifest.webmanifest', 'robots.txt', '404.html']) if (fs.existsSync(path.join(root, f))) fs.cpSync(path.join(root, f), path.join(out, f), { recursive: true });
console.log(`dist ${version}: game.js ${Math.round(fs.statSync(path.join(out, 'game.js')).size / 1024)} KB`);
