# Tarea 08 — Aplicación n-capas integrada

Esta práctica reúne en una sola aplicación, **Registro de Placas y Conductores**, todo lo trabajado en el curso. La aplicación está construida sobre una **arquitectura n-capas** y tiene en funcionamiento las siguientes tecnologías:

| Requisito | Dónde se explica |
|-----------|------------------|
| Arquitectura n-capas | [Sección 1](#1-arquitectura-n-capas) |
| Funciones stateless | [Sección 2](#2-funciones-stateless) |
| Funciones stateful | [Sección 3](#3-funciones-stateful) |
| Internacionalización | [Sección 4](#4-internacionalización) |
| Validación front-end y back-end | [Sección 5](#5-validación-front-end-y-back-end) |
| WebSockets | [Sección 6](#6-websockets) |

---

## Tecnologías

| Capa | Tecnologías |
|------|-------------|
| Presentación (front-end) | Vue 3, Vite, vue-router, vue-i18n, axios, socket.io-client |
| Lógica de negocio (back-end) | Node.js, Express, Socket.IO |
| Acceso a datos | Sequelize (ORM) |
| Base de datos | PostgreSQL |
| Servicio externo | Open-Meteo (clima) |

---

## 1. Arquitectura n-capas

### ¿Qué es?
Es una forma de organizar una aplicación en **capas separadas**, donde cada una tiene una sola responsabilidad y **solo se comunica con la capa que está inmediatamente debajo**. Así, un cambio en una capa (por ejemplo, cambiar de base de datos) no obliga a modificar las demás.

### Cómo se aplicó
La aplicación tiene tres capas principales:

```mermaid
flowchart TB
    subgraph P["Capa de presentación — Front-end (Vue, puerto 5173)"]
        vistas["Vistas<br/>Inicio · Placas · Conductores · Clima"]
        valFront["Validación front-end"]
        i18nFront["Idiomas es · en · pt"]
        clientes["api.js (HTTP) · socket.js (WebSocket)"]
    end

    subgraph N["Capa de lógica de negocio — Back-end (Express, puerto 3000)"]
        routes["routes"]
        ctrl["controllers"]
        svc["services<br/>reglas de negocio"]
        sl["Stateless<br/>validacionesService"]
        sf["Stateful<br/>bloqueoService · usuariosEnLineaService"]
        ws["realtime/socket.js<br/>(Socket.IO)"]
    end

    subgraph D["Capa de acceso a datos"]
        repo["repositories"]
        models["models (Sequelize)"]
    end

    db[("PostgreSQL")]

    vistas --> valFront
    vistas --> clientes
    clientes -- "HTTP" --> routes --> ctrl --> svc
    clientes <-. "WebSocket" .-> ws
    svc --> sl
    svc --> sf
    ws --> sf
    svc --> repo --> models -- "SQL" --> db
```

| Capa | Carpeta | Responsabilidad |
|------|---------|-----------------|
| **Presentación** | `frontend/` | Mostrar las pantallas, cambiar de idioma y validar mientras el usuario escribe |
| **Lógica de negocio** — rutas | `backend/routes/` | Asociar cada URL (`/api/placas`) con su controlador |
| **Lógica de negocio** — controladores | `backend/controllers/` | Recibir la petición HTTP, responder y avisar los cambios por WebSocket |
| **Lógica de negocio** — servicios | `backend/services/` | Aplicar las reglas: validar, evitar duplicados, verificar bloqueos |
| **Acceso a datos** — repositorios | `backend/repositories/` | Único lugar que consulta la base de datos |
| **Acceso a datos** — modelos | `backend/models/` | Definir las tablas `placas` y `conductores` |
| **Datos** | PostgreSQL | Guardar la información |

### Ejemplo: recorrido de "registrar una placa"
1. **Presentación:** el usuario llena el formulario; el front-end valida el formato y envía `POST /api/placas`.
2. **Rutas:** `placaRoutes.js` envía la petición a `placaController.crear`.
3. **Controlador:** pasa los datos al servicio.
4. **Servicio:** valida de nuevo, normaliza la placa y pide guardarla.
5. **Repositorio:** ejecuta el `INSERT` en PostgreSQL mediante el modelo `Placa`.
6. **Controlador:** responde `201` al navegador y avisa a los demás usuarios por WebSocket.

El controlador **nunca** toca la base de datos y el repositorio **nunca** sabe de HTTP: cada capa hace solo su parte.

---

## 2. Funciones stateless

### ¿Qué es una función stateless?
Una función **sin estado**: **no guarda nada** entre una llamada y otra. Con la misma entrada **siempre** devuelve la misma salida, sin importar lo que haya pasado antes, quién esté conectado o si el servidor se acaba de reiniciar.

### Funciones desarrolladas — `backend/services/validacionesService.js`

| Función | Qué hace | Ejemplo |
|---------|----------|---------|
| `validarFormatoPlaca(placa)` | Comprueba que la placa sea 3 letras + 3 dígitos | `"ABC-123"` → `true` · `"AB-12"` → `false` |
| `validarDNI(dni)` | Comprueba que tenga exactamente 8 dígitos | `"12345678"` → `true` · `"1234"` → `false` |
| `validarNombre(nombre)` | Solo letras (con tildes y ñ) y espacios | `"Juan Pérez"` → `true` · `"Juan123"` → `false` |
| `validarLicencia(licencia)` | 1 letra + 8 dígitos | `"Q12345678"` → `true` · `"12345678"` → `false` |
| `normalizarPlaca(placa)` | Pone la placa en formato estándar antes de guardarla | `"abc123"` → `"ABC-123"` |

### Para qué se usan
- Las **4 validaciones** las usan los servicios de placas y conductores **antes de guardar**, para rechazar datos con formato incorrecto (es la validación back-end, ver sección 5).
- `normalizarPlaca` evita que `abc123` y `ABC-123` se guarden como dos placas distintas.

### Por qué son stateless
1. No usan memoria del servidor, ni base de datos, ni variables externas.
2. `validarDNI("12345678")` devuelve `true` hoy, mañana y después de mil llamadas.
3. No dependen de lo que hagan otros usuarios.

---

## 3. Funciones stateful

### ¿Qué es una función stateful?
Una función **con estado**: guarda información en la **memoria del servidor** entre una petición y otra. Por eso, **ante la misma pregunta, la respuesta puede cambiar** según lo que ocurrió antes. Si se reinicia el back-end, esa información se pierde, porque no está en la base de datos.

Se desarrollaron **dos** funciones stateful. Cada una resuelve un problema real del trabajo entre varios usuarios:

| Función | Archivo | Qué recuerda | Problema que resuelve |
|---------|---------|--------------|-----------------------|
| **Bloqueo de edición** | `backend/services/bloqueoService.js` | Qué registro está editando cada usuario | Que dos personas modifiquen lo mismo a la vez y se pierdan cambios |
| **Usuarios en línea** | `backend/services/usuariosEnLineaService.js` | Qué navegadores están conectados | Saber cuántas personas están trabajando en el sistema |

### Stateful 1 — Bloqueo de edición

**El problema:** si el usuario A y el usuario B abren a la vez el formulario de la placa ABC-123, el que guarda último borra sin aviso los cambios del otro.

**Cómo funciona:**
1. El usuario A presiona **Editar** en la placa ABC-123. Su navegador le pide al servidor reservarla.
2. El servidor guarda en memoria `placas:1 → usuario A` y envía a todos la lista de registros en edición.
3. En la pantalla del usuario B, esa fila se pinta de amarillo con un candado y el texto **"En edición por otro usuario"**; sus botones Editar y Eliminar desaparecen.
4. Cuando A guarda o cancela, el registro se libera. Si A cierra la página, el servidor libera todos sus registros.
5. Si alguien intenta modificar el registro sin pasar por la pantalla (por ejemplo, desde Postman), el back-end responde **423 — "Otro usuario está editando este registro"**.

| Función | Qué hace |
|---------|----------|
| `bloquear(modulo, id, usuario)` | Reserva el registro; devuelve `false` si ya lo tiene otro usuario |
| `liberar(modulo, id, usuario)` | Libera el registro al guardar o cancelar |
| `liberarTodos(usuario)` | Libera todo lo de un usuario que cerró la página |
| `bloqueadoPorOtro(modulo, id, usuario)` | El back-end lo usa para rechazar cambios con el código 423 |

**Por qué es stateful:** la pregunta *"¿puedo editar la placa 1?"* responde **sí** si nadie la está editando y **no** si otro usuario la abrió antes.

### Stateful 2 — Usuarios en línea

**El problema:** cuando varias personas usan el sistema a la vez, es útil saber si alguien más está trabajando.

**Cómo funciona:**
1. Al abrir la aplicación, el navegador se conecta por WebSocket y el servidor lo registra con `registrarConexion()`.
2. Al cerrarla, el servidor lo quita con `registrarDesconexion()`.
3. Cada vez que alguien entra o sale, el servidor envía a todos el total con `contar()`.
4. El número se ve en la barra superior (**"En línea: 2"**) y en el panel de Inicio.

**Por qué es stateful:** la pregunta *"¿cuántos usuarios hay?"* responde 1, luego 2 cuando alguien abre otra ventana, y otra vez 1 cuando la cierra.

### Stateless frente a stateful

| | Stateless (`validarDNI`) | Stateful (`bloquear`) |
|---|--------------------------|------------------------|
| ¿Guarda algo en memoria? | No | Sí, quién edita qué |
| ¿Misma pregunta, misma respuesta? | Siempre | No, depende de lo que hicieron otros |
| ¿Qué pasa si se reinicia el servidor? | Nada | Se pierden los bloqueos |

---

## 4. Internacionalización

### ¿Qué es?
La **internacionalización (i18n)** permite usar la aplicación en **varios idiomas** sin cambiar el código. Los textos no se escriben directamente en las pantallas, sino en archivos separados por idioma.

La aplicación funciona en **español, inglés y portugués**, y la internacionalización está en **las dos capas**.

### En el front-end (la interfaz)
**Archivos:** `frontend/src/i18n/es.json`, `en.json`, `pt.json` e `index.js`.

Cada idioma tiene un archivo con los mismos textos traducidos:
```json
"addButton": "Agregar placa"     // es.json
"addButton": "Add plate"         // en.json
"addButton": "Adicionar placa"   // pt.json
```
En las pantallas se usa la clave: `{{ t('placas.addButton') }}`, y Vue muestra el texto del idioma activo.

En la barra superior hay un **menú desplegable** (Español / English / Português). Al cambiarlo:
- Toda la interfaz cambia **al instante**, sin recargar.
- El idioma se **recuerda** para la próxima vez.
- La URL se actualiza (`?lang=en`), así se puede compartir el enlace en ese idioma.

Se traducen el menú, títulos, tablas, botones, formularios, mensajes de validación, avisos en tiempo real, el bloqueo de edición y el clima.

### En el back-end (las respuestas del servidor)
**Archivos:** `backend/i18n/mensajes.js` y `backend/middleware/idioma.js`.

1. El front-end envía el idioma elegido en cada petición, en el header **`Accept-Language`**.
2. El middleware `idioma.js` lo lee y lo guarda en `req.idioma`.
3. Los servicios no escriben mensajes: lanzan un **código**, por ejemplo `DNI_INVALIDO`.
4. El controlador traduce ese código con `mensajes.js` y responde en el idioma correcto:

```json
{ "codigo": "DNI_INVALIDO", "error": "Invalid ID number (must have 8 digits)" }
```

Así, si la aplicación está en inglés, **también los errores del servidor salen en inglés**.

---

## 5. Validación front-end y back-end

### ¿Qué es?
Comprobar que los datos tengan el formato correcto antes de guardarlos. La aplicación valida **dos veces**, con las mismas reglas: primero en el navegador y luego en el servidor.

### Reglas (expresiones regulares)

| Campo | Regla | Válido | Inválido |
|-------|-------|--------|----------|
| Placa | `^[A-Z]{3}-?\d{3}$` — 3 letras + 3 dígitos | `ABC-123` | `AB-12` |
| Categoría | tracto o carreta | `tracto` | (vacío) |
| Nombre | Solo letras y espacios | `Juan Pérez` | `Juan123` |
| DNI | `^\d{8}$` — exactamente 8 dígitos | `12345678` | `1234` |
| Licencia | `^[A-Z]\d{8}$` — 1 letra + 8 dígitos | `Q12345678` | `12345678` |

### Validación front-end (en el navegador)
**Archivo:** `frontend/src/utils/validaciones.js`.
- Valida **mientras el usuario escribe**.
- Si el dato no cumple la regla, el campo se pone **rojo** y aparece el mensaje debajo (por ejemplo, *"El DNI debe tener exactamente 8 dígitos"*). Si es correcto, se pone **verde**.
- El botón **Guardar se desactiva** mientras haya errores.

**Objetivo:** dar una respuesta inmediata al usuario y no enviar datos incorrectos.

### Validación back-end (en el servidor)
**Archivos:** `backend/services/validacionesService.js` (las reglas) y `placaService.js` / `conductorService.js` (las aplican).
- Antes de guardar, el servidor **vuelve a revisar todo** con las mismas reglas y, si algo está mal, responde **400** con un mensaje traducido.
- Además hace validaciones que el navegador **no puede hacer**:

| Validación solo del back-end | Respuesta |
|------------------------------|-----------|
| Placa o DNI **repetido** | **409** — *"Ya existe una placa registrada con el número ABC-123"* |
| Registro **en edición por otro usuario** | **423** — *"Otro usuario está editando este registro"* |
| Registro que **no existe** | **404** — *"La placa 99 no existe"* |

**Objetivo:** proteger los datos. La validación del navegador se puede saltar (por ejemplo, enviando la petición desde Postman); la del servidor no.

### ¿Por qué las dos?

| | Front-end | Back-end |
|---|-----------|----------|
| Cuándo valida | Mientras el usuario escribe | Al recibir la petición |
| Objetivo | Comodidad del usuario | Seguridad de los datos |
| ¿Se puede saltar? | Sí | No |
| ¿Revisa duplicados y bloqueos? | No | Sí |

---

## 6. WebSockets

### ¿Qué es?
En una página web normal (HTTP), el navegador **pregunta** y el servidor **responde**; el servidor no puede avisar nada por su cuenta. Con un **WebSocket**, el navegador y el servidor mantienen una **conexión abierta todo el tiempo**, y el servidor puede **enviar mensajes en el momento en que algo ocurre**.

| | HTTP | WebSocket |
|---|------|-----------|
| Conexión | Se abre y se cierra en cada petición | Queda abierta |
| Quién inicia | Siempre el navegador | Cualquiera de los dos |
| Uso en la aplicación | Guardar, editar, eliminar y listar | Avisar los cambios al instante |

Se usó la librería **Socket.IO**, que funciona sobre WebSockets y se reconecta sola si la conexión se corta.

### Para qué se usa
1. **Tablas en tiempo real:** si un usuario registra, edita o elimina una placa o un conductor, la tabla se actualiza sola en las pantallas de los demás, sin presionar F5.
2. **Avisos:** a los demás les aparece en la esquina, por ejemplo, *"Otro usuario registró la placa ABC-123"*, en su idioma.
3. **Usuarios en línea:** el contador "En línea" se actualiza cuando alguien entra o sale.
4. **Bloqueo de edición:** la reserva de registros y la lista de filas en edición viajan por WebSocket.

### Cómo viaja un aviso

```mermaid
sequenceDiagram
    participant A as Navegador A
    participant S as Servidor
    participant DB as PostgreSQL
    participant B as Navegador B

    A->>S: POST /api/placas (HTTP)
    S->>DB: INSERT placa
    S-->>A: 201 Created
    S--)B: evento "placas:cambio" (WebSocket)
    B->>S: GET /api/placas (recarga la tabla)
    Note over B: Muestra el aviso<br/>"Otro usuario registró la placa ABC-123"
```

El navegador A no recibe el aviso, porque él mismo hizo el cambio.

### Eventos

| Evento | Dirección | Para qué |
|--------|-----------|----------|
| `placas:cambio` · `conductores:cambio` | Servidor → navegadores | Avisar que algo se creó, editó o eliminó |
| `usuarios:conectados` | Servidor → navegadores | Número de usuarios en línea |
| `edicion:bloquear` · `edicion:liberar` | Navegador → servidor | Reservar o soltar un registro |
| `edicion:bloqueos` | Servidor → navegadores | Lista de registros en edición |

**Archivos:** `backend/realtime/socket.js` (servidor), `frontend/src/services/socket.js` (conexión) y `frontend/src/components/Notificaciones.vue` (avisos).

---

## Mejoras respecto a la tarea07

| Problema en la tarea07 | Solución en la tarea08 |
|------------------------|------------------------|
| Los errores del back-end salían siempre en español | Internacionalización del back-end con códigos de error y `Accept-Language` |
| Si se repetía una placa o un DNI, el servidor respondía con un error 500 genérico | Error 409 con un mensaje claro y traducido |
| `abc123` y `ABC-123` se guardaban como placas distintas | Nueva función stateless `normalizarPlaca()` |
| Las funciones stateful de la tarea 2 (límite de 5 registros por sesión y caché del listado) no aportaban al negocio | Se reemplazaron por **bloqueo de edición** y **usuarios en línea** |
| Si dos usuarios editaban el mismo registro, se perdían los cambios del primero | Bloqueo de edición con WebSockets y verificación en el back-end (423) |
| Interfaz sencilla | Rediseño: panel de inicio con contadores, buscador en las tablas, formularios con etiquetas y avisos animados |

---

## Cómo ejecutarlo

1. Backend:
   ```
   cd backend
   cp .env.example .env      (solo la primera vez; luego poner la contraseña de PostgreSQL en .env)
   npm install               (solo la primera vez)
   npm run dev
   ```
2. Frontend (en otra terminal):
   ```
   cd frontend
   npm install               (solo la primera vez)
   npm run dev
   ```
3. Abrir http://localhost:5173

### Cómo probar cada requisito

| Requisito | Prueba |
|-----------|--------|
| Stateless | Registrar la placa `abc123`: se guarda como `ABC-123` |
| Stateful (usuarios en línea) | Abrir una segunda ventana: "En línea" pasa de 1 a 2. Cerrarla: vuelve a 1 |
| Stateful (bloqueo de edición) | Con dos ventanas, presionar Editar en una placa en la ventana 1: en la ventana 2 esa fila se pone amarilla con "En edición por otro usuario" |
| Internacionalización | Cambiar a English y registrar una placa repetida: el error del servidor sale en inglés |
| Validación front-end | Escribir un DNI de 5 dígitos: el campo se pone rojo y Guardar se desactiva |
| Validación back-end | Registrar una placa que ya existe: el servidor responde con el error de duplicado |
| WebSockets | Con dos ventanas, agregar una placa en una: aparece sola en la otra con el aviso |

---

## Capturas de pantalla

### 2. Stateful: usuarios en línea ("En línea: 2" con dos ventanas abiertas)
![Usuarios en línea](docs/img/2-usuarios-en-linea.png)

### 3. Stateful: bloqueo de edición (dos ventanas)
![Bloqueo de edición](docs/img/3-bloqueo-edicion.png)

### 4. Internacionalización: error del back-end en inglés
![i18n back-end](docs/img/4-i18n-backend.png)
![i18n back-end](docs/img/backend.png)

### 5. Validación front-end
![Validación front-end](docs/img/5-validacion-front.png)

### 6. Validación back-end: placa duplicada
![Validación back-end](docs/img/6-validacion-back.png)

### 7. WebSockets: dos ventanas sincronizadas
- las acciones que se realices en la ventana 1 se actualizan en las otras ventanas que ejecutan el sistema.

---

## Conclusión

- La **arquitectura n-capas** separa la presentación, la lógica de negocio y el acceso a datos; gracias a eso se pudo agregar cada tecnología sin desordenar el resto.
- Las **funciones stateless** (validaciones) siempre dan el mismo resultado y son fáciles de reutilizar; las **stateful** (bloqueo de edición y usuarios en línea) guardan información en el servidor y resuelven problemas reales del trabajo entre varios usuarios.
- La **internacionalización** se aplica en las dos capas: el front-end traduce la interfaz y el back-end traduce sus respuestas.
- La **validación doble** da respuesta inmediata al usuario y, a la vez, protege los datos en el servidor.
- Los **WebSockets** mantienen a todos los usuarios sincronizados en tiempo real.
