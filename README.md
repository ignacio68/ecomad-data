# ecomad-data

Data pipeline for [Ecomad](https://github.com/ignacio68/ecomad-app), a mobile
app that finds recycling and sustainability services in Madrid. It downloads
open data from the Madrid City Council portal, validates and normalises it,
and builds one SQLite database per category.

Today the pipeline runs locally and writes to `out/`. Publishing (manifest,
GitHub Pages and the scheduled workflow) comes later.

## Sources

| Source | Dataset | Format |
| --- | --- | --- |
| `300276` | [Contenedores de papel-cartón, envases, vidrio, orgánica y resto](https://datos.madrid.es/dataset/300276-0-contenedor-papel-carton-todos) | CSV, UTF-8 with BOM, `;`, decimal comma |

Each source is a declaration in `src/sources/`: dataset, stable download URL,
format, encoding, separator, decimal separator per column, raw row schema
(Zod) and mapping to places. Adding a source means writing its declaration
and adding it to `src/sources/registry.ts`.

## Data licence and attribution

The data comes from the [Madrid City Council open data portal
(datos.madrid.es)](https://datos.madrid.es) and is published under the
[Creative Commons Attribution 4.0 (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/)
licence. Source: Ayuntamiento de Madrid, datos.madrid.es. The reference files
in `fixtures/` are excerpts of that data, modified on purpose in the
`broken-*` copies.

The code is under the MIT licence (`LICENSE`).

## Contracts

`contracts/` holds the Zod contracts shared with the app (place and `places`
row, manifest and remote config, waste guide). They only import `zod`. The
app keeps a copy pinned to a commit of this repo.

## Development

Requires only Bun (version in `packageManager` of `package.json`); no Node.

```bash
bun install --ignore-scripts
./init.sh            # Biome, tsc and bun test
bun pipeline         # download, build out/<category>.db and print a summary
```

Options of `bun pipeline` (`src/cli.ts`):

- `--file <sourceId>=<path>`: read that source from a local file instead of
  downloading it; repeat it for several sources. Example:
  `bun pipeline --file 300276=fixtures/300276/reference.csv`.
- `--out <dir>`: where to write the databases (default `out`).
- `--summary <path>`: also append the markdown summary to that file (the
  probe workflow passes `$GITHUB_STEP_SUMMARY`).

It exits with an error if any source fails.

Work goes in `feature/<id>-<name>` branches with a pull request to `main`.
