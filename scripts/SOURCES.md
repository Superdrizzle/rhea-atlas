# Imagery sources — Rhea Atlas

All imagery was downloaded from NASA Trek (https://trek.nasa.gov/tiles/) public WMTS layers and repacked offline as WebP tiles.

## Global mosaic
- Cassini DLR basemap mosaic
- NASA/JPL-Caltech/DLR · Cassini Imaging Science Subsystem basemap mosaic, via NASA Rhea Trek / USGS; repacked offline to 8K
- Tile layout: `tiles/global/{1..4}/{x}/{y}.webp`, 512 px, EPSG:4326 equirectangular (2^z columns × 2^(z-1) rows).

## Detail layers
- `inktomi`: folders `tiles/inktomi/{z}/{x}/{y}.webp`, 256 px, zoom levels 5, 6, bounds lon -130.0000…-95.0000, lat -30.0000…5.0000.

## Detail description
- Inktomi region — 4× digital close-up
- Digital zoom from the 8K Cassini DLR basemap over Inktomi and the wispy terrain, via NASA Rhea Trek. No higher-resolution Trek layer exists for this moon.

## Attribution
- Imagery: NASA/JPL-Caltech/DLR · Rhea Trek
- Coordinates: NASA mission pages, JPL and USGS planetary nomenclature.
