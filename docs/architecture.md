# Arquitectura

Pipeline de datos de Ecomad, una app móvil que localiza servicios
ecológicos y sostenibles de Madrid (contenedores, puntos limpios…) a partir
de datos abiertos. Baja los datos de datos.madrid.es, los valida y
normaliza y genera una base SQLite por categoría. La app, en un repo
privado, descarga lo que publica este repo y lo usa sin conexión.

## Objetivos que afectan al pipeline

Ecomad se mide con unos objetivos comprobables (*outcomes*) numerados. Los
que afectan a este repo, y lo que le exigen:

| # | Objetivo | Qué exige al pipeline |
| --- | --- | --- |
| 2 | **Datos frescos y robustos.** La app nunca va más de 48 h por detrás del portal; si una fuente cambia de formato, sigue la última versión válida y llega un aviso | Ejecución programada (cron) y comprobación de frescura; lo que no valida no se publica: esa categoría conserva su última versión válida, y la Action falla y avisa |
| 3 | **Coste cero.** La infraestructura cuesta 0 €/mes | Solo servicios gratuitos: repo público, GitHub Actions y GitHub Pages, sin dominio propio |
| 4 | **Capas fáciles.** Añadir una capa es declarar fuente, mapeo y ficha, sin tocar las demás | Una fuente es una declaración (`src/sources/`) más su registro; la ficha es cosa de la app |
| 6 | **Búsqueda por residuo** ("sartén" → qué contenedor o punto limpio), sin conexión | Publicar la tabla de residuos (`wasteGuide`), con sinónimos y destinos |
| 7 | **Robustez.** La app nunca se rompe por los datos y se puede corregir sin publicar una versión nueva | Manifiesto versionado con hash por fichero, calidad en el pipeline (coordenadas dentro de Madrid, sin duplicados, no publicar si una categoría cae más de un 20 %) y configuración remota (desactivar capas, avisos, versión mínima) |

Los demás objetivos de la app (rapidez, accesibilidad, idiomas) no afectan
al pipeline.

```
 datos.madrid.es ──► pipeline (este repo, GitHub Action)
                       descargar → parsear → mapear → validar → calidad (por fuente y categoría)
                                                                  │ datos que fallan: se queda la última versión
                                                                  │ válida, la Action falla y abre un issue
                                                                  ▼
                     GitHub Pages: v1/manifest.json (con la configuración remota dentro)
                                   v1/<categoría>.<sha256>.db (SQLite; inmutables, 7 días de margen)
                                                                  │ HTTPS
                                                                  ▼
                     app (repo privado): manifiesto → descarga lo que cambió → hash → Zod por fila → SQLite
```

## Estado

| Feature | Qué hay |
| --- | --- |
| 1.2 (seguida desde el repo de la app) | Harness, contratos, declaración de fuentes, descarga, parseo, mapeo y validación de la 300276 y una base por categoría en `out/`. Nada se publica |
| 1.3 | Las otras nueve fuentes de la v1 (ropa, vidrio con publicidad, aceite, pilas en mupis y en marquesinas y los cuatro tipos de punto limpio) y los horarios estructurados de los puntos limpios. Nada se publica |
| 1.4 | Reglas de calidad por fuente y categoría (paso 5 de "Pasos del pipeline"): término municipal, ids y duplicados, caída frente a una referencia, avisos y limpieza de textos. Nada se publica |
| 1.5 | Publicación en GitHub Pages (`publish-data.yml`, dos veces al día): manifiesto con la configuración remota, una base por categoría, la versión anterior de lo que falla y los ficheros de los últimos 7 días; issue `datos` si algo falla |
| 1.6 en adelante | Se siguen en `feature_list.json` y `progress/` de este repo |

## Estructura

```
contracts/          # Contratos Zod compartidos con la app (solo importan zod)
├── constants/      # Límites y patrones
├── types/          # Tipos escritos a mano
└── validators/     # Esquemas, con sus z.infer y funciones puras
src/
├── cli.ts          # bun pipeline
├── siteCli.ts      # bun site: monta el sitio de Pages en una carpeta
├── site.ts         # Configuración, sitio publicado, pipeline, manifiesto y ficheros conservados
├── publishedSite.ts  # Lee el manifiesto y el índice publicados (Pages o una carpeta)
├── manifest.ts     # Manifiesto nuevo, con la entrada anterior de lo que falla
├── retention.ts    # Ficheros que se conservan 7 días
├── siteReport.ts   # Resumen de la publicación y texto del issue
├── fetchSource.ts  # Fichero local, copia del repo o descarga de cada fuente
├── download.ts     # HTTPS con lista de hosts, timeout, tope y reintentos
├── parse.ts        # Decodificación estricta y CSV
├── buildPlaces.ts  # Esquema crudo → mapeo → textos limpios → contrato de lugar → término municipal; descartes y umbral
├── boundary.ts     # Punto en polígono y término municipal de Madrid
├── quality.ts      # Reglas por categoría: ids, duplicados exactos, coordenadas repetidas y caída
├── reference.ts    # Recuentos por categoría de un manifiesto de referencia
├── writeDatabases.ts  # Una base SQLite por categoría, determinista
├── pipeline.ts     # Orquesta las fuentes y el informe
├── summary.ts      # Resumen en markdown, con el texto escapado
├── madridAreas.ts  # Códigos oficiales de distrito y barrio
├── places.ts       # Lugar puntual de la capa recycling
├── grouping.ts     # Agrupar filas, fila que manda e id a partir de la dirección
├── openingHours.ts # Días y horarios con la sintaxis opening_hours
├── cleanPoints.ts  # Atributos de los puntos limpios
├── sources/        # defineSource, una declaración por fuente y registry.ts
├── constants/      # Límites, patrones, URLs y tablas
└── types/          # Tipos escritos a mano
config/remote.json  # Configuración remota que se publica en el manifiesto
fixtures/<fuente>/  # Recortes reales y copias rotas a propósito
data/<fuente>/      # Copia incluida de una fuente que no se descarga (900003) y término municipal (300498)
```

Dónde va cada cosa (constantes, tipos, tests): [conventions.md](conventions.md).

## Relación con la app

La app es un repo privado. Solo depende de este repo por dos vías:

- **Lo publicado** (desde la 1.5, en GitHub Pages): `v1/manifest.json`, una
  base SQLite por categoría (`v1/<categoría>.<sha256>.db`, con la tabla
  `places` de las filas de `placeRowSchema`) y, desde la 1.16, la tabla de
  residuos (`v1/waste-guide.<sha256>.json`; hasta entonces `wasteGuide` es
  opcional en el manifiesto). La app descarga el manifiesto, baja lo
  que cambió, comprueba tamaño y hash, valida cada fila con Zod y la copia
  en su propia base. Su formato está en "Contratos" (abajo).
- **Los contratos**: la app guarda una copia de `contracts/` (sin los
  tests), fijada a un commit de `main` de este repo, con el SHA en la
  cabecera de cada fichero. Su script de sincronización solo acepta
  imports de `zod` o entre ficheros de la propia copia. Por eso **los
  contratos solo importan `zod` y otros ficheros de `contracts/`**, nunca
  `src/` ni otras dependencias.

Un cambio de contrato es un PR aquí y, tras el merge, otro en la app que
fija su copia al commit nuevo de `main` (`git rev-parse origin/main`). Un
cambio incompatible sigue "Esquemas futuros" (abajo).

## Fuentes de la v1

Todas en [datos.madrid.es](https://datos.madrid.es) (CKAN), licencia CC BY
4.0: la app cita la fuente en "Acerca de". Comprobado el 2026-11-27; ficha en
`https://datos.madrid.es/dataset/<id>`.

| Capa | Dataset (`<id>`) | Formato | Frecuencia declarada (última) | Registros |
| --- | --- | --- | --- | --- |
| Papel, envases, vidrio, orgánica y resto | `300276-0-contenedor-papel-carton-todos` | CSV UTF-8 con BOM, `;`, coma decimal | Anual (16-10-2026) | 44.245 filas, una por unidad; 14.335 ubicaciones (`Código Situado`) |
| Ropa | `204410-0-contenedores-ropa` | CSV UTF-8 con BOM, `;`, punto decimal (coma hasta el 2026-12-04), campos multilínea | Trimestral (04-12-2026) | 570 |
| Vidrio con publicidad | `300232-0-contenedores-vidrio-publicidad` | CSV UTF-8 con BOM, `;`, punto decimal | Mensual (30-09-2026) | 190 |
| Aceite | `300196-0-contenedor-aceitevegetal-usado` | CSV **ISO-8859-1** (la cabecera HTTP dice UTF-8), `;`, coma decimal | Trimestral (06-10-2026) | 122 |
| Pilas en mupis | `300384-0-mupi-pilas` | CSV UTF-8 con BOM, `;`, punto decimal | Mensual (30-09-2026) | 400 |
| Pilas en marquesinas | `900003-0-contenedores-pilas-marquesinas` | Solo XLSX, alojado por la EMT; el pipeline lee una copia en CSV (`data/900003/`) | Anual; el fichero es de 29-10-2024 | 1.492 filas, 1.491 paradas |
| Puntos limpios fijos | `200284-0-puntos-limpios-fijos` | CSV ISO-8859-1, `;` (también JSON) | Diaria (26-11-2026) | 16 |
| Puntos limpios móviles | `300101-0-puntos-limpios-moviles` | CSV UTF-8 con BOM, `;`; latitud y longitud con coma o punto según la fila; día, turno y horas en columnas | Anual (29-07-2026) | 351 paradas |
| Puntos limpios móviles 24 h | `900026-0-puntos-limpios-residuos` | CSV UTF-8 con BOM, `;` | Trimestral (30-07-2026) | 42 |
| Puntos limpios de proximidad | `300198-0-puntos-proximidad` | CSV UTF-8 con BOM, `;` (recurso `300198-1-…-csv`; el `-0` es XLSX); punto decimal en latitud y longitud y coma en UTM; horario en texto libre | Trimestral (13-06-2026) | 95 |
| Tabla de residuos | `300199-0-tipo-residuo` | CSV UTF-8 con BOM, `;`; una columna por destino y una lista de residuos en texto libre en cada celda | Anual (16-02-2026) | 51 × 19 |

Todos traen latitud y longitud WGS84 además de UTM. Lo que obliga al
pipeline:

- **URL de descarga estable**: `https://datos.madrid.es/dataset/<id>/resource/<recurso>/download`.
  Las URLs con el nombre del fichero cambian en cada actualización (llevan
  la fecha).
- **Codificación declarada por fuente y comprobada**: si un fichero que se
  declara UTF-8 no decodifica limpio, la ejecución falla en lugar de
  publicar texto roto. En windows-1252 todo byte decodifica, así que la
  comprobación es la contraria: un fichero declarado windows-1252 que
  decodifica como UTF-8 con caracteres no ASCII falla (300196 y 200284).
- **Decimales por columna**: coma, punto o, si la columna mezcla los dos
  entre filas (`300101`) o ha cambiado de una versión a otra (`204410`,
  el 2026-12-04), cualquiera de los dos (`either`). Los espacios
  alrededor del número se ignoran (dos filas de `300198`).
- **Una fila por unidad**: en `300276`, 16.619 filas repiten tipo y
  coordenadas (hasta 7 contenedores iguales en el mismo sitio). El pipeline
  agrupa por `Código Situado` y tipo en un solo lugar con el número de
  unidades; `Orden` es el número de fila y no sirve de id.
- **Detección de cambios** con el hash del contenido. La fecha de la
  fuente sale de `Last-Modified` de la descarga o de `last_modified` en
  `resource_show` (API de CKAN); el `metadata_modified` del paquete no es
  fiable.
- **Ids sin id en la fuente** (ropa, aceite y puntos limpios móviles, 24 h
  y de proximidad): `<fuente>:<dirección normalizada>:<categoría>`, con la
  dirección sin tildes, mayúsculas, signos ni espacios de más. Las filas con
  la misma dirección son un solo lugar, situado por la fila de menor
  latitud y longitud. En 900026 se usa la dirección ampliada: la corta se
  repite en dos paradas a 1 km.
- **Marquesinas**: el dato no cambia desde 2024 y solo existe en XLSX.
  Decidido: se guarda en el repo del pipeline una copia convertida a CSV
  (`data/900003/`, con su origen en el README) y se revisa una vez al año,
  en lugar de añadir una dependencia de XLSX ni el host de la EMT a
  `ALLOWED_HOSTS`. La fuente se declara con `defineBundledSource`. Si la
  EMT o el portal vuelven a publicar, se pasa a descarga.
- **Las fechas declaradas no se cumplen** (vidrio "mensual" con fichero de
  septiembre): el objetivo 2 mide el retraso de Ecomad respecto al portal,
  no la frescura del portal.
- **El portal no bloquea los runners de GitHub**: comprobado en la 1.2 con
  `probe-sources.yml` (HTTP 200, el mismo fichero que en local).


## Por qué un repo aparte

**Decidido (Ignacio, 2026-11-27).** El pipeline podría vivir dentro del repo
de la app; se separa por tres motivos:

- **Ciclo propio.** Un workflow programado (`schedule`) y GitHub Pages
  funcionan desde la rama por defecto del repo. Aquí esa rama es la del
  pipeline, así que el cron, los arreglos de una fuente y la publicación
  van a su ritmo, sin pasar por el ciclo de versiones de la app ni lanzar
  sus builds.
- **Coste cero (objetivo 3).** En un repo público, Actions y Pages son
  gratuitos sin depender de ningún plan de pago. Los datos son públicos,
  así que el repo también puede serlo.
- **Aislamiento.** Este repo no tiene secretos ni los necesita; los
  secretos de firma y publicación de la app quedan en otro repo, lejos de
  un workflow que descarga datos de terceros.

El precio es que los contratos se comparten copiándolos (arriba, "Relación
con la app"), y que añadir una capa son dos PR: fuente y mapeo aquí, ficha
en la app. La app vigila la copia con un test del dataset que incluye: si
el pipeline publica algo que no entiende, su CI falla.

## Dónde se publican los ficheros (1.5)

Volumen estimado: unos 48.000 registros de origen, unos 38.200 lugares tras
agrupar (34.901 de `300276`, uno por `Código Situado` y tipo). Con los datos
inventados de la 1.0, sumando las bases por categoría: 6,6 MB en SQLite sin
comprimir y 1,6 MB con gzip.
Cada categoría cambia como mucho una vez al día; el manifiesto se consulta
al abrir la app.

| | GitHub Pages | GitHub Releases | Cloudflare Pages / R2 | jsDelivr |
| --- | --- | --- | --- | --- |
| Coste | 0 € en repo público | 0 € | 0 € en el plan gratuito; con R2, `r2.dev` no es para producción y exige dominio propio (de pago) | 0 € |
| Límites | 1 GB de sitio, 100 GB/mes de tráfico (límite blando), 10 despliegues/h | Sin CDN propio: redirige a otro host de GitHub | Pages: 20.000 ficheros, 25 MiB por fichero; R2: 10 GB y cuota mensual de operaciones | Solo repos públicos o npm; ficheros de hasta 20 MB; caché de ramas de hasta 7 días |
| Caché | `max-age=600` fijo, ETag; gzip para `.json` y también para `.db` (medido el 2026-12-04) | Sin control | Cabeceras propias (`_headers`) | Purga limitada |
| Cuenta y secretos | Ninguno nuevo (`pages: write` + `id-token: write`) | Ninguno nuevo | Cuenta de Cloudflare y un token como secreto | Ninguno |
| Privacidad | GitHub ve IP y hora de cada descarga | Igual | Cloudflare ve IP y hora | jsDelivr y sus CDN ven IP y hora |

**Decidido (Ignacio, 2026-11-27): GitHub Pages del repo `ecomad-data`, sin dominio propio.** Cabe de sobra, no
añade cuentas ni secretos y la caché de 10 minutos encaja con datos que
cambian como mucho a diario. El manifiesto y la guía de residuos usan la
extensión `.json` (no `.geojson`) para que Pages los comprima. Las bases
`.db` se publican sin comprimir (**decidido por Ignacio el 2026-12-04**,
aunque Pages no las comprimiera); la medición de abajo muestra que Pages
también las sirve con gzip.

URL del manifiesto: `https://ignacio68.github.io/ecomad-data/v1/manifest.json`
(`PAGES_BASE_URL` en `src/constants/site.ts`). Con los datos reales del
2026-12-04 (montado en local con `bun site`), las ocho bases suman 5,6 MB y
el manifiesto, 2,4 KB. En el peor caso, con todas las categorías cambiando
en cada ejecución, 7 días de ficheros son 14 versiones: unos 80 MB, lejos
de 1 GB. `bun site` falla sin publicar si el sitio pasa de 1 GB
(`SITE_MAX_BYTES`).

**Medición de Pages** (primera publicación real, 2026-12-04, ejecución
47324705112; `curl -H 'Accept-Encoding: gzip' <URL>`):

- Manifiesto: `application/json`, `Content-Encoding: gzip`,
  `Cache-Control: max-age=600` y ETag; 881 bytes transferidos.
- Bases: `application/octet-stream`, y **Pages también las comprime con
  gzip** cuando el cliente lo pide. Vidrio: 1.073.152 bytes, 297.798
  transferidos; descomprimida, su SHA-256 es el del nombre. Sin
  `Accept-Encoding` llega entera. Las nueve bases (ropa ya publicada) suman
  5.758.976 bytes y 1.554.437 con gzip (27 %). Publicarlas sin comprimir no
  cuesta tráfico si el cliente pide gzip; `bytes` y `sha256` son siempre
  los del fichero descomprimido. Que la descarga de la app pida gzip y lo
  descomprima en iOS y en Android se comprueba en la sincronización.
- El job `keepalive` reactiva el workflow con el `GITHUB_TOKEN` (en verde
  en la misma ejecución).

La URL base va en la configuración
de la app, no en su código: si se pasa a Cloudflare Pages, cambia una URL. Un
dominio propio haría el cambio invisible para las apps instaladas, pero
cuesta dinero al año (objetivo 3): por ahora no.

Descartados: Releases no es un CDN ni da control de caché, y jsDelivr sirve
los datos desde commits del repo, con una caché que no se controla.

## Contratos

Con Zod, en `contracts/`, con sus tests (`bun test`). Son la fuente: la app
solo guarda una copia (arriba). Publicar además su JSON Schema
(`z.toJSONSchema`) para documentación queda pendiente: no entró en los
criterios de la 1.5. Los valores por defecto de la configuración remota son
de la app.

**Lugar** (modelo unificado): un `Feature` de GeoJSON. Como se publica en
SQLite (formato elegido en la 1.0 midiendo en un móvil de gama baja), el
contrato define también la fila de `places` (abajo)
y cómo se pasa de un `Feature` a esa fila y al revés. La app valida esa fila
con Zod.

```ts
// contracts/validators/placeValidators.ts (esbozo)
const placeSchema = z.object({
  type: z.literal('Feature'),
  id: z.string(),            // `${fuente}:${idEnLaFuente}`; en 300276, Código Situado + categoría
  geometry: geometrySchema,  // Point | LineString | Polygon | Multi*; la v1 solo publica Point
  properties: z.object({
    layer: z.string(),       // 'recycling' en la v1
    category: z.string(),    // 'paper' | 'packaging' | 'glass' | 'organic' | 'rest' | 'clothing' | 'oil' | 'battery' | 'clean_point' …
    name: z.string().nullable(),
    address: z.string().nullable(),
    districtCode: z.string().nullable(),
    neighborhoodCode: z.string().nullable(),
    source: z.string(),      // id de la fuente en el pipeline
    attributes: z.record(z.string(), attributeValueSchema), // propios de la capa: unidades, carga, horario…
  }),
})
```

Cada capa declara su esquema de `attributes` (por ejemplo `units` y
`loadType` en los contenedores, horario en los puntos limpios móviles) y su
ficha en la app; hasta entonces (1.1) `attributes` es un registro genérico
de valores simples (texto, número o booleano) con tope de entradas y de
longitud. Coordenadas siempre WGS84 `[lng, lat]`, dentro del recuadro del municipio con margen (lng
-3,95 a -3,45; lat 40,25 a 40,70; la calidad del pipeline usa el polígono
real). `layer` y `category` son texto con formato fijo
(`^[a-z][a-z0-9_]*$`), no un enum cerrado, y el id empieza por la fuente
(`<source>:…`): la fila de `places` no guarda la fuente y se saca del id.
En la fila, un punto va solo en `lng` y `lat` (`geometry` nulo); el resto
de geometrías guardan en `lng` y `lat` el centro de su recuadro, y el
índice `(category, lat, lng)` solo ve ese centro: una línea o un polígono
que cruza la pantalla con el centro fuera no saldría en la consulta. Se
revisa (por ejemplo, con columnas de recuadro) en la feature que publique
la primera geometría que no sea un punto. Una geometría tiene como mucho
4000 posiciones, para que todo lugar válido quepa en una fila válida. Si
una fuente no trae id, el pipeline lo deriva de
campos estables (dirección y categoría), nunca del número de fila; la
unicidad de los ids es una regla de calidad.

**Atributos de los lugares de la 1.3**: ropa, vidrio con publicidad,
aceite y pilas (204410, 300232, 300196, 300384 y 900003) llevan `units`,
el número de filas de la fuente agrupadas en el lugar, como en 300276. Los
puntos limpios llevan:

| Atributo | Valor |
| --- | --- |
| `kind` | `fixed` (200284), `mobile` (300101), `mobile_24h` (900026) o `proximity` (300198) |
| `openingHours` | Horario con la sintaxis `opening_hours` de OpenStreetMap. Fijos: regla fija sobre su texto (`Mo-Sa 08:00-20:00; Su,PH 09:00-14:00; Dec 24,Dec 31 09:00-14:00; Dec 25,Jan 01,Jan 06 off`). Móviles: un día y una franja por parada (`Mo 07:45-09:45`), todas las paradas de una dirección juntas. Móviles 24 h: el día entero (`We 00:00-24:00`). Proximidad: tabla revisada a mano en `src/sources/proximityCleanPoints300198.ts`, del texto exacto con los espacios normalizados a su horario |
| `scheduleText` | Texto original del horario, recortado, cuando la fuente lo trae (fijos y proximidad) |

Si el texto no está en la tabla o no encaja con la regla, o la parada
trae un día o una hora que no se entienden, el lugar se publica sin
`openingHours` (los atributos no admiten nulos: la clave falta) y el resumen
de la ejecución lo avisa en "Warnings". Qué días son festivos (`PH`) lo
decide la app.

**Un fichero por categoría** (papel, vidrio, puntos limpios…), no uno por
capa: que cambien 190 contenedores de vidrio no obliga a descargar y
reescribir los demás.

**Manifiesto** (`v1/manifest.json`, el único fichero que cambia de
contenido en la misma URL; lleva dentro la configuración remota para que
nunca lleguen desparejados):

```json
{
  "schemaVersion": 1,
  "generatedAt": "2026-12-01T05:12:00Z",
  "datasets": [
    {
      "layer": "recycling",
      "category": "glass",
      "path": "v1/glass.3f9a….db",
      "sha256": "3f9a…",
      "bytes": 412345,
      "count": 7850,
      "sourceModifiedAt": "2026-11-28T00:00:00Z"
    }
  ],
  "wasteGuide": { "path": "v1/waste-guide.9c1e….json", "sha256": "…", "bytes": 48210 },
  "config": {
    "disabledLayers": [],
    "notices": [],
    "minAppVersion": { "ios": "1.2.0", "android": "1.2.0" },
    "endOfLife": false
  }
}
```

`wasteGuide` es opcional hasta que la 1.16 publique la tabla de residuos
(decisión de Ignacio, 2026-12-04); `datasets` es la lista de categorías
publicadas, en orden por categoría. `sourceModifiedAt` es la fecha más
reciente de las fuentes de la categoría; si ninguna la da (copia incluida
en el repo o fichero local), la de la ejecución.

Los ficheros de datos llevan el hash en el nombre: son inmutables y la app
verifica lo que descarga. La serialización es determinista (filas en orden
por id, sin fechas dentro y la base reconstruida con `VACUUM`), así que un día sin cambios produce el
mismo hash y nadie vuelve a descargar. `generatedAt` se renueva en cada ejecución correcta.

Comprobado en la 1.2: el mismo contenido, también en otro orden, da los
mismos bytes en la misma plataforma. **Entre plataformas no**: las bases
del runner (Linux) y las de macOS tienen el mismo tamaño y número de
lugares, pero otro hash (probablemente por la versión de SQLite de Bun en
cada una). Los hashes publicados salen siempre del runner: no se comparan
con los generados en local, y un cambio de Bun o de SQLite en el runner
puede cambiar todos los hashes una vez (una descarga completa en las
apps).

**Esquemas futuros** (objetivo 7):

- La app valida primero el sobre (`schemaVersion` como número) y solo
  después el esquema de su versión: un manifiesto futuro se reconoce como
  futuro, no como roto.
- Cambio compatible (un campo opcional, una categoría o capa nueva): mismo
  `schemaVersion`. Los esquemas de la app no son `strict`, y la app ignora
  las capas y categorías que no conoce: ni las descarga ni las valida.
- Cambio incompatible: el pipeline publica `v2/` en paralelo y mantiene
  `v1/` mientras haya versiones de la app que lo lean (se decide con las
  estadísticas de las tiendas). Para retirar `v1/`, su último manifiesto
  lleva `config.endOfLife: true` y un aviso de actualizar; la app conserva
  sus datos y muestra el estado "datos antiguos".

**Configuración remota** (`config` dentro del manifiesto, versionada en
`config/remote.json` y validada con `remoteConfigSchema` antes de nada: si
no valida, no se publica nada): capas
desactivadas, avisos (un texto por idioma de la app, `{ es, en }`; nivel
`info`, `warning` o `critical` y fecha de caducidad; sin enlaces: el
contrato rechaza `esquema://`, `www.`, `mailto:`, `tel:` y `javascript:`,
no un dominio suelto, así que la pantalla que los pinte los muestra como
texto plano) y
versión mínima de la app por plataforma. Se publica aunque fallen los datos
(abajo), para poder avisar o desactivar una capa justo entonces. Si no
llega o no valida, la app usa la última válida y, si no hay ninguna, los
valores por defecto incluidos en la app.

**Tabla de residuos** (búsqueda por residuo, objetivo 6): `wasteGuide` en el
manifiesto (`v1/waste-guide.<sha256>.json`, un objeto `{ items: [...] }`),
con residuo, sinónimos y destinos (categoría de contenedor o punto
limpio). Sale del dataset `300199-0-tipo-residuo`, al que el pipeline
da la vuelta (de destino → lista de residuos a residuo → destinos) y
normaliza. Esa tabla no recoge objetos cotidianos como "sartén": se
completa con una lista propia de sinónimos y objetos en `ecomad-data`,
revisada a mano, que el pipeline une a la oficial.

## Pasos del pipeline

Cada fuente es una declaración (`src/sources/`): URL, formato,
codificación, separador, esquema Zod de la fila cruda y función de mapeo a
lugar. Pasos de cada ejecución:

1. **Descargar** cada fuente y leer su fecha de modificación (metadatos del
   portal o `Last-Modified`). Descargar también el manifiesto publicado,
   que es la referencia de la comparación.
2. **Parsear**: CSV con la codificación declarada y comprobada, campos
   multilínea entre comillas y coma o punto decimal según la columna.
3. **Mapear** cada fila a lugar y agrupar las unidades de una misma
   ubicación. Coordenadas: latitud y longitud de la fuente; si faltan,
   conversión desde UTM ETRS89 (EPSG:25830) con `proj4`.
4. **Validar** con Zod. Las filas que no validan se descartan y se cuentan;
   si se descarta más de un 2 % de una fuente, esa fuente falla.
5. **Calidad** (objetivo 7), **por fuente y categoría**, no por capa (si no,
   perder los 16 puntos limpios fijos pasaría desapercibido entre miles de
   contenedores). Desde la 1.4:
   - **Textos**: en nombre y dirección, las comillas escapadas dos veces
     (`""CANTINFLAS""` en 300276) quedan en una y los espacios sobrantes,
     también los no separables (U+00A0), en uno; una coma queda sin
     espacio delante y con uno detrás (`PASEO ACACIAS ,22` →
     `PASEO ACACIAS, 22`, `CALLE BARQUILLO,17` → `CALLE BARQUILLO, 17`); un
     texto vacío queda nulo
     (`cleanText`, `src/places.ts`). No cambia los ids, que salen de
     `addressKey`.
   - **Término municipal**, por fuente: un lugar fuera del polígono real de
     Madrid (dataset 300498, copia en `data/300498/` con su README) se
     descarta y sus filas cuentan para el tope del 2 % de su fuente
     (columna "Outside Madrid" del resumen). Un punto en el borde está
     dentro. Comprobado el 2026-12-03: los 38.172 lugares reales caen
     dentro.
   - **Filas lejanas**, por fuente: si las filas agrupadas en un lugar están
     a más de 100 m entre sí, el resumen avisa en "Warnings"
     (ignacio68/ecomad-data#5). No descarta ni falla.
   - **Ids repetidos**, por categoría: un id repetido es un fallo de mapeo y
     la categoría falla.
   - **Duplicados exactos**, por categoría: lugares de la misma fuente con
     la misma categoría, coordenadas y dirección e id distinto quedan en
     uno, el de id menor (orden por unidades de código). No es un error ni
     un descarte (puede haber varios contenedores iguales en el mismo
     sitio): el resumen solo da el recuento ("Exact duplicates"). Entre
     fuentes de la misma categoría no se buscan (decidido en la 1.5): dos
     fuentes son dos servicios (el vidrio con publicidad de 300232 no es el
     contenedor de 300276; las pilas de un mupi y de una marquesina, o dos
     tipos de punto limpio con horarios distintos, tampoco), así que se
     quedan los dos y salen en "Category warnings" como coordenadas
     repetidas. Comprobado el 2026-12-04 con los datos reales: los dos
     duplicados exactos (vidrio y papel en CALLE ROCIO JURADO, 61) son de
     300276 y no hay ninguno entre fuentes.
   - **Coordenadas repetidas**, por categoría: lugares distintos con las
     mismas coordenadas salen en "Category warnings". No descartan ni
     fallan.
   - **Caída máxima del 20 %**, por categoría, frente a una referencia con
     el formato del manifiesto (`datasets[].count`), que se pasa con
     `--reference <manifest.json>` y se valida con `parseManifest`. Sin
     referencia, o sin la categoría en ella, es la primera publicación y no
     se compara (`none`). Una caída legítima se acepta con
     `--accept-drop <categoría>` (una vez por categoría; tiene que estar en
     la referencia) y el resumen la marca `accepted`. Una categoría sin
     lugares (por ejemplo, una de la referencia que no sale en esta
     ejecución) falla siempre, también con `--accept-drop`. Desde la 1.5 la referencia es el
     manifiesto publicado y la aceptación, una entrada del workflow lanzado
     a mano (paso 6).

   - **Fuente fallida**, por categoría (desde la 1.5): cada fuente declara
     sus categorías (`categories`); si falla, esas categorías fallan
     ("Failed sources: …"), aunque tengan lugares de otras fuentes, para no
     publicar una categoría a la que le falta una fuente (sin los 16 puntos
     limpios fijos, por ejemplo).

   Una categoría que falla no genera su base; el resumen ("Quality by
   category") dice qué regla y con qué cifras, la ejecución termina con
   salida distinta de 0 y las demás categorías se generan igual. Al
   publicar, conserva su entrada anterior (paso 6).
6. **Publicar** con `actions/deploy-pages`, que sustituye el sitio entero.
   `bun site` (`src/site.ts`) monta en una carpeta:
   - El **manifiesto nuevo**, validado con `manifestV1Schema`. Una
     categoría que falla (calidad o fuente fallida) conserva su entrada
     anterior y su fichero; sin entrada anterior, no sale. La configuración
     y las categorías correctas se publican igual.
   - Solo las bases de **esta ejecución**: el pipeline escribe en una
     carpeta temporal nueva y solo se copian las bases que acaba de
     escribir, así que una base de otra ejecución (en `out/` o donde sea)
     nunca se publica.
   - Los **ficheros de manifiestos anteriores** que salieron del manifiesto
     hace menos de 7 días, para que una app que leyó un manifiesto anterior
     no reciba un 404. Se bajan del sitio publicado y se comprueba que su
     contenido da el hash de su nombre.
   - **`v1/files.json`**, el índice de los ficheros del sitio con
     `lastListedAt`: la última vez que estaban en el manifiesto vivo. Así se
     sabe la antigüedad de cada fichero (Pages no lista ni da fechas). Los
     ficheros del manifiesto que se sustituye y los del nuevo quedan con la
     fecha de esta ejecución, porque estaban vivos hasta ahora aunque el
     manifiesto tenga días; los demás conservan la suya. Se publica lo que
     tiene menos de 7 días. La app no lo lee: no es un contrato.

   El manifiesto publicado se baja de Pages (solo HTTPS a
   `ignacio68.github.io`, timeout y tope de 1 MiB) y es la referencia de
   la caída (`--reference` del paso 5) y de las aceptaciones
   (`--accept-drop`). Si no existe (404), es la primera publicación y no
   hay referencia; si existe y no valida, o es de un esquema más nuevo, o
   falla la descarga, la ejecución falla sin publicar. Lo mismo si falta o
   no cuadra un fichero que el manifiesto nuevo conserva, o si el sitio
   pasa de 1 GB. Un fichero antiguo que no se puede conservar solo sale en
   los errores (y la ejecución termina en error), sin parar la publicación.
7. **Informar**: resumen del job (registros por fuente, descartes,
   diferencias con la publicación anterior y qué versión de cada categoría
   se publica). El texto que viene de los CSV y de las cabeceras se escapa y
   se corta a 300 caracteres (`escapeText`) antes de escribirlo en el
   resumen o en un issue.

Si algo falla, la Action termina en error (GitHub avisa por correo) y abre
o actualiza un issue con la etiqueta `datos`, aunque haya publicado la
configuración y las categorías correctas.

**Frescura** (objetivo 2): cron dos veces al día (el de GitHub es de mejor
esfuerzo y puede saltarse ejecuciones) y una comprobación diaria que falla
si el `generatedAt` publicado tiene más de 36 h. Esa comprobación no vive
en este repo sino en uno privado, al que no se aplica la regla de los 60
días (decisión de Ignacio, 2026-12-04). GitHub desactiva un workflow
programado tras 60 días sin actividad en un repo público: el de datos se
vuelve a activar por API en cada ejecución (job `keepalive`).

Workflow `.github/workflows/publish-data.yml`, con `schedule` y
`workflow_dispatch` (entrada `accept_drop`: categorías separadas por
espacios, cada una un `--accept-drop`), nunca en PR; concurrencia que
impide dos ejecuciones a la vez; actions fijadas por SHA; sin secretos;
dependencias instaladas con `--ignore-scripts`. Los permisos van por job,
cada uno con lo mínimo: `build` (pipeline y sitio) `contents: read`;
`deploy` `pages: write` e `id-token: write`; `report` (issue) `issues:
write`; `keepalive` `actions: write`. Si falla una fuente, una categoría o
la publicación, el job falla (GitHub avisa por correo) y `report` abre un
issue con la etiqueta `datos` o comenta en el que ya está abierto. Tests con ficheros de referencia reales recortados y con
copias rotas a propósito (codificación, columnas cambiadas, coordenadas
fuera, ids repetidos, caída del 30 % en una categoría).
