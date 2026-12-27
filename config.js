// Mapa base de Google (opcional). Vacío, el mapa usa OpenFreeMap y Google Maps se abre dentro de cada lugar y trayecto.
// Para activarlo: 1) crea una clave de Maps JavaScript API y restríngela en Google Cloud a https://jgalba92.github.io/*,
// porque este archivo es público. 2) En la etiqueta Content-Security-Policy de index.html agrega
// https://maps.googleapis.com a script-src, connect-src e img-src, y https://maps.gstatic.com a img-src.
// mapsEmbedKey: clave gratuita de Maps Embed API para el recuadro con el puntaje de cada lugar, que es la vía oficial de Google.
// Vacía, usa el recuadro público de Google Maps. Restríngela igual, a esta página y solo a Maps Embed API.
window.RUTA = { googleMapsKey: '', mapsEmbedKey: '' };
