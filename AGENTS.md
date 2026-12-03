# AGENTS.md

Mapa del repo para agentes: qué leer y cuándo. Las reglas duras están en
[CLAUDE.md](CLAUDE.md). Este repo se trabaja sin la app: todo lo necesario
está aquí, y lo que es de la app se enlaza.

## Al empezar una sesión

1. `progress/current.md`: en qué punto se quedó el trabajo.
2. `feature_list.json`: la feature en curso (`status: in_progress`), sus
   criterios de aceptación y `rules`.
3. Comprobar que la rama actual es `feature/<id>-<name>` de esa feature.

## Dónde va cada cosa

Cada regla vive en un solo sitio; los demás enlazan a él.

| Sitio | Qué va |
| --- | --- |
| `CLAUDE.md` | Stack, comandos y reglas duras |
| `AGENTS.md` | Este mapa, el ciclo de una feature, skills y subagentes |
| `docs/` | Las reglas del repo y su porqué |
| `.claude/skills/` | Cómo hacer una tarea concreta, aplicando `docs/` sin copiarlo |
| `.claude/agents/` | Subagentes `implementer` y `reviewer` |
| `progress/` | Estado de la feature en curso e historia de las cerradas |
| `feature_list.json` | Qué hay que hacer y cuándo está terminado |
| GitHub Issues de este repo | Backlog: pendientes, bugs, fuentes nuevas, decisiones abiertas (etiquetas en `docs/conventions.md`) |

## Qué leer según la tarea

| Cuándo | Fichero |
| --- | --- |
| Entender el pipeline, las fuentes, los contratos o la relación con la app | `docs/architecture.md` |
| Escribir código, nombrar ficheros, hacer commits o ramas | `docs/conventions.md` |
| Cualquier cambio que toque red, datos externos, dependencias, workflows o secretos | `docs/security.md` |
| Comprobar que el repo está sano | `docs/verification.md` |
| Añadir o cambiar una fuente de datos | Skill `add-source` |
| Saber qué se decidió en features anteriores | `progress/history.md` |
| Para qué sirve la app y qué tiene que cumplir | [outcomes.md de ecomad-app](https://github.com/ignacio68/ecomad-app/blob/main/docs/outcomes.md) |

## Ficheros de `progress/`

| Fichero | Quién lo escribe | Contenido |
| --- | --- | --- |
| `current.md` | Quien trabaja | Estado de la feature en curso; se actualiza al terminar cada paso |
| `impl_<id>.md` | Implementer | Ficheros creados o cambiados y cómo se ha comprobado cada criterio |
| `review_<id>.md` | Reviewer | Veredicto, criterios revisados y hallazgos de seguridad |
| `history.md` | Sesión principal, al cerrar | Una entrada por feature cerrada y sus decisiones |

## Ciclo de una feature

1. La sesión principal marca la feature `in_progress` y crea su rama desde
   `main`.
2. Implementación (sesión principal o subagente `implementer`). Al
   terminar: `progress/impl_<id>.md` y `progress/current.md` al día, y la
   skill `pre-pr`.
3. Revisión con el subagente `reviewer`, que escribe
   `progress/review_<id>.md`.
4. Si pide cambios, se vuelve al paso 2.
5. Cierre, con el reviewer aprobando y `./init.sh` en verde: la sesión
   principal revisa las skills afectadas y, con el visto bueno de Ignacio,
   le **pregunta** si cierra la feature. Solo si lo confirma, la marca
   `done`, añade la entrada en `progress/history.md`, abre el PR a `main`
   y hace el merge con el CI en verde.

Si la feature cambia los contratos, después del merge hace falta un PR en
la app que vuelva a fijar su copia ([docs/architecture.md](docs/architecture.md),
"Relación con la app").

Las correcciones fuera de una feature van en ramas `fix/<descripción>` con
el mismo ciclo.

## Skills del proyecto

En `.claude/skills/`, versionadas. `add-source` es propia de este repo; las
demás están adaptadas de las de ecomad-app. El origen está al principio de
cada una.

| Skill | Cuándo |
| --- | --- |
| `add-source` | Declarar una fuente nueva o cambiar una: esquema crudo, mapeo, codificación, ficheros de referencia, copias rotas y tests |
| `typescript-data` | Al crear o cambiar un `.ts`, definir tipos o corregir un error de tsc o un aviso de Biome |
| `write-tests` | Al crear o cambiar un `*.test.ts` |
| `pre-pr` | Al terminar una feature o un `fix/`, antes del `reviewer` o del PR |

## Subagentes

- `.claude/agents/implementer.md`: implementa una feature.
- `.claude/agents/reviewer.md`: revisa una feature. No modifica código.
