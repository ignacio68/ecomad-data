# Revisión fix/clothing-decimal-separator — Separador decimal de la fuente 204410

**Veredicto:** APROBADA
**Fecha:** 2026-12-04  **Rama:** fix/clothing-decimal-separator  **Commit:** 1f54682

Rama `fix/` fuera de `feature_list.json`: no hay criterios de aceptación
escritos. Se revisa contra lo que pidió Ignacio (aceptar coma o punto en
`LATITUD` y `LONGITUD` de la 204410 con `decimalColumns: 'either'`) y lo
que el cambio dice hacer.

## Criterios de aceptación

| # | Criterio | Cumplido | Evidencia |
| --- | --- | --- | --- |
| 1 | `LATITUD` y `LONGITUD` de la 204410 declaradas `'either'` | Sí | `src/sources/clothing204410.ts:67`. Único cambio de código (una línea). El patrón `either` de `src/constants/pipeline.ts` (`^-?\d+([.,]\d+)?$`) ya existía (300101) y no se toca: sigue rechazando valores con los dos separadores a la vez |
| 2 | Test con una fila en cada formato | Sí | `src/sources/clothing204410.test.ts`, "reads coordinates with either decimal separator": pasa por `parseCsv` con la declaración real y espera el mismo número en las dos filas. Con `','` estricto la fila con punto se quedaría como texto y el `toEqual` fallaría |
| 3 | La descarga real vuelve a funcionar | Sí | `bun pipeline --out <carpeta temporal fuera del repo>` el 2026-12-04: salida 0, diez fuentes `ok`. 204410: HTTP 200, 172.619 bytes, `Last-Modified` 2026-12-04T09:16:18Z, 570 filas, 0 descartes, 0 fuera del término; `clothing` 567 lugares, la misma cifra que en la revisión de la 1.4 (2026-12-03), y los mismos avisos (Albufera 250 a 644 m; Melquiades Álvarez 8 y 9 con las mismas coordenadas), con los mismos ids. El resto de fuentes y categorías, igual que el 2026-12-03 |
| 4 | El fichero de referencia (formato anterior, con coma) sigue funcionando | Sí | `bun pipeline --file 204410=fixtures/204410/reference.csv --out <tmp>`: `ok`, 64 filas, 0 descartes |
| 5 | Docs al día | Parcial | `docs/architecture.md` (tabla de fuentes y "Decimales por columna") y la skill `add-source` actualizados y coherentes con el código. Falta `README.md:15` (ver "Otros hallazgos") |
| 6 | `./init.sh` en verde, sin fallos nuevos | Sí | Biome, tsc, 453 tests (452 + el nuevo), 0 fallos, rutas de los docs en verde |

## Seguridad (docs/security.md)

Sin hallazgos. Revisado: red (sin cambios; misma URL estable y host
`datos.madrid.es`), datos de terceros (el valor sigue pasando por el patrón
decimal y por `z.number()` del esquema crudo, por el contrato de lugar y por
la comprobación del término municipal antes de SQLite; `'either'` solo
amplía el separador admitido en dos columnas, no relaja la validación),
SQL y resumen (sin cambios), contratos (no se tocan; no hay que volver a
fijar la copia en la app), dependencias y workflows (sin cambios; el
`node_modules` sin seguimiento es el symlink del worktree, no parte del
cambio), secretos (ninguno en el diff; los datos del test son una dirección
inventada y coordenadas públicas del fichero de referencia).

## Otros hallazgos

- **`README.md:15` se queda desactualizado** (bajo, no bloquea): la tabla
  "Sources" sigue diciendo `decimal comma` para la 204410, y ahora
  contradice a `docs/architecture.md:109`. Es una línea; conviene
  corregirla en esta misma rama antes del PR (p. ej. `decimal point (comma
  until 2026-12-04)`).
- **Ficheros de referencia del formato anterior** (informativo):
  `fixtures/204410/reference.csv` y su README siguen siendo el extracto de
  la versión del 18-11-2026, con coma. El README es veraz sobre su origen
  y el formato nuevo queda cubierto por el test sintético y por la descarga
  real, así que no hace falta regenerarlos en este arreglo; si la fuente se
  vuelve a tocar, regenerar el extracto con la versión vigente.
- **Comentario de `src/types/source.ts:5`** ("for columns that mix both"):
  ya no describe el segundo uso de `'either'`. Sin importancia; no pide
  cambio.
- Alcance correcto: cuatro ficheros, todos del arreglo. Commit en inglés,
  `fix: ...`, 62 caracteres, sin `Co-Authored-By`.
- `progress/current.md` no recoge esta verificación; en una rama `fix/` no
  es obligatorio.

## Cambios necesarios

Ninguno. Recomendado antes del PR: corregir `README.md:15`.
