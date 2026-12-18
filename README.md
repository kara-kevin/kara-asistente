# Kara Asistente

Prototipo **PWA** negro/rojo de Kara, equivalente en estructura a Kara OBD2: wake **«Kara, un favor»**, reconocimiento y síntesis de voz en español (es-MX) y comandos de **WhatsApp**, **llamar** y **OBD2**.

## Probar

GitHub Pages: https://kara-kevin.github.io/kara-asistente/

1. Abre el enlace en Chrome o Edge y permite el micrófono.
2. Toca **Escuchar** o el orbe rojo.
3. Di **«Kara, un favor»** y después el comando, o todo junto.
4. Si el navegador ofrece **Instalar app**, puedes agregarla a la pantalla de inicio.

## Comandos de ejemplo

- `Kara, un favor, manda WhatsApp a Kevin que ya voy en camino`
- `Kara, un favor, WhatsApp al 5215512345678 que ya voy`
- `Kara, un favor, llama a Kevin`
- `Kara, un favor, llama al 5215512345678`
- `Kara, un favor, abre OBD2`
- `Kara, un favor, ¿qué hora es?`
- `Kara, un favor, ayuda`

También funciona escribir el comando en la caja de texto, sin micrófono.

## Contactos

Guarda nombre y teléfono en la propia app para decir «llama a…» o «WhatsApp a…». Los contactos se quedan solo en ese dispositivo (`localStorage`); para WhatsApp usa lada de país (ej. `52` + 10 dígitos en México).

## Seguridad y límites del prototipo

- Kara **no envía mensajes ni hace llamadas sola**: abre WhatsApp o el marcador para que confirmes.
- La escucha continua depende del navegador: el reconocimiento de voz web requiere permiso de micrófono, conexión y un navegador compatible (Chrome/Edge). No es un wake word nativo del sistema operativo.
- El comando OBD2 abre [Kara OBD2](https://kara-kevin.github.io/kara-obd2/).

## Archivos

- `index.html` — interfaz
- `styles.css` — tema negro/rojo
- `app.js` — wake, voz y comandos
- `manifest.webmanifest` + `sw.js` + `icon.svg` — PWA instalable y caché sin conexión
