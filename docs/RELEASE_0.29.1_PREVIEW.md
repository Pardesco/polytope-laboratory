# Polytope Laboratory 0.29.1 community preview

A Windows preview that adds hyperbolic space and finishes the three main workflows: building from symmetry,
cross-sections and paper nets.

[Download for Windows x64](https://github.com/Pardesco/polytope-laboratory/releases/download/v0.29.1/Polytope.Laboratory.0.29.1.preview.exe) | [Matching GPLv3 source ZIP](https://github.com/Pardesco/polytope-laboratory/releases/download/v0.29.1/Polytope.Laboratory.0.29.1.source.zip) | [Report a problem](https://github.com/Pardesco/polytope-laboratory/issues)

Run the executable directly. Python and the mathematical libraries are bundled; the app works offline.

## What's new

**Hyperbolic space** ([design and checks](HYPERBOLIC_DESIGN.md))

- Open **Library → Hyperbolic space** for the four compact regular honeycombs, {5,3,4}, {4,3,5}, {5,3,5} and {3,5,3},
  and a closed space made from eight dodecahedra.
- View them in the Poincaré ball or the Klein model, or press **Explore inside** and fly through with W, A, S, D and
  the mouse.
- Edges are shaded tubes that thin toward the boundary at the rate the geometry gives, so near and far are easy to
  tell apart. Computers without a graphics card get simple lines instead.
- Hyperbolic diagnostics report the coverage of the patch and the numerical residuals. `scripts/verify-hyperbolic.py`
  checks the results without using the app's engine.

**Build from symmetry**

- Larger nodes, clearer family names, a Reset button and help beside the diagram.
- **Replace current model** adds a history step, so Undo returns to the previous shape.

**Cross-sections**

- **Cross-section** is now a card in Construct. The slice updates while you drag the slider, with preset directions.

**Paper nets**

- The default nets of all 18 Platonic and Archimedean solids now have no overlapping faces or glue tabs.
- A stepped layout (cut, arrange, print) with **Preview on paper**.

**Also**

- Specialist tools and catalog evidence are tucked away until you ask for them.
- A new app icon: the bitruncated 5-cell seen along the axis that shows its ten-fold symmetry.

## What's checked

- Automated tests: 3,736 Node tests and 8,747 Python tests, plus 17 end-to-end workflow runs on this release's source.
- The packaged app passed a hidden launch check and ten packaged workflow runs: hyperbolic spaces, element content, the
  regular 4D catalog, sections, nets and printing, tours, core constructions with Save/Open, morphs, exports and
  intrinsic feedback.
- The portable .exe passed a launch-and-use check with no development Python available.
- Flying through hyperbolic space held about 177 frames per second at 1600 × 1000 on an NVIDIA RTX 5070 Ti. Slower
  graphics cards haven't been measured.

## What's approximate or partial

- Geometry uses double-precision floating point. Results report residuals; only the small rational-exact workflow
  calls anything exact.
- A hyperbolic view is a finite patch: every cell that reaches within 2 units of the current center. Only the regular
  honeycombs are included; there is no builder for the other uniform ones yet.
- Projects that contain a hyperbolic space are saved in a newer format, which 0.28.0 and older can't open.
- Of the 73 tracked requirements, 34 are done and 39 are partial ([gap audit](GAP_AUDIT_2026-11-10.md)).
- Dense models can still be slow. Nets of other shapes can overlap; check before printing.
- The app isn't code-signed, so Windows may show a warning the first time you run it.

## Building it yourself

See [Run from source](../README.md#run-from-source) and [Architecture](ARCHITECTURE.md).
