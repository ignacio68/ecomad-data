# Implementación de la 1.5 — Publicación en GitHub Pages

**Rama:** `feature/1.5-pages_publication` (desde `main`)
**Fecha:** 2026-12-04
**Commits:** `98ed259` contrato · `4b8dad1` duplicados · `4dd9b98` fuente fallida · `4d0cbb3` topes de texto y de `--reference` · `2ba7845` sitio · `c8b50d1` workflow · `42852c8` docs · `db723b7` arreglos de la pasada `pre-pr` · el commit de este fichero

## Ficheros

**Creados**

- `.github/workflows/publish-data.yml`: workflow de publicación.
- `config/remote.json`: configuración remota versionada.
- `src/site.ts`, `src/siteCli.ts` (`bun site`), `src/siteReport.ts`,
  `src/manifest.ts`, `src/retention.ts`, `src/publishedSite.ts`,
  `src/fetchSource.ts` (sacado de `src/cli.ts`), `src/constants/site.ts`,
  `src/types/site.ts`.
- Tests: `src/site.test.ts`, `src/siteReport.test.ts`,
  `src/manifest.test.ts`, `src/retention.test.ts`,
  `src/publishedSite.test.ts`, `src/fetchSource.test.ts`.

**Modificados**

- `contracts/validators/manifestValidators.ts` y su test: `wasteGuide`
  opcional.
- `src/quality.ts` y test: duplicado exacto solo dentro de una fuente;
  categorías de fuentes fallidas.
- `src/pipeline.ts` y test: categorías de fuentes fallidas, `layer` y
  `sourceModifiedAt` por base.
- `src/buildPlaces.ts` y test: un lugar de una categoría no declarada hace
  fallar la fuente.
- `src/types/source.ts` y las diez fuentes de `src/sources/`: `categories`.
  Tests de `parse`, `buildPlaces` y `defineSource` con `categories`.
- `src/writeDatabases.ts`, `src/types/pipeline.ts`: `WrittenDatabase` con
  `layer`; `CategoryDatabase` añade `sourceModifiedAt`.
- `src/download.ts`, `src/types/download.ts` y test: opción
  `allowedHosts` (por defecto, el portal).
- `src/summary.ts`, `src/constants/summary.ts` y test: `escapeText` corta
  a 300 caracteres y escapa `@`.
- `src/reference.ts`: `referenceManifest` y `countsOf`, reutilizados por el
  sitio. `src/cli.ts`: tope de 1 MiB en `--reference` y `fetchSource`
  compartido. `src/constants/download.ts`: `HTTP_NOT_FOUND`.
  `src/errors.ts`: `SiteError`.
- `package.json`: script `site`.
- Docs: `docs/architecture.md`, `docs/security.md`, `docs/verification.md`,
  `docs/conventions.md`, `CLAUDE.md`, `README.md`,
  `.claude/skills/add-source/SKILL.md`.

**Borrados:** ninguno. **Dependencias nuevas:** ninguna. Actions nuevas,
fijadas por SHA (comprobado con `git ls-remote`):
`actions/upload-pages-artifact@fc324d35…` (v5.0.0, abril de 2026) y
`actions/deploy-pages@368f8252…` (v5.0.1, septiembre de 2026).

## Criterios

| # | Criterio | Cómo se comprueba |
| --- | --- | --- |
| 1 | Workflow | `publish-data.yml`: `schedule` (`17 4,16 * * *`) y `workflow_dispatch` con entrada `accept_drop` (cada palabra, un `--accept-drop`; pasa por `env` y `read -ra`, sin glob). Sin `pull_request`. Actions por SHA, `permissions: {}` arriba y por job: `build` `contents: read`; `deploy` `pages: write` + `id-token: write`; `report` `issues: write`; `keepalive` `actions: write`. Sin secretos (solo `github.token`), `bun install --frozen-lockfile --ignore-scripts`, `concurrency` sin cancelar. Publica con `actions/deploy-pages` el sitio montado en el runner. YAML leído con `Bun.YAML.parse` (jobs y permisos); no hay `actionlint` en local. Se prueba de verdad tras el merge |
| 2 | Manifiesto | `src/manifest.ts` lo valida con `manifestV1Schema`; `site.test.ts` "publishes the manifest…" comprueba `parseManifest` del `v1/manifest.json` escrito, `v1/<categoría>.<sha256>.db` con hash y bytes reales, `layer`, `count`, `sourceModifiedAt` (la más reciente de las fuentes: `pipeline.test.ts` "gives each database its layer and the latest date…") y `generatedAt`. Configuración desde `config/remote.json` con `remoteConfigSchema`; si no valida, error antes de descargar nada y sin sitio (`site.test.ts` "publishes nothing when the remote config does not validate"; test de que el fichero del repo valida) |
| 3 | Contrato | `wasteGuide: wasteGuideFileSchema.optional()`; tests "accepts a v1 manifest without wasteGuide" y "a null wasteGuide" rechazado. **Tras el merge hace falta fijar la copia de la app (1.7)** |
| 4 | Referencia | `pagesReader` (`src/publishedSite.ts`): `download` con `PAGES_HOSTS`, HTTPS, timeout, tope de 1 MiB; 404 → primera publicación (null), otro error → falla (tests en `publishedSite.test.ts`). El manifiesto publicado es la referencia de la caída y de `--accept-drop` dentro de `bun site` (ver decisión 1). No valida / esquema futuro / JSON roto → sin publicar (`site.test.ts`). Categoría que falla: entrada y fichero anteriores ("keeps the previous entry and file…", "keeps every category of a failed source"). Base vieja: el pipeline escribe en una carpeta temporal nueva y solo se copian sus bases ("never publishes a database left in the work folder…") |
| 5 | Conservación de 7 días | `src/retention.ts` + `v1/files.json` (decisión 2). Tests: `retention.test.ts` (límite exacto: 7 días menos 1 ms se queda, 7 días se va; renovación) y `site.test.ts` "keeps the files of earlier manifests for 7 days…" en tres ejecuciones. Cada fichero conservado se baja del sitio y se comprueba su hash. Límite de 1 GB: `SITE_MAX_BYTES` y test. Con datos reales, 5,6 MB por versión |
| 6 | Fallos | `bun site` sale con 1 si falla una fuente, una categoría o un fichero conservado, pero deja el sitio listo (`ready=true`) y el workflow lo publica; `report` abre o comenta el único issue abierto con `datos`, también si falla el deploy o el build revienta. Texto escapado y cortado a 300 caracteres (`escapeText`, también los errores de cabecera) y cuerpo hasta 60.000 (`siteReport.test.ts`) |
| 7 | Medición de Pages | **No se puede antes del merge**: hace falta Pages activado y la primera publicación. Queda en `docs/architecture.md` ("Medición de Pages") el hueco y el comando. Decisión de no comprimir documentada |
| 8 | 60 días | Job `keepalive`: `gh api --method PUT repos/$GH_REPO/actions/workflows/publish-data.yml/enable` en cada ejecución. `docs/architecture.md` ("Frescura") dice que la comprobación diaria vive en un repo privado, sin enlazarlo ni nombrarlo |
| 9 | Duplicados entre fuentes | Decisión 3. `quality.test.ts` "keeps places of two sources with the same coordinates and address"; documentado en `docs/architecture.md`, paso 5 |
| 10 | Pruebas | Tests citados arriba con `fixtures/300276/reference.csv` y sus copias rotas; `bun site` monta el sitio en local. Ejecutado con datos reales: `bun site --site <tmp>/siteA` (Pages da 404 → primera publicación; 8 categorías, 5.643.678 bytes) y `bun site --site <tmp>/siteB --previous <tmp>/siteA --file 300276=fixtures/300276/reference.csv` (las cinco categorías de 300276 y vidrio caen y salen como `previous`) |
| 11 | Cierre | `pre-pr` hecha (abajo), `./init.sh` en verde (496 tests). Falta el `reviewer` |

## Decisiones

1. **La referencia se baja dentro de `bun site`**, no en un paso del
   workflow que luego pase `--reference`. Mismo efecto (la misma descarga
   con `download`, hosts, timeout y tope, y la misma validación que
   `--reference`), sin un fichero intermedio y con el mismo manifiesto para
   la referencia, la versión anterior de lo que falla y la conservación. El
   criterio dice literalmente "lo pasa al pipeline como --reference": **no
   lo he editado** porque no es un cambio de Ignacio; si lo da por bueno,
   que se marque en `feature_list.json`. `bun pipeline --reference` sigue
   igual, ahora con tope de 1 MiB.
2. **Antigüedad de los ficheros: índice `v1/files.json`** con
   `lastListedAt` (la última vez que el fichero estaba en el manifiesto
   vivo). Los del manifiesto que se sustituye y los del nuevo quedan con la
   fecha de la ejecución (estaban vivos hasta ahora, aunque el manifiesto
   tenga días si hubo ejecuciones fallidas); los demás conservan la suya;
   se publica lo de menos de 7 días. Pages no lista ficheros ni da fechas
   fiables, y el `generatedAt` del manifiesto anterior subestimaría la
   edad. El índice no es un contrato (la app no lo lee) y se valida con Zod
   al leerlo.
3. **Duplicados exactos solo dentro de una fuente.** Dos fuentes de la
   misma categoría son dos servicios (vidrio con publicidad y vidrio normal,
   pilas en mupi y en marquesina, puntos limpios de tipos distintos): se
   quedan los dos y salen como coordenadas repetidas. Datos reales del
   2026-12-04: los dos duplicados exactos son de 300276 y no hay ninguno
   entre fuentes, así que no cambia ninguna cifra.
4. **Una fuente fallida hace fallar sus categorías** (nuevo campo
   `categories` en cada fuente). Sin esto, si falla 200284 se publicarían
   los puntos limpios sin los 16 fijos, o el vidrio sin 300232, sin que la
   regla del 20 % lo note. Es lo que pide el objetivo 2 ("sigue la última
   versión válida") y el criterio 6 ("las categorías correctas"), pero no
   está escrito tal cual en los criterios: **que Ignacio lo confirme**.
5. `sourceModifiedAt` sin fecha de ninguna fuente (copia del repo o
   fichero local) = `generatedAt`. Hoy solo afecta a ejecuciones locales:
   battery tiene la fecha de 300384.
6. `minAppVersion` `1.0.0` en las dos plataformas (la versión actual de la
   app): no obliga a actualizar a nadie.
7. Un fichero antiguo que no se puede bajar o no cuadra con su hash sale en
   "Publication errors" y la ejecución termina en error, pero se publica el
   resto; uno que necesita el manifiesto nuevo para la publicación entera.
8. `bun site` no vacía una carpeta que no sea un sitio y rechaza
   `--previous` igual a `--site`.
9. `@` se escapa en resúmenes e issues (pasada de seguridad): evita
   menciones a cuentas desde texto de las fuentes.

## Pasada pre-PR

### Corregido
- `src/constants/summary.ts` — `@` escapado (menciones en el issue).
- `src/site.ts`, `src/siteCli.ts`, `src/errors.ts` — si el sitio falla tras
  el pipeline, el resumen y el issue conservan el informe por fuente y
  categoría (`SiteError`).
- `src/fetchSource.test.ts` — tests de `--file`.
- Simplificaciones: `HTTP_NOT_FOUND` a `src/constants/download.ts`,
  `recordModifiedAt`, sin ternario anidado ni `?? ''` en `siteReport.ts`.

### Anotado, sin corregir
- Caché de Pages (`max-age=600`): si una ejecución empieza menos de 10
  minutos después de otro despliegue, podría leer un manifiesto e índice
  antiguos y no conservar los ficheros del manifiesto vivo. Depende de si
  Pages purga su CDN al desplegar; se puede comprobar en la medición tras
  la primera publicación y, si hace falta, añadir un parámetro anti-caché.
- La conservación y el índice solo conocen bases (`DATASET_PATH_PATTERN`):
  la 1.16 tiene que añadir la tabla de residuos.
- Un fallo de red puntual al bajar un fichero antiguo lo saca del índice
  para siempre (404 para una app que lo tenga en un manifiesto viejo).
- El entorno `github-pages` solo despliega desde `main`: un
  `workflow_dispatch` desde una rama `fix/` fallará en `deploy`.
- Si Pages devolviera 404 por error para el manifiesto, la ejecución se
  tomaría como primera publicación (sin referencia ni conservación).
- Reutilizaciones menores no hechas (decodificador UTF-8 estricto,
  comparador de cadenas, `errorMessage`): tocarían código anterior a la
  rama.
- `escapeText` sigue sin evitar que una URL suelta sea un enlace
  (`docs/security.md`, "Anotados").

### Descartado
- Ninguno.

### Verificación
- `./init.sh`: en verde (496 tests).

## Para Ignacio

1. **La fuente 204410 (ropa) falla hoy**: el portal la actualizó el
   2026-12-04 y `LATITUD`/`LONGITUD` vienen con punto decimal en lugar de
   coma (570 de 570 filas descartadas). Con la 1.5, ropa no se publicaría
   en la primera ejecución y se abriría el issue. Arreglo propuesto en una
   rama `fix/`: `decimalColumns` `'either'` en 204410.
2. Confirmar la decisión 4 (fuente fallida → sus categorías conservan la
   versión anterior) y la 1 (referencia dentro de `bun site`; si vale, que
   se marque el criterio).
3. Tras el merge: activar Pages (Settings → Pages, Source: GitHub
   Actions), lanzar `gh workflow run publish-data.yml`, hacer la medición
   del criterio 7 y comprobar que `keepalive` funciona con el
   `GITHUB_TOKEN`.
4. El contrato cambia (`wasteGuide` opcional): PR en la app para fijar la
   copia (1.7).
5. El JSON Schema de los contratos que mencionaba `architecture.md` no
   estaba en los criterios: lo he dejado como pendiente en el doc.
