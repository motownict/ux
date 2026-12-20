# Changelog

Notable changes to `motownict/ux-datepicker`, newest first. Versions follow [Semantic Versioning](https://semver.org).

## Contents

- [0.3.0 — 2026-12-20](#030--2026-12-20)
- [0.2.0 — 2026-12-20](#020--2026-12-20)
- [0.1.0 — 2026-12-14](#010--2026-12-14)

## 0.3.0 — 2026-12-20

No change to this package; released with the first versions of ux-scrollspy, ux-sort and ux-tabs.

## 0.2.0 — 2026-12-20

No change to this package; released with the first versions of ux-disclosure, ux-stepper and ux-viewer.

## 0.1.0 — 2026-12-14

First release.

- Stimulus controller `motownict--ux-datepicker--datepicker`, connected to a native `<input type="date">`: button
  with the date in the page's locale, popover calendar, minimum and maximum dates, week start, keyboard, upward
  opening, disabled and read-only input.
- Stylesheet themed through `--ux-*` custom properties, loaded with the controller.
- Twig component `Motownict:Datepicker`, registered when TwigComponentBundle is.
- AssetMapper path `@motownict/ux-datepicker`, registered when AssetMapper is available.
- Licence: AGPL-3.0-or-later.
