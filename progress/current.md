# Estado actual

Quien trabaja lo actualiza al terminar cada paso. Solo la feature en curso;
el backlog está en los issues de este repo (`gh issue list`) y la historia
en `progress/history.md`.

**Feature:** ninguna en curso en este repo. La 1.2 se está cerrando desde
el repo de la app (privado), donde están sus criterios y su seguimiento;
las features del pipeline se siguen aquí a partir de la 1.3.

**Última actualización:** 2026-12-03

## Siguiente paso

La 1.3 (fuentes restantes de la v1): crear su entrada en
`feature_list.json` con los criterios acordados con Ignacio, su rama
`feature/1.3-<name>` desde `main` y usar la skill `add-source`.

## Última verificación

| Comprobación | Resultado |
| --- | --- |
| `./init.sh` | En verde el 2026-12-03 (1.2, rama `feature/1.2-data_harness`), también con un `PATH` sin Node |
| CI | `init.sh`, `gitleaks` y `bun audit` en verde en el PR #1 |
| `probe-sources.yml` | 2026-12-03, dos ejecuciones: HTTP 200 y las mismas bases en las dos |
