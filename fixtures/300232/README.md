# Reference files for source 300232

Excerpts of the dataset
[300232-0-contenedores-vidrio-publicidad](https://datos.madrid.es/dataset/300232-0-contenedores-vidrio-publicidad)
of datos.madrid.es (Ayuntamiento de Madrid, CC BY 4.0), downloaded on
2026-12-03 from the stable URL (`Last-Modified: Wed, 30 Sep 2026 09:39:17 GMT`,
23,001 bytes, SHA-256
`8cb3668a1175ba62cd390e839b0245a02375120e3a02a9595d62f7a9a7de62db`).

| File | Content |
| --- | --- |
| `reference.csv` | The whole file (190 rows), byte for byte, including the row of `020036CV` without coordinates, which is discarded. UTF-8 with BOM, CRLF |
| `broken-encoding.csv` | `reference.csv` re-encoded as windows-1252, without BOM (not valid UTF-8) |
| `broken-column.csv` | `reference.csv` with the `LATITUD` column renamed to `LATITUDE` |
| `broken-invalid-rows.csv` | `reference.csv` with `LATITUD` emptied in every 20th row (9 rows plus the one without coordinates: 10 of 190, 5.3 %) |
