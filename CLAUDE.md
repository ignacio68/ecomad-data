# CLAUDE.md

ecomad-data: pipeline de datos de Ecomad, una app móvil (repo privado) que
localiza servicios ecológicos de Madrid. Baja los datos abiertos de
datos.madrid.es, los valida con Zod, genera una base SQLite por categoría y
los publica en GitHub Pages con un manifiesto. También es la fuente de los
contratos Zod que copia la app.

Qué leer y cuándo: [AGENTS.md](AGENTS.md).

## Stack

- **Solo Bun**, con la versión fijada en un único sitio: `packageManager`
  de `package.json` (hoy `bun@1.3.3`). Es el entorno de ejecución, el
  gestor de paquetes, los tests (`bun test`) y SQLite (`bun:sqlite`). El
  repo no necesita Node: Biome y tsc se lanzan con `bun --bun`, y el CI no
  instala Node.
- TypeScript estricto, Biome (lint y formato), Zod, `csv-parse`.
- GitHub Actions para el CI y, desde la 1.5, para publicar.

## Comandos

```bash
bun install --ignore-scripts   # Dependencias (nunca con scripts de instalación)
./init.sh                      # Biome, tsc, bun test, rutas de los docs y feature_list.json
bun check                      # Biome (lint + formato)
bun check:fix                  # Biome con correcciones
bun typecheck                  # tsc --noEmit
bun test                       # Todos los tests
bun test <ruta>                # Un fichero o carpeta
bun pipeline                   # Descarga las fuentes y escribe out/<categoría>.db
bun pipeline --file 300276=fixtures/300276/reference.csv   # Desde un fichero local
bun site                       # Monta en out/site el sitio de Pages, sin publicar
bun site --site out/b --previous out/site   # Segunda ejecución sobre un sitio montado antes
```

## Reglas duras

- **Una feature cada vez**: la de `feature_list.json`, en su rama
  `feature/<id>-<name>` creada desde `main`, con PR a `main`.
- **Nunca** commit ni push a `main`: está protegida y solo se entra por PR
  con `init.sh`, `gitleaks` y `bun audit` en verde. El merge lo hace la
  sesión principal cuando Ignacio lo confirma.
- Una feature no se cierra sin el veredicto del subagente `reviewer` en
  `progress/review_<id>.md` y `./init.sh` en verde. Nadie da por buena su
  propia revisión.
- **Contratos** (`contracts/`): solo importan `zod` y otros ficheros de
  `contracts/`, con rutas relativas. La app copia la carpeta y rechaza
  cualquier otro import ([docs/architecture.md](docs/architecture.md),
  "Relación con la app").
- **Sin secretos** en el repo ni en los workflows. Datos externos siempre
  validados con Zod, solo HTTPS a hosts permitidos
  ([docs/security.md](docs/security.md)). Toda feature pasa esa revisión.
- No leer ni editar `.env*`, `.npmrc`, `*.pem`, `*.key`, `*.p8`, `*.p12`,
  keystores ni `credentials*.json`.
- Commits en inglés, formato `type: description`, sin líneas
  `Co-Authored-By`. Documentación en español; código, identificadores y
  comentarios en inglés.
- Si un criterio de aceptación no se puede cumplir o no encaja con el
  repo, se dice en lugar de forzarlo. Si Ignacio cambia un criterio, se
  edita en `feature_list.json` en ese momento, marcado
  ([docs/conventions.md](docs/conventions.md), "Criterios de aceptación").
