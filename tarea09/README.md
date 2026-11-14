# Tarea 09 — Streams de objetos con Node.js

Investigación sobre **cómo hacer streams de objetos en Node.js** y un ejemplo sencillo que sigue el tema del curso: **placas y conductores**.
El ejemplo lee un archivo CSV de placas, convierte cada línea en un **objeto JavaScript**, lo valida, le agrega datos calculados y guarda el resultado en un archivo, **objeto por objeto**, sin cargar todo el archivo en memoria.

No usa librerías externas: solo el módulo `stream` que viene con Node.js.

---

## 1. ¿Qué es un stream?

Un **stream** (flujo) es una forma de procesar datos **por partes**, a medida que van llegando, en lugar de cargarlos todos en memoria de una sola vez.

Por ejemplo, para leer un archivo de 2 GB:

| Sin streams | Con streams |
|-------------|-------------|
| `fs.readFile()` carga los 2 GB en memoria y luego los procesa | `fs.createReadStream()` lee trozos de 64 KB y procesa cada trozo al llegar |
| Hay que esperar a que se cargue todo para empezar | Se empieza a procesar desde el primer trozo |
| Puede agotar la memoria | La memoria usada se mantiene baja |

Node.js tiene cuatro tipos de stream:

| Tipo | Qué hace | Ejemplo |
|------|----------|---------|
| `Readable` | Produce datos (fuente) | `fs.createReadStream()`, `Readable.from()` |
| `Writable` | Consume datos (destino) | `fs.createWriteStream()`, `process.stdout` |
| `Transform` | Recibe datos, los modifica y los entrega | convertir CSV a objeto, filtrar, comprimir |
| `Duplex` | Lee y escribe de forma independiente | un socket TCP |

---

## 2. ¿Qué es un stream de objetos?

Por defecto, un stream **solo transporta texto o bytes**: `Buffer`, `string`, `Uint8Array`. Si se intenta enviar un objeto, Node.js da el error `ERR_INVALID_ARG_TYPE`.

Un **stream de objetos** es un stream creado con la opción **`objectMode: true`**. En este modo, **cada dato que viaja por el stream es un valor de JavaScript**: un objeto, un arreglo, un número, etc. (cualquier valor menos `null`, porque `null` indica el fin del stream).

```js
const { Readable } = require('stream');

// Stream normal: solo acepta Buffer o string
const normal = new Readable({ read() {} });

// Stream de objetos: acepta cualquier valor de JavaScript
const deObjetos = new Readable({ objectMode: true, read() {} });
deObjetos.push({ placa: 'ABC-123', conductor: 'Juan Perez' });
deObjetos.push(null); // fin del stream
```

### Diferencias entre un stream normal y uno de objetos

| | Stream normal | Stream de objetos (`objectMode: true`) |
|---|---------------|----------------------------------------|
| Qué transporta | `Buffer` o `string` | Cualquier valor de JavaScript (menos `null`) |
| Cómo llegan los datos | En trozos de bytes; un registro puede llegar partido en dos | Un objeto completo por cada `push()` |
| `highWaterMark` (tamaño del búfer) | Se mide en **bytes** (16384 por defecto) | Se mide en **cantidad de objetos** (16 por defecto) |
| Uso típico | Archivos, red, compresión | Registros de una base de datos, filas de un CSV, eventos |

### Modo objeto solo de un lado

Un `Transform` tiene dos lados: el de **escritura** (entrada) y el de **lectura** (salida). Se puede activar el modo objeto en un solo lado:

| Opción | Entrada | Salida | Uso en este ejemplo |
|--------|---------|--------|---------------------|
| `objectMode: true` | objetos | objetos | validar y enriquecer |
| `readableObjectMode: true` | bytes | objetos | separar el archivo en líneas |
| `writableObjectMode: true` | objetos | bytes | convertir objetos a JSON para guardarlos |

Esto sirve para **pasar de bytes a objetos** al inicio del proceso y **de objetos a bytes** al final.

---

## 3. Cómo se elabora un stream de objetos (paso a paso)

### Paso 1: crear la fuente (`Readable`)

Hay dos formas:

**a) Con `Readable.from()`**: convierte un arreglo (o cualquier iterable) en un stream. Ya viene con `objectMode: true`.

```js
const fuente = Readable.from([
  { nombre: 'Juan Perez', edad: 34 },
  { nombre: 'Maria Lopez', edad: 17 },
]);
```

**b) Con `new Readable({ objectMode: true })`**: se envía cada objeto con `push()` y se termina con `push(null)`.

```js
const fuente = new Readable({
  objectMode: true,
  read() {
    this.push({ placa: 'ABC-123' });
    this.push(null);
  },
});
```

### Paso 2: crear las transformaciones (`Transform`)

La función `transform(dato, encoding, callback)` se ejecuta **una vez por cada objeto**:

- `callback(null, nuevoObjeto)` envía el objeto al siguiente stream.
- `callback()` sin objeto **lo descarta** (sirve para filtrar).
- `callback(error)` detiene todo el pipeline con ese error.
- `this.push(obj)` se puede llamar varias veces para enviar **más de un objeto** por cada entrada.
- `flush(callback)` (opcional) se ejecuta al final, para enviar lo que quedó pendiente.

```js
const agregarEstado = new Transform({
  objectMode: true,
  transform(conductor, _encoding, callback) {
    callback(null, { ...conductor, puedeManejar: conductor.edad >= 18 });
  },
});
```

### Paso 3: crear el destino (`Writable`)

La función `write(dato, encoding, callback)` recibe cada objeto. Se llama a `callback()` cuando se terminó de procesar, para que llegue el siguiente.

```js
const mostrar = new Writable({
  objectMode: true,
  write(conductor, _encoding, callback) {
    console.log('Recibido:', conductor);
    callback();
  },
});
```

### Paso 4: conectar todo con `pipeline()`

`pipeline()` (de `stream/promises`) une los streams en orden y:

- pasa los datos de uno al siguiente,
- controla la **contrapresión** (*backpressure*): si el destino es lento, pausa la fuente para que no se acumulen objetos en memoria,
- si algún stream falla, **cierra todos** y devuelve el error,
- devuelve una promesa, así que se puede usar con `await`.

```js
const { pipeline } = require('stream/promises');

await pipeline(fuente, agregarEstado, mostrar);
```

Se prefiere `pipeline()` en lugar de `.pipe()` porque `.pipe()` **no propaga los errores** ni cierra los demás streams cuando uno falla.

---

## 4. Ejemplo desarrollado

### Estructura

```
tarea09/
├── package.json
├── datos/
│   └── placas.csv              # archivo de entrada
├── salida/
│   └── placas-validas.jsonl    # archivo generado por el ejemplo 3
├── docs/img/                   # capturas
└── src/
    ├── 01-basico.js            # ejemplo mínimo: Readable -> Transform -> Writable
    ├── 02-sin-objectmode.js    # qué pasa sin objectMode y diferencia de highWaterMark
    ├── 03-placas.js            # pipeline completo con el CSV de placas
    └── streams/
        ├── lineas.js           # bytes   -> líneas      (readableObjectMode)
        ├── csvAObjeto.js       # línea   -> objeto      (objectMode)
        ├── validarPlaca.js     # objeto  -> objeto      (filtra los inválidos)
        ├── enriquecer.js       # objeto  -> objeto      (agrega antigüedad y revisión)
        └── aJsonLines.js       # objeto  -> texto JSON  (writableObjectMode)
```

### Pipeline del ejemplo 3

```mermaid
flowchart LR
    A["fs.createReadStream<br/>placas.csv"] -->|bytes| B["lineas<br/>readableObjectMode"]
    B -->|"string (1 línea)"| C["csvAObjeto<br/>objectMode"]
    C -->|objeto| D["validarPlaca<br/>objectMode"]
    D -->|objeto válido| E["enriquecer<br/>objectMode"]
    D -.->|"inválido: se descarta"| X["consola: NO"]
    E -->|objeto| F["mostrarEnConsola<br/>objectMode"]
    F -->|objeto| G["aJsonLines<br/>writableObjectMode"]
    G -->|"texto JSON"| H["fs.createWriteStream<br/>placas-validas.jsonl"]
```

Qué hace cada etapa:

1. **`fs.createReadStream`** lee el CSV en trozos de bytes.
2. **`lineas`** junta los trozos y los separa por saltos de línea. Guarda en `pendiente` la última línea si llegó incompleta y la completa con el siguiente trozo; en `flush()` envía la última. Desde aquí, cada dato es **una línea completa**.
3. **`csvAObjeto`** usa la primera línea como cabecera y convierte las demás en objetos:
   `"ABC-123,Juan Perez,Toyota,2018"` se convierte en `{ placa: 'ABC-123', conductor: 'Juan Perez', marca: 'Toyota', anio: '2018' }`.
4. **`validarPlaca`** revisa la placa con la expresión regular `^[A-Z0-9]{3}-\d{3}$` y que tenga conductor. Si no es válido, llama a `callback()` **sin el objeto**, así que se descarta y no sigue.
5. **`enriquecer`** agrega `antiguedad` y `revisionTecnica` (obligatoria desde 3 años de antigüedad).
6. **`mostrarEnConsola`** imprime el objeto y lo deja pasar sin cambios.
7. **`aJsonLines`** convierte cada objeto en una línea de texto JSON (formato *JSON Lines*: un objeto por línea).
8. **`fs.createWriteStream`** escribe ese texto en `salida/placas-validas.jsonl`.

Los datos de entrada (`datos/placas.csv`):

```csv
placa,conductor,marca,anio
ABC-123,Juan Perez,Toyota,2018
XYZ-987,Maria Lopez,Hyundai,2021
A1B-234,Carlos Ramos,Kia,2015
12-ABC,Pedro Diaz,Nissan,2019
DEF-456,Ana Torres,Chevrolet,2010
GHI-789,Luis Quispe,Toyota,2024
JKL-321,,Suzuki,2017
MNO-654,Rosa Huaman,Mazda,2008
```

Se incluyeron dos registros con errores a propósito: `12-ABC` (formato de placa inválido) y `JKL-321` (sin conductor).

---

## 5. Cómo ejecutarlo

Requisito: Node.js 18 o superior (se probó con Node.js 24). No hace falta `npm install` porque no hay dependencias.

```bash
cd tarea09
npm run basico          # ejemplo 1
npm run sin-objectmode  # ejemplo 2
npm run placas          # ejemplo 3
```

---

## 6. Capturas del resultado

### Ejemplo 1: Readable -> Transform -> Writable en modo objeto

`Readable.from()` envía tres objetos de conductores. El `Transform` agrega el campo `puedeManejar` y el `Writable` recibe cada objeto **completo**, uno por uno.

![Ejemplo 1](docs/img/1-basico.png)

### Ejemplo 2: con y sin objectMode

- Sin `objectMode`, hacer `push()` de un objeto produce el error `ERR_INVALID_ARG_TYPE`, porque el stream solo acepta texto o bytes.
- Con `objectMode`, el mismo objeto pasa sin problemas.
- El `highWaterMark` por defecto es **16384 bytes** en un stream normal y **16 objetos** en un stream de objetos.

![Ejemplo 2](docs/img/2-sin-objectmode.png)

### Ejemplo 3: pipeline de placas

Cada fila del CSV recorre todo el pipeline. Las filas válidas (`OK`) se muestran con su antigüedad y si necesitan revisión técnica; las inválidas (`NO`) se descartan en el validador indicando el motivo.

![Ejemplo 3](docs/img/3-placas.png)

### Archivo generado

El archivo `salida/placas-validas.jsonl` contiene solo los 6 registros válidos, un objeto JSON por línea, con los campos agregados por el stream `enriquecer`.

![Archivo generado](docs/img/4-salida-jsonl.png)

---

## 7. Conclusiones

- Para hacer un stream de objetos en Node.js basta con crear el stream con **`objectMode: true`**; desde ese momento cada `push()` o `callback(null, dato)` envía **un objeto completo**.
- Con **`readableObjectMode`** y **`writableObjectMode`** se pasa de bytes a objetos y de objetos a bytes, así se puede leer de un archivo y escribir en otro.
- Cada `Transform` hace **una sola tarea** (separar, convertir, validar, enriquecer), por lo que se pueden reutilizar y combinar en distinto orden.
- **`pipeline()`** es la forma recomendada de conectarlos: maneja los errores, la contrapresión y el cierre de todos los streams.
- Como los registros se procesan de uno en uno, el mismo código sirve para un CSV de 8 filas o de millones sin usar más memoria.
