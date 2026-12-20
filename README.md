# Motown ICT UX

Form and interface controls for Symfony applications, built the way [Symfony UX](https://ux.symfony.com) is: one
source repository, and inside it one small Symfony bundle per control. Each bundle ships a hand-written Stimulus
controller, its stylesheet and, where it helps, a Twig component, and is installed under its own Composer name.
Applications need no Node build step to use any of them.

## Contents

- [Packages](#packages)
- [Install](#install)
- [How a package is laid out](#how-a-package-is-laid-out)
- [Development](#development)
- [Requirements](#requirements)
- [Licence](#licence)

## Packages

| Package | Composer name | Folder | What it is |
|---|---|---|---|
| Datepicker | `motownict/ux-datepicker` | [`src/Datepicker`](src/Datepicker/README.md) | A themeable date picker that enhances a native `<input type="date">` |
| Disclosure | `motownict/ux-disclosure` | [`src/Disclosure`](src/Disclosure/README.md) | Smooth opening and closing of native `<details>`, with an open all / close all control |
| Dropdown | `motownict/ux-dropdown` | [`src/Dropdown`](src/Dropdown/README.md) | A themeable dropdown that enhances a native `<select>` |
| Scrollspy | `motownict/ux-scrollspy` | [`src/Scrollspy`](src/Scrollspy/README.md) | A sticky section bar for long pages: marks the section in view, jumps to any section, folds into one line on a phone |
| Sort | `motownict/ux-sort` | [`src/Sort`](src/Sort/README.md) | Client-side sorting of a list or grid already on the page, with pressed buttons or a select |
| Stepper | `motownict/ux-stepper` | [`src/Stepper`](src/Stepper/README.md) | A themeable "− count +" control that enhances a native `<input type="number">` |
| Tabs | `motownict/ux-tabs` | [`src/Tabs`](src/Tabs/README.md) | Accessible tabs after the WAI-ARIA pattern, from markup that shows every panel without JavaScript |
| Viewer | `motownict/ux-viewer` | [`src/Viewer`](src/Viewer/README.md) | A themeable photo viewer that opens the images of a gallery full screen |

## Install

Install the package you need, never this repository: the root `composer.json` is a development manifest and is not
installable. Each package's README has its own install steps, for example
[Dropdown: Install](src/Dropdown/README.md#install).

Each package is published under its own Composer name, `motownict/ux-<name>`, from that package's own Git
repository.

A package has to be installed under its own name. Symfony Flex looks for `vendor/<package>/assets/package.json` to
fill `assets/controllers.json`, and StimulusBundle asks Composer where `<package>` is installed; neither finds a
package that another one merely `replace`s. That is why the root manifest has no `replace` section.

## How a package is laid out

Every control lives in `src/<Name>/` and is a complete Symfony bundle:

```text
src/<Name>/
├── assets/
│   ├── package.json        # "symfony" key: the controllers and importmap entries Flex registers
│   ├── dist/               # what the browser loads, written by hand: controller.js, style.css
│   └── test/unit/          # Vitest tests of the controller
├── config/                 # service definitions, explicit, ids prefixed with the bundle alias
├── docs/index.md           # documentation entry point
├── src/                    # PHP, namespace Motownict\UX\<Name>
│   └── MotownictUX<Name>Bundle.php
├── templates/components/   # Twig component templates
├── tests/                  # PHPUnit, with small kernels in tests/Kernel/
├── CHANGELOG.md
├── CONTRIBUTING.md
├── LICENSE
├── README.md
├── composer.json           # motownict/ux-<name>, type symfony-bundle, keyword symfony-ux
├── phpstan.dist.neon
└── phpunit.dist.xml
```

Names follow from the folder name. For `src/Dropdown`: namespace `Motownict\UX\Dropdown`, bundle class
`MotownictUXDropdownBundle`, bundle alias `motownict_ux_dropdown`, Composer name `motownict/ux-dropdown`, npm name
`@motownict/ux-dropdown` and Stimulus identifier `motownict--ux-dropdown--dropdown`.

The bundle class is spelled with `UX` in capitals because Symfony Flex derives the class it enables in
`config/bundles.php` from the namespace: for `Motownict\UX\Dropdown` it looks for `MotownictUXDropdownBundle`.

## Development

Install the tools once, from the repository root:

```console
composer install
npm install
```

Node is used here only to run the JavaScript tests. Nothing is compiled: `assets/dist/` is edited directly.

One command is the gate. It must be green before any change is handed over:

```console
composer check
```

It runs, in order:

| Script | What it does |
|---|---|
| `composer cs:check` | PHP CS Fixer in dry-run (`@Symfony`, `@Symfony:risky`, strict types). `composer cs:fix` applies the fixes. |
| `composer phpstan` | PHPStan at level max, per package |
| `composer test` | PHPUnit, per package |
| `composer test:js` | Vitest with jsdom, a real Stimulus application per test |

Tests come first: a change starts with a failing test.

To add a control, copy the shape of `src/Dropdown`, add its namespace to `autoload-dev` and its configuration files
to the `phpstan` and `test` scripts in the root `composer.json`, and add its row to [Packages](#packages).

### Publishing a package

Each package is mirrored to its own read-only repository, `motownict/ux-<name>`, which is what applications and
Packagist install. The packages and their folders are listed in [`splitsh.json`](splitsh.json), in the format
symfony/ux uses. The [Split packages](.github/workflows/split.yml) workflow runs [`bin/split.sh`](bin/split.sh) on
every push to `main` and on every `v*` tag: the folder's history goes to the package's `main`, a tag to the same tag
in every package.

The workflow pushes with one deploy key per package: the public half on the package repository with write access, the
private half in this repository's secrets as `SPLIT_KEY_UX_<NAME>`. A new package needs its repository, its key, a line
in `splitsh.json` and a line in the workflow's `env`.

By hand, with your own access to the package repositories:

```console
bin/split.sh                   # main of every package
bin/split.sh ux-dropdown       # one package
bin/split.sh --tag v0.1.0      # a tag, to every package
```

The package repositories are written by the split only; changes are made here.

## Requirements

- PHP **8.4** or newer
- Symfony **7.4**
- `symfony/stimulus-bundle` **3.x**
- Node **20** or newer, for development only

## Licence

AGPL-3.0-or-later, copyright Motown ICT; see [LICENSE](LICENSE).
