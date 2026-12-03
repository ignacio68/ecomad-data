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
| 1.3 en adelante | Resto de fuentes de la v1 (1.3), calidad (1.4), publicación en Pages, manifiesto y cron (1.5). Se siguen en `feature_list.json` y `progress/` de este repo |

## Estructura

```
contracts/          # Contratos Zod compartidos con la app (solo importan zod)
├── constants/      # Límites y patrones
├── types/          # Tipos escritos a mano
└── validators/     # Esquemas, con sus z.infer y funciones puras
src/
├── cli.ts          # bun pipeline
├── download.ts     # HTTPS con lista de hosts, timeout, tope y reintentos
├── parse.ts        # Decodificación estricta y CSV
├── buildPlaces.ts  # Esquema crudo → mapeo → contrato de lugar; descartes y umbral
├── writeDatabases.ts  # Una base SQLite por categoría, determinista
├── pipeline.ts     # Orquesta las fuentes y el informe
├── summary.ts      # Resumen en markdown, con el texto escapado
├── madridAreas.ts  # Códigos oficiales de distrito y barrio
├── sources/        # defineSource, una declaración por fuente y registry.ts
├── constants/      # Límites, patrones, URLs y tablas
└── types/          # Tipos escritos a mano
fixtures/<fuente>/  # Recortes reales y copias rotas a propósito
```

Dónde va cada cosa (constantes, tipos, tests): [conventions.md](conventions.md).

## Relación con la app

La app es un repo privado. Solo depende de este repo por dos vías:

- **Lo publicado** (desde la 1.5, en GitHub Pages): `v1/manifest.json`, una
  base SQLite por categoría (`v1/<categoría>.<sha256>.db`, con la tabla
  `places` de las filas de `placeRowSchema`) y la tabla de residuos
  (`v1/waste-guide.<sha256>.json`). La app descarga el manifiesto, baja lo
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
| Ropa | `204410-0-contenedores-ropa` | CSV UTF-8 con BOM, `;`, coma decimal, campos multilínea | Trimestral (18-11-2026) | 570 |
| Vidrio con publicidad | `300232-0-contenedores-vidrio-publicidad` | CSV UTF-8 con BOM, `;`, punto decimal | Mensual (30-09-2026) | 190 |
| Aceite | `300196-0-contenedor-aceitevegetal-usado` | CSV **ISO-8859-1** (la cabecera HTTP dice UTF-8), `;`, coma decimal | Trimestral (06-10-2026) | 122 |
| Pilas en mupis | `300384-0-mupi-pilas` | CSV UTF-8 con BOM, `;`, punto decimal | Mensual (30-09-2026) | 400 |
| Pilas en marquesinas | `900003-0-contenedores-pilas-marquesinas` | Solo XLSX, alojado por la EMT | Anual; el fichero es de 29-10-2024 | 1.492 |
| Puntos limpios fijos | `200284-0-puntos-limpios-fijos` | CSV ISO-8859-1, `;` (también JSON) | Diaria (26-11-2026) | 16 |
| Puntos limpios móviles | `300101-0-puntos-limpios-moviles` | CSV UTF-8 con BOM, `;`; día, turno y horas en columnas | Anual (29-07-2026) | 351 paradas |
| Puntos limpios móviles 24 h | `900026-0-puntos-limpios-residuos` | CSV UTF-8 con BOM, `;` | Trimestral (30-07-2026) | 42 |
| Puntos limpios de proximidad | `300198-0-puntos-proximidad` | CSV UTF-8 con BOM, `;`; punto y coma decimales mezclados; horario en texto libre | Trimestral (13-06-2026) | 95 |
| Tabla de residuos | `300199-0-tipo-residuo` | CSV UTF-8 con BOM, `;`; una columna por destino y una lista de residuos en texto libre en cada celda | Anual (16-02-2026) | 51 × 19 |

Todos traen latitud y longitud WGS84 además de UTM. Lo que obliga al
pipeline:

- **URL de descarga estable**: `https://datos.madrid.es/dataset/<id>/resource/<recurso>/download`.
  Las URLs con el nombre del fichero cambian en cada actualización (llevan
  la fecha).
- **Codificación declarada por fuente y comprobada**: si un fichero que se
  declara UTF-8 no decodifica limpio, la ejecución falla en lugar de
  publicar texto roto.
- **Una fila por unidad**: en `300276`, 16.619 filas repiten tipo y
  coordenadas (hasta 7 contenedores iguales en el mismo sitio). El pipeline
  agrupa por `Código Situado` y tipo en un solo lugar con el número de
  unidades; `Orden` es el número de fila y no sirve de id.
- **Detección de cambios** con el hash del contenido. La fecha de la
  fuente sale de `Last-Modified` de la descarga o de `last_modified` en
  `resource_show` (API de CKAN); el `metadata_modified` del paquete no es
  fiable.
- **Marquesinas**: el dato no cambia desde 2024 y solo existe en XLSX.
  Decidido: se guarda en el repo del pipeline una copia convertida a CSV y
  se revisa una vez al año, en lugar de añadir una dependencia de XLSX.
  Si la EMT vuelve a publicar, se pasa a descarga.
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
| Caché | `max-age=600` fijo, ETag; gzip para `.json` (comprobar en la 1.5 que lo aplica) | Sin control | Cabeceras propias (`_headers`) | Purga limitada |
| Cuenta y secretos | Ninguno nuevo (`pages: write` + `id-token: write`) | Ninguno nuevo | Cuenta de Cloudflare y un token como secreto | Ninguno |
| Privacidad | GitHub ve IP y hora de cada descarga | Igual | Cloudflare ve IP y hora | jsDelivr y sus CDN ven IP y hora |

**Decidido (Ignacio, 2026-11-27): GitHub Pages del repo `ecomad-data`, sin dominio propio.** Cabe de sobra, no
añade cuentas ni secretos y la caché de 10 minutos encaja con datos que
cambian como mucho a diario. El manifiesto y la guía de residuos usan la
extensión `.json` (no `.geojson`) para que Pages los comprima. Las bases
`.db` probablemente no se comprimen: vidrio pesa 1,27 MB sin gzip frente a
317 KB con gzip. La 1.5 lo comprueba y, si es así, decide si se publican
comprimidas y la app las descomprime. La URL base va en la configuración
de la app, no en su código: si se pasa a Cloudflare Pages, cambia una URL. Un
dominio propio haría el cambio invisible para las apps instaladas, pero
cuesta dinero al año (objetivo 3): por ahora no.

Descartados: Releases no es un CDN ni da control de caché, y jsDelivr sirve
los datos desde commits del repo, con una caché que no se controla.

## Contratos

Con Zod, en `contracts/`, con sus tests (`bun test`). Son la fuente: la app
solo guarda una copia (arriba). La 1.5 publica además su JSON Schema
(`z.toJSONSchema`) para documentación. Los valores por defecto de la
configuración remota son de la app.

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

**Configuración remota** (`config` dentro del manifiesto): capas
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
   contenedores):
   - coordenadas dentro del término municipal (polígono de Madrid incluido
     en el repo);
   - ids únicos y sin duplicados exactos (mismo id, o misma categoría,
     coordenadas y dirección);
   - ninguna categoría cae más de un 20 % respecto a la última publicación.
     La primera publicación no tiene referencia; una caída legítima se
     acepta lanzando el workflow a mano con una entrada que lo autoriza.
6. **Publicar** con `actions/deploy-pages`, que sustituye el sitio entero:
   el manifiesto nuevo, los ficheros que referencia y los de manifiestos
   anteriores con menos de 7 días (se obtienen del sitio publicado), para
   que una app que leyó un manifiesto anterior no reciba un 404. Una
   categoría que falla la calidad conserva en el manifiesto su entrada
   anterior; la configuración y las categorías correctas se publican igual.
7. **Informar**: resumen del job (registros por fuente, descartes,
   diferencias con la publicación anterior). El texto que viene de los CSV
   se escapa antes de escribirlo en el resumen o en un issue.

Si algo falla, la Action termina en error (GitHub avisa por correo) y abre
o actualiza un issue con la etiqueta `datos`, aunque haya publicado la
configuración y las categorías correctas.

**Frescura** (objetivo 2): cron dos veces al día (el de GitHub es de mejor
esfuerzo y puede saltarse ejecuciones) y una comprobación diaria que falla
si el `generatedAt` publicado tiene más de 36 h.

Workflow con `schedule` y `workflow_dispatch`, nunca en PR; actions fijadas
por SHA; permisos `contents: read`, `pages: write`, `id-token: write` e
`issues: write`; sin secretos. Dependencias instaladas con
`--ignore-scripts`. Tests con ficheros de referencia reales recortados y con
copias rotas a propósito (codificación, columnas cambiadas, coordenadas
fuera, ids repetidos, caída del 30 % en una categoría).
