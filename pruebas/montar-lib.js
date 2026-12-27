/* Crea lib/matter-fijo.js: Matter.js sin tocar, pero con un seno y un coseno propios.
   Cada navegador calcula Math.sin a su manera (Chrome y Safari difieren en la última cifra) y en un puzle
   esa cifra acaba moviendo las frutas de otra forma. Con sumas y productos, el resultado es el mismo en todos. */
const fs = require('fs'), path = require('path'), L = path.join(__dirname, '../lib/');
const min = fs.readFileSync(L + 'matter.min.js', 'utf8');
fs.writeFileSync(L + 'matter-fijo.js', `/* Generado por pruebas/montar-lib.js a partir de matter.min.js (matter-js 0.20.0, licencia MIT). No editar a mano. */
(function (Math) {
${min}
}).call(typeof self !== 'undefined' ? self : this, (function (M) {
  var F = {}; ['abs', 'acos', 'atan2', 'ceil', 'floor', 'max', 'min', 'round', 'sqrt'].forEach(function (k) { F[k] = M[k]; }); F.PI = M.PI;
  function s(x) { var z = x * x; return x + x * z * (-1.66666666666666324348e-1 + z * (8.33333333332248946124e-3 + z * (-1.98412698298579493134e-4 + z * (2.75573137070700676789e-6 + z * (-2.50507602534068634195e-8 + z * 1.58969099521155010221e-10))))); }
  function c(x) { var z = x * x; return 1 - z / 2 + z * z * (4.16666666666666019037e-2 + z * (-1.38888888888741095749e-3 + z * (2.48015872894767294178e-5 + z * (-2.75573143513906633035e-7 + z * (2.08757232129817482790e-9 - z * 1.13596475577881948265e-11))))); }
  function gira(x, mas) { var n = M.round(x / 1.5707963267948966), r = (x - n * 1.5707963267341256) - n * 6.077100506506192e-11; n = (n + mas) & 3; return n === 0 ? s(r) : n === 1 ? c(r) : n === 2 ? -s(r) : -c(r); }
  F.sin = function (x) { return gira(x, 0); }; F.cos = function (x) { return gira(x, 1); };
  F.pow = function (a, b) { if (b === 2) return a * a; if (b === 3) return a * a * a; return M.pow(a, b); };
  return F;
})(Math));
`);
