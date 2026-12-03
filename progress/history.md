# Historia

Una entrada por feature cerrada, con sus decisiones. La más reciente arriba.

## 1.2 — Repo ecomad-data y pipeline base (2026-12-03)

Seguida desde ecomad-app: criterios en su `feature_list.json`, detalle en
[impl_1.2.md](https://github.com/ignacio68/ecomad-app/blob/main/progress/impl_1.2.md)
y revisiones en `progress/review_1.2.md` de ese repo. Issue
ignacio68/ecomad-app#70.

- Repo público, MIT, `main` protegida (PR con `init.sh`, `gitleaks` y
  `bun audit`).
- Harness solo con Bun, fijado en `packageManager`; Biome y tsc con
  `bun --bun`, sin Node. CI con actions por SHA, `contents: read` e
  instalación con `--ignore-scripts`.
- Contratos movidos de la app a `contracts/`, separados en `constants/`,
  `types/` y `validators/`. La app copia la carpeta entera, fijada a un
  commit de `main`, y solo acepta imports de `zod` o de la propia copia.
- Declaración de fuentes (`defineSource`) y fuente 300276 (contenedores):
  un lugar por `Código Situado` y tipo con `units`; manda la fila con el
  `Orden` más bajo si discrepan; distrito y barrio con sus códigos
  oficiales (`madridAreas.ts`). `Carga` no se publica (decisión de
  Ignacio).
- Descarga solo HTTPS a `datos.madrid.es` (también tras redirecciones),
  con timeout, tope y reintentos; decodificación estricta y cabecera
  comprobada; descarte con tope del 2 %; una base SQLite por categoría,
  determinista en la misma plataforma (no entre Linux y macOS).
- Con el CSV real: 44.245 filas, 0 descartes, 34.901 lugares. El portal no
  bloquea los runners (`probe-sources.yml`).
- Repo autosuficiente: `CLAUDE.md`, `AGENTS.md`, `docs/`, skills
  (`add-source`, `typescript-data`, `write-tests`, `pre-pr`), subagentes
  `implementer` y `reviewer`, `feature_list.json` y `progress/`. Las
  secciones del pipeline de `docs/architecture.md` de la app se movieron
  aquí.
- Pendiente para la 1.4: limpieza de textos (comillas escapadas dos veces
  en direcciones). Para la 1.5: tope de longitud del mensaje de error de la
  cabecera y que una base de una ejecución anterior no se publique si su
  fuente falla.
