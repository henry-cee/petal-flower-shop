# Anthesis — a living flower shop

A responsive, full-screen interactive flower experience inspired by the supplied reference video. The flowers and petals are generated in the browser with Three.js geometry; there are no flower image assets.

## Experience

- Seven scroll-driven flower chapters: rose, sunflower, peony, dahlia, lavender, lily and tulip.
- A changing full-screen colour palette and oversized editorial flower typography for each chapter.
- Procedurally modelled 3D blooms, stems, leaves, flower centres, paper wrap and ribbon.
- Instanced floating petals (over one thousand on mobile and 3,000+ on desktop) with a live petal counter.
- Press and hold the 3D flower to fold it closed; release to let it bloom again.
- Petal burst transitions between flowers, gentle camera motion and responsive canvas sizing.
- Bouquet drawer, add/remove stems, ribbon picker, recipient field and personal note.
- Downloadable PNG gift note and copy-message action.
- Original soundscape and chime synthesised with the Web Audio API; no audio files.
- Mobile navigation, keyboard focus states, reduced-motion support and a non-image fallback message.

## Technology

- HTML, CSS and modern JavaScript modules.
- Three.js 0.170.0 loaded from jsDelivr CDN.
- Procedural petal geometry, `InstancedMesh`, WebGL rendering and Web Audio synthesis.
- Google Fonts are loaded from Google Fonts; system-serif and sans-serif fallbacks are provided.

## Run locally

Serve this directory over HTTP (ES modules do not run reliably from a `file://` URL):

```bash
python -m http.server 8000
```

Open http://localhost:8000.

## Publish with GitHub Pages

1. Open **Settings → Pages** in this repository.
2. Under **Build and deployment**, choose **GitHub Actions**.
3. The included `.github/workflows/pages.yml` workflow publishes the root folder on pushes to `main`.
4. GitHub Pages will publish at https://henry-cee.github.io/petal-flower-shop/ after deployment finishes.

The site is static. There is no server, checkout, order processing, customer database or flower-delivery integration. Prices and flower-care details are sample editorial content, not live store inventory.

## Project structure

```text
.
├── index.html
├── style.css
├── script.js
├── assets/
│   └── favicon.svg
└── .github/workflows/pages.yml
```
