# Battery containers in bus shelters (900003)

`marquesinas-pilas.csv` is a copy of the only file of the dataset
[900003-0-contenedores-pilas-marquesinas](https://datos.madrid.es/dataset/900003-0-contenedores-pilas-marquesinas)
of datos.madrid.es (Ayuntamiento de Madrid, CC BY 4.0): an XLSX hosted by
the EMT, not by the portal. The pipeline reads this copy instead of
downloading it, so the EMT host is not in `ALLOWED_HOSTS` and the repo has no
XLSX dependency.

## Origin

| | |
| --- | --- |
| Downloaded on | 2026-12-03 |
| URL | `https://datos.emtmadrid.es/dataset/4f58bf9b-3476-4f5c-9995-8a0b343a0845/resource/b47ada3e-3a27-4a39-9f91-2f5fa936185a/download/marquesinas_contenedores_pilas_2024_10_29.xlsx` |
| `Last-Modified` | Tue, 17 Jun 2025 07:20:55 GMT (the file name says 2024-10-29) |
| XLSX | 291,750 bytes, SHA-256 `e53a2e56ea9b37c46a0b81b6cb2fa6e7957521272a90f597145f96ae7005c33c` |
| CSV copy | 1,492 rows, 430,873 bytes, SHA-256 `dcb0949ef88918657c255ec6a9d2c3654e2056b8eb269f53710d925845ab2776` |

## Conversion

Once, outside the repo, with a one-off script that only uses the Python
standard library (`zipfile` and `xml.etree`), run with `python3 -I`: the
first sheet, every cell as stored (shared strings as text, numbers as their
stored decimal text, nothing reformatted), the header row as is. Written as
UTF-8 without BOM, `;` as separator, quotes only where needed and CRLF line
endings.

## Review

Once a year (next: December 2027), or when the portal or the EMT publish a
new file: check the dataset page and, if the file changed, convert it again,
update this README and the reference files in `fixtures/900003/`. If the
portal ever publishes a CSV, the source switches to downloading it.
