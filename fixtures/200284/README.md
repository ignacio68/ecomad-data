# Reference files for source 200284

Excerpts of the dataset
[200284-0-puntos-limpios-fijos](https://datos.madrid.es/dataset/200284-0-puntos-limpios-fijos)
of datos.madrid.es (Ayuntamiento de Madrid, CC BY 4.0), downloaded on
2026-12-03 from the stable URL (`Last-Modified: Wed, 02 Dec 2026 19:32:34 GMT`,
16,096 bytes, SHA-256
`1fcf75e25d93a17eafd4fac6a488f23cea3514c4d86513d75d97ee233ae03665`).

| File | Content |
| --- | --- |
| `reference.csv` | The whole file (16 rows), byte for byte, with both variants of `HORARIO` (`sábados` and `sabados`). ISO-8859-1 (declared windows-1252), without BOM, LF |
| `broken-encoding.csv` | `reference.csv` re-encoded as UTF-8, without BOM (it is valid UTF-8, so the windows-1252 check fails it) |
| `broken-column.csv` | `reference.csv` with the `LATITUD` column renamed to `LATITUDE` |
| `broken-invalid-rows.csv` | `reference.csv` with `LATITUD` emptied in every 8th row (2 of 16 rows, 12.5 %) |
