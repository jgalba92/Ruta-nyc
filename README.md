# Ruta NYC

Planificador de viajes a Nueva York para el celular: https://jgalba92.github.io/Ruta-nyc/

Pones tu hotel y la app calcula cada día desde ahí: qué metro tomar, en qué dirección, dónde bajar y dónde hacer transbordo. Puedes crear varios itinerarios, editarlos por día, decir cuántas veces quieren comer y qué no se quieren perder, buscar cualquier lugar y usar planes listos por zona.

## Cómo funciona

No tiene servidor. Todo corre en el navegador y los itinerarios se guardan en cada teléfono. Para pasarle uno a alguien se usa **Compartir**: el enlace lleva el itinerario adentro. Se puede mandar el viaje completo o un solo día, por WhatsApp, como texto o como imagen.

| Archivo | Qué hace |
| --- | --- |
| `app.js` | Interfaz, mapa, búsqueda y edición |
| `router.js` | Rutas de metro y avisos de la MTA |
| `plan.js` | Horarios, orden de paradas, generador de planes y enlace para compartir |
| `share.js` | Copia sin datos personales, versión en texto y versión en imagen |
| `mosaic.js` | Skyline en teselas de la cabecera |
| `mapstyle.js` | Colores del mapa base |
| `data/subway.json` | Red de metro sacada del GTFS oficial de la MTA |
| `data/places.json` | Lugares, planes por zona y consejos con su fuente |
| `data/osm.json` | Hoteles, comida y atracciones de OpenStreetMap para buscar sin conexión |
| `config.js` | Clave opcional de Google Maps |

## Google como mapa base

Cada lugar y cada trayecto ya se abre en Google Maps dentro de la app, sin clave. Si además quieres que el mapa principal sea el de Google, crea una clave de Maps JavaScript API en Google Cloud, restríngela a `https://jgalba92.github.io/*` y sigue los pasos de `config.js`.

## Privacidad y seguridad

- El itinerario vive en el teléfono y en los enlaces que cada quien comparte. El enlace no va cifrado: quien lo tenga ve hotel, fechas y notas. Para mandarlo a alguien que no viaja contigo usa la opción **Otra persona**, que quita esos datos.
- La parte del enlace que lleva el itinerario va después de `#`, así que el navegador no la envía a ningún servidor.
- Todo lo que llega por un enlace, un archivo o una búsqueda se valida y se muestra como texto. Una política de contenido (CSP) impide ejecutar código ajeno y limita las conexiones a los servicios que usa la app.
- Salen a terceros: lo que se busca con "Buscar en internet" (Photon o Nominatim), las direcciones con número (NYC GeoSearch), el nombre del lugar que se abre (Google Maps y Wikipedia) y la zona del mapa que se mira (OpenFreeMap).
- Este repositorio es público: no subas aquí itinerarios reales.

## Fuentes

Metro y avisos: MTA. Mapa base: OpenFreeMap con datos de OpenStreetMap. Búsqueda: OpenStreetMap y Photon. Letras: Jost y Figtree (licencia OFL). Direcciones: NYC GeoSearch. Fotos: Wikipedia. Lugares y horarios revisados el 26 de diciembre de 2026.
