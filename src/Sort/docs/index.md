# Sort documentation

Reference for `motownict/ux-sort`: how the controller sorts a list already on the page, what it reads and writes,
what the Twig component accepts and how the package plugs into an application. The [README](../README.md) covers
installation and everyday use.

## Contents

- [How it works](#how-it-works)
- [The Stimulus controller](#the-stimulus-controller)
- [Orders and sort keys](#orders-and-sort-keys)
- [How values are compared](#how-values-are-compared)
- [Controls: buttons and a select](#controls-buttons-and-a-select)
- [The announcement](#the-announcement)
- [The animation](#the-animation)
- [Remembering the choice](#remembering-the-choice)
- [The sorted event](#the-sorted-event)
- [Markup and class names](#markup-and-class-names)
- [The Twig component](#the-twig-component)
- [What the bundle registers](#what-the-bundle-registers)
- [Loading the controller lazily](#loading-the-controller-lazily)
- [Limits](#limits)

## How it works

The controller sits on a container that holds the controls (toggle buttons, a select, or both) and points at the
list, either with the `for` value (a CSS selector looked up in the document) or with the `list` target (an element
inside the container). Every element child of the list is an item.

When it connects, the controller records the items in the order the server rendered them: that is the "server
order", the empty choice. It then takes the active choice from the controls (the button with `aria-pressed="true"`,
or else the select's value) or, when [remembering](#remembering-the-choice) is on, from the address or the session,
and puts the list in that order at once, without animation, announcement or event. When the server rendered the list
in the order it marks as pressed, nothing moves.

A choice (a click on a button, a change of the select, or a call to `sortBy()`) sorts the items, moves the elements
into the new order, slides them there, presses the matching button, announces the order and dispatches the
`sorted` event.

## The Stimulus controller

| | |
|---|---|
| Identifier | `motownict--ux-sort--sort` |
| Twig | `stimulus_controller('@motownict/ux-sort/sort')` |
| Controller element | a container around the controls |
| Values | `for`, `persist`, `param`, `announcement`, `duration`, `easing`; see [Options](../README.md#options) |
| Targets | `list`: the list, when it is inside the container; `button`: the toggle buttons; `select`: one native select |
| Method | `sortBy(order)`: sorts by an order string, for an application's own scripts |

The identifier is the one StimulusBundle derives from the package and controller names; it is deliberately not
shortened, so it cannot collide with an application's own controller. The controller element itself is never moved
or wrapped.

## Orders and sort keys

An order is a string:

| Order | Means |
|---|---|
| `price` | by the key `price`, ascending |
| `-price` | by the key `price`, descending |
| `` (empty) | the order the server rendered |

A key is lower-case letters, digits and single hyphens (`price`, `start-date`); anything else is ignored. The value
of key `price` on an item is its `data-sort-price` attribute, and of key `start-date` its `data-sort-start-date`
attribute.

The keys are read from `data-sort-<key>` and not from a bare `data-<key>` so that they never collide with the other
`data-*` attributes an item carries (Stimulus' own `data-controller` and `data-action`, an application's
`data-id`), and so that a reader of the template sees which attributes exist for sorting.

## How values are compared

- Two values that both read as finite numbers with JavaScript's `Number()` (`30`, `-1.5`, `1e3`) are compared as
  numbers.
- Otherwise they are compared as text with
  [`Intl.Collator`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/Collator)
  in the language of the list's closest `lang` attribute (usually `<html lang>`), with `numeric: true`, so "Item 2"
  comes before "Item 10" and accents and case sort the way that language expects.
- An item without the attribute, or with only spaces in it, goes after every item that has it, in both directions;
  those items keep the server order among themselves.
- Equal values keep the server order, also in a descending sort. Items added to the list after connect rank after
  the server's items, in the order they are in the DOM.

## Controls: buttons and a select

Buttons: every `button` target is a toggle button whose `value` attribute is its order. A click sorts by it; a
disabled button does nothing. The controller sets `aria-pressed="true"` on the button of the active order and
`aria-pressed="false"` on the others, and never changes their labels
([WAI-ARIA APG, Button](https://www.w3.org/WAI/ARIA/apg/patterns/button/): "it is critical the label on a toggle does
not change when its state changes"). Clicks on other buttons inside the container are left alone.

Select: the `select` target's options carry orders as their values; a `change` sorts by the selected one. When the
controller itself sets the select's value (a remembered choice, or a button pressed beside it), it dispatches a
bubbling `change` on the select, which is what `motownict/ux-dropdown` listens to in order to redraw its button.

Both can be used together; they are kept in step.

## The announcement

At connect the controller appends a `<span class="ux-sort__status" role="status" aria-live="polite">` to the
container, visually hidden by an inline style so that it needs no stylesheet. After each choice its text becomes the
`announcement` value with `{label}` replaced by the text of the chosen button or option ("Sorted by Lowest price").
Nothing is announced at connect. The span is removed on disconnect.

Focus is not moved. When the focused element is inside an item that moves, it is focused again after the move
(without scrolling), and where the browser has
[`moveBefore()`](https://developer.mozilla.org/en-US/docs/Web/API/Element/moveBefore) the items are moved with it,
which keeps focus without that step.

## The animation

FLIP: the controller measures each item (`getBoundingClientRect()`), moves the elements, measures again, and animates
each item that changed place from a `translate()` of the difference back to `none` with the Web Animations API, for
`duration` milliseconds with `easing`. The animation lives in the Web Animations API, never in the `style` attribute,
so nothing is left behind.

A new choice during an animation measures the items where they are seen, cancels the running animations and starts
from there. Disconnecting cancels them; the items are already in their final order. Under
`prefers-reduced-motion: reduce`, or without `element.animate()`, items move at once.

## Remembering the choice

Both are opt-in, and both only accept an order that one of the controls offers (any well-formed order when there are
no controls), so a hand-edited address cannot ask for a key the page does not have.

- `persist`: the choice is written to `sessionStorage` under `motownict--ux-sort:<path>:<list id or for value>`,
  so it lasts for the visit in that tab, and two lists on one page keep separate choices when they have ids. Reading
  and writing are wrapped in `try`/`catch`: where storage is blocked or full, sorting still works, unremembered.
- `param`: the choice is written to that query parameter with `history.replaceState()` (no new history entry; the
  rest of the address and `history.state` are kept), and removed for the server order. On connect the parameter is
  read first, then storage.

## The sorted event

`motownict--ux-sort--sort:sorted` is dispatched on the controller element, bubbling, after every choice (not at
connect), with:

| `detail` | |
|---|---|
| `by` | the order, such as `-price`, or `` |
| `key` | `price`, or `null` for the server order |
| `direction` | `asc`, `desc`, or `null` for the server order |

```html
<!-- templates/product/index.html.twig -->
<div data-controller="motownict--ux-sort--sort analytics"
    data-action="motownict--ux-sort--sort:sorted->analytics#track">
```

## Markup and class names

The controller adds one element, the status span, and sets and removes:

| On | What | When |
|---|---|---|
| a `button` target | `aria-pressed` | at connect and after each choice |
| the `select` target | its value, and a `change` event | when the active order is set by something else than the select |
| the container | `hidden` removed | at connect, when it had it; put back on disconnect |
| the list | the order of its children | at connect when needed, and after each choice |

| Class | Meaning |
|---|---|
| `ux-sort` | the container; the stylesheet lays it out as a row |
| `ux-sort__label` | the visible label the component renders before the buttons |
| `ux-sort__button` | a pill button; leave it off to keep your own button styles |
| `ux-sort__status` | the live region the controller adds; hidden by an inline style |

## The Twig component

Available as `<twig:Motownict:Sort>` when `symfony/ux-twig-component` is installed.

| Prop | Type | Default | |
|---|---|---|---|
| `options` | array | `[]` | button labels by order, such as `{'': 'Recommended', 'price': 'Lowest price'}` |
| `for` | string | required | CSS selector of the list |
| `label` | string or null | `Sort` | shown before the buttons and used as the group's `aria-label`; nothing when null |
| `value` | string or null | `null` | the order the page is rendered in; the `''` option when null |
| `persist` | bool | `false` | remember the choice in `sessionStorage` |
| `param` | string or null | `null` | query parameter to keep the choice in |
| `announcement` | string or null | `null` | the controller's "Sorted by {label}" when null |
| `duration` | int or null | `null` | milliseconds; the controller's 300 when null |
| `easing` | string or null | `null` | the controller's `cubic-bezier(.2, .7, .2, 1)` when null |

The group is rendered with `hidden`, which the controller removes, so a page without JavaScript shows no buttons
that do nothing. Every other attribute (`id`, `class`, `data-*`, …) is rendered on the group's `<div>`. A
`data-controller` passed to it is added to the sort's own, a `class` to `ux-sort`.

The component does not sort on the server: render the list in the order `value` names, or let the controller sort it
at connect.

## What the bundle registers

- With AssetMapper available: the path `assets/dist` under the namespace `@motownict/ux-sort`
  (`framework.asset_mapper.paths`), which is what lets StimulusBundle load `controller.js` and `style.css`.
- With TwigComponentBundle registered: the service `.motownict_ux_sort.twig_component.sort`, tagged as the component
  `Motownict:Sort` with the template `@MotownictUXSort/components/Sort.html.twig`.
- Nothing else. The bundle has no configuration.

## Loading the controller lazily

The controller is loaded eagerly by default. Its group stays hidden until it connects, so loading it lazily only
delays the buttons:

```json
// assets/controllers.json
{
    "controllers": {
        "@motownict/ux-sort": {
            "sort": {
                "enabled": true,
                "fetch": "lazy",
                "autoimport": {
                    "@motownict/ux-sort/dist/style.css": true
                }
            }
        }
    }
}
```

## Limits

- Made for lists of a few dozen items: every choice measures and may animate every item. Long or paginated lists
  are better sorted by the server.
- Every element child of the list is an item; a header or a placeholder inside the list is sorted with the rest.
- An item's own CSS `transform` is replaced while it slides.
- Text values are compared whole: a column mixing numbers and text compares the numbers as text against the text.
- Choosing the same order twice announces the same text, which some screen readers do not repeat.
- The buttons do not name the list with `aria-controls`.
