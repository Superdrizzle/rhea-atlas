# Rhea Atlas 1.0.2 — Google Maps for Rhea

An offline-first Rhea atlas for Android phones, tablets and Android TV. Built from real NASA orbital imagery, with 12 curated sites and six **original procedural ambient sonifications** synthesized offline — clearly labelled as sonifications, not spacecraft recordings.

## Deliverable

- [`RheaAtlas-1.0.0.apk`](https://github.com/Superdrizzle/rhea-atlas/releases/download/v1.0.0/RheaAtlas-1.0.0.apk) — signed release APK (universal, minSdk 26 / Android 8.0+, targetSdk 35). Published on the GitHub Releases page.
- Package: `com.rheatlas.app` · versionName `1.0.0` · versionCode `1`.
- Codebase: adapted from the Ares Atlas WebView/Leaflet shell, re-themed and re-stocked for Rhea.

## Audio Feature — Original Procedural Sonifications

All six clips are **original procedural sonifications**, synthesized from scratch offline with numpy and ffmpeg (detuned partial drones, modal chimes, filtered-noise wind/plume models, sub-bass pulses and impact echoes). They are not NASA or spacecraft recordings. Each clip is mono 44.1 kHz MP3 (~80 kbps), loudness-normalised near −20 dBFS RMS with peaks below −2.5 dBFS, and paired with 72 waveform bars.

| # | Clip ID | Title | Place | When | Duration |
|---|---------|-------|-------|------|----------|
| 1 | `inktomi-rays` | Inktomi Ice Rays | Inktomi | Inktomi · 47 km ray crater | 30.0 s |
| 2 | `tirawa-boom` | Tirawa Basin Boom | Tirawa | Tirawa · ancient impact basin | 32.0 s |
| 3 | `wispy-scarps` | Wispy Scarps | Wispy Terrain | Wispy terrain · Kirinyaga Linea | 30.0 s |
| 4 | `cassini-pass` | Cassini Pass | Cassini Rhea Flybys | Rhea flybys · 2005–2013 | 32.0 s |
| 5 | `mamaldi-dust` | Mamaldi Dust | Mamaldi | Mamaldi · ancient basin | 34.0 s |
| 6 | `puchou-chain` | Puchou Chain | Puchou Catenae | Puchou Catenae · crater chain | 28.0 s |

Clip descriptions:

- **Inktomi Ice Rays** — Clear, glassy partials and soft sparkles sketch the bright icy rays radiating from Inktomi crater. A quiet pad keeps the texture open and cold. Original procedural sonification, synthesized offline — not a spacecraft recording.
- **Tirawa Basin Boom** — Two heavy, low booms with long rolling echoes imagine the ancient impacts that hollowed out Tirawa basin. Thin wind and distant chimes slowly return afterward. Original procedural sonification, synthesized offline — not a spacecraft recording.
- **Wispy Scarps** — Bending groans and fine grinding bursts imitate bright ice scarps pulling apart across Rhea's wispy terrain. The tempo is irregular, like cracks opening one after another. Original procedural sonification, synthesized offline — not a spacecraft recording.
- **Cassini Pass** — A wide wind bed sweeps past with a drifting high whistle and light dust swells, evoking Cassini's close pass over Rhea's cratered plains. The gust builds mid-piece before settling. Original procedural sonification, synthesized offline — not a spacecraft recording.
- **Mamaldi Dust** — A low, grainy drone slowly turns beneath sparse bell tones, imagining dust and ancient crater rims around Mamaldi basin. The sound is soft-edged and spacious. Original procedural sonification, synthesized offline — not a spacecraft recording.
- **Puchou Chain** — A pulsing rhythm with sonar pings steps along like a train of impacts stitching Puchou Catenae across the surface. Each beat lands slightly differently. Original procedural sonification, synthesized offline — not a spacecraft recording.

### Audio Panel

- **Docked player** at top-right, mutually exclusive with layers/search/about panels
- **Now-playing display** with waveform visualisation and time counter
- **Playlist** that auto-advances on clip end; last clip stops and resets
- **Place integration**: site cards with a linked clip show a “Hear …” row that opens the panel and plays that place’s clip
- **Playback controls**: play/pause, drag-to-seek waveform, keyboard arrows/space on the waveform

## What’s Inside

### Imagery

- **Global map (offline)** — Cassini DLR basemap mosaic. NASA/JPL-Caltech/DLR · Cassini Imaging Science Subsystem basemap mosaic, via NASA Rhea Trek / USGS; repacked offline to 8K Repacked as 170 WebP tiles (512 px) across zoom folders 1–4; ~587 m/px at the native max zoom.
- **Detail layer(s) (offline)** — Inktomi region — 4× digital close-up. Digital zoom from the 8K Cassini DLR basemap over Inktomi and the wispy terrain, via NASA Rhea Trek. No higher-resolution Trek layer exists for this moon.. Bundled tile folders: inktomi: 238 tiles (zoom 5–6).
- **12 curated sites** —
  - Missions (1): Cassini Rhea Flybys.
  - Landmarks (11): Inktomi, Tirawa, Mamaldi, Wispy Terrain, Puchou Catenae, Galunlati Chasmata, Yamsi Chasmata, Onokoro Catenae, Nzame, Wakonda, Avaiki Chasmata.
- **Map UX** — smooth pan/zoom (mouse wheel, pinch, on-screen controls), pointer + keyboard + mouse, place cards with facts and descriptions, fly-to animations, Rhea-calibrated metric scale bar (Rhea radius 763.8 km), live coordinate readout, search with category chips (`All` / `Missions` / `Landmarks`), keyboard navigation (`/` to search, arrows, Enter, Esc), and share via the Android share sheet.

### Layers Panel

- Surface styles (Natural / Vivid / Mono scan), Inktomi detail zoom toggle, 🛰 High-res images toggle, mission & landmark pins toggle, all persisted in `localStorage`.
- **High-res streaming (v1.0.2)** — turn on 🛰 High-res images in Layers: every one of the 12 places streams a Cassini hero image + 2-image gallery (36 NASA/JPL-Caltech/SSI images, tap for lightbox) directly from NASA image servers. Named-feature images where NASA titles name the feature (Inktomi, Tirawa, wispy terrain); other places use honestly titled regional Cassini views. Credits: `docs/highres/CREDITS.json`.

### About & Sources

- Attribution modal reachable from the layers panel or NASA attribution strip
- Android TV banner and adaptive launcher icon, both generated from the bundled body imagery
- **Imagery**: NASA public domain (NASA/JPL-Caltech/DLR · Rhea Trek)
- **Audio**: original procedural sonifications generated offline — not NASA recordings

### No Network Permission

Every tile, script, style, image, and audio clip is bundled in the APK. The app works completely offline.

## Controls

| Action | Input |
| --- | --- |
| Pan / zoom | Drag, scroll wheel, pinch, or +/- buttons |
| Search | Click the search pill or press `/` |
| Open a place | Tap a pin or pick a search result |
| Return home | Tap the Rhea Atlas logo |
| Recenter on Inktomi | Tap the crosshair button |
| Layers / styles | Tap the stacked-layers button (top right) |
| Audio | Tap the audio button (top right) |
| Back | Android Back closes the topmost open sheet/card first, then exits |

## Build from Source

```bash
./gradlew :app:assembleRelease --offline   # or omit --offline
# APK: app/build/outputs/apk/release/app-release.apk
```

**Requirements**: JDK 17, Android SDK platform 35 and build-tools 35.0.0 (create a local `local.properties` with `sdk.dir` pointing to your Android SDK), Gradle 8.9 wrapper (bundled), AGP 8.7.3. Signing is read from a local `keystore.properties` + keystore file, which are not included in this repository.

**Project layout**:

```
app/src/main/
  AndroidManifest.xml
  java/com/rheatlas/app/MainActivity.java   # platform Activity hosting a full-screen WebView
  assets/
    index.html                # app shell + modals/panels
    css/app.css               # responsive dark "Rhea" glass theme
    js/places.js              # icons + 12-site dataset
    js/audio.js               # sonification metadata + waveform peaks (generated)
    js/app.js                 # Leaflet controller, search, layers, place card, audio, bridge
    vendor/leaflet.js|css     # Leaflet 1.9.4 (BSD-2-Clause)
    tiles/global/{1..4}/…     # global mosaic WebP tiles (512 px)
    tiles/inktomi/…                # detail WebP tiles (256 px)
    img/…                     # hero art, style swatch, launcher art
    sounds/                   # 6 MP3 sonification clips (stored, uncompressed)
scripts/
  build_sounds.py             # procedural audio synthesis + waveform generator (regenerates js/audio.js)
  SOURCES.md                  # tile layer sources and repacking notes
```

Release APKs are built into `dist/` locally and published on the [GitHub Releases](https://github.com/Superdrizzle/rhea-atlas/releases) page.

## Verification

- `apksigner verify` passes (APK Signature Scheme v2, signed with the project’s release keystore, which is kept private).
- `aapt dump badging` confirms package `com.rheatlas.app`, version `1.0.0`, label “Rhea Atlas”.
- Offline tile pyramid and detail tiles bundled in the APK; no network permission in the manifest.
- Search, fly-to, place cards, layers toggles, styles, about modal and the audio player (play/pause/seek/auto-advance/place integration) are wired to the same verified Ares Atlas UI logic.

## Audio Processing Pipeline

```bash
python3 scripts/build_sounds.py   # requires numpy + ffmpeg (libmp3lame)
# - 6 MP3 clips in app/src/main/assets/sounds/
# - js/audio.js with metadata and 72-bar waveform peaks
```

- Synthesis: seeded numpy oscillators, modal chimes, filtered-noise models and envelopes; deterministic per body.
- Mastering: DC removal, fades, 24 Hz–15 kHz band limit, RMS target −20 dBFS, peak ceiling −2.5 dBFS before MP3 encoding.
- Waveform: 72-bar RMS extraction at 16 kHz analysis rate, shaped with `(rms/max)^0.6 * 100` and clamped to 6–100.

## Notes & Limitations

- Imagery is repacked at modest resolutions to fit offline in the APK; the global mosaic saturates at zoom folder 4 (~587 m/px), and detail layers saturate at their listed native zooms — zooming beyond those levels upscales rather than revealing new data.
- Surface styles apply CSS filters to tiles; they are rendering presets, not different spectral data.
- Coordinates are stored in −180…180° for the map; place-card facts show the same folded longitude (e.g. 23.47°E or 11.22°W).
- Share uses the system share sheet via `Android.share`; on devices with no share targets a toast is shown.
- Audio clips are original procedural sonifications generated offline, **not** NASA or spacecraft recordings.
- Not intended for real navigation. Imagery is public domain (NASA and partners); Leaflet © Volodymyr Agafonkin, BSD-2-Clause.

## Changelog

### 1.0.0 (December 2026)
- Initial release: offline Rhea global mosaic, bundled detail tiles, 12 curated sites, body-specific glass theme and imagery, 6 original procedural sonifications.

---

**Built by**: Rhea Atlas (Ares Atlas variant)
**Data sources**: NASA, JPL-Caltech, USGS and mission partners
**License**: Imagery public domain; Leaflet BSD-2-Clause; audio original procedural sonifications

---

## ☕ Support

If this project helped you, support future releases: **[buymeacoffee.com/Superdrizzle](https://buymeacoffee.com/Superdrizzle)**

<p align="center"><a href="https://buymeacoffee.com/Superdrizzle"><img src="docs/bmc-qr.svg" alt="Buy Me a Coffee QR code" width="180"></a></p>
