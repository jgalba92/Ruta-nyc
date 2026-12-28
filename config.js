// Mapa base de Google (opcional). Vacío, el mapa usa OpenFreeMap y Google Maps se abre dentro de cada lugar y trayecto.
// Para activarlo: 1) crea una clave de Maps JavaScript API y restríngela en Google Cloud a https://ruta-nyc.app-ruta.workers.dev/*,
// porque este archivo es público. 2) En la etiqueta Content-Security-Policy de index.html agrega
// https://maps.googleapis.com a script-src, connect-src e img-src, y https://maps.gstatic.com a img-src.
// mapsEmbedKey: clave gratuita de Maps Embed API para el recuadro con el puntaje de cada lugar, que es la vía oficial de Google.
// Vacía, usa el recuadro público de Google Maps. Restríngela igual, a esta página y solo a Maps Embed API.
// vistas: token de Cloudflare Web Analytics, que no es secreto. Al ponerlo, agrega en las dos Content-Security-Policy
// (index.html y _headers) https://static.cloudflareinsights.com a script-src y https://cloudflareinsights.com a connect-src.
// La política de privacidad cambia sola para contar que hay conteo de visitas.
// principal: dirección oficial de la app. Al comprar un dominio, se cambia aquí y en las etiquetas og: de index.html.
// legal: quién responde por los datos, como pide la ley 1581 de 2012. Mientras falten nombre y correo, el formulario
// Escríbenos no pide el correo de nadie. Este archivo es público: usa un correo solo para la app, no el personal.
window.RUTA = { googleMapsKey: '', mapsEmbedKey: '', vistas: '', principal: 'https://ruta-nyc.app-ruta.workers.dev/', legal: { responsable: '', direccion: '', correo: '', telefono: '' } };
