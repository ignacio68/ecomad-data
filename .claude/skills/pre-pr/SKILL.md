---
name: pre-pr
description: Pasada de calidad antes de pedir la revisión o abrir el PR de una rama hacia main en ecomad-data - revisión de código, revisión de seguridad con docs/security.md y simplificación sobre el diff de la rama, más ./init.sh. Úsala cuando la implementación de una feature o de una rama fix/ está terminada. No sustituye al reviewer.
---

# Pasada de calidad antes del PR

Origen: adaptada de la skill `pre-pr` de ecomad-app (que a su vez sale de
la del Oceanogràfic), con la rama base `main` y las comprobaciones del
pipeline. Tres pasadas sobre el diff, corrección de lo que es de la feature
e informe. **No es la revisión**: esa la hace siempre el subagente
`reviewer`, que escribe `progress/review_<id>.md`.

## 0. Contexto

1. Rama actual `feature/<id>-<name>` o `fix/<descripción>`; nunca `main`.
2. Lee la feature en `feature_list.json` y `docs/conventions.md`.
3. Diff contra la base (`main`, o la rama de la que sale si van apiladas):

   ```bash
   git log --oneline main..HEAD
   git diff main...HEAD
   git status
   ```

   Todo el diff: también `.claude/`, `docs/`, `.github/`, `fixtures/` y
   dependencias.

## 1. Revisión de código

Un subagente analiza el diff y devuelve una lista numerada:

- Errores de lógica y casos borde (filas vacías, columnas que faltan,
  grupos que discrepan, orden de entrada).
- Incumplimientos de `docs/conventions.md` y de las skills
  `typescript-data`, `write-tests` y `add-source`.
- Cambios fuera del alcance de la feature.
- Huecos de tests para lo que cambia.
- Imports sin usar, código muerto, errores sin tratar.
- Contratos: imports que no son `zod` ni `contracts/`; si cambian, que el
  impl apunte el PR pendiente en la app.

## 2. Revisión de seguridad

Un subagente revisa el diff con `docs/security.md` ("Qué mira el reviewer
en el diff" y la tabla de severidad): red, datos de terceros, SQL, escapado
del resumen, dependencias y workflows.

- Solo hallazgos con confianza alta; nada teórico.
- Los tests y los ficheros de referencia también cuentan (un token en un
  fixture es un hallazgo).
- Nunca se leen `.env*`, `.npmrc` ni claves para comprobar nada.

## 3. Simplificación

Subagentes en paralelo sobre los ficheros cambiados:

- **Reutilización**: `defineSource`, `madridAreas`, `download`, constantes
  que ya existen; código duplicado entre fuentes.
- **Calidad**: copiar y pegar, anidamiento, comentarios de más,
  abstracciones que filtran detalles.
- **Eficiencia**: recorridos repetidos sobre decenas de miles de filas,
  validaciones dobles, lecturas de fichero de más.

## 4. Corregir e informar

1. Junta los hallazgos.
2. Corrige lo que es de la feature y entra en sus criterios. Lo que cae
   fuera, es grande o es anterior a la rama **no se corrige**: se anota en
   `progress/impl_<id>.md` (o en un issue) para Ignacio.
3. Descarta falsos positivos y decisiones ya tomadas
   (`progress/history.md`, `docs/security.md`, "Anotados"), con el motivo.
4. `./init.sh`: ningún fallo nuevo respecto a "Fallos conocidos" de
   `docs/verification.md`.
5. Si cambia una fuente, `bun pipeline` con su fichero de referencia.
6. Informe:

```markdown
## Pasada pre-PR

### Corregido
- <fichero:línea> — <qué y por qué>

### Anotado, sin corregir
- <hallazgo> — <motivo>

### Descartado
- <hallazgo> — <motivo>

### Verificación
- ./init.sh: <resultado> (<tests> tests)
```

## Reglas

- Solo el diff de la rama; el código vecino no se "mejora".
- Mismo estilo que el código existente.
- Sin commits ni push a `main`; el PR lo abre la sesión principal cuando
  Ignacio lo confirma.
