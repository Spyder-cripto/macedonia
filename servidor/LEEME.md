# Tabla común de Macedonia

Guarda nombre, puntos, fruta mayor y hora de cada marca, para que todos los que juegan vean la misma tabla.
Usa Firebase Realtime Database con el plan **Spark**: sin coste y sin dar tarjeta. Si se pasa del límite, deja de contestar; no cobra. No cambiar nunca el proyecto al plan Blaze.

## Montarlo (una vez, con la cuenta de Google del dueño)

1. En https://console.firebase.google.com crear un proyecto llamado `macedonia`, sin Google Analytics.
2. En **Realtime Database**, pulsar **Crear base de datos**, elegir **Bélgica (europe-west1)** y empezar en **modo bloqueado**.
3. En la pestaña **Reglas**, borrar lo que haya, pegar entero `reglas.json` y pulsar **Publicar**.
4. Copiar la dirección que sale en la pestaña **Datos** (acaba en `.firebasedatabase.app`) y ponerla en `SITIO`, en `js/nube.js`, sin la barra final. Subir el número de `CAJON` en `sw.js` y publicar.

Esa dirección no es una clave: puede estar a la vista. Lo que protege la tabla son las reglas.

## Qué permiten las reglas

- Leer las 100 mejores filas y añadir filas nuevas con el formato correcto. Desde el juego nadie puede cambiar ni borrar una fila.
- No pueden saber si unos puntos son de verdad: alguien con conocimientos podría mandar una marca inventada.
- Para quitar una marca o un nombre: consola de Firebase, **Datos**, abrir `puntos` y borrar la fila.

`j` son 16 letras al azar (10 del teléfono y 6 de la partida). Sirven para juntar las marcas de la misma persona y corregir el nombre. No se guarda ningún otro dato de quien juega.
