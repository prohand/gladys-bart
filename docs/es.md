# BART

Salidas en tiempo real y avisos de servicio de BART (Bay Area Rapid Transit), el metro de la bahía de San Francisco, en Gladys Assistant.

La integración lee la API pública de BART (nube, se necesita acceso a internet). No hace falta ninguna cuenta: se usa por defecto la clave pública de la API de BART.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **BART** y haga clic en **Instalar**.
3. Espere a que el contenedor arranque: la integración aparece en la lista.

## Configuración

Abra la pestaña **Configuración** de la integración:

- **Estaciones a seguir**: las estaciones BART cuyas salidas quiere ver (Embarcadero por defecto). Cada una se convierte en un dispositivo de Gladys.
- **Aviso de llegada (min)**: el disparador de escena «Tren BART llegando» se activa cuando un tren está a estos minutos (5 por defecto).
- **Intervalo de actualización (s)**: frecuencia de lectura de la API de BART, mínimo un minuto (60 s por defecto).
- **Clave API de BART (opcional)**: déjela vacía para usar la clave pública. Introduzca su propia clave, obtenida en la [página para desarrolladores de BART](https://www.bart.gov/schedules/developers/api), si la clave pública está limitada.

Guarde y haga clic en **Probar la conexión con BART**: el mensaje indica el número de salidas anunciadas en su primera estación y el estado del servicio.

## Dispositivos

Abra la pestaña **Descubrir** y añada los dispositivos:

- **BART network**: los avisos de servicio activos y el estado de los ascensores.
- **BART &lt;estación&gt;** (uno por estación seguida): próxima salida (minutos, 0 = tren saliendo), próximo destino, retraso del próximo tren (minutos) y el resumen de las salidas por destino (p. ej. `SF Airport 0, 15 min · Antioch 12, 27 min`).

## Escenas y paneles

Disparadores de escena:

- **Tren BART llegando**: un tren está a punto de salir de una estación seguida (dentro del aviso de llegada). Filtros: estación, destino, dirección. Variables: estación, destino, minutos antes de la salida, andén, color de la línea, retraso.
- **Aviso de servicio BART**: BART publicó un nuevo aviso. Filtro: tipo (retraso, emergencia, otro). Variables: texto del aviso, zona afectada.
- **Servicio BART normalizado**: se han levantado todos los avisos.
- **Estado de ascensores BART cambiado**: BART actualizó el estado de los ascensores (variable: el texto del estado).

Los disparadores solo reaccionan a los cambios: reiniciar la integración no repite la situación actual.

Acciones de escena:

- **Obtener el próximo tren BART**: lee la próxima salida de una estación, opcionalmente hacia un destino o en una dirección. Salidas: tren encontrado, estación, destino, minutos antes de la salida, andén, color de la línea, retraso. Ejemplo: antes de salir de casa, anunciar «Próximo tren a Antioch en 7 minutos».
- **Actualizar los datos de BART**: lee las salidas y los avisos ahora. Salidas: estaciones leídas, avisos activos, textos de los avisos.

Widget de panel **Salidas BART**: el próximo tren, las próximas salidas por destino (en naranja las retrasadas), el estado del servicio, el texto de los avisos y un botón **Actualizar**. Elija la estación en los ajustes del widget (por defecto, la primera estación seguida).

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una issue en el [repositorio de GitHub](https://github.com/prohand/gladys-bart/issues).
