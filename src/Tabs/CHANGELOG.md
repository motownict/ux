# Changelog

Notable changes to `motownict/ux-tabs`, newest first. Versions follow [Semantic Versioning](https://semver.org).

## Contents

- [0.3.0 — 2026-12-20](#030--2026-12-20)

## 0.3.0 — 2026-12-20

First release. The package was added to Motown ICT UX after 0.2.0, so its first version is the repository's 0.3.0.

- Stimulus controller `motownict--ux-tabs--tabs`, connected to a container of tabs and panels, after the WAI-ARIA
  Authoring Practices tabs pattern: roles, ids and links set by the controller, a roving tabindex, arrow keys that
  wrap, Home and End, automatic or manual activation, a vertical orientation, right-to-left documents, an opt-in URL
  hash, a `change` event, `data-on` on the container, content added later, and every attribute given back on
  disconnect.
- Optional stylesheet themed through `--ux-*` custom properties, loaded with the controller: an underline that grows
  under the selected tab, a panel that fades in, reduced motion respected.
- Twig components `Motownict:Tabs` and `Motownict:Tabs:Tab`, registered when TwigComponentBundle is; without
  JavaScript they show every panel under a heading.
- AssetMapper path `@motownict/ux-tabs`, registered when AssetMapper is available.
- Licence: AGPL-3.0-or-later.
