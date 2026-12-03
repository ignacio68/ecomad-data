# Reference files for source 300198

Excerpts of the dataset
[300198-0-puntos-proximidad](https://datos.madrid.es/dataset/300198-0-puntos-proximidad)
of datos.madrid.es (Ayuntamiento de Madrid, CC BY 4.0), downloaded on
2026-12-03 from the stable URL (`Last-Modified: Mon, 15 Jun 2026 08:46:06 GMT`,
38,599 bytes, SHA-256
`59756e446ea334eeb917d88e3b91fcc46e1f45c0b0c44b4a763026da8d9473da`).

| File | Content |
| --- | --- |
| `reference.csv` | The whole file (95 rows), byte for byte: every `HORARIO` text (multiline, with no-break spaces) and the two coordinates with a space around them. Resource `300198-1-puntos-proximidad-csv` (the `-0` resource is the XLSX). UTF-8 with BOM, CRLF records with LF inside quoted fields |
| `broken-encoding.csv` | `reference.csv` re-encoded as windows-1252, without BOM (not valid UTF-8) |
| `broken-column.csv` | `reference.csv` with the `LATITUD` column renamed to `LATITUDE` |
| `broken-invalid-rows.csv` | `reference.csv` with `LATITUD` emptied in every 20th row (4 of 95 rows, 4.2 %) |
