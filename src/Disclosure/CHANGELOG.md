# Changelog

Notable changes to `motownict/ux-disclosure`, newest first. Versions follow [Semantic Versioning](https://semver.org).

## Contents

- [0.1.0](#010)

## 0.1.0

Not released yet.

- Stimulus controller `motownict--ux-disclosure--disclosure`, connected to a container of native `<details>`:
  animated opening and closing, exclusive mode, an open all / close all action with its label and `aria-expanded`,
  reduced motion, interrupted animations, items added later, native `name` groups.
- Optional stylesheet themed through `--ux-*` custom properties, loaded with the controller.
- Twig components `Motownict:Disclosure` and `Motownict:Disclosure:Item`, registered when TwigComponentBundle is.
- AssetMapper path `@motownict/ux-disclosure`, registered when AssetMapper is available.
- Licence: AGPL-3.0-or-later.
