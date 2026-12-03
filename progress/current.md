# Estado actual

Quien trabaja lo actualiza al terminar cada paso. Solo la feature en curso;
el backlog está en los issues de este repo (`gh issue list`) y la historia
en `progress/history.md`.

**Feature:** 1.3 (resto de fuentes de la v1, ignacio68/ecomad-app#71), en
curso en la rama `feature/1.3-v1_sources`. Criterios acordados con Ignacio
el 2026-12-03 en `feature_list.json`.

**Última actualización:** 2026-12-03

## Siguiente paso

Ronda 2 hecha (`units`, anotaciones de la tabla de 300198, franjas de
200284; `progress/impl_1.3.md`, "Ronda 2"). Falta la segunda revisión del
subagente `reviewer`.

## Última verificación

| Comprobación | Resultado |
| --- | --- |
| `./init.sh` | En verde el 2026-12-03 (1.3 ronda 2, rama `feature/1.3-v1_sources`, 387 tests) |
| `bun pipeline` (descarga real) | 2026-12-03, 1.3 ronda 2: diez fuentes ok, descartes 1 en 300232 y 1 en 300384, 0 puntos limpios sin `openingHours` |
| CI | `init.sh`, `gitleaks` y `bun audit` en verde en el PR #1 |
| `probe-sources.yml` | 2026-12-03, dos ejecuciones: HTTP 200 y las mismas bases en las dos |
