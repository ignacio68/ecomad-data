# Estado actual

Quien trabaja lo actualiza al terminar cada paso. Solo la feature en curso;
el backlog está en los issues de este repo (`gh issue list`) y la historia
en `progress/history.md`.

**Feature:** 1.4 (reglas de calidad, ignacio68/ecomad-app#72), en curso en
la rama `feature/1.4-quality_rules`. Criterios acordados con Ignacio el
2026-12-03 en `feature_list.json`.

**Última actualización:** 2026-12-03

## Siguiente paso

Implementación con el subagente `implementer`.

## Última verificación

| Comprobación | Resultado |
| --- | --- |
| `./init.sh` | En verde el 2026-12-03 (1.3 ronda 2, rama `feature/1.3-v1_sources`, 387 tests) |
| `bun pipeline` (descarga real) | 2026-12-03, 1.3 ronda 2: diez fuentes ok, descartes 1 en 300232 y 1 en 300384, 0 puntos limpios sin `openingHours` |
| CI | `init.sh`, `gitleaks` y `bun audit` en verde en el PR #1 |
| `probe-sources.yml` | 2026-12-03, tras el merge de la 1.3: las diez fuentes `ok` (HTTP 200 en las nueve descargadas) |
