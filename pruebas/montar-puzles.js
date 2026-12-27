/* Escribe js/puzles.js con los puzles elegidos:  node pruebas/montar-puzles.js elegidos.json
   elegidos.json = lista de { puzle: {caja, cola, meta}, sol: [x...] } en orden de dificultad. */
const fs = require('fs'), path = require('path'), { Partida } = require('../js/motor.js');
const Z = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).map(({ puzle, sol }) => {
  const con = []; let ev = []; const p = new Partida({ semilla: 1, puzle, avisar: (t, d) => ev.push([t, d]) });
  for (const x of sol) {
    ev = []; const a = p.soltar(x); do p.paso(); while (!p.quieta && !p.fin);
    con.push(ev.some(([t, d]) => (t === 'funde' && d.padres.includes(a)) || (t === 'macedonia' && a.fundido)) ? a.nivel : null);
  }
  if (!p.logrado) throw new Error('la solución no sale: ' + JSON.stringify(sol));
  return { meta: puzle.meta, cola: puzle.cola, caja: puzle.caja, sol, con };
});
fs.writeFileSync(path.join(__dirname, '../js/puzles.js'), `/* Los puzles, de menor a mayor dificultad. Generado por pruebas/montar-puzles.js; comprobados con pruebas/puzles.js.
   caja: [fruta, x, y, giro] · cola: frutas que se sueltan · meta: fruta que hay que crear (11 = juntar dos sandías)
   sol: dónde soltar cada una · con: si esa fruta se junta en ese lanzamiento (para las pistas) */
(function (r, z) { if (typeof module === 'object' && module.exports) module.exports = z; else r.PUZLES = z; })(typeof self !== 'undefined' ? self : this, [
${Z.map(z => '  ' + JSON.stringify(z)).join(',\n')}
]);
`);
console.log(Z.length + ' puzles escritos');
