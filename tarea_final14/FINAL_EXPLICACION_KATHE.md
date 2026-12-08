# FINAL_EXPLICACION_KATHE

**Informe técnico del proyecto final — Registro de Flota (placas y conductores)**

---

## Índice

- [Introducción](#introducción)
- [Vista general de la aplicación](#vista-general-de-la-aplicación)
- [1. Arquitectura n-capas](#1-arquitectura-n-capas)
- [2. Funciones stateful y stateless](#2-funciones-stateful-y-stateless)
- [3. Internacionalización](#3-internacionalización)
- [4. Validación front-end y back-end](#4-validación-front-end-y-back-end)
- [5. WebSockets](#5-websockets)
- [6. Servicios REST](#6-servicios-rest)
- [7. JWT (JSON Web Token)](#7-jwt-json-web-token)
- [8. Web Workers](#8-web-workers)
- [9. Uso de llamadas asíncronas](#9-uso-de-llamadas-asíncronas)
- [10. Cómo trabajan juntas todas las tecnologías](#10-cómo-trabajan-juntas-todas-las-tecnologías)
- [Mapa de ubicación de archivos](#mapa-de-ubicación-de-archivos)
- [Conclusiones](#conclusiones)

---

## Introducción

**Registro de Flota** es una aplicación web para administrar la flota de una empresa de transporte de carga pesada: registra las **placas** de los vehículos (tractos y carretas) y los **conductores** (nombre, DNI y licencia). Varias personas pueden usarla al mismo tiempo: cada una inicia sesión con su usuario, ve los cambios de los demás en tiempo real y no puede modificar un registro que otra persona está editando.

El proyecto se construyó en dos etapas:

| Etapa | Tecnologías |
|-------|-------------|
| **Examen parcial** | Arquitectura n-capas, funciones stateful y stateless, internacionalización, validación front-end y back-end, WebSockets |
| **Proyecto final** | Servicios REST, JWT, Web Workers y uso de llamadas asíncronas, integrados sobre la base del parcial |

Este informe explica cada tecnología con el mismo esquema:

1. **Qué es**, en pocas palabras.
2. **Dónde está** en el proyecto: archivos y líneas.
3. **Cómo funciona**: fragmentos del código real que la implementan y diagramas.
4. **Evidencia**: capturas de la aplicación en funcionamiento.

### Tecnologías utilizadas

| Capa | Tecnologías |
|------|-------------|
| Presentación (front-end) | Vue 3, Vite, vue-router, vue-i18n, axios, socket.io-client, Web Workers |
| Lógica de negocio (back-end) | Node.js, Express, Socket.IO, jsonwebtoken, bcryptjs |
| Acceso a datos | Sequelize (ORM) |
| Base de datos | PostgreSQL |
| Servicio externo | Open-Meteo (clima) |
| Publicación en internet | Netlify (front-end), Render (back-end), Neon (PostgreSQL) |

### Requisitos y dónde se explican

| Requisito | Sección | Archivos principales |
|-----------|---------|----------------------|
| Arquitectura n-capas | [1](#1-arquitectura-n-capas) | `backend/routes`, `controllers`, `services`, `repositories`, `models` |
| Funciones stateful y stateless | [2](#2-funciones-stateful-y-stateless) | `bloqueoService.js`, `usuariosEnLineaService.js`, `validacionesService.js` |
| Internacionalización | [3](#3-internacionalización) | `frontend/src/i18n/`, `backend/i18n/mensajes.js`, `middleware/idioma.js` |
| Validación front-end y back-end | [4](#4-validación-front-end-y-back-end) | `frontend/src/utils/validaciones.js`, `backend/services/validacionesService.js` |
| WebSockets | [5](#5-websockets) | `backend/realtime/socket.js`, `frontend/src/services/socket.js` |
| Servicios REST | [6](#6-servicios-rest) | `backend/routes/`, `backend/controllers/`, `frontend/src/services/api.js` |
| JWT | [7](#7-jwt-json-web-token) | `authService.js`, `middleware/autenticacion.js`, `frontend/src/services/auth.js` |
| Web Workers | [8](#8-web-workers) | `frontend/src/workers/importarPlacas.worker.js`, `views/ImportarView.vue` |
| Llamadas asíncronas | [9](#9-uso-de-llamadas-asíncronas) | `views/InicioView.vue`, `utils/asincrono.js`, `views/ImportarView.vue` |

### Usuarios de la aplicación

| Usuario | Rol | Qué puede hacer |
|---------|-----|-----------------|
| `admin` | Administrador | Registrar, editar y **eliminar** |
| `operador` (y las cuentas nuevas) | Operador | Registrar y editar; **no puede eliminar** |

---

## Vista general de la aplicación

**Inicio de sesión.** Nadie puede entrar sin una cuenta. El selector de idioma está disponible desde esta pantalla.

![Inicio de sesión](docs/img/1-login.png)

**Panel de inicio.** Muestra los totales, cuántos usuarios están conectados y el panel de llamadas asíncronas.

![Panel de inicio](docs/img/2-inicio-llamadas-asincronas.png)

**Registro de placas (administrador).** El listado con los botones de editar y eliminar. Arriba se ve "En línea: 2" y el usuario que inició sesión con su rol.

![Registro de placas](docs/img/9-placas-admin.png)

---

## 1. Arquitectura n-capas

### Qué es

Una **arquitectura n-capas** divide la aplicación en niveles, y cada uno tiene una sola responsabilidad. Cada capa solo se comunica con la capa vecina. Así, un cambio en una capa (por ejemplo, cambiar de base de datos) no obliga a reescribir las demás.

### Capas de la aplicación

```mermaid
flowchart TB
    subgraph P["Capa de presentación - frontend/"]
        vistas["Vistas Vue<br/>Login, Inicio, Placas, Importar, Conductores, Clima"]
        worker["Web Worker<br/>importarPlacas.worker.js"]
        servicios_front["services/<br/>api.js (REST + JWT), socket.js (WebSocket), auth.js, sesion.js"]
    end

    subgraph N["Capa de lógica de negocio - backend/"]
        mw["middleware/<br/>idioma, autenticar (JWT), autorizar (rol)"]
        rutas["routes/<br/>definen los servicios REST"]
        ctrl["controllers/<br/>reciben la petición y responden"]
        svc["services/<br/>reglas de negocio, stateful y stateless"]
        rt["realtime/socket.js<br/>WebSockets"]
    end

    subgraph D["Capa de acceso a datos - backend/"]
        repo["repositories/<br/>único lugar que consulta la BD"]
        modelos["models/<br/>Placa, Conductor, Usuario (Sequelize)"]
    end

    bd[("PostgreSQL")]

    vistas --> worker
    vistas --> servicios_front
    servicios_front -- "HTTP + JWT" --> mw --> rutas --> ctrl --> svc
    servicios_front <-. "WebSocket + JWT" .-> rt
    svc --> repo --> modelos -- "SQL" --> bd
    rt --> svc
```

| Capa | Carpeta | Responsabilidad |
|------|---------|-----------------|
| Presentación | [frontend/src/views/](frontend/src/views/), [frontend/src/components/](frontend/src/components/) | Pantallas e interacción con el usuario |
| Presentación (clientes) | [frontend/src/services/](frontend/src/services/) | Comunicación con el back-end (REST y WebSocket) y sesión |
| Negocio: middleware | [backend/middleware/](backend/middleware/) | Detectar el idioma, verificar el JWT y el rol antes del controlador |
| Negocio: rutas | [backend/routes/](backend/routes/) | Definir cada servicio REST (método + URL) |
| Negocio: controladores | [backend/controllers/](backend/controllers/) | Recibir la petición HTTP, llamar al servicio y responder con el código de estado |
| Negocio: servicios | [backend/services/](backend/services/) | Reglas: validar, evitar duplicados, verificar bloqueos, firmar tokens |
| Datos: repositorios | [backend/repositories/](backend/repositories/) | Consultas a la base de datos |
| Datos: modelos | [backend/models/](backend/models/) | Definición de las tablas `placas`, `conductores` y `usuarios` |
| Datos | PostgreSQL | Guardar la información |

### Recorrido de una petición por las capas

Cuando el usuario registra la placa `DEM-001`, la petición atraviesa todas las capas en orden:

```mermaid
sequenceDiagram
    participant V as Vista (PlacasView.vue)
    participant A as api.js
    participant M as Middleware
    participant R as Ruta
    participant C as Controlador
    participant S as Servicio
    participant Re as Repositorio
    participant BD as PostgreSQL

    V->>A: api.crearPlaca({ placa, categoria })
    A->>M: POST /api/placas + Authorization: Bearer
    M->>M: detectarIdioma, autenticar (JWT)
    M->>R: router.post('/placas')
    R->>C: placaController.crear
    C->>S: placaService.crear(req.body)
    S->>S: validar() y normalizarPlaca()
    S->>Re: repo.crear(datos)
    Re->>BD: INSERT INTO placas
    BD-->>Re: fila creada
    Re-->>S: placa
    S-->>C: placa
    C-->>A: 201 Created + JSON
    A-->>V: actualiza la tabla
```

El código de cada capa, en ese mismo orden:

**Ruta** — [backend/routes/placaRoutes.js:8-14](backend/routes/placaRoutes.js#L8-L14): solo define qué URL atiende qué función.

```js
router.use('/placas', autenticar);

router.get('/placas', c.listar);             // 200 lista
router.get('/placas/:id', c.obtener);        // 200 uno · 404
router.post('/placas', c.crear);             // 201 creado · 400 · 409
router.put('/placas/:id', c.actualizar);     // 200 actualizado · 400 · 404 · 409 · 423
router.delete('/placas/:id', autorizar('admin'), c.eliminar); // 204 · 403 · 404 · 423
```

**Controlador** — [backend/controllers/placaController.js:10-16](backend/controllers/placaController.js#L10-L16): recibe la petición, llama al servicio y responde. No contiene reglas de negocio.

```js
async function crear(req, res) {
  try {
    const dato = await service.crear(req.body);
    notificarCambio(EVENTO, 'creado', dato, socketOrigen(req));
    res.status(201).json(dato);
  } catch (e) { responderError(req, res, e); }
}
```

**Servicio** — [backend/services/placaService.js:18-26](backend/services/placaService.js#L18-L26): aplica las reglas (validar, normalizar, evitar duplicados).

```js
async function crear(data) {
  validar(data);
  const datos = prepararDatos(data);

  const placa = await conControlDeDuplicado(
    () => repo.crear(datos), 'PLACA_DUPLICADA', { placa: datos.placa },
  );
  return placa;
}
```

**Repositorio** — [backend/repositories/placaRepository.js](backend/repositories/placaRepository.js): el único lugar que habla con la base de datos.

```js
const { Placa } = require('../models');

const crear = (data) => Placa.create(data);
const listar = () => Placa.findAll({ order: [['id', 'ASC']] });
const buscarPorId = (id) => Placa.findByPk(id);
const actualizar = (id, data) => Placa.update(data, { where: { id } });
const eliminar = (id) => Placa.destroy({ where: { id } });
```

**Modelo** — [backend/models/Placa.js](backend/models/Placa.js): define la tabla.

```js
const Placa = sequelize.define('Placa', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  placa: { type: DataTypes.STRING(10), allowNull: false, unique: true },
  categoria: { type: DataTypes.ENUM('tracto', 'carreta'), allowNull: false },
}, {
  tableName: 'placas',
  timestamps: true,
});
```

### Las capas también en la publicación

Al publicar la aplicación en internet, cada capa quedó en un servicio distinto, lo que muestra que las capas son realmente independientes:

```mermaid
flowchart LR
    U["Navegador"] -->|"HTML, CSS, JS"| F["Netlify<br/>capa de presentación"]
    U -->|"REST + WebSocket con JWT"| B["Render<br/>capa de lógica de negocio"]
    B -->|"SQL sobre SSL"| D[("Neon<br/>capa de datos")]
```

---

## 2. Funciones stateful y stateless

### Qué es

| | Stateless (sin estado) | Stateful (con estado) |
|---|------------------------|------------------------|
| Definición | El resultado depende solo de los datos que recibe; no recuerda nada entre llamadas | Guarda información entre una llamada y otra, y su respuesta depende de ella |
| Ejemplo | "¿`ABC-123` es una placa válida?" siempre responde lo mismo | "¿Alguien está editando la placa 5?" depende de lo que pasó antes |
| En esta aplicación | Las validaciones | El bloqueo de edición y los usuarios en línea |

### Funciones stateless: validaciones

**Dónde:** [backend/services/validacionesService.js](backend/services/validacionesService.js).

Cada función recibe un valor y devuelve `true` o `false`. No guarda nada y no depende de llamadas anteriores:

```js
//  Funciones stateless - validaciones

// Placas
function validarFormatoPlaca(placa) {
  const patron = /^[A-Z]{3}-?\d{3}$/i;
  return patron.test((placa || '').trim());
}

// DNI peruano: exactamente 8 digitos numericos.
function validarDNI(dni) {
  const patron = /^\d{8}$/;
  return patron.test((dni || '').trim());
}

// Contrasena: minimo 8 caracteres, con al menos una letra y un numero.
function validarPassword(password) {
  const patron = /^(?=.*[A-Za-z])(?=.*\d).{8,64}$/;
  return patron.test(password || '');
}

// Normaliza la placa si "abc123" y "ABC-123" se guardan igual y no se registran dos veces.
function normalizarPlaca(placa) {
  const limpia = (placa || '').trim().toUpperCase().replace('-', '');
  return `${limpia.slice(0, 3)}-${limpia.slice(3)}`;
}
```

| Función | Regla |
|---------|-------|
| `validarFormatoPlaca` | 3 letras + guion opcional + 3 dígitos |
| `validarDNI` | 8 dígitos |
| `validarNombre` | Solo letras (con tildes y ñ) y un espacio entre palabras |
| `validarLicencia` | 1 letra + 8 dígitos |
| `validarUsuario` | De 4 a 20 letras, números o guion bajo |
| `validarPassword` | Mínimo 8 caracteres, con letras y números |
| `normalizarPlaca` | Convierte `abc123` en `ABC-123` |

Los **servicios REST** también son stateless: gracias al JWT, el servidor no guarda sesiones (ver [sección 7](#7-jwt-json-web-token)).

### Stateful 1: bloqueo de edición

**Dónde:** [backend/services/bloqueoService.js](backend/services/bloqueoService.js).

El servidor recuerda **qué registro está editando cada usuario**. Ese estado vive en un `Map` en la memoria del servidor:

```js
/**
 * STATEFUL 1: que registro esta editando cada usuario.
 * Se guarda en la memoria del servidor: modulo:id -> { socketId, usuario }.
 */
const bloqueos = new Map();

const clave = (modulo, id) => `${modulo}:${id}`;

// Intenta reservar el registro. Falla si ya lo tiene otra conexion.
function bloquear(modulo, id, socketId, usuario = '') {
  const actual = bloqueos.get(clave(modulo, id));
  if (actual && actual.socketId !== socketId) return false;
  bloqueos.set(clave(modulo, id), { socketId, usuario });
  return true;
}

// Cuando un usuario cierra la pagina se liberan todos sus registros.
function liberarTodos(socketId) {
  for (const [k, dueno] of bloqueos) {
    if (dueno.socketId === socketId) bloqueos.delete(k);
  }
}
```

El estado se usa en dos lugares:

1. **En la interfaz**: los demás usuarios ven la fila en amarillo con "En edición por admin" (lo reciben por WebSocket, [sección 5](#5-websockets)).
2. **En la API REST**: aunque alguien intente modificar el registro sin pasar por la interfaz, el servicio lo impide con el código `423 Locked`, en [backend/services/placaService.js:46-50](backend/services/placaService.js#L46-L50):

```js
// No se puede modificar un registro que otro usuario esta editando.
function verificarBloqueo(id, socketId) {
  if (bloqueoService.bloqueadoPorOtro('placas', Number(id), socketId)) {
    throw errorNegocio(423, 'REGISTRO_BLOQUEADO');
  }
}
```

```mermaid
sequenceDiagram
    participant A as Admin (navegador)
    participant S as Servidor (bloqueoService)
    participant O as Operador (navegador)

    A->>S: edicion:bloquear { placas, 1 }
    S->>S: bloqueos.set('placas:1', admin)
    S-->>A: { ok: true } y abre el formulario
    S--)O: edicion:bloqueos [placas:1 por admin]
    Note over O: Fila amarilla: "En edición por admin"
    A->>S: edicion:liberar (guardó o canceló)
    S->>S: bloqueos.delete('placas:1')
    S--)O: edicion:bloqueos []
```

**Evidencia.** El administrador abre la edición de `TRK-101`:

![Administrador editando](docs/img/10-admin-editando.png)

Al mismo tiempo, en la ventana del operador, la fila queda bloqueada con el nombre de quien la edita. Además, el operador no tiene el botón de eliminar, porque su rol no lo permite:

![Bloqueo visto por el operador](docs/img/7-bloqueo-con-nombre.png)

### Stateful 2: usuarios en línea

**Dónde:** [backend/services/usuariosEnLineaService.js](backend/services/usuariosEnLineaService.js).

El servidor recuerda **las conexiones abiertas** y el usuario de cada una:

```js
/**
 * STATEFUL 2: usuarios en linea.
 * Guarda en la memoria del servidor las conexiones WebSocket abiertas y
 * el usuario (del JWT) de cada una: socketId -> usuario.
 */
const conectados = new Map();

function registrarConexion(socketId, usuario) {
  conectados.set(socketId, usuario);
}

function registrarDesconexion(socketId) {
  conectados.delete(socketId);
}

// Usuarios distintos conectados (uno puede tener varias ventanas).
function listarUsuarios() {
  return [...new Set(conectados.values())].sort();
}
```

Se ve en la barra superior ("En línea: 2") y en la tarjeta "Usuarios en línea" del panel de inicio (capturas anteriores).

---

## 3. Internacionalización

### Qué es

La **internacionalización (i18n)** permite que la aplicación se use en varios idiomas sin cambiar el código: los textos se guardan en archivos de traducción y se elige el idioma en tiempo de ejecución. Esta aplicación está en **español, inglés y portugués**, tanto en la interfaz como en los mensajes de error que envía el servidor.

### Cómo funciona

```mermaid
flowchart LR
    sel["Selector de idioma"] --> loc["vue-i18n<br/>locale = 'en'"]
    loc --> textos["Interfaz con en.json"]
    loc --> hdr["api.js agrega<br/>Accept-Language: en"]
    hdr --> mw["middleware/idioma.js<br/>req.idioma = 'en'"]
    mw --> tr["mensajes.js<br/>traducir('en', 'PLACA_DUPLICADA')"]
    tr --> resp["Respuesta JSON<br/>en inglés"]
```

### En el front-end

**Dónde:** [frontend/src/i18n/](frontend/src/i18n/): `index.js`, `es.json`, `en.json` y `pt.json`.

[frontend/src/i18n/index.js](frontend/src/i18n/index.js) configura vue-i18n y elige el idioma inicial:

```js
// Prioridad: parametro de URL (?lang=en) > ultimo idioma elegido > 'es'.
function detectarIdiomaInicial() {
  const params = new URLSearchParams(window.location.search);
  const candidatos = [params.get('lang'), leerIdiomaGuardado()];
  return candidatos.find((lang) => IDIOMAS_SOPORTADOS.includes(lang)) || 'es';
}

const i18n = createI18n({
  legacy: false, // necesario para usar useI18n() con <script setup>
  locale: detectarIdiomaInicial(),
  fallbackLocale: 'es',
  messages: { es, en, pt },
});
```

Los textos están en archivos JSON con las mismas claves en cada idioma. Por ejemplo, la clave `validacion.placa` en [es.json:80](frontend/src/i18n/es.json#L80) y en [en.json:80](frontend/src/i18n/en.json#L80):

```json
"placa": "La placa debe ser 3 letras + 3 dígitos (ej. ABC-123)"
"placa": "The plate must be 3 letters + 3 digits (e.g. ABC-123)"
```

En las vistas nunca se escribe el texto directamente, sino su clave: `{{ t('placas.listado') }}`. Al cambiar de idioma con el selector, se ejecuta `cambiarIdioma` ([App.vue:76-80](frontend/src/App.vue#L76-L80)), y toda la interfaz cambia sin recargar:

```js
function cambiarIdioma(lang) {
  locale.value = lang;
  guardarIdioma(lang);
  router.replace({ query: { ...route.query, lang } });
}
```

### En el back-end

El servidor también responde en el idioma del usuario. El front-end envía el idioma en cada petición ([api.js:17](frontend/src/services/api.js#L17)):

```js
config.headers['Accept-Language'] = i18n.global.locale.value;
```

El middleware [backend/middleware/idioma.js](backend/middleware/idioma.js) lee esa cabecera:

```js
function detectarIdioma(req, res, next) {
  const cabecera = req.headers['accept-language'] || '';
  const preferidos = cabecera.split(',').map((parte) => parte.trim().slice(0, 2).toLowerCase());
  req.idioma = preferidos.find((lang) => IDIOMAS.includes(lang)) || 'es';
  next();
}
```

Los servicios no escriben mensajes: lanzan un **código** (por ejemplo `PLACA_DUPLICADA`). El diccionario [backend/i18n/mensajes.js](backend/i18n/mensajes.js) tiene ese código en los tres idiomas ([líneas 11, 38 y 65](backend/i18n/mensajes.js#L11)):

```js
es: { PLACA_DUPLICADA: 'Ya existe una placa registrada con el número {placa}', ... },
en: { PLACA_DUPLICADA: 'A plate with number {placa} is already registered', ... },
pt: { PLACA_DUPLICADA: 'Já existe uma placa cadastrada com o número {placa}', ... },
```

La función `traducir` ([mensajes.js:91-95](backend/i18n/mensajes.js#L91-L95)) elige el texto y reemplaza los datos variables:

```js
function traducir(idioma, codigo, params = {}) {
  const diccionario = MENSAJES[idioma] || MENSAJES.es;
  const texto = diccionario[codigo] || MENSAJES.es[codigo] || codigo;
  return texto.replace(/\{(\w+)\}/g, (_, clave) => params[clave] ?? `{${clave}}`);
}
```

Y [backend/controllers/responderError.js](backend/controllers/responderError.js) la usa en todas las respuestas de error:

```js
function responderError(req, res, e) {
  const codigo = e.codigo || 'ERROR_INTERNO';
  if (!e.codigo) console.error(e);
  res.status(e.status || 500).json({
    codigo,
    error: traducir(req.idioma, codigo, e.params),
  });
}
```

**Evidencia.** Con la interfaz en inglés, al registrar una placa repetida, tanto los textos de la pantalla como el error que devuelve el servidor (`409`) aparecen en inglés:

![Internacionalización en inglés](docs/img/13-i18n-ingles-error-backend.png)

---

## 4. Validación front-end y back-end

### Qué es

Los datos se validan **dos veces**:

| | Front-end | Back-end |
|---|-----------|----------|
| Cuándo | Mientras el usuario escribe | Cuando llega la petición al servidor |
| Para qué | Dar respuesta inmediata y no enviar peticiones inútiles | **Seguridad**: una petición puede llegar sin pasar por el formulario (Postman, curl, otro programa) |
| Si falla | El campo se pone en rojo y el botón se desactiva | El servidor responde `400 Bad Request` con el motivo |

Las dos capas usan **las mismas reglas** (las mismas expresiones regulares), así que nunca se contradicen.

### En el front-end

**Dónde:** [frontend/src/utils/validaciones.js](frontend/src/utils/validaciones.js).

```js
export const PATRONES = {
  // Solo letras (incluye tildes y ñ) separadas por un espacio simple.
  nombre: /^[A-Za-zÁÉÍÓÚÜáéíóúüÑñ]+( [A-Za-zÁÉÍÓÚÜáéíóúüÑñ]+)*$/,
  // DNI peruano: exactamente 8 digitos.
  dni: /^\d{8}$/,
  // Licencia de conducir peruana: 1 letra + 8 digitos (ej. Q12345678).
  licencia: /^[A-Z]\d{8}$/i,
  // Placa: 3 letras + guion opcional + 3 digitos (ej. ABC-123).
  placa: /^[A-Z]{3}-?\d{3}$/i,
  // Usuario: de 4 a 20 letras, numeros o guion bajo.
  usuario: /^[A-Za-z0-9_]{4,20}$/,
  // Contrasena: minimo 8 caracteres, con al menos una letra y un numero.
  password: /^(?=.*[A-Za-z])(?=.*\d).{8,64}$/,
};

export function validarCampo(campo, valor) {
  const texto = (valor || '').trim();
  if (!texto) return 'validacion.requerido';
  if (!PATRONES[campo].test(texto)) return `validacion.${campo}`;
  return '';
}
```

Los formularios recalculan los errores cada vez que cambia un campo, con una propiedad `computed` ([PlacasView.vue:132-135](frontend/src/views/PlacasView.vue#L132-L135)):

```js
// La placa se valida con regex; la categoria solo debe estar seleccionada.
const errores = computed(() => ({
  placa: validarCampo('placa', form.value.placa),
  categoria: form.value.categoria ? '' : 'validacion.categoria',
}));
```

El error devuelto es una **clave de traducción** (`validacion.placa`), así que el mensaje aparece en el idioma elegido.

**Evidencia.** En el formulario de placas, `AB-12` no cumple el formato: el campo se marca en rojo y el botón queda desactivado:

![Validación front-end en placas](docs/img/11-validacion-front-placa.png)

En el registro de usuarios se validan los tres campos a la vez:

![Validación front-end en el registro](docs/img/6-registro-validacion.png)

### En el back-end

**Dónde:** [backend/services/validacionesService.js](backend/services/validacionesService.js) (las reglas, [sección 2](#funciones-stateless-validaciones)) y cada servicio que las aplica. Por ejemplo, [backend/services/placaService.js:8-12](backend/services/placaService.js#L8-L12):

```js
// Validacion back-end: se repite aunque el front-end ya valide, porque una
// peticion HTTP puede llegar sin pasar por el formulario.
function validar({ placa, categoria }) {
  if (!placa || !categoria) throw errorNegocio(400, 'PLACA_REQUERIDA');
  if (!validarFormatoPlaca(placa)) throw errorNegocio(400, 'PLACA_INVALIDA');
  if (!['tracto', 'carreta'].includes(categoria)) throw errorNegocio(400, 'CATEGORIA_INVALIDA');
}
```

El servidor también detecta lo que el front-end no puede saber, como una placa o un DNI repetidos (`409`).

**Evidencia.** Peticiones enviadas directamente a la API, sin pasar por el formulario: `AB-12` responde `400 PLACA_INVALIDA` y `TRK-101` (repetida) responde `409 PLACA_DUPLICADA`. La captura completa está en la [sección 6](#6-servicios-rest).

### La misma validación en el Web Worker

El Web Worker que valida archivos CSV importa **las mismas reglas** del front-end ([importarPlacas.worker.js:5](frontend/src/workers/importarPlacas.worker.js#L5)), así que un archivo se valida igual que el formulario:

```js
import { PATRONES, normalizarPlaca } from '../utils/validaciones.js';
```

---

## 5. WebSockets

### Qué es

En HTTP, el navegador **pregunta** y el servidor **responde**; el servidor no puede avisar nada por su cuenta. Un **WebSocket** mantiene una **conexión abierta todo el tiempo** entre el navegador y el servidor, así el servidor puede **enviar mensajes en el momento en que algo cambia**. Se usó la librería **Socket.IO**, que además se reconecta sola si la conexión se corta.

| | HTTP (API REST) | WebSocket |
|---|-----------------|-----------|
| Conexión | Se abre y se cierra en cada petición | Queda abierta |
| Quién inicia | Siempre el navegador | Cualquiera de los dos |
| Uso en la aplicación | Registrar, editar, eliminar, listar | Avisar cambios, usuarios en línea y bloqueos de edición |

### Qué se transmite en tiempo real

| Evento | Dirección | Para qué |
|--------|-----------|----------|
| `placas:cambio` / `conductores:cambio` | Servidor a navegadores | Otro usuario creó, editó o eliminó un registro: la tabla se recarga y aparece un aviso |
| `usuarios:conectados` | Servidor a navegadores | Cantidad y nombres de los usuarios en línea |
| `edicion:bloquear` / `edicion:liberar` | Navegador a servidor | Reservar o soltar un registro para editarlo |
| `edicion:bloqueos` | Servidor a navegadores | Lista de registros que se están editando |

### En el back-end

**Dónde:** [backend/realtime/socket.js](backend/realtime/socket.js). Socket.IO comparte el mismo servidor HTTP que Express.

Al conectarse, se registra el usuario en línea y se escuchan los eventos de bloqueo ([socket.js:39-66](backend/realtime/socket.js#L39-L66)):

```js
io.on('connection', (socket) => {
  const { usuario } = socket.data.usuario;
  usuariosEnLinea.registrarConexion(socket.id, usuario);
  avisarConectados();
  socket.emit('edicion:bloqueos', bloqueoService.listar());

  // El navegador pide editar un registro; se le responde si pudo o no.
  socket.on('edicion:bloquear', ({ modulo, id } = {}, responder) => {
    if (!MODULOS.includes(modulo) || typeof responder !== 'function') return;
    const ok = bloqueoService.bloquear(modulo, Number(id), socket.id, usuario);
    responder({ ok });
    if (ok) avisarBloqueos();
  });

  // Si cierra la pagina, se liberan sus registros.
  socket.on('disconnect', () => {
    usuariosEnLinea.registrarDesconexion(socket.id);
    bloqueoService.liberarTodos(socket.id);
    avisarBloqueos();
    avisarConectados();
  });
});
```

Cuando un controlador REST cambia un dato, avisa a **todos los demás** navegadores ([socket.js:76-81](backend/realtime/socket.js#L76-L81)). Al navegador que hizo el cambio no se le avisa, porque ya actualizó su propia tabla:

```js
function notificarCambio(evento, accion, dato, socketOrigen) {
  if (!io) return;
  const mensaje = { accion, dato };
  if (socketOrigen) io.except(socketOrigen).emit(evento, mensaje);
  else io.emit(evento, mensaje);
}
```

### En el front-end

**Dónde:** [frontend/src/services/socket.js](frontend/src/services/socket.js). Hay una sola conexión para toda la aplicación, y envía el JWT al conectarse ([socket.js:10-14](frontend/src/services/socket.js#L10-L14)):

```js
export const socket = io(URL_BACKEND, {
  autoConnect: false,
  // Se evalua en cada conexion y reconexion: siempre envia el token vigente.
  auth: (cb) => cb({ token: sesion.token, idioma: i18n.global.locale.value }),
});
```

Las vistas se suscriben a los eventos con `useTiempoReal`. La tabla de placas se recarga sola cuando otro usuario la cambia ([PlacasView.vue:225](frontend/src/views/PlacasView.vue#L225)):

```js
useTiempoReal('placas:cambio', cargar);
```

Y el componente [frontend/src/components/Notificaciones.vue](frontend/src/components/Notificaciones.vue) muestra el aviso en cualquier pantalla:

```js
useTiempoReal('placas:cambio', ({ accion, dato }) => {
  mostrar(accion, t(`tiempoReal.placa.${accion}`, { placa: dato.placa }));
});
```

```mermaid
sequenceDiagram
    participant A as Navegador admin
    participant S as Servidor (Express + Socket.IO)
    participant BD as PostgreSQL
    participant O as Navegador operador

    A->>S: POST /api/placas (HTTP)
    S->>BD: INSERT
    BD-->>S: placa guardada
    S-->>A: 201 Created
    S--)O: placas:cambio { creado, DEM-001 } (WebSocket)
    O->>S: GET /api/placas (recarga la tabla)
    Note over O: Aviso: "Otro usuario registró la placa DEM-001"
```

**Evidencia.** El administrador registró `DEM-001`. En la ventana del operador, la tabla pasó a 13 registros sin recargar y apareció el aviso en la esquina inferior derecha:

![Aviso en tiempo real](docs/img/12-tiempo-real-aviso.png)

---

## 6. Servicios REST

### Qué es

**REST** es un estilo para diseñar servicios web:

- Cada dato es un **recurso** con su propia URL: `/api/placas`, `/api/placas/5`.
- El **método HTTP** indica la acción: `GET` leer, `POST` crear, `PUT` actualizar, `DELETE` eliminar.
- El servidor responde en **JSON** y usa los **códigos de estado HTTP** para indicar el resultado.
- Es **sin estado**: cada petición lleva todo lo necesario para atenderla, incluido el token.

### Servicios de la aplicación

| Método | URL | Requiere | Respuesta correcta | Errores posibles |
|--------|-----|----------|--------------------|------------------|
| `POST` | `/api/auth/registro` | — | `201` token y usuario | `400`, `409` |
| `POST` | `/api/auth/login` | — | `200` token y usuario | `400`, `401` |
| `GET` | `/api/auth/perfil` | JWT | `200` usuario | `401` |
| `GET` | `/api/placas` | JWT | `200` lista | `401` |
| `GET` | `/api/placas/:id` | JWT | `200` una placa | `401`, `404` |
| `POST` | `/api/placas` | JWT | `201` creada | `400`, `401`, `409` |
| `PUT` | `/api/placas/:id` | JWT | `200` actualizada | `400`, `401`, `404`, `409`, `423` |
| `DELETE` | `/api/placas/:id` | JWT + rol admin | `204` sin contenido | `401`, `403`, `404`, `423` |
| `GET` `POST` `PUT` `DELETE` | `/api/conductores[/:id]` | Igual que placas | Igual que placas | Igual que placas |
| `GET` | `/api/health` | — | `200 {"status":"ok"}` | — |

| Código | Significado en la aplicación |
|--------|------------------------------|
| `200 OK` | Lectura o actualización correcta |
| `201 Created` | Registro o usuario creado |
| `204 No Content` | Registro eliminado |
| `400 Bad Request` | Datos con formato incorrecto o JSON mal formado |
| `401 Unauthorized` | Falta el token, es inválido o venció |
| `403 Forbidden` | El rol no tiene permiso |
| `404 Not Found` | El registro o la ruta no existe |
| `409 Conflict` | Placa, DNI o usuario repetido |
| `423 Locked` | Otro usuario está editando el registro |

### Dónde está

**Registro de las rutas** — [backend/server.js:25-35](backend/server.js#L25-L35). Toda URL bajo `/api` que no exista responde `404` en JSON, y un cuerpo que no es JSON válido responde `400`:

```js
// Servicios REST
app.use('/api', authRoutes);       // /api/auth/...  (login, registro, perfil)
app.use('/api', placaRoutes);      // /api/placas      (protegido con JWT)
app.use('/api', conductorRoutes);  // /api/conductores (protegido con JWT)

// Cualquier otra ruta de la API responde 404 en JSON.
app.use('/api', (req, res) => responderError(req, res, errorNegocio(404, 'RUTA_NO_EXISTE')));

// Cuerpo JSON mal formado -> 400 en vez de una pagina de error HTML.
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return responderError(req, res, errorNegocio(400, 'JSON_INVALIDO'));
  return responderError(req, res, err);
});
```

**Rutas por recurso** — [backend/routes/placaRoutes.js](backend/routes/placaRoutes.js), [conductorRoutes.js](backend/routes/conductorRoutes.js) y [authRoutes.js](backend/routes/authRoutes.js) (el código está en la [sección 1](#recorrido-de-una-petición-por-las-capas)).

**Códigos de estado** — en los controladores: `201` al crear ([placaController.js:14](backend/controllers/placaController.js#L14)) y `204` al eliminar ([placaController.js:42](backend/controllers/placaController.js#L42)):

```js
async function eliminar(req, res) {
  try {
    await service.eliminar(req.params.id, socketOrigen(req));
    notificarCambio(EVENTO, 'eliminado', { id: Number(req.params.id) }, socketOrigen(req));
    res.status(204).send();
  } catch (e) { responderError(req, res, e); }
}
```

**Cliente de la API** — [frontend/src/services/api.js:40-57](frontend/src/services/api.js#L40-L57): las vistas nunca escriben URLs; usan estas funciones:

```js
export default {
  // Autenticacion (publicas)
  login: (datos) => api.post('/auth/login', datos),
  registro: (datos) => api.post('/auth/registro', datos),
  perfil: () => api.get('/auth/perfil'),

  // Recurso /placas (protegido con JWT)
  listarPlacas: () => api.get('/placas'),
  obtenerPlaca: (id) => api.get(`/placas/${id}`),
  crearPlaca: (data, opciones) => api.post('/placas', data, opciones),
  actualizarPlaca: (id, data) => api.put(`/placas/${id}`, data),
  eliminarPlaca: (id) => api.delete(`/placas/${id}`),
  ...
};
```

**Evidencia.** Peticiones reales enviadas a la API, con su código de estado y la respuesta JSON. Se ven el `401` sin token, el login que devuelve el JWT, la lectura (`200`), el recurso inexistente (`404`), la validación back-end (`400`), el duplicado (`409`), el mismo error en inglés y el operador que intenta eliminar (`403`):

![Peticiones a la API REST](docs/img/15-api-rest-jwt.png)

---

## 7. JWT (JSON Web Token)

### Qué es

Un **JWT** es un texto firmado que el servidor entrega al iniciar sesión. Tiene tres partes separadas por puntos: **encabezado**, **contenido** (quién es el usuario y su rol) y **firma**. El navegador lo envía en cada petición, y el servidor verifica la firma con su clave secreta (`JWT_SECRET`).

- Si alguien modifica el contenido (por ejemplo, cambia `operador` por `admin`), la firma deja de coincidir y el servidor responde `401`.
- El token **vence** (en esta aplicación, a las 2 horas).
- El servidor **no guarda sesiones**: solo verifica la firma. Por eso la API REST es stateless.

**Evidencia.** El contenido real del token del administrador, decodificado:

![Contenido del JWT](docs/img/16-jwt-contenido.png)

### Flujo completo

```mermaid
sequenceDiagram
    participant N as Navegador
    participant API as API REST
    participant MW as Middleware autenticar
    participant AS as authService

    N->>API: POST /api/auth/login { usuario, password }
    API->>AS: login()
    AS->>AS: bcrypt.compare(password, hash)
    AS->>AS: jwt.sign({ sub, usuario, nombre, rol }, JWT_SECRET, 2h)
    API-->>N: 200 { token, expira, usuario }
    N->>N: guarda el token (localStorage)

    N->>API: GET /api/placas + Authorization: Bearer token
    API->>MW: autenticar
    MW->>AS: verificarToken(token)
    AS-->>MW: { usuario, rol } o error 401
    MW->>API: req.usuario = ... y continúa
    API-->>N: 200 lista de placas
```

### En el back-end

**Crear el token** — [backend/services/authService.js:17-23](backend/services/authService.js#L17-L23). El contenido lleva lo necesario para identificar al usuario sin consultar la base de datos en cada petición:

```js
function firmarToken(u) {
  return jwt.sign(
    { sub: String(u.id), usuario: u.usuario, nombre: u.nombre, rol: u.rol },
    secreto,
    { expiresIn: expira },
  );
}
```

**Login** — [authService.js:51-58](backend/services/authService.js#L51-L58). La contraseña nunca se guarda en texto plano: se compara con su hash bcrypt:

```js
async function login({ usuario, password } = {}) {
  if (!usuario || !password) throw errorNegocio(400, 'LOGIN_REQUERIDO');
  const encontrado = await repo.buscarPorUsuario(usuario.trim().toLowerCase());
  // Mismo mensaje si no existe el usuario o si la contrasena esta mal,
  // para no revelar que nombres de usuario existen.
  const ok = encontrado && await bcrypt.compare(password, encontrado.password_hash);
  if (!ok) throw errorNegocio(401, 'CREDENCIALES_INVALIDAS');
  return respuestaSesion(encontrado);
}
```

**Verificar el token** — [authService.js:69-77](backend/services/authService.js#L69-L77):

```js
function verificarToken(token) {
  if (!token) throw errorNegocio(401, 'TOKEN_REQUERIDO');
  try {
    return jwt.verify(token, secreto);
  } catch (e) {
    if (e.name === 'TokenExpiredError') throw errorNegocio(401, 'TOKEN_EXPIRADO');
    throw errorNegocio(401, 'TOKEN_INVALIDO');
  }
}
```

**Proteger las rutas** — [backend/middleware/autenticacion.js](backend/middleware/autenticacion.js). `autenticar` exige el token; `autorizar` revisa el rol que viene dentro del token:

```js
// Protege una ruta: exige el header  Authorization: Bearer <token>.
function autenticar(req, res, next) {
  const [tipo, token] = (req.headers.authorization || '').split(' ');
  try {
    req.usuario = verificarToken(tipo === 'Bearer' ? token : null);
    next();
  } catch (e) {
    responderError(req, res, e);
  }
}

// Autorizacion por rol, leido del propio token (no se consulta la base de datos).
function autorizar(...roles) {
  return (req, res, next) => {
    if (roles.includes(req.usuario?.rol)) return next();
    responderError(req, res, errorNegocio(403, 'SIN_PERMISO'));
  };
}
```

Se aplican en las rutas: todas las de placas exigen token, y eliminar exige además el rol admin ([placaRoutes.js:8](backend/routes/placaRoutes.js#L8) y [:14](backend/routes/placaRoutes.js#L14)).

**Proteger los WebSockets** — [backend/realtime/socket.js:19-29](backend/realtime/socket.js#L19-L29). Sin un token válido, se rechaza la conexión en tiempo real:

```js
io.use((socket, next) => {
  const { token, idioma } = socket.handshake.auth || {};
  try {
    socket.data.usuario = verificarToken(token);
    next();
  } catch (e) {
    const err = new Error(traducir(idioma, e.codigo));
    err.data = { codigo: e.codigo };
    next(err);
  }
});
```

### En el front-end

| Archivo | Qué hace |
|---------|----------|
| [frontend/src/services/sesion.js](frontend/src/services/sesion.js) | Guarda el token, el usuario y la fecha de vencimiento en `localStorage` |
| [frontend/src/services/api.js:12](frontend/src/services/api.js#L12) | Envía el token en **cada** petición |
| [frontend/src/services/api.js:30](frontend/src/services/api.js#L30) | Si el servidor responde `401` por el token, cierra la sesión |
| [frontend/src/services/auth.js:8-14](frontend/src/services/auth.js#L8-L14) | Cierra la sesión sola cuando llega la hora de vencimiento |
| [frontend/src/router.js:34-42](frontend/src/router.js#L34-L42) | Sin token vigente, solo se puede ver `/login` |

```js
// api.js: JWT en cada peticion
api.interceptors.request.use((config) => {
  if (sesion.token) config.headers.Authorization = `Bearer ${sesion.token}`;
  ...
});

// router.js: guardia de navegacion
router.beforeEach((to) => {
  if (to.meta.publica) {
    return to.name === 'login' && autenticado() ? { name: 'inicio' } : true;
  }
  if (!autenticado()) {
    return { name: 'login', query: { destino: to.fullPath } };
  }
  return true;
});

// auth.js: cierre automatico al vencer
function programarExpiracion() {
  clearTimeout(temporizador);
  const restante = sesion.expira - Date.now();
  if (restante > 0) {
    temporizador = setTimeout(() => cerrarSesion('TOKEN_EXPIRADO'), Math.min(restante, 2 ** 31 - 1));
  }
}
```

**Evidencia:**
- Sin token, la API responde `401`, y con el token del operador, eliminar responde `403` ([captura de la sección 6](#6-servicios-rest)).
- El operador no ve el botón de eliminar ([captura de la sección 2](#stateful-1-bloqueo-de-edición)).
- Cuando el token vence, la aplicación vuelve sola al login con el aviso. Para esta captura, el servidor se configuró con un vencimiento de 15 segundos:

![Token expirado](docs/img/8-token-expirado.png)

---

## 8. Web Workers

### Qué es

JavaScript en el navegador se ejecuta en **un solo hilo**, el **hilo principal**, que también dibuja la página y atiende los clics. Si ese hilo hace una tarea pesada, la página **se congela**. Un **Web Worker** ejecuta código en **otro hilo**, en segundo plano. El worker **no puede tocar la página** (no tiene acceso al DOM): se comunica con el hilo principal solo por **mensajes** (`postMessage` y `onmessage`).

En la aplicación, el worker se usa en **Importar placas**: lee y valida archivos CSV de hasta 50 000 filas sin congelar la página.

### Cómo funciona

```mermaid
sequenceDiagram
    participant U as Usuario
    participant V as Hilo principal (ImportarView.vue)
    participant W as Web Worker (importarPlacas.worker.js)

    U->>V: Elige placas-50000.csv
    V->>V: new Worker(...)
    V->>W: postMessage({ archivo, existentes })
    W->>W: archivo.text()
    loop Cada 2000 filas
        W->>W: valida con PATRONES
        W-->>V: { tipo: 'progreso', procesadas, total }
        Note over V: La página sigue respondiendo y el reloj avanza
    end
    W-->>V: { tipo: 'resultado', filas, resumen, milisegundos }
    V->>U: Muestra el resumen y la tabla
```

### Dónde está

**El worker** — [frontend/src/workers/importarPlacas.worker.js](frontend/src/workers/importarPlacas.worker.js). Recibe el archivo, lo lee, valida cada fila, avisa el progreso y devuelve el resultado ([líneas 41-79](frontend/src/workers/importarPlacas.worker.js#L41-L79)):

```js
self.onmessage = async ({ data }) => {
  const inicio = performance.now();
  try {
    // 1. Leer el archivo (tambien dentro del worker).
    const texto = await data.archivo.text();
    const lineas = texto.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
    if (!lineas.length) throw new Error('importar.errorVacio');

    // 2. Detectar el separador y si la primera fila es el encabezado.
    const separador = lineas[0].includes(';') ? ';' : ',';
    const tieneEncabezado = /placa/i.test(lineas[0]);
    const datos = tieneEncabezado ? lineas.slice(1) : lineas;

    // 3. Validar cada fila.
    ...
    datos.forEach((linea, i) => {
      const columnas = separar(linea, separador);
      const fila = { numero: ..., ...revisarFila(columnas, vistas, existentes) };
      resumen[fila.estado]++;
      filas.push(fila);
      if ((i + 1) % AVISAR_CADA === 0) {
        self.postMessage({ tipo: 'progreso', procesadas: i + 1, total: datos.length });
      }
    });

    self.postMessage({
      tipo: 'resultado',
      filas,
      resumen,
      milisegundos: Math.round(performance.now() - inicio),
    });
  } catch (e) {
    self.postMessage({ tipo: 'error', clave: ... });
  }
};
```

Cada fila se clasifica como **válida**, **con error**, **repetida** en el archivo o **ya registrada** en la base de datos ([líneas 26-39](frontend/src/workers/importarPlacas.worker.js#L26-L39)):

```js
function revisarFila(columnas, vistas, existentes) {
  const [placaOriginal = '', categoriaOriginal = ''] = columnas;
  const categoria = categoriaOriginal.toLowerCase();

  if (!placaOriginal) return { estado: 'invalida', motivo: 'validacion.requerido' };
  if (!PATRONES.placa.test(placaOriginal)) return { estado: 'invalida', motivo: 'validacion.placa' };
  if (!CATEGORIAS.includes(categoria)) return { estado: 'invalida', motivo: 'validacion.categoria' };

  const placa = normalizarPlaca(placaOriginal);
  if (existentes.has(placa)) return { estado: 'existe', placa, categoria, motivo: 'importar.motivo.existe' };
  if (vistas.has(placa)) return { estado: 'repetida', placa, categoria, motivo: 'importar.motivo.repetida' };
  vistas.add(placa);
  return { estado: 'valida', placa, categoria };
}
```

**El hilo principal** — [frontend/src/views/ImportarView.vue:166-186](frontend/src/views/ImportarView.vue#L166-L186) crea el worker y recibe sus mensajes, y en la [línea 221](frontend/src/views/ImportarView.vue#L221) le envía el archivo:

```js
function crearWorker() {
  worker?.terminate();
  // Vite empaqueta el worker como modulo (puede usar import).
  worker = new Worker(new URL('../workers/importarPlacas.worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => {
    if (data.tipo === 'progreso') {
      progresoWorker.procesadas = data.procesadas;
      progresoWorker.total = data.total;
    } else if (data.tipo === 'resultado') {
      resultado.value = data;
      terminarProceso();
    } else if (data.tipo === 'error') {
      errorArchivo.value = t(data.clave);
      terminarProceso();
    }
  };
}

// El File se envia al worker; la lectura y validacion ocurren alla.
worker.postMessage({ archivo: file, existentes: data.map((p) => p.placa) });
```

Mientras el worker trabaja, un reloj se actualiza en cada cuadro con `requestAnimationFrame` ([línea 195](frontend/src/views/ImportarView.vue#L195)). Si la página se congelara, ese número dejaría de avanzar.

**Evidencia.**

Mientras el worker valida `placas-50000.csv` (48 000 de 50 000 filas), la página sigue activa:

![Worker procesando](docs/img/14-worker-procesando.png)

Resultado: 50 000 filas validadas en el worker en poco más de 100 ms, clasificadas en válidas, con errores y repetidas:

![Resultado del archivo grande](docs/img/5-importar-archivo-grande.png)

Con el archivo de ejemplo se ve cada motivo de rechazo:

![Validación del archivo de ejemplo](docs/img/3-importar-validacion-worker.png)

---

## 9. Uso de llamadas asíncronas

### Qué es

Una **llamada asíncrona** pide algo que tarda (al servidor, a un servicio externo, a la base de datos) **sin bloquear** el programa mientras llega la respuesta. En JavaScript se escribe con **promesas** y `async/await`. La aplicación usa tres técnicas distintas:

| Técnica | Dónde | Para qué |
|---------|-------|----------|
| `async/await` básico | En todo el proyecto, por ejemplo [auth.js:23](frontend/src/services/auth.js#L23) y [PlacasView.vue:159](frontend/src/views/PlacasView.vue#L159) | Esperar una respuesta sin congelar la página |
| **En paralelo** con `Promise.allSettled` | [InicioView.vue:105-130](frontend/src/views/InicioView.vue#L105-L130) | Cargar 4 servicios a la vez |
| **Con límite** de peticiones simultáneas | [utils/asincrono.js](frontend/src/utils/asincrono.js) y [ImportarView.vue:256-292](frontend/src/views/ImportarView.vue#L256-L292) | Registrar muchas placas sin saturar el servidor |

En el back-end, todos los controladores, servicios y repositorios son `async`, porque las consultas a PostgreSQL tardan.

### Técnica 1: async/await

[frontend/src/services/auth.js:23-27](frontend/src/services/auth.js#L23-L27): el login espera la respuesta del servidor y luego abre la sesión.

```js
// Llamadas asincronas: el componente espera (await) la respuesta del servidor.
export async function iniciarSesion(credenciales) {
  const { data } = await api.login(credenciales);
  abrirSesion(data);
  return data.usuario;
}
```

### Técnica 2: llamadas en paralelo

El panel de inicio necesita datos de **cuatro servicios**: placas, conductores, perfil y el clima de Open-Meteo, que es un servicio externo. En lugar de pedirlos uno tras otro, los pide **todos a la vez** ([InicioView.vue:99-122](frontend/src/views/InicioView.vue#L99-L122)):

```js
// Mide cuanto tarda cada llamada.
async function medir(peticion) {
  const inicio = performance.now();
  const valor = await peticion();
  return { valor, ms: Math.round(performance.now() - inicio) };
}

async function cargarPanel() {
  const definicion = [
    { nombre: 'placas', ruta: '/api/placas', peticion: api.listarPlacas, ... },
    { nombre: 'conductores', ruta: '/api/conductores', peticion: api.listarConductores, ... },
    { nombre: 'perfil', ruta: '/api/auth/perfil', peticion: api.perfil, ... },
    { nombre: 'clima', ruta: 'open-meteo.com /forecast', peticion: () => obtenerClimaActual(...), ... },
  ];
  const inicio = performance.now();
  const resultados = await Promise.allSettled(definicion.map((d) => medir(d.peticion)));
  cargaTotalMs.value = Math.round(performance.now() - inicio);
  ...
}
```

```mermaid
gantt
    title Secuencial frente a paralelo (tiempos de la captura)
    dateFormat x
    axisFormat %L ms
    section Secuencial
    placas        :0, 74
    conductores   :74, 148
    perfil        :148, 220
    clima         :220, 977
    section Paralelo
    placas        :0, 74
    conductores   :0, 74
    perfil        :0, 72
    clima         :0, 757
```

En paralelo, el tiempo total es el de la petición **más lenta** y no la suma de todas. Se usa `Promise.allSettled` y no `Promise.all` porque, si una falla (por ejemplo, el clima sin internet), las otras tres igual se muestran.

**Evidencia.** Las 4 peticiones terminaron en 758 ms en total, que es prácticamente el tiempo de la más lenta (el clima, 757 ms). Una tras otra habrían tardado unos 977 ms:

![Llamadas en paralelo](docs/img/2-inicio-llamadas-asincronas.png)

### Técnica 3: llamadas con límite

Al importar un CSV, las placas válidas se registran con `POST /api/placas`, **una petición por placa**. Enviar cientos a la vez saturaría el servidor, y enviarlas una por una sería lento. La función `ejecutarConLimite` mantiene **como máximo 5 peticiones en curso** ([frontend/src/utils/asincrono.js](frontend/src/utils/asincrono.js)):

```js
export async function ejecutarConLimite(tareas, limite, { alAvanzar, senal } = {}) {
  const resultados = new Array(tareas.length);
  let siguiente = 0;
  let hechas = 0;

  async function trabajador() {
    while (siguiente < tareas.length && !senal?.aborted) {
      const i = siguiente++;
      try {
        resultados[i] = { ok: true, valor: await tareas[i]() };
      } catch (error) {
        resultados[i] = { ok: false, error };
      }
      hechas++;
      alAvanzar?.(hechas, tareas.length, resultados[i]);
    }
  }

  const cantidad = Math.min(limite, tareas.length);
  await Promise.all(Array.from({ length: cantidad }, trabajador));
  return resultados;
}
```

Se crean 5 "trabajadores". Cada uno toma la siguiente placa pendiente, la envía, espera la respuesta y toma otra, así que nunca hay más de 5 peticiones a la vez.

La vista la usa con un `AbortController`, que permite **detener** el proceso a mitad de camino, y actualiza la barra de progreso con cada respuesta ([ImportarView.vue:256-292](frontend/src/views/ImportarView.vue#L256-L292)):

```js
async function importar() {
  ...
  controlador = new AbortController();

  // Cada tarea es una llamada POST /api/placas; se ejecutan de 5 en 5.
  const tareas = lote.map((f) => () => api.crearPlaca(
    { placa: f.placa, categoria: f.categoria },
    { signal: controlador.signal },
  ));

  await ejecutarConLimite(tareas, PETICIONES_SIMULTANEAS, {
    senal: controlador.signal,
    alAvanzar: (hechas, total, r) => {
      subida.hechas = hechas;
      if (r.ok) subida.creadas++;
      else if (r.error.code !== 'ERR_CANCELED') subida.rechazos.push({ ... });
    },
  });
  ...
}

function detener() {
  controlador?.abort();
}
```

**Evidencia.** Las 18 placas válidas del archivo de ejemplo se registraron en 0.3 segundos, con un máximo de 5 peticiones simultáneas:

![Registro con límite](docs/img/4-importar-llamadas-asincronas.png)

---

## 10. Cómo trabajan juntas todas las tecnologías

La función **Importar placas** usa casi todas las tecnologías del proyecto en un solo flujo:

```mermaid
sequenceDiagram
    participant V as Vista Importar
    participant W as Web Worker
    participant API as API REST (Express)
    participant S as Servicios
    participant BD as PostgreSQL
    participant O as Otro usuario

    V->>API: GET /api/placas + JWT (asíncrona)
    API-->>V: placas existentes
    V->>W: postMessage(archivo)
    W->>W: valida con las reglas compartidas
    W-->>V: resultado
    loop De 5 en 5 (llamadas asíncronas con límite)
        V->>API: POST /api/placas + JWT + Accept-Language
        API->>API: autenticar (JWT), detectarIdioma (i18n)
        API->>S: validar (back-end, stateless), verificar bloqueo (stateful)
        S->>BD: INSERT (n-capas: servicio, repositorio, modelo)
        API-->>V: 201 o error traducido
        API--)O: placas:cambio (WebSocket)
    end
```

| Paso | Tecnología |
|------|------------|
| La petición pasa por ruta, controlador, servicio, repositorio y modelo | Arquitectura n-capas |
| El archivo se valida sin congelar la página | Web Worker |
| Las placas se envían de 5 en 5 con barra de progreso | Llamadas asíncronas |
| Cada placa se registra con `POST /api/placas` | Servicio REST |
| Cada petición lleva el token y se verifica | JWT |
| Se validan en el navegador y otra vez en el servidor con las mismas reglas | Validación front-end y back-end |
| Las validaciones son stateless; el bloqueo de edición es stateful | Funciones stateful y stateless |
| Los errores llegan en el idioma del usuario | Internacionalización |
| Los demás usuarios ven las placas nuevas al instante | WebSockets |

---

## Mapa de ubicación de archivos

```
tarea_final14/
├── backend/
│   ├── server.js                          REST: registro de rutas, 404 y 400 en JSON
│   ├── config/
│   │   ├── db.js                          Datos: conexión a PostgreSQL (local o DATABASE_URL)
│   │   └── jwt.js                         JWT: clave secreta y tiempo de vida
│   ├── middleware/
│   │   ├── autenticacion.js               JWT: autenticar (401) y autorizar por rol (403)
│   │   └── idioma.js                      i18n: lee Accept-Language
│   ├── routes/                            REST: placaRoutes, conductorRoutes, authRoutes
│   ├── controllers/
│   │   ├── placaController.js             REST: códigos 201 / 204 y aviso por WebSocket
│   │   ├── conductorController.js
│   │   ├── authController.js              JWT: login, registro, perfil
│   │   └── responderError.js              REST + i18n: errores en JSON traducidos
│   ├── services/
│   │   ├── validacionesService.js         Stateless + validación back-end
│   │   ├── bloqueoService.js              Stateful 1: bloqueo de edición
│   │   ├── usuariosEnLineaService.js      Stateful 2: usuarios en línea
│   │   ├── authService.js                 JWT: firmar, verificar, login con bcrypt
│   │   ├── placaService.js                Negocio: validar, duplicados, 423
│   │   └── conductorService.js
│   ├── repositories/                      Datos: consultas con Sequelize
│   ├── models/                            Datos: Placa, Conductor, Usuario
│   ├── realtime/socket.js                 WebSockets: Socket.IO con JWT
│   ├── i18n/mensajes.js                   i18n: mensajes del servidor en es / en / pt
│   └── scripts/datosDemo.js               Datos de demostración
└── frontend/src/
    ├── main.js, App.vue, router.js        Presentación; router.js: guardia JWT
    ├── views/
    │   ├── LoginView.vue                  JWT: login y registro con validación
    │   ├── InicioView.vue                 Llamadas asíncronas en paralelo
    │   ├── PlacasView.vue                 REST + validación + tiempo real + bloqueo
    │   ├── ConductoresView.vue
    │   ├── ImportarView.vue               Web Worker + llamadas asíncronas con límite
    │   └── ClimaView.vue                  Servicio externo Open-Meteo
    ├── workers/importarPlacas.worker.js   Web Worker
    ├── services/
    │   ├── api.js                         REST: cliente axios con JWT y Accept-Language
    │   ├── socket.js                      WebSockets: conexión con JWT
    │   ├── auth.js                        JWT: iniciar, cerrar y expirar la sesión
    │   ├── sesion.js                      JWT: token en localStorage
    │   ├── config.js                      URL del back-end (VITE_API_URL)
    │   └── climaService.js                Llamada asíncrona a Open-Meteo
    ├── utils/
    │   ├── validaciones.js                Validación front-end (reglas compartidas)
    │   └── asincrono.js                   ejecutarConLimite()
    ├── components/Notificaciones.vue      WebSockets: avisos en tiempo real
    └── i18n/                              i18n: index.js, es.json, en.json, pt.json
```

---

## Conclusiones

- La **arquitectura n-capas** permitió agregar la autenticación, el Web Worker y las nuevas pantallas sin desordenar el resto. Cada pieza nueva entró en la capa que le corresponde, y la separación quedó demostrada al publicar cada capa en un servicio distinto (Netlify, Render y Neon).
- Las **funciones stateless** (validaciones) se reutilizan en el back-end, el front-end y el Web Worker. Las **stateful** (bloqueo de edición y usuarios en línea) resuelven un problema real del trabajo en equipo: dos personas no pueden modificar el mismo registro a la vez.
- La **internacionalización** cubre tanto la interfaz como los errores del servidor, gracias a que los servicios devuelven códigos en lugar de textos.
- La **validación doble** da respuesta inmediata al usuario y, al mismo tiempo, protege la API de peticiones que no pasan por el formulario.
- Los **WebSockets** hacen que todos los usuarios vean la misma información al instante, sin recargar la página.
- Los **servicios REST** exponen cada recurso con métodos y códigos de estado claros. Gracias al **JWT** son realmente sin estado: el servidor no guarda sesiones, solo verifica la firma del token, que además lleva el rol para autorizar acciones como eliminar.
- El **Web Worker** procesa archivos de 50 000 filas en otro hilo, así que la interfaz nunca se congela.
- Las **llamadas asíncronas** se usaron en tres niveles: esperar una respuesta, cargar varios servicios en paralelo y registrar muchos datos con un límite de peticiones simultáneas, con progreso y opción de detener.
