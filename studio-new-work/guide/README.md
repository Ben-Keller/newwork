# Editing guide source

`../static/New-Work-Visual-Editing-Guide.pdf` (linked from Studio → Overview) is built here.

- Every page (contents and sections 00–06) is HTML in `build.py`, using the Studio screenshots in `shots/`. Playwright renders it to PDF.
- `original.pdf` (the 10 November ReportLab guide) is used only for its New Work header, which every page is laid onto.
- `pdftool.swift` (macOS PDFKit) assembles the pages, contents links and bookmarks; `cover.cjs` makes the Overview cover image.

## Rebuild

```bash
python3 build.py
```

You need local copies of the fonts in `fonts/` (`ppneuemontreal-medium.otf`, `ppneuemontreal-bold.otf`, `futura-book.woff2`; not committed) and the website's `node_modules` (Playwright) in `../../new-work-site`. Output and the cover image `../static/editing-guide-cover.webp` are overwritten.

## Updating screenshots

Take Studio screenshots 800 px wide (the Claude desktop browser pane at its desktop size), so crops in `build.py` line up, and save them in `shots/` under the same names. Crops and numbered markers are given in screenshot pixels: `shot(name, left, right, top, height, width_pt, markers)`, where each marker is `(number, x, y)`.
