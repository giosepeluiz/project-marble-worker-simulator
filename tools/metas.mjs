// Garante que as 3 estrelas são sempre alcançáveis. Um jogador automático joga cada turno pelas regras do jogo.
//   node tools/metas.mjs gerar      escolhe turnos e metas e escreve src/goals.js (alguns minutos)
//   node tools/metas.mjs verificar  volta a jogar todos os turnos publicados e acusa os que não cheguem às 3 estrelas
// Correr "gerar" sempre que mudarem regras, tempos, mapas, pedidos ou a inteligência do ajudante.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import { fileURLToPath } from 'node:url';
globalThis.document = { documentElement: {} };
const [cmd, ...a] = process.argv.slice(2), OUT = new URL('../src/goals.js', import.meta.url), me = fileURLToPath(import.meta.url);
const H = { sfx() { }, say() { }, fx() { }, flash() { }, openCnc() { }, float() { }, event() { } }, E = { mx: 0, my: 0 };
const DT = [() => 1 / 30, () => 1 / 60, () => .012 + Math.random() * .03];
const only = (process.env.SO || '').split(',').filter(Boolean).map(Number);   // SO=1,2 limita os mundos (ensaio)

async function job(kind, d, m, w, l) {
  const { Game } = await import('../src/game.js'), { GOALS } = await import('../src/goals.js');
  // modos: 0 sozinho · 1 com ajudante · 2 a alternar (só um trabalha: limite inferior do que uma pessoa consegue)
  const play = (seed, dt, alone) => {
    const g = new Game({ diff: d, world: w, level: l, mode: m, chars: m ? 2 : 1, bots: alone ? [1] : m ? [0, 1] : [0], skill: .8, seed }, H); g.noStrike = true; if (m === 2) g.players[1].brain.think = () => { };
    for (let t = 0; !g.over && t < 900;) { const q = dt(); t += q; g.update(q, E); } return g.score + g.tips;
  };
  if (kind === 'v') { const [goal, seeds] = GOALS[d][m][w - 1][l - 1]; let ok = 0, n = 0, bad = []; for (const s of seeds) { let hit = 0; for (let i = 0; i < 9 && !(i > 2 && hit); i++) { n++; if (play(s, DT[i % 3]) >= goal) { ok++; hit++; } } if (!hit) bad.push(s); } return { n, ok, bad }; }
  const F = Math.min(.92, (m === 2 ? .88 : m === 1 ? .82 : [.65, .7, .74, .78, .8, .8][Math.min(w, 6) - 1]) * [.72, 1, 1.06, 1.1][d]);
  const c = Array.from({ length: 20 }, (_, i) => { const s = 1000 * w + 100 * l + i; return [Math.min(...[0, 1, 0].map(k => play(s, DT[k]))), s]; }).sort((x, y) => y[0] - x[0]).slice(0, 8);
  // o ajudante sozinho (jogador parado, sem greve) não pode chegar às 2 estrelas
  const alone = m === 1 ? Math.max(...c.flatMap(([, s]) => [play(s, DT[0], 1), play(s, DT[1], 1)])) : 0;
  const goal = Math.ceil(Math.max(c[7][0] * F, alone / .63) / 5) * 5, r = c.map(([, s]) => [[0, 1, 2, 0, 1].map(k => play(s, DT[k])).sort((x, y) => x - y)[1], s]).sort((x, y) => y[0] - x[0]).slice(0, 6);
  if (alone && Math.floor(r[5][0] * .95 / 5) * 5 < alone / .65) console.error('ajudante forte demais', d, w, l, alone, r[5][0]);
  return [Math.max(15, Math.min(goal, Math.floor(r[5][0] * .95 / 5) * 5)), r.map(x => x[1]).sort((x, y) => x - y)];
}

if (cmd === 'tarefa') process.stdout.write(JSON.stringify(await job(a[0], ...a.slice(1).map(Number))));
else if (cmd === 'gerar' || cmd === 'verificar') {
  const J = []; for (let l = 6; l; l--) for (let w = 9; w; w--) if (!only.length || only.includes(w)) for (let d = 3; d >= 0; d--) for (let m = 0; m < 3; m++) J.push([d, m, w, l]);
  const R = new Map(), total = J.length, run = j => new Promise((ok, ko) => { const p = spawn(process.execPath, [me, 'tarefa', cmd[0], ...j]); let s = '', e = ''; p.stdout.on('data', x => s += x); p.stderr.on('data', x => e += x); p.on('close', c => { if (e && !c) console.log(e.trim()); c ? ko(new Error(e)) : ok(JSON.parse(s)); }); });
  await Promise.all(Array.from({ length: Math.max(1, Math.floor(os.cpus().length * .7)) }, async () => { for (let j; j = J.shift();) { R.set(j.join(), await run(j)); if (R.size % 36 === 0) console.log(`${R.size}/${total}`); } }));
  if (cmd === 'verificar') { let n = 0, ok = 0, b = 0; for (const [k, r] of R) { n += r.n; ok += r.ok; if (r.bad.length) { b += r.bad.length; console.log('sem prova', k, r.bad.join(' ')); } } console.log(`${n} partidas, ${ok} com 3 estrelas, ${b} turnos sem prova`); process.exitCode = b ? 1 : 0; }
  else if (only.length) console.log('ensaio:', [...R].slice(0, 4).map(([k, r]) => k + ' ' + JSON.stringify(r)).join('\n'));
  else { const Q = [1, 2, 3, 4, 5, 6], QW = [1, 2, 3, 4, 5, 6, 7, 8, 9]; fs.writeFileSync(OUT, '// Gerado por tools/metas.mjs: [dificuldade][modo][mundo][nível] = [pontos para 3 estrelas, turnos verificados].\n// Se mudar regras, tempos, mapas ou pedidos, é preciso voltar a gerar.\nexport const GOALS = [\n' + [0, 1, 2, 3].map(d => ' [\n' + [0, 1, 2].map(m => '  [\n' + QW.map(w => '   ' + JSON.stringify(Q.map(l => R.get([d, m, w, l].join()))) + ',').join('\n') + '\n  ],').join('\n') + '\n ],').join('\n') + '\n];\n'); console.log('src/goals.js escrito'); }
} else console.log('uso: node tools/metas.mjs gerar | verificar');
