# Reference files for source 204410

Excerpts of the dataset
[204410-0-contenedores-ropa](https://datos.madrid.es/dataset/204410-0-contenedores-ropa)
of datos.madrid.es (Ayuntamiento de Madrid, CC BY 4.0), downloaded on
2026-12-03 from the stable URL (`Last-Modified: Wed, 18 Nov 2026 11:39:26 GMT`,
173,558 bytes, SHA-256
`ff0c3267386023f79a1a205a37a6addc0721ded6d28950895c9697f3f1cae535`).

| File | Content |
| --- | --- |
| `reference.csv` | Every 10th row (from the first) plus every row of the repeated addresses `AVENIDA DE LA ALBUFERA 250` (3 rows, 3 positions), `CALLE DE PIO BAROJA, 8` (2 identical rows) and `CALLE DE MELQUIADES ALVAREZ, 8` and `, 9` (same position), and the row with an empty `VIA_CLASE`: 64 rows, 61 addresses. `MÁS INFORMACIÓN` is a quoted multiline field in every row. UTF-8 with BOM, CRLF |
| `broken-encoding.csv` | `reference.csv` re-encoded as windows-1252, without BOM (not valid UTF-8) |
| `broken-column.csv` | `reference.csv` with the `LATITUD` column renamed to `LATITUDE` |
| `broken-invalid-rows.csv` | `reference.csv` with `LATITUD` emptied in every 20th row (3 of 64 rows, 4.7 %) |
