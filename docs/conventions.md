# Convenciones

Reglas del código de ecomad-data. Adaptadas de las de ecomad-app, sin lo de
React ni la interfaz.

## Organización

```
contracts/{constants,types,validators}/   # Contratos compartidos con la app
src/                                      # Pipeline
src/constants/  src/types/                # Constantes y tipos del pipeline
src/sources/                              # defineSource, una fuente por fichero y registry.ts
fixtures/<fuente>/                        # Ficheros de referencia y copias rotas
data/<fuente>/                            # Copia incluida de una fuente que no se descarga, con su README
config/remote.json                        # Configuración remota que se publica en el manifiesto
scripts/                                  # Scripts del harness (bash)
```

- **Constantes en `constants/`**: todo número o texto con significado
  (límite, umbral, tiempo, tamaño, patrón, URL, host, tabla de códigos) va
  en una constante con nombre en `UPPER_SNAKE_CASE`, con la unidad en el
  nombre si la tiene (`DOWNLOAD_TIMEOUT_MS`), en
  `<raíz>/constants/<tema>.ts`. Excepciones: `0`, `1` y `-1` como valor
  neutro o índice, y los datos de los tests.
- **Tipos escritos a mano en `types/`**: interfaces y uniones que no salen
  de un esquema, en `<raíz>/types/<tema>.ts`. Los tipos que salen de un
  esquema Zod (`z.infer`) se quedan junto al esquema.
- **Esquemas Zod de los contratos en `contracts/validators/`**, con sus
  `z.infer` y las funciones puras del contrato (`placeToRow`,
  `parseManifest`).
- **Lo propio de una sola fuente se queda en su declaración**
  (`src/sources/<fuente>.ts`): el esquema crudo, su tipo, la tabla de tipos
  de la fuente a categorías y las funciones de mapeo. Si otra fuente lo
  necesita, pasa a `src/constants/` o a un módulo de `src/`
  (`madridAreas.ts` es el ejemplo: lo usarán varias fuentes).
- **SQL junto al código que lo ejecuta** (`writeDatabases.ts`): no es una
  constante con significado propio.
- **Tests co-localizados**: `parse.ts` → `parse.test.ts`;
  `contracts/validators/placeValidators.ts` →
  `contracts/validators/placeValidators.test.ts`. Los de punta a punta del
  pipeline, en `src/pipeline.test.ts`.
- **Sin barrel files**: nada de `index.ts` que reexporta (`noBarrelFile` y
  `noReExportAll` en error). Se importa desde el fichero de origen.
- **Imports relativos sin extensión** (`./parse`, `../types/source`). La
  app copia `contracts/` y la empaqueta con Metro; sin extensión funciona en
  los dos sitios.
- **`contracts/` solo importa `zod` y otros ficheros de `contracts/`**.
  Nunca `src/`, `node:*`, `bun:*` ni otras dependencias: la app lo
  rechaza al copiar.

## Estilo

- **Idioma**: código, identificadores, nombres de ficheros, títulos de
  tests y comentarios en inglés. Documentación (`docs/`, `progress/`,
  `AGENTS.md`, `CLAUDE.md`, skills) en español. Los datos de las fuentes
  (nombres de columna, direcciones, distritos) se dejan tal cual.
- **Biome** manda (`biome.json`, la misma configuración que la app sin lo
  de React y CSS): tabulaciones, 80 columnas, comillas simples, sin punto
  y coma. `bun check:fix` antes de dar algo por terminado.
- **Comentarios al mínimo**: solo el "por qué" que el código no puede decir
  (un caso borde, una restricción de una librería o de la fuente).
- **Sin `console.log`**: Biome (`noConsole`) solo admite `console.warn` y
  `console.error`. La CLI escribe su salida con `process.stdout.write`.
- **Errores**: `SourceError` (y `DownloadError`) para lo que hace fallar una
  fuente; el mensaje dice qué falló sin volcar contenido de la fuente.

## Datos externos

Todo lo que llega de fuera (CSV, respuestas del portal) se valida con Zod
antes de usarlo. Detalle en [security.md](security.md).

## Ramas

- **`main`** es la rama por defecto y la que publica (desde la 1.5). Está
  protegida: PR obligatorio con `init.sh`, `gitleaks` y `bun audit` en
  verde, sin force push ni borrado, también para administradores.
- **Una rama por feature**: `feature/<id>-<name>` desde `main`, con PR a
  `main`. Las correcciones fuera de una feature, en `fix/<descripción>`.
- Si una feature se parte en varias ramas apiladas, el PR de cada una va
  contra la anterior y se mezclan en orden.
- El merge lo hace la sesión principal cuando Ignacio lo confirma
  ([AGENTS.md](../AGENTS.md), "Ciclo de una feature").

## Backlog y etiquetas

El backlog son los issues de este repo (`gh issue list`), no `progress/`.
Etiquetas propias:

| Etiqueta | Para qué |
| --- | --- |
| `fuente` | Una fuente nueva o un cambio en una fuente del portal |
| `seguridad` | Hallazgos y mejoras de seguridad |
| `decision-ignacio` | Decisiones abiertas que necesitan a Ignacio |
| `datos` | Fallos de datos del workflow de publicación (los abre la Action desde la 1.5) |

Además las de GitHub por defecto (`bug`, `enhancement`, `documentation`…).

## Criterios de aceptación

- Los criterios de `feature_list.json` son la referencia del implementer,
  del reviewer y del cierre.
- **Si Ignacio cambia un criterio durante una feature**, quien trabaja lo
  edita en `feature_list.json` en ese momento, con la nueva redacción y el
  sufijo `[cambiado el AAAA-MM-DD: motivo]`. La decisión se anota también
  en `progress/impl_<id>.md` y, al cerrar, en `progress/history.md`.
- El reviewer comprueba contra el criterio vigente y avisa si una decisión
  de `progress/impl_<id>.md` cambia un criterio sin que
  `feature_list.json` lo refleje.

## Commits

- En inglés, `type: description` (`feat`, `fix`, `refactor`, `chore`,
  `docs`, `test`, `ci`), de 50 a 72 caracteres, sin `Co-Authored-By`
  (desactivado también en `.claude/settings.json`).
- Pequeños y enfocados; cada uno deja `./init.sh` en verde.
