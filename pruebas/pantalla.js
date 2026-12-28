/* Prueba en un móvil simulado (Chromium, pantalla táctil):
   NODE_PATH=C:\Proyectos\_herramientas\pw\node_modules node pruebas/pantalla.js [carpeta de capturas] [url]
   Sin url, sirve la carpeta él mismo en un puerto libre. */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const RAIZ = path.join(__dirname, '..'), SALIDA = process.argv[2] || path.join(__dirname, 'capturas');
fs.mkdirSync(SALIDA, { recursive: true });
let bien = 0, mal = 0; const ok = (c, t) => { c ? bien++ : mal++; console.log((c ? '  bien  ' : '  MAL   ') + t); };
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const servir = () => new Promise(si => {
  const s = http.createServer((q, r) => {
    const f = path.join(RAIZ, path.normalize(decodeURIComponent(q.url.split('?')[0])).replace(/[\\/]$/, '/index.html'));
    fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : d); });
  }).listen(0, '127.0.0.1', () => si([s, `http://127.0.0.1:${s.address().port}/`]));
});
let tocada = 0; const conSitio = d => { const t = fs.readFileSync(path.join(RAIZ, 'js/nube.js'), 'utf8'); if (!/const SITIO = '[^']*'/.test(t)) throw Error('sin SITIO'); return t.replace(/const SITIO = '[^']*'/, `const SITIO = '${d}'`); };
const espera = ms => new Promise(s => setTimeout(s, ms));

(async () => {
  const [srv, local] = process.argv[3] ? [null, process.argv[3]] : await servir();
  const nav = await chromium.launch();
  async function movil(w, h, dpr = 3, menu = '', nube) {
    const x = await nav.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: true, hasTouch: true, permissions: ['clipboard-read', 'clipboard-write'], serviceWorkers: nube === 'sw' ? 'allow' : 'block' });
    // las pruebas nunca tocan la tabla de verdad: o servidor de mentira, o apagada
    await x.route(/firebasedatabase\.app/, r => { tocada++; r.fulfill({ headers: { 'Access-Control-Allow-Origin': '*' }, contentType: 'application/json', body: 'null' }); });
    if (typeof nube === 'function') await nube(x); else if (!nube) await x.route('**/js/nube.js*', r => r.fulfill({ contentType: 'text/javascript', body: conSitio('') }));
    const p = await x.newPage(); p.errores = [];
    p.on('pageerror', e => p.errores.push(e.message)); p.on('console', m => { if (m.type() === 'error') p.errores.push(m.text()); });
    p.on('response', r => { if (r.status() >= 400 && !/favicon/.test(r.url())) p.errores.push(r.status() + ' ' + r.url()); });
    await p.goto(local); await p.waitForFunction(() => window.Macedonia); await espera(200);
    if (menu !== 'menu') await p.tap('#bLibre');
    p.cdp = await x.newCDPSession(p);
    p.toque = (tipo, pts) => p.cdp.send('Input.dispatchTouchEvent', { type: tipo, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
    p.sitio = u => p.evaluate(u => { const r = document.getElementById('campo').getBoundingClientRect(); return [r.left + (u + Macedonia.BORDE) * Macedonia.escala, r.top + r.height * .5]; }, u);
    return p;
  }
  const estado = p => p.evaluate(() => ({ n: Macedonia.partida.frutas.length, x: Macedonia.partida.frutas.map(a => a.cuerpo.position.x), puntos: Macedonia.partida.puntos, mira: Macedonia.mira, sc: [scrollX, scrollY, visualViewport.scale], fin: Macedonia.partida.fin }));

  const dedo = async () => {
  const p = await movil(390, 844);
  let [x0, y0] = await p.sitio(200), [x1] = await p.sitio(90);
  await p.toque('touchStart', [[x0, y0]]);
  for (let i = 1; i <= 8; i++) { await p.toque('touchMove', [[x0 + (x1 - x0) * i / 8, y0 + 30 * i]]); await espera(16); }
  let e = await estado(p); ok(e.n === 0 && Math.abs(e.mira - 90) < 2, 'arrastrar apunta y no suelta');
  await espera(120); await p.screenshot({ path: SALIDA + '/1-apuntando.png' });
  await p.toque('touchEnd', []); await espera(200);
  e = await estado(p); ok(e.n === 1 && Math.abs(e.x[0] - 90) < 3, 'al levantar el dedo cae donde se apuntaba');
  ok(e.sc.join() === '0,0,1', 'arrastrar no desplaza ni amplía la página');
  [x0] = await p.sitio(300); await p.toque('touchStart', [[x0, y0]]); await p.toque('touchEnd', []); await espera(900); e = await estado(p); ok(e.n === 2, 'el toque dado en la pausa cae al terminar');
  const pau = await p.evaluate(() => { const [a, b] = Macedonia.partida.frutas; return b.nace - a.nace; }); ok(pau >= 60, `entre dos lanzamientos pasan ${(pau / 120).toFixed(2)} s`);
  await p.toque('touchStart', [[100, 300], [280, 560]]);
  for (let i = 1; i <= 8; i++) { await p.toque('touchMove', [[100 - i * 8, 300 - i * 12], [280 + i * 8, 560 + i * 12]]); await espera(16); }
  await p.toque('touchEnd', []); await espera(200); e = await estado(p); ok(e.sc.join() === '0,0,1', 'pellizcar con dos dedos no amplía la página');
  const b = await p.evaluate(() => { const r = document.documentElement; return [r.scrollWidth <= innerWidth, r.scrollHeight <= innerHeight]; });
  ok(b[0] && b[1], 'nada se sale de la pantalla');

  await p.touchscreen.tap(x0, y0); await espera(40); await p.touchscreen.tap(x0, y0); await espera(200); e = await estado(p); ok(e.sc.join() === '0,0,1', 'doble toque no amplía la página');
  ok(!p.errores.length, 'dedo: sin errores' + p.errores.join(' | '));
  };
  const partida = async () => {
  const p = await movil(390, 844); let e;
  await p.evaluate(() => Macedonia.nueva(3));
  const t0 = Date.now(); let foto = 0;
  while (Date.now() - t0 < 25000) {        // 25 s jugando con el dedo de verdad
    const u = await p.evaluate(() => {
      const P = Macedonia.partida, igual = P.frutas.filter(a => a.nivel === P.actual).sort((a, b) => a.cuerpo.position.y - b.cuerpo.position.y)[0];
      return P.fin ? null : igual ? igual.cuerpo.position.x : 30 + Math.random() * 340;
    });
    if (u === null) break;
    const [x, y] = await p.sitio(Math.max(5, Math.min(395, u)));
    await p.toque('touchStart', [[x, y]]); await espera(60); await p.toque('touchEnd', []); await espera(480);
    if (++foto === 25) await p.screenshot({ path: SALIDA + '/2-jugando.png' });
  }
  e = await estado(p); ok(e.puntos > 0, `jugando con el dedo suma puntos (${e.puntos})`);
  await p.screenshot({ path: SALIDA + '/3-avanzada.png' });
  // reinicio con pregunta
  await p.tap('#bNueva'); await espera(300); ok(await p.isVisible('#pregunta'), 'el botón de reinicio pregunta si hay partida en marcha');
  await p.screenshot({ path: SALIDA + '/4-pregunta.png' });
  const n0 = await p.evaluate(() => Macedonia.partida.n); await espera(200); ok(n0 === await p.evaluate(() => Macedonia.partida.n), 'mientras pregunta, el juego está parado');
  await p.tap('#bNo'); await espera(200); ok(await p.evaluate(() => Macedonia.partida.n) > n0, 'seguir jugando continúa');
  // final: soltar siempre en el mismo sitio sin mirar
  await p.evaluate(() => { const P = Macedonia.partida; while (!P.fin && P.n < 1e6) { if (P.listo()) P.soltar(P.azar() * 400); P.paso(); } });
  await espera(1700); ok(await p.isVisible('#final'), 'aparece la pantalla final');
  await p.screenshot({ path: SALIDA + '/5-final.png' });
  const f = await p.evaluate(() => [+fPuntos.textContent, Macedonia.partida.puntos, +localStorage['macedonia.record']]);
  ok(f[0] === f[1] && f[2] >= f[0], `puntos y récord bien guardados (${f.join(', ')})`);
  await p.evaluate(() => { Object.defineProperty(navigator, 'share', { value: d => { window.compartido = d; return Promise.resolve(); }, configurable: true }); });
  await p.tap('#bCompartir'); await espera(100); const co = await p.evaluate(() => window.compartido);
  ok(co && co.text.includes(String(f[0])) && co.url, 'compartir: «' + (co && co.text) + '»');
  await p.evaluate(() => Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }));
  await p.tap('#bCompartir'); await espera(200); ok((await p.evaluate(() => navigator.clipboard.readText())).includes(String(f[0])), 'sin «compartir», copia el texto');
  await p.tap('#bOtra'); await espera(200); e = await estado(p); ok(!e.fin && e.puntos === 0 && !(await p.isVisible('#final')), 'jugar otra vez empieza de cero');
  await p.tap('#bSonido'); await p.reload(); await espera(400); await p.tap('#bLibre');
  ok(await p.getAttribute('#bSonido', 'aria-pressed') === 'true' && +(await p.textContent('#record')) === f[2], 'silencio y récord se recuerdan al volver');
  ok(!p.errores.length, 'sin errores en la consola' + (p.errores.length ? ': ' + p.errores.join(' | ') : ''));

  };
  const sonidos = async () => {      // dos sandías, sonidos, avisos y teclado
    const p = await movil(390, 844), r = 121;
    await p.touchscreen.tap(195, 400);
    ok(await p.waitForFunction(() => Sonido.estado === 'running', null, { timeout: 4000 }).then(() => true, () => false), 'el sonido despierta con el primer toque');
    await p.evaluate(r => { const P = Macedonia.nueva(1) || Macedonia.partida; P._crear(10, r, 600 - r, r); P._crear(10, 400 - r, 470 - r, r); }, r);
    await p.waitForFunction(() => Macedonia.partida.macedonias === 1, null, { timeout: 5000 }); await espera(650); await p.screenshot({ path: SALIDA + '/6-macedonia.png' });
    const v = await p.evaluate(() => [Macedonia.partida.puntos, Macedonia.partida.frutas.length, Sonido.tocadas]);
    ok(v[0] === 166 && v[1] === 0 && v[2] > 0, `dos sandías: desaparecen y dan ${v[0]} puntos, con sonido`);
    await p.tap('#bSonido'); const a = await p.evaluate(() => Sonido.tocadas); const [x, y] = await p.sitio(200); await p.touchscreen.tap(x, y); await espera(1500);
    ok(a === await p.evaluate(() => Sonido.tocadas), 'con el botón de silencio no suena nada');
    await p.tap('#bNueva'); await espera(100); ok(await p.isVisible('#pregunta'), 'pregunta antes de reiniciar'); await p.tap('#bSi'); await espera(150);
    ok(await p.evaluate(() => Macedonia.partida.puntos === 0 && pregunta.hidden), 'el reinicio empieza de cero');
    // peligro: la fruta que se queda arriba parpadea antes de acabar
    await p.evaluate(() => { Macedonia.nueva(4); const P = Macedonia.partida; while (!P.fin && !(P.peligro > .2)) { if (P.listo()) P.soltar(P.azar() * 400); P.paso(); } });
    await p.waitForFunction(() => Macedonia.partida.peligro > .5 || Macedonia.partida.fin, null, { timeout: 9000 }); await p.screenshot({ path: SALIDA + '/7-peligro.png' });
    ok(!p.errores.length, 'macedonia y sonido: sin errores' + p.errores.join(' | '));
  };
  const guardada = async () => {      // se cierra a medias y se sigue por donde iba; cadenas; gelatina
    const p = await movil(390, 844, 2), lee = () => p.evaluate(() => { const P = Macedonia.partida; return JSON.stringify([P.puntos, P.cola, P._estado().map(f => f.map(Math.round)), P.azar.va()]); });
    await p.evaluate(() => { Macedonia.nueva(3); const P = Macedonia.partida; for (let i = 0; i < 3000; i++) { if (P.listo() && i % 150 === 0 && i < 2400) P.soltar(P.azar() * 400); P.paso(); } });
    await p.tap('#bMenu'); const a = await lee(); await p.reload(); await p.waitForFunction(() => window.Macedonia); await espera(300);
    ok(/Sigue/.test(await p.textContent('#mLibre')), 'al volver, el menú ofrece seguir: «' + await p.textContent('#mLibre') + '»'); await p.screenshot({ path: SALIDA + '/10-seguir.png' });
    ok(a === await lee(), 'la partida guardada vuelve igual: frutas, cola, puntos y sorteo');
    await p.tap('#bMenu', { timeout: 500 }).catch(() => { }); await p.tap('#bReto'); await espera(200); const [x, y] = await p.sitio(200); await p.touchscreen.tap(x, y); await espera(900); await p.tap('#bMenu'); await p.tap('#bLibre'); await espera(150);
    ok(await p.evaluate(v => Macedonia.partida.puntos === v, JSON.parse(a)[0]), 'pasar por el reto no pierde la partida libre');
    await p.evaluate(() => { Macedonia.nueva(1); const P = Macedonia.partida; P._poner([2, 200, 572, 0]); P._poner([3, 200 + 28 + 36, 565, 0]); P._poner([4, 335, 557, 0]); P.cola[0] = 2; P.soltar(200); window.def = 0; window.cad = 0; const m = () => { for (const f of Macedonia.partida.frutas) def = Math.max(def, Math.abs(f.ap || 0), Math.abs(f.ps || 0)); requestAnimationFrame(m); }; m(); });
    await p.waitForFunction(() => Macedonia.partida.fusiones >= 2, null, { timeout: 6000 }).catch(() => { }); await espera(60); await p.screenshot({ path: SALIDA + '/11-cadena.png' });
    const d = await p.evaluate(() => [Macedonia.partida.fusiones, def]); ok(d[0] >= 2, 'las cadenas salen: ' + d[0] + ' fusiones con un lanzamiento'); ok(d[1] > .05 && d[1] < .35, 'las frutas se aplastan y tiemblan (hasta un ' + Math.round(d[1] * 100) + ' %)');
    await p.waitForTimeout(3500); ok(await p.evaluate(() => Macedonia.partida.frutas.every(f => !f.ap && !f.ps)), 'y vuelven a su forma'); ok(!p.errores.length, 'guardar y cadenas: sin errores ' + p.errores.join(' | '));
  };
  const ayudas = async ([w, h]) => {      // las cuatro ayudas, con el dedo
    const p = await movil(w, h, 2), n = () => p.evaluate(() => Macedonia.partida.frutas.map(f => f.nivel).sort((a, b) => a - b).join()), q = k => p.evaluate(k => Macedonia.partida.ayudas[k], k), nom = `${w}×${h}: `;
    const toca = async nivel => { const [x, y] = await p.evaluate(k => { const f = Macedonia.partida.frutas.find(f => f.nivel === k).cuerpo.position, r = campo.getBoundingClientRect(); return [r.left + (f.x + Macedonia.BORDE) * Macedonia.escala, r.top + f.y * Macedonia.escala]; }, nivel); await p.touchscreen.tap(x, y); await espera(250); };
    await p.evaluate(() => { Macedonia.nueva(2); const P = Macedonia.partida; for (const f of [[10, 125, 478, 0], [7, 322, 524, .2], [4, 260, 400, 0], [0, 230, 585, 0], [1, 340, 420, 0], [2, 60, 330, 0]]) P._poner(f); }); await espera(900);
    await p.tap('#bBomba'); await espera(150); ok(/Te faltan 1\.000/.test(await p.textContent('#aviso')) && await q('bomba') === 0, nom + 'sin ayudas, explica cómo se gana: «' + await p.textContent('#aviso') + '»');
    await p.screenshot({ path: `${SALIDA}/a0-${w}.png` });
    await p.evaluate(() => { const P = Macedonia.partida; P._suma(1000); P._suma(1000); P._gana('agitar'); P._gana('mejorar'); P._gana('mejorar'); }); await espera(350); await p.screenshot({ path: `${SALIDA}/a1-${w}.png` });
    const pts = await p.evaluate(() => Macedonia.partida.puntos), a = await n();
    await p.tap('#bBomba'); await espera(200); const n0 = await p.evaluate(() => Macedonia.partida.n); await espera(250); ok(n0 === await p.evaluate(() => Macedonia.partida.n), nom + 'mientras se elige fruta, la caja espera'); await p.screenshot({ path: `${SALIDA}/a2-${w}.png` });
    await p.tap('#bBomba'); await espera(100); ok(await q('bomba') === 2 && await n() === a, nom + 'cancelar no gasta la bomba');
    await p.tap('#bBomba'); await toca(4); ok(!(await n()).split(',').includes('4') && await q('bomba') === 1, nom + 'bomba: al tocar la naranja, desaparece'); await p.screenshot({ path: `${SALIDA}/a3-${w}.png` });
    await espera(700); await p.tap('#bMejorar'); await espera(150); await p.screenshot({ path: `${SALIDA}/a4-${w}.png` }); await toca(10); ok(await q('mejorar') === 2, nom + 'mejorar: tocar la sandía no hace nada'); await toca(7); ok((await n()).split(',').includes('8') && await q('mejorar') === 1, nom + 'mejorar: el coco pasa a fruta del dragón');
    await espera(600); await p.tap('#bPequenas'); await espera(200); ok(!/(^|,)[01](,|$)/.test(await n()) && await q('pequenas') === 0, nom + 'pequeñas: fuera cereza y arándano'); await p.screenshot({ path: `${SALIDA}/a5-${w}.png` });
    await p.tap('#bAgitar'); await espera(450); await p.screenshot({ path: `${SALIDA}/a6-${w}.png` }); ok(await p.evaluate(() => Macedonia.partida.sacudida > 0 && !Macedonia.partida.listo()), nom + 'agitar: la caja se sacude y no deja soltar'); await espera(1600);
    ok(await p.evaluate(() => Macedonia.partida.puntos) === pts && await p.evaluate(() => Macedonia.partida.sacudida === 0), nom + 'ninguna ayuda suma puntos');
    const cabe = await p.evaluate(() => [...document.querySelectorAll('.ayuda')].every(b => b.scrollWidth <= b.clientWidth && b.getBoundingClientRect().height >= 44)); ok(cabe, nom + 'los cuatro botones caben con su texto');
    await p.evaluate(() => Macedonia.empezar('reto')); const r1 = await p.isVisible('#ayudas'); await p.evaluate(() => Macedonia.abrirPuzle(0)); ok(!r1 && !(await p.isVisible('#ayudas')) && await p.evaluate(() => Macedonia.partida.ayudas === null), nom + 'en el reto y en los puzles no hay ayudas');
    ok(!p.errores.length, nom + 'ayudas sin errores ' + p.errores.join(' | '));
  };
  const mejores = async ([w, h]) => {      // las cinco mejores, el nombre y el récord a la vista
    const p = await movil(w, h, 2, 'menu'), nom = `${w}×${h}: `, foto = n => p.screenshot({ path: `${SALIDA}/m${n}-${w}.png` });
    const guardadas = () => p.evaluate(() => JSON.parse(localStorage['macedonia.mejores'] || '[]').map(a => a.p + ' ' + a.n)), filas = q => p.$$eval(q + ' li', L => L.map(l => [...l.children].map(e => e.tagName === 'INPUT' ? '[' + e.value + ']' : e.textContent).join('|')));
    const acaba = async pts => { await p.evaluate(v => { Macedonia.nueva(5); const P = Macedonia.partida; P._poner([6, 200, 536, 0]); P.puntos = v; P.fin = true; P.avisar('fin', {}); }, pts); await p.waitForSelector('#final', { state: 'visible' }); await espera(150); };
    ok(!(await p.isVisible('#bMejores')) && /primer récord/.test(await p.textContent('#mLibre')), nom + 'sin partidas jugadas no hay tabla que enseñar');
    // quien ya jugaba antes de haber tabla conserva su récord
    await p.evaluate(() => { localStorage['macedonia.record'] = '640'; }); await p.reload(); await p.waitForFunction(() => window.Macedonia); await espera(200);
    ok((await guardadas()).join() === '640 ' && /640/.test(await p.textContent('#mLibre')), nom + 'el récord de antes pasa a la tabla'); await p.tap('#bLibre'); ok(await p.textContent('#record') === '640', nom + 'y se ve durante la partida');
    // se bate el récord a mitad de partida
    await p.evaluate(() => { Macedonia.nueva(2); const P = Macedonia.partida; P.puntos = 639; P._poner([1, 100, 579, 0]); P._poner([1, 141, 579, 0]); }); await p.waitForFunction(() => Macedonia.partida.puntos > 640, null, { timeout: 4000 }); await espera(500); await foto(1);
    ok(await p.textContent('#tRecord') === '¡Récord!' && await p.evaluate(() => document.querySelector('.ficha.record').classList.contains('batido')), nom + 'al pasar el récord, la casilla lo celebra');
    // nombre de 20 letras escrito a mano
    const largo = 'Maximiliana Wamba Gómez'; await acaba(1234); await foto(2); ok(await p.textContent('#fRecord') === '¡Nuevo récord!', nom + 'final con récord');
    await p.tap('#nombre'); await p.keyboard.type(largo); await foto(3);
    const tecla = await p.evaluate(async () => {        // hace como que sale el teclado: tapa el 45 % de abajo
      const v = visualViewport, h = Math.round(innerHeight * .55), r = () => document.getElementById('nombre').getBoundingClientRect(); Object.defineProperty(v, 'height', { value: h, configurable: true }); v.dispatchEvent(new Event('resize')); await new Promise(s => setTimeout(s, 80));
      const a = r(), dentro = a.top >= 0 && a.bottom <= h; delete v.height; v.dispatchEvent(new Event('resize')); return [dentro, document.getElementById('final').style.height]; });
    ok(tecla[0] && tecla[1] === '', nom + 'con el teclado abierto se sigue viendo lo que escribes'); await p.keyboard.press('Enter'); const corto = largo.slice(0, 20).trim();
    ok((await guardadas())[0] === '1234 ' + corto && await p.evaluate(() => document.activeElement.id !== 'nombre'), nom + `el nombre admite 20 caracteres y se guarda solo: «${corto}»`);
    const sel = await p.evaluate(() => getComputedStyle(document.getElementById('nombre'))['-webkit-user-select'] + parseFloat(getComputedStyle(document.getElementById('nombre')).fontSize)); ok(sel === 'text16', nom + 'en iPhone se puede escribir y no amplía la página');
    ok(await p.evaluate(() => { const c = document.querySelector('#final .cartel'), r = c.getBoundingClientRect(); return c.scrollHeight <= c.clientHeight + 1 && r.top >= 0 && r.bottom <= innerHeight && c.scrollWidth <= c.clientWidth; }), nom + 'el cartel final cabe entero, sin desplazarlo');
    await p.tap('#bOtra'); await espera(150); ok(await p.textContent('#deQuien') === corto && await p.textContent('#record') === '1234', nom + 'en la partida siguiente se ve el récord y de quién es'); await foto(4);
    // se llena la tabla: orden, empate, expulsión y puntuación que no entra
    await acaba(900); ok(await p.textContent('#fRecord') === '¡Entras en el puesto 2!' && await p.inputValue('#nombre') === corto, nom + 'dice en qué puesto entras y recuerda el nombre'); await p.fill('#nombre', 'Ana'); await p.tap('#bOtra');
    await acaba(700); await acaba(900); await foto(5); ok((await guardadas()).join() === `1234 ${corto},900 Ana,900 Ana,700 Ana,642 `, nom + 'cinco como mucho y en orden: ' + (await guardadas()).join(' · '));
    const antes = (await guardadas()).join(); await acaba(300); ok((await guardadas()).join() === antes && !(await p.$('#nombre')) && /Récord: 1\.234/.test(await p.textContent('#fRecord')), nom + 'si no llega a las cinco mejores, no entra'); await foto(6);
    await p.evaluate(() => { const P = Macedonia.partida; Macedonia.nueva(1); const Q = Macedonia.partida; Q._poner([2, 100, 572, 0]); Q.fusiones = 3; Q.puntos = 1000; }); await p.tap('#bNueva'); await espera(100); ok(/cuentan/.test(await p.textContent('#pTexto')), nom + 'al reiniciar avisa de que los puntos cuentan'); await foto(7); await p.tap('#bNo'); await p.tap('#bMenu'); await espera(150); await foto('menu'); ok(await p.evaluate(() => { const c = document.querySelector('#menu .cartel'); return !bSeguir.hidden && c.scrollHeight <= c.clientHeight + 1; }), nom + 'el menú cabe entero con una partida a medias'); await p.tap('#bSeguir'); await p.tap('#bNueva'); await p.tap('#bSi'); await espera(100);
    ok((await guardadas())[1] === '1000 Ana', nom + 'la partida que se reinicia a medias también cuenta');
    await p.reload(); await p.waitForFunction(() => window.Macedonia); await espera(200); await foto(8); ok(await p.evaluate(() => { const c = document.querySelector('#menu .cartel'); return c.scrollHeight <= c.clientHeight + 1; }), nom + 'el menú cabe entero'); await p.tap('#bMejores'); await espera(150); await foto(9);
    const F = await filas('#tablaMenu'); ok(F.length === 5 && F[0].includes(corto) && F[0].endsWith('1.234') && / de /.test(F[0]), nom + 'el menú enseña las cinco, con fecha: ' + F.join(' / '));
    ok(await p.evaluate(() => { const c = document.querySelector('#menu .cartel'); return c.scrollHeight <= c.clientHeight + 1 && [...document.querySelectorAll('#tablaMenu li')].every(l => l.scrollWidth <= l.clientWidth); }), nom + 'la tabla cabe con un nombre de 20 caracteres'); await p.tap('#bVolver2'); ok(await p.isVisible('#mModos'), nom + 'y se vuelve al menú');
    // tabla estropeada y nombre con código: ni se rompe ni se ejecuta
    await p.evaluate(() => { localStorage['macedonia.mejores'] = JSON.stringify([{ p: 50, n: '<img src=x onerror=1>', f: 'x', m: 99 }, null, { p: 'a' }, { p: 80 }]); }); await p.reload(); await p.waitForFunction(() => window.Macedonia); await p.tap('#bMejores'); await espera(100);
    ok((await filas('#tablaMenu'))[0].startsWith('1||Tú|80') && !(await p.$('#tablaMenu img')), nom + 'aguanta una tabla estropeada'); await p.evaluate(() => { localStorage['macedonia.mejores'] = '{{'; }); await p.reload(); await p.waitForFunction(() => window.Macedonia);
    // el reto diario no toca la tabla
    const t0 = await p.evaluate(() => localStorage['macedonia.mejores']); await p.evaluate(() => { Macedonia.empezar('reto'); const P = Macedonia.partida; P._poner([6, 200, 536, 0]); P.puntos = 5000; P.fin = true; P.avisar('fin', {}); }); await p.waitForSelector('#final', { state: 'visible' }); ok(t0 === await p.evaluate(() => localStorage['macedonia.mejores']) && !(await p.isVisible('#tabla')), nom + 'el reto diario va aparte'); await foto('reto');
    ok(!p.errores.length, nom + 'mejores puntuaciones sin errores ' + p.errores.join(' | '));
  };
  /* Tabla común con un servidor de mentira que cumple servidor/reglas.json: dos teléfonos que se ven los nombres */
  const comun = async () => {
    const DIR = 'https://prueba-macedonia.invalid', filas = {}, visto = []; let red = true, n = 0;
    const nube = async x => {
      await x.route('**/js/nube.js*', r => r.fulfill({ contentType: 'text/javascript', body: conSitio(DIR) }));
      await x.route(DIR + '/**', async r => {
        const q = r.request(), h = { 'Access-Control-Allow-Origin': '*' }; if (!red) return r.abort();
        if (q.method() === 'GET') { const u = new URL(q.url()), l = +u.searchParams.get('limitToLast'); if (u.searchParams.get('orderBy') !== '"p"' || !(l <= 100)) return r.fulfill({ status: 401, headers: h, body: '{}' }); const L = Object.entries(filas).sort((a, b) => a[1].p - b[1].p).slice(-l); return r.fulfill({ headers: h, contentType: 'application/json', body: L.length ? JSON.stringify(Object.fromEntries(L)) : 'null' }); }
        const d = JSON.parse(q.postData()); visto.push(d);
        const bueno = Object.keys(d).sort().join() === 'j,m,n,p,t' && typeof d.n === 'string' && d.n.length >= 1 && d.n.length <= 20 && Number.isInteger(d.p) && d.p >= 1 && d.p <= 30000 && Number.isInteger(d.m) && d.m >= 0 && d.m <= 10 && d.j.length === 16 && d.t['.sv'] === 'timestamp';
        if (!bueno) return r.fulfill({ status: 401, headers: h, body: '{"error":"Permission denied"}' });
        filas['-N' + ++n] = { ...d, t: Date.now() + n }; return r.fulfill({ headers: h, contentType: 'application/json', body: '{"name":"-N' + n + '"}' });
      });
    };
    const A = await movil(390, 844, 2, 'menu', nube), B = await movil(320, 568, 2, 'menu', nube), foto = (p, k) => p.screenshot({ path: `${SALIDA}/c${k}.png` });
    const lista = (p, q = '#tabla') => p.$$eval(q + ' li', L => L.map(l => [l.children[0].textContent, l.children[2].tagName === 'INPUT' ? '[' + l.children[2].value + ']' : l.children[2].firstChild.textContent, l.children[3].textContent].join(' ')).join(' / '));
    const acaba = async (p, pts, nivel = 6) => { await p.evaluate(([v, k]) => { Macedonia.nueva(5); const P = Macedonia.partida; P._poner([k, 200, 440, 0]); P.puntos = v; P.fin = true; P.avisar('fin', {}); }, [pts, nivel]); await p.waitForSelector('#final', { state: 'visible' }); await espera(250); };
    const firma = async (p, t) => { await p.tap('#nombre'); await p.fill('#nombre', t); await p.keyboard.press('Enter'); await espera(900); };
    const cabe = p => p.evaluate(() => { const c = [...document.querySelectorAll('.velo')].find(v => !v.hidden).firstElementChild, r = c.getBoundingClientRect(); return c.scrollHeight <= c.clientHeight + 1 && r.top >= 0 && r.bottom <= innerHeight && [...c.querySelectorAll('.mejores li')].every(l => l.scrollWidth <= l.clientWidth); });
    await acaba(A, 1500, 8); ok(!visto.length && /todos/.test(await A.textContent('#tNota')) && await A.isVisible('#tNota'), 'común: sin nombre no se manda nada, y avisa de que lo verán todos'); await firma(A, 'Fali');
    ok(Object.values(filas).map(a => a.n + a.p).join() === 'Fali1500', 'común: al poner el nombre, sube'); ok(/mejor puntuación de todos/.test(await A.textContent('#fRecord')), 'común: ' + await A.textContent('#fRecord'));
    await acaba(B, 900); ok((await lista(B)).startsWith('1 Fali 1.500 / 2 [] 900'), 'común: el otro teléfono ve a Fali: ' + await lista(B)); await foto(B, 1); await firma(B, 'Maximiliana Gómez Ru'); await foto(B, 2); ok(await B.textContent('#fRecord') === '¡Nuevo récord! ¡Puesto 2 entre todos!' || /Puesto 2/.test(await B.textContent('#fRecord')), 'común: dice el puesto: ' + await B.textContent('#fRecord'));
    await A.tap('#bMas'); await A.tap('#bMejores'); await espera(400); ok(/2 Maximiliana Gómez Ru 900/.test(await lista(A, '#tablaMenu')), 'común: y Fali ve el nombre del otro'); await foto(A, 3); await A.tap('#bAqui'); await espera(100); ok(!/Maxi/.test(await lista(A, '#tablaMenu')), 'común: «Este móvil» enseña solo lo suyo'); await foto(A, 4);
    // se corrige el nombre; una marca peor no quita la buena; otra persona en el mismo teléfono
    await acaba(B, 950); await firma(B, 'Maxi'); await acaba(B, 400); ok(/· \[Maxi\] 400$/.test(await lista(B)) && await cabe(B), 'común: una partida peor no cambia su puesto: ' + await lista(B)); await foto(B, 5);
    await firma(B, 'Ana'); ok(/\[Ana\] 400/.test(await lista(B)) && /Maxi 950/.test(await lista(B)), 'común: otra persona en el mismo móvil sale aparte: ' + await lista(B));
    // sin red: se guarda y sube al volver
    red = false; const antes = visto.length; await acaba(A, 1700, 9); await espera(200); ok(visto.length === antes && (await lista(A)).startsWith('1 [Fali] 1.700'), 'común: sin red se ve igual lo tuyo'); await A.tap('#bMas'); await A.tap('#bMejores'); await A.tap('#bTodos'); await espera(200); ok(/Sin conexión/.test(await A.textContent('#mCual')), 'común: avisa de que no hay conexión'); red = true; await A.reload(); await A.waitForFunction(() => window.Macedonia); await espera(700);
    ok(Object.values(filas).some(a => a.p === 1700 && a.n === 'Fali'), 'común: al volver la red, sube lo pendiente'); await B.tap('#bMas'); await B.tap('#bMejores'); await espera(400); const L = await lista(B, '#tablaMenu'); ok(L.startsWith('1 Fali 1.700 / 2 Maxi 950') && L.split('Fali').length === 2, 'común: una fila por persona, con su mejor marca: ' + L);
    // quien ya tenía récord sin nombre puede firmarlo desde el menú
    const C = await movil(390, 844, 2, 'menu', nube); await C.evaluate(() => { localStorage['macedonia.record'] = '777'; delete localStorage['macedonia.mejores']; }); await C.reload(); await C.waitForFunction(() => window.Macedonia); await C.tap('#bMejores'); await C.tap('#bAqui'); await C.tap('#tablaMenu input'); await C.keyboard.type('Rosa'); await C.keyboard.press('Enter'); await espera(900);
    ok(Object.values(filas).some(f => f.n === 'Rosa' && f.p === 777), 'común: el récord de antes se firma en «Este móvil» y sube');
    // muchos jugadores, y la propia fuera de las cinco
    ['Lucía', 'Bartolomé de las Casa', 'Íñigo', 'Mª Ángeles', 'Paco'].forEach((q, i) => { filas['-X' + i] = { n: q.slice(0, 20), p: 2100 + i * 100, m: 9, j: 'otro' + i + 'telefono' + i + 'xy', t: Date.now() }; }); filas['-Z'] = { n: '<b>malo</b>', p: 3000, m: 77, j: 'z'.repeat(16), t: 1 }; await acaba(B, 980); await espera(700); await foto(B, 6);
    ok(/8 \[Ana\] 980$/.test(await lista(B)) && (await lista(B)).startsWith('1 <b>malo</b> 3.000'), 'común: si no entras en las cinco, ves tu puesto debajo: ' + await lista(B)); ok(await cabe(B), 'común: el cartel cabe en 320×568');
    ok(!A.errores.concat(B.errores).filter(e => !/ERR_FAILED|Failed to load/.test(e)).length, 'común: sin errores ' + A.errores.concat(B.errores).join(' | '));
  };
  const reto = async () => {
    const lee = p => p.evaluate(() => { const P = Macedonia.partida, L = []; for (let i = 0; i < 30; i++) { L.push(P.actual); P.cola.shift(); P.cola.push(P._sorteo()); } return L.join(''); });
    const a = await movil(390, 844, 2, 'menu'), b = await movil(360, 640, 2, 'menu');
    ok(await a.isVisible('#menu') && !(await a.isVisible('#bSeguir')), 'al entrar sale el menú'); await a.screenshot({ path: SALIDA + '/8-menu.png' });
    await a.tap('#bReto'); await b.tap('#bReto'); ok(await lee(a) === await lee(b), 'reto diario: dos móviles reciben las mismas frutas');
    await a.evaluate(() => { Macedonia.nueva(); const P = Macedonia.partida; while (!P.fin) { if (P.listo()) P.soltar((P.n * 7) % 400); P.paso(); } }); await espera(1700); await a.screenshot({ path: SALIDA + '/9-reto.png' });
    const v = await a.evaluate(() => [Macedonia.partida.puntos, localStorage['macedonia.reto'], localStorage['macedonia.record'], fTitulo.textContent]);
    ok(v[1].endsWith(' ' + v[0]) && v[2] === undefined, `el reto guarda su marca aparte del récord (${v[1]})`);
    await a.evaluate(() => { Object.defineProperty(navigator, 'share', { value: d => { window.compartido = d; return Promise.resolve(); }, configurable: true }); }); await a.tap('#bCompartir'); await espera(80);
    const c = await a.evaluate(() => compartido); ok(/\d\d\/\d\d\/20\d\d/.test(c.text) && c.text.includes(v[0]) && c.url.endsWith('#reto'), 'compartir el reto lleva fecha, puntos y enlace: «' + c.text.replace(/\n/g, ' / ') + '»');
    await b.goto(c.url); await b.reload(); await espera(300); ok(await b.evaluate(() => Macedonia.modo) === 'reto', 'el enlace compartido abre el reto');
    ok(!a.errores.length && !b.errores.length, 'reto: sin errores ' + a.errores.concat(b.errores).join(' | '));
  };
  const puzles = async (desde, hasta, w, h) => {      // resuelve cada puzle con el dedo, siguiendo las pistas
    const p = await movil(w, h, 2, 'menu'), Z = require('../js/puzles.js');
    for (let k = desde; k < hasta; k++) {
      await p.evaluate(k => Macedonia.abrirPuzle(k), k); await espera(150); await p.screenshot({ path: `${SALIDA}/z${k + 1}.png` });
      if (k === desde) { for (let i = 0; i < Z[k].sol.length * 2; i++) { await p.tap('#bPista'); if (i === 1) { await espera(300); await p.screenshot({ path: `${SALIDA}/z-pista-${w}.png` }); } } ok((await p.textContent('#bPista')).endsWith(`${Z[k].sol.length * 2}/${Z[k].sol.length * 2}`), `puzle ${k + 1}: las pistas salen de una en una`); }
      for (const [i, s] of Z[k].sol.entries()) {
        const [x, y] = await p.sitio(s); await p.touchscreen.tap(x, y); await p.waitForFunction(q => Macedonia.partida.pasados.length === q, i + 1, { timeout: 4000 });
        if (k === desde && !i) { await p.waitForFunction(() => Macedonia.partida.quieta, null, { timeout: 15000 }); await p.tap('#bDeshacer'); ok(await p.evaluate(() => JSON.stringify(Macedonia.partida._estado())) === JSON.stringify(Z[k].caja), `puzle ${k + 1}: deshacer deja la caja como estaba`); await p.touchscreen.tap(x, y); await espera(200); }
        await p.waitForFunction(() => Macedonia.partida.quieta || Macedonia.partida.fin, null, { timeout: 15000 });
      }
      ok(await p.evaluate(() => Macedonia.partida.logrado), `puzle ${k + 1}: resuelto con el dedo en ${w}×${h}`);
    }
    await espera(1200); await p.screenshot({ path: `${SALIDA}/z-ganado-${w}.png` });
    if (!desde) { await p.evaluate(() => { Macedonia.abrirPuzle(3); const P = Macedonia.partida; while (!P.fin) { if (P.listo()) P.soltar(P.pasados.length % 2 ? 390 : 10); P.paso(); } }); await espera(1300);
      { ok((await p.textContent('#bOtra')) === 'Deshacer la última', 'si no sale, deja deshacer la última'); await p.screenshot({ path: SALIDA + '/z-fallo.png' }); await p.tap('#bOtra'); await espera(100); ok(await p.evaluate(() => Macedonia.partida.listo()), 'y se puede seguir'); } }
    ok((await p.evaluate(() => localStorage['macedonia.puzles'])).split(',').length === hasta - desde, 'los puzles resueltos se recuerdan'); ok(!p.errores.length, 'puzles: sin errores ' + p.errores.join(' | '));
  };
  const sinRed = async () => {
    const p = await movil(390, 844, 2, 'menu', 'sw'); await p.evaluate(() => navigator.serviceWorker.ready); await espera(1500);
    await p.context().setOffline(true); await p.reload(); await espera(600); await p.tap('#bLibre'); const [x, y] = await p.sitio(200); await p.touchscreen.tap(x, y); await espera(500);
    ok(await p.evaluate(() => Macedonia.partida.frutas.length === 1 && document.fonts.check('16px "Press Start 2P"')), 'sin conexión se abre, se juega y conserva las letras');
  };
  const tamano = async ([w, h]) => {
    const q = await movil(w, h, 2);
    await q.evaluate(() => { const P = Macedonia.partida; for (let i = 0; i < 1800 && !P.fin; i++) { if (P.listo() && i % 80 === 0) P.soltar(P.azar() * 400); P.paso(); } });
    await espera(250); await q.screenshot({ path: `${SALIDA}/t-${w}x${h}.png` });
    const m = await q.evaluate(() => { const r = campo.getBoundingClientRect(); return [r.left >= -.5 && r.right <= innerWidth + .5 && r.bottom <= innerHeight + .5, Math.round(r.width), Math.round(r.height)]; });
    ok(m[0] && !q.errores.length, `${w}×${h}: el campo cabe entero (${m[1]}×${m[2]})`); await q.context().close();
  };
  const m = require('../js/puzles.js').length >> 1, parte = process.env.PARTE || 'abcdef';    // PARTE=a, b, c, d, e o f para pasar solo un trozo
  if (parte.includes('a')) await Promise.all([dedo(), partida(), sonidos(), reto(), guardada()]);
  if (parte.includes('b')) await Promise.all([puzles(0, m, 390, 844), puzles(m, 2 * m, 320, 568), sinRed()]);
  if (parte.includes('d')) await Promise.all([ayudas([390, 844]), ayudas([320, 568])]);
  if (parte.includes('e')) await Promise.all([mejores([390, 844]), mejores([320, 568])]);
  if (parte.includes('f')) await comun();
  if (parte.includes('c')) { // ritmo, a solas: aquí no hay tarjeta gráfica, así que es peor que un móvil corriente
    const p = await movil(390, 844);
    await p.evaluate(() => { const P = Macedonia.partida; for (let i = 0; i < 4500 && !P.fin; i++) { if (P.listo() && i % 80 === 0) P.soltar(P.azar() * 400); P.paso(); } });
    await espera(5000);
    const v = await p.evaluate(() => new Promise(si => { let n = 0, t0 = performance.now(), n0 = Macedonia.partida.n; (function f() { if (++n < 90) requestAnimationFrame(f); else { const t = performance.now() - t0; si([90000 / t, (Macedonia.partida.n - n0) / t * 1000, campo.width]); } })(); }));
    ok(v[0] > 35, `sin gráfica dibuja a ${v[0].toFixed(0)} imágenes por segundo (lienzo de ${v[2]} puntos)`); ok(Math.abs(v[1] - 120) < 4, `la física sigue a su paso: ${v[1].toFixed(0)} por segundo`);
    await p.context().close();
  }
  if (parte.includes('c')) await Promise.all([[320, 568], [360, 640], [375, 635], [412, 915], [768, 1024], [1280, 720]].map(tamano));
  console.log(`\n${bien} bien, ${mal} mal`); await nav.close(); if (srv) srv.close(); process.exit(mal ? 1 : 0);
})();
