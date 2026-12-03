# Historia

Una entrada por feature cerrada, con sus decisiones. La más reciente arriba.

## 1.3 — Resto de fuentes de la v1 (2026-12-03)

Aprobada por el `reviewer` en la segunda ronda (`progress/review_1.3.md`).

- Nueve fuentes nuevas, todas en `layer` `recycling`: ropa (`clothing`),
  vidrio con publicidad (`glass`, sin distinguirlo del de la 300276),
  aceite (`oil`), pilas en mupis y en marquesinas (`battery`, sin
  distinguirlas) y los cuatro tipos de punto limpio en `clean_point` con
  `kind` (`fixed`, `mobile`, `mobile_24h`, `proximity`). Decisión de
  Ignacio.
- Ropa, vidrio con publicidad, aceite y pilas llevan `units`, como la
  300276. Sin id en la fuente, el id es `<fuente>:<dirección
  normalizada>:<categoría>`; en 900026, con la dirección ampliada.
- Horarios con la sintaxis `opening_hours` de OpenStreetMap
  (`openingHours`) más el texto original (`scheduleText`), para poder
  filtrar "abierto ahora" en la app. Fijos con una regla fija, móviles
  desde sus columnas y proximidad con una tabla propia revisada a mano.
  Sin traducción, la clave se omite (el contrato no admite `null`) y el
  resumen avisa. Suposiciones e interpretaciones aceptadas por Ignacio,
  anotadas en la tabla. Saber qué días son festivos (`PH`) es de la app.
- Marquesinas (900003): copia CSV en `data/900003/`, convertida una vez del
  XLSX de la EMT sin dependencias, declarada con `defineBundledSource` y
  revisión anual.
- Parser: `decimalColumns` admite `'either'` (300101) e ignora espacios
  alrededor de un número (300198); una fuente declarada windows-1252 con
  contenido UTF-8 falla.
- Ejecución real: 10 fuentes, 2 descartes (vidrio sin coordenadas y una
  fila vacía en mupis); battery 1.891, clean_point 504 (todos con
  horario), clothing 567, glass 7.463, oil 120.
- Para la 1.4: filas de una misma dirección lejos entre sí (#5, Albufera
  250) y lugares distintos con coordenadas idénticas. Ids por dirección
  frágiles si el portal reescribe la dirección.

## 1.2 — Repo ecomad-data y pipeline base (2026-12-03)

Seguida desde el repo de la app (privado), donde están sus criterios, el
detalle de la implementación y las revisiones del `reviewer` (aprobada en
la sexta ronda). Esta entrada resume lo que importa a este repo. Las
features del pipeline se siguen aquí desde la 1.3.

- Repo público, MIT, `main` protegida (PR con `init.sh`, `gitleaks` y
  `bun audit`).
- Harness solo con Bun, fijado en `packageManager`; Biome y tsc con
  `bun --bun`, sin Node. CI con actions por SHA, `contents: read` e
  instalación con `--ignore-scripts`.
- Contratos movidos de la app a `contracts/`, separados en `constants/`,
  `types/` y `validators/`. La app copia la carpeta entera y solo acepta
  imports de `zod` o de la propia copia, fijada siempre a un commit de
  `main` (`git rev-parse origin/main`).
- Declaración de fuentes (`defineSource`) y fuente 300276 (contenedores):
  un lugar por `Código Situado` y tipo con `units`; manda la fila con el
  `Orden` más bajo si discrepan; distrito y barrio con sus códigos
  oficiales (`madridAreas.ts`). `Carga` no se publica (decisión de
  Ignacio).
- Descarga solo HTTPS a `datos.madrid.es` (también tras redirecciones),
  con timeout, tope y reintentos; decodificación estricta y cabecera
  comprobada; descarte con tope del 2 %; una base SQLite por categoría,
  determinista en la misma plataforma (no entre Linux y macOS).
- Con el CSV real: 44.245 filas, 0 descartes, 34.901 lugares. El portal no
  bloquea los runners (`probe-sources.yml`).
- Repo autosuficiente: `CLAUDE.md`, `AGENTS.md`, `docs/`, skills
  (`add-source`, `typescript-data`, `write-tests`, `pre-pr`), subagentes
  `implementer` y `reviewer`, `feature_list.json` y `progress/`. La
  documentación del pipeline, que estaba en la app, se movió aquí.
- Pendiente para la 1.4: limpieza de textos (comillas escapadas dos veces
  en direcciones). Para la 1.5: tope de longitud del mensaje de error de la
  cabecera y que una base de una ejecución anterior no se publique si su
  fuente falla.
