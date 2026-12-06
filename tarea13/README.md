# Tarea 13 — Ejemplo de Producer / Consumer con RabbitMQ

Recreación del tutorial oficial **"Hello World!"** de RabbitMQ con Python ([tutorial-one-python](https://www.rabbitmq.com/tutorials/tutorial-one-python)).
Un programa **producer** (`send.py`) envía el mensaje `Hello World!` a una cola llamada `hello`, y un programa **consumer** (`receive.py`) escucha esa cola y muestra cada mensaje que llega.
El broker RabbitMQ se ejecuta con la **imagen oficial de Docker** (`rabbitmq:4-management`).

---

## Conceptos

| Término | Significado |
|---------|-------------|
| **Producer** | Programa que envía mensajes. |
| **Queue (cola)** | Buffer dentro de RabbitMQ donde se guardan los mensajes hasta que alguien los consume. |
| **Consumer** | Programa que espera y recibe mensajes de una cola. |
| **Broker** | El servidor RabbitMQ, que recibe, guarda y entrega los mensajes. |
| **Exchange por defecto** (`''`) | Envía el mensaje directamente a la cola cuyo nombre coincide con la `routing_key`. |

```mermaid
flowchart LR
    P["Producer<br/>send.py"] -- "Hello World!" --> Q[["Cola: hello"]]
    Q --> C["Consumer<br/>receive.py"]
    subgraph Docker
        Q
    end
```

El producer y el consumer no se conocen entre sí: solo conocen la cola. Si el consumer no está ejecutándose, los mensajes esperan en la cola hasta que se conecte.

---

## Archivos

```
tarea13/
├── docker-compose.yml   # contenedor RabbitMQ (imagen oficial con panel de administración)
├── requirements.txt     # cliente pika para Python
├── send.py              # producer
└── receive.py           # consumer
```

### docker-compose.yml

```yaml
services:
  rabbitmq:
    image: rabbitmq:4-management
    container_name: rabbitmq-tarea13
    ports:
      - "5672:5672"     # protocolo AMQP (producer y consumer)
      - "15672:15672"   # panel web de administracion
```

Equivale al comando del tutorial:

```bash
docker run -it --rm --name rabbitmq -p 5672:5672 -p 15672:15672 rabbitmq:4-management
```

### send.py (producer)

```python
import pika

connection = pika.BlockingConnection(pika.ConnectionParameters(host='localhost'))
channel = connection.channel()

channel.queue_declare(queue='hello', durable=True)

channel.basic_publish(exchange='', routing_key='hello', body='Hello World!')
print(" [x] Sent 'Hello World!'")

connection.close()
```

1. Abre una conexión con el broker en `localhost`.
2. Declara la cola `hello` (si ya existe, no la vuelve a crear).
3. Publica el mensaje en el exchange por defecto con `routing_key='hello'`.
4. Cierra la conexión, lo que asegura que el mensaje se entregue al broker.

### receive.py (consumer)

```python
def main():
    connection = pika.BlockingConnection(pika.ConnectionParameters(host='localhost'))
    channel = connection.channel()

    channel.queue_declare(queue='hello', durable=True)

    def callback(ch, method, properties, body):
        print(f" [x] Received {body}")

    channel.basic_consume(queue='hello', on_message_callback=callback, auto_ack=True)

    print(' [*] Waiting for messages. To exit press CTRL+C')
    channel.start_consuming()
```

1. También declara la cola, por si se ejecuta antes que el producer.
2. Registra la función `callback`, que se ejecuta cada vez que llega un mensaje.
3. `auto_ack=True` hace que el mensaje se dé por recibido apenas se entrega.
4. `start_consuming()` deja el programa esperando mensajes hasta presionar `CTRL+C`.

### Diferencia con el tutorial original

El tutorial declara la cola con `channel.queue_declare(queue='hello')`, es decir, como una cola temporal (no durable) y no exclusiva. En **RabbitMQ 4.x** este tipo de cola está deshabilitado por defecto, y el broker cierra la conexión con este error:

```
pika.exceptions.ConnectionClosedByBroker: (541, 'INTERNAL_ERROR - Feature `transient_nonexcl_queues` is deprecated.
By default, this feature is not permitted anymore. ...')
```

Por eso, en los dos programas la cola se declara con `durable=True`. El resto del código es igual al del tutorial.
También se fijó `pika==1.3.2`, la versión que usa el tutorial, porque en pika 1.5 `BlockingConnection` muestra un aviso de función obsoleta.

---

## Cómo ejecutarlo

Requisitos: Docker y Python 3.

**1. Levantar RabbitMQ**

```bash
cd tarea13
docker compose up -d
```

El panel de administración queda en http://localhost:15672 (usuario `guest`, contraseña `guest`).

**2. Instalar el cliente pika**

```bash
python -m venv .venv
.venv\Scripts\activate          # en Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
```

**3. Ejecutar el consumer** (terminal 1)

```bash
python receive.py
```

**4. Ejecutar el producer** (terminal 2, una o varias veces)

```bash
python send.py
```

**5. Detener RabbitMQ**

```bash
docker compose down
```

---

## Resultados

Pruebas hechas con RabbitMQ 4.4.1 (imagen `rabbitmq:4-management`), Python 3.14 y pika 1.3.2.

### 1. Consumer escuchando y producer enviando

Con `receive.py` en ejecución, cada vez que se ejecuta `send.py` el mensaje aparece de inmediato en el consumer.

Terminal 2 (producer):

```
> python send.py
 [x] Sent 'Hello World!'
> python send.py
 [x] Sent 'Hello World!'
```

Terminal 1 (consumer):

```
> python receive.py
 [*] Waiting for messages. To exit press CTRL+C
 [x] Received b'Hello World!'
 [x] Received b'Hello World!'
```

Mientras el consumer está conectado, la cola tiene un consumidor y ningún mensaje pendiente:

```
> docker exec rabbitmq-tarea13 rabbitmqctl list_queues name messages consumers
name    messages    consumers
hello   0           1
```

### 2. Mensajes guardados en la cola sin consumer

Si se envían mensajes cuando el consumer no está ejecutándose, quedan guardados en la cola:

```
> python send.py
 [x] Sent 'Hello World!'
> python send.py
 [x] Sent 'Hello World!'
> python send.py
 [x] Sent 'Hello World!'

> docker exec rabbitmq-tarea13 rabbitmqctl list_queues name messages durable
name    messages    durable
hello   3           true
```

Al iniciar el consumer, recibe los tres mensajes pendientes y la cola queda vacía:

```
> python receive.py
 [*] Waiting for messages. To exit press CTRL+C
 [x] Received b'Hello World!'
 [x] Received b'Hello World!'
 [x] Received b'Hello World!'

> docker exec rabbitmq-tarea13 rabbitmqctl list_queues name messages
name    messages
hello   0
```

### 3. Panel de administración

En http://localhost:15672, en la pestaña **Queues and Streams**, aparece la cola `hello` con el número de mensajes listos y de consumidores conectados, y gráficos de la tasa de mensajes publicados y entregados.
