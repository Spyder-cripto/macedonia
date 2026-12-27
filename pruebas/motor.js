/* Pruebas del motor sin pantalla:  node pruebas/motor.js [partidas]
   Comprueba las reglas del encargo y juega partidas enteras vigilando la física. */
const M = require('../js/motor.js');
const { Partida, Reloj, FRUTAS, AJUSTES, ANCHO, ALTO, LINEA, ULTIMA, puntosDe } = M;
let bien = 0, mal = 0;
const ok = (c, t) => { c ? bien++ : mal++; console.log((c ? '  bien  ' : '  MAL   ') + t); };
const corre = (p, s) => { for (let i = 0; i < s * 120; i++) p.paso(); };
const pon = (p, nivel, x, y) => p._crear(nivel, x, y, FRUTAS[nivel].r);

const HIJO = process.argv[2] === '--tanda';
if (!HIJO) reglas();
function reglas() {
console.log('Reglas');
{
  ok(FRUTAS.length === 11 && FRUTAS.every((a, i) => !i || a.r > FRUTAS[i - 1].r), 'escala de 11 con radios crecientes');
  ok([1, 2, 3, 4].map(puntosDe).join() === '1,3,6,10', 'puntos 1, 3, 6, 10...');
  const v = new Set(); const p = new Partida({ semilla: 5 });
  for (let i = 0; i < 5000; i++) v.add(p._sorteo());
  const q = new Partida({ semilla: 9 }), s = q.siguientes; q.soltar(200); for (let i = 0; i < 70; i++) q.paso(); ok(q.actual === s[0] && q.siguientes[0] === s[1] && q.siguientes.length === 2, 'las dos siguientes son las que luego tocan');
  ok([...v].sort().join() === '0,1,2,3,4', 'solo caen las cinco primeras');
}
for (let n = 0; n <= ULTIMA; n++) {
  const av = []; const p = new Partida({ semilla: 1, avisar: (t, d) => { if (t === 'funde' || t === 'macedonia') av.push([t, d]); } });
  const r = FRUTAS[n].r; const cx = n === 9 ? 200 : 200 - r * .1; pon(p, n, Math.max(r, cx - r * .99), ALTO - r); pon(p, n, Math.min(ANCHO - r, cx + r * .99), ALTO - r);
  const medio = (p.frutas[0].cuerpo.position.x + p.frutas[1].cuerpo.position.x) / 2; corre(p, 1);
  const bueno = n < ULTIMA
    ? av.length === 1 && p.frutas.length === 1 && p.frutas[0].nivel === n + 1 && p.puntos === puntosDe(n + 1) && Math.abs(av[0][1].x - medio) < 1.5
    : av.length === 1 && av[0][0] === 'macedonia' && p.frutas.length === 0 && p.puntos === 166;
  ok(bueno, `dos ${FRUTAS[n].nombre} → ${n < ULTIMA ? FRUTAS[n + 1].nombre : 'desaparecen'} (${p.puntos} puntos)`);
}
{ // tres iguales a la vez: una sola fusión
  let f = 0; const p = new Partida({ semilla: 1, avisar: t => { if (t === 'funde') f++; } });
  pon(p, 2, 150, 570); pon(p, 2, 200, 570); pon(p, 2, 250, 570); p.paso();
  ok(f === 1 && p.frutas.length === 2, 'tres iguales tocándose: solo se funde una pareja');
  const q = new Partida({ semilla: 1 });
  for (const x of [100, 155, 211, 266]) pon(q, 2, x, 572); q._fundir();
  ok(q.frutas.length === 2 && q.puntos === 12, 'cuatro iguales en cadena: dos fusiones y ninguna fruta repetida');
}
{ // la línea
  // se llena el campo con frutas que no se funden entre sí, hasta que uno se queda por encima
  const p = new Partida({ semilla: 1 }); pon(p, 10, 121, 479); pon(p, 9, 296, 496); pon(p, 8, 210, 290); pon(p, 6, 70, 170); corre(p, 2);
  ok(!p.fin && p.peligro === 0, 'campo casi lleno por debajo de la línea: se sigue jugando');
  let peores = 0, buenas = 0;
  for (let k = 1; k <= 6; k++) {          // se juega sin mirar hasta perder: tiene que haber una entera por encima, y justo 2 s
    const l = new Partida({ semilla: k }); while (!l.fin && l.n < 60000) { if (l.listo()) l.soltar(l.azar() * 400); l.paso(); }
    const m = l.frutas.reduce((a, b) => b.encima > a.encima ? b : a), t = m.encima / 120; if (l.fin && t > 1.98 && t < 2.03 && m.cuerpo.position.y + m.r < LINEA) buenas++; else peores++;
  }
  ok(buenas === 6 && !peores, 'se pierde cuando una fruta queda entera por encima de la línea 2 segundos (6 partidas)');
  const w = new Partida({ semilla: 1 }); for (const f of [[10, 121, 479, 0], [9, 296, 496, 0], [8, 121, 269, 0], [7, 121, 104, 0]]) w._poner(f); let asomo = 0; for (let i = 0; i < 1500; i++) { w.paso(); if (w.asoma) asomo++; if (i === 60) w._sale = w.salida(121, 3); }
  const alta = w.frutas.find(a => a.nivel === 7); ok(!w.fin && (asomo > 1000 || alta.cuerpo.position.y > 200), 'si solo asoma, se sigue jugando (12 s asomando)');
  const z = new Partida({ semilla: 1 }); z._poner([9, 200, 160, 0]); const sy = z.salida(200, 4); ok(Math.abs(sy - (160 - 104 - 43 - 1)) < 1 && z.salida(20, 0) === M.SALIDA, 'si la pila llega arriba, la fruta sale por encima y no dentro de otra');
  const q = new Partida({ semilla: 1 }); q.soltar(200); let max = 0; for (let i = 0; i < 1200; i++) { q.paso(); max = Math.max(max, q.peligro); }
  ok(!q.fin && max === 0, 'una fruta recién soltada no cuenta al cruzar la línea');
}
{ // cada navegador tiene su Math.sin: aquí se estropean a propósito y la partida no debe cambiar
  const juega = () => { const p = new Partida({ semilla: 5 }); for (let i = 0; i < 6000; i++) { if (i % 90 === 0) p.soltar(30 + (i * 7) % 340); p.paso(); } return p.puntos + JSON.stringify(p._estado()); };
  const a = juega(), b = {}; for (const k of ['sin', 'cos', 'tan', 'pow', 'hypot', 'exp', 'log', 'atan2', 'acos']) { b[k] = Math[k]; const f = b[k]; Math[k] = (...x) => f(...x) * (1 + 3e-16) + 1e-15; }
  const c = juega(); for (const k in b) Math[k] = b[k]; ok(a === c, 'mismo resultado aunque el navegador calcule distinto los senos');
}
{ // pausa
  const p = new Partida({ semilla: 1 }); p.soltar(100); let n = 0; while (!p.listo()) { p.paso(); n++; }
  ok(n === 60 && p.soltar(300), 'pausa entre lanzamientos: ' + (n / 120) + ' s');
}
{ // 60 y 120 Hz: mismas pulsaciones en los mismos instantes, mismo resultado
  const juega = hz => {
    const p = new Partida({ semilla: 77 }), r = new Reloj(); let k = 0;
    for (let f = 0; f <= 90 * hz; f++) r.avanza(f * 1000 / hz, () => { if (p.n % 90 === 0) p.soltar(40 + (k++ * 137) % 320); p.paso(); });
    return { n: p.n, s: p.puntos + '/' + p.frutas.map(a => a.nivel + ':' + a.cuerpo.position.x.toFixed(6) + ',' + a.cuerpo.position.y.toFixed(6)).join(' ') };
  };
  const a = juega(60), b = juega(120), c = juega(90), d = juega(144);
  ok(Math.abs(a.n - b.n) <= 1 && a.s.split('/')[0] === b.s.split('/')[0], `60 y 120 Hz: ${a.n} y ${b.n} pasos, mismos puntos (${a.s.split('/')[0]})`);
  ok(a.n !== b.n || a.s === b.s, 'posiciones idénticas a 60 y 120 Hz');
  ok(Math.abs(c.n - d.n) <= 1 && c.s.split('/')[0] === a.s.split('/')[0], 'también a 90 y 144 Hz');
}

}

// ayudas de la partida libre
if (process.argv[2] !== '--tanda') {
  const { CADA, TOPE_AYUDAS } = M, nueva = (caja, mas = {}) => { const av = [], p = new Partida({ semilla: 1, ayudas: true, avisar: (t, d) => av.push([t, d]), ...mas }); for (const f of caja) p._poner(f); p.av = av; return p; };
  const da = (p, n) => { for (let i = 0; i < n; i++) p.paso(); }, cuenta = p => Object.values(p.ayudas).join();      // bomba, agitar, pequeñas, mejorar
  let p = nueva([]); p._suma(999); const a0 = cuenta(p); p._suma(1); const a1 = cuenta(p); p._suma(1000);
  ok(CADA.bomba === 1000 && CADA.pequenas === 2000 && a0 === '0,0,0,0' && a1 === '1,0,0,0' && cuenta(p) === '2,0,1,0', 'una bomba cada 1.000 puntos y una de quitar pequeñas cada 2.000');
  p._suma(20000); ok(p.ayudas.bomba === 3 && p.ayudas.pequenas === 3 && TOPE_AYUDAS === 3, 'como mucho se guardan 3 de cada una');
  p = nueva([[8, 100, 511, 0], [8, 278, 511, 0]]); da(p, 60); ok(p.frutas.length === 1 && p.frutas[0].nivel === 9 && cuenta(p) === '0,1,0,0', 'crear una piña da una de agitar');
  p = nueva([[7, 90, 524, 0], [7, 242, 524, 0]]); da(p, 60); ok(p.frutas[0].nivel === 8 && cuenta(p) === '0,0,0,1', 'crear una fruta del dragón da una de mejorar');
  p = nueva([[7, 90, 524, 0], [4, 300, 557, 0]]); p.ayudas.bomba = 1; const v = p.frutas[0]; ok(p.bomba(v) && p.frutas.length === 1 && p.puntos === 0 && p.ayudas.bomba === 0 && !p.bomba(p.frutas[0]) && !p.bomba(v), 'bomba: quita la fruta tocada, sin puntos, y se gasta');
  p = nueva([[0, 20, 585, 0], [1, 80, 579, 0], [0, 140, 585, 0], [2, 220, 572, 0], [5, 330, 547, 0]]); p.ayudas.pequenas = 2; const q1 = p.quitarPequenas(), q2 = p.quitarPequenas();
  ok(q1 && !q2 && p.frutas.map(f => f.nivel).join() === '2,5' && p.puntos === 0 && p.ayudas.pequenas === 1, 'quitar pequeñas: fuera cerezas y arándanos, sin puntos; si no hay, no se gasta');
  p = nueva([[7, 90, 524, 0], [10, 270, 479, 0]]); p.ayudas.mejorar = 3; const m1 = p.mejorar(p.frutas[0]), m2 = p.mejorar(p.frutas.find(f => f.nivel === 10)); da(p, 120);
  ok(m1 && !m2 && p.frutas.map(f => f.nivel).sort().join() === '10,8' && p.puntos === 0 && cuenta(p) === '0,0,0,2' && p.frutas.every(f => f.r === FRUTAS[f.nivel].r), 'mejorar: sube un nivel sin puntos ni regalar otra ayuda; la sandía no');
  let fuera = 0, arriba = 0, movidas = 0;
  for (let s = 1; s <= 12; s++) {
    p = nueva([], { semilla: s }); for (let i = 0; i < 26 && !p.fin; i++) { p.espera = 0; p.soltar(p.azar() * ANCHO); da(p, 110); } if (p.fin) continue;
    p.ayudas.agitar = 1; const antes = new Map(p.frutas.map(f => [f, f.cuerpo.position.x])), techo = Math.min(M.LINEA - 40, ...p.frutas.map(f => f.cuerpo.position.y - f.r)); ok(p.agitar() || p.fin, 'agitar ' + s);
    for (let i = 0; i < 360; i++) { p.paso(); for (const f of p.frutas) { const c = f.cuerpo.position; if (c.x < f.r - 1.5 || c.x > ANCHO - f.r + 1.5 || c.y > ALTO - f.r + 1.5) fuera++; if (p.sacudida) arriba = Math.max(arriba, techo - (c.y - f.r)); } }
    for (const [f, x] of antes) if (!f.fundido && Math.abs(f.cuerpo.position.x - x) > 8) movidas++;
  }
  ok(!fuera && arriba < 12 && movidas > 40, `agitar: se mueven ${movidas} frutas y ninguna sale de la caja (asoma ${arriba.toFixed(0)} como mucho)`);
  p = nueva([], { ayudas: false }); p._suma(5000); ok(p.ayudas === null && !p.bomba(null) && !p.agitar(), 'reto diario: sin ayudas');
  p = nueva([[3, 100, 565, 0]]); p.ayudas.bomba = 2; const g = JSON.parse(JSON.stringify(p.guardar())); ok(new Partida({ ayudas: true, guardada: g }).ayudas.bomba === 2, 'las ayudas se guardan con la partida');
}

/* Partidas enteras. «azar» suelta sin mirar; «listo» busca una igual a la vista. */
function apunta(p, modo) {
  if (modo === 'azar') return p.azar() * ANCHO;
  const r = FRUTAS[p.actual].r; let mejor = null, nota = -1e9;
  for (let x = r + 1; x <= ANCHO - r - 1; x += 6) {
    let y = ALTO - r, toca = null;
    for (const a of p.frutas) {
      const dx = Math.abs(a.cuerpo.position.x - x), s = a.r + r;
      if (dx < s) { const yy = a.cuerpo.position.y - Math.sqrt(s * s - dx * dx); if (yy < y) { y = yy; toca = a; } }
    }
    let n = y * 0.5;
    if (toca) n += toca.nivel === p.actual ? 400 : toca.nivel === p.actual + 1 ? 60 : -8 * Math.abs(toca.nivel - p.actual);
    n -= Math.abs(x - 30) * 0.05;
    if (n > nota) { nota = n; mejor = x; }
  }
  return mejor;
}
function juega(semilla, modo) {
  let subida = 0, fuera = 0, solape = 0; const hist = [0, 0, 0, 0, 0];
  const p = new Partida({ semilla });
  let tiros = 0;
  while (!p.fin && p.n < 120 * 3600) {
    if (p.listo() && p.n % 84 === 0) { p.soltar(apunta(p, modo)); tiros++; }
    p.paso();
    for (const a of p.frutas) {
      const c = a.cuerpo.position;
      if (!(c.x >= a.r - 1.5 && c.x <= ANCHO - a.r + 1.5 && c.y <= ALTO - a.r + 1.5)) fuera++;
      subida = Math.max(subida, -a.cuerpo.velocity.y);
    }
    if (p.n % 60 === 0) for (let i = 0; i < p.frutas.length; i++) for (let j = 0; j < i; j++) {
      const a = p.frutas[i], b = p.frutas[j]; if (a.r < a.rFinal || b.r < b.rFinal) continue;
      const s = a.r + b.r - Math.hypot(a.cuerpo.position.x - b.cuerpo.position.x, a.cuerpo.position.y - b.cuerpo.position.y);
      if (s > 0) { hist[s < 2 ? 0 : s < 4 ? 1 : s < 7 ? 2 : s < 10 ? 3 : 4]++; solape = Math.max(solape, s); }
    }
  }
  return { puntos: p.puntos, tiros, mayor: p.mayor, seg: p.n / 120, fuera, subida, solape, hist, acabo: p.fin };
}
if (process.argv[2] === '--tanda') {          // proceso hijo: juega las semillas que le tocan
  const [, , , modo, desde, hasta] = process.argv, R = [];
  for (let k = +desde; k < +hasta; k++) R.push(juega(k, modo));
  process.stdout.write('@@' + JSON.stringify(R)); process.exit(0);
}
const { execFile } = require('child_process'), os = require('os');
const N = +(process.argv[2] || 40), HILOS = Math.max(1, Math.min(8, os.cpus().length - 2));
const tanda = (modo, d, h) => new Promise((si, no) => execFile(process.execPath, [__filename, '--tanda', modo, d, h], { maxBuffer: 1e8 }, (e, o) => e ? no(e) : si(JSON.parse(o.split('@@')[1]))));
(async () => {
  const cola = []; for (const modo of ['azar', 'listo']) for (let i = 1; i <= N; i += 3) cola.push([modo, i, Math.min(N + 1, i + 3)]);
  const RES = { azar: [], listo: [] };
  await Promise.all(Array.from({ length: HILOS }, async () => { while (cola.length) { const t = cola.shift(); RES[t[0]].push(...await tanda(...t)); } }));
  for (const modo of ['azar', 'listo']) {
    const R = RES[modo], med = k => R.map(r => r[k]).sort((a, b) => a - b)[R.length >> 1], max = k => Math.max(...R.map(r => r[k]));
    console.log(`\nPartidas «${modo}» (${R.length})`);
    console.log(`  puntos: mediana ${med('puntos')}, mín ${Math.min(...R.map(r => r.puntos))}, máx ${max('puntos')} · tiros ${med('tiros')} · duración ${med('seg').toFixed(0)} s`);
    console.log('  mayor fruta: ' + FRUTAS.map((a, i) => [a.nombre, R.filter(r => r.mayor === i).length]).filter(x => x[1]).map(x => x.join(' ')).join(', '));
    const h = R.reduce((t, r) => t.map((v, i) => v + r.hist[i]), [0, 0, 0, 0, 0]), T = h.reduce((a, b) => a + b);
    console.log(`  solape entre vecinos: <2 u ${(h[0] / T * 100).toFixed(2)} % · 2-4 u ${(h[1] / T * 100).toFixed(2)} % · 4-7 u ${(h[2] / T * 100).toFixed(2)} % · 7-10 u ${(h[3] / T * 100).toFixed(3)} % · >10 u ${(h[4] / T * 100).toFixed(3)} % (máx ${max('solape').toFixed(1)} u)`);
    console.log(`  subida máxima ${max('subida').toFixed(2)}`);
    ok(R.every(r => r.fuera === 0), 'ninguna fruta fuera de las paredes');
    ok(R.every(r => r.acabo), 'todas las partidas terminan');
    ok(max('subida') <= AJUSTES.velSubida + 0.6, 'nadie sale disparado');
  }
  console.log(`\n${bien} bien, ${mal} mal`);
  process.exit(mal ? 1 : 0);
})();
