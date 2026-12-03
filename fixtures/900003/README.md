# Reference files for source 900003

Excerpt of `data/900003/marquesinas-pilas.csv`, the CSV copy of the dataset
[900003-0-contenedores-pilas-marquesinas](https://datos.madrid.es/dataset/900003-0-contenedores-pilas-marquesinas)
(Ayuntamiento de Madrid and EMT, CC BY 4.0) kept in the repo. How that copy
was made is in `data/900003/README.md`.

| File | Content |
| --- | --- |
| `reference.csv` | Every 25th row of the copy (from the first) and both rows of stop `2058` (two shelters, same position): 62 rows, 61 stops. UTF-8 without BOM, CRLF |
| `broken-encoding.csv` | `reference.csv` re-encoded as windows-1252 (`Nº` and accents) |
| `broken-column.csv` | `reference.csv` with the `Latitud` column renamed to `Latitude` |
| `broken-invalid-rows.csv` | `reference.csv` with `Latitud` emptied in every 20th row (3 of 62 rows, 4.8 %) |
