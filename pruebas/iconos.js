/* Fabrica los iconos y img/tarjeta.png (la imagen que sale al compartir el enlace) con los dibujos del juego. */
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const n = await chromium.launch(), p = await n.newPage({ viewport: { width: 1200, height: 630 } });
  await p.goto('file:///' + path.join(__dirname, '../index.html').replace(/\\/g, '/')); await p.evaluate(() => document.fonts.ready);
  await p.evaluate(() => { juego.remove = null; juego.style.display = 'none'; const z = document.createElement('canvas'); z.id = 'z'; z.style.cssText = 'position:fixed;left:0;top:0;z-index:99'; document.body.append(z); });
  await p.evaluate(() => { z.width = 1200; z.height = 630; const c = z.getContext('2d'), f = document.createElement('canvas'); Dibujos.paisaje(f, 1200, 630); c.imageSmoothingEnabled = false; c.drawImage(f, 0, 0, 1200, 630); c.imageSmoothingEnabled = true;
    const L = [[10, 600, 420, 165], [9, 335, 465, 130], [8, 850, 465, 118], [7, 1040, 480, 100], [6, 145, 490, 92], [5, 455, 305, 62], [4, 745, 300, 54], [3, 930, 325, 46], [2, 250, 300, 38], [1, 1060, 355, 30], [0, 120, 372, 26]];
    for (const [i, x, y, r] of L) { Dibujos.preparar(3); const g = (i * 1.3) % .5 - .25; Dibujos.fruta(c, i, x, y, r, g); Dibujos.ponCara(c, i, x, y, r, g, ['normal', 'contenta', 'feliz', 'contenta'][i % 4], 600 - x, 300 - y); }
    c.font = '88px "Press Start 2P"'; c.textBaseline = 'top'; c.lineJoin = 'round'; const t = 'MACEDONIA', w = 92, x0 = 600 - w * t.length / 2, q = ['#e0307a', '#e8590c', '#0c8f63', '#2563d9', '#7a3fd0'];
    c.lineWidth = 20; c.strokeStyle = '#fff'; [...t].forEach((l, i) => c.strokeText(l, x0 + i * w, 70)); [...t].forEach((l, i) => { c.fillStyle = q[i % 5]; c.fillText(l, x0 + i * w, 70); }); });
  await p.screenshot({ path: path.join(__dirname, '../img/tarjeta.png') });
  await p.evaluate(() => { z.width = z.height = 192; const c = z.getContext('2d'); c.fillStyle = '#aee4ff'; c.fillRect(0, 0, 192, 192); Dibujos.preparar(2); Dibujos.fruta(c, 10, 96, 96, 84, 0); Dibujos.ponCara(c, 10, 96, 96, 84, 0, 'contenta'); });
  await p.screenshot({ path: path.join(__dirname, '../img/icono-192.png'), clip: { x: 0, y: 0, width: 192, height: 192 } });
  await p.evaluate(() => { z.width = z.height = 512; const c = z.getContext('2d'); c.fillStyle = '#aee4ff'; c.fillRect(0, 0, 512, 512); Dibujos.fruta(c, 10, 256, 256, 200, 0); Dibujos.ponCara(c, 10, 256, 256, 200, 0, 'contenta'); });
  await p.screenshot({ path: path.join(__dirname, '../img/icono-512.png'), clip: { x: 0, y: 0, width: 512, height: 512 } }); await n.close();
})();
