# Guía de presentación — Proyecto final

Pasos para publicar la aplicación en internet (Neon + Render + Netlify), preparar el día de la presentación y demostrar cada requisito.

---

## Parte 1. Despliegue (una sola vez, unos 20 minutos)

El código ya está en GitHub (`kate5926/TCS`). Primero hay que subir los últimos cambios (`render.yaml`, `scripts/datosDemo.js` y esta guía):

```powershell
cd D:\TCS
git add render.yaml tarea_final14
git commit -m "Despliegue y datos de demostracion"
git push origin main
```

### 1.1 Base de datos: Neon

1. Entrar a https://neon.tech con **tu propia cuenta**. Arriba a la izquierda debe decir *"tu-correo's projects"*. Si aparece el correo de otra persona, cerrar sesión y entrar en una ventana de incógnito.
2. **New Project**: nombre `katwil`, región **AWS US East (N. Virginia)**.
3. **Connect**: copiar la *connection string*. Si al final dice `&channel_binding=require`, borrar esa parte y dejar solo `?sslmode=require`.

### 1.2 Back-end: Render (con el Blueprint)

1. Entrar a https://render.com con GitHub.
2. **New + > Blueprint**, elegir el repositorio **kate5926/TCS** y pulsar **Connect**. Render lee el archivo `render.yaml` de la raíz del repositorio.
3. Render pide solo dos valores:
   - `DATABASE_URL`: la cadena de Neon.
   - `ADMIN_PASSWORD`: una contraseña nueva para el admin (mínimo 8 caracteres, con letras y números). **Anotarla.**
4. Pulsar **Apply** y esperar a que el servicio `katwil-backend` quede en estado **Live**.
5. Comprobar en el navegador: `https://katwil-backend.onrender.com/api/health` debe responder `{"status":"ok"}`. Si Render le asignó otra URL, usar esa en los pasos siguientes.

`JWT_SECRET` lo genera Render automáticamente; no hay que escribirlo.

### 1.3 Datos de demostración

Desde la PC, para que las tablas no estén vacías en la presentación:

```powershell
cd D:\TCS\tarea_final14\backend
$env:DATABASE_URL="postgresql://...?sslmode=require"
npm run datos-demo
Remove-Item Env:DATABASE_URL
```

La última línea borra la variable de la terminal, para que `npm run dev` vuelva a usar la base de datos local.

Resultado esperado:

```
Usuario operador: 1 creado, 0 ya existía
Placas:           12 creadas, 0 ya existían
Conductores:      8 creados, 0 ya existían
```

### 1.4 Front-end: Netlify

1. Entrar a https://app.netlify.com.
2. **Add new site > Import an existing project > GitHub > kate5926/TCS**.
3. **Base directory:** `tarea_final14/frontend`. El comando de build y la carpeta a publicar se toman de `netlify.toml`.
4. **Add environment variables:** `VITE_API_URL` = `https://katwil-backend.onrender.com` (sin `/api` y sin `/` al final).
5. **Deploy**. Después, en **Site configuration > Change site name**, se puede poner un nombre como `katwil-placas`.

### 1.5 Prueba completa

- [ ] Abrir la URL de Netlify e iniciar sesión con `admin`.
- [ ] Se ven las 12 placas y los 8 conductores.
- [ ] Recargar con F5 estando en **Placas**: no aparece error 404.
- [ ] En una ventana de incógnito, entrar con `operador` / `Operador2026`: arriba dice "En línea: 2".

---

## Parte 2. El día de la presentación

### 10 minutos antes

1. **Despertar Render:** abrir `https://katwil-backend.onrender.com/api/health` y esperar el `{"status":"ok"}`. El plan gratuito se apaga tras 15 minutos sin uso y tarda unos 50 segundos en encender.
2. Dejar abiertas estas ventanas:

| Ventana | Qué tiene abierto |
|---------|-------------------|
| Chrome normal | La aplicación en Netlify con sesión de **admin** |
| Chrome incógnito | La aplicación en Netlify con sesión de **operador** |
| Pestaña | El repositorio en GitHub, abierto en `tarea_final14/README.md` (diagramas) |
| Postman | Las peticiones de la sección 2.2, ya preparadas |
| Carpeta | `tarea_final14/frontend/public/`, con los archivos `placas-ejemplo.csv` y `placas-50000.csv` |

### Cuentas

| Usuario | Contraseña | Rol |
|---------|------------|-----|
| `admin` | La que se puso en `ADMIN_PASSWORD` en Render | admin: puede eliminar |
| `operador` | `Operador2026` | operador: registra y edita, no elimina |

### 2.1 Guion de la demostración

| # | Requisito | Qué hacer | Qué explicar |
|---|-----------|-----------|--------------|
| 1 | Arquitectura n-capas | Mostrar en GitHub el diagrama del README y las carpetas `routes`, `controllers`, `services`, `repositories`, `models` | Cada capa tiene una responsabilidad. En internet, cada capa está en un servicio: Netlify (presentación), Render (negocio), Neon (datos) |
| 2 | JWT: protección | Cerrar sesión y escribir `/placas` en la URL | Sin token, el router redirige al login |
| 3 | JWT: login | Iniciar sesión como admin. Abrir F12 > Application > Local Storage | El servidor devuelve un token firmado y el navegador lo envía en cada petición (`Authorization: Bearer`) |
| 4 | Llamadas asíncronas (paralelo) | En **Inicio**, la tarjeta "Llamadas asíncronas" | Cuatro servicios cargados a la vez con `Promise.allSettled` y el tiempo de cada uno |
| 5 | Servicios REST + WebSockets | Con admin, registrar la placa `DEM-001`. Mirar la ventana del operador | `POST /api/placas` responde `201`, y el operador ve el cambio al instante por WebSocket, sin recargar |
| 6 | Stateful | Admin pulsa **Editar** en una placa. Mirar la ventana del operador | El servidor recuerda quién está editando: el operador ve "En edición por admin" |
| 7 | Roles (JWT) | En la ventana del operador | El operador no tiene botón **Eliminar**; el rol viaja dentro del token |
| 8 | Validación front-end | Escribir la placa `AB-12` | El formulario marca el error mientras se escribe |
| 9 | Web Worker | **Importar placas** > cargar `placas-50000.csv` | Las 50 000 filas se validan en otro hilo; la página no se congela. **Solo validar, no registrar estas filas** |
| 10 | Llamadas asíncronas (con límite) | Importar `placas-ejemplo.csv` y pulsar **Registrar** | Máximo 5 peticiones a la vez, con barra de progreso, creadas y rechazadas |
| 11 | Internacionalización | Cambiar a English. Cerrar sesión y entrar con una contraseña incorrecta | Interfaz y mensajes del back-end en el idioma elegido: "Incorrect username or password" |
| 12 | Validación back-end y códigos REST | Postman (sección 2.2) | La API valida aunque la petición no venga del formulario |

### 2.2 Peticiones de Postman

Crear una variable `url` = `https://katwil-backend.onrender.com/api`.

| # | Petición | Resultado esperado |
|---|----------|--------------------|
| 1 | `GET {{url}}/placas` sin token | `401` token requerido |
| 2 | `POST {{url}}/auth/login` con body `{"usuario":"admin","password":"..."}` | `200`, con el token. Copiarlo en **Authorization > Bearer Token** de las siguientes |
| 3 | `GET {{url}}/placas` con token | `200`, la lista |
| 4 | `GET {{url}}/placas/999` | `404` no existe |
| 5 | `POST {{url}}/placas` con body `{"placa":"AB-12","categoria":"tracto"}` | `400` formato inválido (validación back-end) |
| 6 | `POST {{url}}/placas` con body `{"placa":"TRK-101","categoria":"tracto"}` | `409` placa repetida |
| 7 | Login como `operador`, y con su token `DELETE {{url}}/placas/1` | `403` sin permiso (solo admin) |

---

## Parte 3. Plan B: ejecutar en la PC

Si falla internet o Render, la misma aplicación funciona en la PC:

```powershell
# Terminal 1
cd D:\TCS\tarea_final14\backend
npm run datos-demo      # solo la primera vez, carga los mismos datos en la base local
npm run dev

# Terminal 2
cd D:\TCS\tarea_final14\frontend
npm run dev
```

Abrir http://localhost:5173. Las cuentas son `admin` con la contraseña del `.env` local y `operador` / `Operador2026`. En Postman, cambiar la variable `url` a `http://localhost:3000/api`.

Antes, comprobar que el servicio de PostgreSQL esté encendido.
