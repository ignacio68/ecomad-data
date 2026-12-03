# Estado actual

Quien trabaja lo actualiza al terminar cada paso. Solo la feature en curso;
el backlog está en los issues de este repo (`gh issue list`) y la historia
en `progress/history.md`.

**Feature:** ninguna en curso. La 1.3 se cerró el 2026-12-03
(`progress/history.md`). La siguiente es la 1.4 (reglas de calidad,
ignacio68/ecomad-app#72).

**Última actualización:** 2026-12-03

## Siguiente paso

La 1.4: crear su entrada en `feature_list.json` con los criterios
acordados con Ignacio y su rama `feature/1.4-<name>` desde `main`. Tener en
cuenta la #5 (filas de una misma dirección lejos entre sí).

## Última verificación

| Comprobación | Resultado |
| --- | --- |
| `./init.sh` | En verde el 2026-12-03 (1.3 ronda 2, rama `feature/1.3-v1_sources`, 387 tests) |
| `bun pipeline` (descarga real) | 2026-12-03, 1.3 ronda 2: diez fuentes ok, descartes 1 en 300232 y 1 en 300384, 0 puntos limpios sin `openingHours` |
| CI | `init.sh`, `gitleaks` y `bun audit` en verde en el PR #1 |
| `probe-sources.yml` | 2026-12-03, dos ejecuciones: HTTP 200 y las mismas bases en las dos |
