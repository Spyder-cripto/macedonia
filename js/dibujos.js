/* Macedonia · dibujos hechos por código, sin imágenes.
   Cada fruta se pinta punto a punto en un lienzo pequeño (pixel-art) una sola vez y luego se estampa girada.
   La luz va en una capa aparte que no gira: así el brillo siempre viene de arriba a la izquierda.
   ?estilo=circulos enseña la primera versión, la de ajustar la física. */
(function () {
  'use strict';
  const RADIOS = Motor.FRUTAS.map(f => f.r);
  const CIRCULOS = /estilo=circulos/.test(location.search);
  const E = 1.26;                 // el lienzo sobresale un poco del círculo (rabitos y hojas)
  const COLORES = ['#e3203c', '#3f6fe0', '#ffd21f', '#8a3fc4', '#ff8a1c', '#8ed12f', '#ff9a76', '#8a5630', '#e62e86', '#e8a020', '#3aa845'];

  /* ---------- herramientas ---------- */
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const R = (...hs) => hs.map(rgb);                // rampa de oscuro a claro
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(n => (n + .5) / 16);
  const lim = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
  let PX = 0, PY = 0;                // punto que se está pintando
  function tono(rampa, t) {
    const n = rampa.length - 1, f = lim(t) * n;
    return rampa[lim(Math.floor(f + BAYER[(PY & 3) * 4 + (PX & 3)]), 0, n)];
  }
  const h2 = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  function ruido(x, y) {
    const i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
    return (h2(i, j) * (1 - a) + h2(i + 1, j) * a) * (1 - b) + (h2(i, j + 1) * (1 - a) + h2(i + 1, j + 1) * a) * b;
  }
  const largo = Math.hypot;
  const nubes = (x, y) => ruido(x, y) * .55 + ruido(x * 2.1 + 9, y * 2.1 + 4) * .3 + ruido(x * 4.3 + 3, y * 4.3 + 7) * .15;
  const VERDE = R('#1f6b2a', '#2f9a3a', '#58c24a', '#9be36a');
  const RABO = R('#5a3417', '#8a5630', '#b87d45');
  function hoja(u, v, x, y, ang, largo, ancho) {   // hoja con su nervio; null si el punto cae fuera
    const c = Math.cos(ang), s = Math.sin(ang), t = ((u - x) * c + (v - y) * s) / largo, w = (-(u - x) * s + (v - y) * c) / ancho;
    if (t < 0 || t > 1) return null; const b = Math.sin(Math.PI * Math.pow(t, .8));
    if (Math.abs(w) > b) return null;
    if (Math.abs(w) < .16) return VERDE[3];
    return tono(VERDE, w < 0 ? .72 : .38);
  }
  function rabo(u, v, x, y, alto, gordo, curva) {
    const t = (y - v) / alto; if (t < 0 || t > 1) return null;
    const d = u - x - curva * t * t; return Math.abs(d) < gordo * (1 + .5 * (t > .8)) ? tono(RABO, .5 - d / gordo * .5) : null;
  }
  const estrella = (u, v, x, y, r, puntas, gira = 0, hondo = .42) => {
    const a = Math.atan2(v - y, u - x) + gira, d = Math.hypot(u - x, v - y), q = Math.abs(((a / 6.28318 * puntas) % 1 + 1) % 1 - .5) * 2;
    return d < r * (hondo + (1 - hondo) * q);
  };
  // pepitas en forma de gota colocadas en corro
  function pepita(a, d, cuantas, radio, largo, ancho, gira) {
    const p = 6.28318 / cuantas, k = Math.round((a - gira) / p), da = a - gira - k * p, x = d * Math.cos(da) - radio, y = d * Math.sin(da);
    const t = x / largo + .5; if (t < 0 || t > 1) return 0;
    const w = ancho * Math.sin(Math.PI * Math.pow(t, .65)); return Math.abs(y) < w ? (y < -w * .15 && t > .45 ? 2 : 1) : 0;
  }

  /* ---------- las once frutas: color del punto (u, v), con el centro en 0,0 y el borde en 1 ---------- */
  const F = [];
  const CE = R('#7c0a22', '#b01030', '#e3203c', '#ff5566', '#ff9aa0');
  F[0] = { filo: '#64081c', borde: a => 1 - .1 * Math.exp(-Math.pow((a + 1.5708) / .35, 2)), c(u, v) {   // cereza
    let q = rabo(u, v, 0, -.6, .64, .075, .3); if (q) return q;
    q = hoja(u, v, .1, -.92, .12, .72, .2); if (q) return q;
    if (largo(u * .8, (v + .62) * 1.7) < .2) return CE[0];
    return tono(CE, .58 - largo(u, v) * .22 + (u > .1 && Math.abs(largo(u - .1, v) - .55) < .1 ? .16 : 0));
  } };
  const AZ = R('#1c2f86', '#2a48b4', '#3f6fe0', '#6c9bf5', '#a9c8ff');
  F[1] = { filo: '#14216a', c(u, v) {                                   // arándano, con su coronita
    const d = Math.hypot(u, v);
    const k = (v + .74) * 1.5;               // la coronita, arriba, como un gorro
    if (estrella(u, k, 0, 0, .24, 5, .3, .5)) return AZ[0];
    if (estrella(u, k, 0, 0, .5, 5, .3, .5)) return tono(AZ, .85);
    return tono(AZ, .62 - d * .3 + (nubes(u * 2.4 + 5, v * 2.4) - .5) * .7);
  } };
  const LI = R('#d99a06', '#f2b90c', '#ffd21f', '#ffe45c', '#fff3a6');
  F[2] = { filo: '#b07804', borde: a => .955 + .045 * Math.exp(-Math.pow((Math.abs(a) - 1.5708) / .16, 2)), c(u, v) {   // limón, con sus dos puntas
    let q = hoja(u, v, .04, -.86, -.1, .66, .18); if (q) return q;
    if (largo(u, v + .9) < .1) return tono(VERDE, .45);
    const p = Math.max(0, Math.abs(v) - .62), poro = h2(Math.floor((u + 2) * 10), Math.floor((v + 2) * 10));
    return tono(LI, .62 - (p > 0 ? Math.abs(u) * p * 2.2 : 0) + (nubes(u * 2 + 4, v * 2) - .5) * .35 - (poro > .84 ? .26 : 0) + (poro < .08 ? .22 : 0));
  } };
  const UV = R('#3f1373', '#6424a8', '#8a3fc4', '#b26eea', '#e6c6ff');
  const GRANOS = [[0, .74], [-.36, .6], [.36, .6], [-.68, .28], [0, .36], [.68, .28], [-.36, .04], [.36, .04], [-.74, -.14], [.74, -.14], [0, -.26], [-.5, -.48], [.5, -.48], [0, -.7]];
  F[3] = { filo: '#33105f', borde: a => .955 + .045 * Math.cos(a * 9 + 4.71), c(u, v) {      // racimo de uvas
    let q = rabo(u, v, 0, -.72, .46, .055, .1); if (q) return q;
    q = hoja(u, v, .06, -.82, .1, .66, .24) || hoja(u, v, -.06, -.82, 3.04, .6, .22); if (q) return q;
    for (const [x, y] of GRANOS) {               // cada grano tapa a los de más arriba
      const d = largo(u - x, v - y) / .315; if (d > 1) continue;
      if (d > .87) return UV[0];
      if (largo(u - x + .1, v - y + .11) < .055) return [255, 255, 255];
      return tono(UV, .7 - d * .3 - ((u - x) + (v - y)) * .55);
    }
    return UV[0];
  } };
  const NA = R('#c9500a', '#ee6c0c', '#ff8a1c', '#ffa945', '#ffd08a');
  F[4] = { filo: '#a53f06', c(u, v) {                                   // naranja
    let q = hoja(u, v, .05, -.7, -.12, .74, .2); if (q) return q;
    q = rabo(u, v, 0, -.66, .24, .06, .02); if (q) return q;
    if (estrella(u, v, 0, -.62, .24, 5, .2, .5)) return tono(VERDE, .4);
    const a = Math.atan2(v + .62, u), d = Math.hypot(u, v + .62);
    const poro = h2(Math.floor((u + 2) * 11), Math.floor((v + 2) * 11));
    return tono(NA, .56 + (nubes(u * 2, v * 2 + 3) - .5) * .4 - (d < .4 ? (.4 - d) * .4 * (1 + Math.cos(a * 7)) : 0) - (poro > .86 ? .24 : 0) + (poro < .07 ? .25 : 0));
  } };
  const MA = R('#3f8a12', '#62b01e', '#8ed12f', '#b4e650', '#dcf78c', '#f8ffd0');
  F[5] = { filo: '#2f6b10', borde: a => 1 - .07 * Math.exp(-Math.pow((a + 1.5708) / .3, 2)), c(u, v) {   // manzana verde
    let q = rabo(u, v, 0, -.68, .46, .05, .13); if (q) return q;
    q = hoja(u, v, .07, -.86, -.12, .7, .19); if (q) return q;
    const x = u / 1.02, y = v + .68, d = Math.hypot(x * .85, y * 1.7);
    if (d < .2) return tono(MA, .1);
    const a = Math.atan2(v + 1.5, u), veta = ruido(a * 26, v * 1.6 + 5);
    return tono(MA, .34 + (veta - .5) * .34 + lim(.62 - d) * .85 + (nubes(u * 1.6 + 2, v * 1.6) - .5) * .25 + (h2(Math.floor((u + 2) * 15), Math.floor((v + 2) * 15)) > .955 ? .35 : 0));
  } };
  const DU = R('#e0573f', '#f77a55', '#ff9a76', '#ffbb86', '#ffd9a0', '#ffeec4');
  F[6] = { filo: '#b8412f', borde: a => 1 - .06 * Math.exp(-Math.pow((a + 1.5708) / .26, 2)), c(u, v) {   // melocotón, con su surco y su rubor
    let q = rabo(u, v, 0, -.78, .36, .055, .08); if (q) return q;
    q = hoja(u, v, .06, -.86, -.06, .74, .19) || hoja(u, v, -.06, -.88, 3.3, .5, .14); if (q) return q;
    const s = u - .3 * Math.cos(v * 1.4 - .1) + .08, rubor = lim(1.05 - largo(u - .5, v + .15) * .85);
    if (largo(u * .8, (v + .8) * 1.6) < .16) return DU[0];
    if (Math.abs(s) < .024 && v > -.8 && v < .82) return DU[0];
    return tono(DU, .82 - rubor * .62 + (nubes(u * 2 + 6, v * 2) - .5) * .4 + (s < 0 && s > -.14 ? -.16 : s > 0 && s < .12 ? .12 : 0) + (h2(PX, PY) - .5) * .16);
  } };
  const CO = R('#4d2a12', '#6d3f1d', '#8a5630', '#ad7845', '#cf9f68'), CB = R('#d9e6ee', '#eef5f6', '#ffffff');
  F[7] = { filo: '#3b1f0c', borde: a => .975 + .025 * Math.sin(a * 23) * Math.sin(a * 7), c(u, v) {     // coco partido
    const d = Math.hypot(u, v), a = Math.atan2(v, u);
    if (d > .83) return tono(CO, ruido(a * 16 + d * 5, d * 9) * .95);
    if (d > .795) return CO[0];
    if (d > .765) return CO[3];
    const hondo = .5 + .015 * Math.sin(a * 3 + 1);
    if (d > hondo) return tono(CB, .55 + (d - hondo) * 1.5 + (ruido(u * 8, v * 8) - .5) * .35);
    if (d > hondo - .035) return [176, 203, 217];
    // agua de coco
    if (Math.abs(Math.hypot(u + .05, v + .06) - .3) < .018 && a < -1 && a > -2.9) return [255, 255, 255];
    return tono(R('#a9d3e6', '#c6e6f2', '#e2f5fa'), .35 + (.5 - d) * .8 + (ruido(u * 4 + 3, v * 9) - .5) * .4);
  } };
  const DG = R('#8a0d4c', '#bd1267', '#e62e86', '#ff5ca4', '#ff9ccb'), PU = R('#5f8f16', '#97c426', '#cfe84a', '#f2f79a');
  // escamas anchas que se curvan hacia la corona: x, y de la base, ángulo, largo, medio ancho y curva
  const ESCAMAS = [[0, -.5, -1.571, .74, .2, 0]];
  for (const [x, y, g, l, w, k] of [[.34, -.5, -1.2, .62, .2, .08], [.6, -.2, -.82, .64, .22, .1], [.62, .2, -.3, .6, .22, .1], [.42, .52, .32, .62, .21, .1], [.1, .66, 1.05, .5, .19, .06]])
    ESCAMAS.push([x, y, g, l, w, k], [-x, y, 3.1416 - g, l, w, -k]);
  F[8] = { filo: '#6d0a3d', fuera: true, c(u, v) {                      // fruta del dragón
    for (const [x, y, g, l, w, k] of ESCAMAS) {
      const c = Math.cos(g), z = Math.sin(g), t = ((u - x) * c + (v - y) * z) / l; if (t < 0 || t > 1) continue;
      const a = w * Math.pow(1 - t, .62) * (.8 + .5 * t), q = (-(u - x) * z + (v - y) * c + k * t * t * 2 - k * t) / a; if (Math.abs(q) > 1) continue;
      const orilla = (1 - Math.abs(q)) * a < .034; if (orilla && t < .16) continue;
      if (orilla) return t > .62 ? PU[0] : DG[0];
      if (Math.abs(q) < .1 && t > .2 && t < .8) return t > .6 ? PU[3] : DG[4];                          // nervio
      return t > .62 ? tono(PU, .3 + (t - .62) * 1.2 - q * .2) : t > .48 ? tono(R('#ff5ca4', '#ff9a6a', '#f5d254', '#cfe84a'), (t - .48) * 7) : tono(DG, .58 + t * .6 - q * .2);
    }
    const d = largo(u, v); if (d > 1) return null; if (d > .965) return DG[0];
    return tono(DG, .56 - d * .14 + (nubes(u * 2.2 + 3, v * 2.2) - .5) * .5 + (h2(Math.floor((u + 2) * 13), Math.floor((v + 2) * 13)) > .93 ? .18 : 0));
  } };
  const PN = R('#8a4a0c', '#b96e12', '#e8a020', '#ffc53a', '#ffe48a');
  const PENACHO = [[0, -.5, -1.57, .74, .15], [-.16, -.5, -1.98, .72, .15], [.16, -.5, -1.16, .72, .15], [-.3, -.52, -2.4, .7, .14], [.3, -.52, -.74, .7, .14], [-.36, -.5, -2.84, .6, .13], [.36, -.5, -.3, .6, .13]];
  F[9] = { filo: '#6f3a08', c(u, v) {                                   // piña, con escamas en rombo y penacho
    if (v < -.3) {
      for (let i = PENACHO.length - 1; i >= 0; i--) {
        const [x, y, g, l, w] = PENACHO[i], c = Math.cos(g), z = Math.sin(g), t = ((u - x) * c + (v - y) * z) / l, k = (-(u - x) * z + (v - y) * c) / w;
        if (t < 0 || t > 1 || Math.abs(k) > 1 - t * t) continue;
        return Math.abs(k) > (1 - t * t) - .2 ? VERDE[0] : tono(VERDE, .35 + (k * (c < 0 ? 1 : -1) > 0 ? .3 : 0) + t * .35);
      }
    }
    const z = Math.sqrt(Math.max(.08, 1.08 - u * u - v * v)), x = u * (1 + .42 * (1 - z)), y = v * (1 + .42 * (1 - z)), p = .27;
    const a = (x + y * .8) / p, b = (x - y * .8) / p, i = Math.round(a), j = Math.round(b), da = a - i, db = b - j, m = Math.max(Math.abs(da), Math.abs(db));
    if (m > .43) return PN[0];
    if (largo(da + .02, db - .02) < .13) return i + j & 1 ? [122, 66, 14] : [140, 78, 18];
    return tono(PN, .62 - (da - db) * .55 + (m > .33 ? -.14 : .1) + (h2(i + 50, j + 50) - .5) * .22);
  } };
  const SR = R('#c4162f', '#e3263c', '#f8414d', '#ff6a68', '#ff9d92'), SV = R('#125a27', '#1f7d33', '#3aa845', '#7fd35a');
  F[10] = { filo: '#0c4119', c(u, v) {                                  // sandía partida
    const d = Math.hypot(u, v), a = Math.atan2(v, u);
    if (d > .925) return tono(SV, Math.sin(a * 22 + 3 * ruido(u * 5, v * 5)) > .1 ? .12 : .7);
    if (d > .885) return tono(SV, .82 + (d < .9 ? .3 : 0));
    if (d > .845) return tono(R('#d9f2a8', '#f6fbdd'), .5 + (.885 - d) * 12);
    for (const [n, r, g] of [[16, .71, .1], [9, .5, .35]]) {
      const p = Math.abs(u) < .62 && v > -.36 && v < .5 ? 0 : pepita(a, d, n, r, .13, .038, g); if (p) return p === 2 ? [122, 78, 66] : [40, 22, 24];
    }
    const vetas = Math.sin(a * 8 + 2 * ruido(u * 3, v * 3)) * .08;
    return tono(SR, (d > .8 ? .95 : .42 + (d - .4) * .22) + vetas + (nubes(u * 5 + 2, v * 5) - .5) * .6 + (h2(PX, PY + 7) > .985 ? .4 : 0));
  } };

  /* ---------- caras: gestos pintados con el mismo punto gordo que la fruta ----------
     Cada fruta tiene su carácter (la cara que pone cuando no pasa nada) y luego todas reaccionan a la partida. */
  const CARACTER = ['guino', 'timida', 'grunona', 'normal', 'contenta', 'presumida', 'timida', 'dormilona', 'fiera', 'picara', 'contenta'];
  const TINTA = [44, 18, 52], BLANCO = [255, 255, 255], BOCA = [150, 24, 56], LENGUA = [255, 122, 140], MEJILLA = [255, 128, 158], AGUA = [92, 190, 255];
  const TAMCARA = [1.46, 1.36, 1.32, 1.24, 1.2, 1.16, 1.12, .96, 1.04, 1, 1.02], BAJA = [.08, .14, .06, .1, .1, .08, .08, 0, .05, .26, .04];
  const OJOS = { normal: 1, contenta: 1, sorpresa: 1.12, miedo: 1.16, triste: 1, timida: 1, grunona: .95, presumida: 1, dormilona: 1, picara: 1, guino: 1, fiera: 1 };       // gestos con el ojo abierto (y cuánto)
  const raya = (x, y, x1, y1, x2, y2, g) => { const a = x2 - x1, b = y2 - y1, t = lim(((x - x1) * a + (y - y1) * b) / (a * a + b * b)); return largo(x - x1 - a * t, y - y1 - b * t) < g; };
  function cara(gesto, x, y, g, piel) {                    // g = grosor del trazo
    const m = Math.abs(x), ox = m - .28, oy = y + .08, k = OJOS[gesto];
    // cejas, lágrimas y sudor
    if (gesto === 'triste') { if (raya(m, y, .15, -.42, .42, -.32, g)) return TINTA; if (largo((x - .34) / .075, (y - .27) / .12) < 1) return y < .24 && x < .33 ? BLANCO : AGUA; }
    if (gesto === 'miedo') { if (raya(m, y, .16, -.46, .4, -.38, g)) return TINTA; if (largo((x - .6) / .07, (y + .3) / .12) < 1) return x < .58 ? BLANCO : AGUA; }
    if (gesto === 'grunona' && raya(m, y, .12, -.24, .44, -.4, g * 1.3)) return TINTA;
    if (gesto === 'fiera' && raya(m, y, .13, -.33, .45, -.44, g * 1.3)) return TINTA;
    if (gesto === 'timida' && raya(m, y, .2, -.4, .4, -.34, g * .8)) return TINTA;
    if (gesto === 'picara' && (x < 0 ? raya(m, y, .14, -.3, .42, -.31, g * 1.2) : raya(m, y, .14, -.42, .42, -.47, g * 1.2))) return TINTA;
    if (gesto === 'presumida' && (raya(m, y, .42, -.2, .53, -.28, g) || raya(m, y, .45, -.1, .56, -.13, g))) return TINTA;     // pestañas
    // ojos
    const e0 = largo(ox / .175, oy / .215);
    if ((gesto === 'dormilona' && oy < -.02 || gesto === 'picara' && x < 0 && oy < -.09) && e0 < 1) return e0 > 1 - g * 5.2 || oy > (gesto === 'picara' ? -.09 : -.02) - g * 1.6 ? TINTA : piel;   // párpado caído
    if (gesto === 'guino' && x > 0 && m < .5 && y < .16) { if (m > .1 && m < .46 && Math.abs(y + .14 - ox * ox * 6) < g * 1.25) return TINTA; }
    else if (k) { const e = largo(ox / (.175 * k), oy / (.215 * k)); if (e < 1) return e > 1 - g * 5.2 ? TINTA : BLANCO; }
    else if (gesto === 'feliz') { if (m > .12 && m < .44 && Math.abs(y + .2 - ox * ox * 7.5) < g * 1.25) return TINTA; }
    else if (gesto === 'golpe') { if (raya(m, y, .4, -.22, .2, -.08, g * 1.15) || raya(m, y, .4, .06, .2, -.08, g * 1.15)) return TINTA; }
    else if (m > .12 && m < .44 && Math.abs(y + .02 + ox * ox * 4.5 - .05) < g * 1.1) return TINTA;       // cerrados: parpadeo y sueño
    // boca
    const b = y - .2;
    if (gesto === 'contenta' || gesto === 'feliz') { const w = gesto === 'feliz' ? .2 : .165, e = largo(x / w, b / (w * 1.05)); if (b > -g * .8 && e < 1.12) return b < g * .5 || e > 1 - g * 2.5 ? TINTA : b > w * .5 ? LENGUA : BOCA; }
    else if (gesto === 'fiera') { const e = largo(x / .19, b / .16); if (b > -g * .8 && e < 1.12) return x > .05 && x < .13 && b > g * .5 && b < .085 - Math.abs(x - .09) * 1.6 ? BLANCO : b < g * .5 || e > 1 - g * 2.5 ? TINTA : b > .09 ? LENGUA : BOCA; }      // con su colmillo
    else if (gesto === 'sorpresa' || gesto === 'dormida') { const w = gesto === 'sorpresa' ? .1 : .06, e = largo(x / w, (b - .06) / (w * 1.25)); if (e < 1.15) return e > .62 ? TINTA : BOCA; }
    else if (gesto === 'miedo' || gesto === 'golpe') { if (m < .19 && Math.abs(b - .06 - .035 * Math.sin(x * 34)) < g * 1.1) return TINTA; }
    else if (gesto === 'grunona') { if (m < .13 && Math.abs(b - .05 - x * x * 7) < g * 1.1) return TINTA; }
    else if (gesto === 'picara' || gesto === 'guino') { if (x > -.12 && x < .2 && Math.abs(b - .1 + (x + .06) * (x + .06) * 2.6) < g * 1.15) return TINTA; }
    else if (gesto === 'dormilona') { if (m < .07 && Math.abs(b - .06) < g) return TINTA; }
    else if (gesto === 'timida') { if (m < .1 && Math.abs(b - .05 - .02 * Math.sin(x * 40)) < g) return TINTA; }
    else if (gesto === 'triste') { if (m < .15 && Math.abs(b - .02 - x * x * 5) < g * 1.1) return TINTA; }
    else if (m < .14 && Math.abs(b - .08 + x * x * 5) < g * 1.1) return TINTA;
    if (gesto !== 'miedo' && gesto !== 'triste' && gesto !== 'grunona' && largo((m - .5) / (gesto === 'timida' ? .125 : .09), (y - .17) / (gesto === 'timida' ? .09 : .065)) < 1) return MEJILLA;
    return null;
  }
  const caras = new Map();
  function selloCara(nivel, gesto) {
    const id = nivel + gesto, s = caras.get(id); if (s && s.k === K) return s;
    const n = Math.round(RADIOS[nivel] * 2 / 1.5), f = TAMCARA[nivel], w = 2 * Math.ceil(n * .37 * f), k = lienzo(w, w), x = k.getContext('2d'), im = x.createImageData(w, w), g = Math.max(.032, .85 / n / f * 1.25);
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const c = cara(gesto, (i + .5 - w / 2) / (n / 2) / f, (j + .5 - w / 2) / (n / 2) / f, g, rgb(COLORES[nivel])); if (c) im.data.set([c[0], c[1], c[2], 255], (j * w + i) * 4); }
    x.putImageData(im, 0, 0);
    const lado = w / (n / 2), t = Math.max(w, Math.round(lado * RADIOS[nivel] * K)), h = lienzo(t, t), y = h.getContext('2d'), a = ampliar(k, n < 90 ? 6 : 4);
    y.imageSmoothingQuality = 'high'; y.drawImage(a, 0, 0, t, t); const o = { k: K, h, lado }; caras.set(id, o); return o;
  }
  /* Pone la cara encima de la fruta. mx, my = hacia dónde mira (vector en pantalla). */
  function ponCara(c, nivel, x, y, r, ang, gesto, mx = 0, my = 0) {
    if (CIRCULOS) return; const s = selloCara(nivel, gesto), l = s.lado * r, f = TAMCARA[nivel] * r, k = OJOS[gesto];
    c.save(); c.translate(x, y); c.rotate(ang); c.translate(0, BAJA[nivel] * r); c.drawImage(s.h, -l / 2, -l / 2, l, l);
    if (k) {                              // pupilas de punto gordo, que siguen lo que pasa
      const d = Math.max(1, Math.hypot(mx, my)), co = Math.cos(ang), se = Math.sin(ang), ux = (mx * co + my * se) / d * .055 * f, uy = (-mx * se + my * co) / d * .075 * f;
      const q = (gesto === 'miedo' || gesto === 'sorpresa' ? .062 : .098) * f, z = q / 3;
      for (const e of gesto === 'guino' ? [-1] : [-1, 1]) { const baja = gesto === 'dormilona' ? .1 * f : gesto === 'picara' && e < 0 ? .04 * f : 0, X = e * (.28 * f - .02 * f) + ux, Y = -.07 * f + baja + (baja ? Math.max(0, uy) * .4 : uy); c.fillStyle = 'rgb(44,18,52)';
        c.fillRect(X - q, Y - q * .72, 2 * q, q * 1.7); c.fillRect(X - q * .66, Y - q * 1.15, q * 1.32, q * 2.5); if (q > 1.2) { c.fillStyle = '#fff'; c.fillRect(X - q * .55, Y - q * .75, z * 2, z * 2); } }
    }
    c.restore();
  }

  /* ---------- sellos ---------- */
  const PLANAS = new Set([7, 10]);          // las partidas por la mitad: luz suave, sin brillo de piel
  const sellos = new Map();
  function lienzo(w, h) { const k = document.createElement('canvas'); k.width = w; k.height = h; return k; }
  function ampliar(k, veces) {                    // agranda sin borrar el punto gordo, y así gira con bordes limpios
    if (veces === 1) return k; const g = lienzo(k.width * veces, k.height * veces), x = g.getContext('2d');
    x.imageSmoothingEnabled = false; x.drawImage(k, 0, 0, g.width, g.height); return g;
  }
  function sello(nivel) {
    if (sellos.has(nivel)) return sellos.get(nivel);
    const f = F[nivel], n = Math.round(RADIOS[nivel] * 2 / 1.5);  // puntos de diámetro
    const t = Math.ceil(n * E) + (Math.ceil(n * E) & 1), k = lienzo(t, t), x = k.getContext('2d'), im = x.createImageData(t, t);
    const luz = lienzo(t, t), y = luz.getContext('2d'), il = y.createImageData(t, t), filo = rgb(f.filo), grueso = Math.max(2 / n, .03);
    for (PY = 0; PY < t; PY++) for (PX = 0; PX < t; PX++) {
      const u = (PX + .5 - t / 2) / (n / 2), v = (PY + .5 - t / 2) / (n / 2), d = Math.hypot(u, v), b = f.borde ? f.borde(Math.atan2(v, u)) : 1;
      const i = (PY * t + PX) * 4; let col = null, dentro = d <= b;
      if (dentro) { col = f.c(u, v); if (!f.fuera && d > b - grueso && !(v < -.7 && VERDE.includes(col))) col = filo; }
      else if (f.fuera) col = f.c(u, v);
      else if (v < -.55) {                        // lo que asoma por arriba: rabitos y hojas
        const q = f.c(u, v); if (q && (VERDE.includes(q) || RABO.includes(q))) col = q;
      }
      if (!col) continue;
      im.data[i] = col[0]; im.data[i + 1] = col[1]; im.data[i + 2] = col[2]; im.data[i + 3] = 255;
      if (!dentro) continue;
      // luz fija: media luna oscura abajo a la derecha y brillo arriba a la izquierda
      const m = Math.hypot(u + .3, v + .34), pl = PLANAS.has(nivel);
      const s = (m - (pl ? 1.16 : .98)) / .34 + (BAYER[(PY & 3) * 4 + (PX & 3)] - .5) * .5;
      if (s > 0) { il.data[i] = 60; il.data[i + 1] = 10; il.data[i + 2] = 70; il.data[i + 3] = s > .5 ? 66 : 33; }
      if (!pl) {
        const c = Math.cos(.75), z = Math.sin(.75), a = (u + .5) * c - (v + .52) * z, w = (u + .5) * z + (v + .52) * c;
        const g = (a / .24) ** 2 + (w / .115) ** 2, g2 = ((u + .74) / .06) ** 2 + ((v + .16) / .075) ** 2;
        if (g < 1 || g2 < 1) { il.data[i] = il.data[i + 1] = il.data[i + 2] = 255; il.data[i + 3] = g < .5 ? 225 : 130; }
      }
    }
    x.putImageData(im, 0, 0); y.putImageData(il, 0, 0);
    const v = n < 90 ? 6 : 4, s = { base: ampliar(k, v), luz: ampliar(luz, v), lado: t / (n / 2) }; sellos.set(nivel, s); return s;
  }

  // copia al tamaño exacto de esta pantalla: reducir dibujos grandes en cada fotograma sale caro
  let K = 2;
  function ajustar(s, nivel) {
    const t = Math.max(24, Math.min(s.base.width, Math.round(s.lado * RADIOS[nivel] * K)));
    const copia = o => { const k = lienzo(t, t), x = k.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(o, 0, 0, t, t); return k; };
    s.b = copia(s.base); s.l = copia(s.luz); s.k = K;
  }
  function fruta(c, nivel, x, y, r, ang) {
    c.save(); c.translate(x, y);
    if (CIRCULOS) {
      c.rotate(ang); c.beginPath(); c.arc(0, 0, r, 0, 7); c.fillStyle = COLORES[nivel]; c.fill();
      c.fillStyle = '#fff'; c.font = `800 ${r * .9}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(nivel + 1, 0, r * .06);
    } else {
      const s = sello(nivel), l = s.lado * r; if (s.k !== K) ajustar(s, nivel);
      c.rotate(ang); c.drawImage(s.b, -l / 2, -l / 2, l, l); c.rotate(-ang); c.drawImage(s.l, -l / 2, -l / 2, l, l);
    }
    c.restore();
  }

  /* ---------- caja de fruta ---------- */
  let caja = null;
  function pintaCaja(an, al, linea, borde) {
    const p = 2, W = (an + 2 * borde) / p, H = (al + borde) / p, k = lienzo(W, H), x = k.getContext('2d'), b = borde / p, L = Math.round((linea - 26) / p);
    const fr = (c, X, Y, w, h) => { x.fillStyle = c; x.fillRect(X, Y, w, h); };
    // interior claro, con cuadritos de mantel muy suaves
    fr('#fffaf0', b, 0, W - 2 * b, H - b);
    for (let j = 0; j < H; j += 10) for (let i = 0; i < W - 2 * b; i += 10) if ((i / 10 + j / 10) % 2 === 0) fr(j / H < .4 ? '#fff3f6' : j / H < .7 ? '#fdf6dc' : '#f1f9e4', b + i, j, Math.min(10, W - 2 * b - i), Math.min(10, H - b - j));
    // paredes de madera
    const M = ['#8a4f22', '#c98142', '#e3a35c', '#f3c283'];
    for (const X of [0, W - b]) { fr(M[0], X, L, b, H - L); fr(M[1], X + 1, L + 1, b - 2, H - L - 2); fr(M[2], X + 1, L + 1, b - 3, H - L - 2);
      for (let j = L + 2; j < H - 3; j++) if (h2(j, X) > .72) fr(h2(j, 5) > .5 ? M[3] : M[1], X + 1, j, 2, 1 + (h2(j, 9) * 3 | 0));
      for (let j = L + 30; j < H - 10; j += 62) { fr(M[0], X, j, b, 1); fr('#fff1cf', X + 1, j + 3, 1, 1); fr('#6b3a14', X + 2, j + 3, 1, 1); } }
    fr(M[0], 0, H - b, W, b); fr(M[2], 1, H - b + 1, W - 2, b - 2);
    for (let i = 2; i < W - 6; i++) if (h2(i, 77) > .8) fr(h2(i, 3) > .5 ? M[3] : M[1], i, H - b + 1 + (h2(i, 8) * (b - 2) | 0), 2 + (h2(i, 4) * 5 | 0), 1);
    return k;
  }
  function fondo(c, an, al, linea, borde) {
    if (!caja) caja = pintaCaja(an, al, linea, borde);
    const s = c.imageSmoothingEnabled; c.imageSmoothingEnabled = false; c.drawImage(caja, -borde, 0, an + 2 * borde, al + borde); c.imageSmoothingEnabled = s;
  }

  /* ---------- paisaje de la página: un huerto de verano ---------- */
  function paisaje(cv, ancho, alto) {
    const p = 3, W = Math.ceil(ancho / p), H = Math.ceil(alto / p); cv.width = W; cv.height = H;
    const x = cv.getContext('2d'), fr = (c, X, Y, w, h) => { x.fillStyle = c; x.fillRect(Math.round(X), Math.round(Y), w, h); };
    const bola = (c, X, Y, r, ry = r) => { for (let j = -Math.ceil(ry); j <= ry; j++) { const w = Math.floor(r * Math.sqrt(Math.max(0, 1 - j * j / (ry * ry)))); if (w > 0) fr(c, X - w, Y + j, 2 * w + 1, 1); } };
    const cielo = R('#7accff', '#93d8ff', '#aee4ff', '#c9eeff', '#e2f5ff', '#fff4d6', '#ffe3c2'), suelo = Math.round(H * .8);
    for (PY = 0; PY < suelo + 6; PY++) for (PX = 0; PX < W; PX++) { const c = tono(cielo, PY / suelo * .98); x.fillStyle = `rgb(${c})`; x.fillRect(PX, PY, 1, 1); }
    bola('#fff0a8', W * .5, H * .035, 17); bola('#ffdf5c', W * .5, H * .035, 13); bola('#ffcb2e', W * .5, H * .035, 10);
    for (const [a, b, r] of [[.06, .2, 9], [.97, .3, 11], [.02, .47, 10], [.99, .58, 9], [.3, .73, 7], [.72, .71, 8]]) { const X = W * a, Y = H * b;
      bola('#d8efff', X + 1, Y + 2, r * 1.7, r * .5); for (const [d, e, q] of [[-r, 0, .6], [0, -r * .35, .8], [r, 0, .55]]) bola('#ffffff', X + d, Y + e, r * q); }
    // colinas
    const monte = (base, amp, per, fase, cols) => { for (let X = 0; X < W; X++) { const y = Math.round(base - amp * (Math.sin(X / per + fase) * .6 + Math.sin(X / per * 2.3 + fase * 2) * .4)); fr(cols[0], X, y, 1, H - y); fr(cols[1], X, y, 1, 2);
      for (let q = y + 4; q < H; q += 3) if (h2(X, q) > .93) fr(cols[1 + (h2(q, X) > .5)], X, q, 1, 2); } };
    monte(suelo, 6, 26, .4, ['#a7dc8a', '#c6eda5', '#8fcf76']);
    monte(suelo + H * .06, 5, 19, 2.2, ['#74c95c', '#9be27c', '#5fb84c']);
    // frutales
    const arbol = (X, Y, r, col) => { fr('#8a5630', X - 1, Y, 3, r + 2); fr('#b87d45', X - 1, Y, 1, r + 2); bola('#2f8f3a', X, Y - r * .4, r + 1); bola('#49b14a', X - 1, Y - r * .55, r - 1); bola('#79d25f', X - r * .3, Y - r * .85, r * .45);
      for (let i = 0; i < 9; i++) { const a = i * 2.4, d = r * .8 * Math.sqrt((i + .5) / 9), A = X + Math.cos(a) * d, B = Y - r * .45 + Math.sin(a) * d; fr(col, A, B, 2, 2); fr('#ffffff', A, B, 1, 1); } };
    const cols = ['#ff3b46', '#ff9a1f', '#ffd21f', '#c24be0', '#ff5da2'];
    for (let i = 0, X = 8; X < W; X += 25, i++) arbol(X + h2(i, 1) * 6, suelo + H * .055 + h2(i, 2) * 5, 8 + (h2(i, 3) * 3 | 0), cols[i % 5]);
    monte(suelo + H * .13, 3, 14, 1, ['#4fb545', '#7bd661', '#3f9f3b']);
    for (let i = 0; i < W / 4; i++) { const X = h2(i, 21) * W, Y = suelo + H * .145 + h2(i, 22) * H * .055, c = cols[i % 5]; fr(c, X - 1, Y, 3, 1); fr(c, X, Y - 1, 1, 3); fr('#fff6b0', X, Y, 1, 1); }
  }
  window.Dibujos = { CARACTER, fruta, ponCara, fondo, paisaje, COLORES, preparar(k) { K = k; for (let i = 0; i < 11 && !CIRCULOS; i++) ajustar(sello(i), i); } };
})();
