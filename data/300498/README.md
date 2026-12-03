# Municipal boundary of Madrid (300498)

`termino-municipal.geojson` is the boundary of the municipality of Madrid,
from the dataset
[300498-0-termino-municipal-madrid](https://datos.madrid.es/dataset/300498-0-termino-municipal-madrid)
of datos.madrid.es (Ayuntamiento de Madrid, CC BY 4.0). The quality step of
the pipeline discards the places outside it (`src/boundary.ts`).

## Origin

| | |
| --- | --- |
| Downloaded on | 2026-12-03 |
| URL | `https://geoportal.madrid.es/fsdescargas/IDEAM_WBGEOPORTAL/LIMITES_ADMINISTRATIVOS/Termino_Municipal/Termino_Municipal.kml` (resource `300498-0-termino-municipal-madrid`, KML) |
| `Last-Modified` | Thu, 17 Sep 2026 12:28:31 GMT |
| KML | 187,800 bytes, SHA-256 `663aff09b0356191ea264713af1124c7729b7c4ee22f35e2e1ca7903ca270846` |
| GeoJSON copy | 185,117 bytes, SHA-256 `d95acaa2fdf9d416731a94c5f36871c5445d0d6a0a0de0190a9fa1664b867a9c` |

The KML has one placemark, `Madrid`, whose geometry is one closed line of
4,771 positions (WGS84 longitude and latitude, altitude 0): one ring, no
holes. The dataset also has a ZIP with the same boundary as a shapefile;
the KML is used because it is already WGS84.

## Conversion

Once, outside the repo, with a one-off script that only uses the Python
standard library (`xml.etree` and `json`), run with `python3 -I`: the
coordinates of the closed line become the outer ring of a GeoJSON
`Polygon` (`[lng, lat]`, altitude dropped), in one `Feature`, written as
compact JSON. Every number keeps the digits of the KML (checked: 0
differences), and nothing is simplified. With the data of 2026-12-03, every
place of the ten sources (38,172) is inside.

## Review

Once a year (next: December 2027), or if the portal publishes a new
boundary: download it again, compare its SHA-256 and, if it changed,
convert it again and update this README.
