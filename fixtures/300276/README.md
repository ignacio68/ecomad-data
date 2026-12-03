# Reference files for source 300276

Excerpts of the dataset
[300276-0-contenedor-papel-carton-todos](https://datos.madrid.es/dataset/300276-0-contenedor-papel-carton-todos)
of datos.madrid.es (Ayuntamiento de Madrid, CC BY 4.0), downloaded on
2026-12-03 from the stable URL (`Last-Modified: Fri, 16 Oct 2026 10:22:45 GMT`,
6,573,218 bytes, SHA-256
`df85d5ac854b38d351060f5d8bfa8718953d2826f2c91b88327b8347e6d545d4`).

| File | Content |
| --- | --- |
| `reference.csv` | Every row (120) of 27 `Código Situado` values, byte for byte: the four with most units of one type (up to 7), `CS_194_072`, `CS_194_016` and `CL_194_004` (quoted addresses) and every 700th code in sorted order. 67 groups by code and type, 23 of them with more than one unit. UTF-8 with BOM, CRLF |
| `broken-encoding.csv` | `reference.csv` re-encoded as ISO-8859-1, without BOM |
| `broken-column.csv` | `reference.csv` with the `Latitud` column renamed to `Latitude` |
| `broken-invalid-rows.csv` | `reference.csv` with `Longitud` emptied in every 20th row (6 of 120 rows, 5 %) |
| `broken-outside.csv` | `reference.csv` with the first row (`Orden` 1, a group of one unit) moved to Pozuelo de Alarcón (`40,4351`, `-3,8136`): inside the bounding box of the contract, outside the municipality |
| `broken-duplicates.csv` | `reference.csv` plus a copy of the row with `Orden` 2 (a group of one unit) with `Orden` 99999 and `Código Situado` `CS_999_999`: same category, coordinates and address with another id |
| `reference-manifest.json` | A manifest with the places of each category of `reference.csv`, except packaging: 20 instead of 14 (a drop of 30 %). Hashes and sizes are made up |
