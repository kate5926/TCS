# Tarea 07 — WebSockets: actualización en tiempo real

Esta práctica continúa el proyecto de **Registro de Placas y Conductores** de la tarea05.
Se agregaron **WebSockets** para que la aplicación funcione **en tiempo real** cuando varias personas la usan a la vez.

---

## ¿Qué es un WebSocket?

En una aplicación web normal (HTTP), el navegador **pregunta** y el servidor **responde**. El servidor no puede avisarle nada al navegador si este no pregunta primero.

Con un **WebSocket**, el navegador y el servidor mantienen una **conexión abierta todo el tiempo**. Así, el servidor puede **enviar mensajes al navegador en el momento en que algo pasa**, sin esperar a que el navegador pregunte.

| | HTTP (API REST) | WebSocket |
|---|-----------------|-----------|
| Conexión | Se abre y se cierra en cada petición | Queda abierta |
| Quién inicia | Siempre el navegador | Cualquiera de los dos |
| Uso en esta app | Guardar, editar, eliminar y listar | Avisar los cambios a los demás usuarios |

Se usó la librería **Socket.IO**, que funciona sobre WebSockets y se reconecta sola si la conexión se corta.

---

## Característica implementada

### El problema
Antes, si dos personas tenían abierta la pantalla de placas y una registraba una placa nueva, la otra **no se enteraba** hasta presionar F5.

### La solución
1. **Tablas en tiempo real:** cuando un usuario registra, edita o elimina una placa o un conductor, la tabla se actualiza sola en los navegadores de **todos los demás usuarios**.
2. **Avisos:** a los demás usuarios les aparece un aviso en la esquina inferior derecha, por ejemplo *"Otro usuario registró la placa ABC-123"*. El aviso desaparece a los 4 segundos.
3. **Usuarios en línea:** en la barra superior se muestra cuántas personas tienen la aplicación abierta (*"En línea: 2"*). El punto verde se vuelve rojo si se pierde la conexión.

Los avisos se muestran en el idioma elegido (español, inglés o portugués).

### Cómo funciona

```mermaid
sequenceDiagram
    participant A as Navegador A
    participant S as Servidor (Express + Socket.IO)
    participant DB as PostgreSQL
    participant B as Navegador B

    A->>S: POST /api/placas (HTTP)
    S->>DB: INSERT placa
    DB-->>S: placa guardada
    S-->>A: 201 Created (HTTP)
    S--)B: evento "placas:cambio" (WebSocket)
    B->>S: GET /api/placas (recarga la tabla)
    Note over B: Muestra el aviso<br/>"Otro usuario registró la placa ABC-123"
```

1. El navegador A guarda una placa usando la API REST de siempre (HTTP).
2. El servidor la guarda en PostgreSQL y le responde a A.
3. Además, el servidor **emite el evento `placas:cambio` por WebSocket** a todos los demás navegadores conectados.
4. El navegador B recibe el evento, recarga su tabla y muestra el aviso.

El navegador A no recibe el aviso, porque él mismo hizo el cambio. Para lograrlo, A envía su identificador de conexión (`x-socket-id`) en cada petición y el servidor lo excluye.

### Eventos utilizados

| Evento | Lo envía | Contenido | Para qué sirve |
|--------|----------|-----------|----------------|
| `placas:cambio` | Servidor | `{ accion, dato }` | Avisar que se creó, editó o eliminó una placa |
| `conductores:cambio` | Servidor | `{ accion, dato }` | Avisar que se creó, editó o eliminó un conductor |
| `usuarios:conectados` | Servidor | número | Actualizar el contador de usuarios en línea |

`accion` puede ser `creado`, `actualizado` o `eliminado`.

---

## Archivos modificados / creados

### Backend
| Archivo | Cambio |
|---------|--------|
| `realtime/socket.js` | **Nuevo**: inicia Socket.IO, cuenta los usuarios conectados y envía los avisos (`notificarCambio`) |
| `server.js` | Express y Socket.IO comparten el mismo servidor y puerto (3000) |
| `controllers/placaController.js` | Después de crear, editar o eliminar, avisa con `notificarCambio` |
| `controllers/conductorController.js` | Igual que el de placas |
| `package.json` | Nueva dependencia: `socket.io` |

### Frontend
| Archivo | Cambio |
|---------|--------|
| `services/socket.js` | **Nuevo**: abre la conexión WebSocket con el servidor y define `useTiempoReal()` para escuchar eventos |
| `components/Notificaciones.vue` | **Nuevo**: muestra los avisos en la esquina de la pantalla |
| `App.vue` | Indicador "En línea: N" y el componente de avisos |
| `services/api.js` | Envía el id de la conexión (`x-socket-id`) en cada petición |
| `views/PlacasView.vue`, `views/ConductoresView.vue` | Recargan la tabla al recibir el evento |
| `i18n/es.json`, `en.json`, `pt.json` | Textos de los avisos |
| `package.json` | Nueva dependencia: `socket.io-client` |

### Fragmentos principales

Servidor, al guardar una placa (`controllers/placaController.js`):
```js
const creado = await service.crear(req.body, sesionId);
notificarCambio('placas:cambio', 'creado', creado, socketOrigen(req));
res.status(201).json(creado);
```

Navegador, en la vista de placas (`views/PlacasView.vue`):
```js
// Si otro usuario cambia algo, la tabla se recarga sola.
useTiempoReal('placas:cambio', cargar);
```

---

## Cómo ejecutarlo

1. Backend:
   ```
   cd backend
   cp .env.example     
   npm install              
   npm run dev
   ```
2. Frontend (en otra terminal):
   ```
   cd frontend           
   npm run dev
   ```
---

## Capturas de pantalla



### 1. Dos ventanas abiertas con el contador "En línea: 2"
![Dos ventanas](docs/img/1-dos-ventanas.png)
![Dos ventanas](docs/img/2-dos-ventanas.png)

---
