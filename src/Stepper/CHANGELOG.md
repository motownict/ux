# Changelog

Notable changes to `motownict/ux-stepper`, newest first. Versions follow [Semantic Versioning](https://semver.org).

## Contents

- [0.3.0 — 2026-12-20](#030--2026-12-20)
- [0.2.0 — 2026-12-20](#020--2026-12-20)

## 0.3.0 — 2026-12-20

No change to this package; released with the first versions of ux-scrollspy, ux-sort and ux-tabs.

## 0.2.0 — 2026-12-20

First release. The package was added to Motown ICT UX after 0.1.0, so its first version is the repository's 0.2.0.

- Stimulus controller `motownict--ux-stepper--stepper`, connected to a native `<input type="number">`: decrease and
  increase buttons beside the input, step, minimum and maximum from its attributes, hold to repeat, typed values
  clamped, `Home` and `End`, disabled and read-only input.
- Stylesheet themed through `--ux-*` custom properties, loaded with the controller.
- Twig component `Motownict:Stepper`, registered when TwigComponentBundle is.
- AssetMapper path `@motownict/ux-stepper`, registered when AssetMapper is available.
- Licence: AGPL-3.0-or-later.
