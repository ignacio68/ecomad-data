---
name: add-source
description: Cómo añadir o cambiar una fuente de datos en ecomad-data - localizar el recurso en CKAN, estudiar el fichero real, declarar la fuente (codificación, separador, decimales, esquema crudo y mapeo a lugar), registrarla, preparar ficheros de referencia y copias rotas y escribir los tests. Úsala siempre que una feature declare una fuente nueva o toque una existente en src/sources/.
---

# Añadir una fuente

Origen: nueva en ecomad-data (1.2), con lo aprendido al declarar la 300276.
Las reglas están en `docs/architecture.md` ("Fuentes de la v1" y "Pasos del
pipeline"), `docs/conventions.md` y `docs/security.md`; esta skill dice
cómo aplicarlas. El ejemplo completo es `src/sources/containers300276.ts`.

## 1. Localizar el recurso

1. Ficha del dataset: `https://datos.madrid.es/dataset/<id>`. Con la API de
   CKAN, `package_show?id=<id>` da los recursos (id, formato,
   `last_modified`, tamaño). Usa un User-Agent genérico
   (`ecomad-data-pipeline`), sin nombres ni correos.
2. La URL que se declara es la estable,
   `/dataset/<id>/resource/<recurso>/download`, nunca la que lleva el nombre
   del fichero con fecha. `defineSource` la construye a partir de
   `datasetId` y `resourceId`.
3. Si el host no es `datos.madrid.es`, para: añadir un host a
   `ALLOWED_HOSTS` (`src/constants/download.ts`) es una decisión de
   seguridad que se justifica en `progress/impl_<id>.md`. Si solo hay XLSX,
   no se añade una dependencia: se decide con Ignacio. Para las
   marquesinas (900003) se guarda en el repo una copia convertida a CSV en
   `data/<id>/`, con un README con origen, fecha, sha256 del original y
   revisión anual, y la fuente se declara con `defineBundledSource`
   (`bundledPath` en lugar de `resourceId`): el pipeline la lee sin
   descargarla. La conversión se hace una vez, fuera del repo y con la
   librería estándar (un XLSX es un zip con XML).

## 2. Estudiar el fichero real

Descárgalo **fuera del repo**, en una carpeta temporal propia, y trátalo
como no confiable: los scripts de análisis van en otra carpeta y reciben la
ruta como argumento. Mira:

- **Codificación**: primeros bytes (`EF BB BF` es el BOM de UTF-8); si no
  decodifica como UTF-8, suele ser ISO-8859-1 (la cabecera HTTP puede
  mentir). Se declara `utf-8` o `windows-1252` (lo que decodifica el
  estándar Encoding para la etiqueta `iso-8859-1`; ahí `fatal` no detecta
  un fichero mal declarado, así que compruébalo con caracteres conocidos,
  como `ñ` o tildes de los distritos). El parser falla una fuente
  windows-1252 cuyo contenido decodifica como UTF-8 con caracteres no
  ASCII.
- **Separador**, comillas (dobladas, `""`) y campos multilínea.
- **Decimales por columna**: coma o punto. Si una columna mezcla los dos
  entre filas (pasa en `300101`) o el portal lo ha cambiado de una versión
  a otra (`204410`, el 2026-12-04), se declara `'either'`; las columnas con
  un solo separador se declaran con el suyo, que sigue siendo estricto. Los
  espacios alrededor del número se ignoran.
- **Cabecera exacta**, erratas incluidas (`Coordenda X` en la 300276): el
  esquema crudo usa los nombres tal cual.
- **Valores de las columnas que se mapean** (tipos, categorías): todos los
  distintos y cuántas filas tiene cada uno.
- **Id estable**: qué columna identifica una ubicación. Nunca el número de
  fila (`Orden`). Si no hay, se deriva de campos estables (dirección y
  categoría).
- **Filas repetidas** de la misma ubicación (unidades) y si dentro de un
  grupo cambian coordenadas, dirección o distrito.
- **Coordenadas**: latitud y longitud WGS84 dentro de Madrid; vacías o
  solo en UTM.
- Número de filas, `Last-Modified`, bytes y sha256 (para el README de los
  ficheros de referencia).

## 3. Declarar la fuente

Un fichero por fuente: `src/sources/<nombre><id>.ts` (p. ej.
`clothing204410.ts`), que exporta el resultado de `defineSource`:

- `id`: el número del dataset (`'204410'`); es el prefijo de los ids de
  lugar y `properties.source` (`^[a-z0-9][a-z0-9_-]*$`).
- `datasetId`, `resourceId`, `format: 'csv'`, `encoding`, `delimiter`.
- `categories`: todas las categorías que pueden tener sus lugares. Un
  lugar de otra categoría hace fallar la fuente, y si la fuente falla esas
  categorías fallan y conservan su última publicación.
- `decimalColumns`: las columnas numéricas que se usan (latitud y
  longitud; las UTM se quedan como texto si no se usan), con su separador o
  `'either'`. Un valor que no encaja se queda como texto y la fila no pasa
  el esquema crudo.
- `rowSchema`: `z.object` con **todas** las columnas de la cabecera (la
  cabecera se compara con sus claves: si falta, sobra o se repite una, la
  fuente falla). `z.number()` en las decimales; `z.enum` en las columnas
  categóricas que se mapean, para que un valor desconocido descarte la fila
  en lugar de inventar una categoría; `regex` en el id.
- `mapRows(rows)`: filas ya validadas → `{ place, rowPositions }[]`.
  Agrupa si hay unidades repetidas y define qué fila manda si discrepan (en
  la 300276, la de `Orden` más bajo), sin depender del orden de entrada.
  `rowPositions` es la posición `[lng, lat]` de cada fila del grupo: su
  número cuenta en los descartes si el lugar no pasa el contrato o cae
  fuera del término municipal, y el resumen avisa si dos filas están a más
  de 100 m (calidad, `docs/architecture.md`).
- Lugar: `id` `<fuente>:<id en la fuente>[:<categoría>]` (sin `:` dentro de
  las partes), `layer`, `category` (`^[a-z][a-z0-9_]*$`), dirección
  recortada o `null` (`textOrNull`; las comillas escapadas dos veces y los
  espacios sobrantes los limpia `buildPlaces`), `districtCode` y `neighborhoodCode`
  con `districtCodeOf` y `neighborhoodCodeOf` o, si la fuente trae los
  códigos, `districtCodeOfNumber` y `neighborhoodCodeOfNumber`
  (`src/madridAreas.ts`), y `attributes` solo con lo que pide la feature.
  `recyclingPoint` (`src/places.ts`) y `cleanPoint` (`src/cleanPoints.ts`)
  construyen el lugar.
- Sin id en la fuente: `addressKey` de la dirección (`src/grouping.ts`) y
  `keyedAddressSchema` en el esquema crudo, para que una dirección sin
  letras ni dígitos descarte la fila. Agrupa con `groupBy` y elige la fila
  que manda con `firstBy`, que no depende del orden de entrada. Antes,
  comprueba en el paso 2 que dos ubicaciones distintas no compartan
  dirección (en 900026 hizo falta la dirección ampliada).
- Algo que le falta al lugar sin hacerlo inválido (un horario que no se
  entiende) va en `warning` del lugar mapeado: el lugar se publica y el
  resumen lo lista en "Warnings".

Lo propio de la fuente (tabla de tipos → categorías, esquema crudo) se
queda en su fichero; lo que vayan a usar otras fuentes va a `src/constants/`
o a un módulo de `src/` (`docs/conventions.md`).

Regístrala en `src/sources/registry.ts` (`SOURCES`).

## 4. Ficheros de referencia

En `fixtures/<id>/` (los CSV van sin conversión de finales de línea por
`.gitattributes`):

- `reference.csv`: recorte **real, byte a byte**, con BOM y finales de
  línea originales, de unas decenas o cientos de filas que cubran los casos:
  todas las categorías, grupos repetidos (el mayor), comillas, campos
  multilínea y cualquier rareza vista en el paso 2. Elige las filas por un
  criterio que puedas describir (códigos concretos, cada N-ésimo).
- Copias rotas a propósito, como mínimo: `broken-encoding.csv` (otra
  codificación), `broken-column.csv` (una columna renombrada) y
  `broken-invalid-rows.csv` (más de un 2 % de filas inválidas).
- `README.md`: origen (dataset, fecha de descarga, `Last-Modified`, bytes,
  sha256), atribución CC BY 4.0 de datos.madrid.es y qué contiene cada
  fichero.
- Si el fichero entero tiene menos de unas 200 filas, el recorte puede ser
  el fichero entero. Con filas que ya se descartan en el original, cuida
  que el recorte no pase del 2 %.

## 5. Tests

Skill `write-tests`. Como mínimo:

- `src/sources/<fichero>.test.ts`: URL estable, cada valor del tipo a su
  categoría, valor desconocido rechazado por el esquema crudo, agrupación y
  `units`, id que no cambia con el número de fila, la regla de filas que
  discrepan (también con la entrada en otro orden), campos del lugar.
- `src/pipeline.test.ts` (300276) o `src/sourcesReference.test.ts` (el
  resto, una entrada por fuente): del `reference.csv` a las bases (recuentos por categoría, filas válidas con
  `placeRowSchema` y en orden por id, mismos bytes con las filas en otro
  orden) y cada copia rota falla con su mensaje.

## 6. Comprobar y documentar

1. `bun pipeline --file <id>=fixtures/<id>/reference.csv` y, con red,
   `bun pipeline` (descarga real): filas leídas, descartes y lugares por
   categoría. Anota los números en `progress/impl_<id>.md`.
2. Tras el merge, `gh workflow run probe-sources.yml` comprueba la
   descarga desde un runner.
3. Añade la fuente a la tabla de `README.md` y, si cambia algo de lo que
   dice "Fuentes de la v1" en `docs/architecture.md`, actualízalo allí.
4. `./init.sh` y la skill `pre-pr`.
