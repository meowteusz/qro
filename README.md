# qro

Phone map of Querétaro for a solo work trip: caution zones, generally-fine areas, her saved places, emergency numbers.
Single static `index.html` (Leaflet + Esri dark tiles), served by GitHub Pages at https://meowteusz.github.io/qro/.

- `AREAS`: zones and spots, hand-drawn around colonias named in 2025–26 local news (sources in each popup).
- `PLACES`: her pins, from her Google Maps list "QRO" plus hotel, Parque Industrial PyME, airport. `warn` adds a caution note; `far` keeps a pin out of the initial view.

## Offline
`sw.js` precaches the page, Leaflet, and Esri tiles for the metro (z10–15) plus z16 around the Centro/hotel, PyME, Güeros, Cimatario and the airport (~1,800 tiles, ~7 MB) on first load, and asks for persistent storage. Tiles are cached one at a time, so an install interrupted by bad signal resumes on the next load. The page is network-first (edits show up); everything else is cache-first. The legend shows save progress, then "Map saved for offline". Bump `CACHE` in `sw.js` to force a refetch.

System font stack only, nothing else to fetch. Pins link to Google Maps by place `cid` (from her shared list) or by search.
