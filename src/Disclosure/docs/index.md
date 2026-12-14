# Disclosure documentation

Reference for `motownict/ux-disclosure`: how the controller animates native `<details>` elements, what the Twig
components accept and how the package plugs into an application. The [README](../README.md) covers installation and
everyday use.

## Contents

- [How it works](#how-it-works)
- [The Stimulus controller](#the-stimulus-controller)
- [Exclusive groups and the native name attribute](#exclusive-groups-and-the-native-name-attribute)
- [Open all and close all](#open-all-and-close-all)
- [Markup and class names](#markup-and-class-names)
- [The Twig components](#the-twig-components)
- [What the bundle registers](#what-the-bundle-registers)
- [Loading the controller lazily](#loading-the-controller-lazily)
- [Limits](#limits)

## How it works

The page is rendered with plain `<details>` elements inside a container that carries the controller. The controller
listens for clicks on the container, so it needs nothing on the items and handles items added later the same way.

A click on the summary of an item it manages (and the click the browser makes of `Enter` or `Space` on a summary) is
taken over with `preventDefault()`, which stops the browser's own toggle. Then:

- Opening: `open` is set at once, so the content renders, and every element of the content except the summary is
  animated from zero height, zero vertical padding and no opacity to its full size.
- Closing: the content is animated down to zero, and `open` is removed when every animation has finished. While it
  runs the item carries the class `ux-disclosure__closing`.

The animation uses the Web Animations API (`element.animate()`) with the `duration` and `easing` values; the content
gets `overflow: hidden` while it runs and its own `overflow` back afterwards. Because `open` is set by the
controller, the browser fires `toggle` exactly as it would natively, once per change.

A click during an animation cancels it and starts the other way from the size the content has reached, so the item
never stays half open. Under `prefers-reduced-motion: reduce`, when the item has no content element, or when the
browser has no `element.animate()`, `open` is switched at once.

Clicks on a link, button, form field or other focusable element inside a summary are left to the browser.

When the controller disconnects, every running animation is cancelled and its item is put in the state it was heading
for; every other item keeps its state.

## The Stimulus controller

| | |
|---|---|
| Identifier | `motownict--ux-disclosure--disclosure` |
| Twig | `stimulus_controller('@motownict/ux-disclosure/disclosure')` |
| Controller element | a container around the `<details>` elements |
| Values | `exclusive`, `selector`, `openAllLabel`, `closeAllLabel`, `duration`, `easing`; see [Options](../README.md#options) |
| Target | `toggleAll`: the open all buttons whose label and `aria-expanded` the controller keeps up to date |
| Action | `toggleAll`: opens every item while one is closed, closes them all otherwise |

The identifier is the one StimulusBundle derives from the package and controller names; it is deliberately not
shortened, so it cannot collide with an application's own controller.

The items are the `<details>` elements inside the container that match `selector` (by default `details`, so all of
them, nested ones included). The controller element itself is never moved or wrapped: Stimulus disconnects and
reconnects a controller element that is taken out of the document and put back.

## Exclusive groups and the native name attribute

The HTML standard gives `<details>` a `name` attribute: "Opening one member of this group causes other members of
the group to close"
([HTML, the details element](https://html.spec.whatwg.org/multipage/interactive-elements.html#attr-details-name)).
Browsers support it since Chrome 120, Safari 17.2 and Firefox 130
([MDN, details](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/details)).

The controller does not rely on it, for two reasons. The browser closes the other members the moment `open` is set on
one, so their closing could not be animated; and older browsers ignore the attribute. Instead:

- With `exclusive`, opening an item (by a click, by the keyboard or by other code setting `open`) closes, animated,
  every other open item in the container, except the items it sits in and the items inside it.
- Items that share a `name` are an exclusive group of their own, with the same animated closing, also without
  `exclusive`.
- While the controller is connected it holds the `name` attributes of its items and removes them from the elements,
  so the browser does not close anything by itself; it puts them back when it disconnects or when an item leaves the
  container.

So give the items of an accordion a shared `name` as well: without JavaScript the browser keeps the accordion
exclusive, with JavaScript the controller does, animated. The group is limited to the container.

## Open all and close all

Any element inside the container with the `toggleAll` action works as the button; give it the `toggleAll` target too,
so the controller sets its text to `openAllLabel` or `closeAllLabel` and `aria-expanded` to `true` while every item
is open (or on its way to open), `false` otherwise. The state follows every change, also items opened one by one,
items added later and items opened by other code.

A target that has the `hidden` attribute when the controller connects is shown, and hidden again when the controller
disconnects, so a page without JavaScript has no button that does nothing. The `Motownict:Disclosure` component
renders the button that way.

"Open all" opens every item also in an exclusive container: it is an explicit request for all of them. Exclusivity
applies again at the next item that is opened on its own.

## Markup and class names

The controller adds no elements. It sets and removes:

| On | What | When |
|---|---|---|
| a `<details>` | `open` | as the native element would, at the start of opening and the end of closing |
| a `<details>` | class `ux-disclosure__closing` | while it is closing |
| a `<details>` | `name` removed | while the controller is connected |
| the content elements | `style="overflow: hidden"` | while they are animated |
| a `toggleAll` target | its text, `aria-expanded`, `hidden` | see [Open all and close all](#open-all-and-close-all) |

| Class | Meaning |
|---|---|
| `ux-disclosure` | the container; the stylesheet only styles summaries inside it |
| `ux-disclosure__closing` | an item whose closing animation runs |
| `ux-disclosure__content` | the content wrapper the `Motownict:Disclosure:Item` component renders; not styled |

## The Twig components

Available as `<twig:Motownict:Disclosure>` and `<twig:Motownict:Disclosure:Item>` when `symfony/ux-twig-component` is
installed.

`Motownict:Disclosure`, the container:

| Prop | Type | Default | |
|---|---|---|---|
| `exclusive` | bool | `false` | opening one item closes the others |
| `selector` | string or null | `null` | only the `<details>` matching it are animated |
| `toggleAll` | bool | `false` | renders the open all button, hidden until the controller connects |
| `openAllLabel` | string or null | `null` | text of the button while an item is closed; the controller's "Open all" when null |
| `closeAllLabel` | string or null | `null` | text of the button while every item is open; the controller's "Close all" when null |
| `duration` | int or null | `null` | milliseconds; the controller's 300 when null |
| `easing` | string or null | `null` | the controller's `cubic-bezier(.2, .7, .2, 1)` when null |

`Motownict:Disclosure:Item`, one item:

| Prop | Type | Default | |
|---|---|---|---|
| `summary` | string | required | the text of the `<summary>` |
| `open` | bool | `false` | open when the page loads |
| `name` | string or null | `null` | the native exclusive group |

The content between the tags goes into one `<div class="ux-disclosure__content">`, so a single box is animated.
Every other attribute (`id`, `class`, `data-*`, …) is rendered on the container's `<div>` or the item's `<details>`.
A `data-controller` passed to the container is added to the disclosure's own, a `class` to `ux-disclosure`.

## What the bundle registers

- With AssetMapper available: the path `assets/dist` under the namespace `@motownict/ux-disclosure`
  (`framework.asset_mapper.paths`), which is what lets StimulusBundle load `controller.js` and `style.css`.
- With TwigComponentBundle registered: the services `.motownict_ux_disclosure.twig_component.disclosure` and
  `.motownict_ux_disclosure.twig_component.disclosure_item`, tagged as the components `Motownict:Disclosure` and
  `Motownict:Disclosure:Item` with the templates `@MotownictUXDisclosure/components/Disclosure.html.twig` and
  `@MotownictUXDisclosure/components/Disclosure/Item.html.twig`.
- Nothing else. The bundle has no configuration.

## Loading the controller lazily

The controller is loaded eagerly by default. Until it connects, items open and close natively, without animation, so
loading it only on pages that use it costs nothing but the first moments of motion:

```json
// assets/controllers.json
{
    "controllers": {
        "@motownict/ux-disclosure": {
            "disclosure": {
                "enabled": true,
                "fetch": "lazy",
                "autoimport": {
                    "@motownict/ux-disclosure/dist/style.css": true
                }
            }
        }
    }
}
```

## Limits

- The content elements are animated one by one. Content that is one element (as the Item component renders it)
  moves as one box; several elements each shrink, and the margins between them jump at the end. Text directly inside
  `<details>`, outside any element, is not animated.
- An inline element as content (a bare `<span>`) has no height to animate; wrap the content in a block element.
- The label of a `toggleAll` target is replaced as text: an icon inside the button is lost.
- Exclusive groups end at the container: a `name` shared with `<details>` outside it no longer links them while the
  controller is connected.
- The open all button does not list the items it controls in `aria-controls`.
