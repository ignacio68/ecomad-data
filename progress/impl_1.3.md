# Implementación 1.3: resto de fuentes de la v1

Rama `feature/1.3-v1_sources`, desde `main`. Implementer (Opus), 2026-12-03.

## Ficheros

**Creados**

- Fuentes, cada una con su test junto a ella: `src/sources/clothing204410.ts`,
  `glass300232.ts`, `oil300196.ts`, `batteryMupis300384.ts`,
  `batteryShelters900003.ts`, `fixedCleanPoints200284.ts`,
  `mobileCleanPoints300101.ts`, `mobile24hCleanPoints900026.ts`,
  `proximityCleanPoints300198.ts`; `src/sources/defineSource.test.ts`.
- Módulos compartidos y sus tests: `src/places.ts` (lugar puntual de
  `recycling`, `textOrNull`), `src/grouping.ts` (`groupBy`, `firstBy`,
  `addressKey`, `keyedAddressSchema`), `src/openingHours.ts`
  (`normalizeSpaces`, `weekdayOf`, `weeklyOpeningHours`),
  `src/cleanPoints.ts` (`cleanPoint`); constantes en
  `src/constants/{places,openingHours,cleanPoints}.ts` y tipos en
  `src/types/{places,openingHours,cleanPoints}.ts`.
- Punta a punta de las nueve fuentes: `src/sourcesReference.test.ts`.
- `fixtures/<id>/` de las nueve fuentes: `reference.csv`,
  `broken-encoding.csv`, `broken-column.csv`, `broken-invalid-rows.csv` y
  `README.md`.
- `data/900003/marquesinas-pilas.csv` (copia convertida del XLSX) y
  `data/900003/README.md`.

**Modificados**

- `src/types/source.ts`, `src/sources/defineSource.ts`: separador
  `'either'`, `warning` en el lugar mapeado, `Source` como unión de
  `DownloadedSource` (`defineSource`) y `BundledSource`
  (`defineBundledSource`, con `bundledPath`).
- `src/parse.ts`, `src/constants/pipeline.ts`: patrón `either`, espacios
  alrededor de un decimal ignorados y fallo de una fuente windows-1252 que
  decodifica como UTF-8.
- `src/buildPlaces.ts`, `src/types/pipeline.ts`, `src/summary.ts`: lista
  `warnings` por fuente, columna "Warnings" y sección "## Warnings",
  escapada.
- `src/cli.ts`: lee la copia incluida de una fuente `bundled`.
- `src/madridAreas.ts`, `src/constants/madridAreas.ts`: espacios alrededor
  de guiones ignorados (`San Blas - Canillejas`), `districtCodeOfNumber` y
  `neighborhoodCodeOfNumber`.
- `src/sources/registry.ts`: las nueve fuentes.
- Tests: `src/parse.test.ts`, `src/buildPlaces.test.ts`,
  `src/summary.test.ts`, `src/madridAreas.test.ts`, `src/pipeline.test.ts`
  (campo `warnings`).
- Docs: `README.md`, `docs/architecture.md`, `docs/conventions.md`,
  `.claude/skills/add-source/SKILL.md`, `.gitattributes` (`data/**/*.csv
  -text`).

**Borrados**: ninguno. `containers300276.ts` no se toca.

Sin dependencias nuevas. Sin cambios en `contracts/`: no hace falta PR en
la app.

## Criterios

1. **Fuentes**: nueve fuentes declaradas (`defineSource`, salvo 900003 con
   `defineBundledSource`) y registradas en `SOURCES`. Cada fichero real se
   descargó fuera del repo el 2026-12-03 y se estudió con scripts de un
   solo uso (`python3 -I`, rutas como argumento): codificación, BOM,
   finales de línea, cabecera, valores distintos por columna, decimales,
   ids, filas repetidas y coordenadas. Lo encontrado está en los README de
   `fixtures/` y en "Decisiones".
2. **Categorías**: todas en `recycling`; `clothing`, `glass` (300232, sin
   atributo propio), `oil`, `battery` (300384 y 900003, sin distinguir) y
   `clean_point` con `kind` `fixed`, `mobile`, `mobile_24h` o `proximity`.
   Comprobado en el test de cada fuente ("maps a row to…", lugar
   completo con `toEqual`) y en `src/sourcesReference.test.ts` (categoría
   de cada base).
3. **Ids**: con id en la fuente, `<fuente>:<código>` (`CODIGO CONTENEDOR`,
   `CODIGO SOPORTE`, `Parada`, `PK`), con `regex` en el esquema crudo. Sin
   id (204410, 300196, 300101, 900026, 300198),
   `<fuente>:<addressKey(dirección)>:<categoría>`; ninguno sale del número
   de fila. Tests: "keeps…"/"maps…" de cada fuente, `addressKey` en
   `src/grouping.test.ts`, dirección sin letras ni dígitos rechazada.
4. **Codificación**: 300196 y 200284 `windows-1252`; tests que decodifican
   su `reference.csv` y encuentran `Chamartín`, `Vicálvaro`, `Tetuán`,
   `PEÑA GRANDE` y `Distrito de Vicálvaro`. El resto `utf-8` estricto.
   Además el parser falla una fuente windows-1252 que es UTF-8
   (`broken-encoding.csv` de las dos falla con ese mensaje).
5. **Decimales**: `decimalColumns` admite `'either'` (`src/parse.test.ts`,
   "with a column that takes either separator": coma, punto, entero, valor
   roto y columnas estrictas al lado). 300101 lo usa en latitud y
   longitud. **300198 no lo necesita**: en el fichero real latitud y
   longitud usan siempre punto y las UTM siempre coma; lo "mezclado" es
   entre columnas. Dos filas traen un espacio alrededor de la coordenada,
   que habrían descartado 2 de 95 filas (más del 2 %): el parser ignora esos
   espacios ("ignores spaces around a decimal").
6. **Horarios**: `openingHours` con la sintaxis de OpenStreetMap y
   `scheduleText` en fijos y proximidad. Fijos por regla fija
   (`fixedOpeningHours`: las dos variantes, espacios, cambio de horas,
   texto que no encaja); móviles desde día y horas (cada día, día
   desconocido, hora mal escrita, franja al revés, paradas juntadas);
   24 h desde el día (cada día, día desconocido); proximidad con
   `OPENING_HOURS_BY_TEXT` (textos con saltos de línea y U+00A0, texto
   desconocido, `constructor`, todos los textos del `reference.csv`).
   En todos, el lugar sin horario se publica sin la clave y con `warning`
   (tests "keeps a … without hours"), que el resumen lista
   (`src/summary.test.ts`, `src/buildPlaces.test.ts`). Los 83 valores
   distintos de `openingHours` de la ejecución real se validaron fuera del
   repo con `opening_hours` 3.16.0 de npm (en una carpeta temporal, nunca
   en el repo): todos se leen sin error; el único aviso es el genérico de
   "no se indica PH". Además, estados en fechas concretas (lunes normal,
   7-12-2026 festivo en Madrid, 24 y 25 de diciembre, agosto, julio, 15 de
   junio a 15 de septiembre) dan lo esperado.
7. **Marquesinas**: XLSX descargado de la EMT fuera del repo y convertido
   una vez con un script de la librería estándar de Python (`zipfile`,
   `xml.etree`, `python3 -I`). Copia en `data/900003/`, README con origen,
   fecha, `Last-Modified`, sha256 del XLSX y de la copia y revisión anual.
   La CLI la lee de disco (`origin: 'bundled'`); `ALLOWED_HOSTS` no cambia.
   Tests: `defineSource.test.ts` y `batteryShelters900003.test.ts`.
8. **Ficheros de referencia**: `fixtures/<id>/` de las nueve, con
   `reference.csv` real byte a byte (recortado por registros CSV, también
   multilínea, y comprobado que la concatenación de todos reproduce el
   original), tres copias rotas y README. Tests de cada fuente y de punta a
   punta (`src/sourcesReference.test.ts`: recuentos, filas válidas con
   `placeRowSchema` y en orden, mismos bytes con las filas al revés, cada
   copia rota falla con su mensaje).
9. **Ejecución real**: abajo.
10. **Documentación**: tabla de `README.md`; `docs/architecture.md`
    (Estado, Estructura, Fuentes de la v1, atributos de los puntos
    limpios); `docs/conventions.md` (`data/`); skill `add-source`
    (`'either'`, fuentes incluidas, ids por dirección, `warning`).
11. **Cierre**: skill `pre-pr` (abajo) y `./init.sh` en verde. Falta el
    veredicto del `reviewer`.

## Ejecución real

`bun pipeline --out <temporal> --summary <temporal>` con descarga real,
2026-12-03. Salida 0.

| Fuente | Filas leídas | Descartes | Avisos | Lugares |
| --- | --- | --- | --- | --- |
| 300276 | 44.245 | 0 | 0 | 34.901 |
| 204410 | 570 | 0 | 0 | 567 clothing |
| 300232 | 190 | 1 (0,5 %, sin coordenadas) | 0 | 189 glass |
| 300196 | 122 | 0 | 0 | 120 oil |
| 300384 | 401 | 1 (0,25 %, fila vacía) | 0 | 400 battery |
| 900003 | 1.492 | 0 | 0 | 1.491 battery |
| 200284 | 16 | 0 | 0 | 16 clean_point |
| 300101 | 351 | 0 | 0 | 351 clean_point |
| 900026 | 42 | 0 | 0 | 42 clean_point |
| 300198 | 95 | 0 | 0 | 95 clean_point |

Por categoría: battery 1.891, clean_point 504, clothing 567, glass 7.463
(7.274 de 300276 y 189 de 300232), oil 120, organic 6.695, packaging
6.872, paper 7.336, rest 6.724.

**Puntos limpios sin `openingHours`: ninguno** (0 de 504). Todos los
distritos se resuelven; barrio nulo en 2 fijos (Vicálvaro y Villaverde, sin
códigos y con nombres antiguos, `AMBROZ` y `SAN ANDRES`) y en todos los de
300101 y 300198, que no traen barrio.

## Decisiones

- **Lugares que comparten dirección**: un lugar por dirección, situado por
  la fila de menor latitud y longitud (como `Orden` en 300276), sin
  depender del orden de entrada. En 204410, `AVENIDA DE LA ALBUFERA 250`
  tiene 3 filas con 3 posiciones distintas (hasta ~500 m): queda un lugar.
  En 300196, `Avenida Real de Pinto, 108` son 3 filas iguales salvo `TIPO
  SITUADO`. Las fuentes con código también agrupan por código, para que un
  código repetido no rompa la clave primaria de la base.
- **900026 usa la dirección ampliada** para el id y la dirección: la corta
  (`Avenida del Camino de Santiago, 50` y `…,50`) es la misma para dos
  paradas a ~1,2 km, miércoles y viernes. Con la corta quedarían en un
  lugar con la posición de una sola.
- **Atributos**: `units` (filas agrupadas en el lugar) en ropa, vidrio con
  publicidad, aceite y pilas, como en 300276 (ronda 2, criterio 2 cambiado
  por Ignacio); `kind`, `openingHours` y `scheduleText` en los puntos
  limpios.
- **Nombre**: `NOMBRE` en 200284 y `CENTRO` en 300198; nulo en el resto.
  `NOMBRE` de 300232 y 300384 es la dirección y se usa como dirección.
- **Distrito y barrio por código** cuando la fuente los trae
  (`COD_DIST`, `CODIGO J.M.`, `COD_DISTRITO`, `COD_BARRIO`, `COD_DIS`); por
  nombre en 300196 (solo nombres) y 200284 (códigos vacíos en 2 filas; su
  `COD-BARRIO` es el número dentro del distrito y se combina con el
  distrito).
- **Coordenadas UTM** como texto: solo se usan latitud y longitud, así que
  no se declaran como decimales (una UTM rota no descarta la fila).
- **`scheduleText`**: el texto original recortado, con sus saltos de
  línea; la normalización de espacios solo se usa para buscar en la tabla.
- **"openingHours queda nulo"**: los atributos no admiten `null` en el
  contrato, así que la clave falta. Cambiarlo sería un cambio de contrato.
- **Copia de 900003**: UTF-8 sin BOM, `;`, CRLF, celdas tal cual se
  guardan (sin reformatear números). `CONT PILAS` se exige `SI`.
- **900003 con `defineBundledSource`**, no `defineSource`: el criterio
  dice "declaradas con defineSource"; la variante incluida es la que pide
  el criterio de marquesinas ("modo fichero incluido", mínimo y con
  tests).
- **Fichero de referencia de 900003**: es un recorte de la copia
  convertida, no del XLSX.
- **Recortes**: fichero entero en 300232, 300196, 200284, 900026 y 300198
  (≤ 190 filas); en el resto, cada N-ésima fila más los casos raros
  (README de cada uno).

## Ronda 2 (2026-12-03)

Cambios de `progress/review_1.3.md` y decisiones de Ignacio (criterios
editados por la sesión principal en 498807b y e538377):

- `units` en 204410, 300232, 300196, 300384 y 900003, con tests en cada
  fuente (grupos de 2 y 3 filas) y en `src/sourcesReference.test.ts` (la
  suma de `units` es igual a las filas válidas). `docs/architecture.md` ya
  no dice que publican `attributes` vacío.
- Tabla de 300198 anotada: las dos suposiciones de "todos los días"
  (Centro de Mayores Manuel Alexandre y Parque Eva Duarte) y las dos
  interpretaciones ("Cerrado festivos y fines de semana del mes agosto" →
  todos los festivos del año cerrados; "Sábados y festivos… Cerrado
  domingos" → un festivo en domingo, cerrado), aceptadas por Ignacio.
- `fixedOpeningHours` (200284) exige que cada franja empiece antes de
  acabar, con test.
- Decididas sin cambios: `openingHours` se omite (no nulo), festivos no
  mencionados sin `PH`, Albufera 250 a ignacio68/ecomad-data#5 (1.4).

Ejecución real repetida (`bun pipeline` con descarga, salida 0): mismas
filas, descartes y lugares que en la tabla de arriba; 0 puntos limpios sin
`openingHours`. Suma de `units`: 204410 570 (máx. 3), 300232 189, 300196
122 (máx. 3), 300384 400, 900003 1.492 (máx. 2). `./init.sh` en verde
(387 tests).

## Dudas para Ignacio (ronda 1; resueltas en la ronda 2)

- **Horarios de proximidad interpretados**: `Invierno de 9:00 a 21:00.
  Verano de 9:00 a 21:00.` y `de 7:00 a 24:00 horas.` no dicen días; se
  traducen como todos los días (`Mo-Su 09:00-21:00`, `Mo-Su 07:00-24:00`).
  Si prefieres no suponerlo, se quitan de la tabla y quedan sin
  `openingHours`.
- **Festivos no mencionados** (p. ej. `Sábados y domingos de 9:00 a
  14:30` sin decir festivos): no se añade `PH`, así que la app aplica el
  horario del día de la semana.
- **Albufera 250 (204410)**: tres contenedores en tres sitios quedan en un
  lugar. Alternativas: meter las coordenadas en el id (inestable) o
  aceptar la pérdida.
- **`units`** en ropa, aceite y pilas: ¿lo quieres como en 300276?
- **Criterio de decimales en 300198**: el criterio dice que la columna
  mixta "pasa en 300101 y 300198"; en el fichero real de 300198 no hay
  columnas mixtas y se declara estricta. Si se quiere `either` ahí por
  prudencia, choca con "las columnas con un solo separador siguen siendo
  estrictas".

## Pasada pre-PR

### Corregido
- `src/sources/{mobileCleanPoints300101,mobile24hCleanPoints900026,proximityCleanPoints300198}.ts`: el id usa `CLEAN_POINT_CATEGORY` en lugar del literal.
- `src/sources/proximityCleanPoints300198.ts`: `normalizeSpaces` una sola vez por búsqueda.
- `src/types/places.ts`, `src/types/cleanPoints.ts`: sin `export` en tipos que solo usa su fichero.

### Anotado, sin corregir
- Albufera 250 (204410): tres posiciones en un lugar, sin aviso en el resumen. Se podría avisar cuando las filas de una dirección están a más de N m; queda como duda para Ignacio (arriba), fuera de los criterios.
- Criterio de decimales "pasa en 300101 y 300198": en 300198 no hay columna mixta (arriba). No se edita el criterio sin Ignacio.
- Quitar tildes (`normalize('NFD')…`) se repite en `madridAreas.ts` (anterior a la rama), `grouping.ts`, `openingHours.ts` y `fixedCleanPoints200284.ts`; se deja para no tocar `madridAreas.ts` más de lo necesario.

### Descartado
- Fábrica común para 300232 y 300384 (código casi igual): la convención deja el mapeo de cada fuente en su declaración.
- Doble decodificación de los ficheros windows-1252: son pequeños.

### Seguridad
Sin hallazgos: ningún host nuevo (900003 se lee de una ruta fija del repo), todo pasa por `rowSchema` y `placeSchema`, los avisos se escapan en el resumen, sin cambios en SQL, `contracts/`, dependencias ni workflows, sin secretos en `fixtures/` ni `data/`.

### Verificación
- `./init.sh`: en verde (Biome, tsc, 386 tests, rutas de los docs).
