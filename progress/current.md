# Estado actual

Quien trabaja lo actualiza al terminar cada paso. Solo la feature en curso;
el backlog está en los issues de este repo (`gh issue list`) y la historia
en `progress/history.md`.

**Feature:** 1.5 (ignacio68/ecomad-app#73, publicación en GitHub Pages),
en curso en la rama `feature/1.5-pages_publication`. Criterios acordados con
Ignacio el 2026-12-04 en `feature_list.json`.

**Última actualización:** 2026-12-04

## Siguiente paso

Implementación terminada y pasada `pre-pr` hecha (`progress/impl_1.5.md`).
Siguiente: revisión con el subagente `reviewer`. Pendiente para Ignacio:
la fuente 204410 falla desde el 2026-12-04 (punto decimal) y las
decisiones 1 y 4 del impl.

## Última verificación

| Comprobación | Resultado |
| --- | --- |
| `./init.sh` | En verde el 2026-12-04 (1.5, rama `feature/1.5-pages_publication`, 496 tests) |
| `bun site` (datos reales) | 2026-12-04: Pages da 404 (primera publicación), 8 categorías y 5.643.678 bytes; 204410 falla (punto decimal), ropa sin publicar |
| `bun pipeline` (descarga real) | 2026-12-03, 1.4 ronda 2: diez fuentes ok, sin fallos de calidad; descartes 1 en 300232 y 1 en 300384, 0 fuera del término; 1 duplicado exacto en glass y en paper; 1 aviso de filas lejanas y 5 de coordenadas repetidas; 882 lugares con textos limpiados, mismos ids |
| CI | `init.sh`, `gitleaks` y `bun audit` en verde en el PR #1 |
| `probe-sources.yml` | 2026-12-03, tras el merge de la 1.3: las diez fuentes `ok` (HTTP 200 en las nueve descargadas) |
