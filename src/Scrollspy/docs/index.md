# Scrollspy documentation

Reference for `motownict/ux-scrollspy`: how the controller decides which section is current, how anchors land below
the bar, what happens on a jump, how the bar folds, what the Twig component accepts and how the package plugs into an
application. The [README](../README.md) covers installation and everyday use.

## Contents

- [How it works](#how-it-works)
- [The current-section rule](#the-current-section-rule)
- [How the rule is observed](#how-the-rule-is-observed)
- [The offset](#the-offset)
- [Jumps and focus](#jumps-and-focus)
- [The fold](#the-fold)
- [The Stimulus controller](#the-stimulus-controller)
- [Markup and class names](#markup-and-class-names)
- [The Twig component](#the-twig-component)
- [Sections added later](#sections-added-later)
- [What the bundle registers](#what-the-bundle-registers)
- [Loading the controller lazily](#loading-the-controller-lazily)
- [Limits](#limits)

## How it works

The page is rendered with a `<nav>` of plain links to in-page anchors (`href="#prices"`). The element each link
points to is its section; links to other pages, `href="#"` and links whose target is not on the page are left alone.
The stylesheet makes the nav stick to the top of the viewport (or below a fixed header, see
[Theming](../README.md#theming)).

When the controller connects it:

1. measures the bar and publishes `--ux-scrollspy-offset` on the root element;
2. starts two IntersectionObservers, one on the sections and one on the end of the page;
3. adds the toggle button used by the fold, and the class `ux-scrollspy--ready` on the nav;
4. marks the current link.

From then on it reacts to the observers, to the bar or the window changing size, to a link being chosen and to the
toggle. Nothing runs on scroll except, for a moment after a jump, a timer (see [Jumps and focus](#jumps-and-focus)).

## The current-section rule

The line is a horizontal line `lead` pixels (40 by default) below the bottom of the stuck bar. Then, with the links
in page order:

- the current section is the **last section whose top is at or above the line**;
- before any section has reached the line, it is **the first section**;
- when the page is **scrolled to the bottom**, it is **the last section**, even if that section is too short ever to
  reach the line;
- links without a section on the page are skipped by every rule, and when no link has a section nothing is marked.

The rule is a pure function, exported from `controller.js` as `currentSection` next to the controller, so it can be
reasoned about and tested on its own:

```js
currentSection([true, true, false], false); // 1: the second section is the last past the line
currentSection([false, false, false], false); // 0: none has passed, the first is current
currentSection([true, false, false], true); // 2: at the bottom, the last is current
currentSection([null, false], false); // 1: the first link has no section on the page
```

The 40 pixels make a section current slightly before its heading reaches the bar, which reads as "this is what I am
looking at now", and leave room for rounding when a jump lands a section exactly under the bar.

## How the rule is observed

No scroll handler reads the layout. Two IntersectionObservers on the viewport
([Intersection Observer](https://w3c.github.io/IntersectionObserver/)) carry the information:

- **The line.** Each section is observed against a root rectangle stretched a million pixels upwards and whose
  bottom edge is moved up to the line (`rootMargin: "1000000px 0px <line − viewport height>px 0px"`). A section
  intersects that rectangle exactly while its top is at or above the line, so every entry says "passed" or "not
  passed". A section that jumps from below the line to far above it in one frame (a fast fling, a jump) still changes
  from not intersecting to intersecting, so no crossing is missed.
- **The end of the page.** The root element is observed against a rectangle that starts 2 pixels below the viewport
  and reaches a million pixels down. The root element stops intersecting it when less than 2 pixels of page are left
  below the viewport: the page is at the bottom.

The observers are rebuilt when the bar's height or sticky top changes (a ResizeObserver on the nav) and when the
viewport's height changes (`resize`), because the line is a fixed distance from the top of the viewport.

## The offset

The controller publishes on the root element:

```css
--ux-scrollspy-offset: 47px; /* the bar's sticky top + its height, border included */
```

It is the place content must land to clear the bar. The page uses it in one rule, so that the browser's own anchor
scrolling (an address with `#prices`, any other link to a section) lands below the bar:

```css
/* assets/styles/app.css */
main section[id] {
    scroll-margin-top: var(--ux-scrollspy-offset, 0px);
}
```

The alternative, the controller setting `scroll-padding-top` on the root element itself, was not taken: it would
override a value the page may already set for its own header, and change the scrolling of every focus move on the
page. A custom property changes nothing until the page uses it.

The controller's own jumps do not depend on that rule: they compute the position from the offset, or from the
section's `scroll-margin-top` when that is larger.

## Jumps and focus

Choosing a link (a click, or `Enter` on the focused link) that has a section on the page:

1. closes the folded list;
2. scrolls the window so the section's top lands at the offset (or its own `scroll-margin-top` when larger), with
   `behavior: "smooth"`, or `"instant"` under `prefers-reduced-motion: reduce`
   ([CSSOM View, ScrollBehavior](https://drafts.csswg.org/cssom-view/#enumdef-scrollbehavior));
3. records the link's `#hash` in the address with `history.replaceState()`, so the address can be shared and the
   back button leaves the page rather than walking through sections;
4. moves focus to the section with `focus({ preventScroll: true })`, adding `tabindex="-1"` first when the section is
   not focusable, and removing it when focus leaves the section;
5. marks the chosen link at once and keeps it marked while the page scrolls there, so the underline does not sweep
   through every section on the way. The mark is released by the reader's own scrolling: at once on a wheel, touch or
   scrolling key, and by any other scroll (a dragged scrollbar, a script) once the jump's own scroll has rested for
   150 ms.

A click with a modifier key (to open the link in a new tab, for example) is left to the browser.

## The fold

The bar folds into one line (class `ux-scrollspy--folded` on the nav) when either:

- the viewport is at most `breakpoint` pixels wide (640 by default; `window.matchMedia("(max-width: 640px)")`), or
- the links do not fit on one line at the bar's current width.

Folded, the toggle button shows the `label` value and the current section's name; it opens and closes the list
(class `ux-scrollspy--open`, `aria-expanded`). The list closes when a link is chosen, on `Escape` (focus goes back to
the toggle when it was in the bar), on a press outside the bar, and when focus moves out of the bar. It opens and
closes with a fade and a short slide, none under reduced motion.

Links that do not fit fold the bar rather than scroll sideways or wrap. A bar that scrolls sideways hides links
without saying so and needs its own scrolling to keep the current link in view; a bar that wraps grows to two or
three rows, takes that height from every screen of reading and moves the offset with it. The fold keeps the bar one
line high and is the same pattern as on a phone.

Whether the links fit is measured with the bar unfolded (the class is taken off and put back within one task, so
nothing is painted in between) when the controller connects and whenever the nav changes size.

## The Stimulus controller

| | |
|---|---|
| Identifier | `motownict--ux-scrollspy--scrollspy` |
| Twig | `stimulus_controller('@motownict/ux-scrollspy/scrollspy')` |
| Controller element | the `<nav>` holding the links |
| Values | `label`, `breakpoint`, `lead`; see [Options](../README.md#options) |
| Target | `list`: the element that holds the links and drops down when folded; without it, the `ul` or `ol` around the first link |
| Action | `refresh`: reads the links and their sections again |

The identifier is the one StimulusBundle derives from the package and controller names; it is deliberately not
shortened, so it cannot collide with an application's own controller. The controller element itself is never moved
or wrapped.

## Markup and class names

The controller adds and removes:

| On | What | When |
|---|---|---|
| the root element | `--ux-scrollspy-offset` | while connected |
| the nav | classes `ux-scrollspy--ready`, `ux-scrollspy--folded`, `ux-scrollspy--open` | while connected, folded, open |
| the list | an `id`, when it has none | while connected, for the toggle's `aria-controls` |
| before the list | the toggle button | while connected |
| the current link | `aria-current="location"`, class `ux-scrollspy__link--current` | while it is current |
| a section | `tabindex="-1"` | after a jump to it, until focus leaves it |

| Class | Meaning |
|---|---|
| `ux-scrollspy` | the nav; sticky, with its bottom border |
| `ux-scrollspy__links` | the list of links |
| `ux-scrollspy__link` | a link |
| `ux-scrollspy__link--current` | the current link |
| `ux-scrollspy__toggle` | the toggle; hidden unless folded |
| `ux-scrollspy__label`, `ux-scrollspy__current`, `ux-scrollspy__caret` | the parts of the toggle |
| `ux-scrollspy--ready` | the controller is connected: the row no longer wraps |
| `ux-scrollspy--folded`, `ux-scrollspy--open` | folded; folded and open |

## The Twig component

Available as `<twig:Motownict:Scrollspy>` when `symfony/ux-twig-component` is installed.

| Prop | Type | Default | |
|---|---|---|---|
| `sections` | array | `[]` | link texts by section id, in page order |
| `label` | string or null | `null` | the nav's `aria-label` and the toggle's text; "On this page" when null |
| `breakpoint` | int or null | `null` | the controller's 640 when null |
| `lead` | int or null | `null` | the controller's 40 when null |

Every other attribute (`id`, `class`, `data-*`, …) is rendered on the `<nav>`. A `data-controller` passed in is added
to the bar's own, a `class` to `ux-scrollspy`.

## Sections added later

The controller reads the links and finds their sections when it connects. When sections or links are added
afterwards (content loaded on demand, a Turbo Frame inside the page), call its `refresh` action, for example each
time a frame has loaded:

```twig
{# templates/programme/show.html.twig #}
<twig:Motownict:Scrollspy :sections="sections"
    data-action="turbo:frame-load@document->motownict--ux-scrollspy--scrollspy#refresh" />
```

or from JavaScript, with the controller instance Stimulus gives you, `controller.refresh()`. A link whose section
is missing is ignored until then. Content that changes the height of the page needs nothing: the observers follow
the sections wherever they move.

## What the bundle registers

- With AssetMapper available: the path `assets/dist` under the namespace `@motownict/ux-scrollspy`
  (`framework.asset_mapper.paths`), which is what lets StimulusBundle load `controller.js` and `style.css`.
- With TwigComponentBundle registered: the service `.motownict_ux_scrollspy.twig_component.scrollspy`, tagged as the
  component `Motownict:Scrollspy` with the template `@MotownictUXScrollspy/components/Scrollspy.html.twig`.
- Nothing else. The bundle has no configuration.

## Loading the controller lazily

The controller is loaded eagerly by default. Until it connects the links work as plain anchors and nothing is
marked; loading it only on pages that use it costs the first moments of marking:

```json
// assets/controllers.json
{
    "controllers": {
        "@motownict/ux-scrollspy": {
            "scrollspy": {
                "enabled": true,
                "fetch": "lazy",
                "autoimport": {
                    "@motownict/ux-scrollspy/dist/style.css": true
                }
            }
        }
    }
}
```

## Limits

- Sections are followed in the main document's scrolling only, not inside a scrolling container.
- The end of the page is read from the root element. On a page where the root element does not grow with its
  content (`html { height: 100% }` with the content overflowing it) the controller sees that when it connects and
  drops the "last section at the bottom" rule; the last section is then current only once its top reaches the line.
- The observers reach a million pixels above and below the viewport; a section further away than that is not seen.
- The links are taken in page order: the rule picks the last link whose section has passed, so links listed in
  another order than their sections mark the wrong one.
- Without IntersectionObserver the first link stays marked; the links, jumps and the fold still work.
- The fold needs the stylesheet, or rules of your own for the same classes; without them the toggle appears but the
  list stays visible.
