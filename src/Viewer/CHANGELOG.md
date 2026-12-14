# Changelog

Notable changes to `motownict/ux-viewer`, newest first. Versions follow [Semantic Versioning](https://semver.org).

## Contents

- [0.1.0](#010)

## 0.1.0

Not released yet.

- Stimulus controller `motownict--ux-viewer--viewer`, connected to a gallery element: every image inside opens in
  one shared full-screen modal dialog with caption, counter, previous and next, arrow keys, swipe, focus trap,
  scroll lock and focus returned on close; larger files through `data-full` or a link around the image; optional
  view-all button.
- Stylesheet themed through `--ux-*` custom properties, loaded with the controller; adds `--ux-overlay` and
  `--ux-on-overlay` for the backdrop.
- Twig component `Motownict:Viewer`, registered when TwigComponentBundle is.
- AssetMapper path `@motownict/ux-viewer`, registered when AssetMapper is available.
- Licence: AGPL-3.0-or-later.
