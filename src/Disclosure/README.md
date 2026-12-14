# Disclosure for Symfony!

Smooth opening and closing for native `<details>` elements, which stay native underneath. The package ships a
**Stimulus controller** that animates every item in a container (**height and fade, an accordion mode, an "open all /
close all" button, reduced motion respected**), an **optional stylesheet driven by three CSS custom properties**, and
**two Twig components** that render the markup. No Node build step, no JavaScript to write. Install the bundle and go.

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

A native `<details>` element is the right base for questions and answers, itineraries and long forms: it opens
without JavaScript, the browser's find-in-page reaches into it, and assistive technology knows what it is. But it
snaps open and shut, and a page full of them has no way to open them all at once. This package keeps the elements as
they are and adds the motion and the one button, so the page works without JavaScript and feels finished with it.

## Install

```console
composer require motownict/ux-disclosure
```

With Symfony Flex that is all. Without Flex, or when Flex is not allowed to touch your files, do its two steps by
hand:

```php
// config/bundles.php
return [
    // ...
    Motownict\UX\Disclosure\MotownictUXDisclosureBundle::class => ['all' => true],
];
```

```json
// assets/controllers.json
{
    "controllers": {
        "@motownict/ux-disclosure": {
            "disclosure": {
                "enabled": true,
                "fetch": "eager",
                "autoimport": {
                    "@motownict/ux-disclosure/dist/style.css": true
                }
            }
        }
    },
    "entrypoints": []
}
```

That one line registers the AssetMapper path `@motownict/ux-disclosure` for the controller and its stylesheet, and,
when `symfony/ux-twig-component` is installed, the `Motownict:Disclosure` and `Motownict:Disclosure:Item` Twig
components. The `controllers.json` entry makes StimulusBundle load the controller and import the stylesheet with it.
Nothing else to configure.

The application must already load Stimulus through StimulusBundle (`@hotwired/stimulus` in `importmap.php` and the
`@symfony/stimulus-bundle` loader started from its JavaScript entrypoint), as the StimulusBundle recipe sets up.

## A taste

With the Twig components:

```twig
{# templates/help/index.html.twig #}
<twig:Motownict:Disclosure exclusive toggleAll>
    <twig:Motownict:Disclosure:Item summary="How do I book?" open>
        Choose a date and send the form; we answer within a day.
    </twig:Motownict:Disclosure:Item>
    <twig:Motownict:Disclosure:Item summary="Can I change a booking?">
        Up to a week before, at no cost.
    </twig:Motownict:Disclosure:Item>
</twig:Motownict:Disclosure>
```

It renders a container that carries the controller around plain `<details>` elements, which is also what a browser
without JavaScript shows (the button stays hidden there, since it would do nothing):

```html
<div data-controller="motownict--ux-disclosure--disclosure"
    data-motownict--ux-disclosure--disclosure-exclusive-value="true" class="ux-disclosure">
    <button type="button" hidden aria-expanded="false"
        data-action="motownict--ux-disclosure--disclosure#toggleAll"
        data-motownict--ux-disclosure--disclosure-target="toggleAll">Open all</button>
    <details open>
        <summary>How do I book?</summary>
        <div class="ux-disclosure__content">Choose a date and send the form; we answer within a day.</div>
    </details>
    <details>
        <summary>Can I change a booking?</summary>
        <div class="ux-disclosure__content">Up to a week before, at no cost.</div>
    </details>
</div>
```

Without the components, put the controller on any element around your own `<details>`:

```twig
{# templates/help/index.html.twig #}
<section {{ stimulus_controller('@motownict/ux-disclosure/disclosure') }} class="ux-disclosure">
    <button type="button" hidden {{ stimulus_action('@motownict/ux-disclosure/disclosure', 'toggleAll') }}
        {{ stimulus_target('@motownict/ux-disclosure/disclosure', 'toggleAll') }}>Open all</button>
    <details>
        <summary>Opening hours</summary>
        <p>Every day from nine to five.</p>
    </details>
</section>
```

What you get:

- Motion: clicking a summary, or pressing `Enter` or `Space` on it, grows or shrinks the content and fades it in or
  out (300 ms by default), then the item is closed; an opening item is `open` from the start.
- Native: `open` and the `toggle` event behave as without the controller; other code that sets `open` is followed.
- Accordion: with `exclusive`, opening one item closes the other open ones, animated; an item never closes the one
  it sits in.
- Open all / close all: a button with the `toggleAll` action and target opens every item while one is closed, closes
  them all otherwise, and shows "Open all" or "Close all" with `aria-expanded` to match.
- Interruptions: a click during an animation turns it around from where it is; the item always ends fully open or
  fully closed.
- Later content: items added inside the container after the page has loaded are handled as the first ones.
- Reduced motion: under `prefers-reduced-motion: reduce`, or in a browser without the Web Animations API, items open
  and close at once.
- Teardown: disconnecting the controller leaves every item open or closed as it was.

## Options

Each option is a Stimulus value on the container, and a prop of the same name on the `Motownict:Disclosure`
component.

| Value | Accepts | Default |
|---|---|---|
| `exclusive` | `true` or `false`: opening one item closes the others | `false` |
| `selector` | a CSS selector the `<details>` must match, such as `.faq` | every `<details>` in the container |
| `openAllLabel` | text of the button while at least one item is closed | `Open all` |
| `closeAllLabel` | text of the button while every item is open | `Close all` |
| `duration` | length of the animation in milliseconds | `300` |
| `easing` | a CSS easing | `cubic-bezier(.2, .7, .2, 1)` |

```html
<!-- templates/help/index.html.twig -->
<div data-controller="motownict--ux-disclosure--disclosure"
    data-motownict--ux-disclosure--disclosure-exclusive-value="true"
    data-motownict--ux-disclosure--disclosure-open-all-label-value="Tout ouvrir"
    data-motownict--ux-disclosure--disclosure-close-all-label-value="Tout fermer"
    data-motownict--ux-disclosure--disclosure-duration-value="200">
```

The `Motownict:Disclosure` component also takes `toggleAll` (renders the button at the top), and
`Motownict:Disclosure:Item` takes `summary`, `open` and `name` (the native exclusive group, which keeps an accordion
exclusive without JavaScript too).

## Theming

The stylesheet is optional: it draws a chevron at the end of each summary in a container with the class
`ux-disclosure`, turned while the item is open, and a focus ring on the summary. Set any of these custom properties on
`:root`, or on an ancestor to theme one part of a page. They are the same properties the other Motown ICT UX controls
read, so one set themes them all.

| Property | Styles | Default |
|---|---|---|
| `--ux-dim` | the chevron | `#6b6b6b` |
| `--ux-accent` | the focus ring of a summary | `#1a1a1a` |
| `--ux-radius` | corner radius of the focus ring | `8px` |

```css
/* assets/styles/app.css */
:root {
    --ux-accent: #0b6e4f;
    --ux-radius: 4px;
}
```

To keep the browser's own marker instead, leave the class off the container, or set the stylesheet's `autoimport`
to `false` in `assets/controllers.json`.

## Keyboard

The browser's own: `Tab` reaches each summary, and `Enter` or `Space` on it opens or closes the item. The browser
turns those keys into a click on the summary, and the controller animates that click like any other. The open all
button is a plain button.

## Accessibility

- The items stay `<details>` and `<summary>` elements, so their role and expanded state are announced by the browser
  itself; the controller adds no ARIA to them.
- The open all button carries `aria-expanded`, `true` while every item is open.
- Where the browser opens a closed item by itself, as some do for find-in-page, it still does; with `exclusive`,
  the other items then close.
- Under `prefers-reduced-motion: reduce` nothing is animated and the chevron does not turn.

Known limits, stated plainly: the button's label is replaced as text, so an icon inside it is lost; the button does
not name the items it controls with `aria-controls`.

## Documentation

[docs/index.md](docs/index.md): how the animation works, the markup and class names, exclusive groups and the native
`name` attribute, the components' props, lazy loading and the limits.

## Requirements

- PHP **8.4** or newer
- Symfony **7.4**
- `symfony/stimulus-bundle` **3.x**
- Optional: `symfony/asset-mapper` **7.4** to serve the assets without a build step, `symfony/ux-twig-component`
  **3.x** for `<twig:Motownict:Disclosure>`
- A browser with ES2022 class fields; the animation needs the Web Animations API (every evergreen browser since
  2020), without it items open and close at once

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). The gate runs PHP CS Fixer, PHPStan at level max, PHPUnit against real
kernels and Vitest against a real Stimulus application.

## Credits

Built and maintained by Motown ICT.

## Licence

AGPL-3.0-or-later, copyright Motown ICT; see [LICENSE](LICENSE).
