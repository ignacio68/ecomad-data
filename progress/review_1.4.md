# Revisión 1.4 — Reglas de calidad

**Veredicto:** CAMBIOS NECESARIOS
**Fecha:** 2026-12-03  **Rama:** feature/1.4-quality_rules  **Commit:** 3858260

Un único cambio pendiente y no es de código: el criterio 7 pide un fichero
roto con ids repetidos que no puede existir, y `feature_list.json` no lo
refleja. El resto está cumplido y comprobado de forma independiente.

## Criterios de aceptación

| # | Criterio | Cumplido | Evidencia |
| --- | --- | --- | --- |
| 1 | Por fuente y categoría; categoría fallida sin base, resumen con regla y cifras, salida ≠ 0, las demás se generan | Sí | `bun src/cli.ts --out <tmp> --file 300276=fixtures/300276/reference.csv --reference fixtures/300276/reference-manifest.json`: salida 1, sin `packaging.db`, las otras ocho bases escritas, fila `packaging · failed · 14 · 20 · failed · … 14 places against 20 in the reference, a drop of 30.0 % (more than 20 %)`. `src/pipeline.ts`: solo se escriben las categorías con `error === null`; `failed` incluye las categorías. Sobre un `out/` con una `packaging.db` anterior, la base vieja se queda (documentado; es de la 1.5) |
| 2 | Término municipal: polígono real, README, función propia con tests, descarte que cuenta para el 2 % | Sí | KML bajado de nuevo de la URL del README: 187.800 bytes, sha256 `663aff09…0846`, igual al del README. Un `Placemark`, un `LineString`, sin `innerBoundaryIs`. Comparación textual de las 4.771 posiciones del KML con las del GeoJSON: 0 diferencias; anillo cerrado, sin posiciones consecutivas repetidas; sha256 del GeoJSON igual al del README. `isInsidePolygon` contrastada con una implementación independiente (número de vueltas): 0 discrepancias en los 38.170 lugares publicados, en 200.000 puntos aleatorios de la caja y en puntos a la altura de cada vértice (±1e-7 y ±1e-3); los 4.770 vértices dan dentro; puntos colineales fuera de un lado horizontal dan fuera; `NaN` da fuera. Rendimiento: unos 2 s para los 38.170 lugares (dos implementaciones a la vez); la ejecución real completa, 21 s. Tests de dentro, fuera, borde, vértice, hueco y borde del hueco. Descarte y 2 %: `src/buildPlaces.test.ts` y `broken-outside.csv` por CLI (salida 0, 1 en "Outside Madrid") |
| 3 | Ids repetidos fallan la categoría; duplicado exacto deja uno, determinista, sin descarte, recuento informativo [cambiado el 2026-12-03] | Sí | `src/quality.ts`: `repeatedIds` sobre los lugares antes de quitar duplicados; `withoutExactDuplicates` deja el id menor (`firstBy`, orden por unidades de código, independiente del orden de entrada, con test). Los duplicados se cuentan en `CategoryReport.duplicates`, fuera de `buildPlaces` y de `discardedRows`. `broken-duplicates.csv` por CLI: salida 0, glass con 1 en "Exact duplicates", 0 descartes. Ejecución real: 1 en glass y 1 en paper, descartes sin cambios |
| 4 | Caída máxima del 20 % con referencia por CLI y parámetro de aceptación | Sí | `--reference` pasa por `parseManifest` (manifiesto inválido, JSON roto y fichero inexistente: salida 1 antes de descargar). `--accept-drop packaging`: salida 0, `packaging.db` escrita, fila `accepted`. `--accept-drop packagin` y `--accept-drop` sin referencia: salida 1 antes de descargar. Umbral `count >= ref * 0,8`: comprobado que ningún múltiplo de 5 hasta 1.000.000 falla por coma flotante en el 20 % exacto. Categoría sin referencia: `none` |
| 5 | Avisos de filas a más de 100 m y de coordenadas idénticas, en el resumen y escapados | Sí | Ejecución real: `204410:AVENIDA-DE-LA-ALBUFERA-250:clothing: 3 rows up to 644 m apart` en "Warnings" y 5 líneas en "Category warnings", con `_` escapado (`clean&#95;point`). Ninguno descarta ni falla (salida 0) |
| 6 | Limpieza de textos en nombre y dirección, con tests sobre casos reales | Sí | `cleanText` (`src/places.ts`) y `src/places.test.ts` con textos reales. En las bases de la ejecución real, ningún nombre ni dirección con `""`, U+00A0, espacios dobles ni espacios en los extremos (recorrido propio de las nueve bases). Las comillas simples (`"CANTINFLAS"` de 204410), los apóstrofos y `,22` quedan intactos; los ids no cambian |
| 7 | Ficheros rotos: fuera del término, ids repetidos, duplicados exactos y caída del 30 % | Parcial | `broken-outside.csv` (una fila movida a Pozuelo, `diff` de una línea), `broken-duplicates.csv` (una fila añadida) y `reference-manifest.json` existen, con tests y resultado esperado por CLI. **No hay fichero roto de ids repetidos**: el impl explica que es imposible (las diez fuentes agrupan por la clave del id, comprobado en el diff: todas hacen `toPlace(clave, filas)`; entre fuentes el id lleva el prefijo de la fuente) y lo prueba registrando la misma fuente dos veces (`src/pipeline.test.ts`). El razonamiento es correcto, pero el criterio vigente sigue pidiendo el fichero |
| 8 | Ejecución real sin fallos de calidad, cifras en el impl, docs al día | Sí | `bun pipeline --out <tmp>` el 2026-12-03: salida 0, diez fuentes `ok`, 0 fuera del término, descartes 1 en 300232 y 1 en 300384. Lugares por categoría, duplicados y avisos idénticos a la tabla del impl (battery 1.891, clean_point 504, clothing 567, glass 7.462, oil 120, organic 6.695, packaging 6.872, paper 7.335, rest 6.724). `docs/architecture.md`, `README.md`, `fixtures/300276/README.md` y la skill `add-source` describen lo implementado |
| 9 | Cierre: seguridad, pre-pr, `./init.sh` en verde, veredicto | Sí (con este fichero) | `./init.sh`: Biome, tsc, 443 tests y rutas de los docs en verde. `bun audit`: sin vulnerabilidades. Árbol de trabajo limpio |

`rowCount` → `rowPositions`: las diez fuentes dan `[lng, lat]` de cada fila
del grupo (mismo orden de columnas que la geometría); `buildPlaces` usa
`rowPositions.length` donde usaba `rowCount`. Los tests de orden pasan a
comparar los lugares porque `rowPositions` sigue el orden de entrada; no
pierden lo que comprobaban.

## Seguridad (docs/security.md)

Sin hallazgos altos ni medios. Revisado: red (sin cambios en la descarga;
el polígono no se descarga en ejecución), datos de terceros (el GeoJSON y
la referencia pasan por Zod; el descarte nuevo entra en el tope del 2 %),
SQL (sin cambios), resumen (todo texto nuevo pasa por `cell`: categoría,
error de categoría, avisos de categoría, aviso de filas lejanas; los campos
sin `cell` son números y el enumerado `dropCheck`), contratos (sin
cambios), dependencias (ninguna nueva, `bun audit` limpio), workflows (sin
cambios), secretos (nada en fixtures ni en `data/300498/`).

| Severidad | Hallazgo | Fichero:línea | Acción |
| --- | --- | --- | --- |
| Baja | `--reference` se lee entero sin tope de tamaño. Hoy es un fichero local que elige quien lanza el pipeline | `src/cli.ts:60` | Anotar para la 1.5: si la referencia sale del manifiesto publicado, bajarla con `download` (host, tamaño, timeout) |
| Baja | Una categoría fallida deja en `out/` la base de una ejecución anterior (comprobado). Ya anotado en `docs/security.md` | `src/pipeline.ts:69` | Ninguna en la 1.4; es de la 1.5 |

## Otros hallazgos

- **Bajo.** El duplicado exacto solo mira categoría, posición y dirección:
  no mira nombre, atributos ni fuente. Cumple el criterio y hoy no afecta a
  nada (los cinco grupos de coordenadas repetidas tienen direcciones
  distintas y ningún lugar tiene la dirección nula), pero dos fuentes de la
  misma categoría (300384 y 900003 en battery, o dos tipos de punto limpio
  con horarios distintos) en la misma posición y dirección quedarían en un
  lugar sin más aviso que el recuento. Vale un issue.
- **Bajo.** `isOnSegment` dice "exact arithmetic" y los productos son de
  coma flotante: un punto a un redondeo de un lado puede caer a cualquiera
  de los dos lados. Sin efecto práctico (los puntos medios de los lados no
  siempre dan "en el borde", pero el recuento par-impar decide bien). El
  comentario es impreciso.
- **Bajo.** `boundarySchema` no exige que el anillo esté cerrado y el bucle
  lo da por hecho. El fichero del repo lo está.
- **Bajo.** `cleanText` convierte cualquier `""` en `"`, también un `""`
  suelto (`A "" B` → `A " B`). Sin casos reales.
- **Bajo.** Los errores de `--reference` y `--accept-drop` salen como
  excepción con traza; la salida es 1 y ocurre antes de descargar.
- Una referencia con `count: 0` da `ok`; una caída a cero aceptada sale
  `accepted` sin base (duda 4 del impl, para Ignacio).
- El impl habla de 38.172 lugares; las bases tienen 38.170 por los dos
  duplicados exactos. Es coherente.
- Las unidades de un duplicado exacto no se suman: decisión de Ignacio, no
  es hallazgo.

## Cambios necesarios

1. Criterio 7 de `feature_list.json`: quitar o reformular "ids repetidos"
   como fichero roto (por ejemplo, "ids repetidos con la misma fuente
   registrada dos veces, porque ninguna fuente puede repetir un id desde el
   CSV"), marcado con `[cambiado el 2026-12-03: motivo]`. Lo edita la
   sesión principal si Ignacio lo confirma; no hay código que cambiar.
