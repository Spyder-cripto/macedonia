/* Comprueba los puzles:  node pruebas/puzles.js
   Cada uno tiene solución, sale igual a 60 y 120 Hz, pensando mucho o poco, con otros senos del navegador y deshaciendo. */
const { Partida, Reloj, FRUTAS, LINEA, semillaDelDia } = require('../js/motor.js'), Z = require('../js/puzles.js');
let bien = 0, mal = 0; const ok = (c, t) => { c ? bien++ : mal++; console.log((c ? '  bien  ' : '  MAL   ') + t); };
function juega(z, { hz = 60, piensa = 0, antes = 0, ida = false } = {}) {
  const p = new Partida({ semilla: 1, puzle: z }), r = new Reloj(), fases = []; let i = 0, espera = 0, f = 0, dudas = ida;
  for (; !p.fin && f < hz * 200; f++) r.avanza(f * 1000 / hz, () => {
    if (p.listo()) { if (espera++ >= piensa) { espera = 0; if (dudas) { dudas = false; p.soltar(200); while (!p.quieta && !p.fin) p.paso(); p.deshacer(); } fases.push(JSON.stringify(p._estado())); p.soltar(z.sol[i++]); } }
    p.paso();
  });
  return { gana: p.logrado, huella: fases.join('|') + JSON.stringify(p._estado()) + p.puntos };
}
ok(Z.length === 10, 'hay diez puzles');
Z.forEach((z, k) => {
  const a = juega(z), b = juega(z, { hz: 120, piensa: 500 }), c = juega(z, { hz: 144, piensa: 37 }), d = juega(z, { ida: true });
  const G = {}; for (const n of ['sin', 'cos', 'pow', 'hypot', 'atan2', 'acos']) { G[n] = Math[n]; Math[n] = (...x) => G[n](...x) * (1 + 3e-16) + 1e-15; } const e = juega(z); Object.assign(Math, G);
  const p = new Partida({ semilla: 1, puzle: z }), limpio = p.frutas.every(q => q.cuerpo.position.y - q.r > LINEA) && !z.caja.some((q, i) => z.caja.some((w, j) => j < i && q[0] === w[0] && Math.hypot(q[1] - w[1], q[2] - w[2]) < 2 * FRUTAS[q[0]].r + 1));
  ok(a.gana && z.sol.length <= z.cola.length, `puzle ${k + 1}: tiene solución (${z.cola.length} lanzamientos)`);
  ok(limpio, `puzle ${k + 1}: la caja empieza bien puesta`);
  ok([b, c, d, e].every(q => q.gana && q.huella === a.huella), `puzle ${k + 1}: idéntico a 60, 120 y 144 Hz, pensando, deshaciendo y con otro navegador`);
});
const serie = f => { const p = new Partida({ semilla: semillaDelDia(f) }), L = []; for (let i = 0; i < 40; i++) { L.push(p.actual); p.soltar(200); p.frutas.slice().forEach(q => p._quitar(q)); p.espera = 0; } return L.join(''); };
ok(serie('2026-12-27') === serie('2026-12-27'), 'reto diario: misma fecha, mismas frutas');
const mes = new Set(Array.from({ length: 365 }, (_, i) => serie(new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10)))); ok(mes.size === 365, 'reto diario: un año entero sin repetir');
console.log(`\n${bien} bien, ${mal} mal`); process.exit(mal ? 1 : 0);
