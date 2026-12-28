/* Tabla común: los nombres y los puntos que ven todos. Usa Firebase Realtime Database (plan sin coste y sin tarjeta).
   Con SITIO vacío no se conecta a nada y el juego usa solo la tabla de cada teléfono. Cómo montarlo: servidor/LEEME.md */
window.Nube = (function () {
  'use strict';
  const SITIO = 'https://macedonia-81bdb-default-rtdb.europe-west1.firebasedatabase.app';      // no es una clave: la protegen las reglas del servidor
  const TOPE = 100, LETRAS = 20;       // filas que se piden como mucho (las reglas no dejan pedir más) y largo del nombre
  async function pide(ruta, op = {}) {
    const corta = new AbortController(), reloj = setTimeout(() => corta.abort(), 7000);
    try { return await fetch(SITIO + ruta, { ...op, signal: corta.signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' }); } finally { clearTimeout(reloj); }
  }
  const vale = a => a && typeof a.n === 'string' && a.n.trim() && Number.isInteger(a.p) && a.p > 0;
  const limpia = L => (Array.isArray(L) ? L : []).filter(vale).map(a => ({ n: a.n.trim().slice(0, LETRAS), p: a.p, m: a.m >= 0 && a.m <= 10 ? Math.floor(a.m) : -1, j: String(a.j || ''), t: +a.t || 0 }));
  /* «j» son 16 letras al azar: 10 del teléfono y 6 de la partida. Las filas no se pueden cambiar ni borrar desde el juego: solo se añaden. Aquí se queda la buena de cada persona:
     misma partida = se corrigió el nombre (vale la última); mismo teléfono y mismo nombre = vale la mayor. */
  function resume(L) {
    const quien = new Map(), mejor = new Map();
    for (const a of L) { const b = quien.get(a.j); if (!b || a.t >= b.t) quien.set(a.j, a); }
    for (const a of quien.values()) { const k = a.j.slice(0, 10) + ' ' + a.n.toLowerCase(), b = mejor.get(k); if (!b || a.p > b.p) mejor.set(k, a); }
    return [...mejor.values()].sort((a, b) => b.p - a.p || a.t - b.t);
  }
  return {
    activa: !!SITIO, limpia, resume,
    async lee() { const r = await pide('/puntos.json?orderBy=%22p%22&limitToLast=' + TOPE); if (!r.ok) throw Error('lee ' + r.status); return limpia(Object.values(await r.json() || {})); },
    // true: guardada; false: las reglas no la admiten (no vale la pena insistir); si no hay red, lanza un error y se reintenta otro día
    async manda({ n, p, m, j }) {
      const r = await pide('/puntos.json', { method: 'POST', body: JSON.stringify({ n, p, m: Math.max(0, m), j, t: { '.sv': 'timestamp' } }) });
      if (r.ok) return true; if (r.status === 400 || r.status === 401 || r.status === 403) return false; throw Error('manda ' + r.status);
    }
  };
})();
