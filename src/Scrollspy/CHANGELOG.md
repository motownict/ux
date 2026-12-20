# Changelog

Notable changes to `motownict/ux-scrollspy`, newest first. Versions follow [Semantic Versioning](https://semver.org).

## Contents

- [0.3.0 — 2026-12-20](#030--2026-12-20)

## 0.3.0 — 2026-12-20

First release. The package was added to Motown ICT UX after 0.2.0, so its first version is the repository's 0.3.0.

- Stimulus controller `motownict--ux-scrollspy--scrollspy`, connected to a `<nav>` of in-page links: the current
  section decided by IntersectionObserver (the last section past a line under the bar, the first before any, the last
  at the bottom of the page) and marked with `aria-current="location"` and a class; the bar's offset published as
  `--ux-scrollspy-offset`; smooth jumps that land under the bar, update the address and move focus to the section;
  a one-line fold below a breakpoint or when the links do not fit, closed by a link, `Escape`, a press outside or
  focus leaving; reduced motion; a `refresh` action for sections added later.
- Optional stylesheet themed through `--ux-*` custom properties, loaded with the controller; adds
  `--ux-scrollspy-top`, `--ux-scrollspy-width` and `--ux-scrollspy-gutter`.
- Twig component `Motownict:Scrollspy`, registered when TwigComponentBundle is.
- AssetMapper path `@motownict/ux-scrollspy`, registered when AssetMapper is available.
- Licence: AGPL-3.0-or-later.
