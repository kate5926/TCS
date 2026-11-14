// Capa de acceso al servicio de países.
// Todas las funciones son asíncronas: devuelven una Promesa que se resuelve con los datos.
//
// Servicio: apicountries.com. Sus URLs (www.apicountries.com/...) redirigen a countries.dev,
// pero esa redirección no incluye la cabecera CORS y el navegador la bloquearía,
// por eso se llama directamente a countries.dev.

const ApiPaises = (() => {
  const URL_BASE = 'https://countries.dev';
  const TIEMPO_MAXIMO_MS = 10000;

  // Se avisa a quien quiera escuchar cada vez que termina una petición (para el registro en pantalla).
  let alTerminarPeticion = () => {};

  async function pedir(ruta, señalCancelacion) {
    const url = URL_BASE + ruta;
    const inicio = performance.now();

    // La petición se cancela si pasa el tiempo máximo o si quien llama la cancela.
    const señales = [AbortSignal.timeout(TIEMPO_MAXIMO_MS)];
    if (señalCancelacion) señales.push(señalCancelacion);
    const señal = AbortSignal.any ? AbortSignal.any(señales) : señalCancelacion;

    try {
      const respuesta = await fetch(url, { signal: señal });
      const ms = Math.round(performance.now() - inicio);
      alTerminarPeticion({ url, estado: respuesta.status, ok: respuesta.ok, ms });

      if (!respuesta.ok) {
        throw new Error(`El servicio respondió ${respuesta.status} para ${ruta}`);
      }
      return await respuesta.json();
    } catch (error) {
      if (error.name === 'AbortError' && señalCancelacion?.aborted) throw error; // cancelada a propósito
      if (error.name === 'TimeoutError') {
        alTerminarPeticion({ url, estado: 'timeout', ok: false, ms: TIEMPO_MAXIMO_MS });
        throw new Error('El servicio tardó demasiado en responder.');
      }
      if (error instanceof TypeError) {
        alTerminarPeticion({ url, estado: 'sin conexión', ok: false, ms: Math.round(performance.now() - inicio) });
        throw new Error('No se pudo conectar con el servicio de países. Revisa tu conexión a internet.');
      }
      throw error;
    }
  }

  return {
    // GET /regions  ->  ["Africa", "Americas", ...]
    obtenerRegiones: () => pedir('/regions'),

    // GET /region/{region}  ->  [{ name, alpha3Code, ... }, ...]
    obtenerPaisesDeRegion: (region, señal) => pedir('/region/' + encodeURIComponent(region), señal),

    // GET /alpha/{codigo}  ->  { name, nativeName, languages: [{ name, nativeName, iso639_1, iso639_2 }], ... }
    obtenerPais: (codigo, señal) => pedir('/alpha/' + encodeURIComponent(codigo), señal),

    alTerminar(funcion) {
      alTerminarPeticion = funcion;
    },
  };
})();
