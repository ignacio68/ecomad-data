# Reference files for source 300196

Excerpts of the dataset
[300196-0-contenedor-aceitevegetal-usado](https://datos.madrid.es/dataset/300196-0-contenedor-aceitevegetal-usado)
of datos.madrid.es (Ayuntamiento de Madrid, CC BY 4.0), downloaded on
2026-12-03 from the stable URL (`Last-Modified: Tue, 06 Oct 2026 08:50:38 GMT`,
23,755 bytes, SHA-256
`0d294868f015bd027ad507e6f4a9ad8b767015fc3de02cc82ad4dcd33c87b531`).

| File | Content |
| --- | --- |
| `reference.csv` | The whole file (122 rows), byte for byte, including the three rows of `Avenida Real de Pinto, 108` that only differ in `TIPO  SITUADO`. ISO-8859-1 (declared windows-1252), without BOM, CRLF |
| `broken-encoding.csv` | `reference.csv` re-encoded as UTF-8, without BOM (it is valid UTF-8, so the windows-1252 check fails it) |
| `broken-column.csv` | `reference.csv` with the `LATITUD` column renamed to `LATITUDE` |
| `broken-invalid-rows.csv` | `reference.csv` with `LATITUD` emptied in every 20th row (6 of 122 rows, 4.9 %) |
