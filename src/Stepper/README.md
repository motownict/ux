# Stepper for Symfony!

A "− count +" control you can theme, that is still a native `<input type="number">` underneath. The package ships
a **Stimulus controller** that puts a decrease and an increase button on either side of the input (**step, minimum
and maximum from the input's own attributes, hold to repeat, typed values clamped**), a **stylesheet driven by
eight CSS custom properties**, and a **Twig component** that renders the markup. No Node build step, no JavaScript
to write. Install the bundle and go.

> Part of Motown ICT UX: one small Symfony bundle per control.

**This repository is a READ-ONLY sub-tree split**. See https://github.com/motownict/ux to create issues or submit
pull requests.

## Contents

- [Why](#why)
- [Install](#install)
- [A taste](#a-taste)
- [Options](#options)
- [Theming](#theming)
- [Keyboard](#keyboard)
- [Accessibility](#accessibility)
- [Documentation](#documentation)
- [Requirements](#requirements)
- [Contributing](#contributing)
- [Credits](#credits)
- [Licence](#licence)

## Why

Counts such as travellers, rooms or quantities are whole numbers that people change by one more often than they
type them. A native number input has spin arrows for that, but they are tiny, impossible to theme and missing on
most phones. Custom counters usually show the number as plain text, which the form does not submit and a browser
without JavaScript does not show. This package keeps the number input as the field people type into and the form
submits, and adds two large themeable buttons beside it, so the page works without JavaScript and is easy to use
with it.

## Install

```console
composer require motownict/ux-stepper
```

With Symfony Flex that is all. Without Flex, or when Flex is not allowed to touch your files, do its two steps by
hand:

```php
// config/bundles.php
return [
    // ...
    Motownict\UX\Stepper\MotownictUXStepperBundle::class => ['all' => true],
];
```

```json
// assets/controllers.json
{
    "controllers": {
        "@motownict/ux-stepper": {
            "stepper": {
                "enabled": true,
                "fetch": "eager",
                "autoimport": {
                    "@motownict/ux-stepper/dist/style.css": true
                }
            }
        }
    },
    "entrypoints": []
}
```

That one line registers the AssetMapper path `@motownict/ux-stepper` for the controller and its stylesheet, and,
when `symfony/ux-twig-component` is installed, the `Motownict:Stepper` Twig component. The `controllers.json` entry
makes StimulusBundle load the controller and import the stylesheet with it. Nothing else to configure.

The application must already load Stimulus through StimulusBundle (`@hotwired/stimulus` in `importmap.php` and the
`@symfony/stimulus-bundle` loader started from its JavaScript entrypoint), as the StimulusBundle recipe sets up.

## A taste

With the Twig component:

```twig
{# templates/booking/new.html.twig #}
<twig:Motownict:Stepper name="adults" value="2" min="1" max="12" label="Adults" />
```

It renders a label and a plain number input that carries the controller, which is also what a browser without
JavaScript shows:

```html
<label for="ux-stepper-adults">Adults</label>
<span class="ux-stepper"><input type="number" name="adults" id="ux-stepper-adults" value="2" min="1" max="12"
    inputmode="numeric" data-controller="motownict--ux-stepper--stepper"></span>
```

Without the component, put the controller on any number input of your own:

```twig
{# templates/booking/new.html.twig #}
<label for="rooms">Rooms</label>
<input type="number" id="rooms" name="rooms" value="1" min="1" max="8"
    {{ stimulus_controller('@motownict/ux-stepper/stepper') }}>
```

What you get:

- Value: the input stays in the form and stays the field you type into; each press of a button changes it by the
  input's `step` and fires bubbling `input` and `change` events on it, as a user edit does.
- Limits: `min` (0 when absent) and `max` (none when absent) come from the input's attributes; a button is disabled
  at its limit, and a typed value outside the limits is brought back inside them when it is committed.
- Holding a button steps once, then repeats after 400 ms every 80 ms until the pointer is released or leaves it.
- Typing and the arrow keys: the buttons follow every value the input receives.
- Disabled: a disabled or read-only input disables both buttons; changes to `min`, `max`, `step`, `disabled` and
  `readonly` are followed at once.
- Motion: CSS transitions, switched off under `prefers-reduced-motion`.
- Teardown: disconnecting the controller removes the buttons and leaves the plain number input, with its value.

## Options

The limits are the input's own `min`, `max` and `step` attributes. The words of the buttons are Stimulus values on
the input, and props of the same name on the Twig component.

| Value | Accepts | Default |
|---|---|---|
| `decreaseLabel` | the word that names the decrease button, followed by the field's label | `Decrease` |
| `increaseLabel` | the word that names the increase button, followed by the field's label | `Increase` |

```html
<!-- templates/booking/new.html.twig -->
<label for="children">Enfants</label>
<input type="number" id="children" name="children" value="0" max="6"
    data-controller="motownict--ux-stepper--stepper"
    data-motownict--ux-stepper--stepper-decrease-label-value="Retirer"
    data-motownict--ux-stepper--stepper-increase-label-value="Ajouter">
```

## Theming

Set any of these custom properties on `:root`, or on an ancestor to theme one part of a page. Nothing else needs
overriding. They are the same properties the other Motown ICT UX controls read, so one set themes them all.

| Property | Styles | Default |
|---|---|---|
| `--ux-bg` | background of the field | `#fff` |
| `--ux-fg` | the count; border of the field on hover | `#1a1a1a` |
| `--ux-dim` | the count of a disabled field | `#6b6b6b` |
| `--ux-line` | border of the field; a button at its limit | `#c9c9c9` |
| `--ux-hover` | background of the button under the pointer | `#f3f3f3` |
| `--ux-accent` | the − and + signs, focus ring and border | `#1a1a1a` |
| `--ux-radius` | corner radius of the field and the buttons | `8px` |
| `--ux-h` | height of the field, and width of each button | `46px` |

```css
/* assets/styles/app.css */
:root {
    --ux-accent: #0b6e4f;
    --ux-radius: 4px;
    --ux-h: 40px;
}
```

## Keyboard

Focus stays in the input, which is the only stop in the tab order; the buttons are for pointers and touch.

| Key | Does |
|---|---|
| `ArrowUp`, `ArrowDown` | the browser's own step up and down, within `min` and `max` |
| `Home` | sets the minimum |
| `End` | sets the highest step not above the maximum; with no maximum it moves the caret as usual |
| Digits, `Backspace`, … | edit the number as text; a value outside the limits is clamped when the field is left |

## Accessibility

Roles and keys follow the WAI-ARIA Authoring Practices
[spinbutton pattern](https://www.w3.org/WAI/ARIA/apg/patterns/spinbutton/) and its
[Quantity Spin Button](https://www.w3.org/WAI/ARIA/apg/patterns/spinbutton/examples/quantity-spinbutton/) example.

- The input keeps the implicit `spinbutton` role of `<input type="number">`; no `role` is added. The browser
  already exposes its value, minimum and maximum (what `aria-valuenow`, `aria-valuemin` and `aria-valuemax` would
  say) and steps it with the arrow keys, so copying them by hand could only drift from the truth.
- The buttons are taken out of the tab order (`tabindex="-1"`), as in the example: the arrow keys do the same for
  keyboard users, and touch, pointer and voice users still reach them. Pressing one does not take focus from the
  input.
- Each button is named "Decrease" or "Increase" followed by the field's label ("Decrease Adults"), taken from the
  input's `aria-label` or its first `<label>`, and points at the input with `aria-controls` when the input has an
  `id`. The − and + signs are hidden from assistive technology.
- A button at its limit is `disabled`.
- Transitions are removed under `prefers-reduced-motion: reduce`.

Known limits, stated plainly: the example announces a value change through a live region, this control relies on
the screen reader announcing the input's new value; and `PageUp` and `PageDown`, optional in the pattern, are not
handled. A label wrapped around the input would also contain the buttons and add their names to the input's own;
point the label at the input with `for`, as the Twig component does.

## Documentation

[docs/index.md](docs/index.md): the markup and class names, how values are stepped and clamped, the component's
props, Symfony forms, lazy loading and the limits.

## Requirements

- PHP **8.4** or newer
- Symfony **7.4**
- `symfony/stimulus-bundle` **3.x**
- Optional: `symfony/asset-mapper` **7.4** to serve the assets without a build step, `symfony/ux-twig-component`
  **3.x** for `<twig:Motownict:Stepper>`
- A browser with ES2022 class fields, CSS `color-mix()` and pointer events (every evergreen browser since 2023)

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). The gate runs PHP CS Fixer, PHPStan at level max, PHPUnit against real
kernels and Vitest against a real Stimulus application.

## Credits

Built and maintained by Motown ICT.

## Licence

AGPL-3.0-or-later, copyright Motown ICT; see [LICENSE](LICENSE).
