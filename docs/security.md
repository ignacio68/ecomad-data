# Seguridad

Adaptado de `docs/security.md` de ecomad-app al pipeline. El repo es
público, no tiene secretos y sus datos son públicos (CC BY 4.0), pero lo que
publica llega a todas las apps instaladas: un fichero mal formado o
manipulado aquí es una entrada no confiable allí. **El reviewer lee este
documento en cada revisión** y no aprueba una feature con hallazgos de
severidad alta sin resolver.

## Qué aplica

| Área | Riesgo concreto | Control |
| --- | --- | --- |
| Red | Descargar de un host que no es el portal, o en claro, también tras una redirección | Solo HTTPS a la lista de hosts de `src/constants/download.ts` (hoy `datos.madrid.es`), comprobada en cada salto (`redirect: 'manual'`); sin credenciales ni puerto en la URL. El sitio publicado (manifiesto, índice y ficheros conservados) se lee con la misma función y su propia lista, `PAGES_HOSTS` de `src/constants/site.ts` (solo `ignacio68.github.io`) |
| Datos de terceros | El CSV del portal es entrada no confiable: codificación rota, columnas cambiadas, valores fuera de rango, texto con marcado | Decodificación estricta, cabecera contra el esquema crudo, Zod en la fila cruda, contrato de lugar y contrato de fila antes de SQLite; tope de descartes del 2 % por fuente |
| Recursos | Una respuesta enorme o que no termina | Tope de tamaño por fuente y para metadatos (`Content-Length` y leyendo el cuerpo), timeout de petición y cuerpo, reintentos limitados. Del sitio publicado: manifiesto e índice hasta 1 MiB y cada base hasta el tope del contrato; `--reference` local, también hasta 1 MiB |
| Salida | SQL o nombres de fichero construidos con texto de la fuente | Sentencias preparadas con parámetros; el nombre del fichero sale de `category`, ya validada con `^[a-z][a-z0-9_]*$`. Las rutas que llegan del sitio publicado se validan con el patrón de rutas del contrato antes de leer o escribir |
| Resúmenes e issues | Texto del CSV en el resumen del job o en un issue (markdown, HTML, enlaces, comandos de workflow) | `escapeText` (`src/summary.ts`) corta el texto a 300 caracteres, pasa a entidades los caracteres de markdown y HTML (también `@`, para que un issue no mencione cuentas) y quita los saltos de línea antes de escribir; el cuerpo del issue tiene tope de 60.000 caracteres. El issue llega al job `report` como salida del job `build` (delimitador aleatorio) y por variable de entorno, nunca interpolado en el script |
| Contratos | Un contrato que importa algo más que `zod` llega a la app | `contracts/` solo importa `zod` y ficheros de `contracts/`; la app lo vuelve a comprobar al copiar y solo copia commits concretos |
| Dependencias | Un paquete comprometido o con vulnerabilidades | Mínimas y justificadas, versiones exactas, `bun.lock` en el repo, instalación siempre con `--ignore-scripts`, sin `trustedDependencies`; `bun audit` en el CI |
| GitHub Actions | Un workflow con más permisos de los que necesita o una action modificada | Actions fijadas por SHA de commit, `permissions` mínimos (`contents: read` salvo lo que pida la publicación), `persist-credentials: false`, sin secretos; los workflows que descargan del portal o publican nunca corren en PR. En `publish-data.yml`, permisos por job: el que ejecuta el pipeline solo tiene `contents: read`; `pages: write` e `id-token: write`, `issues: write` y `actions: write` van cada uno en un job que no toca datos de fuera. Las entradas de `workflow_dispatch` pasan por variable de entorno |
| Secretos | Un token en el repo o en un log | Ninguno hace falta; `gitleaks` en el CI sobre todo el historial; `.env*` ignorado y prohibido a los agentes |
| Privacidad | — | El pipeline no recibe datos de usuarios. El User-Agent es genérico (`ecomad-data-pipeline`), sin nombres ni correos |

## Dependencias

| Paquete | Para qué | Por qué |
| --- | --- | --- |
| `zod` | Contratos y validación | La misma versión que la app; los contratos se comparten |
| `csv-parse` | CSV con `;`, comillas y campos multilínea | Decisión de Ignacio (1.2). MIT, sin dependencias |
| `@biomejs/biome`, `typescript`, `@types/bun` (desarrollo) | Lint, formato y tipos | Las mismas versiones que la app; `@types/bun` de la versión de Bun |

Una dependencia nueva se justifica en `progress/impl_<id>.md` (para qué,
licencia, dependencias que arrastra, antigüedad de la versión) y se revisa
con esta tabla. Se prefiere una versión publicada hace al menos dos
semanas.

## Qué mira el reviewer en el diff

Solo hallazgos con confianza alta; no se reportan riesgos teóricos.

- **Red**: URLs `http://`, hosts fuera de la lista, redirecciones sin
  comprobar, `fetch` sin timeout ni tope de tamaño.
- **Datos externos**: contenido del portal usado sin pasar por Zod, o
  escrito en un resumen, un issue o un log sin escapar.
- **SQL**: texto concatenado en una consulta o en un nombre de fichero.
- **Contratos**: imports que no son `zod` ni `contracts/`.
- **Dependencias y CI**: paquetes nuevos sin motivo, versiones con alertas,
  `bun install` sin `--ignore-scripts`, actions sin SHA, permisos amplios,
  workflows de descarga o publicación con disparo `pull_request`.
- **Secretos y ficheros sensibles**: tokens o claves en código, tests,
  fixtures o docs; cambios en `.env*`, `.npmrc` o claves.

No se reportan: denegación de servicio contra el portal ni límites de
peticiones.

## Severidad

| Severidad | Ejemplo | Efecto |
| --- | --- | --- |
| Alta | Secreto en el repo, `http://` o host no permitido en la descarga, datos de la fuente sin validar antes de SQLite o del resumen, contrato que importa otra cosa | Bloquea la aprobación |
| Media | Dependencia con alerta conocida, action sin fijar por SHA, permisos de workflow de más | Se corrige o se anota con plan y fecha |
| Baja | Mejora de defensa en profundidad | Se anota (issue con la etiqueta `seguridad`) |

## Anotados

Hallazgos bajos de la revisión de la 1.2:

- `escapeText` no evita que una URL suelta se convierta en enlace en el
  resumen o en el issue. Resuelto en la 1.5 el otro punto: el texto se
  corta a 300 caracteres, también el error de la cabecera.
- Resuelto en la 1.5: una base de una ejecución anterior nunca se publica
  (`bun site` solo copia las bases que acaba de escribir en una carpeta
  temporal nueva) y una categoría que falla conserva su fichero publicado.
