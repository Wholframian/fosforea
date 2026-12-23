# Fosforea

Juego de estrategia en tiempo real para el móvil. Haces crecer colonias luminosas en el fondo del mar, envías bancos de larvas y conquistas el arrecife. Funciona en el navegador, sin instalar nada, y también sin conexión.

- Campaña de 34 niveles en 5 zonas, con un jefe al final de cada una, cuatro objetivos (conquistar, resistir, dominar el centro y derrotar al jefe) y tres dificultades (fácil, medio y difícil) que valen para todos los modos.
- 1 vs 1 y 2 vs 2: en línea con código de sala, en el mismo móvil o contra la IA. Y escaramuzas de hasta 4 bandos.
- Mapas enormes con cámara y minimapa, reto diario y mejoras permanentes que se pagan con perlas.
- Rutas automáticas entre colonias.
- Colonias de cuatro tamaños y hasta cuatro niveles. Cinco tipos: anémona, medusa, concha, espinar y fortín.
- Cuatro unidades: larva, dardo, coraza y espina, cada una con sus ventajas.
- Poderes (oleada, escudo y estallido) que gastan energía, y perlas que la recargan.
- Corrientes, tinta, remolinos y erizos. Música y efectos generados en el momento.

## Controles

Se juega en horizontal: tu base a la izquierda, la selección junto al pulgar izquierdo y los poderes junto al derecho.

| Gesto | Acción |
| --- | --- |
| Tocar una colonia tuya | Selecciona sus larvas |
| Doble toque en una colonia tuya | Selecciona todas |
| Arrastrar sobre el agua | Selecciona las larvas del círculo |
| Tocar el destino | Envía la selección |
| Arrastrar desde tu colonia | Envía directamente |
| Arrastrar a otra colonia y mantener | Pone una ruta automática |
| Mantener pulsada una colonia tuya | Quita su ruta |
| Pellizcar | Acerca y mueve la cámara |

## Partidas en línea

Los móviles se conectan directamente entre sí (WebRTC). Para encontrarse usan el servidor público y gratuito de [PeerJS](https://peerjs.com), que no guarda nada de la partida. El anfitrión reparte las órdenes por turnos y todos simulan lo mismo, así que `js/sim.js` y `js/ai.js` deben seguir siendo deterministas: nada de `Math.random`, `Math.sin` ni `Math.hypot`. Para probar con un servidor local: `?peer=9100`.

## Publicar en GitHub Pages

En el repositorio: **Settings → Pages → Deploy from a branch → `main` / `(root)` → Save**. En un par de minutos estará en `https://<usuario>.github.io/fosforea/`. En Android, el menú de Chrome permite **Añadir a pantalla de inicio**.

## Desarrollo

Son archivos estáticos, sin compilación. `npm start` abre un servidor local y `npm test` juega todos los niveles con un bot para comprobar que se pueden ganar.

- `js/sim.js`: reglas y simulación. `js/ai.js`: rivales. `js/levels.js`: niveles.
- `js/render.js`: dibujo. `js/input.js`: gestos. `js/audio.js`: sonido. `js/net.js`: conexión. `js/perks.js`: mejoras. `js/main.js`: menús y bucle.

La tipografía Grandstander se distribuye con licencia OFL (`fonts/OFL.txt`), y PeerJS con licencia MIT (`vendor/peerjs-LICENSE`).

Los niveles nuevos se añaden siempre al final de `LEVELS`: su posición es el identificador con el que se guarda el progreso.
