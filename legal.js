// Términos de uso y política de privacidad. Cada párrafo se traduce completo desde data/en.json, pt.json y fr.json.
// Al cambiar algo importante, cambia la fecha y avísalo en la app antes de que aplique.
export const VIGE = '2026-12-27';

export const terms = () => [
  ['Qué es Ruta NYC', 'Es una herramienta gratuita para organizar viajes. No vende boletas, no hace reservas y no es una agencia de viajes.'],
  ['Sin relación con otras marcas', 'No está afiliada, patrocinada ni autorizada por la MTA, Google, la ciudad de Nueva York ni por los lugares que aparecen. Los nombres y las marcas son de sus dueños y se usan solo para identificarlos.'],
  ['La información es una guía', 'Los horarios, precios, rutas, tiempos, letras de sanidad y sugerencias pueden estar incompletos, desactualizados o equivocados. Confirma con cada lugar, con la MTA o con tu aerolínea antes de salir, comprar o reservar, y deja tiempo de sobra para los vuelos.'],
  ['Tus decisiones', 'Tú decides adónde ir y cómo. La app no reemplaza los avisos oficiales ni las indicaciones de seguridad. Si tienes alergias o una condición de salud, pregunta directamente en cada sitio.'],
  ['Hasta dónde respondemos', 'La app se ofrece gratis y como está. No prometemos que funcione siempre ni que no tenga errores. Hasta donde la ley lo permita, no respondemos por vuelos, reservas, gastos o planes que se pierdan por usarla. Nada de esto te quita los derechos que la ley te da como consumidor.'],
  ['Uso correcto', 'No la uses para algo ilegal, para dañar o saturar el servicio, para consultarla con programas de forma masiva ni para enviar mensajes ofensivos o datos de otras personas sin su permiso.'],
  ['Lo que escribes y compartes', 'Tus viajes y notas son tuyos. Si compartes un enlace, quien lo tenga puede ver lo que lleva, así que elige bien a quién se lo envías.'],
  ['Servicios de otros', 'Los mapas, la búsqueda, las fotos y los enlaces a Google, a la MTA o a cada lugar tienen sus propias condiciones y no dependen de nosotros.'],
  ['De quién es cada cosa', 'El código, el diseño y los textos de la app son de su autor. Los datos y las fotos de otros conservan su licencia, que está en Fuentes y licencias.'],
  ['Menores de edad', 'Si eres menor de edad, úsala con permiso de tu mamá, tu papá o la persona que te cuida.'],
  ['Cambios', 'Podemos mejorar, cambiar o cerrar la app. Si estos términos cambian en algo importante, lo avisamos aquí antes de que aplique. Si no estás de acuerdo, puedes dejar de usarla cuando quieras.'],
  ['Ley que aplica', 'Estos términos se rigen por la ley de Colombia, sin quitarte la protección que te dé la ley del país donde vives.'],
];

// who: datos del responsable en config.js. stats: si hay conteo de visitas. cf: si está publicada en Cloudflare
export const privacy = ({ who, stats, cf }) => [
  ['Lo que se queda en tu teléfono', 'Tus viajes, hotel, fechas, notas e idioma se guardan solo en este teléfono. Nosotros no los recibimos. Se borran si eliminas el viaje o los datos del navegador.'],
  ['Los enlaces que compartes', 'El viaje va dentro del enlace y no pasa por una base de datos nuestra. Quien tenga el enlace puede verlo.'],
  ['Cuando nos escribes', !cf ? 'En esta dirección no recibimos mensajes. Si nos escribes por GitHub, lo que pongas es público y lo guarda GitHub con sus propias condiciones.' : who ? 'Guardamos el tipo de mensaje, lo que escribes, el idioma y la versión de la app, y tu correo solo si lo pones y lo autorizas. Lo usamos para responderte, arreglar errores y mejorar la app. No pongas contraseñas, tarjetas ni datos de salud.' : 'Guardamos el tipo de mensaje, lo que escribes, el idioma y la versión de la app. Lo usamos para arreglar errores y mejorar la app. No te pedimos el nombre ni el correo. No pongas datos personales, contraseñas ni tarjetas.'],
  ['Las visitas', stats ? 'Contamos las visitas con Cloudflare Web Analytics, sin cookies y sin seguirte por otras páginas. Vemos datos agrupados, como cuántas visitas hay, desde qué país y si la app carga rápido.' : 'No contamos visitas ni usamos publicidad.'],
  ['Otros servicios', cf ? 'Para funcionar, tu navegador se conecta a otros servicios, que reciben tu dirección IP y lo que consultas: Cloudflare (esta página), OpenFreeMap y OpenStreetMap (mapa y direcciones), Photon y NYC GeoSearch (búsqueda), Wikimedia (fotos) y Google (el recuadro que aparece al abrir un lugar, con sus propias cookies).' : 'Para funcionar, tu navegador se conecta a otros servicios, que reciben tu dirección IP y lo que consultas: GitHub (esta página), OpenFreeMap y OpenStreetMap (mapa y direcciones), Photon y NYC GeoSearch (búsqueda), Wikimedia (fotos) y Google (el recuadro que aparece al abrir un lugar, con sus propias cookies).'],
  ['Tu ubicación', 'Si la activas, se usa en tu teléfono para mostrarte en el mapa. No se guarda ni se envía a nosotros.'],
  ...(cf ? [['Cuánto tiempo y dónde', 'Los mensajes se borran a los 12 meses, o antes si lo pides. Están en Cloudflare, que puede guardarlos fuera de Colombia. No vendemos ni regalamos tus datos.'],
  ['Tus derechos', 'Puedes conocer, actualizar, corregir y pedir que borremos tus datos, retirar la autorización que diste y pedir prueba de ella. Escríbenos y elige Mis datos. Respondemos las consultas en máximo 10 días hábiles y los reclamos en máximo 15. También puedes presentar una queja ante la Superintendencia de Industria y Comercio de Colombia.']] : [['Tus derechos', 'Aquí no guardamos datos tuyos, así que todo lo controlas desde tu teléfono. También puedes presentar una queja ante la Superintendencia de Industria y Comercio de Colombia.']]),
  ['Menores de edad', 'No pedimos datos de menores. Si un menor nos escribió con su correo, avísanos y lo borramos.'],
];
