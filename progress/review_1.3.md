# Revisión 1.3 — Resto de fuentes de la v1

**Veredicto:** APROBADA (ronda 2; la ronda 1 pidió cambios)
**Fecha:** 2026-12-03  **Rama:** feature/1.3-v1_sources  **Commit:** fc2b0f4 (ronda 2); ronda 1: 498807b (código revisado en 1a5f4de; 498807b solo cambia `feature_list.json`)

Durante la revisión entró el commit 498807b (`docs: update feature 1.3
criteria`): los criterios 2, 5 y 6 llevan `[cambiado el 2026-12-03 … Decisión
de Ignacio]`. Se revisa contra esos criterios vigentes. El código de la rama
es anterior al cambio del criterio 2 (`units`), y por eso no lo cumple.

## Criterios de aceptación

| # | Criterio | Cumplido | Evidencia |
| --- | --- | --- | --- |
| 1 | Nueve fuentes declaradas y registradas, estudiadas sobre el fichero real | Sí | `src/sources/registry.ts`: diez fuentes. Ocho con `defineSource` y 900003 con `defineBundledSource` (lo que pide el criterio 7). Ejecución real propia: las diez `ok` |
| 2 | Categorías y `kind`; `units` en ropa, vidrio con publicidad, aceite y pilas [cambiado el 2026-12-03] | **No** | Categorías y `kind` correctos (bases de la ejecución real: `fixed` 16, `mobile` 351, `mobile_24h` 42, `proximity` 95; `clothing` 567, `oil` 120, `battery` 400 + 1.491, `glass` 189 de 300232). Pero 204410, 300232, 300196, 300384 y 900003 publican `attributes: {}` (`clothing204410.ts:50`, `oil300196.ts:44`, `batteryMupis300384.ts:44`, `batteryShelters900003.ts:57`, y 300232): falta `units` |
| 3 | Ids estables, nunca del número de fila | Sí | Con código: `CODIGO CONTENEDOR`, `CODIGO SOPORTE`, `Parada`, `PK`. Sin código: `<fuente>:<addressKey>:<categoría>`. En los ficheros reales, ids únicos en todas las bases; 204410: 570 filas → 567 lugares; 300196: 122 → 120; 300101, 900026 y 300198: un lugar por fila. Ver "Otros hallazgos" (Albufera 250 y fragilidad) |
| 4 | 300196 y 200284 windows-1252 comprobadas; resto UTF-8 estricto | Sí | Declaraciones; tests con `Chamartín`, `Vicálvaro`, `Tetuán`, `PEÑA GRANDE`; `broken-encoding.csv` de 200284 falla con "it is UTF-8" y la de 300198 con "not valid utf-8" (ejecutado) |
| 5 | `either` (300101), columnas de un separador estrictas, espacios ignorados (300198) [cambiado el 2026-12-03] | Sí | Fichero real de 300101: `LATITUD` 346 con coma y 5 con punto; `LONGITUD` 345 y 6. 300198: latitud y longitud siempre con punto, UTM siempre con coma, un espacio en una fila de cada columna. `src/parse.test.ts`: "either", "keeps the other columns strict" (`-3,7` en columna de punto se queda como texto) e "ignores spaces around a decimal". `DECIMAL_PATTERNS` de `,` y `.` no cambian |
| 6 | Horarios [cambiado el 2026-12-03] | Sí, con reservas | 504 puntos limpios, 0 sin `openingHours`, 83 valores distintos. Tabla de 300198: 38 claves, las 38 del fichero real, ninguna sobra ni falta; revisada entrada por entrada (abajo). Las dos suposiciones de "todos los días" están anotadas en la tabla (`proximityCleanPoints300198.ts:24-27`). Fijos: los dos textos reales encajan con la regla. Móviles: 7 días y 6 franjas `HH:MM` reales, todos válidos. Tests del texto desconocido, día desconocido, hora rota, franja al revés y regla que no encaja. Reservas: hallazgos 2 y 3 |
| 7 | Marquesinas: copia en el repo, sin descarga ni hosts nuevos | Sí | XLSX descargado por mi cuenta: sha256 `e53a2e56…c33c`, igual al del README. Convertido de nuevo con la librería estándar de Python: 1.493 filas, 0 diferencias con `data/900003/marquesinas-pilas.csv`. `src/constants/download.ts` sin cambios. README con origen, fecha, sha256 y revisión anual |
| 8 | Ficheros de referencia, copias rotas, README y tests | Sí | 300232, 300196, 200284, 900026 y 300198: `reference.csv` con el mismo sha256 que la descarga de hoy. 204410, 300384, 300101 y 900003: todas las líneas del recorte están byte a byte en el original, con la misma cabecera. Nueve README con origen y atribución. Copias rotas de 200284 y 300198 ejecutadas: fallan con su mensaje. `src/sourcesReference.test.ts` cubre las nueve |
| 9 | Ejecución real con menos de un 2 % de descartes, anotada | Sí | `bun pipeline` real, salida 0: mismas filas, descartes (1 en 300232, 1 en 300384) y lugares por categoría que `progress/impl_1.3.md` |
| 10 | Documentación | Sí, a falta de `units` | `README.md`, `docs/architecture.md`, `docs/conventions.md` y skill `add-source` actualizados. `docs/architecture.md` dice que los demás lugares "publican `attributes` vacío": hay que cambiarlo con el criterio 2 |
| 11 | Cierre | Pendiente | `./init.sh` en verde (Biome, tsc, 386 tests, rutas). Pre-PR anotada en el impl. Este veredicto pide cambios |

### Tabla de horarios de 300198

Cada clave coincide con un texto real (normalizando espacios; 14 filas
traen U+00A0). Traducciones literales y correctas en 34 de 38 entradas:
franjas, `Aug off`, `Sep-Jul`, `Jun 15-Sep 15`, reglas de julio, `PH` solo
donde el texto dice "festivos", fechas cerradas tal cual. No hay horas ni
días inventados salvo las dos suposiciones aceptadas por Ignacio. Dos
entradas más son interpretaciones que nadie ha anotado (hallazgo 2).

No he podido repetir la validación con la librería `opening_hours` (el
entorno denegó ejecutarla); la sintaxis está revisada a mano contra la
especificación.

## Seguridad (docs/security.md)

Sin hallazgos. Áreas revisadas:

- **Red**: `src/constants/download.ts` y `src/download.ts` sin cambios;
  ningún host nuevo. 900003 no descarga nada.
- **Fuente incluida**: `bundledPath` es una constante del código
  (`data/900003/marquesinas-pilas.csv`), resuelta desde `import.meta.dir`;
  ningún dato de una fuente llega a una ruta. `--file` ya existía.
- **Datos de terceros**: la copia incluida pasa por el mismo camino que una
  descarga (decodificación estricta, cabecera, `rowSchema`, `placeSchema`).
  `CONT PILAS` exige `SI`. Ids con `regex` o `addressKey` (solo `A-Z0-9-`).
- **Resumen**: los avisos pasan por `cell` → `escapeText`
  (`src/summary.ts:13-17`), con test (`<x>|y`). El aviso es el id del lugar
  ya validado más un texto constante; no lleva texto libre del CSV.
- **SQL, contratos, dependencias, workflows**: sin cambios en el diff.
- **Secretos**: nada en `fixtures/` ni `data/` (datos públicos CC BY 4.0).

## Otros hallazgos

1. **Media. `openingHours` "queda nulo" frente a clave ausente.** El
   criterio 6 dice que queda nulo; el código omite la clave porque el
   contrato no admite nulos (`src/cleanPoints.ts`, decisión del impl). Es
   razonable, pero `feature_list.json` no lo refleja.
2. **Media. Dos interpretaciones sin anotar en la tabla de 300198.**
   - Línea 82, "Cerrado festivos y fines de semana del mes agosto" →
     `PH off; Aug Sa,Su off`: cierra los festivos de todo el año. El texto
     también se lee como festivos y fines de semana solo de agosto.
   - Línea 78, "Sábados y festivos de 9:00 a 14:00. Cerrado domingos" →
     `Sa,PH 09:00-14:00; Su off`: un festivo en domingo queda cerrado
     porque `Su off` va después.
   Ninguna está entre las dudas del impl ni marcada en la tabla.
3. **Baja. Festivos no mencionados**: en los textos que no dicen festivos
   no se añade `PH` y vale el horario del día. Está en las dudas del impl;
   el criterio cambiado no lo recoge.
4. **Media, decisión de Ignacio. `AVENIDA DE LA ALBUFERA 250` (204410)**:
   tres filas a hasta 646 m (medido) quedan en un lugar. Con `units` saldrá
   un lugar con 3 unidades en una sola posición. Sigue sin decidir.
5. **Baja. Ids por dirección**: cambian si el portal reescribe la dirección
   más allá de tildes, mayúsculas y signos. 900026 usa la dirección
   ampliada (texto libre, "ESQUINA…", "CENTRO SALUD…"), la más frágil. No
   hay colisiones hoy; 17 claves de 300196 acaban en `S-N` y son únicas.
6. **Baja, para la 1.4**: lugares distintos con coordenadas idénticas en la
   fuente: 300101 (`Doctor Esquerdo 94` y `Julio Palacios 10`), 300198
   (`Esfinge 35` y `Francisco Rioja 10`), 900026 (`Victoria Kent 90` y
   `Príncipe Carlos 23`).
7. **Baja**: `fixedOpeningHours` no comprueba que el inicio sea menor que
   el final (`fixedCleanPoints200284.ts:76`); 300101 sí lo hace.

Alcance y convenciones: el diff solo contiene la feature; constantes en
`src/constants/`, tipos en `src/types/`, tests junto al código, sin barrel
files, `contracts/` sin tocar.

## Cambios necesarios

1. Añadir `units` (filas agrupadas en el lugar) a `attributes` en 204410,
   300232, 300196, 300384 y 900003, como en 300276, con sus tests
   (fuente y `src/sourcesReference.test.ts`), y actualizar
   `docs/architecture.md` ("`attributes` vacío") y `progress/impl_1.3.md`.
2. Anotar en la tabla de 300198 las dos interpretaciones del hallazgo 2
   como suposición y llevarlas a Ignacio (o quitarlas de la tabla si
   prefiere no suponer).
3. Reflejar en el criterio 6 de `feature_list.json` que `openingHours`
   falta en lugar de ser nulo, marcado como cambio, si Ignacio lo acepta.
4. Repetir `./init.sh` y `bun pipeline` real y actualizar los números del
   impl si cambian.

---

# Ronda 2

**Veredicto:** APROBADA
**Fecha:** 2026-12-03  **Rama:** feature/1.3-v1_sources  **Commit:** fc2b0f4

Revisados los commits e538377 (criterios), d4a7b2d (código) y fc2b0f4
(notas) contra los criterios vigentes de `feature_list.json`. Lo que no
cambia desde la ronda 1 (tablas de arriba) sigue siendo válido: el diff
`1a5f4de..HEAD` solo toca `attributes` de cinco fuentes, la regla de
200284, comentarios de la tabla de 300198, tests y docs.

## Criterios de aceptación (los que estaban abiertos)

| # | Criterio | Cumplido | Evidencia |
| --- | --- | --- | --- |
| 2 | `units` en ropa, vidrio con publicidad, aceite y pilas | Sí | `attributes: { units: rows.length }` en 204410, 300232, 300196, 300384 y 900003. Ejecución real propia: ningún lugar sin `units` y la suma por fuente es igual a las filas válidas (204410 570 en 567 lugares, máx. 3; 300196 122 en 120, máx. 3; 300384 400; 900003 1.492 en 1.491, máx. 2; 300232 189). Los puntos limpios no llevan `units`. Tests en cada fuente (1 y grupo) y en `src/sourcesReference.test.ts` (suma = filas válidas) |
| 6 | Horarios [cambiado el 2026-12-03] | Sí | El criterio ya dice que la clave se omite. Las dos suposiciones (`proximityCleanPoints300198.ts:24-28`) y las dos interpretaciones (`:79` y `:84-85`) están anotadas en la tabla, junto a su entrada. Los valores de la tabla no cambian. 504 puntos limpios, 0 sin `openingHours`, 0 avisos |
| 10 | Documentación | Sí | `docs/architecture.md`: "Atributos de los lugares de la 1.3" describe `units`; la skill `add-source` ya lo pedía en los tests |
| 11 | Cierre | Sí | `./init.sh` en verde (387 tests). `bun pipeline` real, salida 0, diez fuentes `ok`, mismos recuentos que la ronda 1 |

Cambios pedidos en la ronda 1: 1 (units) hecho; 2 (interpretaciones)
anotadas y aceptadas por Ignacio en el criterio; 3 (clave ausente)
reflejado en el criterio 6; 4 (repetir verificación) hecho y comprobado.
Además, `fixedOpeningHours` rechaza ya una franja que no termina después
de empezar (`fixedCleanPoints200284.ts:78-83`), con test.

## Seguridad (docs/security.md)

Sin hallazgos. El diff de la ronda no toca red, lectura de ficheros, SQL,
resumen, contratos, dependencias ni workflows; `units` es un entero
calculado (`rows.length`), no texto de la fuente.

## Otros hallazgos

Ninguno nuevo. Siguen anotados de la ronda 1, sin bloquear:

- Albufera 250 (204410): ahora un lugar con `units: 3` en una posición,
  con las filas a hasta 646 m. Pendiente de decisión de Ignacio.
- Festivos no mencionados en un texto: sin `PH`, vale el horario del día.
- Ids por dirección frágiles ante un cambio de redacción del portal
  (900026 sobre todo); coordenadas idénticas en lugares distintos (1.4).
- La validación con la librería `opening_hours` sigue sin repetirse por mi
  parte (el entorno no dejó ejecutarla); los valores no han cambiado.
- `progress/impl_1.3.md` conserva en "Pasada pre-PR" el dato de la ronda 1
  (386 tests); la sección "Ronda 2" tiene el vigente.

## Cambios necesarios

Ninguno.
