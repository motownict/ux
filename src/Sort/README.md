# Sort for Symfony!

Sorting for a list or a grid of cards the server has already rendered: "Shortest · Lowest price · Longest", and back
to the order you chose. The package ships a **Stimulus controller** that reorders the elements themselves (**numbers
and text compared properly, a stable sort, a smooth FLIP animation, an announcement for screen readers, the choice
remembered if you want**), an **optional pill-button stylesheet driven by five CSS custom properties**, and a **Twig
component** that renders the button group. No Node build step, no JavaScript to write. Install the bundle and go.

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

A list of a few dozen items does not need a round trip to the server to be put in another order: every value is
already on the page. The quick script that sorts it usually compares numbers as text ("100" before "30"), forgets
the items with no price, loses keyboard focus, leaves the reading order behind the visual one, and tells a
screen-reader user nothing. This package does the sort once, properly, on the markup you already render.

## Install

```console
composer require motownict/ux-sort
```

With Symfony Flex that is all. Without Flex, or when Flex is not allowed to touch your files, do its two steps by
hand:

```php
// config/bundles.php
return [
    // ...
    Motownict\UX\Sort\MotownictUXSortBundle::class => ['all' => true],
];
```

```json
// assets/controllers.json
{
    "controllers": {
        "@motownict/ux-sort": {
            "sort": {
                "enabled": true,
                "fetch": "eager",
                "autoimport": {
                    "@motownict/ux-sort/dist/style.css": true
                }
            }
        }
    },
    "entrypoints": []
}
```

That one line registers the AssetMapper path `@motownict/ux-sort` for the controller and its stylesheet, and, when
`symfony/ux-twig-component` is installed, the `Motownict:Sort` Twig component. The `controllers.json` entry makes
StimulusBundle load the controller and import the stylesheet with it. Nothing else to configure.

The application must already load Stimulus through StimulusBundle (`@hotwired/stimulus` in `importmap.php` and the
`@symfony/stimulus-bundle` loader started from its JavaScript entrypoint), as the StimulusBundle recipe sets up.

## A taste

Give each item of the list its sort keys as `data-sort-<key>` attributes:

```twig
{# templates/product/index.html.twig #}
<twig:Motownict:Sort :options="{'': 'Recommended', 'weight': 'Lightest', 'price': 'Lowest price', '-weight': 'Heaviest'}" for="#products" label="Sort" />

<ul id="products">
    {% for product in products %}
        <li data-sort-weight="{{ product.weight }}" data-sort-price="{{ product.price }}">{{ product.name }}</li>
    {% endfor %}
</ul>
```

The component renders a labelled group of toggle buttons that carries the controller. It is hidden until the
controller connects, since without JavaScript the buttons would do nothing:

```html
<div data-controller="motownict--ux-sort--sort" data-motownict--ux-sort--sort-for-value="#products"
    class="ux-sort" role="group" hidden aria-label="Sort">
    <span class="ux-sort__label" aria-hidden="true">Sort</span>
    <button type="button" class="ux-sort__button" value="" aria-pressed="true"
        data-motownict--ux-sort--sort-target="button">Recommended</button>
    <button type="button" class="ux-sort__button" value="weight" aria-pressed="false"
        data-motownict--ux-sort--sort-target="button">Lightest</button>
    <!-- … -->
</div>
```

Each button's `value` names the order: a key (`price`, ascending), a key after a minus (`-price`, descending), or
nothing (the order the server rendered). A `<select>` does the same with its options' values:

```twig
{# templates/product/index.html.twig #}
<div {{ stimulus_controller('@motownict/ux-sort/sort', {for: '#products'}) }}>
    <label>Sort
        <select {{ stimulus_target('@motownict/ux-sort/sort', 'select') }}>
            <option value="">Recommended</option>
            <option value="price">Lowest price</option>
            <option value="-price">Highest price</option>
        </select>
    </label>
</div>
```

Add `{{ stimulus_controller('@motownict/ux-dropdown/dropdown') }}` to that select and it becomes a
[Motown ICT dropdown](https://github.com/motownict/ux-dropdown); the two work together.

What you get:

- Comparison: two values that are both numbers (`30`, `-1.5`, `1e3`) are compared as numbers; anything else as text,
  with `Intl.Collator` in the language of the list's closest `lang` attribute and numeric collation, so "Item 2"
  comes before "Item 10" and "émile" sits beside "Emma".
- Missing values: items without the attribute, or with an empty one, go last in either direction.
- Stability: items with equal values keep the order the server rendered them in, also descending and after other
  sorts; items added later come after the server's ones.
- The DOM itself: the elements are moved, so the reading order, the tab order and the visual order agree; focus
  stays on the element that had it.
- Motion: each item slides from where it was to where it lands (FLIP, 300 ms by default); a new choice during the
  slide starts from where the items are seen. Nothing moves under `prefers-reduced-motion: reduce`.
- Memory, opt-in: `persist` keeps the choice in `sessionStorage` for the visit, `param` writes it to the address
  (`?sort=-price`) so a shared or reloaded link opens sorted.
- Event: `motownict--ux-sort--sort:sorted` after every choice, with `{ by, key, direction }`.
- Teardown: disconnecting the controller leaves the list in its current order.

## Options

Each option is a Stimulus value on the controller element, and a prop of the same name on the `Motownict:Sort`
component.

| Value | Accepts | Default |
|---|---|---|
| `for` | a CSS selector of the list, such as `#products`; or put the `list` target on the list inside the group | none |
| `persist` | `true`: the choice is kept in `sessionStorage` and restored when the page is shown again | `false` |
| `param` | the name of a query parameter the choice is written to and read from, such as `sort` | none |
| `announcement` | what screen readers hear after sorting, `{label}` standing for the chosen text | `Sorted by {label}` |
| `duration` | length of the animation in milliseconds | `300` |
| `easing` | a CSS easing | `cubic-bezier(.2, .7, .2, 1)` |

```html
<!-- templates/product/index.html.twig -->
<div data-controller="motownict--ux-sort--sort"
    data-motownict--ux-sort--sort-for-value="#products"
    data-motownict--ux-sort--sort-param-value="sort"
    data-motownict--ux-sort--sort-announcement-value="Trié par {label}">
```

The component also takes `options` (labels by order), `label` (the group's name, `Sort` by default, `null` for none)
and `value` (the order the page is rendered in; the `''` option when omitted).

## Theming

The stylesheet is optional: it draws the buttons with the class `ux-sort__button` as pills, the pressed one filled
with the accent colour. Set any of these custom properties on `:root`, or on an ancestor to theme one part of a page.
They are the same properties the other Motown ICT UX controls read, so one set themes them all.

| Property | Styles | Default |
|---|---|---|
| `--ux-fg` | text of the buttons; their border on hover | `#1a1a1a` |
| `--ux-dim` | the label before the buttons | `#6b6b6b` |
| `--ux-line` | border of the buttons | `#c9c9c9` |
| `--ux-accent` | background and border of the pressed button, focus ring | `#1a1a1a` |
| `--ux-on-accent` | text of the pressed button | `#fff` |

```css
/* assets/styles/app.css */
:root {
    --ux-accent: #0b6e4f;
    --ux-on-accent: #fff;
}
```

To use your own button styles, render your own buttons with the `button` target and without the class
`ux-sort__button`, and style them by `[aria-pressed="true"]`.

## Keyboard

The browser's own: `Tab` reaches each button, `Enter` or `Space` presses it; a select works as a select. Focus is not
moved by sorting.

## Accessibility

- The buttons are toggle buttons with `aria-pressed`, as in the WAI-ARIA Authoring Practices
  [Button pattern](https://www.w3.org/WAI/ARIA/apg/patterns/button/); their labels never change.
- The component's group has `role="group"` and the label as its `aria-label`.
- After a choice, a visually hidden `role="status"` region (`aria-live="polite"`) inside the group announces the new
  order; nothing is announced when the page loads.
- The elements are reordered in the DOM, not with CSS `order`, so assistive technology reads them in the order shown.
- Under `prefers-reduced-motion: reduce` nothing slides and the buttons do not fade.

Known limits, stated plainly: choosing the same order twice in a row announces the same text, which some screen
readers do not repeat; the buttons do not name the list with `aria-controls`.

## Documentation

[docs/index.md](docs/index.md): the sort rules, the markup and class names, restoring the choice, the event, the
component's props, lazy loading and the limits.

## Requirements

- PHP **8.4** or newer
- Symfony **7.4**
- `symfony/stimulus-bundle` **3.x**
- Optional: `symfony/asset-mapper` **7.4** to serve the assets without a build step, `symfony/ux-twig-component`
  **3.x** for `<twig:Motownict:Sort>`
- A browser with ES2022 class fields and `Intl.Collator`; the animation needs the Web Animations API (every evergreen
  browser since 2020), without it items move at once

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). The gate runs PHP CS Fixer, PHPStan at level max, PHPUnit against real
kernels and Vitest against a real Stimulus application.

## Credits

Built and maintained by Motown ICT.

## Licence

AGPL-3.0-or-later, copyright Motown ICT; see [LICENSE](LICENSE).
