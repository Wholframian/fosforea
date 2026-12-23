# Fosforea

Juego de estrategia en tiempo real para el móvil. Haces crecer colonias luminosas en el fondo del mar, envías bancos de larvas y conquistas el arrecife. Funciona en el navegador, sin instalar nada, y también sin conexión.

- Campaña de 24 niveles en 4 zonas, con tres tipos de objetivo: conquistar, resistir y dominar el centro.
- Escaramuzas con mapas aleatorios, de 1 a 3 rivales y 4 dificultades.
- Colonias con niveles, viveros y fortines. Corrientes, tinta, remolinos y erizos.
- Música y efectos generados en el momento.

## Controles

| Gesto | Acción |
| --- | --- |
| Tocar una colonia tuya | Selecciona sus larvas |
| Doble toque en una colonia tuya | Selecciona todas |
| Arrastrar sobre el agua | Selecciona las larvas del círculo |
| Tocar el destino | Envía la selección |
| Arrastrar desde tu colonia | Envía directamente |
| Pellizcar | Acerca y mueve la cámara |

## Publicar en GitHub Pages

En el repositorio: **Settings → Pages → Deploy from a branch → `main` / `(root)` → Save**. En un par de minutos estará en `https://<usuario>.github.io/fosforea/`. En Android, el menú de Chrome permite **Añadir a pantalla de inicio**.

## Desarrollo

Son archivos estáticos, sin compilación. `npm start` abre un servidor local y `npm test` juega todos los niveles con un bot para comprobar que se pueden ganar.

- `js/sim.js`: reglas y simulación. `js/ai.js`: rivales. `js/levels.js`: niveles.
- `js/render.js`: dibujo. `js/input.js`: gestos. `js/audio.js`: sonido. `js/main.js`: menús y bucle.

La tipografía Grandstander se distribuye con licencia OFL (`fonts/OFL.txt`).
