---
name: write-tests
description: Cómo escribir tests con bun test en ecomad-data - dónde van, qué probar en contratos, descarga, parseo, fuentes y bases, ficheros de referencia, fetch falso y bases temporales. Úsala al crear o cambiar un *.test.ts o al decidir qué probar.
---

# Escribir tests en ecomad-data

Origen: adaptada de la skill `write-tests` de ecomad-app, con `bun test` en
lugar de Jest y sin componentes. El objetivo no es la cobertura sino
detectar cada riesgo con el test más barato.

## Dónde y cómo

- Junto al fichero que prueba: `parse.ts` → `parse.test.ts`,
  `contracts/validators/placeValidators.ts` → `placeValidators.test.ts` en
  la misma carpeta. Sin carpetas `__tests__`.
- `import { describe, expect, it } from 'bun:test'` (también `afterEach`,
  `mock`). API tipo Jest: `it.each`, `toEqual`, `toMatchObject`,
  `toThrow`, `rejects`.
- Ejecutar: `bun test` (todos) o `bun test <ruta>`. Lo lanza `./init.sh`.
- Títulos en inglés, en presente, que digan el comportamiento
  (`fails the source when more than 2 % of the rows are discarded`).

## Qué probar

| Qué | Cómo |
| --- | --- |
| Contratos (`contracts/validators/`) | Un dato válido y uno roto por regla (límites a cada lado, formatos, tipos); ida y vuelta lugar → fila → lugar. Son la fuente de la app: un hueco aquí llega a ella |
| Descarga | `fetcher` falso (`Fetcher` de `src/types/download.ts`) y `sleep` que no espera: HTTPS y hosts, cada redirección, tope de tamaño declarado y leído, reintentos solo donde tocan, timeout, cabeceras enviadas. **Nunca red real en los tests** |
| Parseo | Textos CSV pequeños escritos en el test: BOM, bytes inválidos, comillas, multilínea, decimales, cabeceras rotas |
| Fuente | Filas sintéticas con el esquema crudo (`rowSchema.parse`) y `mapRows`: cada categoría, valor desconocido, agrupación, id estable, regla de filas que discrepan con la entrada en dos órdenes (skill `add-source`) |
| Validación y umbral | Fuente de prueba con `defineSource`: el límite exacto (2 % pasa, más falla) |
| Bases | Directorio temporal (`mkdtempSync` en `tmpdir()`, borrado en `afterEach`), filas leídas con `bun:sqlite` y validadas con `placeRowSchema`, mismos bytes con la entrada en otro orden |
| Punta a punta | `fixtures/<id>/reference.csv` → `runPipeline` → bases, y cada copia rota falla con su mensaje (`src/pipeline.test.ts`) |
| Resumen | Escapado del texto que viene de la fuente |

- Datos de los tests: números y textos literales están bien (excepción de
  "sin números mágicos"). Coordenadas dentro de Madrid y en `[lng, lat]`.
- Un fichero de referencia se lee, nunca se escribe desde un test; las
  salidas van al directorio temporal, nunca a `out/` ni a `fixtures/`.
- Sin mocks de módulos cuando basta con inyectar la dependencia (como
  `fetcher` en `download`).
