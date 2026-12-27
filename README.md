# Ruta NYC

Planificador de viajes a Nueva York para el celular: https://jgalba92.github.io/Ruta-nyc/

Pones tu hotel y la app calcula cada día desde ahí: qué metro tomar, en qué dirección, dónde bajar y dónde hacer transbordo. Puedes crear varios itinerarios, editarlos, buscar cualquier lugar y usar planes listos por zona.

## Cómo funciona

No tiene servidor. Todo corre en el navegador y los itinerarios se guardan en cada teléfono. Para pasarle uno a alguien se usa **Compartir**: el enlace lleva el itinerario adentro.

| Archivo | Qué hace |
| --- | --- |
| `app.js` | Interfaz, mapa, búsqueda y edición |
| `router.js` | Rutas de metro y avisos de la MTA |
| `plan.js` | Horarios, orden de paradas, generador de planes y enlace para compartir |
| `data/subway.json` | Red de metro sacada del GTFS oficial de la MTA |
| `data/places.json` | Lugares, planes por zona y consejos con su fuente |
| `data/osm.json` | Hoteles, comida y atracciones de OpenStreetMap para buscar sin conexión |
| `config.js` | Clave opcional de Google Maps |

## Google como mapa base

Cada lugar y cada trayecto ya se abre en Google Maps dentro de la app, sin clave. Si además quieres que el mapa principal sea el de Google, crea una clave de Maps JavaScript API en Google Cloud, restríngela a `https://jgalba92.github.io/*` y pégala en `config.js`.

## Fuentes

Metro y avisos: MTA. Mapa base y parte de la búsqueda: OpenStreetMap y Photon. Direcciones: NYC GeoSearch. Fotos: Wikipedia. Lugares y horarios revisados el 26 de diciembre de 2026.
