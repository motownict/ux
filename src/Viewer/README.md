# Photo viewer for Symfony!

A photo viewer you can theme, on top of a gallery that is still plain images. The package ships a **Stimulus
controller** that opens every image of a gallery full screen (**previous and next, arrow keys, swipe, a modal
dialog with its focus kept inside, larger files through `data-full`**), a **stylesheet driven by six CSS custom
properties**, and a **Twig component** that wraps the gallery. No Node build step, no JavaScript to write. Install
the bundle and go.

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

A gallery of thumbnails usually ends in one of two ways: each image links to its file, and the visitor lands on a
bare image and has to come back, or a lightbox library takes over the markup and the page no longer works without
it. This package leaves the gallery as you wrote it, images and links, and adds a full-screen viewer on top: the
page works without JavaScript and, with it, every photograph opens in place, in order, with the keyboard, the mouse
or a finger.

## Install

```console
composer require motownict/ux-viewer
```

With Symfony Flex that is all. Without Flex, or when Flex is not allowed to touch your files, do its two steps by
hand:

```php
// config/bundles.php
return [
    // ...
    Motownict\UX\Viewer\MotownictUXViewerBundle::class => ['all' => true],
];
```

```json
// assets/controllers.json
{
    "controllers": {
        "@motownict/ux-viewer": {
            "viewer": {
                "enabled": true,
                "fetch": "eager",
                "autoimport": {
                    "@motownict/ux-viewer/dist/style.css": true
                }
            }
        }
    },
    "entrypoints": []
}
```

That one line registers the AssetMapper path `@motownict/ux-viewer` for the controller and its stylesheet, and,
when `symfony/ux-twig-component` is installed, the `Motownict:Viewer` Twig component. The `controllers.json` entry
makes StimulusBundle load the controller and import the stylesheet with it. Nothing else to configure.

The application must already load Stimulus through StimulusBundle (`@hotwired/stimulus` in `importmap.php` and the
`@symfony/stimulus-bundle` loader started from its JavaScript entrypoint), as the StimulusBundle recipe sets up.

## A taste

With the Twig component:

```twig
{# templates/album/show.html.twig #}
<twig:Motownict:Viewer label="View photos" class="album">
    <figure><img src="/photos/lake.jpg" data-full="/photos/lake-large.jpg" alt="A lake at dawn"></figure>
    <figure><img src="/photos/hill.jpg" data-full="/photos/hill-large.jpg" alt="A hill in fog"></figure>
    <figure><a href="/photos/road-large.jpg"><img src="/photos/road.jpg" alt="A dusty road"></a></figure>
</twig:Motownict:Viewer>
```

It renders the gallery inside a wrapper that carries the controller, which is also what a browser without
JavaScript shows (three images, the last one a link to its large file):

```html
<div class="album"
    data-controller="motownict--ux-viewer--viewer"
    data-motownict--ux-viewer--viewer-label-value="View photos">
    <figure><img src="/photos/lake.jpg" data-full="/photos/lake-large.jpg" alt="A lake at dawn"></figure>
    …
</div>
```

Without the component, put the controller on any element of your own that holds images:

```twig
{# templates/album/show.html.twig #}
<ul class="album" {{ stimulus_controller('@motownict/ux-viewer/viewer') }}>
    {% for photo in photos %}
        <li><img src="{{ photo.thumbnail }}" data-full="{{ photo.large }}" alt="{{ photo.caption }}"></li>
    {% endfor %}
</ul>
```

What you get:

- Gallery: every `<img>` inside the controller element opens in the viewer, in document order. Its parent element
  (the `<figure>`, `<li>` or `<a>` around it) becomes a button; an image directly inside the gallery is the button
  itself.
- Large file: the viewer shows the image's `data-full`, else the `href` of a link around it, else the image itself.
- Viewer: one full-screen dialog for the whole page, built on the first open: the photograph, its `alt` text as the
  caption, a counter ("2 / 5"), a close button and buttons to the previous and the next photograph.
- Moving: buttons, arrow keys and a sideways swipe; past the last photograph comes the first again. With one
  photograph the two arrows are hidden.
- Closing: the close button, `Escape`, or a click on the dark backdrop around the photograph.
- Page: scrolling is locked while the viewer is open and given back as it was.
- View all: with a `label`, a button "View photos · 3" is added to the gallery and opens the first photograph.
- Motion: the photograph fades between images; no fade under `prefers-reduced-motion`.
- Teardown: disconnecting the controller leaves the gallery as it was written, and closes the viewer if it was
  showing this gallery.

## Options

Each option is a Stimulus value on the gallery, and a prop of the same name on the Twig component. All are optional.

| Value | Accepts | Default |
|---|---|---|
| `label` | text of the view-all button, followed by " · " and the number of photographs | none: no button |
| `openLabel` | start of the accessible name of each photograph, followed by ": " and its `alt` | `Open photograph` |
| `dialogLabel` | accessible name of the viewer | `Photographs` |
| `closeLabel` | accessible name of the close button | `Close` |
| `previousLabel` | accessible name of the button to the previous photograph | `Previous photograph` |
| `nextLabel` | accessible name of the button to the next photograph | `Next photograph` |

```html
<!-- templates/album/show.html.twig -->
<div data-controller="motownict--ux-viewer--viewer"
    data-motownict--ux-viewer--viewer-label-value="Toutes les photos"
    data-motownict--ux-viewer--viewer-open-label-value="Ouvrir la photo"
    data-motownict--ux-viewer--viewer-dialog-label-value="Photos"
    data-motownict--ux-viewer--viewer-close-label-value="Fermer"
    data-motownict--ux-viewer--viewer-previous-label-value="Photo précédente"
    data-motownict--ux-viewer--viewer-next-label-value="Photo suivante">
    …
</div>
```

The viewer is shared, so it takes its labels from the gallery that opened it.

## Theming

Set any of these custom properties on `:root`, or on an ancestor to theme one part of a page. The viewer itself is
appended to `<body>`, so its two colours and its radius are read from `:root` or `<body>`. Nothing else needs
overriding. The first four are the same properties the other Motown ICT UX controls read, so one set themes them
all.

| Property | Styles | Default |
|---|---|---|
| `--ux-bg` | background of the view-all button | `#fff` |
| `--ux-fg` | text of the view-all button | `#1a1a1a` |
| `--ux-accent` | focus ring of a photograph and of the view-all button | `#1a1a1a` |
| `--ux-radius-pop` | corner radius of the photograph in the viewer | `12px` |
| `--ux-overlay` | backdrop of the viewer | `rgba(16, 16, 16, .94)` |
| `--ux-on-overlay` | caption, counter and buttons on the backdrop | `#fff` |

```css
/* assets/styles/app.css */
:root {
    --ux-accent: #0b6e4f;
    --ux-radius-pop: 4px;
    --ux-overlay: rgba(10, 24, 20, .96);
}
```

## Keyboard

| Key | On a photograph in the gallery | In the viewer |
|---|---|---|
| `Enter`, `Space` | opens the viewer on that photograph | presses the focused button |
| `ArrowLeft`, `ArrowRight` | | the previous or next photograph, wrapping around |
| `Escape` | | closes and returns focus to the photograph or button that opened it |
| `Tab`, `Shift` + `Tab` | | walks the close, previous and next buttons; past either end it comes round to the other |

Opening the viewer moves focus to the close button.

## Accessibility

Roles and keys follow the WAI-ARIA Authoring Practices
[Dialog (Modal)](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) pattern.

- Each photograph's opener has `role="button"`, `tabindex="0"` and the name "Open photograph: " followed by the
  image's `alt`, and opens with `Enter` and `Space`.
- The viewer has `role="dialog"`, `aria-modal="true"` and the name "Photographs". All its controls are inside it.
- While it is open, `Tab` and `Shift` + `Tab` cycle through its buttons and focus that lands outside it is brought
  back, as the pattern asks of a modal dialog; the backdrop covers the page, so nothing behind it can be clicked.
- The caption and counter are a live region (`aria-live="polite"`), so moving to another photograph is announced.
- Closing returns focus to the element that opened the viewer. While closed the viewer is `inert`.
- Transitions are removed under `prefers-reduced-motion: reduce`, and the image is swapped at once.

Write an `alt` for every image: it is the caption, and the name of its button.

## Documentation

[docs/index.md](docs/index.md): the markup and class names, the options in detail, the component's props, Turbo,
lazy loading and the limits.

## Requirements

- PHP **8.4** or newer
- Symfony **7.4**
- `symfony/stimulus-bundle` **3.x**
- Optional: `symfony/asset-mapper` **7.4** to serve the assets without a build step, `symfony/ux-twig-component`
  **3.x** for `<twig:Motownict:Viewer>`
- A browser with ES2022 class fields, CSS `color-mix()` and the `inert` attribute (every evergreen browser since
  2023)

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). The gate runs PHP CS Fixer, PHPStan at level max, PHPUnit against real
kernels and Vitest against a real Stimulus application.

## Credits

Built and maintained by Motown ICT.

## Licence

AGPL-3.0-or-later, copyright Motown ICT; see [LICENSE](LICENSE).
