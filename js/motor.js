/* Macedonia · motor del juego (reglas y física, sin pantalla).
   Funciona igual en el navegador y en Node, para poder probarlo con partidas automáticas.
   Unidades: el campo mide ANCHO x ALTO «unidades»; la pantalla las escala. */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica(require('../lib/matter-fijo.js'));
  else raiz.Motor = fabrica(raiz.Matter);
})(typeof self !== 'undefined' ? self : this, function (Matter) {
  'use strict';
  const { Engine, Bodies, Body, Composite, Events } = Matter;

  const ANCHO = 400, ALTO = 600;
  const LINEA = 112;              // altura de la línea roja
  const SALIDA = 56;              // altura desde la que caen las frutas
  const PASOS_POR_SEGUNDO = 120;  // paso fijo: igual en pantallas de 60 y de 120 Hz
  const PASO_MS = 1000 / PASOS_POR_SEGUNDO;
  const seg = s => Math.round(s * PASOS_POR_SEGUNDO);

  const FRUTAS = [
    { nombre: 'Cereza', r: 15 },
    { nombre: 'Arándano', r: 21 },
    { nombre: 'Limón', r: 28 },
    { nombre: 'Uva', r: 35 },
    { nombre: 'Naranja', r: 43 },
    { nombre: 'Manzana verde', r: 53 },
    { nombre: 'Melocotón', r: 64 },
    { nombre: 'Coco', r: 76 },
    { nombre: 'Fruta del dragón', r: 89 },
    { nombre: 'Piña', r: 104 },
    { nombre: 'Sandía', r: 121 }
  ];
  const ULTIMA = FRUTAS.length - 1;
  const CAEN = 5;                 // solo caen al azar las cinco primeras
  const EXTRA_MACEDONIA = 100;     // premio por juntar dos sandías
  // Ayudas: dos se ganan por puntos y dos al crear una fruta. Como mucho se guardan 3 de cada una.
  const CADA = { bomba: 1000, pequenas: 2000 }, POR_CREAR = { 9: 'agitar', 8: 'mejorar' }, TOPE_AYUDAS = 3, PEQUENAS = 1;   // piña, fruta del dragón; hasta el arándano
  const puntosDe = nivel => nivel * (nivel + 1) / 2;   // 1, 3, 6, 10...

  const AJUSTES = {
    gravedad: 2.1,
    rebote: 0.46,           // choques entre frutas y contra el suelo (los calcula _botar, no Matter)
    reboteLado: 0.45,       // contra las paredes
    desde: 1.1,             // por debajo de esta velocidad de choque ya no bota: así la caja se queda quieta
    apoyo: 0.65,            // cuánto cede la de abajo (1 = como si flotara)
    roce: 0.06,
    roceQuieto: 0.12,
    roceAire: 0.002,
    rocePared: 0.06,
    empujon: 7,             // al juntarse dos, cuánto apartan a las vecinas
    onda: 0.2,              // al caer una fruta, cuánto sacude a las de alrededor (por unidad de golpe)
    alcance: 46,            // hasta qué distancia llega ese empujón
    salto: 2.5,             // saltito de la fruta recién hecha
    giro: 0.035,            // giro con el que cae (hacia la pared más cercana)
    impulso: 0,             // velocidad inicial al soltarla
    calmante: 0.98,         // frena el temblor de las que ya están casi quietas (1 = nada)
    agita: seg(1.3),        // lo que dura el meneo de la caja
    meneo: 6.5,             // fuerza de cada sacudida
    pausa: seg(0.5),        // entre lanzamientos
    asentar: seg(0.5),      // desde que toca algo hasta que cuenta como asentada
    aguante: seg(2),        // tiempo permitido sobre la línea
    crecer: seg(0.13),      // lo que tarda en hincharse una fruta recién fundida
    tierna: seg(0.09),      // y lo que tarda en poder juntarse con otra
    velMax: 22,             // topes de velocidad (unidades por 1/60 s)
    velSubida: 11
  };

  // La masa crece menos que el área: así una gigante no aplasta a las pequeñas que tiene debajo.
  const DENSIDAD = FRUTAS.map(f => Math.round(1e6 * Math.pow(f.r / 15, -0.7)) / 1e9);
  const largo = (x, y) => Math.sqrt(x * x + y * y);   // Math.hypot no da lo mismo en todos los navegadores

  function azar(semilla) {
    let a = semilla >>> 0;
    const sig = function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    sig.va = () => a >>> 0;      // por dónde va el sorteo, para guardar la partida
    return sig;
  }

  class Partida {
    constructor(op = {}) {
      this.azar = azar(op.semilla === undefined ? Math.floor(Math.random() * 4294967296) : op.semilla);
      this.avisar = op.avisar || function () { };
      this.n = 0;                 // pasos transcurridos
      this.puntos = 0;
      this.fin = false;
      this.espera = 0;            // pasos que faltan para poder soltar
      this.ids = 0;
      this.mayor = -1;            // fruta más grande lograda
      this.fusiones = 0;
      this.macedonias = 0;
      this.puzle = op.puzle || null;      // { caja: [[fruta, x, y, giro]...], cola: [frutas], meta: fruta }
      this.cola = this.puzle ? this.puzle.cola.slice() : [this._sorteo(), this._sorteo(), this._sorteo()];
      this.ayudas = op.ayudas && !this.puzle ? { bomba: 0, agitar: 0, pequenas: 0, mejorar: 0 } : null;   // solo en la partida libre
      this.sacudida = 0;
      this.logrado = false; this.quieta = false; this.calma = 0; this.pasados = [];
      this._mundo();
      if (this.puzle) { for (const f of this.puzle.caja) this._poner(f); this.quieta = true; }
      if (op.guardada) {
        const g = op.guardada; this.azar = azar(g.azar); this.cola = g.cola.slice(); this.puntos = g.puntos; this.fusiones = g.fusiones; this.mayor = g.mayor; this.macedonias = g.macedonias;
        for (const f of g.caja) this._poner(f);
        if (this.ayudas && g.ayudas) Object.assign(this.ayudas, g.ayudas);
      }
    }

    /* Lo necesario para seguir otro día por donde se dejó. */
    guardar() { return { azar: this.azar.va(), ayudas: this.ayudas, ...this._foto() }; }

    /* La fruta que toca soltar y las dos que vienen detrás. */
    get actual() { return this.cola.length ? this.cola[0] : null; }
    get siguientes() { return this.cola.slice(1, 3); }

    _mundo() {
      this.motor = Engine.create({ positionIterations: 12, velocityIterations: 10, constraintIterations: 1, enableSleeping: false });
      this.motor.gravity.y = AJUSTES.gravedad;
      this.frutas = [];
      const g = 200, m = { isStatic: true, friction: AJUSTES.rocePared, frictionStatic: AJUSTES.roceQuieto, restitution: 0 };
      Composite.add(this.motor.world, [
        Bodies.rectangle(ANCHO / 2, ALTO + g / 2, ANCHO + 2 * g, g, m),
        Bodies.rectangle(-g / 2, ALTO / 2 - 400, g, ALTO + 1200, m),
        Bodies.rectangle(ANCHO + g / 2, ALTO / 2 - 400, g, ALTO + 1200, m)
      ]);
      this.choques = [];
      const tocar = ev => {
        for (const p of ev.pairs) {
          const a = p.bodyA.fruta, b = p.bodyB.fruta;
          this.choques.push(a ? [a, b, p.bodyB] : [b, null, p.bodyA]);
          // las paredes no cuentan como «haber tocado»; el suelo y las demás frutas, sí
          if (a && a.tocado < 0 && (b || p.bodyB.position.y > ALTO)) this._toca(a);
          if (b && b.tocado < 0 && (a || p.bodyA.position.y > ALTO)) this._toca(b);
        }
      };
      Events.on(this.motor, 'collisionStart', tocar);
    }

    _sorteo() { return Math.floor(this.azar() * CAEN); }
    _toca(a) { a.tocado = this.n; this.avisar('toca', a); }

    _crear(nivel, x, y, r) {
      const c = Bodies.polygon(x, y, 32, r, {
        friction: AJUSTES.roce, frictionStatic: AJUSTES.roceQuieto, frictionAir: AJUSTES.roceAire,
        restitution: 0, density: DENSIDAD[nivel], slop: 0.04
      });
      const a = { id: ++this.ids, nivel, cuerpo: c, r, rFinal: FRUTAS[nivel].r, nace: this.n, tocado: -1, encima: 0,
        fundido: false, vx: 0, vy: 0, ax: x, ay: y, aa: 0 };
      c.fruta = a;
      this.frutas.push(a);
      Composite.add(this.motor.world, c);
      return a;
    }
    _quitar(a) {
      a.fundido = true;
      Composite.remove(this.motor.world, a.cuerpo);
      this.frutas.splice(this.frutas.indexOf(a), 1);
    }

    /* Mantiene el punto de caída dentro de las paredes. */
    limitar(x, nivel = this.actual || 0) {
      const r = FRUTAS[nivel].r + 1;
      return Math.max(r, Math.min(ANCHO - r, x));
    }
    /* Altura desde la que cae: la normal, o más arriba si la pila ya llega hasta ahí (para no nacer dentro de otra). */
    salida(x, nivel = this.actual || 0) {
      const r = FRUTAS[nivel].r; let y = SALIDA;
      for (let vez = 0; vez < 2; vez++) for (const a of this.frutas) {
        if (a.tocado < 0) continue;                  // la que aún va cayendo no estorba
        const p = a.cuerpo.position, dx = p.x - x, s = a.r + r + 1;
        if (dx < s && dx > -s && p.y > y - s) { const q = p.y - Math.sqrt(s * s - dx * dx); if (q < y) y = q; }
      }
      return y;
    }
    listo() { return !this.fin && this.espera === 0 && !this.sacudida && this.cola.length > 0 && (!this.puzle || (this.quieta && !this.logrado)); }

    soltar(x) {
      if (!this.listo()) return null;
      if (this.puzle) this.pasados.push(this._foto());
      const nivel = this.cola.shift(), sx = Math.round(this.limitar(x, nivel)), a = this._crear(nivel, sx, this.salida(sx, nivel), FRUTAS[nivel].r);
      if (!this.puzle) this.cola.push(this._sorteo());
      if (AJUSTES.impulso) Body.setVelocity(a.cuerpo, { x: 0, y: AJUSTES.impulso });
      if (AJUSTES.giro) Body.setAngularVelocity(a.cuerpo, a.cuerpo.position.x < ANCHO / 2 ? -AJUSTES.giro : AJUSTES.giro);
      this.quieta = false; this.calma = 0; this.soltada = this.n;
      this.espera = AJUSTES.pausa;
      this.avisar('suelta', a);
      return a;
    }

    /* Avanza un paso fijo de 1/120 s. */
    paso() {
      if (this.fin || (this.quieta && !this.logrado)) return;   // en los puzles, la caja quieta no se mueve por mucho que pienses
      this.n++;
      if (this.espera > 0) this.espera--;
      for (const a of this.frutas) {
        a.vx = a.cuerpo.velocity.x; a.vy = a.cuerpo.velocity.y;
        a.ax = a.cuerpo.position.x; a.ay = a.cuerpo.position.y; a.aa = a.cuerpo.angle;
        if (a.r < a.rFinal) {     // se hincha poco a poco y va apartando a los vecinos sin lanzarlos
          const r = Math.min(a.rFinal, a.r + (a.rFinal - a.r0) / AJUSTES.crecer);
          Body.scale(a.cuerpo, r / a.r, r / a.r);
          a.r = r;
        }
      }
      if (this.sacudida > 0) this._menear();
      this.choques.length = 0;
      Engine.update(this.motor, PASO_MS);
      this._botar();
      this._contener();
      this._fundir();
      if (this.puzle) this._vigilarPuzle(); else this._vigilarLinea();
    }

    /* ---- puzles ----
       Solo se puede soltar con la caja quieta. Al quedarse quieta se redondean las posiciones y se monta de nuevo:
       así cada lanzamiento sale de la misma caja en cualquier aparato, y se puede deshacer. */
    _estado() { return this.frutas.map(a => [a.nivel, Math.round(a.cuerpo.position.x * 100) / 100, Math.round(a.cuerpo.position.y * 100) / 100, Math.round(a.cuerpo.angle * 1000) / 1000]); }
    _foto() { return { caja: this._estado(), cola: this.cola.slice(), puntos: this.puntos, fusiones: this.fusiones, mayor: this.mayor, macedonias: this.macedonias }; }
    _poner([nivel, x, y, giro]) {
      const a = this._crear(nivel, x, y, FRUTAS[nivel].r); Body.setAngle(a.cuerpo, giro || 0); a.aa = giro || 0; a.tocado = 0; a.nace = -1e9; return a;
    }
    _vigilarPuzle() {
      let quieto = this.n - this.soltada > seg(0.4);
      if (quieto) for (const a of this.frutas) if (a.r < a.rFinal || a.cuerpo.speed > 0.06 || Math.abs(a.cuerpo.angularVelocity) > 0.004) { quieto = false; break; }
      this.calma = quieto ? this.calma + 1 : 0;
      if (this.calma < seg(0.2) && this.n - this.soltada < seg(7)) return;
      if (this.logrado) { this.fin = true; this.avisar('ganado', { puntos: this.puntos }); return; }
      const caja = this._estado();
      this._mundo(); for (const f of caja) this._poner(f);
      this.quieta = true; this.calma = 0;
      const pasada = this.frutas.some(a => a.cuerpo.position.y + a.r < LINEA);
      if (pasada || !this.cola.length) { this.fin = true; this.avisar('fallado', { pasada }); }
    }
    deshacer() {
      if (!this.pasados.length || this.logrado) return false;
      const f = this.pasados.pop();
      this.cola = f.cola; this.puntos = f.puntos; this.fusiones = f.fusiones; this.mayor = f.mayor; this.macedonias = f.macedonias;
      this._mundo(); for (const x of f.caja) this._poner(x);
      this.quieta = true; this.fin = false; this.espera = 0; this.calma = 0; return true;
    }

    /* Botes. Matter solo rebota bien contra el suelo; entre dos frutas pierde casi todo el golpe y parecen sacos.
       Aquí, en cada choque nuevo, se mira a qué velocidad venían y se les devuelve la parte que toca. */
    _botar() {
      for (const [a, b, pared] of this.choques) {
        if (a.fundido || (b && b.fundido) || (b && b.nivel === a.nivel)) continue;    // las iguales se funden, no botan
        const ca = a.cuerpo, cb = b ? b.cuerpo : null;
        let nx, ny, e = AJUSTES.rebote;
        if (b) { nx = ca.position.x - cb.position.x; ny = ca.position.y - cb.position.y; const d = largo(nx, ny) || 1; nx /= d; ny /= d; }
        else if (pared.position.y > ALTO) { nx = 0; ny = -1; }
        else { nx = pared.position.x < 0 ? 1 : -1; ny = 0; e = AJUSTES.reboteLado; }
        const golpe = -((a.vx - (b ? b.vx : 0)) * nx + (a.vy - (b ? b.vy : 0)) * ny);
        if (golpe < AJUSTES.desde) continue;
        const va = ca.velocity, vb = b ? cb.velocity : { x: 0, y: 0 };
        const falta = golpe * e - ((va.x - vb.x) * nx + (va.y - vb.y) * ny);
        if (falta > 0) {
          let ia = ca.inverseMass, ib = b ? cb.inverseMass : 0;
          if (b && b.tocado >= 0 && ny < -0.3) ib *= AJUSTES.apoyo;          // la de abajo está apoyada: cede menos
          else if (b && a.tocado >= 0 && ny > 0.3) ia *= AJUSTES.apoyo;
          const j = falta / (ia + ib);
          Body.setVelocity(ca, { x: va.x + nx * j * ia, y: va.y + ny * j * ia });
          if (b) Body.setVelocity(cb, { x: vb.x - nx * j * ib, y: vb.y - ny * j * ib });
        }
        if (golpe > 5) this._empujar(ca.position.x, ca.position.y, a.r, Math.min(18, golpe) * AJUSTES.onda, a, b);
        this.avisar('choca', { a, b, nx, ny, golpe });
      }
    }

    /* Red de seguridad: nadie atraviesa las paredes ni sale disparado. */
    _contener() {
      for (const a of this.frutas) {
        const c = a.cuerpo;
        let { x, y } = c.position, vx = c.velocity.x, vy = c.velocity.y, mover = false, frenar = false;
        const r = a.r - 0.5;
        if (x < r) { x = r; mover = true; if (vx < 0) { vx = 0; frenar = true; } }
        else if (x > ANCHO - r) { x = ANCHO - r; mover = true; if (vx > 0) { vx = 0; frenar = true; } }
        if (y > ALTO - r) { y = ALTO - r; mover = true; if (vy > 0) { vy = 0; frenar = true; } }
        if (this.sacudida && vy < 0 && y - r < LINEA - 40) { vy = 0; frenar = true; }      // al agitar, ninguna se sale por arriba
        if (vy < -AJUSTES.velSubida) { vy = -AJUSTES.velSubida; frenar = true; }
        const v = largo(vx, vy);
        if (AJUSTES.calmante < 1 && a.tocado >= 0 && v < 0.35 && Math.abs(c.angularVelocity) < 0.012) { vx *= AJUSTES.calmante; vy *= AJUSTES.calmante; frenar = true; Body.setAngularVelocity(c, c.angularVelocity * AJUSTES.calmante); }
        if (v > AJUSTES.velMax) { vx *= AJUSTES.velMax / v; vy *= AJUSTES.velMax / v; frenar = true; }
        if (mover) Body.setPosition(c, { x, y });
        if (frenar) Body.setVelocity(c, { x: vx, y: vy });
      }
    }

    /* Recién nacida: aún no se junta. Puede hacerlo justo antes de terminar de hincharse,
       porque si espera al final ya ha apartado a su igual y se pierde la cadena. */
    _tierna(a) { return a.r < a.rFinal && this.n - a.nace < AJUSTES.tierna; }

    /* Busca parejas iguales que se tocan. Cada fruta solo puede fundirse una vez. */
    _fundir() {
      const parejas = [], L = this.frutas;
      for (let i = 0; i < L.length; i++) {
        const a = L[i];
        if (this._tierna(a)) continue;
        for (let j = i + 1; j < L.length; j++) {
          const b = L[j];
          if (b.nivel !== a.nivel || this._tierna(b)) continue;
          const d = largo(a.cuerpo.position.x - b.cuerpo.position.x, a.cuerpo.position.y - b.cuerpo.position.y);
          if (d <= a.rFinal + b.rFinal + 0.8) parejas.push({ a, b, d });
        }
      }
      if (!parejas.length) return;
      parejas.sort((p, q) => p.d - q.d || p.a.id - q.a.id || p.b.id - q.b.id);
      for (const { a, b } of parejas) {
        if (a.fundido || b.fundido) continue;   // ya se fundió en este mismo paso
        this._unir(a, b);
      }
    }

    _unir(a, b) {
      const ca = a.cuerpo, cb = b.cuerpo, nivel = a.nivel + 1;
      const x = (ca.position.x + cb.position.x) / 2, y = (ca.position.y + cb.position.y) / 2;
      const v = { x: (ca.velocity.x + cb.velocity.x) / 2, y: (ca.velocity.y + cb.velocity.y) / 2 };
      this._quitar(a); this._quitar(b);
      this.fusiones++;
      if (a.nivel === ULTIMA) {
        const gana = puntosDe(ULTIMA + 1) + EXTRA_MACEDONIA;
        this._suma(gana); this.macedonias++; if (this.puzle && this.puzle.meta > ULTIMA) this.logrado = true;
        this.avisar('macedonia', { x, y, gana, r: a.r });
        return;
      }
      const n = this._crear(nivel, x, y, a.r);
      n.r0 = a.r;
      n.tocado = Math.max(0, this.n - AJUSTES.asentar);      // nace ya asentada
      v.y = Math.max(-AJUSTES.velSubida, v.y - AJUSTES.salto);
      Body.setVelocity(n.cuerpo, v);
      this._empujar(x, y, FRUTAS[nivel].r, AJUSTES.empujon, n);
      const gana = puntosDe(nivel);
      this._suma(gana); if (POR_CREAR[nivel]) this._gana(POR_CREAR[nivel]);
      if (nivel > this.mayor) this.mayor = nivel;
      if (this.puzle && nivel === this.puzle.meta) this.logrado = true;
      this.avisar('funde', { fruta: n, nivel, x, y, gana, padres: [a, b] });
    }

    /* Al juntarse dos frutas, la nueva aparta a las vecinas: más a las cercanas y a las ligeras. */
    _empujar(x, y, r, fuerza, quien, otra) {
      if (!fuerza) return;
      for (const a of this.frutas) {
        if (a === quien || a === otra || a.nivel === quien.nivel) continue;    // a su igual no la aparta: así salen cadenas
        const c = a.cuerpo, dx = c.position.x - x, dy = c.position.y - y, d = largo(dx, dy) || 1, hueco = d - r - a.r;
        if (hueco > AJUSTES.alcance) continue;
        const f = fuerza * Math.min(1, 1 - hueco / AJUSTES.alcance) * Math.min(1.5, Math.max(0.35, r / a.r));
        Body.setVelocity(c, { x: c.velocity.x + dx / d * f, y: Math.max(-AJUSTES.velSubida, c.velocity.y + dy / d * f) });
        Body.setAngularVelocity(c, c.angularVelocity + dx / d * f * 0.012);
      }
    }

    /* ---- ayudas ---- */
    _gana(cual) {
      if (!this.ayudas || this.ayudas[cual] >= TOPE_AYUDAS) return;
      this.ayudas[cual]++; this.avisar('ayuda', { cual });
    }
    _suma(gana) {
      const antes = this.puntos; this.puntos += gana;
      for (const k in CADA) for (let i = Math.floor(antes / CADA[k]); i < Math.floor(this.puntos / CADA[k]); i++) this._gana(k);
    }
    _vale(cual, a) { return !this.fin && !!this.ayudas && this.ayudas[cual] > 0 && (a === undefined || (!!a && this.frutas.includes(a))); }
    /* Bomba: quita la fruta tocada, sin sumar puntos. */
    bomba(a = null) {
      if (!this._vale('bomba', a)) return false;
      this.ayudas.bomba--; const { x, y } = a.cuerpo.position; this._quitar(a);
      this._empujar(x, y, a.r, 3, a); this.avisar('bomba', { fruta: a, x, y }); return true;
    }
    /* Quitar pequeñas: fuera todas las cerezas y los arándanos, sin sumar puntos. */
    quitarPequenas() {
      const L = this.frutas.filter(a => a.nivel <= PEQUENAS); if (!L.length || !this._vale('pequenas')) return false;
      this.ayudas.pequenas--; for (const a of L) this._quitar(a);
      this.avisar('pequenas', { frutas: L }); return true;
    }
    /* Mejorar: la fruta tocada sube un nivel, sin sumar puntos (la sandía no puede).
       No regala otra ayuda aunque salga una fruta del dragón o una piña. */
    mejorar(a = null) {
      if (!this._vale('mejorar', a) || a.nivel >= ULTIMA) return false;
      this.ayudas.mejorar--; const c = a.cuerpo, { x, y } = c.position, giro = c.angle, v = { x: c.velocity.x, y: c.velocity.y }; this._quitar(a);
      const n = this._crear(a.nivel + 1, x, y, a.r); n.r0 = a.r; n.tocado = Math.max(0, this.n - AJUSTES.asentar);
      Body.setAngle(n.cuerpo, giro); n.aa = giro; Body.setVelocity(n.cuerpo, v);
      if (n.nivel > this.mayor) this.mayor = n.nivel;
      this.avisar('mejorar', { fruta: n, x, y }); return true;
    }
    /* Agitar: varias sacudidas de lado a lado. */
    agitar() {
      if (this.sacudida || !this.frutas.length || !this._vale('agitar')) return false;
      this.ayudas.agitar--; this.sacudida = AJUSTES.agita; this.avisar('agitar', {}); return true;
    }
    _menear() {
      const t = AJUSTES.agita - this.sacudida--, cada = seg(0.16);
      for (const a of this.frutas) a.encima = 0;            // mientras se agita no corre el tiempo de la línea
      if (t % cada || this.sacudida < seg(0.2)) return;
      const lado = (t / cada) % 2 ? -1 : 1;
      for (const a of this.frutas) {
        const c = a.cuerpo, v = c.velocity, suerte = ((a.id * 37 + t) % 11) / 11, f = AJUSTES.meneo * (0.75 + 0.5 * suerte);
        Body.setVelocity(c, { x: v.x * 0.4 + lado * f, y: v.y * 0.6 - f * (0.35 + 0.5 * suerte) });
        Body.setAngularVelocity(c, c.angularVelocity + lado * 0.05 * (0.5 + suerte));
      }
    }

    asentado(a) {
      return (a.tocado >= 0 && this.n - a.tocado >= AJUSTES.asentar) || this.n - a.nace > seg(3);
    }
    _vigilarLinea() {
      let peor = 0; this.asoma = false;
      for (const a of this.frutas) {
        const y = a.cuerpo.position.y, quieta = this.asentado(a);
        if (quieta && y - a.r < LINEA) this.asoma = true;            // asoma: aviso, pero se sigue jugando
        if (quieta && y + a.r < LINEA) a.encima++; else a.encima = 0;    // entera por encima: corre el tiempo
        if (a.encima > peor) peor = a.encima;
      }
      this.peligro = peor / AJUSTES.aguante;    // 0 = tranquilo, 1 = se acabó
      if (peor > AJUSTES.aguante) { this.fin = true; this.avisar('fin', { puntos: this.puntos }); }
    }
  }

  /* Convierte el tiempo real de la pantalla en pasos fijos. */
  class Reloj {
    constructor() { this.resto = 0; this.antes = null; }
    avanza(ahora, hacer) {
      if (this.antes === null) this.antes = ahora;
      this.resto += Math.max(0, Math.min(100, ahora - this.antes));   // si la pestaña se duerme, no da un salto
      this.antes = ahora;
      while (this.resto >= PASO_MS) { hacer(); this.resto -= PASO_MS; }
      return this.resto / PASO_MS;     // fracción para dibujar suave entre dos pasos
    }
    parar() { this.antes = null; }
  }

  /* Reto diario: la semilla sale de la fecha, así que ese día las frutas caen en el mismo orden para todos. */
  function semillaDelDia(fecha) {      // fecha = 'AAAA-MM-DD'
    let h = 2166136261; for (const c of 'macedonia ' + fecha) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    h = Math.imul(h ^ (h >>> 15), 2246822507); return (h ^ (h >>> 13)) >>> 0;
  }

  return { CADA, TOPE_AYUDAS, semillaDelDia, Partida, Reloj, FRUTAS, AJUSTES, ANCHO, ALTO, LINEA, SALIDA, ULTIMA, CAEN, EXTRA_MACEDONIA, PASO_MS, PASOS_POR_SEGUNDO, puntosDe };
});
