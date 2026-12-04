# Verificación

Cómo saber si el repo está sano antes de cerrar una feature.

## Requisitos

**Solo Bun**, en la versión de `packageManager` de `package.json` (hoy
`bun@1.3.3`), el único sitio donde se fija. El repo no necesita Node: los
scripts de `package.json` lanzan Biome y tsc con `bun --bun`, que los
ejecuta con Bun aunque sus binarios digan `#!/usr/bin/env node`.
Comprobado en la 1.2 con un `PATH` sin Node: `./init.sh` en verde. El CI
tampoco instala Node (sin `setup-node` ni `.nvmrc`).

## `init.sh`

Único comando que dice si el repo está sano, en local y en CI. Sale con
código distinto de 0 si algo falla. Comprueba, en este orden:

1. Bun está instalado y su versión coincide con `packageManager` de
   `package.json` (leída con `bun -e`, sin Node).
2. Las dependencias están instaladas (`biome` y `tsc` en
   `node_modules/.bin`). Si no: `bun install --ignore-scripts`.
3. `feature_list.json` no tiene más de una feature `in_progress`.
4. Biome (`bun check`), tsc (`bun typecheck`), `bun test` y las rutas
   citadas en los docs (`scripts/check-doc-refs.sh`, abajo). Ejecuta todos
   aunque falle alguno y al final dice cuáles han fallado.

Los pasos 1 a 3 cortan la ejecución si fallan.

### Rutas citadas en los docs

`scripts/check-doc-refs.sh` (adaptado del de ecomad-app) recorre
`AGENTS.md`, `CLAUDE.md`, `README.md`, `docs/*.md`, los `SKILL.md` de
`.claude/skills/` y `.claude/agents/*.md`, y falla si citan una ruta del
repo que no existe:

- Los enlaces markdown relativos (`[texto](ruta)`), resueltos desde la
  carpeta del doc; sin `http(s)://`, `mailto:` ni anclas sueltas.
- Las rutas entre comillas invertidas, sin espacios, que empiezan por
  `src/`, `contracts/`, `docs/`, `fixtures/`, `scripts/`, `progress/`,
  `.claude/` o `.github/`, o que son un fichero conocido de la raíz. Se
  ignora un `:<línea>` final.

No comprueba rutas con `<…>`, `*`, `{` o `…` (placeholders), rutas
ignoradas por git (`out/`) ni rutas dentro de bloques de código. Una ruta de
la app se cita con su URL de GitHub o sin la carpeta.

## Fallos conocidos

Ninguno. Una feature no puede añadir fallos nuevos.

## Tests

`bun test` (API tipo Jest de `bun:test`), junto al fichero que prueban.
Cómo escribirlos: skill `write-tests`. Los de punta a punta van del fichero
de referencia a las bases (`src/pipeline.test.ts`).

## CI (GitHub Actions)

`ci.yml` corre en cada PR hacia `main` y en cada push a `main`. Tres jobs,
que son los checks obligatorios de la protección de `main`:

| Job | Qué hace |
| --- | --- |
| `init.sh` | `./init.sh` |
| `gitleaks` | Escanea el repo y todo el historial con gitleaks 8.30.1 (binario de la release, comprobado por SHA-256), con `--redact` |
| `bun audit` | `bun audit --audit-level=high`: falla con vulnerabilidades altas o críticas |

- Bun sale de `packageManager` de `package.json` (`oven-sh/setup-bun` con
  `bun-version-file: package.json`, que en el commit fijado lee
  `packageManager`).
  Sin Node.
- Actions fijadas por SHA de commit, `permissions: contents: read`,
  `persist-credentials: false` e instalación con
  `bun install --frozen-lockfile --ignore-scripts`.

`publish-data.yml` publica los datos en GitHub Pages dos veces al día y
a mano (`gh workflow run publish-data.yml`, con
`-f accept_drop='<categoría> …'` para aceptar una caída). Solo corre desde
`main` y con Pages activado en Settings → Pages (Source: GitHub Actions).
Qué hace y con qué permisos: [architecture.md](architecture.md), "Pasos
del pipeline". Para probarlo sin publicar, `bun site` monta el mismo sitio
en una carpeta (`out/site` por defecto); con `--previous <carpeta>` lee
como sitio publicado otro montado antes, en lugar de Pages, para probar
una segunda ejecución (conservación y versión anterior de lo que falla).

`probe-sources.yml` es manual (`workflow_dispatch`): ejecuta el pipeline
desde un runner y deja en el resumen del job estado HTTP, bytes, hash y
filas de cada fuente. Sirve para comprobar que el portal no bloquea los
runners; no publica nada. Se lanza con
`gh workflow run probe-sources.yml` (solo existe en `main`).

### Protección de `main`

PR obligatorio, checks `init.sh`, `gitleaks` y `bun audit`, sin force push
ni borrado, también para administradores (desde la 1.2). Para verla:
`gh api repos/ignacio68/ecomad-data/branches/main/protection`.

## Permisos de Claude Code

En `.claude/settings.json` (versionado); lo personal va en
`.claude/settings.local.json`, ignorado por git.

- **attribution** vacía: sin `Co-Authored-By` en commits ni PR.
- **allow**: las comprobaciones (`bun check`, `bun check:fix`,
  `bun typecheck`, `bun test`, `./init.sh`), `bun pipeline`, `git status`,
  `git diff`, `git log`, y lo que solo afecta a la rama de la feature:
  `git push origin feature/*` (con o sin `-u`), `gh pr create`,
  `gh pr view` y `gh pr checks`. Todo lo demás pregunta.
- **deny**: lectura y edición de `.env*`, `.npmrc`, `*.pem`, `*.key`,
  `*.p8`, `*.p12`, keystores y `credentials*.json`; `git push` hacia `main`
  (como rama, como destino de un refspec o forzado), `--all` y `--mirror`;
  `git diff --no-index` y `--output`.

Las reglas comparan el texto del comando: son una red de seguridad, no
sustituyen a la protección de `main` en GitHub.
