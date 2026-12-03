# Reference files for source 300384

Excerpts of the dataset
[300384-0-mupi-pilas](https://datos.madrid.es/dataset/300384-0-mupi-pilas)
of datos.madrid.es (Ayuntamiento de Madrid, CC BY 4.0), downloaded on
2026-12-03 from the stable URL (`Last-Modified: Wed, 30 Sep 2026 09:35:42 GMT`,
54,842 bytes, SHA-256
`f8c124f87415b0accdf999e4f9b51d707e39342bf55b6ddc03a325c1858636a7`).

| File | Content |
| --- | --- |
| `reference.csv` | Every 5th row (from the first), the empty row (`;;;…`, discarded) and the rows that share the latitude `40.4348227`: 82 rows. UTF-8 with BOM, CRLF |
| `broken-encoding.csv` | `reference.csv` re-encoded as windows-1252, without BOM (not valid UTF-8) |
| `broken-column.csv` | `reference.csv` with the `LATITUD` column renamed to `LATITUDE` |
| `broken-invalid-rows.csv` | `reference.csv` with `LATITUD` emptied in every 20th row (4 rows plus the empty one: 5 of 82, 6.1 %) |
