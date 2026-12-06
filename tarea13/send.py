#!/usr/bin/env python
"""Producer: envia el mensaje 'Hello World!' a la cola 'hello'."""
import pika

# Conexion con el broker RabbitMQ que corre en la maquina local (contenedor Docker)
connection = pika.BlockingConnection(pika.ConnectionParameters(host='localhost'))
channel = connection.channel()

# Se declara la cola (si ya existe no se vuelve a crear).
# durable=True: RabbitMQ 4.x ya no permite colas temporales no exclusivas
channel.queue_declare(queue='hello', durable=True)

# Se publica en el exchange por defecto (''): la routing_key es el nombre de la cola
channel.basic_publish(exchange='', routing_key='hello', body='Hello World!')
print(" [x] Sent 'Hello World!'")

# Cerrar la conexion asegura que el mensaje se entregue al broker
connection.close()
