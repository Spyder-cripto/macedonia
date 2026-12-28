/* Comprueba las reglas del servidor de verdad (servidor/reglas.json):
   node pruebas/reglas.js          intenta todo lo que NO se puede hacer; no deja nada escrito
   node pruebas/reglas.js fila     además añade una fila «Prueba» de 1 punto (luego hay que borrarla en la consola de Firebase) */
const S = (require('fs').readFileSync(__dirname + '/../js/nube.js', 'utf8').match(/const SITIO = '([^']*)'/) || [])[1];
if (!S) { console.log('SITIO está vacío en js/nube.js'); process.exit(1); }
let bien = 0, mal = 0; const ok = (c, t) => { c ? bien++ : mal++; console.log((c ? '  bien  ' : '  MAL   ') + t); };
const va = async (ruta, method = 'GET', d) => { const r = await fetch(S + ruta, { method, body: d === undefined ? undefined : JSON.stringify(d) }); return [r.status, await r.json().catch(() => null)]; };
const J = 'pruebaprueba0001', buena = { n: 'Prueba', p: 1, m: 0, j: J, t: { '.sv': 'timestamp' } }, LISTA = '/puntos.json?orderBy=%22p%22&limitToLast=100';
(async () => {
  const [e, L] = await va(LISTA); ok(e === 200, 'se puede leer la tabla (' + Object.keys(L || {}).length + ' filas)'); const antes = JSON.stringify(L);
  for (const [t, r] of [['toda la base', '/.json'], ['la tabla sin límite', '/puntos.json'], ['más de 100 filas', '/puntos.json?orderBy=%22p%22&limitToLast=101'], ['por otro orden', '/puntos.json?orderBy=%22n%22&limitToLast=5']]) ok((await va(r))[0] === 401, 'no deja leer ' + t);
  const malas = {
    'sin nombre': { ...buena, n: '' }, 'nombre de 21 letras': { ...buena, n: 'x'.repeat(21) }, 'nombre que no es texto': { ...buena, n: 5 }, 'cero puntos': { ...buena, p: 0 }, 'puntos negativos': { ...buena, p: -3 }, 'puntos con decimales': { ...buena, p: 1.5 },
    'más de 30.000 puntos': { ...buena, p: 30001 }, 'puntos en texto': { ...buena, p: '900' }, 'fruta que no existe': { ...buena, m: 11 }, 'matrícula corta': { ...buena, j: 'abc' }, 'fecha inventada': { ...buena, t: 5 }, 'un dato de más': { ...buena, correo: 'x' }, 'faltan datos': { n: 'Prueba', p: 1 }
  };
  for (const k in malas) { const [s] = await va('/puntos.json', 'POST', malas[k]); ok(s === 401 || s === 400, 'rechaza: ' + k); }
  ok((await va('/otra.json', 'PUT', { a: 1 }))[0] === 401, 'no deja escribir fuera de la tabla'); ok((await va('/puntos.json', 'DELETE'))[0] === 401, 'no deja borrar la tabla'); ok((await va('/puntos.json', 'PUT', { a: buena }))[0] === 401, 'no deja cambiar la tabla entera');
  if (process.argv[2] === 'fila') {
    const [s, r] = await va('/puntos.json', 'POST', buena), f = r && r.name; ok(s === 200 && f, 'admite una fila correcta: ' + f);
    ok((await va(`/puntos/${f}.json`, 'PUT', { ...buena, p: 2 }))[0] === 401, 'nadie puede cambiar una fila ya puesta'); ok((await va(`/puntos/${f}/n.json`, 'PUT', 'Otro'))[0] === 401, 'ni su nombre'); ok((await va(`/puntos/${f}.json`, 'DELETE'))[0] === 401, 'ni borrarla');
    const [, M] = await va(LISTA); ok(M && M[f] && M[f].n === 'Prueba' && Math.abs(M[f].t - Date.now()) < 6e4, 'y sale en la tabla con la hora del servidor');
  } else ok(JSON.stringify((await va(LISTA))[1]) === antes, 'la tabla queda como estaba');
  console.log(`\n${bien} bien, ${mal} mal`); process.exitCode = mal ? 1 : 0;
})();
