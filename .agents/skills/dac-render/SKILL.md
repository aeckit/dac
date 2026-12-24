---
name: dac-render
description: >-
  Render Drawing-as-Code (DaC) JSON files (CAD::Detail, CAD::Construct,
  CAD::Plan, CAD::SheetConfiguration, or CAD::Project) into PNG or SVG images
  using @aeckit/dac-cli. Use when the user asks to render, export, preview, or
  visually inspect a DaC JSON file, or when verifying visual changes after
  editing DaC geometry or renderer code.
---

# Render DaC JSON to Image

Use `@aeckit/dac-cli` (`dac render`, or `npm run render:dac --` inside the
`dac` monorepo) to render any DaC JSON file into a PNG or SVG image that
matches the Solid Playground and DaC Catalog renderers.

## Workflow

1. **Choose the command & ensure the CLI is built**
   - If `dac` is installed globally on `PATH`, run `dac render ...` directly
     from any repository (e.g., `dac-catalog`).
   - Inside the `dac` monorepo, check that `packages/cli/dist/cli.js` is built
     (run `npm run build` if missing or after editing solver/renderer/CLI code)
     and use `npm run render:dac -- ...` (or `dac render ...`).

2. **Run the render command with `--json`**
   Always pass `--json` so you get structured `output`, `width`, `height`, and
   `warnings` fields:
   ```bash
   dac render <input.json> -o <output.png> --json
   # or inside the dac repo:
   npm run render:dac -- <input.json> -o <output.png> --json
   ```
   - Default output path (if `-o` is omitted): `<input-basename>.png` next to
     the input file. Prefer writing temporary inspection images to `/tmp/` (or a
     scratch path) unless the user asked to save the image in the repo.
   - Use `--theme light` (default, PaperTheme) or `--theme dark` (BlueprintTheme).
   - Use `--thumbnail` for clean catalog-style previews without grid or origin
     axes.
   - Use `--workspace <dir>` when a `CAD::SheetConfiguration`, `CAD::Project`,
     or `ConstructReference` depends on JSON files outside the input file's
     directory.
   - Use `--sheet <id>` to select a specific sheet in a `CAD::Project` (defaults
     to the first sheet).

3. **Check warnings and inspect the rendered image**
   - Parse the JSON output and surface any solver `warnings` to the user.
   - When rendering to PNG, inspect the generated image file with your file
     reader to verify framing, line weights, fills, hatches, and text legibility
     before handing it back to the user.
   - Return the absolute output image path so the user can open and inspect it
     directly.

## Flag Quick Reference

| Flag | Default | Purpose |
| :--- | :--- | :--- |
| `-o, --output <path>` | `<input>.png` | Output path (`.png` or `.svg`) |
| `-f, --format <png\|svg>` | Inferred from `-o` (`png`) | Explicit output format |
| `-t, --theme <light\|dark>` | `light` | `light`/`paper` or `dark`/`blueprint` |
| `-w, --width <px>` | `1600` | Output width in pixels (height follows `viewBox`) |
| `--fit` / `--no-fit` | `--fit` | Auto-fit `viewBox` to geometry bounds (`Detail`/`Construct`) |
| `--thumbnail` | `false` | Clean catalog thumbnail (no grid or origin axes) |
| `--no-grid` | Grid shown | Hide background CAD grid |
| `--no-origin` | Origin shown | Hide UCS origin axes |
| `--sheet <id>` | First sheet | Target sheet ID/number for `CAD::Project` |
| `--workspace <dir>` | Input file's dir | Directory scanned for viewports, title blocks, constructs |
| `--json` | `false` | Emit structured JSON result for agent workflows |

## Common Examples

```bash
# Playground-style PNG preview (light theme, auto-fitted)
npm run render:dac -- apps/solid-playground/src/demo/slab-on-grade-curb.json -o /tmp/curb.png --json

# Dark blueprint theme
npm run render:dac -- path/to/detail.json -o /tmp/detail-dark.png --theme dark --json

# Clean catalog-style thumbnail
npm run render:dac -- path/to/construct.json -o /tmp/construct-thumb.png --thumbnail --json

# Multi-file sheet or project
npm run render:dac -- path/to/sheet.json --workspace path/to/project-dir -o /tmp/sheet.png --json

# Standalone SVG export
npm run render:dac -- path/to/detail.json -o /tmp/detail.svg --json
```
