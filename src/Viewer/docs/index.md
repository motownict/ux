# Photo viewer documentation

Reference for `motownict/ux-viewer`: what the controller adds to a gallery, what the shared viewer is made of,
which options it reads, what the Twig component accepts and how the package plugs into an application. The
[README](../README.md) covers installation and everyday use.

## Contents

- [How it works](#how-it-works)
- [The Stimulus controller](#the-stimulus-controller)
- [Images and their large files](#images-and-their-large-files)
- [Options](#options)
- [Markup and class names](#markup-and-class-names)
- [The Twig component](#the-twig-component)
- [Turbo](#turbo)
- [What the bundle registers](#what-the-bundle-registers)
- [Loading the controller lazily](#loading-the-controller-lazily)
- [Limits](#limits)

## How it works

The page is rendered with a gallery of plain images. When the controller connects to the gallery element it
collects every `<img>` inside, in document order, and turns the parent element of each into a button: it adds
`role="button"`, `tabindex="0"`, an `aria-label` and the class `ux-viewer__opener`, and listens for clicks and for
`Enter` and `Space`. Nothing is moved and no image is changed.

Opening a photograph builds the viewer the first time, a single dialog appended to `<body>`, and reuses it ever
after, for every gallery of the page. The viewer shows the photographs of the gallery that opened it, takes that
gallery's labels, locks the page scroll by setting `overflow: hidden` on `<html>` (the value that was there is put
back on close) and moves focus to its close button. Closing hides it again, makes it `inert` and returns focus to
the element that opened it.

When the controller disconnects, the openers get back the `role`, `tabindex`, `aria-label` and class they had
before, the view-all button is removed, and the viewer is closed if it was showing this gallery.

## The Stimulus controller

| | |
|---|---|
| Identifier | `motownict--ux-viewer--viewer` |
| Twig | `stimulus_controller('@motownict/ux-viewer/viewer')` |
| Controller element | the gallery: any element that holds the images |
| Values | `label`, `openLabel`, `dialogLabel`, `closeLabel`, `previousLabel`, `nextLabel`; all optional |
| Targets, actions | none |

The identifier is the one StimulusBundle derives from the package and controller names; it is deliberately not
shortened, so it cannot collide with an application's own controller.

## Images and their large files

Every `<img>` inside the controller element is a photograph of the gallery, nested at any depth. The element that
becomes its button is its parent: a `<figure>`, an `<li>`, an `<a>` or a `<div>`. An image that sits directly in
the controller element is its own button, so the gallery itself never becomes one. Give each image its own parent:
when two images share one, the button opens the first of them.

The viewer shows, in this order of preference:

1. the image's `data-full` attribute, the convention for naming a larger file:
   `<img src="/photos/lake.jpg" data-full="/photos/lake-large.jpg" alt="A lake at dawn">`;
2. the `href` of a link around the image, when that link is inside the gallery:
   `<a href="/photos/lake-large.jpg"><img src="/photos/lake.jpg" alt="A lake at dawn"></a>`, which also works as a
   plain link without JavaScript;
3. the file the browser chose for the image (`currentSrc`, which honours `srcset`), else its `src`.

A click on a link that opens the viewer does not follow the link. A click with `Ctrl`, `Cmd`, `Shift` or `Alt`, or
with another mouse button, is left to the browser, so the large file can still be opened in a new tab.

The image's `alt` is the caption in the viewer and the end of its button's name. An image without `alt` gets an
empty caption and the button is named by `openLabel` alone.

## Options

| Value | Attribute on the gallery | Default |
|---|---|---|
| `label` | `data-motownict--ux-viewer--viewer-label-value` | none |
| `openLabel` | `data-motownict--ux-viewer--viewer-open-label-value` | `Open photograph` |
| `dialogLabel` | `data-motownict--ux-viewer--viewer-dialog-label-value` | `Photographs` |
| `closeLabel` | `data-motownict--ux-viewer--viewer-close-label-value` | `Close` |
| `previousLabel` | `data-motownict--ux-viewer--viewer-previous-label-value` | `Previous photograph` |
| `nextLabel` | `data-motownict--ux-viewer--viewer-next-label-value` | `Next photograph` |

- **`label`.** When set, and the gallery holds at least one image, a button is appended as the gallery's last child
  with the text "label · count" ("View photos · 3"). It opens the first photograph, and focus returns to it on
  close. It sits over the bottom right corner of the gallery: the stylesheet gives the gallery `position:
  relative` with zero specificity, so a position the application sets wins.
- **`openLabel`.** The button of each photograph is named "openLabel: alt".
- **`dialogLabel`, `closeLabel`, `previousLabel`, `nextLabel`.** The accessible names of the viewer and its three
  buttons, read from the gallery that opens the viewer, each time it opens.

These are the only fixed English texts of the control; translate all six on a page in another language. A change
to `label` or `openLabel` after the page has loaded is followed at once.

## Markup and class names

For `<div data-controller="motownict--ux-viewer--viewer" data-motownict--ux-viewer--viewer-label-value="View
photos"><figure><img src="/photos/lake.jpg" alt="A lake at dawn"></figure>…</div>` the connected gallery is:

```html
<div class="ux-viewer-gallery" data-controller="…" data-motownict--ux-viewer--viewer-label-value="View photos">
    <figure role="button" tabindex="0" aria-label="Open photograph: A lake at dawn" class="ux-viewer__opener">
        <img src="/photos/lake.jpg" alt="A lake at dawn">
    </figure>
    …
    <button type="button" class="ux-viewer__all">View photos · 3</button>
</div>
```

and the viewer, appended to `<body>` on the first open:

```html
<div class="ux-viewer ux-viewer--open" role="dialog" aria-modal="true" aria-label="Photographs" tabindex="-1">
    <button type="button" class="ux-viewer__close" aria-label="Close"></button>
    <button type="button" class="ux-viewer__nav ux-viewer__nav--previous" aria-label="Previous photograph"></button>
    <figure class="ux-viewer__figure">
        <img class="ux-viewer__image ux-viewer__image--in" src="/photos/lake.jpg" alt="A lake at dawn">
    </figure>
    <button type="button" class="ux-viewer__nav ux-viewer__nav--next" aria-label="Next photograph"></button>
    <div class="ux-viewer__caption" aria-live="polite">
        <span class="ux-viewer__text">A lake at dawn</span>
        <span class="ux-viewer__counter">1 / 3</span>
    </div>
</div>
```

| Class | Meaning |
|---|---|
| `ux-viewer-gallery` | set on the controller element while connected |
| `ux-viewer__opener` | the button of one photograph in the gallery |
| `ux-viewer__all` | the view-all button |
| `ux-viewer` | the viewer, the dialog; carries the theme properties of the backdrop |
| `ux-viewer--open` | the viewer is shown |
| `ux-viewer__close` | the close button |
| `ux-viewer__nav`, `ux-viewer__nav--previous`, `ux-viewer__nav--next` | the arrows; `hidden` with one photograph |
| `ux-viewer__figure` | the area around the photograph; a click on it closes, like the backdrop |
| `ux-viewer__image` | the photograph |
| `ux-viewer__image--in` | the photograph has loaded and is faded in |
| `ux-viewer__caption`, `ux-viewer__text`, `ux-viewer__counter` | the caption row, the `alt` text, "n / total" |

The controller element is never moved or wrapped. Stimulus disconnects and reconnects a controller element that is
taken out of the document and put back.

## The Twig component

Available as `<twig:Motownict:Viewer>` when `symfony/ux-twig-component` is installed. It renders a `<div>` that
carries the controller, with what is written between its tags as its content.

| Prop | Type | Default | |
|---|---|---|---|
| `label` | string or null | `null` | text of the view-all button |
| `openLabel` | string or null | `null` | start of each photograph's accessible name |
| `dialogLabel` | string or null | `null` | accessible name of the viewer |
| `closeLabel`, `previousLabel`, `nextLabel` | string or null | `null` | accessible names of the buttons |

A prop left `null` renders nothing and the controller's default applies. Every other attribute (`id`, `class`,
`data-*`, …) is rendered on the `<div>`. A `data-controller` passed this way is added to the viewer's own. For a
gallery that is a list or another element, put the controller on it with `stimulus_controller()` instead.

## Turbo

The viewer is appended to `<body>`. A Turbo visit replaces the body, and the viewer with it; the next open puts it
back. Leaving a page while the viewer is open disconnects the gallery's controller, which closes the viewer and
gives the page scroll back.

## What the bundle registers

- With AssetMapper available: the path `assets/dist` under the namespace `@motownict/ux-viewer`
  (`framework.asset_mapper.paths`), which is what lets StimulusBundle load `controller.js` and `style.css`.
- With TwigComponentBundle registered: the service `.motownict_ux_viewer.twig_component.viewer`, tagged as the
  component `Motownict:Viewer` with the template `@MotownictUXViewer/components/Viewer.html.twig`.
- Nothing else. The bundle has no configuration.

## Loading the controller lazily

The controller is loaded eagerly by default, so that the gallery is enhanced as soon as the page starts. To load it
only on pages that use it, change `fetch` in the application:

```json
// assets/controllers.json
{
    "controllers": {
        "@motownict/ux-viewer": {
            "viewer": {
                "enabled": true,
                "fetch": "lazy",
                "autoimport": {
                    "@motownict/ux-viewer/dist/style.css": true
                }
            }
        }
    }
}
```

## Limits

- The images are collected when the controller connects. An image added to the gallery later is not followed until
  the controller reconnects.
- Images only: no video, no zoom or pan inside a photograph, no thumbnail strip in the viewer.
- The page behind the viewer is not made `inert`; the focus trap and the backdrop keep the visitor inside, as the
  pattern asks. Content outside `<body>`'s normal flow that sits above `z-index: 200` stays reachable by pointer.
- Right-to-left pages are not mirrored: `ArrowRight` and a leftward swipe always go to the next photograph.
