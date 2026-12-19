# TupperLabs

A lightweight, interactive explorer for Tupper's self-referential formula. The application is a static, dependency-free front end: its mathematical engine is separate from the interface and uses JavaScript `BigInt` for exact integer arithmetic.

## Run locally

Requirements: Node.js 18+ for the test runner and Python 3 for the static server. No install step or build process is required.

```sh
npm test
npm run serve
```

Then open `http://localhost:4173`. The site is organized into dedicated pages: Overview (`/`), Formula Explorer (`/explore.html`), Pixel Studio (`/studio.html`), Mathematics (`/mathematics.html`), Projects (`/projects.html`), and Presentation (`/presentation.html`). The app uses platform font stacks and local assets only; core decoding, encoding, and editing make no API calls. On HTTPS (or localhost), the service worker caches all pages and local assets for offline revisits.

## Deploy

Deploy the repository root as a static site on Vercel (no build command and no output directory are required). `vercel.json` configures response security headers. Any static host can serve the same root; ensure it serves `sw.js` with a JavaScript MIME type and over HTTPS to enable offline caching.

## Features

- **Formula Explorer** (`/explore.html`): exact non-negative integer input, direct formula evaluation of the 106 × 17 lattice window, a clickable and keyboard-navigable graph/bitmap, pixel-to-bit inspection, zoom, copy, dark-theme PNG export, and grouped binary digits for aligned coordinates.
- **Pixel Studio** (`/studio.html`): draw/erase by pointer, touch, or keyboard; zoom, clear/fill/invert, undo/redo/reset, exact `BigInt` coordinate generation, pixel-by-pixel round-trip verification, PNG export, and native share / copy-link fallback. Editing after generating a coordinate clears the stale result.
- **Overview, Mathematics, and Projects** each have their own page with the section navigation kept consistent throughout the site.
- **Share links:** `/explore.html?k=<integer>` loads a coordinate directly. No account or backend is needed.
- **Offline app shell:** after a successful visit on HTTPS (or localhost), the service worker caches the local pages and assets. No external font or API requests are required.
- **Presentation mode** (`/presentation.html`): an eight-step, keyboard-friendly exhibition walkthrough, preloaded with the published self-referential example.

## Mathematical convention

The screen stores pixels row-major, top to bottom. The mathematical y-axis increases upward, therefore screen row `s` maps to remainder `r = 16 - s`. Columns are packed least-significant first:

```text
N = Σ pixel(x, screenRow) · 2^(17x + 16 - screenRow)
k = 17N
```

For aligned coordinates `k % 17 == 0`, the formula extracts bit `17x + (y mod 17)` from `floor(y / 17)`. The canonical predicate includes a floor around the modulo result; without that floor, a fractional remainder such as 0.75 would incorrectly pass the `> 0.5` test even when the selected bit is 0. `evaluateTupperFormula` independently evaluates the exact modulo/floor form with `BigInt`, and the tests compare it against every decoded pixel. Encoding and decoding never convert a coordinate or encoded integer to `Number`. Non-aligned non-negative coordinates are also evaluated literally at every lattice point; they are not presented as a standard `N = k/17` bitmap encoding.

The preloaded self-reference coordinate is the published 543-digit value listed in [Tupper's self-referential formula](https://en.wikipedia.org/wiki/Tupper%27s_self-referential_formula). It is checked in tests for divisibility by 17 and for an exact encode/decode round trip.

## Other projects

- **ZeroVast** — My portfolio website: [Zero-vast.vercel.app](https://Zero-vast.vercel.app)
- **Vignan Vidyanikethan AI** — A study AI project: [VignanvidyanikethanAI.onrender.com](https://VignanvidyanikethanAI.onrender.com)

## Tests

The Node built-in test suite checks blank and filled fields, a single pixel, opposite corners (including row orientation), deterministic and 32 seeded-random patterns, the published example, a very large coordinate, exact coordinate re-parsing, invalid inputs and pixel values, formula evaluation across all 17 coordinate residues, and pixel-by-pixel round trips. It also compares an independent exact modulo/floor evaluator against decoded pixels. Run with `npm test`.
