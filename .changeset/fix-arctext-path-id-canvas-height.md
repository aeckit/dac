---
"@aeckit/dac-renderer-svg": patch
---

Include `canvasHeight` and resolved SVG path data in `ArcText` `<path id>` hashes so thumbnails (`canvasHeight = 0`) and interactive `<DacCanvas>` views (`canvasHeight = 18`) mounted in the same document do not collide on `<textPath href="#...">`.
