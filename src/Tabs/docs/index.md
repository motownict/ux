# Tabs documentation

Reference for `motownict/ux-tabs`: the markup the controller expects, what it sets and gives back, what the Twig
components accept and how the package plugs into an application. The [README](../README.md) covers installation and
everyday use.

## Contents

- [How it works](#how-it-works)
- [The Stimulus controller](#the-stimulus-controller)
- [Pairing tabs and panels](#pairing-tabs-and-panels)
- [The first tab shown](#the-first-tab-shown)
- [The URL hash](#the-url-hash)
- [Markup and class names](#markup-and-class-names)
- [The Twig components](#the-twig-components)
- [What the bundle registers](#what-the-bundle-registers)
- [Loading the controller lazily](#loading-the-controller-lazily)
- [Limits](#limits)

## How it works

The page is rendered so that it reads well without JavaScript: every panel visible, each under its label. The
controller follows the [WAI-ARIA Authoring Practices tabs pattern](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/):

1. It pairs each `tab` target with a `panel` target (see [Pairing tabs and panels](#pairing-tabs-and-panels)).
2. With a `list` target, it moves every tab that is not yet inside it into it, in order, and removes its `hidden`.
   Without one, the tabs' parent is the list.
3. It sets `role="tablist"` on the list, with `aria-orientation="vertical"` for a vertical list and `aria-label` from
   the `label` value; `role="tab"`, `aria-controls` and an id on each tab; `role="tabpanel"`, `aria-labelledby` and
   an id on each panel; `tabindex="0"` on a panel that has no focusable content and no `tabindex` of its own.
4. It selects the first tab to show (see [The first tab shown](#the-first-tab-shown)): `aria-selected="true"` and
   `tabindex="0"` on that tab, `aria-selected="false"` and `tabindex="-1"` on the others, `hidden` on every other
   panel, and `data-on` on the container set to the id of the shown panel.

Clicks and keys are listened for on the container, so the tabs need no `data-action`. A click on a tab, or on
anything inside it, selects it. The keys are those of the pattern; see [Keyboard](../README.md#keyboard).

Every attribute the controller writes is recorded with the value it had before. When the controller disconnects it
puts each moved tab back where it was and gives every attribute its old value: the generated ids, the roles and the
`hidden` it added are removed, and markup that had its own values gets them back.

Tabs and panels added inside the container later, or removed, are noticed through Stimulus's target callbacks; the
set is rebuilt once per change and the tab that was shown stays shown.

## The Stimulus controller

| | |
|---|---|
| Identifier | `motownict--ux-tabs--tabs` |
| Twig | `stimulus_controller('@motownict/ux-tabs/tabs')` |
| Controller element | a container around the tabs and the panels |
| Values | `index`, `activation`, `orientation`, `hash`, `label`; see [Options](../README.md#options) |
| Targets | `tab` (each tab), `panel` (each panel), `list` (optional: the element the tabs are gathered in) |
| Event | `motownict--ux-tabs--tabs:change`, with `detail.index`, `detail.tab`, `detail.panel`; see [Events](../README.md#events) |

The identifier is the one StimulusBundle derives from the package and controller names; it is deliberately not
shortened, so it cannot collide with an application's own controller. The controller element itself is never moved or
wrapped: Stimulus disconnects and reconnects a controller element that is taken out of the document and put back.

Without a `list` target, the tabs' parent element receives `role="tablist"`, so it must hold only the tabs.

## Pairing tabs and panels

- A tab whose `aria-controls` names the id of a `panel` target is paired with that panel.
- The other tabs take the remaining panels in document order.
- A tab left without a panel is not part of the set, and neither is a panel left without a tab: both are left as they
  are.

Pairing by order is what the Twig components and most hand-written markup need; `aria-controls` is there for markup
whose panels are not in the order of their tabs.

## The first tab shown

In this order:

1. With `hash` on, the tab whose panel the URL hash names, or whose panel holds the element the hash names.
2. A tab marked selected in the markup: `data-selected` (what the `selected` prop renders) or `aria-selected="true"`.
3. The tab at the `index` value, counted from 0.
4. The first tab.

The first selection dispatches no `change` event and does not write the hash. Every later change does both (the hash
only with `hash` on), whether it comes from a click, a key, a new `index` value or a new hash.

## The URL hash

With `hash` on:

- On connect, a hash that names a panel, or an element inside a panel, selects that panel's tab. The browser has
  already scrolled to the element, since without the controller every panel is visible.
- Selecting a tab replaces the hash with the panel's id through `history.replaceState()`: the back button does not
  walk through the tabs, and no `hashchange` event follows.
- A `hashchange` (a link to `#prices` elsewhere on the page, or a visitor editing the address) selects the matching
  tab; a hash that names nothing in the set changes nothing.

Give the panels ids of your own when the hash is on: the generated ones (`ux-tabs-1-panel-0`) depend on the order in
which tab sets connect.

## Markup and class names

The controller adds no elements. It sets, and gives back on disconnect:

| On | What |
|---|---|
| the list | `role="tablist"`, `aria-orientation`, `aria-label`, `hidden` removed (a `list` target only) |
| each tab | `role="tab"`, `id` where missing, `aria-controls`, `aria-selected`, `tabindex` |
| each panel | `role="tabpanel"`, `id` where missing, `aria-labelledby`, `hidden` on the inactive ones, `tabindex="0"` where it has no focusable content |
| the container | `data-on`: the id of the shown panel |

It moves the tabs into a `list` target, and back on disconnect.

| Class | Meaning |
|---|---|
| `ux-tabs` | the container; the stylesheet only styles roles inside it |
| `ux-tabs__list` | the list the `Motownict:Tabs` component renders; not styled |
| `ux-tabs__label` | a heading the `Motownict:Tabs:Tab` component renders; not styled, so it is a plain heading without JavaScript |
| `ux-tabs__panel` | a panel the `Motownict:Tabs:Tab` component renders; not styled |

The stylesheet selects `[role="tablist"]`, `[role="tab"]` and `[role="tabpanel"]` inside `.ux-tabs`, which exist only
while the controller is connected. Each tab draws its own underline in `::after`, scaled from zero to full width with
a transform when it is selected; this is the indicator, and it needs no measuring in JavaScript. The shown panel runs
the `ux-tabs-in` animation, a fade from transparent; panels keep their natural height, so only the height of the box
changes between tabs.

## The Twig components

Available as `<twig:Motownict:Tabs>` and `<twig:Motownict:Tabs:Tab>` when `symfony/ux-twig-component` is installed.

`Motownict:Tabs`, the container:

| Prop | Type | Default | |
|---|---|---|---|
| `index` | int or null | `null` | the tab shown first when none is marked selected; the first when null |
| `activation` | string or null | `null` | `automatic` or `manual`; the controller's `automatic` when null |
| `orientation` | string or null | `null` | `horizontal` or `vertical`; the controller's `horizontal` when null |
| `hash` | bool | `false` | the URL hash selects a tab, selecting a tab replaces the hash |
| `label` | string or null | `null` | the accessible name of the tab list |

It renders `<div class="ux-tabs__list" hidden>` as the `list` target, then its content.

`Motownict:Tabs:Tab`, one tab and its panel:

| Prop | Type | Default | |
|---|---|---|---|
| `label` | string | required | the text of the tab |
| `selected` | bool | `false` | shown first; renders `data-selected` on the heading |
| `level` | int | `3` | the level of the heading the label is rendered as, 1 to 6; any other value is an error |

It renders `<h3 class="ux-tabs__label">` (the `tab` target) followed by `<div class="ux-tabs__panel">` (the `panel`
target) around the content. Choose `level` to fit the page's outline: the headings are what a reader without
JavaScript, and a search engine, sees.

Every other attribute (`id`, `class`, `data-*`, …) is rendered on the container's `<div>` or on the panel's `<div>`.
A `data-controller` passed to the container is added to the tabs' own, a `class` to `ux-tabs` or `ux-tabs__panel`.

## What the bundle registers

- With AssetMapper available: the path `assets/dist` under the namespace `@motownict/ux-tabs`
  (`framework.asset_mapper.paths`), which is what lets StimulusBundle load `controller.js` and `style.css`.
- With TwigComponentBundle registered: the services `.motownict_ux_tabs.twig_component.tabs` and
  `.motownict_ux_tabs.twig_component.tab`, tagged as the components `Motownict:Tabs` and `Motownict:Tabs:Tab` with the
  templates `@MotownictUXTabs/components/Tabs.html.twig` and `@MotownictUXTabs/components/Tabs/Tab.html.twig`.
- Nothing else. The bundle has no configuration.

## Loading the controller lazily

The controller is loaded eagerly by default. Lazily loaded, the page shows every panel under its heading until the
controller arrives, then switches to tabs, which moves the content below the set; keep it eager where the set is near
the top of the page:

```json
// assets/controllers.json
{
    "controllers": {
        "@motownict/ux-tabs": {
            "tabs": {
                "enabled": true,
                "fetch": "lazy",
                "autoimport": {
                    "@motownict/ux-tabs/dist/style.css": true
                }
            }
        }
    }
}
```

## Limits

- Disabled tabs are not supported: every tab can be selected and reached with the arrow keys.
- Without a `list` target, the tabs' parent becomes the tab list and must hold nothing else.
- The pattern's optional `Delete` key (closing a tab) is not implemented.
- A nested tab set inside a panel needs a container of its own; its targets belong to the nearest controller, as
  Stimulus scopes them.
