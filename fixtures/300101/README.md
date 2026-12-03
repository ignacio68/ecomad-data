# Reference files for source 300101

Excerpts of the dataset
[300101-0-puntos-limpios-moviles](https://datos.madrid.es/dataset/300101-0-puntos-limpios-moviles)
of datos.madrid.es (Ayuntamiento de Madrid, CC BY 4.0), downloaded on
2026-12-03 from the stable URL (`Last-Modified: Wed, 29 Jul 2026 11:05:35 GMT`,
87,483 bytes, SHA-256
`b9f314fbfeca2fde4e4606afe4548cac442e2975b0531502c2f05a0e402f016a`).

| File | Content |
| --- | --- |
| `reference.csv` | Every 5th row (from the first) and every row with a decimal point in `LATITUD` or `LONGITUD` (the rest use a comma): 76 rows, every day of the week. UTF-8 with BOM, CRLF |
| `broken-encoding.csv` | `reference.csv` re-encoded as windows-1252, without BOM (not valid UTF-8) |
| `broken-column.csv` | `reference.csv` with the `LATITUD` column renamed to `LATITUDE` |
| `broken-invalid-rows.csv` | `reference.csv` with `LATITUD` emptied in every 20th row (3 of 76 rows, 3.9 %) |
