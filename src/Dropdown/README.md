# Dropdown for Symfony!

A dropdown you can theme, that is still a native `<select>` underneath. The package ships a **Stimulus controller**
that enhances the select with a button and a listbox (**keyboard, type-ahead, smooth open and close**), a
**stylesheet driven by ten CSS custom properties**, and a **Twig component** that renders the markup. No Node build
step, no JavaScript to write. Install the bundle and go.

> Part of Motown ICT UX: one small Symfony bundle per control.

## Contents

- [Why](#why)
- [Install](#install)
- [A taste](#a-taste)
- [Theming](#theming)
- [Keyboard](#keyboard)
- [Accessibility](#accessibility)
- [Documentation](#documentation)
- [Requirements](#requirements)
- [Contributing](#contributing)
- [Credits](#credits)
- [Licence](#licence)

## Why

A native `<select>` cannot be styled once it is open: the list belongs to the operating system and looks different
on every device. Replacing it with a custom widget usually means giving up form submission, validation and the
no-JavaScript fallback. This package keeps the select as the value the form submits and puts a themeable button and
list on top of it, so the page works without JavaScript and looks the same everywhere with it.

## Install

The package is private. Declare its Git repository in the application, then require it:

```json
// composer.json
{
    "repositories": [
        {"type": "vcs", "url": "git@github.com:motownict/ux-dropdown.git"}
    ]
}
```

```console
composer require motownict/ux-dropdown
```

With Symfony Flex that is all. Without Flex, or when Flex is not allowed to touch your files, do its two steps by
hand:

```php
// config/bundles.php
return [
    // ...
    Motownict\UX\Dropdown\MotownictUXDropdownBundle::class => ['all' => true],
];
```

```json
// assets/controllers.json
{
    "controllers": {
        "@motownict/ux-dropdown": {
            "dropdown": {
                "enabled": true,
                "fetch": "eager",
                "autoimport": {
                    "@motownict/ux-dropdown/dist/style.css": true
                }
            }
        }
    },
    "entrypoints": []
}
```

That one line registers the AssetMapper path `@motownict/ux-dropdown` for the controller and its stylesheet, and,
when `symfony/ux-twig-component` is installed, the `Motownict:Dropdown` Twig component. The `controllers.json` entry
makes StimulusBundle load the controller and import the stylesheet with it. Nothing else to configure.

The application must already load Stimulus through StimulusBundle (`@hotwired/stimulus` in `importmap.php` and the
`@symfony/stimulus-bundle` loader started from its JavaScript entrypoint), as the StimulusBundle recipe sets up.

## A taste

With the Twig component:

```twig
{# templates/order/new.html.twig #}
<twig:Motownict:Dropdown
    name="size"
    label="Size"
    placeholder="Choose a size"
    :choices="{s: 'Small', m: 'Medium', l: 'Large'}"
    value="m"
    id="order-size"
    required
/>
```

It renders a plain labelled select that carries the controller, which is also what a browser without JavaScript
shows:

```html
<label><span>Size</span>
    <select name="size" data-controller="motownict--ux-dropdown--dropdown" id="order-size" required>
        <option value="">Choose a size</option>
        <option value="s">Small</option>
        <option value="m" selected>Medium</option>
        <option value="l">Large</option>
    </select>
</label>
```

Without the component, put the controller on any select of your own:

```twig
{# templates/order/new.html.twig #}
<select name="size" {{ stimulus_controller('@motownict/ux-dropdown/dropdown') }}>
    <option value="s">Small</option>
    <option value="m" selected>Medium</option>
    <option value="l" disabled>Large</option>
</select>
```

What you get:

- Value: the select stays in the form; choosing an option fires a bubbling `change` on it; a `change` from other
  code redraws the button.
- Pointer: click to open or close, hover marks an option, a press outside closes, one dropdown open at a time.
- Placement: opens upward when there is no room below.
- Disabled: a disabled select disables the button; disabled options are shown but cannot be chosen.
- Motion: CSS transitions, switched off under `prefers-reduced-motion`.
- Teardown: disconnecting the controller leaves the plain select.

## Theming

Set any of these custom properties on `:root`, or on an ancestor to theme one part of a page. Nothing else needs
overriding.

| Property | Styles | Default |
|---|---|---|
| `--ux-bg` | background of the button and the list | `#fff` |
| `--ux-fg` | text; border of the button on hover | `#1a1a1a` |
| `--ux-dim` | caret, placeholder and disabled text | `#6b6b6b` |
| `--ux-line` | border of the button and the list | `#c9c9c9` |
| `--ux-hover` | background of the marked option | `#f3f3f3` |
| `--ux-accent` | focus ring, open border, tick of the selected option | `#1a1a1a` |
| `--ux-radius` | corner radius of the button and the options | `8px` |
| `--ux-radius-pop` | corner radius of the list | `12px` |
| `--ux-h` | height of the button | `46px` |
| `--ux-shadow` | shadow of the list | `0 22px 44px -26px rgba(0, 0, 0, .45)` |

```css
/* assets/styles/app.css */
:root {
    --ux-accent: #0b6e4f;
    --ux-radius: 4px;
    --ux-h: 40px;
}
```

## Keyboard

Focus stays on the button; the keys act on the list.

| Key | Closed | Open |
|---|---|---|
| `ArrowDown`, `ArrowUp` | opens | marks the next or previous option |
| `Home`, `End` | | marks the first or last option |
| `Enter`, `Space` | opens | chooses the marked option and closes |
| `Escape`, `Tab` | | closes without changing the value |
| Letters and digits | selects the first option starting with what was typed | marks it |

Typed characters accumulate for 600 ms, so typing `me` quickly finds "Medium". Disabled options are skipped by every
key.

## Accessibility

- The button has `aria-haspopup="listbox"` and `aria-expanded`; the list has `role="listbox"`; each option has
  `role="option"` and `aria-selected`, and `aria-disabled="true"` when it cannot be chosen.
- The native select keeps the form's label, value and validation. It is taken out of the tab order
  (`tabindex="-1"`); focusing it, for example by clicking its label or when the browser reports a validation error,
  moves focus to the button.
- Transitions are removed under `prefers-reduced-motion: reduce`.

Known limits, stated plainly: the button's accessible name is the selected option's text, not the label's, and the
option marked with the arrow keys is not announced through `aria-activedescendant`. Screen-reader users hear the
value change when an option is chosen.

## Documentation

[docs/index.md](docs/index.md): the markup and class names, the component's props, Symfony forms, lazy loading and
the limits.

## Requirements

- PHP **8.4** or newer
- Symfony **7.4**
- `symfony/stimulus-bundle` **3.x**
- Optional: `symfony/asset-mapper` **7.4** to serve the assets without a build step, `symfony/ux-twig-component`
  **3.x** for `<twig:Motownict:Dropdown>`
- A browser with ES2022 class fields and CSS `color-mix()` (every evergreen browser since 2023)

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). The gate runs PHP CS Fixer, PHPStan at level max, PHPUnit against real
kernels and Vitest against a real Stimulus application.

## Credits

Built and maintained by Motown ICT.

## Licence

Proprietary: all rights reserved by Motown ICT; see [LICENSE](LICENSE).
