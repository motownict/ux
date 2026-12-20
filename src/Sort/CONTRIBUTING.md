# Contributing

This package is developed in the Motown ICT UX monorepo, as `src/Sort`. Changes are made there, with that
repository's tools; this page says what a change must satisfy.

## Contents

- [Setting up](#setting-up)
- [The gate](#the-gate)
- [Rules](#rules)

## Setting up

From the monorepo root:

```console
composer install
npm install
```

## The gate

```console
composer check
```

It runs PHP CS Fixer (`@Symfony`, `@Symfony:risky`, strict types), PHPStan at level max, PHPUnit and Vitest. All four
must pass.

## Rules

- Write the failing test first: PHPUnit in `tests/`, Vitest in `assets/test/unit/`.
- `assets/dist/` is hand-written and is what applications load. There is no build step; do not add one.
- Services are defined explicitly in `config/`, with ids prefixed `motownict_ux_sort.` (a leading dot for
  internal ones). No autowiring, no autoconfiguration.
- Colours are only ever read from `--ux-*` custom properties (the pill's shape and size are the control's own);
  class names start with `ux-sort`.
- Examples and test data are synthetic. Never name a real organisation, site or person.
- Every Markdown file opens with an introduction and a `## Contents` list.
