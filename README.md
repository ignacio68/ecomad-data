# ecomad-data

Data pipeline for Ecomad, a mobile app (in a private repository) that finds recycling and sustainability services in Madrid. It downloads
open data from the Madrid City Council portal, validates and normalises it,
and builds one SQLite database per category.

A scheduled workflow (`.github/workflows/publish-data.yml`, twice a day)
publishes on GitHub Pages a manifest (`v1/manifest.json`, with the remote
config of `config/remote.json` inside) and one database per category
(`v1/<category>.<sha256>.db`). A category that fails keeps its previous
version, and the files of earlier manifests stay published for 7 days.

## Sources

| Source | Dataset | Format |
| --- | --- | --- |
| `300276` | [Contenedores de papel-cartón, envases, vidrio, orgánica y resto](https://datos.madrid.es/dataset/300276-0-contenedor-papel-carton-todos) | CSV, UTF-8 with BOM, `;`, decimal comma |
| `204410` | [Contenedores de ropa](https://datos.madrid.es/dataset/204410-0-contenedores-ropa) | CSV, UTF-8 with BOM, `;`, decimal point (comma until 2026-12-04), multiline fields |
| `300232` | [Contenedores de vidrio con publicidad](https://datos.madrid.es/dataset/300232-0-contenedores-vidrio-publicidad) | CSV, UTF-8 with BOM, `;`, decimal point |
| `300196` | [Contenedores de aceite vegetal usado](https://datos.madrid.es/dataset/300196-0-contenedor-aceitevegetal-usado) | CSV, ISO-8859-1 (read as windows-1252), `;`, decimal comma |
| `300384` | [Mupis de recogida de pilas](https://datos.madrid.es/dataset/300384-0-mupi-pilas) | CSV, UTF-8 with BOM, `;`, decimal point |
| `900003` | [Contenedores de pilas en marquesinas](https://datos.madrid.es/dataset/900003-0-contenedores-pilas-marquesinas) | XLSX hosted by the EMT; the pipeline reads a CSV copy kept in `data/900003/` |
| `200284` | [Puntos limpios fijos](https://datos.madrid.es/dataset/200284-0-puntos-limpios-fijos) | CSV, ISO-8859-1 (read as windows-1252), `;`, decimal point |
| `300101` | [Puntos limpios móviles](https://datos.madrid.es/dataset/300101-0-puntos-limpios-moviles) | CSV, UTF-8 with BOM, `;`, decimal comma or point in the same column |
| `900026` | [Puntos limpios móviles 24 horas](https://datos.madrid.es/dataset/900026-0-puntos-limpios-residuos) | CSV, UTF-8 with BOM, `;`, decimal comma |
| `300198` | [Puntos limpios de proximidad](https://datos.madrid.es/dataset/300198-0-puntos-proximidad) | CSV, UTF-8 with BOM, `;`, decimal point, multiline schedule text |

Each source is a declaration in `src/sources/`: dataset, stable download URL
(or the path of a copy kept in the repo), format, encoding, separator,
decimal separator per column, raw row schema (Zod) and mapping to places.
Adding a source means writing its declaration and adding it to
`src/sources/registry.ts`.

## Data licence and attribution

The data comes from the [Madrid City Council open data portal
(datos.madrid.es)](https://datos.madrid.es) and is published under the
[Creative Commons Attribution 4.0 (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/)
licence. Source: Ayuntamiento de Madrid, datos.madrid.es. The reference files
in `fixtures/` are excerpts of that data, modified on purpose in the
`broken-*` copies; `data/900003/` is a CSV conversion of the bus shelter
file and `data/300498/` a GeoJSON conversion of the municipal boundary.

The code is under the MIT licence (`LICENSE`).

## Contracts

`contracts/` holds the Zod contracts shared with the app (place and `places`
row, manifest and remote config, waste guide), split into `constants/`,
`types/` and `validators/`. They only import `zod` and other files of
`contracts/`. The app copies the whole folder, pinned to a commit of `main`.

## Development

Requires only Bun (version in `packageManager` of `package.json`); no Node.

```bash
bun install --ignore-scripts
./init.sh            # Biome, tsc, bun test, doc paths and feature list
bun pipeline         # download, build out/<category>.db and print a summary
```

Options of `bun pipeline` (`src/cli.ts`):

- `--file <sourceId>=<path>`: read that source from a local file instead of
  downloading it; repeat it for several sources. Example:
  `bun pipeline --file 300276=fixtures/300276/reference.csv`.
- `--out <dir>`: where to write the databases (default `out`).
- `--summary <path>`: also append the markdown summary to that file (the
  probe workflow passes `$GITHUB_STEP_SUMMARY`).
- `--reference <path>`: a manifest (the format of `contracts/`) whose
  `datasets[].count` is the reference of the drop check. Without it, no
  category is compared.
- `--accept-drop <category>`: accept a drop of more than 20 % in that
  category, which must be in the reference; repeat it for several. The
  summary shows it as `accepted`. A category with no places always fails.

Quality rules (details in `docs/architecture.md`, "Pasos del pipeline"):
places outside the municipality of Madrid are discarded and count towards
the 2 % limit of their source; a category with a repeated id or a drop of
more than 20 % against the reference fails and gets no database, and so do
the categories of a failed source; exact duplicates within one source are
merged and counted; rows of one place more than 100 m apart
and distinct places at the same coordinates are reported as warnings;
names and addresses lose quotes escaped twice and extra spaces, and every
comma gets no space before and one after.

It exits with an error if any source or category fails.

`bun site` (`src/siteCli.ts`) runs the pipeline against the published
manifest and builds in a folder the site that the workflow publishes; it
publishes nothing itself. Options: `--site <dir>` (default `out/site`),
`--previous <dir>` (read a site built before instead of GitHub Pages),
`--config <path>`, `--file`, `--accept-drop` and `--summary` as above, and
`--github-output <path>` for the workflow.

Work goes in `feature/<id>-<name>` branches with a pull request to `main`.

## Documentation

The project documentation is in Spanish: [CLAUDE.md](CLAUDE.md) (stack,
commands and hard rules), [AGENTS.md](AGENTS.md) (what to read and when, the
feature cycle) and [docs/](docs/architecture.md) (architecture, conventions,
security and verification).
