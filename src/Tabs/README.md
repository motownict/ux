# Tabs for Symfony!

Accessible tabs built from markup that already works without them. The package ships a **Stimulus controller** that
follows the **WAI-ARIA tabs pattern** (**roles and ids set for you, a roving tabindex, arrow keys, Home and End,
automatic or manual activation, vertical lists, right-to-left documents, an opt-in URL hash**), an **optional
stylesheet driven by six CSS custom properties**, and **two Twig components** whose output shows every panel under
its heading when JavaScript is off. No Node build step, no JavaScript to write. Install the bundle and go.

> Part of Motown ICT UX: one small Symfony bundle per control.

**This repository is a READ-ONLY sub-tree split**. See https://github.com/motownict/ux to create issues or submit
pull requests.

## Contents

- [Why](#why)
- [Install](#install)
- [A taste](#a-taste)
- [Options](#options)
- [Events](#events)
- [Theming](#theming)
- [Keyboard](#keyboard)
- [Accessibility](#accessibility)
- [Documentation](#documentation)
- [Requirements](#requirements)
- [Contributing](#contributing)
- [Credits](#credits)
- [Licence](#licence)

## Why

Tabs fit content that is read one part at a time: the days of a programme, the prices and the conditions of an
offer, the options of a form. Done by hand they rarely get the details right: the roles and the links between tab
and panel, the arrow keys, the single tab stop, what the page shows before the script runs. This package takes plain
markup in which every panel is visible under its heading, and turns it into a tab set the way the
[WAI-ARIA Authoring Practices](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/) describe, then gives the markup back
untouched when it disconnects.

## Install

```console
composer require motownict/ux-tabs
```

With Symfony Flex that is all. Without Flex, or when Flex is not allowed to touch your files, do its two steps by
hand:

```php
// config/bundles.php
return [
    // ...
    Motownict\UX\Tabs\MotownictUXTabsBundle::class => ['all' => true],
];
```

```json
// assets/controllers.json
{
    "controllers": {
        "@motownict/ux-tabs": {
            "tabs": {
                "enabled": true,
                "fetch": "eager",
                "autoimport": {
                    "@motownict/ux-tabs/dist/style.css": true
                }
            }
        }
    },
    "entrypoints": []
}
```

That one line registers the AssetMapper path `@motownict/ux-tabs` for the controller and its stylesheet, and, when
`symfony/ux-twig-component` is installed, the `Motownict:Tabs` and `Motownict:Tabs:Tab` Twig components. The
`controllers.json` entry makes StimulusBundle load the controller and import the stylesheet with it. Nothing else to
configure.

The application must already load Stimulus through StimulusBundle (`@hotwired/stimulus` in `importmap.php` and the
`@symfony/stimulus-bundle` loader started from its JavaScript entrypoint), as the StimulusBundle recipe sets up.

## A taste

With the Twig components:

```twig
{# templates/course/show.html.twig #}
<twig:Motownict:Tabs label="Course details" hash>
    <twig:Motownict:Tabs:Tab label="Programme" id="programme">
        Two mornings of theory, one afternoon outdoors.
    </twig:Motownict:Tabs:Tab>
    <twig:Motownict:Tabs:Tab label="Prices" id="prices">
        From 120 a day, materials included.
    </twig:Motownict:Tabs:Tab>
</twig:Motownict:Tabs>
```

It renders a container that carries the controller, an empty hidden list, and each label as a heading above its
panel, which is what a browser without JavaScript shows:

```html
<div data-controller="motownict--ux-tabs--tabs" data-motownict--ux-tabs--tabs-hash-value="true"
    data-motownict--ux-tabs--tabs-label-value="Course details" class="ux-tabs">
    <div class="ux-tabs__list" hidden data-motownict--ux-tabs--tabs-target="list"></div>
    <h3 class="ux-tabs__label" data-motownict--ux-tabs--tabs-target="tab">Programme</h3>
    <div data-motownict--ux-tabs--tabs-target="panel" class="ux-tabs__panel" id="programme">
        Two mornings of theory, one afternoon outdoors.</div>
    <h3 class="ux-tabs__label" data-motownict--ux-tabs--tabs-target="tab">Prices</h3>
    <div data-motownict--ux-tabs--tabs-target="panel" class="ux-tabs__panel" id="prices">
        From 120 a day, materials included.</div>
</div>
```

When the controller connects it moves the headings into the list, which it shows as the `tablist`; each heading
becomes a `tab` and each panel a `tabpanel`, and only the selected panel stays visible.

Without the components, write the tabs yourself, in a list of their own:

```html
<!-- templates/course/show.html.twig -->
<div data-controller="motownict--ux-tabs--tabs" class="ux-tabs">
    <div data-motownict--ux-tabs--tabs-target="list">
        <button type="button" data-motownict--ux-tabs--tabs-target="tab">Programme</button>
        <button type="button" data-motownict--ux-tabs--tabs-target="tab" aria-selected="true">Prices</button>
    </div>
    <section data-motownict--ux-tabs--tabs-target="panel">Two mornings of theory.</section>
    <section data-motownict--ux-tabs--tabs-target="panel">From 120 a day.</section>
</div>
```

What you get:

- Roles and links: `tablist` on the list, `tab` with `aria-selected` and `aria-controls` on each tab, `tabpanel` with
  `aria-labelledby` on each panel, ids generated where the markup has none.
- Pairing: a tab whose `aria-controls` names a panel target goes with that panel; the other tabs take the remaining
  panels in order.
- First tab shown: the one the URL hash names (when `hash` is on), else a tab marked `data-selected` or
  `aria-selected="true"`, else the `index` value, else the first.
- Clicks and keys: a click selects; the arrow keys, Home and End move between tabs (see [Keyboard](#keyboard)).
- State for CSS: `data-on` on the container holds the id of the shown panel.
- Motion: the underline grows under the selected tab and the panel fades in; nothing moves under
  `prefers-reduced-motion: reduce`.
- Later content: tabs and panels added after the page has loaded join the set.
- Teardown: disconnecting the controller puts the headings back above their panels and gives every attribute its
  old value, so every panel shows again.

## Options

Each option is a Stimulus value on the container, and a prop of the same name on the `Motownict:Tabs` component.

| Value | Accepts | Default |
|---|---|---|
| `index` | position of the tab shown first, from 0, when none is marked selected | `0` |
| `activation` | `automatic`: moving to a tab selects it; `manual`: `Enter` or `Space` selects | `automatic` |
| `orientation` | `horizontal` or `vertical`, which decides the arrow keys and `aria-orientation` | `horizontal` |
| `hash` | `true`: the URL hash selects a tab, and selecting a tab replaces the hash | `false` |
| `label` | the accessible name of the tab list (`aria-label`) | none |

```html
<!-- templates/course/show.html.twig -->
<div data-controller="motownict--ux-tabs--tabs"
    data-motownict--ux-tabs--tabs-activation-value="manual"
    data-motownict--ux-tabs--tabs-orientation-value="vertical"
    data-motownict--ux-tabs--tabs-label-value="Sections">
```

Changing the `index` value after the page has loaded selects that tab. `Motownict:Tabs:Tab` takes `label`,
`selected` and `level` (the heading level, 1 to 6, `3` by default); every other attribute, an `id` included, lands on
its panel.

## Events

Every change of tab after the first one dispatches `motownict--ux-tabs--tabs:change` on the container. It bubbles,
and its `detail` holds `index` (from 0), `tab` and `panel`:

```js
// assets/app.js
document.addEventListener('motownict--ux-tabs--tabs:change', (event) => {
    console.log(`Now showing #${event.detail.panel.id}`);
});
```

In a Stimulus controller of your own: `data-action="motownict--ux-tabs--tabs:change->gallery#resize"`.

## Theming

The stylesheet is optional: it only styles the roles the controller sets, so the headings stay plain headings until
it connects. It draws the tabs in a row over a thin line, an underline that grows from the middle of the selected tab
(on the inline end in a vertical list), a hover background, focus rings, and a short fade-in of the shown panel. Set
any of these custom properties on `:root`, or on an ancestor to theme one part of a page. They are the same properties
the other Motown ICT UX controls read, so one set themes them all.

| Property | Styles | Default |
|---|---|---|
| `--ux-fg` | text of the selected and the hovered tab | `#1a1a1a` |
| `--ux-dim` | text of the other tabs | `#6b6b6b` |
| `--ux-accent` | the underline and the focus rings | `#1a1a1a` |
| `--ux-line` | the line under the list, or beside a vertical one | `#c9c9c9` |
| `--ux-hover` | background of a hovered tab | `#f3f3f3` |
| `--ux-radius` | top corners of a tab, corners of a panel's focus ring | `8px` |

```css
/* assets/styles/app.css */
:root {
    --ux-accent: #0b6e4f;
    --ux-radius: 4px;
}

/* A vertical list beside its panels. */
.ux-tabs:has(> [aria-orientation="vertical"]) {
    display: grid;
    grid-template-columns: 14rem 1fr;
    gap: 0 24px;
}
```

`data-on` lets the page react to the shown panel, for example `.ux-tabs[data-on="prices"] ~ .note { display: none }`.

## Keyboard

As the [WAI-ARIA tabs pattern](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/#keyboardinteraction) describes:

| Key | Does |
|---|---|
| `Tab` | enters the list on the selected tab, then leaves it for the panel |
| `ArrowRight` / `ArrowLeft` | next / previous tab, wrapping at the ends (swapped in a right-to-left document) |
| `ArrowDown` / `ArrowUp` | the same in a vertical list; a horizontal list leaves them to the page |
| `Home` / `End` | first / last tab |
| `Enter` / `Space` | selects the focused tab, with `activation` set to `manual` |

With automatic activation, moving to a tab selects it at once; choose `manual` when a panel takes time to show.

## Accessibility

- Roles, `aria-selected`, `aria-controls`, `aria-labelledby` and `aria-orientation` are set by the controller as the
  pattern asks; only the selected tab is in the tab order.
- A panel with no focusable content gets `tabindex="0"`, so the keyboard reaches its text right after the list.
- Without JavaScript nothing pretends to be a tab: the labels are headings and every panel is visible.
- The direction is read from the page (`dir` or CSS `direction`), so the arrows follow the reading order.
- Under `prefers-reduced-motion: reduce` neither the underline nor the panel is animated.

Known limits, stated plainly: disabled tabs are not supported; a tab list has no accessible name unless `label` is
given or the list is labelled in the markup.

## Documentation

[docs/index.md](docs/index.md): the markup the controller expects, pairing and initial selection, the URL hash,
what the controller sets and gives back, the class names, the components' props and the limits.

## Requirements

- PHP **8.4** or newer
- Symfony **7.4**
- `symfony/stimulus-bundle` **3.x**
- Optional: `symfony/asset-mapper` **7.4** to serve the assets without a build step, `symfony/ux-twig-component`
  **3.x** for `<twig:Motownict:Tabs>`
- A browser with ES2022 class fields

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). The gate runs PHP CS Fixer, PHPStan at level max, PHPUnit against real
kernels and Vitest against a real Stimulus application.

## Credits

Built and maintained by Motown ICT.

## Licence

AGPL-3.0-or-later, copyright Motown ICT; see [LICENSE](LICENSE).
