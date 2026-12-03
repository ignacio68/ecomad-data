---
name: typescript-data
description: Convenciones de TypeScript estricto en ecomad-data (tsconfig.json, biome.json y docs/conventions.md) con Bun y sin React - dónde van constantes y tipos, imports, exports, Zod, contratos y coordenadas. Úsala al crear o cambiar cualquier fichero .ts, al definir tipos o al corregir un error de tsc o un aviso de Biome.
---

# TypeScript en ecomad-data

Origen: adaptada de la skill `typescript-ecomad` de ecomad-app, sin React,
Expo ni alias, con Bun y la convención de `constants/` y `types/`. Mandan
`tsconfig.json`, `biome.json` y `docs/conventions.md`; si algo de aquí no
coincide, mandan ellos.

## Configuración

- `tsconfig.json`: `strict: true`, `module: preserve`,
  `moduleResolution: bundler`, `target`/`lib` `ESNext`, `noEmit`, tipos de
  Bun (`types: ["bun"]`). Sin DOM ni JSX. Activar más flags estrictos
  (`noUncheckedIndexedAccess`…) es una decisión de Ignacio.
- Comprobar: `bun typecheck` (tsc con `bun --bun`, sin Node) y
  `./init.sh` antes de cerrar.
- APIs de Bun cuando las hay (`Bun.file`, `Bun.CryptoHasher`,
  `bun:sqlite`, `bun:test`); `node:fs`, `node:path` y `node:util` también
  valen en `src/`. **Nunca en `contracts/`**, que solo importa `zod` y
  ficheros de `contracts/`.

## Dónde va cada cosa

- Constantes con significado (límites, tiempos, tamaños, patrones, URLs,
  hosts, tablas de códigos) en `constants/<tema>.ts`, en
  `UPPER_SNAKE_CASE`, con la unidad en el nombre (`RETRY_DELAY_MS`).
- Tipos escritos a mano (interfaces, uniones) en `types/<tema>.ts`. Los
  tipos de un esquema Zod salen de él con `z.infer` y se quedan junto al
  esquema.
- Lo propio de una sola fuente, en su declaración de `src/sources/`
  (skill `add-source`).
- Tests junto al fichero (`write-tests`).

## Imports y exports

- Rutas relativas **sin extensión** (`./parse`, `../types/source`): la app
  copia `contracts/` y lo empaqueta con Metro.
- **Sin barrel files** (`noBarrelFile`, `noReExportAll`): se importa del
  fichero de origen.
- `import type` para lo que solo es tipo; Biome ordena los imports
  (`bun check:fix`).
- Exports con nombre; nada de `export default`. No exportes lo que solo usa
  el propio fichero.

## Tipos

- **Nada de `any`**. Para datos de fuera, `unknown` y Zod. El portal es
  entrada no confiable (`docs/security.md`): fila cruda → `rowSchema`,
  lugar → `placeSchema`, fila → `placeRowSchema`, JSON de CKAN → su
  esquema.
- `interface` para objetos; `type` para uniones, tuplas y utilidades.
  Uniones de literales u objetos `as const` para conjuntos cerrados, sin
  `enum`.
- Sin aserciones para tapar errores (`as unknown as T`, `!`). La única
  aceptada es la de `defineSource`, que borra el tipo de la fila después de
  que `rowSchema` la haya validado. En tests, para datos parciales.
- Sin `@ts-ignore`; `@ts-expect-error` solo con el motivo.
- Coordenadas en GeoJSON siempre **`[lng, lat]`**, WGS84.
- Orden determinista: compara cadenas por unidades de código
  (`a < b`), no con `localeCompare`, en todo lo que acabe en una base o en
  un hash.

## Estilo

- Código, nombres y comentarios en inglés; comentarios solo para el "por
  qué".
- Formato de Biome: tabulaciones, 80 columnas, comillas simples, sin punto
  y coma. No se formatea a mano: `bun check:fix`.
- Sin `console.log` (`noConsole`): la CLI escribe con
  `process.stdout.write`; `console.warn` y `console.error` solo para
  fallos reales.
- Errores que hacen fallar una fuente: `SourceError` o `DownloadError`
  (`src/errors.ts`), con un mensaje que no vuelca el contenido de la
  fuente.
