/* Junta los puzles elegidos por semilla y los mide más a fondo:  node pruebas/elegir-puzles.js salida.json semilla@meta:fichero.jsonl ... */
const fs = require('fs'), { spawn } = require('child_process'), { juega, prueba, azar } = require('./buscar-puzles.js');
if (process.argv[2] === '--mide') {
  const z = JSON.parse(process.argv[3]), R = azar(99); let n = 0, b = 0; const N = 150;
  for (let i = 0; i < N; i++) if (prueba(z.puzle, () => R() * 400)) n++;
  for (let i = 0; i < 80; i++) if (juega(z.puzle, z.sol.map(x => x + Math.round((R() - .5) * 10))).logrado) b++;
  console.log(JSON.stringify({ azar: n / N * 100, aguante: b / .8 }));
} else {
  const L = process.argv.slice(3).map(a => { const [q, f] = a.split(/:(.*)/), [s, meta] = q.split('@'); return fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(JSON.parse).find(r => r.semilla === +s && r.puzle.meta === +meta); });
  fs.writeFileSync(process.argv[2], JSON.stringify(L));
  let i = 0; const sig = () => { if (i >= L.length) return; const k = i++; let t = ''; const c = spawn(process.execPath, [__filename, '--mide', JSON.stringify(L[k])]); c.stdout.on('data', d => t += d); c.on('close', () => { const m = JSON.parse(t); console.log(`puzle ${k + 1}: meta ${L[k].puzle.meta}, ${L[k].puzle.cola.length} lanzamientos, al azar ${m.azar.toFixed(1)} %, aguante ${m.aguante.toFixed(0)} %`); sig(); }); };
  for (let h = 0; h < (+process.env.HILOS || 7); h++) sig();
}
