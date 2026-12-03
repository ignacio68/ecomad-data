# Reference files for source 900026

Excerpts of the dataset
[900026-0-puntos-limpios-residuos](https://datos.madrid.es/dataset/900026-0-puntos-limpios-residuos)
of datos.madrid.es (Ayuntamiento de Madrid, CC BY 4.0), downloaded on
2026-12-03 from the stable URL (`Last-Modified: Thu, 30 Jul 2026 11:02:54 GMT`,
16,940 bytes, SHA-256
`e1b94b3bb4b389fa7de833f595e98e735737bba4ddc3be40f0f446db84e5ee3b`).

| File | Content |
| --- | --- |
| `reference.csv` | The whole file (42 rows), byte for byte, including the two stops of `Avenida del Camino de Santiago, 50` told apart by `DIRECCIÓN COMPLETA AMPLIADA`. UTF-8 with BOM, CRLF |
| `broken-encoding.csv` | `reference.csv` re-encoded as windows-1252, without BOM (not valid UTF-8) |
| `broken-column.csv` | `reference.csv` with the `LATITUD` column renamed to `LATITUDE` |
| `broken-invalid-rows.csv` | `reference.csv` with `LATITUD` emptied in every 20th row (2 of 42 rows, 4.8 %) |
