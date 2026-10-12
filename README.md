# TCS — Tareas del curso

Repositorio con las tareas del curso. Cada tarea está en su propia carpeta y tiene su README con la explicación del desarrollo y las capturas de pantalla.

**Autora:** Katherine Saico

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

---

## Tecnologías utilizadas

- **Frontend:** Vue 3, Vite, vue-router, vue-i18n, axios
- **Backend:** Node.js, Express, Sequelize, Socket.IO
- **Base de datos:** PostgreSQL
- **Servicios externos:** Open-Meteo
- **Hosting:** Netlify
