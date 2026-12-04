# Estado actual

Quien trabaja lo actualiza al terminar cada paso. Solo la feature en curso;
el backlog está en los issues de este repo (`gh issue list`) y la historia
en `progress/history.md`.

**Feature:** ninguna en curso. La 1.5 se cerró el 2026-12-04
(`progress/history.md`).

**Última actualización:** 2026-12-04

## Siguiente paso

Primera publicación: Ignacio activa Pages (Settings → Pages → Source:
GitHub Actions) y se lanza `gh workflow run publish-data.yml`. Después,
medición de Pages (criterio 7 de la 1.5, `docs/architecture.md`) y
comprobar que `keepalive` funciona con el `GITHUB_TOKEN`.

## Última verificación

| Comprobación | Resultado |
| --- | --- |
| `./init.sh` | En verde el 2026-12-04 (1.5 rebasada sobre el arreglo de 204410, 497 tests) |
| `bun site` (datos reales) | 2026-12-04: Pages da 404 (primera publicación), 8 categorías y 5.643.678 bytes; 204410 falla (punto decimal), ropa sin publicar |
| `bun pipeline` (descarga real) | 2026-12-03, 1.4 ronda 2: diez fuentes ok, sin fallos de calidad; descartes 1 en 300232 y 1 en 300384, 0 fuera del término; 1 duplicado exacto en glass y en paper; 1 aviso de filas lejanas y 5 de coordenadas repetidas; 882 lugares con textos limpiados, mismos ids |
| CI | `init.sh`, `gitleaks` y `bun audit` en verde en el PR #1 |
| `probe-sources.yml` | 2026-12-03, tras el merge de la 1.3: las diez fuentes `ok` (HTTP 200 en las nueve descargadas) |
