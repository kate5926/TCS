# Tarea 10 — Ejemplo de uso de Web Workers

Página web pequeña que permite **cargar un archivo CSV y mostrarlo en una tabla HTML**.
La lectura y el procesamiento del archivo se hacen en un **Web Worker**, de modo que la página no se congela aunque el archivo tenga cien mil filas.

Entregables:

| Archivo | Contenido |
|---------|-----------|
| [entrega/tarea10-web-workers.zip](entrega/tarea10-web-workers.zip) | Archivos de la página: HTML, CSS, JS, CSV de prueba y servidor local |
| [entrega/tarea10-capturas.pdf](entrega/tarea10-capturas.pdf) | Imágenes de la interfaz en funcionamiento |

---

## 1. ¿Qué es un Web Worker?

JavaScript en el navegador se ejecuta en un **solo hilo**, el **hilo principal**, que también se encarga de dibujar la página y responder a los clics. Si ese hilo se ocupa en una tarea pesada (por ejemplo, separar 100 000 filas de un CSV), la página **se congela** hasta que termine: no se puede hacer clic, escribir ni desplazarse.

Un **Web Worker** es un script que el navegador ejecuta en **otro hilo**, en segundo plano. Así la tarea pesada se hace en el worker y el hilo principal queda libre para la interfaz.

| | Hilo principal | Web Worker |
|---|----------------|------------|
| Acceso al DOM (`document`, `window`) | Sí | **No** |
| Puede leer archivos (`File`, `FileReader`, `fetch`) | Sí | Sí |
| Si hace una tarea pesada | La página se congela | La página sigue respondiendo |
| Cómo se comunican | `worker.postMessage()` y `worker.onmessage` | `self.postMessage()` y `self.onmessage` |

Como el worker **no puede tocar el DOM**, el reparto de trabajo es:

- **Worker:** leer el archivo, separar las filas y columnas, filtrar y paginar.
- **Hilo principal:** recibir los resultados y dibujar la tabla.

Los datos que se envían con `postMessage()` **se copian** (algoritmo de clonación estructurada), no se comparten. Un objeto `File` también se puede enviar: el worker recibe una referencia al archivo y lo lee él mismo.

---

## 2. Cómo se usa un Web Worker

**1. Crear el worker** desde el hilo principal, indicando el archivo JS que ejecutará:

```js
const worker = new Worker('js/csv-worker.js');
```

**2. Enviarle un mensaje:**

```js
worker.postMessage({ tipo: 'procesar', archivo });
```

**3. En el worker, recibir el mensaje, trabajar y responder:**

```js
self.onmessage = async (evento) => {
  const { archivo } = evento.data;
  // ... trabajo pesado ...
  self.postMessage({ tipo: 'listo', totalFilas });
};
```

**4. En el hilo principal, recibir la respuesta:**

```js
worker.onmessage = (evento) => {
  if (evento.data.tipo === 'listo') { /* dibujar la tabla */ }
};
```

**5. Terminar el worker** cuando ya no se necesita:

```js
worker.terminate();
```

---

## 3. La página desarrollada

### Funciones

- Cargar un CSV con el botón o **arrastrándolo** a la zona de carga.
- Detecta automáticamente el separador: **coma** o **punto y coma** (el que usa Excel en español).
- Respeta los campos **entre comillas**, que pueden tener comas o comillas dobles (`""`) dentro.
- **Barra de progreso** que el worker va actualizando mientras lee el archivo.
- **Tabla paginada** (50 filas por página) para no crear miles de filas en el DOM de golpe.
- **Búsqueda** en todas las columnas; el filtro también se hace en el worker.
- Mensajes de error: archivo vacío, archivo que no es `.csv`, filas con más o menos columnas que la cabecera.
- Un **reloj del hilo principal** que avanza todo el tiempo: si la página se congelara, el reloj se detendría. Sirve para comprobar que el worker no bloquea la interfaz.

### Estructura

```
tarea10/
├── README.md
├── entrega/
│   ├── tarea10-web-workers.zip     # archivos de la página
│   └── tarea10-capturas.pdf        # capturas de la interfaz
├── docs/img/                       # capturas usadas en el anexo
└── web/
    ├── index.html                  # estructura de la página
    ├── servidor.js                 # servidor local para probarla
    ├── css/
    │   └── estilos.css             # estilos
    ├── js/
    │   ├── app.js                  # hilo principal: interfaz y tabla
    │   └── csv-worker.js           # Web Worker: lectura, parseo, filtro y paginación
    └── datos/                      # archivos de prueba
        ├── placas.csv
        ├── conductores-punto-y-coma.csv
        ├── placas-100mil.csv
        └── vacio.csv
```

### Comunicación entre el hilo principal y el worker

```mermaid
sequenceDiagram
    participant U as Usuario
    participant P as Hilo principal (app.js)
    participant W as Web Worker (csv-worker.js)

    U->>P: Elige el archivo CSV
    P->>W: new Worker() y postMessage({ tipo: 'procesar', archivo })
    loop Mientras lee el archivo por partes
        W-->>P: { tipo: 'progreso', leidos, total, filas }
        P->>P: Actualiza la barra de progreso
    end
    W-->>P: { tipo: 'listo', cabecera, totalFilas, separador, tiempoMs }
    P->>W: { tipo: 'pagina', pagina: 1, tamano: 50, filtro: '' }
    W-->>P: { tipo: 'pagina', filas, totalPaginas }
    P->>P: Dibuja la tabla
    U->>P: Escribe en "Buscar" o pasa de página
    P->>W: { tipo: 'pagina', pagina, filtro }
    W-->>P: { tipo: 'pagina', filas, totalPaginas }
```

### Mensajes

| Dirección | Mensaje | Para qué sirve |
|-----------|---------|----------------|
| Principal -> Worker | `procesar` | Envía el `File` elegido para que el worker lo lea |
| Principal -> Worker | `pagina` | Pide una página de la tabla, con el texto de búsqueda |
| Worker -> Principal | `progreso` | Bytes leídos y filas encontradas, para la barra de progreso |
| Worker -> Principal | `listo` | Cabecera, total de filas, separador detectado y tiempo empleado |
| Worker -> Principal | `pagina` | Las 50 filas de la página pedida y el total de páginas |
| Worker -> Principal | `error` | Mensaje de error para mostrar al usuario |

### Cómo trabaja el worker (`csv-worker.js`)

1. **Valida** que el archivo exista, termine en `.csv` y no esté vacío.
2. **Lee el archivo por partes** con `archivo.stream().getReader()` y `TextDecoder`. Por cada parte leída envía un mensaje de `progreso` (como máximo cada 40 ms, para no saturar al hilo principal con mensajes).
3. **Separa las filas y columnas** con un parser propio que recorre el texto carácter por carácter. Recuerda si está dentro de comillas, así una coma o un salto de línea dentro de `"..."` no corta el campo. Como el texto llega en partes, el estado del parser se conserva entre una parte y la siguiente.
4. Toma la primera fila como **cabecera** y ajusta las filas que tengan más o menos columnas.
5. **Guarda las filas en su memoria** y envía `listo`. Las filas no se mandan todas al hilo principal: solo se envía la página que se pide, así se copian 50 filas en lugar de 100 000.
6. Cuando recibe `pagina`, **filtra** por el texto de búsqueda (solo si cambió) y devuelve el tramo de filas correspondiente.

### Cómo trabaja el hilo principal (`app.js`)

1. Al elegir un archivo, **termina el worker anterior** (si había uno) y crea uno nuevo.
2. Envía el `File` al worker. El hilo principal **nunca lee el contenido del archivo**.
3. Con cada mensaje del worker actualiza la barra de progreso, el estado y la tabla.
4. Dibuja la tabla con `textContent` (no con `innerHTML`), así el contenido del CSV no se interpreta como HTML.
5. Mantiene el **reloj** con `requestAnimationFrame`, que solo avanza si el hilo principal está libre.

---

## 4. Cómo ejecutarla

Los Web Workers **no funcionan abriendo `index.html` con doble clic**, porque el navegador no permite crear workers desde `file://`. La página debe servirse por `http://`. Por eso se incluye un servidor mínimo en Node.js, sin dependencias:

```bash
cd tarea10/web
node servidor.js
```

Luego abrir **http://localhost:8080** y cargar alguno de los archivos de la carpeta `datos/`.

También sirve cualquier otro servidor estático, por ejemplo la extensión *Live Server* de VS Code.

---

## 5. Resultados

| Archivo de prueba | Filas | Resultado |
|-------------------|-------|-----------|
| `placas.csv` | 12 | Procesado en 15 ms. Los campos con comas y comillas dentro se muestran correctamente |
| `conductores-punto-y-coma.csv` | 6 | Se detecta el separador `;` automáticamente |
| `placas-100mil.csv` (5 MB) | 100 000 | Procesado en el worker en unos 460 ms; durante ese tiempo la barra de progreso y el reloj siguen avanzando |
| `vacio.csv` | 0 | Mensaje de error: el archivo está vacío |
| `servidor.js` | - | Mensaje de error: no es un archivo .csv |

---

## 6. Conclusiones

- Un Web Worker permite ejecutar código JavaScript en **otro hilo**, así las tareas pesadas no congelan la página.
- El worker **no tiene acceso al DOM**: por eso procesa los datos y el hilo principal es el único que dibuja la tabla.
- La comunicación es solo por **mensajes** (`postMessage` / `onmessage`) y los datos se copian. Conviene enviar **solo lo necesario**: en este ejemplo el worker guarda las 100 000 filas y entrega de a 50.
- Leer el archivo **por partes** dentro del worker permite informar el progreso mientras se procesa.
- Los workers necesitan que la página se sirva por **http://**, no desde `file://`.

---

## Anexo: capturas de la interfaz en funcionamiento

Las mismas capturas están en el archivo [entrega/tarea10-capturas.pdf](entrega/tarea10-capturas.pdf).

### A.1 Página inicial

Zona de carga, estado del hilo principal (el reloj ya está avanzando) y del Web Worker (sin iniciar).

![Página inicial](docs/img/1-inicio.png)

### A.2 Archivo `placas.csv` cargado

El worker procesó 12 filas y 8 columnas en 15 ms. Las observaciones que tenían comas (`"Cambio de propietario, pendiente"`) y comillas dobles (`"Tiene una ""papeleta"" sin pagar"`) se muestran correctamente en una sola celda.

![placas.csv](docs/img/2-placas.png)

### A.3 Búsqueda en la tabla

Al escribir *toyota*, el worker filtra las filas y devuelve solo las 3 que coinciden. La columna `#` conserva el número de fila original del archivo.

![Búsqueda](docs/img/3-busqueda.png)

### A.4 CSV separado por punto y coma

El archivo `conductores-punto-y-coma.csv` usa `;` como separador; el worker lo detecta solo.

![Punto y coma](docs/img/4-punto-y-coma.png)

### A.5 Archivo grande mientras se procesa

Captura tomada **mientras el worker procesa** `placas-100mil.csv` (5 MB): la barra va en 40 % (39 749 filas leídas) y el reloj del hilo principal sigue avanzando, es decir, la página no está congelada.

![Procesando](docs/img/5-procesando.png)

### A.6 Archivo grande terminado

100 000 filas procesadas en el worker en 464 ms. La tabla muestra la primera página.

![Archivo grande terminado](docs/img/6-grande-terminado.png)

### A.7 Paginación

Página 3 de 2000 (filas 101 a 150). Cada página se pide al worker, que devuelve solo esas 50 filas.

![Paginación](docs/img/7-paginacion.png)

### A.8 Error: archivo vacío

![Archivo vacío](docs/img/8-error-vacio.png)

### A.9 Error: el archivo no es CSV

![No es CSV](docs/img/9-error-no-csv.png)
