---
"@aeckit/dac-renderer-svg": patch
---

Preserve CAD stroke widths on hover and selection highlights by highlighting via `stroke` and `color` only (removing `vector-effect: non-scaling-stroke` and fixed `stroke-width` overrides) and excluding `stroke="none"` elements.
