# Macedonia

Juego web para móvil, en vertical: deja caer frutas, junta dos iguales y sube de la cereza a la sandía.
Tres modos: partida libre (con cuatro ayudas), reto diario (las mismas frutas para todos cada día) y diez puzles con pistas.
HTML, CSS y JavaScript sin compilar. 
Ayudas, solo en la partida libre y como mucho 3 de cada: bomba (cada 1.000 puntos), agitar (al crear una piña), quitar cerezas y arándanos (cada 2.000 puntos) y mejorar (al crear una fruta del dragón). Ninguna suma puntos; subir una fruta con «mejorar» no regala otra ayuda. Se ajustan en `CADA`, `POR_CREAR` y `TOPE_AYUDAS`, en `js/motor.js`.

Física con Matter.js 0.20.0 (licencia MIT, en `lib/`). Para GitHub Pages basta con subir la carpeta.

- `js/motor.js`: reglas y física (los ajustes están arriba, en `FRUTAS` y `AJUSTES`). Paso fijo de 1/120 s.
  Los botes entre frutas los calcula `_botar`, porque Matter.js pierde casi todo el golpe cuando una fruta cae sobre otra. `rebote`, `apoyo`, `onda` y `empujon` mandan en lo viva que se siente la caja.
- `js/puzles.js`: los puzles. No se edita a mano; sale de `pruebas/elegidos.json` con `node pruebas/montar-puzles.js pruebas/elegidos.json`. **Contiene las soluciones.**
- `js/dibujos.js`: frutas, caras, caja y paisaje, pintados por código. `CARACTER` es la cara de cada fruta en reposo. `?estilo=circulos` enseña la fase 1.
- `js/sonido.js`: sonidos hechos con WebAudio.
- `js/juego.js`: pantalla, modos, dedo, marcador, gestos, gelatina (el aplastado es solo dibujo), cadenas, vibración y partida guardada.
- Las 5 mejores puntuaciones (solo partida libre) se guardan en el teléfono, en `macedonia.mejores`, con nombre de hasta 20 caracteres (`PUESTOS` y `LETRAS`, en `js/juego.js`). También cuenta la partida que se reinicia a medias. 
- `js/nube.js`: tabla común de todos los que juegan. Con `SITIO` vacío está apagada. Cómo se monta: `servidor/LEEME.md`.
- `sw.js`: juego sin conexión. Si se añade un fichero, ponerlo en su lista y cambiar el número de `CAJON`.
- `lib/matter-fijo.js`: Matter.js con seno y coseno propios, para que un puzle salga igual en todos los navegadores (`node pruebas/montar-lib.js`).

Si se tocan los radios o los ajustes de la física, las soluciones de los puzles cambian: pasar `node pruebas/puzles.js`.

Pruebas:
- `node pruebas/motor.js 21`: reglas y partidas automáticas.
- `node pruebas/viveza.js '{}' '{"rebote":0.3}'`: cuánto botan, ruedan y empujan las frutas, comparando ajustes.
- `node pruebas/puzles.js`: los diez puzles y el reto diario.
- `node pruebas/reglas.js`: intenta saltarse las reglas del servidor de verdad (no deja nada escrito).
- `node pruebas/pantalla.js`: móvil simulado (necesita Playwright en `NODE_PATH`; `PARTE=a`, `b`, `c`, `d`, `e` o `f` pasa solo un trozo; `d` son las ayudas, `e` las mejores puntuaciones y `f` la tabla común, con un servidor de mentira).
- `node pruebas/buscar-puzles.js 60 salida.json 7,8` busca puzles nuevos y `node pruebas/elegir-puzles.js` los mide.

Imágenes para compartir: `node pruebas/iconos.js`.

Publicado en https://spyder-cripto.github.io/macedonia/ (rama `main`, carpeta raíz). Al cambiar algo, subir el número de `CAJON` en `sw.js`.
