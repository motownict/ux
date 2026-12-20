# Scrollspy for Symfony!

A section bar for long pages: a sticky row of links under the page header that lists the page's sections, **marks
the one being read** and **jumps smoothly to any of them**. On a phone, or wherever the links do not fit on one line,
it **folds into one line**, "On this page · Prices", that opens the list. The package ships a **Stimulus controller**
driven by IntersectionObserver, an **optional stylesheet themed through the shared `--ux-*` custom properties**, and
a **Twig component** that renders the markup. No Node build step, no JavaScript to write. Install the bundle and go.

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

A long page (a programme, a product, a set of terms) is easier to use when the reader can see what is on it and
where they are. A list of anchor links does half of that: it jumps, but the target hides under a sticky header, the
list never shows where the reader is, and on a phone it takes a screen of its own. This package keeps the plain links
and adds the rest: the current section marked as the page scrolls, anchors that land below the bar, focus moved for
keyboard and screen-reader users, and a one-line fold on small screens.

## Install

```console
composer require motownict/ux-scrollspy
```

With Symfony Flex that is all. Without Flex, or when Flex is not allowed to touch your files, do its two steps by
hand:

```php
// config/bundles.php
return [
    // ...
    Motownict\UX\Scrollspy\MotownictUXScrollspyBundle::class => ['all' => true],
];
```

```json
// assets/controllers.json
{
    "controllers": {
        "@motownict/ux-scrollspy": {
            "scrollspy": {
                "enabled": true,
                "fetch": "eager",
                "autoimport": {
                    "@motownict/ux-scrollspy/dist/style.css": true
                }
            }
        }
    },
    "entrypoints": []
}
```

That one line registers the AssetMapper path `@motownict/ux-scrollspy` for the controller and its stylesheet, and,
when `symfony/ux-twig-component` is installed, the `Motownict:Scrollspy` Twig component. The `controllers.json` entry
makes StimulusBundle load the controller and import the stylesheet with it. Nothing else to configure.

The application must already load Stimulus through StimulusBundle (`@hotwired/stimulus` in `importmap.php` and the
`@symfony/stimulus-bundle` loader started from its JavaScript entrypoint), as the StimulusBundle recipe sets up.

One line of the page's own CSS makes anchors land below the bar, also when the page is opened with a `#section` in
its address. The controller measures the bar and publishes the distance as `--ux-scrollspy-offset`:

```css
/* assets/styles/app.css */
main section[id] {
    scroll-margin-top: var(--ux-scrollspy-offset, 0px);
}
```

## A taste

With the Twig component, right under the page header:

```twig
{# templates/programme/show.html.twig #}
<twig:Motownict:Scrollspy :sections="{overview: 'Overview', schedule: 'Schedule', prices: 'Prices', questions: 'Questions'}" />

<section id="overview">…</section>
<section id="schedule">…</section>
<section id="prices">…</section>
<section id="questions">…</section>
```

It renders a nav that carries the controller around plain links, which is also what a browser without JavaScript
shows (the links wrap where they do not fit):

```html
<nav data-controller="motownict--ux-scrollspy--scrollspy" class="ux-scrollspy" aria-label="On this page">
    <ul class="ux-scrollspy__links" data-motownict--ux-scrollspy--scrollspy-target="list">
        <li><a class="ux-scrollspy__link" href="#overview">Overview</a></li>
        <li><a class="ux-scrollspy__link" href="#schedule">Schedule</a></li>
        <li><a class="ux-scrollspy__link" href="#prices">Prices</a></li>
        <li><a class="ux-scrollspy__link" href="#questions">Questions</a></li>
    </ul>
</nav>
```

Without the component, put the controller on any `<nav>` of in-page links:

```twig
{# templates/programme/show.html.twig #}
<nav {{ stimulus_controller('@motownict/ux-scrollspy/scrollspy') }} class="ux-scrollspy" aria-label="On this page">
    <ul class="ux-scrollspy__links">
        <li><a class="ux-scrollspy__link" href="#overview">Overview</a></li>
        <li><a class="ux-scrollspy__link" href="#prices">Prices</a></li>
    </ul>
</nav>
```

What you get:

- The current section: the last section whose top has passed a line 40 px under the bar; the first section before
  any has; the last section once the page is scrolled to the bottom, even a short one that never reaches the line.
  Its link carries `aria-current="location"`, an underline and the class `ux-scrollspy__link--current`.
- Jumps: choosing a link scrolls smoothly so the section lands just below the bar, records `#section` in the address
  without adding a history entry, and moves focus to the section. The chosen link stays marked while the page scrolls
  there.
- The fold: below 640 px, and on any screen where the links do not fit on one line, the bar becomes one button,
  "On this page" and the current section's name, that drops the list down. Choosing a link, `Escape`, a press outside
  the bar or moving focus out of it closes the list.
- Measured, not guessed: the bar's sticky top and height are published as `--ux-scrollspy-offset` and kept up to date
  as the bar or the window changes size.
- No scroll handler measuring the layout: two IntersectionObservers decide the current section.
- Reduced motion: under `prefers-reduced-motion: reduce` jumps are instant and nothing fades or slides.
- Teardown: disconnecting the controller removes everything it added.

## Options

Each option is a Stimulus value on the nav, and a prop of the same name on the `Motownict:Scrollspy` component.

| Value | Accepts | Default |
|---|---|---|
| `label` | the name of the bar: its toggle text on a phone; the component also uses it as the nav's `aria-label` | `On this page` |
| `breakpoint` | the widest viewport, in CSS pixels, at which the bar folds; `0` folds only when the links do not fit | `640` |
| `lead` | how far below the bar, in CSS pixels, a section's top must come to make it current | `40` |

```html
<!-- templates/programme/show.html.twig -->
<nav data-controller="motownict--ux-scrollspy--scrollspy" class="ux-scrollspy" aria-label="Sur cette page"
    data-motownict--ux-scrollspy--scrollspy-label-value="Sur cette page"
    data-motownict--ux-scrollspy--scrollspy-breakpoint-value="800">
```

The component also takes `sections`, the link texts by section id, in page order. Sections added after the page has
loaded are picked up by the controller's `refresh` action; see the [documentation](docs/index.md#sections-added-later).

## Theming

The stylesheet is optional but the fold relies on it (or on your own rules for the same classes). Set any of these
custom properties on `:root`, or on an ancestor to theme one part of a page. The first eight are the same properties
the other Motown ICT UX controls read, so one set themes them all.

| Property | Styles | Default |
|---|---|---|
| `--ux-bg` | background of the bar and the folded list | `#fff` |
| `--ux-fg` | a link on hover; the current section's name in the toggle | `#1a1a1a` |
| `--ux-dim` | the links and the toggle's label | `#6b6b6b` |
| `--ux-line` | the bar's bottom border; the rules between folded links | `#c9c9c9` |
| `--ux-accent` | the current link and its underline; focus rings | `#1a1a1a` |
| `--ux-radius` | corner radius of the focus rings | `8px` |
| `--ux-h` | height of the bar | `46px` |
| `--ux-shadow` | shadow of the folded list | `0 22px 44px -26px rgba(0, 0, 0, .45)` |
| `--ux-scrollspy-top` | where the bar sticks: the height of a fixed or sticky page header above it | `0px` |
| `--ux-scrollspy-width` | the width of the page's content column, which the links line up with | `100%` |
| `--ux-scrollspy-gutter` | the smallest space at the bar's sides | `16px` |
| `--ux-scrollspy-offset` | set by the controller, not by you: the sticky top plus the bar's height | measured |

```css
/* assets/styles/app.css */
:root {
    --ux-accent: #0b6e4f;
    --ux-scrollspy-top: 64px;
    --ux-scrollspy-width: 1120px;
}
```

The breakpoint is a Stimulus value rather than a custom property, because a media query cannot read a custom
property.

## Keyboard

`Tab` reaches each link, `Enter` follows it: the page scrolls and focus moves to the section, so the next `Tab`
continues inside it. Folded, `Tab` reaches the toggle; `Enter` or `Space` opens the list, `Escape` closes it and puts
focus back on the toggle, and tabbing out of the bar closes it too.

## Accessibility

- The bar is a `<nav>` with an `aria-label`, so it is listed among the page's landmarks; the links stay a plain list.
- The current link carries `aria-current="location"`, the reader's current location in the page
  ([WAI-ARIA 1.2, aria-current](https://www.w3.org/TR/wai-aria-1.2/#aria-current)); screen readers announce it as
  "current location".
- After a jump, focus is on the section, with `tabindex="-1"` added for as long as it is needed and removed when
  focus leaves; focusing does not scroll a second time.
- The toggle is a button with `aria-expanded` and `aria-controls` naming the list; the closed list is hidden with
  `visibility`, so its links are out of the tab order.
- Under `prefers-reduced-motion: reduce` jumps are instant and the list neither fades nor slides.

Known limits, stated plainly: the line and the end of the page are watched in the main document only, not inside a
scrolling container; a page whose root element does not grow with its content (`html { height: 100% }`) loses the
"last section at the bottom" rule. See [Limits](docs/index.md#limits).

## Documentation

[docs/index.md](docs/index.md): the current-section rule and how it is observed, the offset, jumps and focus, the
fold, the markup and class names, the component's props, sections added later, lazy loading and the limits.

## Requirements

- PHP **8.4** or newer
- Symfony **7.4**
- `symfony/stimulus-bundle` **3.x**
- Optional: `symfony/asset-mapper` **7.4** to serve the assets without a build step, `symfony/ux-twig-component`
  **3.x** for `<twig:Motownict:Scrollspy>`
- A browser with IntersectionObserver and ES2022 class fields (every evergreen browser since 2021); without
  IntersectionObserver the first link stays marked and the links still jump

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). The gate runs PHP CS Fixer, PHPStan at level max, PHPUnit against real
kernels and Vitest against a real Stimulus application.

## Credits

Built and maintained by Motown ICT.

## Licence

AGPL-3.0-or-later, copyright Motown ICT; see [LICENSE](LICENSE).
