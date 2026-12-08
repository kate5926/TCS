# Tarea 14 — Proyecto final: aplicación n-capas

Versión final de la aplicación **Registro de Placas y Conductores**, construida sobre una **arquitectura n-capas**. Parte del avance presentado en el parcial ([tarea 08](../tarea08/)) y agrega las tecnologías pedidas para el proyecto final.

> El informe técnico detallado, con la ubicación de cada tecnología en el código, fragmentos, diagramas y capturas, está en [FINAL_EXPLICACION_KATHE.md](FINAL_EXPLICACION_KATHE.md) (versión PDF: [FINAL_EXPLICACION_KATHE.pdf](FINAL_EXPLICACION_KATHE.pdf); versión LaTeX: [informe-latex/](informe-latex/)).

| Requisito | Entrega | Dónde se explica |
|-----------|---------|------------------|
| Arquitectura n-capas | Parcial y final | [Sección 1](#1-arquitectura-n-capas) |
| **Servicios REST** | **Final** | [Sección 2](#2-servicios-rest) |
| **JWT** | **Final** | [Sección 3](#3-jwt-json-web-token) |
| **Web Workers** | **Final** | [Sección 4](#4-web-workers) |
| **Uso de llamadas asíncronas** | **Final** | [Sección 5](#5-llamadas-asíncronas) |
| Funciones stateful y stateless | Parcial | [Sección 6](#6-tecnologías-del-parcial) |
| Internacionalización | Parcial | [Sección 6](#6-tecnologías-del-parcial) |
| Validación front-end y back-end | Parcial | [Sección 6](#6-tecnologías-del-parcial) |
| WebSockets | Parcial | [Sección 6](#6-tecnologías-del-parcial) |

---

## Tecnologías

| Capa | Tecnologías |
|------|-------------|
| Presentación (front-end) | Vue 3, Vite, vue-router, vue-i18n, axios, socket.io-client, **Web Workers** |
| Lógica de negocio (back-end) | Node.js, Express (**API REST**), Socket.IO, **jsonwebtoken**, **bcryptjs** |
| Acceso a datos | Sequelize (ORM) |
| Base de datos | PostgreSQL |
| Servicio externo | Open-Meteo (clima) |

### Qué se agregó respecto al parcial

| Nuevo | Para qué |
|-------|----------|
| Inicio de sesión y registro de usuarios | Solo los usuarios autenticados pueden usar la aplicación |
| Tabla `usuarios` con roles **admin** y **operador** | El operador registra y edita; solo el admin puede eliminar |
| JWT en la API REST y en los WebSockets | Cada petición y cada conexión en tiempo real lleva el token |
| `GET /api/placas/:id` y `GET /api/conductores/:id`, 404 en JSON, error 400 para JSON mal formado | La API queda completa como recurso REST |
| Vista **Importar placas** | Carga un CSV, lo valida en un **Web Worker** y registra las placas con **llamadas asíncronas** |
| Panel **Llamadas asíncronas** en Inicio | Carga cuatro servicios en paralelo y muestra el tiempo de cada uno |
| El bloqueo de edición y "En línea" muestran **nombres de usuario** | Antes solo se veía "otro usuario" |

---

## 1. Arquitectura n-capas

La aplicación conserva las tres capas del parcial. Las piezas nuevas se ubicaron en la capa que les corresponde:

```mermaid
flowchart TB
    subgraph P["Capa de presentación — Front-end (Vue, puerto 5173)"]
        vistas["Vistas<br/>Login · Inicio · Placas · Importar · Conductores · Clima"]
        worker["Web Worker<br/>importarPlacas.worker.js"]
        sesion["sesion.js · auth.js<br/>(guarda el JWT)"]
        clientes["api.js (REST + JWT) · socket.js (WebSocket + JWT)"]
    end

    subgraph N["Capa de lógica de negocio — Back-end (Express, puerto 3000)"]
        mw["middleware<br/>idioma · autenticar (JWT) · autorizar (rol)"]
        routes["routes<br/>/api/auth · /api/placas · /api/conductores"]
        ctrl["controllers"]
        svc["services<br/>authService · placaService · conductorService"]
        sl["Stateless<br/>validacionesService"]
        sf["Stateful<br/>bloqueoService · usuariosEnLineaService"]
        ws["realtime/socket.js<br/>(Socket.IO, verifica el JWT)"]
    end

    subgraph D["Capa de acceso a datos"]
        repo["repositories"]
        models["models (Sequelize)<br/>Placa · Conductor · Usuario"]
    end

    db[("PostgreSQL")]

    vistas --> worker
    vistas --> sesion --> clientes
    clientes -- "HTTP + Authorization: Bearer" --> mw --> routes --> ctrl --> svc
    clientes <-. "WebSocket + token" .-> ws
    svc --> sl
    svc --> sf
    ws --> sf
    svc --> repo --> models -- "SQL" --> db
```

| Capa | Carpeta | Responsabilidad |
|------|---------|-----------------|
| **Presentación** | `frontend/` | Pantallas, sesión del usuario, Web Worker, idiomas y validación mientras se escribe |
| **Lógica de negocio** — middleware | `backend/middleware/` | Detectar el idioma, verificar el JWT y el rol antes de llegar al controlador |
| **Lógica de negocio** — rutas | `backend/routes/` | Definir los servicios REST (método + URL) |
| **Lógica de negocio** — controladores | `backend/controllers/` | Recibir la petición HTTP, responder con el código de estado y avisar por WebSocket |
| **Lógica de negocio** — servicios | `backend/services/` | Reglas: validar, evitar duplicados, verificar bloqueos, emitir y verificar tokens |
| **Acceso a datos** — repositorios | `backend/repositories/` | Único lugar que consulta la base de datos |
| **Acceso a datos** — modelos | `backend/models/` | Tablas `placas`, `conductores` y `usuarios` |
| **Datos** | PostgreSQL | Guardar la información |

---

## 2. Servicios REST

### ¿Qué es?
**REST** es una forma de diseñar servicios web en la que cada dato es un **recurso** con su propia URL (`/api/placas`, `/api/placas/5`), y lo que se hace con él lo indica el **método HTTP**:

| Método | Significado |
|--------|-------------|
| `GET` | Leer |
| `POST` | Crear |
| `PUT` | Reemplazar o actualizar |
| `DELETE` | Eliminar |

El servidor responde en **JSON** y usa los **códigos de estado HTTP** para indicar el resultado (`201` creado, `404` no existe, `409` duplicado, etc.). Además, REST es **sin estado**: cada petición lleva todo lo necesario para atenderla. En esta aplicación eso incluye el JWT, así que el servidor no guarda sesiones.

### Servicios de la aplicación

| Método | URL | Requiere | Respuesta correcta | Errores posibles |
|--------|-----|----------|--------------------|------------------|
| `POST` | `/api/auth/registro` | — | `201` token y usuario | `400` datos inválidos · `409` usuario repetido |
| `POST` | `/api/auth/login` | — | `200` token y usuario | `400` faltan datos · `401` credenciales incorrectas |
| `GET` | `/api/auth/perfil` | JWT | `200` usuario del token | `401` |
| `GET` | `/api/placas` | JWT | `200` lista | `401` |
| `GET` | `/api/placas/:id` | JWT | `200` una placa | `401` · `404` |
| `POST` | `/api/placas` | JWT | `201` placa creada | `400` · `401` · `409` |
| `PUT` | `/api/placas/:id` | JWT | `200` placa actualizada | `400` · `401` · `404` · `409` · `423` |
| `DELETE` | `/api/placas/:id` | JWT + rol admin | `204` sin contenido | `401` · `403` · `404` · `423` |
| `GET` `POST` `PUT` `DELETE` | `/api/conductores[/:id]` | Igual que placas | Igual que placas | Igual que placas |
| `GET` | `/api/health` | — | `200 {"status":"ok"}` | — |

Cualquier otra URL bajo `/api` responde `404` en JSON, y un cuerpo que no es JSON válido responde `400`, en lugar de la página HTML de error de Express.

### Códigos de estado usados

| Código | Cuándo |
|--------|--------|
| `200 OK` | Lectura o actualización correcta |
| `201 Created` | Se creó un registro o un usuario |
| `204 No Content` | Se eliminó un registro |
| `400 Bad Request` | Datos con formato incorrecto (validación back-end) |
| `401 Unauthorized` | Falta el token, es inválido o expiró |
| `403 Forbidden` | El token es válido, pero el rol no tiene permiso |
| `404 Not Found` | El registro o la ruta no existe |
| `409 Conflict` | Placa, DNI o usuario repetido |
| `423 Locked` | Otro usuario está editando el registro (función stateful) |

### Ejemplo

Petición:

```http
POST /api/placas
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
Accept-Language: es

{ "placa": "abc123", "categoria": "tracto" }
```

Respuesta `201 Created`:

```json
{ "id": 1, "placa": "ABC-123", "categoria": "tracto", "createdAt": "...", "updatedAt": "..." }
```

Los errores siempre tienen la misma forma: un **código** para los programas y un **mensaje** traducido para el usuario:

```json
{ "codigo": "SIN_PERMISO", "error": "Tu rol no tiene permiso para esta acción" }
```

**Archivos:** `backend/routes/*.js`, `backend/controllers/*.js`, `backend/server.js` y, en el front-end, `frontend/src/services/api.js`.

---

## 3. JWT (JSON Web Token)

### ¿Qué es?
Un **JWT** es un texto firmado que el servidor entrega al usuario cuando inicia sesión. Tiene tres partes separadas por puntos:

```
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9 . eyJzdWIiOiIyIiwidXN1YXJpbyI6ImthdGhlcmluZSIs... . I6Vf...
          encabezado                                   datos (payload)                 firma
```

| Parte | Contenido en esta aplicación |
|-------|------------------------------|
| Encabezado | Algoritmo de firma: `HS256` |
| Datos | `{ sub: "2", usuario: "katherine", nombre: "Katherine Saico", rol: "operador", iat, exp }` |
| Firma | Se calcula con `JWT_SECRET`, que solo conoce el servidor |

Si alguien cambia los datos (por ejemplo, `rol: "admin"`), la firma deja de coincidir y el servidor rechaza el token. Por eso el servidor **puede confiar en el token sin consultar la base de datos ni guardar sesiones**.

### Flujo

```mermaid
sequenceDiagram
    participant N as Navegador
    participant S as Servidor
    participant DB as PostgreSQL

    N->>S: POST /api/auth/login { usuario, password }
    S->>DB: buscar usuario
    DB-->>S: usuario con password_hash
    S->>S: bcrypt.compare(password, hash)
    S-->>N: 200 { token, expira, usuario }
    N->>N: guarda el token (localStorage)

    N->>S: GET /api/placas<br/>Authorization: Bearer token
    S->>S: middleware autenticar: jwt.verify()
    S->>DB: SELECT placas
    S-->>N: 200 [ ... ]

    N->>S: DELETE /api/placas/1 (rol operador)
    S->>S: middleware autorizar('admin')
    S-->>N: 403 SIN_PERMISO
```

### En el back-end

| Archivo | Qué hace |
|---------|----------|
| `models/Usuario.js` | Tabla `usuarios`: usuario, nombre, `password_hash` y rol (`admin` u `operador`) |
| `services/authService.js` | `registrar()`, `login()`, `perfil()`, `verificarToken()` y la creación del admin inicial |
| `middleware/autenticacion.js` | `autenticar`: lee `Authorization: Bearer`, verifica el token y deja el usuario en `req.usuario`. `autorizar('admin')`: revisa el rol que viene en el token |
| `realtime/socket.js` | `io.use(...)`: la conexión WebSocket también exige el token |
| `config/jwt.js` | Clave secreta (`JWT_SECRET`) y duración (`JWT_EXPIRA`, 2 horas) |

```js
// middleware/autenticacion.js
function autenticar(req, res, next) {
  const [tipo, token] = (req.headers.authorization || '').split(' ');
  try {
    req.usuario = verificarToken(tipo === 'Bearer' ? token : null);
    next();
  } catch (e) {
    responderError(req, res, e); // 401 TOKEN_REQUERIDO, TOKEN_INVALIDO o TOKEN_EXPIRADO
  }
}
```

Medidas de seguridad:
- La contraseña se guarda con **bcrypt** (`password_hash`), nunca en texto plano.
- Si el usuario no existe o la contraseña está mal, el mensaje es el mismo (*"Usuario o contraseña incorrectos"*), para no revelar qué usuarios existen.
- El token **expira** a las 2 horas. Un token vencido responde `401 TOKEN_EXPIRADO`.
- Las cuentas nuevas se crean siempre como **operador**. El único **admin** se crea al iniciar el servidor si la tabla está vacía (`ADMIN_USUARIO` / `ADMIN_PASSWORD` del `.env`).

### En el front-end

| Archivo | Qué hace |
|---------|----------|
| `services/sesion.js` | Guarda el token, el usuario y la fecha de expiración en `localStorage` |
| `services/auth.js` | `iniciarSesion()`, `registrarse()`, `cerrarSesion()`. Cierra la sesión sola cuando el token llega a su hora de expiración |
| `services/api.js` | Un interceptor de axios agrega `Authorization: Bearer <token>` a cada petición. Si el servidor responde `401`, cierra la sesión |
| `services/socket.js` | Envía el token al conectarse (`auth: { token }`) |
| `router.js` | Guardia de navegación: sin token vigente solo se puede ver `/login`. Después de iniciar sesión vuelve a la página que se había pedido |
| `views/LoginView.vue` | Pestañas **Iniciar sesión** y **Crear cuenta** |
| `App.vue` | Muestra el nombre, el usuario y el rol, y el botón **Cerrar sesión** |

Además, en Placas y Conductores el botón **Eliminar** solo aparece para el admin. Aun así, el back-end vuelve a verificar el rol, porque la petición podría enviarse sin usar la interfaz.

---

## 4. Web Workers

### ¿Qué es?
JavaScript en el navegador se ejecuta en **un solo hilo**: mientras hace un cálculo largo, la página no puede responder a clics ni actualizar la pantalla y se congela. Un **Web Worker** ejecuta código en **otro hilo**. La página y el worker no comparten variables, se comunican **enviándose mensajes** (`postMessage` / `onmessage`).

### Cómo se usó: vista "Importar placas"

Permite registrar muchas placas de una vez a partir de un archivo CSV:

```
placa,categoria
ABC-123,tracto
abc124,carreta
AB-12,tracto      <- formato inválido
```

El **Web Worker** (`frontend/src/workers/importarPlacas.worker.js`) hace todo el trabajo pesado:

1. **Lee el archivo** (`archivo.text()`) dentro del worker.
2. Detecta el **separador** (coma o punto y coma) y si la primera fila es el **encabezado**.
3. **Valida cada fila** con las **mismas expresiones regulares** que los formularios (`utils/validaciones.js`), y normaliza la placa igual que el back-end (`abc124` pasa a `ABC-124`).
4. Clasifica cada fila: **válida**, **con error** (y el motivo), **repetida** en el mismo archivo o **ya registrada** en el sistema.
5. Envía mensajes de **progreso** cada 2000 filas y, al final, el **resultado**.

```mermaid
sequenceDiagram
    participant V as ImportarView (hilo principal)
    participant W as Web Worker
    participant S as API REST

    V->>S: GET /api/placas (placas ya registradas)
    S-->>V: lista
    V->>W: postMessage({ archivo, existentes })
    loop cada 2000 filas
        W-->>V: { tipo: 'progreso', procesadas, total }
    end
    W-->>V: { tipo: 'resultado', filas, resumen, milisegundos }
    V->>V: muestra el resumen y la tabla
    Note over V: La pagina sigue respondiendo<br/>mientras el worker trabaja
```

Creación del worker (Vite lo empaqueta como módulo, por eso puede usar `import`):

```js
worker = new Worker(new URL('../workers/importarPlacas.worker.js', import.meta.url), { type: 'module' });
worker.onmessage = ({ data }) => {
  if (data.tipo === 'progreso') { /* actualiza "N de M filas" */ }
  else if (data.tipo === 'resultado') resultado.value = data;
  else if (data.tipo === 'error') errorArchivo.value = t(data.clave);
};
worker.postMessage({ archivo: file, existentes: data.map((p) => p.placa) });
```

Mientras el worker procesa, la página muestra un indicador que gira y un **reloj en milisegundos** que se actualiza en cada cuadro (`requestAnimationFrame`). Si la página se congelara, el reloj dejaría de avanzar. Al salir de la vista, el worker se termina con `worker.terminate()`.

Se incluyen dos archivos para probar, que se descargan desde la misma vista:

| Archivo | Filas | Contenido |
|---------|-------|-----------|
| `frontend/public/placas-ejemplo.csv` | 25 | 18 válidas, 5 con error y 2 repetidas (si alguna ya está registrada, aparece como "Ya registrada") |
| `frontend/public/placas-50000.csv` | 50 000 | Separado por `;`, con errores al azar, para ver que la página no se congela |

Resultado medido con la lógica del worker: el archivo de 50 000 filas se valida en unos **180 ms** (47 912 válidas, 2027 con error y 61 repetidas), con 25 mensajes de progreso.

---

## 5. Llamadas asíncronas

### ¿Qué es?
Una llamada al servidor tarda (milisegundos o segundos). Una llamada **asíncrona** no detiene la página mientras espera la respuesta: con `async/await` el código **espera** el resultado de una **promesa** sin congelar la interfaz.

Todas las comunicaciones con el servidor de la aplicación son asíncronas (`axios` devuelve promesas). Las más representativas son estas:

### 5.1 Peticiones en paralelo: panel de Inicio
El panel necesita datos de **cuatro servicios**. En lugar de pedirlos uno tras otro, los lanza **a la vez** y espera a todos con `Promise.allSettled`:

```js
const resultados = await Promise.allSettled([
  medir(api.listarPlacas),        // GET /api/placas
  medir(api.listarConductores),   // GET /api/conductores
  medir(api.perfil),              // GET /api/auth/perfil
  medir(() => obtenerClimaActual(CIUDADES.slice(0, 1))), // servicio externo Open-Meteo
]);
```

- El tiempo total es el de la llamada **más lenta**, no la suma de las cuatro.
- Se usó `allSettled` y no `all`: si una falla (por ejemplo, el clima sin internet), las otras tres se muestran igual y solo esa fila aparece con **Error**.
- La tarjeta **Llamadas asíncronas** muestra cada petición con su estado (*Esperando*, *OK*, *Error*), su tiempo en ms y un resumen de lo recibido.

### 5.2 Muchas peticiones con límite: registrar las placas importadas
Después de que el worker valida el CSV, las placas válidas se registran con `POST /api/placas`, una petición por placa. Enviar cientos a la vez saturaría el servidor, y enviarlas una por una sería lento. Por eso `utils/asincrono.js` tiene `ejecutarConLimite()`, que mantiene **como máximo 5 peticiones en curso**:

```js
export async function ejecutarConLimite(tareas, limite, { alAvanzar, senal } = {}) {
  const resultados = new Array(tareas.length);
  let siguiente = 0;
  async function trabajador() {
    while (siguiente < tareas.length && !senal?.aborted) {
      const i = siguiente++;
      try { resultados[i] = { ok: true, valor: await tareas[i]() }; }
      catch (error) { resultados[i] = { ok: false, error }; }
      alAvanzar?.(...);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limite, tareas.length) }, trabajador));
  return resultados;
}
```

- Una **barra de progreso** muestra cuántas se enviaron, cuántas se crearon y cuántas rechazó el servidor, con el motivo (por ejemplo, si otro usuario registró esa placa mientras tanto: `409`).
- El botón **Detener** usa un `AbortController`: cancela las peticiones en curso y no envía las que faltan.

### 5.3 Otras llamadas asíncronas
| Dónde | Llamada |
|-------|---------|
| Login y registro | `await iniciarSesion(...)`. Mientras espera, el botón se desactiva y muestra un indicador |
| Tablas de Placas y Conductores | `await api.listarPlacas()` al abrir la vista y cada vez que llega un aviso por WebSocket |
| Bloqueo de edición | `await socket.timeout(3000).emitWithAck('edicion:bloquear', ...)`: espera la respuesta del servidor por WebSocket |
| Clima | `await obtenerClimaActual()` al servicio externo Open-Meteo |
| Errores | `try/catch` en cada llamada. Además, `axios` tiene un tiempo máximo de 15 s y un interceptor de respuesta para el `401` |

---

## 6. Tecnologías del parcial

Siguen funcionando igual que en la [tarea 08](../tarea08/), con estos ajustes:

| Tecnología | En el parcial | Cambios en la entrega final |
|------------|---------------|-----------------------------|
| **Stateless** (`validacionesService.js`) | `validarFormatoPlaca`, `validarDNI`, `validarNombre`, `validarLicencia`, `normalizarPlaca` | Nuevas `validarUsuario` y `validarPassword` para el registro |
| **Stateful 1:** bloqueo de edición (`bloqueoService.js`) | Fila amarilla con "En edición por otro usuario" y `423` en el back-end | Guarda también el usuario del JWT: ahora dice **"En edición por admin"** |
| **Stateful 2:** usuarios en línea (`usuariosEnLineaService.js`) | Contador "En línea: N" | Guarda el usuario de cada conexión: al pasar el mouse sobre "En línea" se ven los nombres |
| **Internacionalización** | Interfaz en es/en/pt y errores del back-end traducidos con `Accept-Language` | Traducidos también el login, los roles, la importación, el panel de llamadas y los nuevos errores (`CREDENCIALES_INVALIDAS`, `TOKEN_EXPIRADO`, `SIN_PERMISO`...). El rechazo del WebSocket también llega traducido |
| **Validación front-end y back-end** | Placas y conductores | Login y registro validados en las dos capas. El Web Worker reutiliza las mismas reglas para validar el CSV |
| **WebSockets** | Tablas en tiempo real, avisos, usuarios en línea y bloqueos | La conexión exige el JWT. Durante una importación se muestran como máximo 3 avisos a la vez |

---

## Estructura de archivos

Archivos nuevos (**N**) y modificados (**M**) respecto al parcial:

```
tarea_final14/
├── backend/
│   ├── .env.example                      M  JWT_SECRET, JWT_EXPIRA, ADMIN_USUARIO, ADMIN_PASSWORD, DATABASE_URL
│   ├── server.js                         M  rutas /api/auth, admin inicial, 404 y 400 en JSON
│   ├── config/db.js                      M  DATABASE_URL con SSL para el despliegue
│   ├── scripts/datosDemo.js              N  npm run datos-demo (datos para la presentación)
│   ├── config/jwt.js                     N
│   ├── middleware/autenticacion.js       N  autenticar (JWT) y autorizar (rol)
│   ├── models/Usuario.js                 N
│   ├── repositories/usuarioRepository.js N
│   ├── services/authService.js           N  registro, login, firma y verificación del JWT
│   ├── services/validacionesService.js   M  validarUsuario, validarPassword
│   ├── services/bloqueoService.js        M  guarda el nombre del usuario
│   ├── services/usuariosEnLineaService.js M nombres de los usuarios conectados
│   ├── services/placaService.js          M  obtener(id), validación del id
│   ├── services/conductorService.js      M  obtener(id), validación del id
│   ├── controllers/authController.js     N
│   ├── routes/authRoutes.js              N
│   ├── routes/placaRoutes.js             M  GET /:id, JWT, DELETE solo admin
│   ├── routes/conductorRoutes.js         M  GET /:id, JWT, DELETE solo admin
│   ├── realtime/socket.js                M  verificación del JWT al conectarse
│   └── i18n/mensajes.js                  M  mensajes de autenticación
└── frontend/
    ├── .env.example                      N  VITE_API_URL
    ├── netlify.toml                      N  build para Netlify
    ├── public/_redirects                 N  rutas de Vue en Netlify
    ├── public/placas-ejemplo.csv         N
    ├── public/placas-50000.csv           N
    └── src/
        ├── main.js                       M  restaura la sesión al recargar
        ├── router.js                     M  /login, /importar y guardia de navegación
        ├── App.vue                       M  usuario, rol y cerrar sesión
        ├── services/config.js            N  URL del back-end (VITE_API_URL)
        ├── services/sesion.js            N
        ├── services/auth.js              N
        ├── services/api.js               M  Authorization: Bearer, 401, nuevos servicios
        ├── services/socket.js            M  conexión con token, nombres en bloqueos
        ├── workers/importarPlacas.worker.js N
        ├── utils/asincrono.js            N  ejecutarConLimite()
        ├── utils/validaciones.js         M  usuario, password, normalizarPlaca
        ├── views/LoginView.vue           N
        ├── views/ImportarView.vue        N
        ├── views/InicioView.vue          M  panel de llamadas en paralelo
        ├── views/PlacasView.vue          M  eliminar solo admin, nombre de quien edita
        ├── views/ConductoresView.vue     M  eliminar solo admin, nombre de quien edita
        ├── components/Sidebar.vue        M  opción Importar placas
        ├── components/Notificaciones.vue M  máximo 3 avisos
        ├── components/Icono.vue          M  iconos salir, archivo, subir
        └── i18n/es.json · en.json · pt.json M
```

---

## Cómo ejecutarlo

Requisitos: Node.js y PostgreSQL con una base de datos llamada `katwil` (o la que se indique en `.env`).

1. Back-end:
   ```
   cd tarea_final14/backend
   cp .env.example .env        # completar DB_PASSWORD y cambiar JWT_SECRET
   npm install
   npm run dev
   ```
   Al iniciar por primera vez se crea la tabla `usuarios` y el administrador:
   `[JWT] Usuario administrador creado: admin`

2. Front-end (en otra terminal):
   ```
   cd tarea_final14/frontend
   npm install
   npm run dev
   ```

3. Abrir http://localhost:5173 e iniciar sesión con **admin / Admin1234**, o crear una cuenta nueva (rol operador).

### Cómo probar cada requisito

| Requisito | Prueba |
|-----------|--------|
| JWT: protección | Abrir http://localhost:5173/placas sin sesión: redirige al login |
| JWT: API | `curl http://localhost:3000/api/placas` responde `401 TOKEN_REQUERIDO` |
| JWT: roles | Crear una cuenta (operador): en Placas no aparece Eliminar. Con Postman, `DELETE /api/placas/1` con su token responde `403` |
| JWT: expiración | Con `JWT_EXPIRA=1m` en `.env`, al minuto la aplicación vuelve al login con "Tu sesión expiró" |
| Servicios REST | `GET /api/placas/1` responde `200`; `GET /api/placas/999` responde `404`; crear una placa repetida responde `409` |
| Web Worker | En **Importar placas**, cargar `placas-50000.csv`: el resumen aparece sin que la página se congele |
| Llamadas asíncronas (paralelo) | En **Inicio**, la tarjeta "Llamadas asíncronas" muestra las 4 peticiones y su tiempo. Sin internet, solo el clima sale con Error |
| Llamadas asíncronas (con límite) | Importar `placas-ejemplo.csv` y presionar **Registrar 18 placas**: la barra avanza y muestra creadas y rechazadas |
| Stateful con nombres | Con admin y un operador en dos navegadores, el admin presiona Editar: el operador ve "En edición por admin" |
| Internacionalización | Cambiar a English e iniciar sesión con una contraseña incorrecta: "Incorrect username or password" |

---

## Despliegue

La aplicación se puede publicar en internet con tres servicios gratuitos, cada uno para una capa. La guía paso a paso, con el guion de la demostración, está en [GUIA_PRESENTACION.md](GUIA_PRESENTACION.md).

| Capa | Servicio | Motivo |
|------|----------|--------|
| Datos (PostgreSQL) | **Neon** | Base de datos PostgreSQL gratuita que no caduca |
| Lógica de negocio (Express + Socket.IO) | **Render** (Web Service) | Mantiene el servidor encendido, necesario para los WebSockets |
| Presentación (Vue) | **Netlify** | Publica los archivos estáticos que genera `npm run build` |

```mermaid
flowchart LR
    U["Navegador"] -->|"HTML, CSS, JS"| N["Netlify<br/>front-end"]
    U -->|"REST + JWT<br/>WebSocket + JWT"| R["Render<br/>back-end"]
    R -->|"SQL sobre SSL"| DB[("Neon<br/>PostgreSQL")]
```

### Cambios para poder desplegar

| Archivo | Cambio |
|---------|--------|
| `frontend/src/services/config.js` | Nuevo. La URL del back-end se lee de la variable `VITE_API_URL`; si no existe, se usa `http://localhost:3000` |
| `frontend/src/services/api.js` y `socket.js` | Usan esa URL en lugar de `localhost` fijo |
| `frontend/public/_redirects` | Netlify responde `index.html` en cualquier ruta, así recargar en `/placas` no da 404 (el router usa `createWebHistory`) |
| `frontend/netlify.toml` | Comando de build (`npm run build`) y carpeta a publicar (`dist`) |
| `backend/config/db.js` | Acepta `DATABASE_URL` (cadena de conexión del proveedor) con SSL activado. Sin esa variable se usan las `DB_*` locales como antes |
| `render.yaml` (raíz del repositorio) | Blueprint de Render: crea el servicio del back-end con su configuración y genera `JWT_SECRET` automáticamente |
| `backend/scripts/datosDemo.js` | `npm run datos-demo`: carga placas, conductores y un usuario operador usando los servicios de la capa de negocio. Se puede ejecutar varias veces sin duplicar |

En desarrollo no cambia nada: sin variables nuevas, todo sigue usando `localhost`.

### Pasos

1. **Base de datos (Neon):** crear un proyecto y copiar la cadena de conexión (`postgresql://...?sslmode=require`). Las tablas y el usuario admin los crea el back-end al iniciar.

2. **Back-end (Render):** *New > Blueprint* y elegir el repositorio. Render lee `render.yaml` y solo pide `DATABASE_URL` y `ADMIN_PASSWORD`:

   | Configuración (desde `render.yaml`) | Valor |
   |-------------------------------------|-------|
   | Root Directory | `tarea_final14/backend` |
   | Build / Start | `npm install` / `npm start` |
   | Plan / Región | Free / Virginia |
   | Variables | `DATABASE_URL` y `ADMIN_PASSWORD` (se ingresan), `JWT_SECRET` (generada), `JWT_EXPIRA=2h`, `ADMIN_USUARIO=admin` |

   `PORT` no se define: Render la asigna y `server.js` ya la lee. Al terminar, `https://<servicio>.onrender.com/api/health` debe responder `{"status":"ok"}`.

3. **Datos de demostración:** desde la PC, con la cadena de Neon:

   ```powershell
   cd tarea_final14/backend
   $env:DATABASE_URL="postgresql://...?sslmode=require"
   npm run datos-demo
   ```

   Crea 12 placas, 8 conductores y el usuario `operador` (contraseña `Operador2026`, o la de `DEMO_OPERADOR_PASSWORD`).

4. **Front-end (Netlify):** *Add new site > Import from Git*, con **Base directory** `tarea_final14/frontend` (el resto lo toma de `netlify.toml`) y la variable `VITE_API_URL=https://<servicio>.onrender.com`, sin `/api` al final. Vite inserta esta variable al construir, así que si se cambia hay que volver a desplegar.

### Consideraciones

- El plan gratuito de Render apaga el servidor tras 15 minutos sin uso; la primera petición después tarda alrededor de 50 segundos.
- Los bloqueos de edición y la lista de usuarios en línea viven en memoria (funciones stateful), así que se reinician cuando Render reinicia el servidor. Los datos guardados en PostgreSQL no se pierden.

---

## Si algo falla o se desconecta: cómo volver a conectarlo

Primero hay que ubicar **qué capa** falló. Se revisa en este orden, del back-end hacia el front-end:

| # | Comprobación | Si responde bien | Si falla |
|---|--------------|------------------|----------|
| 1 | Abrir `https://<servicio>.onrender.com/api/health` | Responde `{"status":"ok"}`: back-end y base de datos funcionan | Ver **Back-end (Render)** |
| 2 | Abrir la URL de Netlify | Aparece el login | Ver **Front-end (Netlify)** |
| 3 | Iniciar sesión | Entra a Inicio | Ver **Conexión entre front-end y back-end** |

### Back-end (Render)

| Síntoma | Causa | Qué hacer |
|---------|-------|-----------|
| `/api/health` tarda casi un minuto en responder | El plan gratuito apaga el servidor tras 15 minutos sin uso | Esperar unos 50 segundos: se enciende solo. Antes de presentar, abrir `/api/health` para dejarlo encendido |
| Error 502 o "Service unavailable" | El servidor se detuvo o está reiniciando | En Render: **Manual Deploy > Restart service**. Esperar a que el estado vuelva a **Live** |
| En **Logs**: `Falta JWT_SECRET en .env` | Faltan las variables de entorno | **Environment**: comprobar que existan `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRA`, `ADMIN_USUARIO` y `ADMIN_PASSWORD`. Luego **Save, rebuild, and deploy** |
| En **Logs**: `ECONNREFUSED` | No existe `DATABASE_URL`, así que el back-end intenta conectarse a `localhost` | Agregar `DATABASE_URL` en **Environment** |
| En **Logs**: `ENOTFOUND` | La cadena de conexión está mal escrita (por ejemplo, quedó un texto de ejemplo) | Volver a copiar la cadena desde Neon (**Connect**) y pegarla en `DATABASE_URL` |
| En **Logs**: `password authentication failed` | Se cambió la contraseña en Neon | Copiar la nueva cadena desde Neon y actualizar `DATABASE_URL` en Render |
| Se subieron cambios a GitHub y no se ven | El despliegue automático falló o no se ejecutó | **Manual Deploy > Deploy latest commit** |
| Sigue fallando sin motivo claro | Caché de una instalación anterior | **Manual Deploy > Clear build cache & deploy** |

### Base de datos (Neon)

| Síntoma | Causa | Qué hacer |
|---------|-------|-----------|
| La primera consulta tarda unos segundos | Neon suspende la base de datos tras unos minutos sin uso | Nada: se reanuda sola con la primera conexión |
| Errores de conexión aunque la cadena es correcta | El proyecto está suspendido o se agotó la cuota gratuita del mes | Entrar a https://console.neon.tech, abrir el proyecto y revisar su estado. Si fue eliminado, crear otro y actualizar `DATABASE_URL` en Render |
| Las tablas están vacías | Se creó un proyecto nuevo o se borraron los datos | Volver a cargar los datos de demostración (ver abajo) |

Volver a cargar los datos de demostración (desde `tarea_final14/backend`). Se puede repetir sin duplicar nada:

```powershell
$env:DATABASE_URL="<cadena de Neon con ?sslmode=verify-full>"
npm run datos-demo
Remove-Item Env:DATABASE_URL
```

### Front-end (Netlify)

| Síntoma | Causa | Qué hacer |
|---------|-------|-----------|
| "Page not found" al recargar en `/placas` | Falta `_redirects` en el sitio publicado | Comprobar que exista `frontend/public/_redirects` en GitHub y volver a desplegar: **Deploys > Trigger deploy > Deploy site** |
| El despliegue falla con "Base directory does not exist" | La carpeta base está mal escrita | **Site configuration > Build & deploy**: Base directory `tarea_final14/frontend` |
| Se cambió `VITE_API_URL` y no tiene efecto | Vite inserta la variable al construir | **Deploys > Trigger deploy > Clear cache and deploy site** |

### Conexión entre front-end y back-end

| Síntoma | Causa | Qué hacer |
|---------|-------|-----------|
| El login muestra un error de red | Render está apagado, o `VITE_API_URL` es incorrecta | Abrir `/api/health` y esperar a que responda. Si responde y el error sigue, abrir F12 > **Console**: si aparece `localhost:3000`, falta `VITE_API_URL` en Netlify |
| El indicador "En línea" se pone en rojo | Se cortó el WebSocket (Render se reinició o se perdió internet) | Socket.IO se reconecta solo en unos segundos. Si no, recargar la página con F5 |
| Vuelve al login con "Tu sesión expiró" | El JWT venció (dura `JWT_EXPIRA`, 2 horas) | Iniciar sesión de nuevo. Es el comportamiento esperado |
| "Usuario o contraseña incorrectos" con `admin` | El admin se creó con otra contraseña: solo se crea la primera vez que arranca el servidor | Usar la contraseña que tenía `ADMIN_PASSWORD` en ese primer arranque (o la del `.env` local si se ejecutó `datos-demo` antes que Render) |
| Un registro aparece "En edición" para siempre | El servidor se reinició mientras alguien editaba | Recargar la página: los bloqueos viven en memoria y se liberan al reconectarse |

### Ejecución local (plan B)

Si no hay internet o los servicios en la nube fallan, la aplicación se ejecuta en la PC:

1. **Encender PostgreSQL:** tecla Windows, escribir `services.msc`, buscar el servicio `postgresql-x64-...` y pulsar **Iniciar**, si no está en "En ejecución".
2. **Back-end** (terminal 1):
   ```powershell
   cd D:\TCS\tarea_final14\backend
   npm run dev
   ```
   Debe mostrar `Backend + WebSockets escuchando en http://localhost:3000`.
3. **Front-end** (terminal 2):
   ```powershell
   cd D:\TCS\tarea_final14\frontend
   npm run dev
   ```
4. Abrir http://localhost:5173.

| Síntoma local | Qué hacer |
|---------------|-----------|
| `npm error ENOENT ... package.json` | La terminal está en la carpeta equivocada: hacer `cd` a `tarea_final14\backend` o `tarea_final14\frontend` |
| `ECONNREFUSED 127.0.0.1:5432` | PostgreSQL está apagado: iniciarlo en `services.msc` |
| `EADDRINUSE :::3000` | Ya hay un back-end abierto en otra terminal: cerrarla con Ctrl + C |
| `Base de datos: DATABASE_URL (nube)` al ejecutar en local | Quedó definida la variable de Neon en esa terminal: `Remove-Item Env:DATABASE_URL` |
| Las tablas locales están vacías | `npm run datos-demo` en `tarea_final14\backend` |

---

## Pruebas realizadas

Se probaron los servicios REST y el JWT con `curl` sobre una base de datos de prueba:

| Petición | Resultado |
|----------|-----------|
| `GET /api/placas` sin token | `401` *Debes iniciar sesión para usar este servicio* |
| `GET /api/placas` con un token inventado (`Accept-Language: en`) | `401` *Your session is not valid. Sign in again.* |
| `GET /api/placas` con un token vencido | `401` *La sesión expiró. Inicia sesión de nuevo.* |
| `POST /api/auth/login` con contraseña incorrecta | `401` *Usuario o contraseña incorrectos* |
| `POST /api/auth/registro` con usuario `ab` | `400` *Usuario inválido (de 4 a 20 letras, números o guion bajo)* |
| `POST /api/auth/registro` correcto | `201` con el token (rol operador) |
| `POST /api/auth/registro` con un usuario repetido | `409` *El usuario katherine ya existe* |
| `GET /api/auth/perfil` | `200` `{"id":2,"usuario":"katherine","nombre":"Katherine Saico","rol":"operador"}` |
| `POST /api/placas` `{"placa":"abc123"}` | `201` guardada como `ABC-123` |
| `GET /api/placas/1` · `GET /api/placas/abc` | `200` · `404` |
| `PUT /api/placas/1` | `200` |
| `DELETE /api/placas/1` como operador | `403` *Tu rol no tiene permiso para esta acción* |
| `DELETE /api/placas/1` como admin | `204` |
| `POST /api/placas` con JSON mal formado | `400` *El cuerpo de la petición no es un JSON válido* |
| `GET /api/nada` | `404` *El recurso solicitado no existe* |
| Conexión WebSocket sin token | Rechazada: *You must sign in to use this service* |
| Conexión WebSocket con token | Aceptada; `usuarios:conectados` envía `{"total":1,"usuarios":["katherine"]}` y el bloqueo guarda `"usuario":"katherine"` |

---

## Capturas de pantalla

### 1. Inicio de sesión
![Login](docs/img/1-login.png)

### 2. Inicio: llamadas asíncronas en paralelo
![Llamadas asíncronas](docs/img/2-inicio-llamadas-asincronas.png)

### 3. Importar placas: validación en el Web Worker
![Validación en el worker](docs/img/3-importar-validacion-worker.png)

### 4. Importar placas: registro con llamadas asíncronas
![Registro asíncrono](docs/img/4-importar-llamadas-asincronas.png)

### 5. Archivo de 50 000 filas
![Archivo grande](docs/img/5-importar-archivo-grande.png)

### 6. Registro de usuario: validación front-end
![Validación del registro](docs/img/6-registro-validacion.png)

### 7. Bloqueo de edición con el nombre del usuario (operador sin botón Eliminar)
![Bloqueo con nombre](docs/img/7-bloqueo-con-nombre.png)

### 8. Token expirado
![Token expirado](docs/img/8-token-expirado.png)

---

## Conclusión

- La **arquitectura n-capas** permitió agregar la autenticación sin desordenar el resto: el JWT se verifica en un **middleware**, las reglas están en un **servicio**, los usuarios se guardan con un **repositorio** y la interfaz solo envía el token.
- Los **servicios REST** exponen cada recurso con métodos HTTP y códigos de estado claros. Gracias al **JWT** son realmente sin estado: el servidor no guarda sesiones, solo verifica la firma del token.
- El **JWT** protege la API REST y los WebSockets, y lleva el **rol** del usuario para autorizar acciones como eliminar.
- El **Web Worker** valida archivos grandes en otro hilo, así que la página no se congela, y reutiliza las mismas reglas de validación de los formularios.
- Las **llamadas asíncronas** cargan el panel en paralelo con `Promise.allSettled` y registran muchas placas con un límite de peticiones simultáneas, con progreso y la opción de detener.
- Las tecnologías del parcial (stateful/stateless, internacionalización, validación doble y WebSockets) siguen funcionando y se integraron con lo nuevo.
