# TCS — Tareas del curso

Repositorio con las tareas del curso. Cada tarea está en su propia carpeta y tiene su README con la explicación del desarrollo y las capturas de pantalla.
---

## Índice

| Tarea | Tema | Enlace |
|-------|------|--------|
| Tarea 01 | desarrollo de una web con arquitectura web de n-capas | [Ver tarea 01](tarea01/) |
| Tarea 02 | Stateful vs Stateless | [Ver tarea 02](tarea02/) |
| Tarea 03 |Internacionalización en Java | [Ver tarea 03](tarea-03/) |
| Tarea 04 | Menú desplegable de idioma y validación de formularios con expresiones regulares | [Ver tarea 04](tarea04/) |
| Tarea 05 | Aplicación basada en componentes distribuidos: diagrama de componentes y consumo de un servicio externo | [Ver tarea 05](tarea05/) |
| Tarea 06 | Aplicación web publicada en Netlify | [Ver tarea 06](tarea06/) |
| Tarea 07 | WebSockets: actualización en tiempo real de placas y conductores | [Ver tarea 07](tarea07/) |
| Tarea 08 | Aplicación n-capas integrada: stateful y stateless, internacionalización, validación front-end y back-end, WebSockets | [Ver tarea 08](tarea08/) |
| Tarea 09 | Streams de objetos con Node.js | [Ver tarea 09](tarea09/) |
| Tarea 10 | Ejemplo de uso de Web Workers: carga de un CSV y visualización en una tabla HTML | [Ver tarea 10](tarea10/) |
| Tarea 11 | Uso de llamadas asíncronas en JavaScript: listas de regiones y países con tabla de idiomas | [Ver tarea 11](tarea11/) |
| Tarea 13 | Ejemplo de Producer / Consumer con RabbitMQ | [Ver tarea 13](tarea13/) |

---

## Detalle de cada tarea

### [Tarea 01 — desarrollo de una web con arquitectura web de n-capas ](tarea01/)
Aplicación web de agenda de contactos organizada en capas: presentación, lógica de negocio y datos.

### [Tarea 02 — Stateful vs Stateless](tarea02/)
2 funciones stateful y 2 funciones stateless en la aplicación desarrollada en la sesión anterior..

### [Tarea 03 — Internacionalización](tarea-03/)
Se agregó vue-i18n para mostrar la aplicación en español o inglés según el parámetro `?lang=` de la URL.

### [Tarea 04 — Idiomas y expresiones regulares](tarea04/)
Menú desplegable para elegir el idioma (español, inglés y portugués) y validación de los formularios con expresiones regulares.

### [Tarea 05 — Componentes distribuidos](tarea05/)
Diagrama de componentes de la aplicación y consumo del servicio externo Open-Meteo (clima) desde el frontend.

### [Tarea 06 — Netlify](tarea06/)
Creación de una cuenta en Netlify y publicación de una aplicación web similar al proyecto del curso.
Sitio publicado: https://quiet-pony-a83cae.netlify.app

### [Tarea 07 — WebSockets](tarea07/)
Se agregaron WebSockets (Socket.IO) para que las tablas de placas y conductores se actualicen en tiempo real en todos los navegadores abiertos, con avisos de los cambios y un contador de usuarios en línea.

### [Tarea 08 — Aplicación n-capas integrada](tarea08/)
Reúne en una sola aplicación todo lo trabajado: arquitectura n-capas, funciones stateful (bloqueo de edición y usuarios en línea) y stateless (validaciones), internacionalización en el front-end y el back-end, validación en ambas capas y WebSockets.

### [Tarea 09 — Streams de objetos](tarea09/)
Investigación sobre los streams de objetos en Node.js (`objectMode`) y un ejemplo que lee un CSV de placas, convierte cada fila en un objeto, la valida, le agrega datos calculados y guarda el resultado en un archivo JSON Lines usando `pipeline()`.

### [Tarea 10 — Web Workers](tarea10/)
Página que carga un archivo CSV y lo muestra en una tabla HTML paginada y con búsqueda. La lectura, el parseo, el filtro y la paginación se hacen en un Web Worker, de modo que la página no se congela ni con un archivo de 100 000 filas. Incluye el ZIP con los archivos y un PDF con las capturas.

### [Tarea 11 — Llamadas asíncronas](tarea11/)
Vista con dos listas desplegables encadenadas (región y país) y una tabla con los idiomas del país y su nombre nativo. Los datos se obtienen del servicio apicountries.com con `fetch` y `async/await`, con manejo de errores, cancelación de peticiones y caché.

### [Tarea 13 — Producer / Consumer con RabbitMQ](tarea13/)
Recreación del tutorial "Hello World!" de RabbitMQ en Python: un producer (`send.py`) envía mensajes a la cola `hello` y un consumer (`receive.py`) los recibe. RabbitMQ se ejecuta con la imagen oficial de Docker mediante `docker compose`.

---

## Tecnologías utilizadas

- **Frontend:** Vue 3, Vite, vue-router, vue-i18n, axios
- **Backend:** Node.js, Express, Sequelize, Socket.IO
- **Base de datos:** PostgreSQL
- **Mensajería:** RabbitMQ (Docker), Python con pika
- **Servicios externos:** Open-Meteo
- **Hosting:** Netlify
