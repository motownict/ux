# Changelog

Notable changes to `motownict/ux-sort`, newest first. Versions follow [Semantic Versioning](https://semver.org).

## Contents

- [0.3.0 — 2026-12-20](#030--2026-12-20)

## 0.3.0 — 2026-12-20

First release. The package was added to Motown ICT UX after 0.2.0, so its first version is the repository's 0.3.0.

- Stimulus controller `motownict--ux-sort--sort`, connected to a container of controls: sorts the children of a list
  by their `data-sort-<key>` attributes, numbers as numbers and text with the page language's collation, ascending or
  descending, items without the key last, stable; the server's order restored with the empty choice.
- Toggle buttons with `aria-pressed`, or a native `<select>` (also one enhanced by `motownict/ux-dropdown`).
- A polite live region announcing the new order; focus kept; the elements themselves reordered, animated with FLIP
  and still under `prefers-reduced-motion`.
- Optional memory of the choice in `sessionStorage` and in a query parameter.
- Event `motownict--ux-sort--sort:sorted`.
- Optional stylesheet themed through `--ux-*` custom properties, loaded with the controller.
- Twig component `Motownict:Sort`, registered when TwigComponentBundle is.
- AssetMapper path `@motownict/ux-sort`, registered when AssetMapper is available.
- Licence: AGPL-3.0-or-later.
