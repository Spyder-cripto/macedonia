/* Macedonia · pantalla, dedo y marcador. Las reglas y la física están en motor.js. */
(function () {
  'use strict';
  const { Partida, Reloj, FRUTAS, ANCHO, ALTO, LINEA, SALIDA, ULTIMA, AJUSTES } = Motor;
  const $ = id => document.getElementById(id);
  const BORDE = 8;                             // grosor de las paredes dibujadas
  const VAN = ANCHO + 2 * BORDE, VAL = ALTO + BORDE;
  const campo = $('campo'), c = campo.getContext('2d');
  const calma = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const guarda = {
    lee(k, d) { try { const v = localStorage.getItem('macedonia.' + k); return v === null ? d : v; } catch (e) { return d; } },
    pon(k, v) { try { localStorage.setItem('macedonia.' + k, v); } catch (e) { } }
  };

  let modo = 'libre', nPuzle = 0, fecha = '', vistas = 0, tiros = [];
  let partida, reloj = new Reloj(), escala = 1;
  let eligiendo = '', senalada = null;        // 'bomba' o 'mejorar': se está eligiendo a qué fruta va
  let mira = ANCHO / 2, apuntando = false, dedo = null, pendiente = false;
  let parado = false, record = 0, recordAntes = 0, superado = false;       // recordAntes: la marca que había que batir en esta partida
  let motas = [], letreros = [], destellos = [], temblor = 0, relojFinal = 0;

  /* ---------- gestos: cada fruta reacciona a lo que pasa ---------- */
  let T = 0, ultimaVez = 0;              // reloj de los gestos, en segundos
  const pon = (a, gesto, dura) => { a.gesto = gesto; a.hasta = T + dura; };
  function gestoDe(a) {
    if (eligiendo === 'mejorar') return a === senalada ? 'feliz' : a.nivel === ULTIMA ? 'normal' : 'contenta';
    if (eligiendo) return a === senalada ? 'golpe' : 'miedo';
    if (partida.sacudida) return a.id % 3 ? 'sorpresa' : 'golpe';
    if (partida.fin) return partida.logrado ? 'feliz' : a.encima ? 'golpe' : 'triste';
    if (a.hasta > T) return a.gesto;
    const alto = a.cuerpo.position.y - a.r;
    if (partida.peligro > .2 || (a.tocado >= 0 && alto < LINEA + 34)) return 'miedo';
    if (a.tocado < 0) return 'sorpresa';
    if (apretadas.has(a.id)) return 'golpe';
    if (apuntando && a.nivel === partida.actual) return 'contenta';       // «¡soy igual que esa!»
    if (T - ultimaVez > 11 + a.id % 5) return 'dormida';
    return (T * 1000 + a.id * 977) % 3900 < 140 ? 'parpadeo' : Dibujos.CARACTER[a.nivel];
  }
  // con la caja cargada, las que tienen muchas encima y alrededor ponen cara de apretón, por turnos
  const apretadas = new Set(); let repaso = 0;
  function miraApretones() {
    if (T < repaso) return; repaso = T + .5; apretadas.clear();
    const L = partida.frutas; if (L.reduce((s, a) => s + a.r * a.r, 0) < 34000) return;
    for (const a of L) { let n = 0; for (const b of L) if (b !== a && Math.hypot(a.cuerpo.position.x - b.cuerpo.position.x, a.cuerpo.position.y - b.cuerpo.position.y) < a.r + b.r + 2) n++;
      if (n >= 4 && (Math.floor(T / 2.5) + a.id) % 3 === 0) apretadas.add(a.id); }
  }

  /* ---------- gelatina: cada golpe aplasta la fruta y luego tiembla hasta quedarse quieta ----------
     Solo es dibujo: la física sigue siendo de círculos. ap = aplastada en la dirección «an»; ps = hinchada. */
  const DURO = 1500, FRENO = 13;
  function aplasta(a, nx, ny, cuanto) { if (calma) return; if ((a.av || 0) < cuanto) { a.av = Math.min(8.5, cuanto); a.an = Math.atan2(ny, nx); } }
  function mueveGelatina(dt) {
    const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
    for (const a of partida.frutas) {
      if (!a.ap && !a.av && !a.ps && !a.pv) continue;
      let { ap = 0, av = 0, ps = 0, pv = 0 } = a;
      for (let i = 0; i < n; i++) { av += (-DURO * ap - FRENO * av) * h; ap += av * h; pv += (-900 * ps - FRENO * pv) * h; ps += pv * h; }
      if (Math.abs(ap) + Math.abs(ps) < .002 && Math.abs(av) + Math.abs(pv) < .08) ap = av = ps = pv = 0;
      a.ap = ap; a.av = av; a.ps = ps; a.pv = pv;
    }
  }
  function deforma(a, x, y) {
    if (!a.ap && !a.ps) return; const s = 1 + (a.ps || 0), k = a.ap || 0, nx = Math.cos(a.an || 0), ny = Math.sin(a.an || 0);
    c.translate(x - nx * a.r * k * .8, y - ny * a.r * k * .8); c.rotate(a.an || 0); c.scale(s * (1 - k), s * (1 + k * .7)); c.rotate(-(a.an || 0)); c.translate(-x, -y);
  }
  const vibra = p => { if (navigator.vibrate && !Sonido.mudo && !calma && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) try { navigator.vibrate(p); } catch (e) { } };
  let cadena = 0, ultimaFusion = -9, latido = 0;

  /* ---------- modos: libre, reto diario y puzles ---------- */
  const hoy = (d = new Date()) => { const z = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); };
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const enLetra = f => +f.slice(8) + ' de ' + MESES[+f.slice(5, 7) - 1], enCifra = f => f.slice(8) + '/' + f.slice(5, 7) + '/' + f.slice(0, 4);
  const mejorDe = f => { const [d, p] = guarda.lee('reto', '').split(' '); return d === f ? +p || 0 : 0; };
  const hechos = () => new Set(guarda.lee('puzles', '').split(',').filter(Boolean).map(Number));

  /* ---------- las cinco mejores partidas libres, en este teléfono ---------- */
  const PUESTOS = 5, LETRAS = 20;          // cuántas se guardan y cuánto puede medir el nombre
  const limpio = t => String(t || '').replace(/\s+/g, ' ').trim().slice(0, LETRAS);
  let todos = [], alDia = false, enviando = false; try { todos = Nube.limpia(JSON.parse(guarda.lee('todos', '[]'))); } catch (e) { }      // la tabla común, tal como estaba la última vez
  const azar = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => (b % 36).toString(36)).join('');
  let yo = guarda.lee('yo', ''); if (!/^[a-z0-9]{10}$/.test(yo)) guarda.pon('yo', yo = azar(10));   // matrícula al azar de este teléfono; cada partida lleva detrás la suya
  let mejores = [], apunte = null;         // apunte: la fila de la partida que acaba de terminar
  function leeMejores() {
    let L = null; try { L = JSON.parse(guarda.lee('mejores', 'null')); } catch (e) { }
    mejores = (Array.isArray(L) ? L : []).filter(a => a && a.p > 0 && isFinite(a.p)).map(a => ({ p: Math.floor(a.p), n: limpio(a.n), f: /^\d{4}-\d\d-\d\d$/.test(a.f) ? a.f : '', m: FRUTAS[a.m] ? a.m : -1, e: limpio(a.e), g: /^[a-z0-9]{6}$/.test(a.g) ? a.g : azar(6) })).sort((a, b) => b.p - a.p).slice(0, PUESTOS);
    const viejo = parseInt(guarda.lee('record', '0'), 10) || 0, g = guardadaDe('libre');       // quien ya jugaba conserva su récord
    if (!Array.isArray(L) && viejo > 0 && !(g && g.puntos >= viejo)) { mejores = [{ p: viejo, n: '', f: '', m: -1, e: '', g: azar(6) }]; guardaMejores(); }
  }
  const guardaMejores = () => guarda.pon('mejores', JSON.stringify(mejores));
  function apunta(P) {                     // la mete en su puesto; si no llega a las cinco mejores, devuelve null
    if (!P.puntos || (mejores.length >= PUESTOS && P.puntos <= mejores[PUESTOS - 1].p)) return null;
    const a = { g: azar(6), e: '', p: P.puntos, n: limpio(guarda.lee('nombre', '')), f: hoy(), m: P.macedonias ? ULTIMA : Math.max(P.mayor, ...P.frutas.map(f => f.nivel)) };
    let i = mejores.findIndex(b => b.p < a.p); if (i < 0) i = mejores.length; mejores.splice(i, 0, a); mejores.length = Math.min(PUESTOS, mejores.length); guardaMejores(); return a;
  }
  /* ---------- la tabla común: la ven todos los que juegan ---------- */
  const laBuena = a => a.n && !mejores.some(b => b !== a && b.n.toLowerCase() === a.n.toLowerCase() && (b.p > a.p || (b.p === a.p && mejores.indexOf(b) < mejores.indexOf(a))));
  async function sincroniza() {            // manda lo que falte y trae la tabla; sin red, se queda para otro momento
    if (!Nube.activa || enviando) return; enviando = true;
    try {
      for (let a; (a = mejores.find(b => b.n && b.e !== b.n && (b.e || laBuena(b))));) { const n = a.n; await Nube.manda({ ...a, n, j: yo + a.g }); a.e = n; guardaMejores(); }
      todos = await Nube.lee(); guarda.pon('todos', JSON.stringify(todos)); alDia = true;
    } catch (e) { alDia = false; }
    enviando = false; repinta();
  }
  function clasifica() {                   // la común, con lo de este teléfono ya puesto aunque aún no haya llegado
    const L = todos.concat(mejores.filter(a => a.n).map(a => ({ ...a, j: yo + a.g, t: a.e === a.n ? 0 : 9e15 }))), R = Nube.resume(L); let k = -1;
    if (apunte) { const j = yo + apunte.g; k = R.findIndex(a => a.j === j); if (k < 0 && !apunte.n) { k = R.findIndex(a => a.p < apunte.p); if (k < 0) k = R.length; R.splice(k, 0, { ...apunte, j }); } }
    return { R, k };
  }
  function pintaTodos(caja, firma) {
    const { R, k } = clasifica(), filas = Array.from({ length: PUESTOS }, (_, i) => R[i] ? { a: R[i], i } : { i });
    if (firma && apunte && (k < 0 || k >= PUESTOS)) filas.push({ a: apunte, i: k, mia: true }); else if (firma && k >= 0) filas[k].mia = true;
    pintaFilas(caja, filas.map(f => f.mia ? { ...f, firma: apunte } : f), !firma);
  }
  function repinta() {
    const esc = document.activeElement; if (esc && esc.classList.contains('nombre')) return;       // no se toca mientras se escribe
    if (!$('final').hidden && !$('tabla').hidden) pintaFinal(); if (!$('menu').hidden && !$('mMejores').hidden) pintaPestana();
  }
  function pintaFinal() {
    if (!Nube.activa) return pintaMejores($('tabla'), apunte); pintaTodos($('tabla'), true); $('tNota').hidden = !apunte;
    if (!apunte) return; const k = clasifica().k + 1, f = $('fRecord'), rec = partida.puntos > recordAntes ? '¡Nuevo récord! ' : '';
    if (k > 0) f.textContent = k === 1 ? '¡La mejor puntuación de todos!' : rec + (k <= PUESTOS ? '¡Puesto ' + k + ' entre todos!' : 'Puesto ' + k + ' entre todos');
  }
  let pestana = 'todos';
  function pintaPestana() {
    const t = Nube.activa && pestana === 'todos'; $('pestanas').hidden = !Nube.activa;
    for (const [id, si] of [['bTodos', t], ['bAqui', !t]]) $(id).setAttribute('aria-pressed', si);
    $('mCual').textContent = !t ? 'Partidas libres jugadas en este teléfono.' : alDia ? 'Partidas libres de todos los que juegan.' : enviando ? 'Buscando las puntuaciones…' : 'Sin conexión: así estaba la última vez.';
    if (t) pintaTodos($('tablaMenu'), false); else pintaMejores($('tablaMenu'), null, true);
  }

  function pintaMejores(caja, mia, con) {   // «mia»: la fila que se puede firmar; «con»: con la fecha
    pintaFilas(caja, Array.from({ length: PUESTOS }, (_, i) => { const a = mejores[i]; return a ? { a, i, mia: a === mia, firma: a === mia || (con && Nube.activa && !a.n) ? a : null } : { i }; }), con);
  }
  function pintaFilas(caja, filas, con) {
    const el = (t, clase, txt) => { const e = document.createElement(t); if (clase) e.className = clase; if (txt !== undefined) e.textContent = txt; return e; };
    caja.replaceChildren(...filas.map(({ a, i, mia, firma }) => {
      const li = el('li', !a ? 'libre' : mia ? 'mia' : a.j && a.j.startsWith(yo) && caja.id === 'tablaMenu' ? 'tuya' : ''), num = el('i', i >= 0 && i < PUESTOS ? 'p' + (i + 1) : 'px', i < 0 ? '·' : i > 98 ? '…' : i + 1), cv = el('canvas'); num.setAttribute('aria-label', 'Puesto ' + (i + 1)); cv.setAttribute('aria-hidden', 'true');
      let quien;
      if (firma) {
        quien = el('input', 'nombre'); if (mia) quien.id = 'nombre'; quien.maxLength = LETRAS; quien.value = firma.n; quien.placeholder = 'Pon tu nombre'; quien.autocomplete = 'off'; quien.spellcheck = false; quien.enterKeyHint = 'done'; quien.setAttribute('autocapitalize', 'words'); quien.setAttribute('aria-label', 'Tu nombre para el puesto ' + (i + 1));
        quien.oninput = () => { firma.n = limpio(quien.value); guarda.pon('nombre', firma.n); guardaMejores(); marcador(); };
        quien.onkeydown = ev => { if (ev.key === 'Enter' && !ev.isComposing) quien.blur(); };
        quien.onblur = () => { quien.value = firma.n; scrollTo(0, 0); setTimeout(() => { repinta(); sincroniza(); }, 400); };      // con pausa: si se ha tocado un botón, que no se mueva
      } else { quien = el('span', '', a ? a.n || 'Tú' : 'Libre'); const f = a && (a.f || (a.t > 0 && a.t < 9e15 ? hoy(new Date(a.t)) : '')); if (con && f) quien.append(el('small', '', enLetra(f))); }
      li.append(num, cv, quien, el('b', '', a ? enMiles(a.p) : '—')); return li;
    }));
    [...caja.querySelectorAll('canvas')].forEach((cv, i) => { const a = filas[i].a; if (a && a.m >= 0) pintaSuelto(cv, a.m, .84); });
  }

  /* La partida libre y el reto se guardan solos: si se cierra el juego, luego se sigue por donde iba. */
  function guardadaDe(m) {
    try { const g = JSON.parse(guarda.lee('partida.' + m, 'null')); return g && (m !== 'reto' || g.fecha === hoy()) && g.caja.length && g.cola.length === 3 ? g : null; } catch (e) { return null; }
  }
  function guardar() {
    if (!partida || modo === 'puzle') return;
    if (partida.fin) guarda.pon('partida.' + modo, ''); else if (partida.frutas.length) guarda.pon('partida.' + modo, JSON.stringify({ fecha, ...partida.guardar() }));
  }

  function empezar(m, semilla, seguir) {
    if (partida && modo === 'libre' && m === 'libre' && !seguir && !partida.fin && apunta(partida)) sincroniza();      // la que se deja a medias también cuenta
    guardar(); apunte = null;
    clearTimeout(relojFinal);
    modo = m; vistas = 0; tiros = [];
    let guardada = seguir ? guardadaDe(m) : null; if (!guardada && m !== 'puzle') guarda.pon('partida.' + m, '');
    if (m === 'reto') { fecha = hoy(); semilla = Motor.semillaDelDia(fecha); record = mejorDe(fecha); }
    else record = mejores.length ? mejores[0].p : 0;
    partida = new Partida({ semilla, guardada, avisar, ayudas: m === 'libre', puzle: m === 'puzle' ? PUZLES[nPuzle] : null });
    recordAntes = record; superado = record > 0 && partida.puntos > record; mira = ANCHO / 2; pendiente = false; apuntando = false; dedo = null;
    motas = []; letreros = []; destellos = []; temblor = 0; cadena = 0; ultimaFusion = -9; parado = false; reloj.parar();
    for (const id of ['final', 'pregunta', 'menu']) $(id).hidden = true; if (hastaPap) hastaPap = 1;
    const z = m === 'puzle';
    eligiendo = ''; senalada = null; $('ayudas').hidden = m !== 'libre'; pintaAyudas();
    $('barra').hidden = !z; $('puntos').hidden = z; $('meta').hidden = !z;
    $('tPuntos').textContent = z ? 'Puzle ' + (nPuzle + 1) + ': crea' : 'Puntos';
    $('tRecord').textContent = z ? 'Te quedan' : m === 'reto' ? 'Mejor de hoy' : 'Récord';
    marcador(); medir();
  }
  const nueva = semilla => empezar(modo, semilla);
  function abrirPuzle(i) { nPuzle = i; empezar('puzle'); }
  function verMejores() { verMenu(); $('mModos').hidden = true; $('mMejores').hidden = false; pintaPestana(); sincroniza(); pintaPestana(); }
  function verMenu(lista, inicio) {
    guardar(); if (eligiendo) dejaDeElegir();
    parado = true; dedo = null; ultimaVez = T; apuntando = false; pendiente = false;
    $('final').hidden = true; $('pregunta').hidden = true; $('menu').hidden = false; $('mMejores').hidden = true; $('mLista').hidden = !lista; $('mModos').hidden = !!lista;
    const f = hoy(), m = mejorDe(f), h = hechos();
    $('bSeguir').hidden = inicio || partida.fin || !(partida.fusiones || partida.pasados.length || (partida.frutas.length && !partida.puzle));
    const gl = guardadaDe('libre'), gr = guardadaDe('reto'); const top = mejores.length ? enMiles(mejores[0].p) : ''; $('mLibre').textContent = gl ? 'Sigue: ' + enMiles(gl.puntos) + ' puntos' + (top ? ' · récord: ' + top : '') : top ? 'Récord: ' + top : 'A por tu primer récord';
    $('bMejores').hidden = !mejores.length && !Nube.activa;
    $('mReto').textContent = enLetra(f) + (gr ? ' · sigue: ' + gr.puntos + ' puntos' : m ? ' · tu mejor: ' + m : ''); $('mPuzles').textContent = h.size + ' de ' + PUZLES.length + ' resueltos';
    $('rejilla').replaceChildren(...PUZLES.map((z, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = i + 1; b.setAttribute('aria-label', 'Puzle ' + (i + 1) + (h.has(i + 1) ? ', resuelto' : '')); if (h.has(i + 1)) b.className = 'hecho'; b.onclick = () => abrirPuzle(i); return b; }));
    for (const cv of document.querySelectorAll('[data-fruta]')) pintaSuelto(cv, +cv.dataset.fruta, .82);
  }

  /* ---------- pistas: primero qué hacer con cada fruta y luego dónde soltarla ---------- */
  const ORD = ['primera', 'segunda', 'tercera', 'cuarta', 'quinta', 'sexta'];
  function pista() {
    const z = PUZLES[nPuzle], total = z.sol.length * 2;
    if (vistas < total) vistas++;
    const i = Math.ceil(vistas / 2) - 1, n = FRUTAS[z.cola[i]].nombre.toLowerCase();
    const con = z.con[i];
    aviso(vistas % 2 ? `La ${ORD[i]} fruta (${n}) ` + (con === null ? 'solo hay que colocarla: todavía no se junta con otra.' : 'tiene que juntarse con su igual.')
      : `La ${ORD[i]} va en la marca ${i + 1}.` + (vistas === total ? ' No hay más pistas.' : ''), 5200);
    botonesPuzle();
  }
  /* ---------- ayudas de la partida libre: bomba y agitar ---------- */
  const AYUDAS = {      // botón, nombre corto y largo, cómo se gana y, si hay que elegir fruta, qué se pide
    bomba: ['bBomba', 'Bomba', 'Bomba', 'una bomba', '¡GANAS BOMBA!', 'Toca la fruta que quieras quitar.'],
    agitar: ['bAgitar', 'Agitar', 'Agitar la caja', 'una sacudida cada vez que creas una piña', '¡GANAS AGITAR!'],
    pequenas: ['bPequenas', 'Pequeñas', 'Quitar cerezas y arándanos', 'quitar pequeñas', '¡GANAS PEQUEÑAS!'],
    mejorar: ['bMejorar', 'Mejorar', 'Mejorar una fruta', 'una mejora cada vez que creas una fruta del dragón', '¡GANAS MEJORAR!', 'Toca la fruta que quieras subir de nivel.']
  };
  function pintaAyudas(nueva) {
    const y = partida.ayudas; if (!y) return;
    for (const k in AYUDAS) {
      const [id, corto, largo] = AYUDAS[k], b = $(id), activa = eligiendo === k, n = y[k]; b.lastElementChild.textContent = n; b.classList.toggle('vacia', !n && !activa); b.classList.toggle('activa', activa);
      b.setAttribute('aria-label', largo + ': ' + (activa ? 'cancelar' : 'te quedan ' + n)); b.children[1].textContent = activa ? 'Cancelar' : corto;
      if (nueva === k) { b.classList.remove('nueva'); void b.offsetWidth; b.classList.add('nueva'); }
    }
    campo.classList.toggle('eligiendo', !!eligiendo);
  }
  function dejaDeElegir() { eligiendo = ''; senalada = null; pintaAyudas(); }
  function pulsaAyuda(k) {
    if (parado || partida.fin || !partida.ayudas || partida.sacudida) return;
    if (eligiendo) { const era = eligiendo; dejaDeElegir(); if (era === k) return $('aviso').classList.remove('ver'); }
    if (!partida.ayudas[k]) {
      const c = Motor.CADA[k]; return aviso('Ganas ' + AYUDAS[k][3] + (c ? ` cada ${enMiles(c)} puntos. Te faltan ${enMiles(c - partida.puntos % c)}` : '') + '.', 3200);
    }
    if (!partida.frutas.length) return aviso('La caja aún está vacía.');
    if (AYUDAS[k][5]) { eligiendo = k; pendiente = false; apuntando = false; pintaAyudas(); return aviso(AYUDAS[k][5], 2600, true); }
    if (k === 'pequenas' && !partida.quitarPequenas()) return aviso('Ahora no hay cerezas ni arándanos: la guardas para luego.', 2600);
    if (k === 'agitar') { partida.agitar(); pendiente = false; }
    pintaAyudas(); guardar();
  }
  const enMiles = n => String(n).replace(/\B(?=(\d{3})+$)/g, '.');
  function tocada(ev) {                   // la fruta que está bajo el dedo, con un poco de margen para las pequeñas
    const r = campo.getBoundingClientRect(), x = (ev.clientX - r.left) / escala - BORDE, y = (ev.clientY - r.top) / escala; let a = null, d = 12;
    for (const f of partida.frutas) { const q = Math.hypot(f.cuerpo.position.x - x, f.cuerpo.position.y - y) - f.r; if (q < d) { d = q; a = f; } } return a && eligiendo === 'mejorar' && a.nivel === ULTIMA ? null : a;      // la sandía ya no sube más
  }

  function sigueLaPista() { const s = PUZLES[nPuzle].sol; return tiros.every((x, i) => Math.abs(x - s[i]) < 12); }
  function botonesPuzle() {
    if (modo !== 'puzle') return; const t = PUZLES[nPuzle].sol.length * 2;
    $('bPista').textContent = `Pista ${vistas}/${t}`; $('bDeshacer').disabled = !partida.pasados.length;
  }
  function deshacer() {
    clearTimeout(relojFinal); if (!partida.deshacer()) return;
    tiros.pop(); pendiente = false; $('final').hidden = true; motas = []; letreros = []; destellos = []; marcador();
  }

  /* ---------- partida ---------- */
  function avisar(tipo, d) {
    if (tipo === 'suelta' || tipo === 'funde') ultimaVez = T;
    if (tipo === 'suelta') { Sonido.tocar('suelta'); tiros.push(Math.round(d.ax)); marcador(); guardar(); }
    else if (tipo === 'choca') {
      const { a, b, nx, ny, golpe: g } = d; if (g > 2) Sonido.tocar('toca', a.nivel, g);
      aplasta(a, nx, ny, g * .36); if (b) aplasta(b, -nx, -ny, g * .3 * Math.min(1.2, a.r / b.r));
      if (g > 7) { pon(a, 'golpe', .35); if (b) pon(b, 'golpe', .45); }
      if (g > 10) chispas(a.cuerpo.position.x - nx * a.r, a.cuerpo.position.y - ny * a.r, 4, 5, [Dibujos.COLORES[a.nivel], '#ffffff'], .7);
    }
    else if (tipo === 'funde') {
      cadena = T - ultimaFusion < 1.1 ? cadena + 1 : 1; ultimaFusion = T;
      Sonido.tocar('funde', d.nivel, cadena); vibra(d.nivel < 5 ? 10 : 14 + d.nivel * 4); pon(d.fruta, 'feliz', 1.1);
      if (!calma) { d.fruta.pv = 7.5; for (const a of partida.frutas) if (a !== d.fruta) { const dx = a.cuerpo.position.x - d.x, dy = a.cuerpo.position.y - d.y, q = Math.hypot(dx, dy) || 1; if (q < a.r + FRUTAS[d.nivel].r + 30) aplasta(a, dx / q, dy / q, 3.4); } }
      if (cadena > 1) letreros = letreros.filter(l => !l.cad), letreros.push({ x: ANCHO / 2, y: 172, txt: '¡CADENA ×' + cadena + '!', t: 0, tam: Math.min(26, 15 + cadena * 2), largo: 1.1, cad: true });
      for (const a of partida.frutas) if (a !== d.fruta && Math.hypot(a.cuerpo.position.x - d.x, a.cuerpo.position.y - d.y) < a.r + FRUTAS[d.nivel].r + 26) pon(a, 'contenta', .9);
      const r = FRUTAS[d.nivel].r, col = Dibujos.COLORES[d.nivel];
      destellos.push({ x: d.x, y: d.y, r, col, t: 0 });
      chispas(d.x, d.y, r * .7, 6 + d.nivel * 2, [col, Dibujos.COLORES[d.nivel - 1], '#ffffff'], 1 + d.nivel * .16);
      letreros.push({ x: d.x, y: d.y, txt: '+' + d.gana, t: 0, tam: 12 + d.nivel * 1.2 });
      if (d.nivel >= 7) temblor = Math.max(temblor, d.nivel - 5);
      marcador(true);
    } else if (tipo === 'macedonia') {
      Sonido.tocar('macedonia'); vibra([60, 40, 60, 40, 160]); for (const a of partida.frutas) pon(a, 'feliz', 3);
      for (let i = 0; i < 4; i++) destellos.push({ x: d.x, y: d.y, r: 90 + i * 90, col: ['#ffffff', '#ffd23f', '#ff5da2', '#4cc3ff'][i], t: -i * .09 });
      chispas(d.x, d.y, d.r, 110, ['#ff5da2', '#ffd23f', '#4cc3ff', '#5fd08a', '#a56bff', '#ff8a3d'], 4.4);
      letreros.push({ x: ANCHO / 2, y: 260, txt: '¡MACEDONIA!', t: -.1, tam: 32, largo: 2.2 }, { x: ANCHO / 2, y: 312, txt: '+' + d.gana, t: -.1, tam: 28, largo: 2.2 });
      temblor = 9; marcador(true); papelillos(5);
    } else if (tipo === 'ayuda') {
      Sonido.tocar('premio'); vibra([20, 30, 20]); pintaAyudas(d.cual);
      letreros.push({ x: ANCHO / 2, y: 214 + 34 * letreros.filter(l => l.ayuda).length, txt: AYUDAS[d.cual][4], t: 0, tam: 19, largo: 1.6, ayuda: true });
    } else if (tipo === 'bomba') {
      const a = d.fruta, col = Dibujos.COLORES[a.nivel]; Sonido.tocar('bomba'); vibra(45); temblor = 6; ultimaVez = T;
      for (let i = 0; i < 2; i++) destellos.push({ x: d.x, y: d.y, r: a.r * (1 + i * .35), col: ['#ffc933', col][i], t: -i * .06 });
      chispas(d.x, d.y, a.r * .6, 22 + a.nivel * 3, [col, '#ffc933', '#ffffff', '#ff8a1c'], 2.1);
      for (const f of partida.frutas) if (Math.hypot(f.cuerpo.position.x - d.x, f.cuerpo.position.y - d.y) < f.r + a.r + 40) { pon(f, 'sorpresa', .8); aplasta(f, f.cuerpo.position.x - d.x, f.cuerpo.position.y - d.y, 4); }
    } else if (tipo === 'pequenas') {
      Sonido.tocar('pequenas'); vibra([15, 25, 15, 25, 15]); ultimaVez = T;
      for (const a of d.frutas) { const { x, y } = a.cuerpo.position; destellos.push({ x, y, r: a.r, col: Dibujos.COLORES[a.nivel], t: 0 }); chispas(x, y, a.r * .5, 7, [Dibujos.COLORES[a.nivel], '#ffffff'], 1); }
    } else if (tipo === 'mejorar') {
      const n = d.fruta; Sonido.tocar('mejorar', n.nivel); vibra(30); pon(n, 'feliz', 1.3); if (!calma) n.pv = 9; ultimaVez = T;
      destellos.push({ x: d.x, y: d.y, r: n.rFinal, col: '#ffc933', t: 0 }); chispas(d.x, d.y, n.rFinal * .7, 16 + n.nivel * 2, ['#ffc933', '#ffffff', Dibujos.COLORES[n.nivel]], 1.6);
    } else if (tipo === 'agitar') { Sonido.tocar('agitar'); vibra([50, 60, 50, 60, 50, 60, 50]); ultimaVez = T; }
    else if (tipo === 'fin') acabar();
    else if (tipo === 'ganado') ganado(); else if (tipo === 'fallado') fallado(d.pasada);
  }
  let alCompartir = '', dibujada = 0, dibujoCara = 'triste';
  function cartel(o) {
    pendiente = false; dedo = null; apuntando = false;
    $('fTitulo').textContent = o.titulo; $('fMayor').textContent = o.texto; $('fPuntos').textContent = o.puntos === undefined ? '' : o.puntos; $('fPuntos').hidden = o.puntos === undefined;
    $('fRecord').textContent = o.pie || ''; $('fRecord').hidden = !o.pie; $('fRecord').classList.toggle('bien', !!o.bien);
    $('final').classList.toggle('contabla', !!o.tabla); $('tabla').hidden = !o.tabla; $('tNota').hidden = true;
    $('bOtra').textContent = o.boton; $('bOtra').onclick = o.hacer; $('bCompartir').hidden = !o.compartir; alCompartir = o.compartir || '';
    $('bMas').textContent = o.mas || 'Menú'; $('bMas').onclick = o.hacerMas || (() => verMenu());
    relojFinal = setTimeout(() => { $('final').hidden = false; dibujada = o.fruta; dibujoCara = o.cara; pintaSuelto($('fFruta'), dibujada, .8, dibujoCara); if (o.tabla) pintaFinal(); $('bOtra').focus({ preventScroll: true }); }, o.tarda || 1300);
  }
  function acabar() {
    guardar(); vibra([80, 60, 120]);
    const p = partida.puntos, nuevo = p > recordAntes, reto = modo === 'reto';
    const m = Math.max(partida.mayor, ...partida.frutas.map(a => a.nivel)), v = partida.macedonias;
    if (!reto) { apunte = apunta(partida); marcador(); sincroniza(); } const puesto = mejores.indexOf(apunte) + 1;
    Sonido.tocar(nuevo ? 'record' : puesto ? 'premio' : 'fin'); if (nuevo) papelillos(5);
    const macedonias = v === 1 ? 'una Macedonia' : v + ' Macedonias', logro = v ? '¡Has preparado ' + macedonias + '!' : 'Tu fruta más grande: ' + FRUTAS[m].nombre.toLowerCase();
    cartel({
      titulo: reto ? 'Reto del ' + enLetra(fecha) : 'Fin de la partida', texto: logro, puntos: p, fruta: v ? ULTIMA : m, cara: nuevo || v || puesto ? 'feliz' : 'triste',
      tabla: !reto, bien: nuevo || puesto,
      pie: nuevo ? (reto ? '¡Tu mejor marca de hoy!' : '¡Nuevo récord!') : puesto ? '¡Entras en el puesto ' + puesto + '!' : (reto ? 'Tu mejor de hoy: ' : 'Récord: ') + enMiles(record), boton: 'Jugar otra vez', hacer: () => nueva(),
      compartir: (reto ? `🍉 Macedonia · Reto del ${enCifra(fecha)}\n${p} puntos. ` : `🍉 Macedonia\nHe hecho ${p} puntos. `) + (v ? '¡He preparado ' + macedonias + '! ' : 'Mi fruta más grande: ' + FRUTAS[m].nombre.toLowerCase() + '. ') + '¿Me superas?'
    });
  }
  function ganado() {
    vibra([40, 40, 90]);
    const h = hechos(), n = nPuzle + 1; h.add(n); guarda.pon('puzles', [...h].sort((a, b) => a - b).join());
    const sigue = PUZLES.findIndex((z, i) => i > nPuzle && !h.has(i + 1)), otro = sigue >= 0 ? sigue : PUZLES.findIndex((z, i) => !h.has(i + 1));
    Sonido.tocar('record'); papelillos(4);
    cartel({ titulo: `¡Puzle ${n} resuelto!`, texto: otro < 0 ? '¡Has resuelto todos los puzles!' : vistas ? 'Pistas usadas: ' + vistas : 'Sin una sola pista', fruta: Math.min(ULTIMA, partida.puzle.meta), cara: 'feliz', tarda: 900,
      boton: otro < 0 ? 'Ver los puzles' : 'Siguiente puzle', hacer: () => otro < 0 ? verMenu(true) : abrirPuzle(otro),
      compartir: `🍍 Macedonia\nHe resuelto el puzle ${n}${vistas ? '' : ' sin pistas'}. ¿Y tú?` });
  }
  function fallado(pasada) {
    Sonido.tocar('fin'); const q = partida.puzle.meta > ULTIMA ? 'Aún no hay Macedonia' : 'Aún falta: ' + FRUTAS[partida.puzle.meta].nombre.toLowerCase();
    cartel({ titulo: 'Esta vez no', texto: pasada ? 'Una fruta ha quedado entera por encima de la línea.' : 'Se acabaron las frutas. ' + q + '.', fruta: Math.min(ULTIMA, partida.puzle.meta), cara: 'triste', tarda: 1000,
      boton: 'Deshacer la última', hacer: deshacer, mas: 'Empezar de nuevo', hacerMas: () => nueva() });
  }
  function marcador(salta) {
    const p = $('puntos'); p.textContent = partida.puntos;
    if (modo === 'puzle') $('record').textContent = partida.cola.length;
    else {
      if (partida.puntos > record) { record = partida.puntos; if (modo === 'reto') guarda.pon('reto', fecha + ' ' + record); else guarda.pon('record', record); }
      $('record').textContent = record;
      if (recordAntes && partida.puntos > recordAntes && !superado) {      // justo ahora se bate la marca
        superado = true; Sonido.tocar('record'); vibra([30, 40, 90]); papelillos(3);
        letreros.push({ x: ANCHO / 2, y: 147, txt: modo === 'reto' ? '¡TU MEJOR HOY!' : '¡NUEVO RÉCORD!', t: 0, tam: 24, largo: 2 });
      }
    }
    const f = $('record').parentElement, de = modo === 'libre' && !superado && mejores.length ? mejores[0].n : ''; f.classList.toggle('batido', modo !== 'puzle' && superado);
    if (modo !== 'puzle') $('tRecord').textContent = superado ? '¡Récord!' : modo === 'reto' ? 'Mejor de hoy' : 'Récord'; $('deQuien').textContent = de; $('deQuien').hidden = !de; f.classList.toggle('firmado', !!de);
    if (salta) { p.classList.remove('salta'); void p.offsetWidth; p.classList.add('salta'); }
    pintaSiguiente(); botonesPuzle();
  }

  /* ---------- medidas ---------- */
  let nitidez = 3, lentos = 0, vistos = 0;          // si el móvil va justo, se baja la nitidez, nunca la física
  const dpr = () => Math.min(nitidez, window.devicePixelRatio || 1);
  function vigilaRitmo(dt) {
    vistos++; if (dt > .024) lentos++;
    if (vistos < 45) return;
    if (lentos > 25 && dpr() > 1) { nitidez = Math.max(1, dpr() - .75); medir(); }
    vistos = lentos = 0;
  }
  let pantalla = '';
  function medir() {
    const h = $('hueco'), e = Math.min(h.clientWidth / VAN, h.clientHeight / VAL);
    if (!(e > 0)) return;
    escala = e;
    campo.style.width = VAN * e + 'px'; campo.style.height = VAL * e + 'px';
    campo.width = Math.round(VAN * e * dpr()); campo.height = Math.round(VAL * e * dpr());
    Dibujos.preparar(campo.width / VAN);
    if (innerWidth + 'x' + innerHeight !== pantalla) { pantalla = innerWidth + 'x' + innerHeight; Dibujos.paisaje($('paisaje'), innerWidth, innerHeight); }
    pintaSiguiente(); pintaEscala();
    if (!$('final').hidden) pintaSuelto($('fFruta'), dibujada, .8, dibujoCara);
  }
  function lienzo(cv) {
    const w = cv.clientWidth, h = cv.clientHeight, k = dpr();
    cv.width = Math.round(w * k); cv.height = Math.round(h * k);
    const x = cv.getContext('2d'); x.setTransform(k, 0, 0, k, 0, 0); return { x, w, h };
  }
  function pintaSuelto(cv, nivel, ocupa, gesto = 'contenta') {
    const { x, w, h } = lienzo(cv), r = Math.min(w, h) / 2 * ocupa; if (w) { Dibujos.fruta(x, nivel, w / 2, h / 2, r, 0); Dibujos.ponCara(x, nivel, w / 2, h / 2, r, 0, gesto); }
  }
  function pintaSiguiente() {           // la que viene, grande; la de después, más pequeña
    const { x, w, h } = lienzo($('sig')), s = partida.siguientes; if (!w) return;
    $('sig').setAttribute('aria-label', s.length ? 'Siguientes: ' + s.map(n => FRUTAS[n].nombre.toLowerCase()).join(' y ') : 'No quedan más frutas');
    s.forEach((n, i) => { const r = (h / 2 - 1.5) * (.6 + .08 * n) * (i ? .8 : 1); x.globalAlpha = i ? .85 : 1; Dibujos.fruta(x, n, w * (i ? .72 : .27), h / 2 + 1, r, 0); Dibujos.ponCara(x, n, w * (i ? .72 : .27), h / 2 + 1, r, 0, Dibujos.CARACTER[n]); });
    if (modo === 'puzle') { const m = lienzo($('meta')), z = partida.puzle.meta; if (m.w) { const r = m.h / 2 * .82; $('meta').setAttribute('aria-label', z > ULTIMA ? 'Meta: juntar dos sandías' : 'Meta: ' + FRUTAS[z].nombre);
      m.x.textBaseline = 'middle'; m.x.fillStyle = '#2b2a5c'; m.x.font = '800 15px Nunito, system-ui, sans-serif';
      if (z > ULTIMA) { Dibujos.fruta(m.x, ULTIMA, r + 1, m.h / 2, r, 0); m.x.fillText('+', 2 * r + 5, m.h / 2 + 1); Dibujos.fruta(m.x, ULTIMA, 3 * r + 18, m.h / 2, r, 0); }
      else { Dibujos.fruta(m.x, z, r + 1, m.h / 2 + 2, r, 0); Dibujos.ponCara(m.x, z, r + 1, m.h / 2 + 2, r, 0, 'contenta'); const t = z === 8 ? 'Dragón' : FRUTAS[z].nombre.split(' ')[0], cabe = m.w - 2 * r - 7; m.x.font = `800 ${Math.min(15, 15 * cabe / m.x.measureText(t).width)}px Nunito, system-ui, sans-serif`; m.x.fillText(t, 2 * r + 6, m.h / 2 + 2); } } }
  }
  function pintaEscala() {
    const { x, w, h } = lienzo($('escala')); if (!w) return;
    const e = Math.min(w / 292, h / 33), rs = FRUTAS.map((a, i) => (6.5 + i * .85) * e), hueco = (w - rs.reduce((s, r) => s + 2 * r, 0)) / (FRUTAS.length + 1);
    let px = hueco; rs.forEach((r, i) => { Dibujos.fruta(x, i, px + r, h / 2, r, 0); Dibujos.ponCara(x, i, px + r, h / 2, r, 0, Dibujos.CARACTER[i]); px += 2 * r + hueco; });
  }

  /* ---------- efectos ---------- */
  function chispas(x, y, r, n, cols, fuerza) {
    if (calma) n = Math.min(n, 6);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, v = (40 + Math.random() * 90) * fuerza;
      motas.push({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, t: 0, vida: .45 + Math.random() * .45, col: cols[i % cols.length], s: 2.5 + Math.random() * 3.5 });
    }
    if (motas.length > 260) motas.splice(0, motas.length - 260);
  }
  function mueveEfectos(dt) {
    for (const m of motas) { m.t += dt; m.x += m.vx * dt; m.y += m.vy * dt; m.vy += 260 * dt; m.vx *= 1 - 1.6 * dt; }
    motas = motas.filter(m => m.t < m.vida);
    for (const l of letreros) l.t += dt; letreros = letreros.filter(l => l.t < (l.largo || .85));
    for (const d of destellos) d.t += dt; destellos = destellos.filter(d => d.t < .4);
    temblor = Math.max(0, temblor - dt * 18);
  }

  // papelillos por toda la pantalla: récord y «¡Macedonia!»
  let trozos = [], hastaPap = 0, antesPap = 0;
  function papelillos(seg) {
    if (calma) return; const cv = $('papelillos'); cv.hidden = false; cv.width = innerWidth; cv.height = innerHeight;
    trozos = Array.from({ length: 130 }, (_, i) => ({ x: Math.random() * innerWidth, y: -20 - Math.random() * innerHeight * 1.2, v: 130 + Math.random() * 150, a: Math.random() * 6, g: 2 + Math.random() * 5, s: 6 + Math.random() * 6, col: Dibujos.COLORES[i % 11] }));
    const ya = hastaPap > performance.now(); hastaPap = performance.now() + seg * 1000; antesPap = performance.now(); if (!ya) requestAnimationFrame(lluvia);
  }
  function lluvia() {
    const t = performance.now(), dt = Math.min(.05, (t - antesPap) / 1000), cv = $('papelillos'), x = cv.getContext('2d'); antesPap = t; x.clearRect(0, 0, cv.width, cv.height);
    if (t > hastaPap) { cv.hidden = true; hastaPap = 0; return; }
    x.globalAlpha = Math.min(1, (hastaPap - t) / 600);
    for (const p of trozos) { p.y += p.v * dt; p.a += p.g * dt; x.fillStyle = p.col; x.fillRect(p.x + Math.sin(p.a) * 14, p.y, p.s, Math.max(1, p.s * Math.abs(Math.cos(p.a)))); }
    requestAnimationFrame(lluvia);
  }

  /* ---------- dibujo ---------- */
  function caida(x, r) {     // primera cosa que encontraría la fruta al caer recto
    let y = ALTO - r;
    for (const a of partida.frutas) {
      const p = a.cuerpo.position, dx = Math.abs(p.x - x), s = a.r + r;
      if (dx < s) y = Math.min(y, p.y - Math.sqrt(s * s - dx * dx));
    }
    return y;
  }
  function marcas() {                  // dónde soltar cada fruta, según las pistas ya vistas
    const s = PUZLES[nPuzle].sol, toca = tiros.length, bien = sigueLaPista();
    for (let i = 0; i < Math.floor(vistas / 2); i++) {
      const x = s[i], y = LINEA + 14, viva = i === toca && bien; if (i < toca) continue;
      c.globalAlpha = viva ? 1 : .5; c.fillStyle = viva ? '#e8590c' : '#7a3fd0';
      c.beginPath(); c.moveTo(x, y + 26); c.lineTo(x - 9, y + 12); c.lineTo(x + 9, y + 12); c.fill(); c.beginPath(); c.arc(x, y + 4, 12, 0, 7); c.fill();
      c.fillStyle = '#fff'; c.font = '900 16px Nunito, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(i + 1, x, y + 5);
    }
    c.globalAlpha = 1;
  }
  function pintar(alfa, ahora) {
    const k = campo.width / VAN;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, campo.width, campo.height);
    c.setTransform(k, 0, 0, k, BORDE * k, 0);
    Dibujos.fondo(c, ANCHO, ALTO, LINEA, BORDE);
    c.save(); c.beginPath(); c.rect(0, 0, ANCHO, ALTO); c.clip();
    if (temblor > 0 && !calma) c.translate((Math.random() - .5) * temblor, (Math.random() - .5) * temblor);
    else if (partida.sacudida && !calma) c.translate(Math.sin((AJUSTES.agita - partida.sacudida) / 6.1) * 5, 0);
    // línea roja
    const pel = partida.fin ? 1 : partida.peligro || 0, avisa = !pel && partida.asoma;
    c.setLineDash([12, 8]); c.lineWidth = pel ? 4 : 3; c.lineCap = 'round';
    c.strokeStyle = (pel && Math.floor(ahora / 130) % 2) || (avisa && Math.floor(ahora / 420) % 2) ? '#ff9aa8' : '#e5173c';
    c.beginPath(); c.moveTo(4, LINEA); c.lineTo(ANCHO - 4, LINEA); c.stroke(); c.setLineDash([]);
    // fruta en la mano y guía
    if (modo === 'puzle' && vistas > 1) marcas();
    if (!partida.fin && partida.actual !== null && (!partida.puzle || partida.quieta)) {
      const n = partida.actual, r = FRUTAS[n].r, x = partida.limitar(mira), sy = partida.salida(x, n);
      const g = partida.espera ? Math.max(0, 1 - partida.espera / AJUSTES.pausa) : 1;
      if (apuntando) {
        const y = caida(x, r);
        c.strokeStyle = 'rgba(43,42,92,.45)'; c.lineWidth = 3; c.setLineDash([1, 11]); c.lineDashOffset = -(ahora / 40) % 12;
        c.beginPath(); c.moveTo(x, sy + r + 6); c.lineTo(x, y + r); c.stroke(); c.setLineDash([]); c.lineDashOffset = 0;
      }
      if (g > .15) { const q = r * (g < 1 ? .3 + .7 * g : 1); Dibujos.fruta(c, n, x, sy, q, 0); Dibujos.ponCara(c, n, x, sy, q, 0, partida.peligro > .2 || partida.asoma ? 'miedo' : (ahora + 700) % 3300 < 140 ? 'parpadeo' : Dibujos.CARACTER[n], 0, 60); }
    }
    // frutas
    for (const a of partida.frutas) {
      const p = a.cuerpo.position, x = a.ax + (p.x - a.ax) * alfa, y = a.ay + (p.y - a.ay) * alfa;
      const giro = a.aa + (a.cuerpo.angle - a.aa) * alfa, ge = gestoDe(a);
      const def = a.ap || a.ps; if (def) { c.save(); deforma(a, x, y); }
      Dibujos.fruta(c, a.nivel, x, y, a.r, giro);
      Dibujos.ponCara(c, a.nivel, x, y, a.r, giro, ge, ...(ge === 'miedo' ? [0, -90] : ge === 'triste' ? [0, 40] : [partida.limitar(mira) - x, SALIDA - y]));
      if (def) c.restore();
      if (a.encima > AJUSTES.aguante * .25 || (partida.fin && a.encima)) {
        c.strokeStyle = Math.floor(ahora / 130) % 2 ? '#ffffff' : '#e5173c'; c.lineWidth = 4;
        c.beginPath(); c.arc(x, y, a.r - 1, 0, 7); c.stroke();
      }
    }
    if (eligiendo) for (const a of partida.frutas) {         // dianas: a qué fruta va la ayuda
      if (eligiendo === 'mejorar' && a.nivel === ULTIMA) continue; const p = a.cuerpo.position, e = a === senalada; c.strokeStyle = e ? (eligiendo === 'bomba' ? '#e5173c' : '#2563d9') : 'rgba(255,255,255,.9)'; c.lineWidth = e ? 6 : 3; c.setLineDash(e ? [] : [6, 8]); c.lineDashOffset = -(ahora / 45) % 14;
      c.beginPath(); c.arc(p.x, p.y, Math.max(4, a.r - 2), 0, 7); c.stroke(); c.setLineDash([]); c.lineDashOffset = 0;
    }
    // destellos, chispas y puntos
    for (const d of destellos) if (d.t > 0) {
      const q = d.t / .4; c.globalAlpha = 1 - q; c.strokeStyle = d.col; c.lineWidth = 9 * (1 - q) + 1;
      c.beginPath(); c.arc(d.x, d.y, d.r * (.8 + q * .55), 0, 7); c.stroke();
    }
    for (const m of motas) { c.globalAlpha = 1 - m.t / m.vida; c.fillStyle = m.col; c.fillRect(m.x - m.s / 2, m.y - m.s / 2, m.s, m.s); }
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    for (const l of letreros) if (l.t > 0) {
      const q = l.t / (l.largo || .85), e = Math.min(1, l.t / .1);
      c.globalAlpha = q > .6 ? (1 - q) / .4 : 1; c.font = `${l.tam * (.5 + .5 * e)}px "Press Start 2P", ui-rounded, system-ui, sans-serif`;
      c.lineWidth = 6; c.strokeStyle = '#fff'; c.fillStyle = l.largo ? '#e0307a' : '#2b2a5c';
      if (l.cad) c.fillStyle = '#7a3fd0'; const w = c.measureText(l.txt).width / 2 + 5, x = Math.max(w, Math.min(ANCHO - w, l.x)), y = l.y - q * (l.largo ? 10 : 34);
      const txt = l.txt.replace('É', 'E'); c.strokeText(txt, x, y);
      if (txt !== l.txt) {                 // la «É» de esta letra sale aplastada: se pone una E entera y la tilde aparte
        const u = l.tam * (.5 + .5 * e) / 8, X = x - c.measureText(txt).width / 2 + c.measureText(txt.slice(0, l.txt.indexOf('É'))).width, col = c.fillStyle, Y = y - 4 * u;
        c.fillStyle = '#fff'; c.fillRect(X + 2 * u - 3, Y - 3 * u - 3, 4 * u + 6, 2 * u + 6); c.fillStyle = col; c.fillRect(X + 4 * u, Y - 3 * u, 2 * u, u); c.fillRect(X + 2 * u, Y - 2 * u, 3 * u, u);
      }
      c.fillText(txt, x, y);
    }
    c.globalAlpha = 1; c.restore();
  }

  let ultimo = null;
  function cuadro(ahora) {
    requestAnimationFrame(cuadro);
    const dt = ultimo === null ? 0 : Math.min(.1, Math.max(0, (ahora - ultimo) / 1000)); ultimo = ahora;
    if (parado) { reloj.parar(); return; }
    if (eligiendo) { reloj.parar(); T += dt; mueveGelatina(dt); mueveEfectos(dt); return pintar(1, ahora); }      // mientras se elige, la caja espera
    const alfa = reloj.avanza(ahora, () => {
      if (pendiente && partida.listo()) { pendiente = false; partida.soltar(mira); }
      partida.paso();
    });
    if ((partida.peligro || 0) > .2 && !partida.fin && T > latido) { latido = T + .62; Sonido.tocar('latido'); vibra(18); }
    T += dt; mueveGelatina(dt); miraApretones(); vigilaRitmo(dt); mueveEfectos(dt); pintar(partida.fin ? 1 : alfa, ahora);
  }

  /* ---------- dedo, ratón y teclado ---------- */
  const enCampo = ev => (ev.clientX - campo.getBoundingClientRect().left) / escala - BORDE;
  const zona = $('hueco');
  zona.addEventListener('pointerdown', ev => {
    if (partida.fin || parado || dedo !== null || (ev.pointerType === 'mouse' && ev.button)) return;
    if (eligiendo) { dedo = ev.pointerId; senalada = tocada(ev); ev.preventDefault(); return; }
    dedo = ev.pointerId; try { zona.setPointerCapture(dedo); } catch (e) { }
    apuntando = true; mira = partida.limitar(enCampo(ev)); ev.preventDefault();
  });
  zona.addEventListener('pointermove', ev => {
    if (partida.fin || parado) return;
    if (eligiendo) { senalada = tocada(ev); return; }
    if (ev.pointerId === dedo || (dedo === null && ev.pointerType === 'mouse')) { apuntando = true; mira = partida.limitar(enCampo(ev)); }
  });
  zona.addEventListener('pointerup', ev => {
    if (ev.pointerId !== dedo) return;
    dedo = null; if (partida.fin || parado) return;
    if (eligiendo) { const a = tocada(ev); senalada = null; if (a && partida[eligiendo](a)) { dejaDeElegir(); $('aviso').classList.remove('ver'); marcador(); guardar(); } return; }
    mira = partida.limitar(enCampo(ev)); pendiente = !partida.puzle || partida.listo();       // si aún dura la pausa, cae en cuanto termine
    if (ev.pointerType !== 'mouse') apuntando = false;
  });
  zona.addEventListener('pointercancel', ev => { if (ev.pointerId === dedo) { dedo = null; apuntando = false; } });
  zona.addEventListener('pointerleave', ev => { if (ev.pointerType === 'mouse' && dedo === null) apuntando = false; });
  addEventListener('keydown', ev => {
    if (eligiendo && ev.key === 'Escape') return dejaDeElegir();
    if (parado || eligiendo || partida.fin || ev.target.closest('button')) return;
    if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') { apuntando = true; mira = partida.limitar(partida.limitar(mira) + (ev.key === 'ArrowLeft' ? -10 : 10)); ev.preventDefault(); }
    else if (ev.key === ' ' || ev.key === 'ArrowDown') { if (!ev.repeat) pendiente = !partida.puzle || partida.listo(); ev.preventDefault(); }
  });
  // la página no se desplaza ni se amplía (iPhone no respeta el «viewport», así que se corta aquí)
  document.addEventListener('touchmove', ev => { if (!ev.target.closest('.cartel') || ev.touches.length > 1) ev.preventDefault(); }, { passive: false });
  for (const g of ['gesturestart', 'gesturechange', 'dblclick', 'contextmenu']) document.addEventListener(g, ev => { if (!ev.target.closest || !ev.target.closest('input')) ev.preventDefault(); }, { passive: false });
  for (const g of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(g, () => Sonido.despertar(), { capture: true });

  /* ---------- botones ---------- */
  function pintaSonido() {
    const b = $('bSonido'); b.setAttribute('aria-pressed', Sonido.mudo); b.setAttribute('aria-label', Sonido.mudo ? 'Poner el sonido' : 'Quitar el sonido');
  }
  Sonido.mudo = guarda.lee('mudo', '0') === '1'; pintaSonido();
  $('bSonido').onclick = () => { Sonido.mudo = !Sonido.mudo; guarda.pon('mudo', Sonido.mudo ? '1' : '0'); pintaSonido(); if (!Sonido.mudo) Sonido.tocar('funde', 2); };
  $('bNueva').onclick = () => {
    if (partida.fin || partida.puzle || !partida.fusiones) return nueva();
    $('pTexto').textContent = modo === 'libre' ? 'La partida en marcha acaba aquí. Sus puntos cuentan para las 5 mejores.' : 'Se perderá la partida en marcha.';
    parado = true; $('pregunta').hidden = false; $('bNo').focus({ preventScroll: true });
  };
  $('bSi').onclick = () => nueva();
  $('bNo').onclick = () => { $('pregunta').hidden = true; parado = false; };
  $('bMenu').onclick = () => verMenu();
  $('bSeguir').onclick = () => { $('menu').hidden = true; parado = false; };
  $('bLibre').onclick = () => sigue('libre'); $('bReto').onclick = () => sigue('reto');
  function sigue(m) { if (modo === m && !partida.fin && !(m === 'reto' && fecha !== hoy())) { $('menu').hidden = true; parado = false; } else empezar(m, undefined, true); }
  $('bPuzles').onclick = () => verMenu(true); $('bVolver').onclick = $('bVolver2').onclick = () => verMenu(); $('bMejores').onclick = verMejores;
  $('bTodos').onclick = () => { pestana = 'todos'; pintaPestana(); }; $('bAqui').onclick = () => { pestana = 'aqui'; pintaPestana(); }; addEventListener('online', sincroniza);
  for (const k in AYUDAS) $(AYUDAS[k][0]).onclick = () => pulsaAyuda(k);
  $('bPista').onclick = pista; $('bDeshacer').onclick = deshacer;
  let quita = 0;
  function aviso(t, ms = 2200, arriba) { const a = $('aviso'); a.textContent = t; a.style.top = arriba ? campo.getBoundingClientRect().top + 8 + 'px' : ''; a.style.bottom = arriba ? 'auto' : ''; a.classList.add('ver'); clearTimeout(quita); quita = setTimeout(() => a.classList.remove('ver'), ms); }
  $('bCompartir').onclick = async () => {
    const url = /^https?:/.test(location.protocol) ? location.origin + location.pathname.replace(/index\.html$/, '') + (modo === 'reto' ? '#reto' : modo === 'puzle' ? '#puzle=' + (nPuzle + 1) : '') : '';
    const text = alCompartir;
    if (navigator.share) {
      try { await navigator.share(url ? { title: 'Macedonia', text, url } : { title: 'Macedonia', text }); return; }
      catch (e) { if (e.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText((text + '\n' + url).trim()); aviso('Texto copiado: ya puedes pegarlo'); }
    catch (e) { aviso('Este navegador no deja compartir'); }
  };

  // al salir el teclado para escribir el nombre, el cartel se queda en lo que se ve de pantalla
  if (window.visualViewport) visualViewport.addEventListener('resize', () => {
    const v = visualViewport, n = $('nombre'), s = $('final').style, teclado = n && document.activeElement === n && v.height < innerHeight - 90;
    s.top = teclado ? v.offsetTop + 'px' : ''; s.bottom = teclado ? 'auto' : ''; s.height = teclado ? v.height + 'px' : ''; if (teclado) n.scrollIntoView({ block: 'center' });
  });
  new ResizeObserver(medir).observe($('hueco'));
  document.addEventListener('visibilitychange', () => { if (document.hidden) { guardar(); Sonido.callar(); } else if (!Sonido.mudo) Sonido.despertar(); });
  // un enlace compartido lleva directo a su reto o a su puzle; si no, se abre el menú
  leeMejores(); sincroniza();
  const va = location.hash.match(/^#(reto|puzle=(\d+))$/), num = va && va[2] ? +va[2] : 0;
  if (va && va[1] === 'reto') empezar('reto', undefined, true); else if (num >= 1 && num <= PUZLES.length) abrirPuzle(num - 1); else { empezar('libre', undefined, true); verMenu(false, true); }
  addEventListener('pagehide', guardar); addEventListener('keydown', ev => { if (ev.key === 'Escape' && !$('mMejores').hidden) verMenu(); });
  if (document.fonts) document.fonts.ready.then(() => pintaSiguiente());
  requestAnimationFrame(cuadro);
  if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => { });   // para jugar sin conexión
  window.Macedonia = { get partida() { return partida; }, get modo() { return modo; }, nueva, empezar, abrirPuzle, verMenu, get mira() { return mira; }, get escala() { return escala; }, BORDE };   // para las pruebas
})();
