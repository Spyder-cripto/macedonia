/* Mide cuánto se mueven las frutas:  node pruebas/viveza.js '{"rebote":0.3}' '{"rebote":0.4,"roce":0.2}' ...
   Compara juegos de ajustes con las mismas partidas. Medianas por lanzamiento, en unidades del campo. */
const M = require('../js/motor.js'), { Partida, FRUTAS, AJUSTES, ANCHO, ALTO } = M;
function apunta(p) {
  const r = FRUTAS[p.actual].r; let mejor = 0, nota = -1e9;
  for (let x = r + 1; x <= ANCHO - r - 1; x += 8) {
    let y = ALTO - r, toca = null;
    for (const a of p.frutas) { const dx = Math.abs(a.cuerpo.position.x - x), s = a.r + r; if (dx < s) { const yy = a.cuerpo.position.y - Math.sqrt(s * s - dx * dx); if (yy < y) { y = yy; toca = a; } } }
    let n = y * .5; if (toca) n += toca.nivel === p.actual ? 400 : toca.nivel === p.actual + 1 ? 60 : -8 * Math.abs(toca.nivel - p.actual); n -= Math.abs(x - 30) * .05;
    if (n > nota) { nota = n; mejor = x; }
  } return mejor;
}
function partida(semilla) {
  const p = new Partida({ semilla }), S = { rebote: [], rueda: [], giro: [], empuje: [], calma: [], temblor: [] }; let solape = 0, sube = 0, fuera = 0, tiros = 0;
  while (!p.fin && tiros < 60) {
    p.espera = 0; const antes = new Map(p.frutas.map(a => [a, [a.cuerpo.position.x, a.cuerpo.position.y]])), a = p.soltar(apunta(p)); tiros++;
    let y0 = 0, alto = 0, rueda = 0, giro = 0, quieto = 0, x1 = 0, g1 = 0;
    for (let i = 0; i < 240 && !p.fin; i++) {           // 2 s por lanzamiento
      const v = a.fundido; if (!v && a.tocado >= 0) { if (!y0) { y0 = a.cuerpo.position.y; x1 = a.cuerpo.position.x; g1 = a.cuerpo.angle; } alto = Math.max(alto, y0 - a.cuerpo.position.y); rueda += Math.abs(a.cuerpo.position.x - x1); giro += Math.abs(a.cuerpo.angle - g1); x1 = a.cuerpo.position.x; g1 = a.cuerpo.angle; }
      p.paso(); let max = 0;
      for (const b of p.frutas) { max = Math.max(max, b.cuerpo.speed); sube = Math.max(sube, -b.cuerpo.velocity.y); const c = b.cuerpo.position; if (c.x < b.r - 1.5 || c.x > ANCHO - b.r + 1.5 || c.y > ALTO - b.r + 1.5) fuera++; }
      if (max > .3) quieto = i;
      if (i > 200) S.temblor.push(max);
    }
    if (!a.fundido) { S.rebote.push(alto); S.rueda.push(rueda); S.giro.push(giro * 57.3); }
    let e = 0, k = 0; for (const [b, [x, y]] of antes) if (!b.fundido) { e += Math.hypot(b.cuerpo.position.x - x, b.cuerpo.position.y - y); k++; } if (k > 3) S.empuje.push(e / k);
    S.calma.push(quieto / 120);
    for (let i = 0; i < p.frutas.length; i++) for (let j = 0; j < i; j++) { const a = p.frutas[i], b = p.frutas[j]; solape = Math.max(solape, a.r + b.r - Math.hypot(a.cuerpo.position.x - b.cuerpo.position.x, a.cuerpo.position.y - b.cuerpo.position.y)); }
  }
  return { S, puntos: p.puntos, tiros, mayor: p.mayor, solape, sube, fuera };
}
if (process.argv[2] === '--hijo') { Object.assign(AJUSTES, JSON.parse(process.argv[3])); process.stdout.write(JSON.stringify(partida(+process.argv[4]))); }
else {
  const { execFile } = require('child_process'), J = process.argv.slice(2), N = 7, cola = [], R = J.map(() => []);
  for (let s = 1; s <= N; s++) J.forEach((j, i) => cola.push([i, j, s]));
  const med = (L, q = .5) => L.sort((a, b) => a - b)[Math.floor(L.length * q)] || 0;
  Promise.all(Array.from({ length: 7 }, async () => { while (cola.length) { const [i, j, s] = cola.shift(); await new Promise(si => execFile(process.execPath, [__filename, '--hijo', j, s], { maxBuffer: 1e8 }, (e, o) => { if (e) console.error(e.message); else R[i].push(JSON.parse(o)); si(); })); } })).then(() => {
    console.log('rebote  rueda  giro°  empuje  calma s  temblor  solape  subida fuera | puntos tiros mayor');
    R.forEach((L, i) => { const j = k => L.flatMap(r => r.S[k]); console.log([med(j('rebote'), .7).toFixed(1), med(j('rueda'), .7).toFixed(1), med(j('giro'), .7).toFixed(0), med(j('empuje')).toFixed(2), med(j('calma')).toFixed(2), med(j('temblor')).toFixed(3), Math.max(...L.map(r => r.solape)).toFixed(1), Math.max(...L.map(r => r.sube)).toFixed(1), L.reduce((s, r) => s + r.fuera, 0)].map(x => String(x).padEnd(7)).join(' ') + '| ' + med(L.map(r => r.puntos)) + ' ' + med(L.map(r => r.tiros)) + ' ' + FRUTAS[med(L.map(r => r.mayor))].nombre + '  ' + J[i]); });
  });
}
