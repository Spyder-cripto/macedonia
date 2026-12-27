/* Busca puzles con solución:  node pruebas/buscar-puzles.js <segundos> <salida.json> [niveles separados por comas]
   Cada candidato lleva las frutas justas: si se pierde una sola fusión, no se llega. Se mide:
     azar    = cuántas de cada 100 partidas al azar lo resuelven (cuanto menos, más difícil)
     obvio   = si lo resuelve quien suelta siempre encima de la igual
     aguante = cuántas de cada 100 veces sigue saliendo la solución si el dedo se desvía hasta 5 unidades */
const M = require('../js/motor.js'), { Partida, FRUTAS, ANCHO } = M;
//          meta, lanzamientos, frutas en la caja, estorbos, azar mínimo y máximo
const PLAN = [
  [4, 2, 2, 1, 6, 40], [5, 2, 3, 1, 3, 20], [6, 3, 3, 1, 2, 12], [6, 3, 4, 2, 1, 8], [7, 3, 4, 1, .5, 8],
  [7, 5, 3, 1, .3, 6], [8, 4, 4, 1, .2, 5], [8, 5, 4, 1, .1, 5], [9, 4, 4, 1, 0, 5], [10, 5, 3, 1, 0, 5, [9, 8, 7, 5, 5, 5, 4, 4]]
];
function azar(a) { return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hasta = p => { do p.paso(); while (!p.quieta && !p.fin); };
function lanza(p, x) { while (!p.listo() && !p.fin) { p.espera = 0; if (!p.quieta) hasta(p); } if (p.fin) return; p.soltar(x); hasta(p); }
function juega(z, xs) { const p = new Partida({ semilla: 1, puzle: z }); for (const x of xs) { if (p.fin) break; lanza(p, x); } return p; }

function candidato(plan, R) {
  const [meta, tiros, caja, estorbos] = plan; let P = plan[6] ? plan[6].slice() : meta === 11 ? [10, 10] : [meta];
  while (P.length < tiros + caja) { const L = P.map((n, i) => [n + R() * 3, i]).filter(q => P[q[1]] > 0).sort((a, b) => b[0] - a[0]); if (!L.length) return null; const i = L[0][1], n = P[i]; P.splice(i, 1, n - 1, n - 1); }
  const baraja = L => { for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } return L; };
  baraja(P); const cola = []; for (let i = P.length - 1; i >= 0 && cola.length < tiros; i--) if (P[i] <= 5) cola.push(P.splice(i, 1)[0]);
  if (cola.length < tiros) return null;
  for (let i = 0; i < estorbos; i++) P.push(Math.floor(R() * Math.min(6, meta)));
  baraja(P); P.sort((a, b) => (b - a) * (R() < .7 ? 1 : 0));
  const p = new Partida({ semilla: 1, puzle: { caja: [], cola: P, meta: 99 } });
  while (p.cola.length && !(p.fin)) lanza(p, 20 + R() * 360);
  if (p.fusiones || p.frutas.length !== P.length || p.frutas.some(a => a.cuerpo.position.y - a.r < M.LINEA + 20)) return null;
  return { caja: p._estado(), cola, meta };
}
function lista(p, R) {      // apunta cerca de algo con sentido
  const n = p.cola[0], ig = p.frutas.filter(a => a.nivel === n), o = p.frutas, r = R();
  const a = ig.length && r < .55 ? ig[Math.floor(R() * ig.length)] : r < .8 ? o[Math.floor(R() * o.length)] : null;
  return a ? a.cuerpo.position.x + (R() - .5) * 2 * (a.r + FRUTAS[n].r) * (R() < .5 ? .25 : 1) : R() * ANCHO;
}
const prueba = (z, elige) => { const p = new Partida({ semilla: 1, puzle: z }), xs = []; while (!p.fin) { const x = Math.round(p.limitar(elige(p))); xs.push(x); lanza(p, x); } return p.logrado ? xs : null; };
const obvia = p => { const n = p.cola[0], a = p.frutas.filter(q => q.nivel === n).sort((q, w) => q.cuerpo.position.y - w.cuerpo.position.y)[0]; return a ? a.cuerpo.position.x : 200; };

/* Busca soluciones avanzando lanzamiento a lanzamiento y quedándose con las cajas que más fusiones llevan. */
function busca(z, R, ancho = 6, tanteos = 15) {
  let E = [{ caja: z.caja, cola: z.cola, xs: [], f: 0 }]; const sols = [];
  for (let t = 0; t < z.cola.length && E.length; t++) {
    const S = [];
    for (const e of E) for (let i = 0; i < (t ? tanteos : tanteos * 2); i++) {
      const p = new Partida({ semilla: 1, puzle: { caja: e.caja, cola: e.cola, meta: z.meta } }), x = Math.round(p.limitar(lista(p, R))); lanza(p, x);
      if (p.logrado) sols.push([...e.xs, x]); else if (!p.fin) S.push({ caja: p._estado(), cola: p.cola.slice(), xs: [...e.xs, x], f: e.f + p.fusiones + R() * .3 });
    }
    E = S.sort((a, b) => b.f - a.f).slice(0, ancho);
  }
  return sols.sort(() => R() - .5).slice(0, 16);
}
const cuenta = {}, c = q => { cuenta[q] = (cuenta[q] || 0) + 1; return null; };
function estudia(k, semilla) {
  const plan = PLAN[k], R = azar(semilla); let z = null; for (let i = 0; i < 400 && !z; i++) z = candidato(plan, R); if (!z) return null;
  if (k > 1 && prueba(z, obvia)) return c('obvio');
  const sols = busca(z, R);
  if (!sols.length) return c('sin solución');
  let n = 0, N = 40; const uni = p => R() * ANCHO;
  for (let i = 0; i < N; i++) { if (prueba(z, uni)) n++; if (n > N * plan[5] / 100 + 1) return c('fácil'); }
  if (n / N * 100 > plan[5]) return null;
  const firme = (s, veces) => { let b = 0; for (let i = 0; i < veces; i++) if (juega(z, s.map(x => x + Math.round((R() - .5) * 10))).logrado) b++; return b / veces; };
  let mejor = null; for (const s of sols) { const b = firme(s, 5); if (!mejor || b > mejor.b) mejor = { b, s }; if (b === 1 && firme(s, 8) > .85) { mejor = { b: 2, s }; break; } }
  c(mejor.b < .8 ? 'inestable' : 'vale'); if (mejor.b < .8) return null;
  let b = 0; for (let i = 0; i < 40; i++) if (juega(z, mejor.s.map(x => x + Math.round((R() - .5) * 10))).logrado) b++;
  return { k, semilla, puzle: z, sol: mejor.s, azar: +(n / N * 100).toFixed(1), aguante: Math.round(b / 40 * 100), sols: sols.length, usados: mejor.s.length };
}
module.exports = { juega, prueba, lista, azar, estudia, PLAN };
if (require.main === module) {
  if (process.argv[2] === '--hijo') {
    const [, , , seg, h, cuales] = process.argv, K = cuales.split(',').map(Number), fin = Date.now() + seg * 1000; let s = +h * 1e6 + 1, i = +h, n = 0;
    while (Date.now() < fin) { const k = K[i++ % K.length]; let r = null; try { r = estudia(k, s++); } catch (e) { console.error(e.message); } n++; if (r) require('fs').writeSync(1, JSON.stringify(r) + '\n'); }        // console.log no vuelca hasta el final en Windows
    console.error('hilo ' + h + ': ' + n + ' candidatos ' + JSON.stringify(cuenta));
  } else {
    const { spawn } = require('child_process'), fs = require('fs'), sal = [], H = +process.env.HILOS || 7; let vivos = H;
    for (let h = 0; h < H; h++) { const c = spawn(process.execPath, [__filename, '--hijo', process.argv[2], h, process.argv[4] || '0,1,2,3,4,5,6,7,8,9'], { stdio: ['ignore', 'pipe', 'inherit'] }); let t = '';
      c.stdout.on('data', d => { t += d; fs.appendFileSync(process.argv[3] + 'l', d); });      // se va apuntando sobre la marcha en salida.jsonl
      c.on('close', () => { sal.push(...t.split('\n').filter(Boolean).map(JSON.parse)); if (!--vivos) { sal.sort((a, b) => a.k - b.k || a.azar - b.azar); fs.writeFileSync(process.argv[3], JSON.stringify(sal)); for (const r of sal) console.log(`puzle ${r.k + 1}: meta ${r.puzle.meta}, cola ${r.puzle.cola}, caja ${r.puzle.caja.map(c => c[0])}, azar ${r.azar} %, aguante ${r.aguante} %, soluciones ${r.sols}, semilla ${r.semilla}`); } }); }
  }
}
