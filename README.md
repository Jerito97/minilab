# MINILAB

One-tap photo lab, as a PWA. Pick a photo, pick a look, develop.

- 25 looks built in code (3D LUTs + optical effects in a WebGL2 shader), grouped in film boxes: ROLL, SUMMER, B&W, NIGHT, WEB
- Gentle auto-fix before any look (levels, white balance, exposure)
- One intensity control. Extras: orange date stamp (EXIF date), grain, light leaks, Instant / Negative frames with lab code
- Crop for Instagram (1:1, 4:5, 9:16), hold to compare, favorites, My Presets (IndexedDB)
- Full-resolution export through the share sheet. Big photos are rendered in strips and JPEG-encoded in JS, so they get past the iOS canvas size limit
- Everything runs on the phone and works offline. No accounts, no uploads

## Run locally

```
python3 -m http.server 8000
```

Open http://localhost:8000. There's no build step.

## Deploy

Pushing to `main` deploys to GitHub Pages (`.github/workflows/pages.yml`).
In the repo settings, set Settings → Pages → Source to **GitHub Actions**.

## Files

- `js/presets.js`: preset definitions and grade → LUT baking
- `js/engine.js`: WebGL2 renderer (preview, thumbnails, full-res strips)
- `js/autofix.js`: histogram-based auto correction
- `js/layout.js`: crop + frame geometry
- `js/overlays.js`: date stamp and lab code text
- `js/jpeg.js`: streaming JPEG encoder; `js/exif.js`: EXIF date read/write
- `scripts/make-icons.cjs`: regenerates the icons with Playwright

Font: Space Mono (SIL Open Font License, see `fonts/OFL.txt`).
