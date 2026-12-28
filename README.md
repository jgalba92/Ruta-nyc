# Ruta NYC

Planificador de viajes a Nueva York para el celular: https://ruta-nyc.app-ruta.workers.dev/

La dirección anterior, https://jgalba92.github.io/Ruta-nyc/, sigue activa y en Mis itinerarios deja llevar el viaje a la nueva

Pones tu hotel, las fechas, los vuelos y lo que ya tienes reservado, dices qué quieres hacer cada día y la app arma el resto: qué queda cerca, dónde comer y qué pedir, qué metro tomar, en qué dirección y dónde bajar. Puedes crear varios itinerarios, editarlos por día, buscar cualquier lugar y usar planes listos por zona.

## Cómo funciona

Todo corre en el navegador. En Cloudflare, los viajes se guardan en el perfil de cada persona y el teléfono solo lleva una copia para usar sin internet mientras la sesión está abierta. En GitHub Pages no hay perfiles y los itinerarios se guardan en cada teléfono. Para pasarle uno a alguien se usa **Compartir**: el enlace lleva el itinerario adentro. Se puede mandar el viaje completo o un solo día, por WhatsApp, como PDF, como texto o como imagen.

| Archivo | Qué hace |
| --- | --- |
| `app.js` | Interfaz, mapa, búsqueda y edición |
| `router.js` | Rutas de metro |
| `plan.js` | Horarios, orden de paradas, generador de planes y enlace para compartir |
| `share.js` | Copia sin datos personales, versión en texto y versión en imagen |
| `pdf.js` | Escribe el PDF en el teléfono, sin librerías |
| `i18n.js` | Idiomas: traduce la interfaz con `data/<idioma>.json` |
| `mosaic.js` | Skyline en teselas de la cabecera |
| `mapstyle.js` | Colores del mapa base |
| `data/en.json`, `pt.json`, `fr.json` | Traducciones: frase en español y su versión |
| `data/subway.json` | Red de metro sacada del GTFS que publica la MTA |
| `data/alerts.json` | Copia de los avisos de servicio de la MTA, con su fecha |
| `data/places.json` | Lugares, planes por zona y consejos con su fuente, y autor y licencia de cada foto |
| `data/osm.json` | Hoteles, comida y atracciones de OpenStreetMap para buscar sin conexión |
| `legal.js` | Términos de uso y política de privacidad |
| `config.js` | Claves opcionales de Google, conteo de visitas y datos de quien responde por la app |
| `cuenta.js` | Mantiene iguales el perfil y los teléfonos, y une los cambios de varias personas |
| `worker/index.js` | Recibe los mensajes de Escríbenos en Cloudflare |
| `worker/cuentas.js` | Perfiles: entrar con Google o con un código por correo, viajes cifrados e invitaciones |
| `worker/vigia.js` | Cuenta señales de ataque y le avisa al dueño |
| `entrar.html`, `entrar.js` | Página del código por correo |
| `.github/vigila.mjs` | Revisa la app publicada desde afuera |
| `wrangler.jsonc` | Configuración de Cloudflare |
| `_headers` | Protecciones que Cloudflare agrega a cada respuesta |
| `.assetsignore` | Archivos del repositorio que no se publican |
| `vendor/LICENSES.txt` | Licencias del código y las letras de terceros |

### Cuánto cabe en un día

`plan.js` suma visitas, trayectos y comidas contra la hora tope (10 p. m. si nadie la cambia) o la salida al aeropuerto. Con eso la app avisa antes de alargar un día, reparte varias cosas a la vez (`spread`) y descarga un día que no da más (`relieve`). `review.js` revisa el viaje completo y propone cambios con su motivo; ninguno se aplica sin tocar el botón.

Los cálculos largos son generadores (`roomG`, `relieveG`, `spreadG`, `reviewG`) que `work()` ejecuta en pedazos de unos 24 ms, para que la pantalla no se congele. Cada día guarda su hora de salida (`at`) y su hora tope (`till`); `fx` indica que la salida la eligió la persona.

## Publicar en Cloudflare

En el panel de Cloudflare: Workers & Pages, Create application, conectar GitHub, elegir solo este repositorio y Save and Deploy. No hay que cambiar ninguna opción: `wrangler.jsonc` ya trae el nombre, los archivos y la base de datos, que se crea sola la primera vez. Desde ahí cada cambio en `main` se publica solo, y GitHub Pages sigue funcionando igual.

- **Mensajes:** quedan en la base D1, tabla `mensajes`. Se leen en el panel con `SELECT * FROM mensajes ORDER BY id DESC`. Una tarea semanal borra los que cumplen doce meses.
- **Visitas:** se crea el sitio en Web Analytics, se pone el token en `vistas` de `config.js` y se agregan los dos dominios que dice ahí a la CSP. No carga cuando la página se abre con un viaje dentro del enlace.
- **Correo de contacto:** al llenar `legal` en `config.js` la política muestra quién responde y el formulario empieza a pedir correo, con autorización.
- **Probar en el computador:** `npm ci` y `npx wrangler dev`.

## Activar los perfiles

Están apagadas hasta que existan estas tres cosas. Sin ellas la app no muestra nada de perfiles y guarda en el teléfono.

1. **Responsable:** nombre y correo en `legal` de `config.js`.
2. **Google:** en Google Cloud, un cliente OAuth de tipo aplicación web con la dirección de retorno `https://TU-DIRECCION/api/entrar/google/vuelta` y solo los permisos `openid` y `email`.
3. **Variables del Worker** en Cloudflare, Settings, Variables and Secrets: `GOOGLE_ID`, `GOOGLE_SECRETO` y `CLAVE` (una frase al azar de 32 letras o más), las tres de tipo Secret. Guarda una copia de `CLAVE` en un gestor de contraseñas: con ella se cifran los viajes y sin ella no se pueden leer. Ninguna va en este repositorio.

Antes de activarlas, pon la fecha real en `VIGE` (`legal.js`) y la misma en `TERMINOS` (`worker/cuentas.js`). Al cambiar de dominio se agrega la nueva dirección de retorno en Google.

### Código por correo, para quien no usa Google

Aparece como un enlace pequeño debajo del botón de Google. Necesita dominio propio y Workers Paid, porque el plan gratis de Cloudflare solo envía a tu propio correo.

1. En Email Service, agregar el dominio para enviar.
2. En Turnstile, crear un widget de tipo Managed para la dirección de la app.
3. En `wrangler.jsonc`, quitar las dos barras de la línea `send_email`.
4. Variables del Worker, de tipo Secret: `CORREO_DE` (por ejemplo `hola@TU-DOMINIO`), `TURNSTILE_SITIO` (la clave del sitio) y `TURNSTILE` (la clave secreta).

El código tiene 6 números, dura 10 minutos, sirve una vez, solo en el navegador que lo pidió, y se anula a los 5 intentos. Hay máximo 4 por correo y 100 en total al día (`MAX` en `worker/cuentas.js`). Los correos de Gmail entran siempre con Google.

Cómo funciona:

- **Sin contraseñas propias.** La sesión es una cookie que la página no puede leer y en la base solo queda su huella.
- **Sin perfil** el viaje dura mientras la página esté abierta. Los que ya estaban en un teléfono antes de los perfiles se quedan ahí hasta que la persona cree el suyo.
- **Versiones.** Un teléfono nunca pisa lo que cambió otro. Si dos personas cambian días distintos, se unen los cambios. Si tocaron lo mismo, quedan las dos versiones.
- **Compartir.** El dueño crea una invitación, para cambiar o solo ver, que sirve por 7 días y viaja en la parte del enlace que no llega al servidor. Cada invitado ve el viaje con un número propio. El dueño puede cambiar permisos, quitar personas y desactivar invitaciones.
- **Borrar.** El dueño elimina el viaje para todos. Quien fue invitado solo sale. Al borrar el perfil se van sus viajes, también de los perfiles de los demás.

## Vigilancia y avisos

**Desde afuera, varias veces al día.** `.github/workflows/vigila.yml` revisa que la app responda, que cada archivo publicado sea idéntico al del repositorio, que las protecciones sigan puestas, que no haya archivos privados a la vista y que las librerías no tengan fallas conocidas. Si algo no cuadra abre un issue que menciona al dueño, y GitHub le escribe al correo. No hay que configurar nada. Está pedida cada media hora, pero GitHub no garantiza los turnos y puede atrasarse horas: si urge, pestaña Actions, Vigilancia, Run workflow.

**Desde adentro, cada 10 minutos.** `worker/vigia.js` suma señales de ataque: demasiadas solicitudes, entradas falsas con Google, códigos adivinados, intentos de abrir viajes ajenos, otras páginas que se hacen pasar por la app, robots que buscan archivos secretos, errores internos, perfiles creados en masa y base casi llena. Guarda cuántas hubo y a qué hora, nunca de quién. Avisa una vez cada 6 horas por tipo y manda un resumen los lunes. Los avisos salen por:

- **Celular:** instalar la app ntfy, suscribirse a un canal con un nombre largo y al azar, y poner ese nombre en la variable `AVISO_CANAL` (Secret). El nombre funciona como contraseña del canal.
- **Correo:** con dominio propio, activar `send_email` y poner `AVISO_DE` y `AVISO_A` (tu correo, verificado en Email Service). Es gratis.

**Ataques masivos.** Cloudflare los frena solo. Para que además avise: Notifications, Add, HTTP DDoS Attack Alert.

### Si hay un ataque

1. **Parar:** crear la variable `PAUSA` con el valor `si`. Nadie entra ni guarda, la app sigue abriendo y cada teléfono conserva su copia. Al borrarla todo sigue igual. Con dominio propio también está Under Attack Mode.
2. **Cerrar puertas:** cambiar la contraseña y cerrar sesiones en Google, GitHub y Cloudflare, y revisar quién hizo la última publicación.
3. **Cambiar claves:** crear un `GOOGLE_SECRETO` nuevo. Para `CLAVE`, pasar la actual a `CLAVE_ANTES` y poner una nueva; cada viaje se cifra con la nueva la próxima vez que se guarda. Para sacar a todos: `DELETE FROM sesiones` en la base.
4. **Recuperar:** D1 permite volver a cualquier minuto de los últimos 7 días (Time Travel).
5. **Avisar:** si alguien vio datos personales, contarles a las personas afectadas y revisar con un abogado el reporte a la SIC.

## Google como mapa base

Cada lugar y cada trayecto ya se abre en Google Maps dentro de la app, sin clave. Si además quieres que el mapa principal sea el de Google, crea una clave de Maps JavaScript API en Google Cloud, restríngela a `https://ruta-nyc.app-ruta.workers.dev/*` y sigue los pasos de `config.js`. Ahí mismo puedes poner una clave gratuita de Maps Embed API para que el recuadro con el puntaje de cada lugar use la vía oficial de Google.

## Privacidad y seguridad

- Sin perfil, el itinerario vive en el navegador y en los enlaces que cada quien comparte. Con perfil, llega cifrado a la base de datos. El enlace no va cifrado: quien lo tenga ve hotel, fechas y notas. Para mandarlo a alguien que no viaja contigo usa la opción **Otra persona**, que quita esos datos.
- La parte del enlace que lleva el itinerario va después de `#`, así que el navegador no la envía a ningún servidor.
- Todo lo que llega por un enlace, un archivo o una búsqueda se valida y se muestra como texto. Una política de contenido (CSP) impide ejecutar código ajeno y limita las conexiones a los servicios que usa la app.
- Salen a terceros: lo que se busca con "Buscar en internet" (Photon o Nominatim), las direcciones con número (NYC GeoSearch), el nombre del lugar que se abre (Google Maps y Wikipedia) y la zona del mapa que se mira (OpenFreeMap).
- Este repositorio es público: no subas aquí itinerarios reales.

## Fuentes y licencias

- **Metro:** horarios y avisos obtenidos de la MTA y guardados en este sitio, porque sus condiciones no permiten que una app los lea directo de sus servidores. Este proyecto no está afiliado ni autorizado por la MTA y no usa sus logos, su mapa ni los círculos de las líneas. Los datos pueden no estar al día.
- **Mapa y lugares:** © colaboradores de OpenStreetMap. `data/osm.json` se deriva de OpenStreetMap y se entrega bajo la licencia ODbL. Teselas de OpenFreeMap.
- **Fotos:** Wikimedia Commons. En `img/` hay copias reducidas; cada una conserva la licencia de su original. Autor y licencia aparecen debajo de cada foto y en Guía, Autores de las fotos.
- **Sanidad:** letra de la última inspección según los datos abiertos del Departamento de Salud de Nueva York (`data/grades.json`, con su fecha).
- **Precios:** por adulto, revisados en diciembre de 2026. Los de restaurantes son un rango estimado.
- **Puntajes y reseñas:** los muestra Google en su propio recuadro. No se guardan ni se copian.
- **Búsqueda:** Photon, Nominatim y NYC GeoSearch.
- **Letras y librerías:** Jost y Figtree (OFL), Leaflet, MapLibre GL y SortableJS. Los textos completos están en `vendor/LICENSES.txt`.

Lugares y horarios revisados el 26 de diciembre de 2026.
