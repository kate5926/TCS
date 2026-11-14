# Tarea 11 — Uso de llamadas asíncronas en JavaScript

Vista con **dos listas desplegables encadenadas** (Región y País) y una **tabla con los idiomas** del país elegido: nombre del idioma (*language*) y su nombre nativo (*native name*).
Todos los datos se obtienen de un servicio web con **llamadas asíncronas** usando `fetch` y `async/await`.

---

## Servicio utilizado

Se usó la alternativa propuesta, **apicountries.com**, porque la API `restcountries.com/v3.1` ya fue dada de baja: ahora redirige a un aviso que pide migrar a su versión v5, y esa versión exige una clave de API.

Las direcciones de apicountries.com (`www.apicountries.com/...`) redirigen a **countries.dev**. La página llama directamente a `https://countries.dev`, porque esa redirección no incluye la cabecera CORS y el navegador bloquearía la petición.

| Momento | Petición | Respuesta |
|---------|----------|-----------|
| Al abrir la página | `GET /regions` | Lista de regiones: `["Africa", "Americas", "Asia", ...]` |
| Al elegir una región | `GET /region/{region}` | Países de la región; se usan `name` y `alpha3Code` |
| Al elegir un país | `GET /alpha/{codigo}` | Datos del país, incluido `languages: [{ name, nativeName, iso639_1, iso639_2 }]` |

La lista de regiones también se carga desde el servicio (no es estática), y sus nombres se muestran en español.

---

## Funcionamiento

```mermaid
sequenceDiagram
    participant U as Usuario
    participant V as Vista (app.js)
    participant S as countries.dev

    V->>S: GET /regions
    S-->>V: regiones
    V->>V: Llena la lista Región
    U->>V: Elige "América"
    V->>S: GET /region/Americas
    S-->>V: 57 países
    V->>V: Recarga la lista País
    U->>V: Elige "Peru"
    V->>S: GET /alpha/PER
    S-->>V: datos del país
    V->>V: Muestra la tabla de idiomas
```

Ejemplo de una de las funciones asíncronas:

```js
async function cargarPaises(region) {
  mostrarEstado('Cargando países...', true);
  try {
    const datos = await ApiPaises.obtenerPaisesDeRegion(region, controladorPaises.signal);
    llenarSelect(el.pais, datos.map((p) => ({ valor: p.alpha3Code, texto: p.name })), 'Selecciona un país');
    el.pais.disabled = false;
  } catch (error) {
    mostrarError(error.message, () => cargarPaises(region));
  }
}
```

Detalles:

- **`await`** espera la respuesta sin congelar la página; mientras tanto se muestra un indicador de carga y la lista País queda deshabilitada.
- **Manejo de errores** con `try/catch`: sin conexión, tiempo agotado (10 s) o respuesta distinta de 200 muestran un mensaje con el botón *Reintentar*.
- **Cancelación con `AbortController`**: si el usuario cambia de región antes de que llegue la respuesta anterior, esa petición se cancela para que no reemplace la lista con datos de otra región.
- **Caché**: los países de cada región se guardan en un `Map`; si se vuelve a elegir la misma región, no se hace otra petición.
- Panel **"Llamadas a la API"** que registra cada petición con su código de estado y su tiempo de respuesta.

### Archivos

```
tarea11/web/
├── index.html        # vista: listas, tabla y registro de llamadas
├── css/estilos.css
└── js/
    ├── api.js        # funciones asíncronas que llaman al servicio (fetch)
    └── app.js        # eventos de las listas y dibujo de la tabla
```

### Cómo ejecutarla

Abrir `tarea11/web/index.html` en el navegador (doble clic o *Live Server*). Necesita conexión a internet.

---

## Capturas del resultado

### 1. Al abrir la página

Las regiones se cargaron con `GET /regions`. La lista País está deshabilitada hasta que se elija una región.

![Inicio](docs/img/1-inicio.png)

### 2. Región seleccionada: América

Al elegir la región se recarga la lista País con los 57 países de América (`GET /region/Americas`).

![Región América](docs/img/2-region-america.png)

### 3. País seleccionado: Perú

Al elegir el país se consulta `GET /alpha/PER` y se muestra la tabla con el idioma y su nombre nativo.

![Perú](docs/img/3-peru.png)

### 4. Bolivia: varios idiomas

Bolivia tiene tres idiomas: español, aimara (*aymar aru*) y quechua (*Runa Simi*).

![Bolivia](docs/img/4-bolivia.png)

### 5. Asia: India

Los nombres nativos se muestran en su propia escritura (*हिन्दी*).

![India](docs/img/5-india.png)

### 6. África: Gambia

![Gambia](docs/img/6-gambia.png)

### 7. Caché

Al volver a elegir América la lista se llena desde la caché: el registro no muestra ninguna petición nueva.

![Caché](docs/img/7-cache.png)

### 8. Error sin conexión

Con la conexión desactivada, al elegir Europa la petición falla y se muestra el mensaje de error con el botón *Reintentar*.

![Error sin conexión](docs/img/8-error-sin-conexion.png)
