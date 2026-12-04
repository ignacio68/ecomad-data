# Revisión 1.5 — Publicación en GitHub Pages

**Veredicto:** APROBADA (segunda ronda; la primera, BLOQUEADA, se conserva abajo)
**Fecha:** 2026-12-04  **Rama:** `feature/1.5-pages_publication`  **Commit:** `b867019` (primera ronda: `ece342b`)

Bloqueada solo por una decisión de Ignacio, no por el código: el criterio 4
dice que el workflow descarga el manifiesto y lo pasa como `--reference`, y
la implementación lo descarga dentro de `bun site` (decisión 1 del impl).
`feature_list.json` no lo refleja. Técnicamente no he encontrado nada que
impida aprobar: si Ignacio confirma la decisión 1 y se marca el criterio 4
(`[cambiado el AAAA-MM-DD: motivo]`), lo único que queda por comprobar es
esa edición. Si no la confirma, hay que implementar el criterio tal cual y
volver a revisar.

Todo lo de abajo está comprobado por mi cuenta, no tomado del impl:
`./init.sh` (496 tests, en verde), `bun audit` (sin vulnerabilidades),
`git ls-remote` de las cuatro actions, y `bun site` ejecutado con descarga
real y con segundas ejecuciones sobre el sitio montado (`--previous`).

## Criterios de aceptación

| # | Criterio | Cumplido | Evidencia |
| --- | --- | --- | --- |
| 1 | Workflow | Sí | `.github/workflows/publish-data.yml`: `schedule` `17 4,16 * * *` y `workflow_dispatch` con `accept_drop`; sin `pull_request`. `permissions: {}` arriba y por job: `build` `contents: read`, `deploy` `pages: write` + `id-token: write`, `report` `issues: write`, `keepalive` `actions: write`. SHA comprobados con `git ls-remote --tags`: `actions/checkout@3d3c42e…` = v7.0.1, `oven-sh/setup-bun@0c5077e…` = v2.2.0, `actions/upload-pages-artifact@fc324d3…` = v5.0.0, `actions/deploy-pages@368f825…` = v5.0.1. Sin secretos (solo `github.token`), `persist-credentials: false`, `bun install --frozen-lockfile --ignore-scripts`, `concurrency` de workflow con `cancel-in-progress: false`. `accept_drop` solo entra por `env` y `read -ra`; probado con `glass  * $(id) ;ls`: cuatro palabras literales, sin glob ni ejecución, y una palabra que empieza por `--` la rechaza `parseArgs`. La ejecución real solo se puede probar tras el merge |
| 2 | Manifiesto | Sí | `bun site` con descarga real: `v1/manifest.json` da `valid` con `parseManifest`; en las 8 bases, `bytes`, `sha256` y `count` coinciden con el fichero y sus filas; `layer` `recycling`; `sourceModifiedAt` es la más reciente de las fuentes (glass 2026-10-16 de 300276 frente a 2026-09-30 de 300232; clean_point 2026-12-03 de 200284). Con una configuración inválida (`minAppVersion.ios: "1"`): "Nothing is published", `ready=false`, sin carpeta de sitio y sin descargar fuentes (test "publishes nothing when … does not validate") |
| 3 | Contrato | Sí | `wasteGuide: wasteGuideFileSchema.optional()`; tests "accepts a v1 manifest without wasteGuide" y `null` rechazado. `contracts/` sigue importando solo `zod` y `contracts/`. El impl apunta el PR pendiente en la app (1.7) |
| 4 | Referencia | **En el fondo sí; en la letra no** | El manifiesto publicado se baja dentro de `bun site` (`pagesReader`: `download` con `PAGES_HOSTS`, HTTPS, redirecciones comprobadas, timeout, 1 MiB), no en un paso del workflow con `--reference`. `feature_list.json` no lo refleja: hallazgo (abajo). Lo demás, comprobado: 404 → primera publicación (ejecución real de hoy); no valida / JSON roto / índice inválido → sin publicar y sin descargar fuentes (tests; índice con `v1/../../etc/passwd` probado a mano: "not a valid index"). Categoría fallida: segunda ejecución con `broken-column.csv` sobre el sitio real → las cinco de 300276 y glass salen `previous`, con entradas idénticas a las anteriores y ficheros con su hash. Base vieja: `out/` tenía `clothing.db` de otra ejecución y no se publicó; `bun site` escribe en un `mkdtemp` nuevo y solo copia `pipeline.databases` (test "never publishes a database left in the work folder…") |
| 5 | Conservación de 7 días | Sí | `src/retention.ts` + `v1/files.json` (`lastListedAt`), documentado en `docs/architecture.md`, paso 6. Tests del límite exacto (7 días − 1 ms se queda, 7 días se va) y de tres ejecuciones. Cada fichero conservado se lee del sitio publicado y se comprueba contra el hash de su nombre: con un byte añadido a la base de glass conservada, "bytes do not match the hash in the name", `ready=false` y nada publicado; si es un fichero antiguo fuera del manifiesto, sale en "Publication errors" y se publica el resto. `SITE_MAX_BYTES` (1 GB) con test; con datos reales, 5.643.678 bytes por versión |
| 6 | Fallos | Sí | Con 204410 fallando (real): salida 1, `ready=true`, cuerpo del issue con la fuente y la categoría. `report` corre si `build` no termina en `success` o `deploy` falla, y comenta en el issue abierto con `datos` o lo crea; la etiqueta existe (`gh label list`). Escape y tope probados con una cabecera hostil (salto de línea + `::error::`, `<img>`, enlace markdown, `@usuario`, comillas invertidas y 3.000 caracteres): una sola línea, entidades, cortado a 300, sin ninguna línea que empiece por `::`. Cuerpo con tope de 60.000 (test) |
| 7 | Medición de Pages | Pendiente, tras el merge | El propio criterio lo sitúa tras la primera publicación real. `docs/architecture.md` ("Medición de Pages") deja el hueco y el comando; la decisión de no comprimir está documentada |
| 8 | 60 días | Sí (a verificar en la primera ejecución) | Job `keepalive`: `gh api --method PUT …/actions/workflows/publish-data.yml/enable`, solo con `actions: write`, sin checkout ni datos de fuera. `docs/architecture.md` ("Frescura") dice que la comprobación vive en un repo privado, sin nombrarlo ni enlazarlo |
| 9 | Duplicados entre fuentes | Sí | Decidido: solo dentro de una fuente (`src/quality.ts`, clave con `properties.source`); test "keeps places of two sources with the same coordinates and address"; documentado en `docs/architecture.md`, paso 5 |
| 10 | Pruebas | Sí | Tests de manifiesto, referencia, conservación e issue con `fixtures/300276`; `bun site` monta el sitio sin publicar (probado, también con `--previous`). La primera ejecución real es tras el merge |
| 11 | Cierre | Sí, salvo este veredicto | `./init.sh` en verde (496 tests), `bun audit` sin vulnerabilidades, pasada `pre-pr` en el impl |

## Seguridad (docs/security.md)

Sin hallazgos altos ni medios. Revisado: red (lista de hosts propia para
Pages, comprobada en cada salto; topes y timeout), datos externos (manifiesto
e índice publicados validados con Zod antes de usarse; rutas con el patrón
del contrato antes de leer o escribir), escapado de resumen e issue,
workflow (SHA, permisos por job, disparadores, entradas por `env`, salida
`issue` con delimitador aleatorio y nunca interpolada en un `run:`),
dependencias (ninguna nueva), secretos (ninguno).

| Severidad | Hallazgo | Fichero:línea | Acción |
| --- | --- | --- | --- |
| Baja | Un 404 del manifiesto se toma siempre como primera publicación, también cuando ya se ha publicado: esa ejecución iría sin referencia (la regla del 20 % no se aplica) y sin conservación. Cumple el criterio 4 tal como está escrito; el impl ya lo anota | `src/publishedSite.ts:46` | Issue con `seguridad`: tras la primera publicación, exigir una señal explícita para aceptar un 404 |
| Baja | Caché de Pages (`max-age=600`): una ejecución a menos de 10 minutos de otro despliegue podría leer manifiesto e índice antiguos. Ya anotado en el impl | `src/publishedSite.ts:39` | Comprobarlo en la medición del criterio 7 y decidir entonces |
| Baja | `escapeText` sigue sin evitar que una URL suelta sea un enlace (visto en la prueba: `https://evil.example` queda tal cual). Ya en "Anotados" desde la 1.2 | `src/summary.ts:19` | Sin acción nueva |

## Otros hallazgos

- **Decisión 1 (referencia dentro de `bun site`)**: cambia la letra del
  criterio 4 sin que `feature_list.json` lo refleje. Mi juicio: es mejor que
  lo que pide el criterio. La descarga pasa por `download` (lista de hosts
  en cada redirección, tope, timeout) en vez de por un `curl` en el
  workflow, y el mismo manifiesto sirve de referencia, de origen de las
  entradas conservadas y de base de la conservación, sin dos lecturas que
  puedan no coincidir. Pero no es una decisión de Ignacio todavía.
- **Decisión 4 (una fuente fallida hace fallar sus categorías)**: no
  contradice ningún criterio y es coherente con el objetivo 2; sin ella se
  publicaría una categoría incompleta sin que la regla del 20 % lo note
  (vidrio sin 300232 son 189 de 7.462). Efectos que Ignacio debe conocer:
  cambia también `bun pipeline`; si falla 300276 se quedan en la versión
  anterior seis categorías; y no hay forma de aceptarlo a mano
  (`--accept-drop` no lo salta). Lo veo correcto; falta su confirmación.
- **Convención de tipos**: `interface AssembleInput` (`src/site.ts:64`) y
  `interface ManifestInput` (`src/manifest.ts:13`) están escritas a mano
  fuera de `src/types/` (`docs/conventions.md`, "Tipos escritos a mano en
  `types/`"). Menor.
- Asuntos de cinco commits por debajo de los 50 caracteres que pide
  `docs/conventions.md` (p. ej. `docs: document the Pages publication`).
  Sin acción: no merece reescribir la rama.
- En el issue, cuando el sitio no se monta, las categorías fallidas salen
  como "(not published)" aunque la publicación anterior sigue viva; la
  primera línea lo aclara. Cosmético.
- Confirmado: la fuente 204410 falla hoy con la descarga real (570 de 570
  filas descartadas). Fuera de esta revisión (rama `fix/`), pero con la 1.5
  la primera publicación saldrá sin `clothing` y abrirá el issue si no se
  arregla antes.
- Alcance: el diff solo contiene la feature. Sacar `fetchSource` de
  `src/cli.ts` es necesario para compartirlo con `bun site`.

## Cambios necesarios

1. **Ignacio**: confirmar o rechazar la decisión 1. Si la confirma, editar
   el criterio 4 en `feature_list.json` con el sufijo
   `[cambiado el AAAA-MM-DD: motivo]`; si no, implementar la descarga en el
   workflow con `--reference` y volver a revisar.
2. **Ignacio**: confirmar la decisión 4 (fuente fallida → sus categorías
   conservan la versión anterior).
3. **Implementer** (menor, no bloquea): mover `AssembleInput` y
   `ManifestInput` a `src/types/site.ts`.
4. Tras el merge (ya previsto en los criterios 7, 8 y 10): activar Pages,
   lanzar la primera ejecución, hacer la medición y comprobar que
   `keepalive` funciona con el `GITHUB_TOKEN`. Abrir los issues de los dos
   primeros hallazgos bajos.

## Segunda ronda (2026-12-04)

**Veredicto:** APROBADA  **Commit:** `b867019`

Diff revisado: `ece342b..b867019` (`8f7124f` es la primera ronda de este
fichero). Solo cambian `feature_list.json`, `src/site.ts`,
`src/manifest.ts` y `src/types/site.ts`. `./init.sh` vuelto a ejecutar: en
verde (496 tests).

| # | Cambio pedido | Resuelto | Evidencia |
| --- | --- | --- | --- |
| 1 | Decisión 1 confirmada y criterio 4 marcado | Sí | `22b821a`: el criterio 4 lleva `[cambiado el 2026-12-04: … Decisión de Ignacio]`, con la redacción original delante. Lo que describe coincide con el código revisado en la primera ronda: la descarga la hace `bun site` con `download` (hosts, tope, timeout) y `--reference` sigue en `bun pipeline` con tope de 1 MiB. El criterio 4 pasa a cumplido |
| 2 | Decisión 4 confirmada | Sí | `22b821a`: `[añadido el 2026-12-04: … Decisión de Ignacio]` en el criterio 4, con los tres efectos que señalé (también en `bun pipeline`, conserva la versión anterior, `--accept-drop` no lo salta). Coincide con `src/pipeline.ts` y `src/quality.ts` |
| 3 | Tipos a `src/types/` | Sí | `b867019`: `ManifestInput` y `AssembleInput` están en `src/types/site.ts`; en `src/site.ts` y `src/manifest.ts` no queda ninguna interfaz local. Solo se mueven tipos e imports, sin cambio de comportamiento |

La confirmación de Ignacio la conozco por la sesión principal y por la
marca de `22b821a`; no la he podido comprobar de otra forma.

Criterios: 1 a 6, 8 (diseño), 9, 10 y 11 cumplidos con la evidencia de la
primera ronda. El 7 (medición de Pages) y la comprobación real de
`keepalive` y de la primera ejecución son posteriores al merge por la
propia redacción de los criterios; no cierran hasta entonces y los lleva la
sesión principal, igual que los issues de los dos hallazgos bajos.

Seguridad: sin hallazgos altos ni medios; nada nuevo en esta ronda.

Sigue pendiente, fuera de esta feature: la fuente 204410 falla con la
descarga real, así que la primera publicación saldrá sin `clothing` y
abrirá el issue si la rama `fix/` no entra antes.

### Cambios necesarios

Ninguno.
