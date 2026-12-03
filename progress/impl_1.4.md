# Implementación 1.4: reglas de calidad

Rama `feature/1.4-quality_rules`, desde `main`. Implementer (Opus), 2026-12-03.

## Cambio de criterio durante la feature

- **Criterio 3 (duplicados exactos)**, cambiado el 2026-12-03 (commit
  58197e8, de la sesión principal): los duplicados exactos no son
  descartes. Se deja un solo lugar con regla determinista, los sobrantes no
  cuentan para el tope del 2 % y el resumen solo da el recuento. Decisión de
  Ignacio: puede haber varios contenedores iguales en el mismo sitio. El
  código ya se escribió así (los duplicados se cuentan por categoría, fuera
  de `buildPlaces` y del tope).

## Ficheros

**Creados**

- `data/300498/termino-municipal.geojson` y `data/300498/README.md`:
  término municipal (origen, fecha, sha256, conversión, atribución).
- `src/boundary.ts` (`isInsidePolygon`, `isInsideMadrid`) y
  `src/constants/boundary.ts`, con `src/boundary.test.ts`.
- `src/quality.ts` (`maxDistanceM`, `checkCategories`),
  `src/constants/quality.ts`, `src/types/quality.ts`, con
  `src/quality.test.ts`.
- `src/reference.ts` (`referenceCounts`), con `src/reference.test.ts`.
- `src/places.test.ts` (`cleanText` con los casos reales).
- `fixtures/300276/broken-outside.csv`, `broken-duplicates.csv` y
  `reference-manifest.json`.

**Modificados**

- `src/buildPlaces.ts`: limpia nombre y dirección, descarta los lugares
  fuera del término (`outsideRows`, cuenta para el 2 %) y avisa de filas
  agrupadas a más de 100 m. El mensaje del 2 % añade el desglose al final.
- `src/types/source.ts`, `src/types/cleanPoints.ts`, `src/cleanPoints.ts`
  y las diez fuentes: `rowCount` pasa a `rowPositions` (posición de cada
  fila del grupo; su número es el antiguo `rowCount`).
- `src/places.ts`: `cleanText`.
- `src/pipeline.ts`: `checkCategories` tras las fuentes; solo se escriben
  las bases de las categorías sin error; `categories` en el resultado;
  `failed` también por categoría. Parámetro opcional `options` (referencia
  y categorías aceptadas).
- `src/cli.ts`: `--reference <manifest.json>` y `--accept-drop
  <categoría>` (repetible; falla si la categoría no está en la
  referencia).
- `src/summary.ts`: columna "Outside Madrid" en "Sources", tabla
  "Quality by category" y sección "Category warnings", todo con `cell`
  (escapado).
- `src/types/pipeline.ts`: `outsideRows`, `categories`.
- Tests: `buildPlaces`, `cleanPoints`, `pipeline`, `sourcesReference`
  (aviso de Albufera 250 en el recorte de 204410), `summary` y los de las
  fuentes (`rowPositions`; las pruebas de orden comparan los lugares, porque
  `rowPositions` sigue el orden de entrada).
- Docs: `docs/architecture.md` (estado, estructura y paso 5), `README.md`,
  `fixtures/300276/README.md`, skill `add-source` (`rowPositions`,
  limpieza de textos).

**Borrados**: ninguno.

Sin dependencias nuevas. Sin cambios en `contracts/`: no hace falta PR en
la app.

## Criterios

1. **Por fuente y categoría.** Término municipal y filas lejanas, por fuente
   (`buildPlaces`); ids, duplicados, coordenadas repetidas y caída, por
   categoría (`checkCategories`). Una categoría con error no se escribe, el
   resumen dice regla y cifras y `failed` es `true` (salida 1 en la CLI).
   Tests: `src/quality.test.ts` ("fails a category with a repeated id and
   keeps the others"), `src/pipeline.test.ts` ("fails a category that
   drops 30 % and writes the others": cuatro bases escritas, sin
   `packaging`, y la fila del resumen con la cifra). Comprobado también con
   la CLI: `bun pipeline --file 300276=fixtures/300276/reference.csv
   --reference fixtures/300276/reference-manifest.json` sale con 1 y no
   escribe `packaging.db`. **Cómo se representa "categoría fallida"**: antes
   no existía (solo fuentes fallidas); ahora es `CategoryReport.error`. Una
   fuente fallida sigue como antes: no aporta lugares y las bases de su
   categoría se escriben con las demás fuentes (anotado para la 1.5).
2. **Término municipal.** `package_show` del dataset 300498 (User-Agent
   `ecomad-data-pipeline`): recursos KML (`-0`), ZIP histórico (`-1`) y ZIP
   con shapefile (`-2`), los tres en `geoportal.madrid.es`. Bajado el KML
   a una carpeta temporal y convertido con un script de un solo uso
   (`python3 -I`, `xml.etree` y `json`, rutas como argumento): un
   `Placemark`, una línea cerrada de 4.771 posiciones, sin huecos; 0
   diferencias entre los números del KML y los del GeoJSON; todas dentro
   de lng -4 a -3,4 y lat 40,2 a 40,7 (WGS84 `[lng, lat]`). Sin
   simplificar (185 KB). Los 38.172 lugares de la descarga real caen dentro
   (comprobado fuera del repo con otro punto en polígono en Python y dentro
   con la ejecución real: 0 en "Outside Madrid"). Ningún lugar real fuera.
   Función propia (`isInsidePolygon`, regla par-impar, el borde cuenta como
   dentro) con tests de dentro, fuera, a la altura de un vértice, borde,
   vértice, hueco y borde del hueco, y del polígono real (Sol, El Pardo,
   Pozuelo, Alcorcón, un vértice). Descarte y 2 %: `src/buildPlaces.test.ts`
   ("discards the places outside Madrid and counts their rows", "fails the
   source when the places outside Madrid pass 2 % of the rows").
3. **Ids y duplicados** [cambiado el 2026-12-03]. Id repetido →
   categoría fallida (`src/quality.test.ts`, `src/pipeline.test.ts` "fails
   every category when two sources give the same ids"). Duplicado exacto →
   queda el id menor, `duplicates` en el resumen, sin descarte
   (`src/quality.test.ts`: menor id, mismo resultado con la entrada al
   revés, otras categorías no cuentan; `src/pipeline.test.ts` "keeps one
   place of an exact duplicate, without a discard" con
   `broken-duplicates.csv`).
4. **Caída del 20 %.** `--reference` valida el manifiesto con
   `parseManifest` (`src/reference.test.ts`: válido, inválido, versión
   futura). Sin referencia o sin la categoría: `none`. Más de un 20 %
   falla; justo un 20 % pasa; una categoría de la referencia sin lugares
   cae un 100 %; `--accept-drop` la marca `accepted` en el resumen
   (`src/quality.test.ts` "against a reference" y `src/pipeline.test.ts`
   "accepts the drop of a category given on purpose"). La comparación es
   con los lugares que quedan tras quitar duplicados exactos.
5. **Avisos.** Filas de un lugar a más de 100 m (haversine, `maxDistanceM`):
   "Warnings" por fuente; lugares distintos con las mismas coordenadas:
   "Category warnings". Escapados con `cell`
   (`src/summary.test.ts` "lists the quality checks of each category",
   con `<x>`). Ninguno descarta ni falla.
6. **Limpieza de textos.** Casos buscados en la descarga real antes de
   escribir la regla (nombre y dirección de las diez fuentes): `""` en 28
   direcciones de 300276 (`MARIO MORENO ""CANTINFLAS""`); U+00A0 en 23
   direcciones y 6 nombres de 300198 y 1 dirección de 900003; espacios
   repetidos en 204410 (13), 300101 (6), 300196 (17), 300198 (1), 300384
   (14), 900003 (197) y 900026 (10). `cleanText`: `""` → `"`, cualquier
   tramo de espacios (`\s`, incluye U+00A0) → un espacio, recorte, vacío →
   nulo. Tests con esos textos reales (`src/places.test.ts`),
   `buildPlaces` ("cleans the name and the address") y punta a punta
   (`CS_194_016` publica `CALLE MARIO MORENO "CANTINFLAS", 42`). En la
   ejecución real cambian 314 textos y no queda ninguno con `""`, U+00A0 ni
   espacios dobles.
7. **Ficheros rotos.** `fixtures/300276/`: `broken-outside.csv` (descarte,
   1 fila, la fuente pasa), `broken-duplicates.csv` (un lugar, recuento 1,
   sin descarte) y `reference-manifest.json` (packaging 20 frente a 14:
   caída del 30 %, falla sin parámetro y pasa con `--accept-drop
   packaging`). **Ids repetidos: no hay fichero roto posible** con las
   fuentes de hoy: todas agrupan por la clave de su id (`groupBy`), así que
   un código repetido en el CSV se junta en un lugar en vez de repetir el
   id. El caso real de fallo de mapeo se prueba con la misma fuente
   registrada dos veces (`src/pipeline.test.ts`).
8. **Ejecución real** (2026-12-03, `bun pipeline`, salida 0, sin fallos de
   calidad). Abajo.
9. **Cierre**: pasada `pre-pr` abajo; `./init.sh` en verde; falta el
   veredicto del `reviewer`.

## Ejecución real

Diez fuentes `ok`, mismos ficheros (sha256) que en la 1.3.

| Fuente | Filas | Descartes (filas inválidas / lugar inválido / fuera del término) | Avisos |
| --- | --- | --- | --- |
| 300276 | 44.245 | 0 | 0 |
| 204410 | 570 | 0 | 1 (Albufera 250: 3 filas a 644 m) |
| 300232 | 190 | 1 (1 / 0 / 0) | 0 |
| 300196 | 122 | 0 | 0 |
| 300384 | 401 | 1 (1 / 0 / 0) | 0 |
| 900003 | 1.492 | 0 | 0 |
| 200284 | 16 | 0 | 0 |
| 300101 | 351 | 0 | 0 |
| 900026 | 42 | 0 | 0 |
| 300198 | 95 | 0 | 0 |

| Categoría | Lugares | Duplicados exactos | Coordenadas repetidas |
| --- | --- | --- | --- |
| battery | 1.891 | 0 | 0 |
| clean_point | 504 | 0 | 2 (300101 Doctor Esquerdo 94 / Julio Palacios 10; 300198 Esfinge 35 / Francisco Rioja 10) |
| clothing | 567 | 0 | 1 (204410 Melquíades Álvarez 8 / 9) |
| glass | 7.462 | 1 (`CS_166_242` = `CS_166_144`, Rocío Jurado 61) | 1 (`CS_084_029` / `CS_084_048`) |
| oil | 120 | 0 | 0 |
| organic | 6.695 | 0 | 0 |
| packaging | 6.872 | 0 | 0 |
| paper | 7.335 | 1 (`CS_166_242` = `CS_166_144`) | 1 (`CS_084_029` / `CS_084_048`) |
| rest | 6.724 | 0 | 0 |

Sin referencia (`none` en todas): la 1.5 la conectará con el manifiesto
publicado. Ids repetidos: 0. Fuera del término: 0.

## Pasada pre-PR

Revisión de código, seguridad y simplificación con un subagente sobre
`git diff main...HEAD`. Nada alto ni medio.

**Corregido**

- `src/reference.ts` lanzaba `SourceError`, que es para fuentes: ahora
  `Error`.
- La comprobación de `--accept-drop` pasa a `checkAcceptDrop`
  (`src/reference.ts`), con tests (categoría fuera de la referencia y sin
  referencia).
- El test de "Category warnings" escapa ahora `<x>|y`.

**No corregido (bajo, anotado)**

- `checkCategories` ordena por id con un comparador igual al de
  `writeDatabases.ts`, que vuelve a ordenar: se deja para que el resultado
  no dependa del orden de entrada (lo prueba un test).
- `placeToRow` se llama varias veces por lugar para sacar la posición, y
  `isOnSegment` recorre todas las aristas: unos 1,4 s en total frente a
  unos 20 s de ejecución. No compensa complicarlo.
- Una caída a 0 lugares aceptada con `--accept-drop` sale `accepted` y sin
  base: ver dudas.

Seguridad: todo lo que llega al resumen pasa por `cell`; `--reference` se
valida con `parseManifest` y el GeoJSON con Zod; sin SQL, dependencias ni
workflows nuevos; nada sensible en los fixtures.

`./init.sh` en verde (Biome, tsc, 443 tests, rutas de los docs).

## Decisiones

- El polígono se guarda en `data/300498/` (como la copia de 900003) y se
  lee al cargar el módulo, validado con Zod (Feature con Polygon).
- Un lugar se comprueba por su punto de anclaje (`placeToRow`): la v1 solo
  publica puntos.
- Duplicado exacto: misma categoría, misma geometría y dirección limpia
  (también entre fuentes de la misma categoría); queda el id menor por
  unidades de código.
- "Coordenadas idénticas" se mira tras quitar duplicados exactos, así que
  un duplicado no sale dos veces.
- `--accept-drop` de una categoría que no está en la referencia hace fallar
  la CLI antes de descargar (una errata no puede pasar en silencio).
- Una categoría que está en la referencia y no tiene lugares falla con una
  caída del 100 %.
- No se quitan los espacios antes de una coma (`CALLE TOLEDO ,134`, 300232
  y 300384): no son espacios repetidos y cambiaría la puntuación.

## Dudas para Ignacio

1. **Unidades de un duplicado exacto.** `CS_166_144` y `CS_166_242`
   (Rocío Jurado 61, vidrio y papel) tienen 1 unidad cada uno; queda uno y
   se publica `units: 1`, aunque en el sitio hay 2 contenedores. ¿Sumamos
   `units` al juntar duplicados?
2. **Base vieja en `out/`.** Una categoría que falla no se escribe, pero si
   `out/` tenía su base de una ejecución anterior, se queda (ya anotado
   para la 1.5 en `docs/security.md`). ¿Basta así hasta la 1.5?
3. **Espacio antes de coma** (`PASEO ACACIAS ,22`, 57 en 300384 y 2 en
   300232): ¿se limpia también?
4. **Caída aceptada a cero**: con `--accept-drop`, una categoría de la
   referencia sin ningún lugar sale `accepted` y no tiene base. ¿Se permite
   o se rechaza aceptar una caída del 100 %?
5. **Albufera 250** (#5): sigue siendo un lugar con 3 unidades; ahora solo
   avisa. ¿Se separa o se cierra #5 con el aviso?

---

# Ronda 2

Atiende `progress/review_1.4.md` y las decisiones de Ignacio del
2026-12-03 sobre las dudas de arriba. Los criterios 4, 6 y 7 se cambiaron
en el commit 49fe34f (sesión principal).

## Decisiones de Ignacio

1. Duplicado exacto: se publica uno, sin sumar `units` (como está).
2. Base vieja en `out/` si una categoría falla: se queda para la 1.5.
3. Espacio antes de una coma: se quita y queda uno después (criterio 6).
4. Una categoría sin lugares falla siempre, también con `--accept-drop` y
   con una referencia de 0 (criterio 4).
5. Albufera 250 y las coordenadas repetidas siguen como aviso; Ignacio los
   comprueba a mano (ignacio68/ecomad-data#7).
6. Criterio 7: los ids repetidos se prueban registrando la misma fuente dos
   veces (ya era así).

## Cambios

- `cleanText` (`src/places.ts`, `COMMA_WITH_SPACES` en
  `src/constants/quality.ts`): toda coma queda sin espacio delante y con
  uno detrás (`\s*,\s*` → `", "`), después de juntar espacios; una coma
  final queda sin espacio por el recorte. Tests con los casos reales
  (300384 `PASEO ACACIAS ,22`, `PASEO PONTONES  ,19` y `CALLE
  BARQUILLO,17`; 900003 `MARIA SEVILLA DIAGO , CALLE…` y `MONTES DE
  BARBANZA,CALLE Nº9`; 204410 `AVENIDA QUINTA, 15` sin cambios) y la coma
  final. La coma sin espacio detrás se añadió tras la duda de abajo
  (criterio 6 cambiado en b3c718d).
- `src/quality.ts`: una categoría sin lugares da `failed` siempre
  (`No places against <n> in the reference`, o `No places` sin
  referencia), también aceptada y con referencia 0. Tests nuevos.
- `src/boundary.ts`: el comentario de `isOnSegment` ya no habla de
  aritmética exacta; `boundaryRings` exige anillos cerrados (test).
- `src/cli.ts`: los errores de `--reference` y `--accept-drop` salen con
  su mensaje en stderr y salida 1, sin traza. Comprobado: JSON roto
  ("Failed to parse JSON"), fichero que no existe (ENOENT) y categoría que
  no está en la referencia.
- Docs: `docs/architecture.md` (paso 5) y `README.md`.

## Verificación

- `./init.sh` en verde: Biome, tsc, 452 tests y rutas de los docs.
- `bun pipeline` con descarga real, salida 0, sin fallos de calidad. Las
  mismas cifras que en la ronda 1 (descartes, avisos, duplicados y lugares
  por categoría). Mismos ids que en la ronda 1 en todas las bases
  (comparadas id por id). Frente a la ronda 1 cambian 584 lugares más (60
  por el espacio antes de la coma y 524 por la coma sin espacio detrás:
  345 de battery, 177 de glass y 2 de clean_point). No queda ningún nombre
  ni dirección con `""`, U+00A0, espacios dobles, espacio antes de una coma
  ni coma sin espacio detrás. En total, 882 lugares con nombre o dirección
  limpiados frente a lo que publica la fuente.

## Para la 1.5 (anotado, sin cambiar)

- **Tope de tamaño de `--reference`**: hoy se lee el fichero entero. En la
  1.5 la referencia será el manifiesto descargado, que pasará por los topes
  de `download`.
- **Clave del duplicado exacto entre fuentes**: solo mira categoría,
  posición y dirección, no nombre, atributos ni fuente. Hoy no afecta a
  nada, pero dos fuentes de una categoría (300384 y 900003 en battery, o
  dos tipos de punto limpio) en la misma posición y dirección quedarían en
  un lugar con solo el recuento como aviso.

## Dudas para Ignacio

- Resuelta: las comas sin espacio detrás (`CALLE BARQUILLO,17`) también lo
  llevan (decisión de Ignacio, criterio 6 cambiado en b3c718d). En los
  datos de hoy no hay ninguna coma decimal (`\d,\d`) en nombres ni
  direcciones.
