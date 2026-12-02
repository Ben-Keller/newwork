# Editing guide source

`../static/New-Work-Visual-Editing-Guide.pdf` (linked from Studio → Overview) is built here.

- **01 Projects** and the contents page are HTML in `build.py`, using the Studio screenshots in `shots/`.
- The other sections reuse pages from `original.pdf` (the 10 November ReportLab guide). Their text is edited in place, so renumbering and wording changes never leave hidden text behind.
- `pdftool.swift` (macOS PDFKit) assembles the pages, contents links and bookmarks.

## Rebuild

```bash
python3 build.py
```

You need local copies of the fonts in `fonts/` (`ppneuemontreal-medium.otf`, `ppneuemontreal-bold.otf`, `futura-book.woff2`; not committed) and the website's `node_modules` (Playwright) in `../../new-work-site`. Output and the cover image `../static/editing-guide-cover.webp` are overwritten.

## Updating screenshots

Take Studio screenshots at the Claude desktop browser pane's native width (767 px), so crops in `build.py` line up, and save them in `shots/` under the same names. Crops and numbered markers are given in screenshot pixels: `shot(name, top, height, width_pt, left, right, markers)`.
