# Date picker for Symfony!

A date picker you can theme, that is still a native `<input type="date">` underneath. The package ships a
**Stimulus controller** that enhances the input with a button and a calendar (**keyboard, minimum and maximum
dates, the page's own locale**), a **stylesheet driven by eleven CSS custom properties**, and a **Twig component**
that renders the markup. No Node build step, no JavaScript to write. Install the bundle and go.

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

A native date input opens a calendar that belongs to the browser: it cannot be styled, it looks different on every
device, and it shows the date in the browser's format, not the page's. Replacing it with a custom widget usually
means giving up the plain form field and the no-JavaScript fallback. This package keeps the input as the value the
form submits, always as `YYYY-MM-DD`, and puts a themeable button and calendar on top of it, so the page works
without JavaScript and looks the same everywhere with it.

## Install

```console
composer require motownict/ux-datepicker
```

With Symfony Flex that is all. Without Flex, or when Flex is not allowed to touch your files, do its two steps by
hand:

```php
// config/bundles.php
return [
    // ...
    Motownict\UX\Datepicker\MotownictUXDatepickerBundle::class => ['all' => true],
];
```

```json
// assets/controllers.json
{
    "controllers": {
        "@motownict/ux-datepicker": {
            "datepicker": {
                "enabled": true,
                "fetch": "eager",
                "autoimport": {
                    "@motownict/ux-datepicker/dist/style.css": true
                }
            }
        }
    },
    "entrypoints": []
}
```

That one line registers the AssetMapper path `@motownict/ux-datepicker` for the controller and its stylesheet, and,
when `symfony/ux-twig-component` is installed, the `Motownict:Datepicker` Twig component. The `controllers.json`
entry makes StimulusBundle load the controller and import the stylesheet with it. Nothing else to configure.

The application must already load Stimulus through StimulusBundle (`@hotwired/stimulus` in `importmap.php` and the
`@symfony/stimulus-bundle` loader started from its JavaScript entrypoint), as the StimulusBundle recipe sets up.

## A taste

With the Twig component:

```twig
{# templates/booking/new.html.twig #}
<twig:Motownict:Datepicker
    name="arrival"
    value="2027-01-12"
    min="today"
    label="Arrival"
    placeholder="Choose a date"
    id="booking-arrival"
/>
```

It renders a plain labelled date input that carries the controller, which is also what a browser without
JavaScript shows:

```html
<label><span>Arrival</span>
    <input type="date" name="arrival" value="2027-01-12"
        data-controller="motownict--ux-datepicker--datepicker"
        data-motownict--ux-datepicker--datepicker-min-value="today"
        data-motownict--ux-datepicker--datepicker-placeholder-value="Choose a date"
        id="booking-arrival">
</label>
```

Without the component, put the controller on any date input of your own:

```twig
{# templates/booking/new.html.twig #}
<input type="date" name="arrival" min="2027-01-05" max="2027-03-31"
    {{ stimulus_controller('@motownict/ux-datepicker/datepicker', {weekStart: 0}) }}>
```

What you get:

- Value: the input stays in the form and holds `YYYY-MM-DD`; choosing a day fires a bubbling `change` on it; a
  value set by other code redraws the button and the calendar.
- Button: the chosen date as short weekday, day, short month and year in the page's locale ("Tue, 12 Jan 2027"),
  or the placeholder.
- Calendar: one month, arrows to the previous and the next, today outlined, the chosen day filled.
- Limits: days before the minimum or after the maximum cannot be chosen; an arrow is disabled when the whole
  month behind it is out of range.
- Pointer: click to open or close, a press outside closes, one calendar open at a time.
- Placement: opens upward when there is no room below.
- Disabled: a disabled or read-only input disables the button.
- Motion: CSS transitions and a short animation on month change, switched off under `prefers-reduced-motion`.
- Teardown: disconnecting the controller leaves the plain date input, with its value.

## Options

Each option is a Stimulus value on the input, and a prop of the same name on the Twig component.

| Value | Accepts | Default |
|---|---|---|
| `min` | `today`, a date as `YYYY-MM-DD`, or `none` | the input's `min` attribute, else no limit |
| `max` | `today`, a date as `YYYY-MM-DD`, or `none` | the input's `max` attribute, else no limit |
| `weekStart` | `0` (Sunday) to `6` (Saturday) | `1`, Monday |
| `locale` | a BCP 47 language tag, such as `fr` or `en-US` | the `lang` of `<html>`; plain `en` formats as `en-GB` |
| `placeholder` | text shown while no date is chosen | `Choose a date` |
| `previousLabel` | accessible name of the arrow to the previous month | `Previous month` |
| `nextLabel` | accessible name of the arrow to the next month | `Next month` |

```html
<!-- templates/booking/new.html.twig -->
<input type="date" name="departure"
    data-controller="motownict--ux-datepicker--datepicker"
    data-motownict--ux-datepicker--datepicker-min-value="today"
    data-motownict--ux-datepicker--datepicker-max-value="2027-12-31"
    data-motownict--ux-datepicker--datepicker-week-start-value="0"
    data-motownict--ux-datepicker--datepicker-locale-value="fr"
    data-motownict--ux-datepicker--datepicker-placeholder-value="Choisir une date">
```

A value that changes after the page has loaded is followed at once.

## Theming

Set any of these custom properties on `:root`, or on an ancestor to theme one part of a page. Nothing else needs
overriding. They are the same properties the other Motown ICT UX controls read, so one set themes them all.

| Property | Styles | Default |
|---|---|---|
| `--ux-bg` | background of the button and the calendar | `#fff` |
| `--ux-fg` | text; border of the button on hover | `#1a1a1a` |
| `--ux-dim` | icon, placeholder and weekday names | `#6b6b6b` |
| `--ux-line` | border of the button and the calendar; outline of today | `#c9c9c9` |
| `--ux-hover` | background of the day or arrow under the pointer or in focus | `#f3f3f3` |
| `--ux-accent` | focus ring, open border, background of the chosen day | `#1a1a1a` |
| `--ux-on-accent` | text of the chosen day | `#fff` |
| `--ux-radius` | corner radius of the button | `8px` |
| `--ux-radius-pop` | corner radius of the calendar | `12px` |
| `--ux-h` | height of the button | `46px` |
| `--ux-shadow` | shadow of the calendar | `0 22px 44px -26px rgba(0, 0, 0, .45)` |

```css
/* assets/styles/app.css */
:root {
    --ux-accent: #0b6e4f;
    --ux-on-accent: #fff;
    --ux-radius: 4px;
    --ux-h: 40px;
}
```

## Keyboard

Opening the calendar moves focus to the chosen day, or to today, or to the first day that can be chosen.

| Key | On the button | In the calendar |
|---|---|---|
| `Enter`, `Space` | opens, or closes | chooses the focused day, closes and returns focus to the button |
| `ArrowLeft`, `ArrowRight` | | the previous or next day |
| `ArrowUp`, `ArrowDown` | | the same weekday one week earlier or later |
| `Home`, `End` | | the first or last day of the week |
| `PageUp`, `PageDown` | | the same day of the previous or next month |
| `Shift` + `PageUp`, `PageDown` | | the same day of the previous or next year |
| `Escape` | closes | closes without changing the value and returns focus to the button |
| `Tab` | closes and moves on | walks the two arrows and the focused day; past the last, or before the first with `Shift`, it leaves the calendar and closes it |

The arrow keys cross into the adjacent month when the day they lead to is there. They never land on a day outside
the limits; `Home`, `End`, `PageUp` and `PageDown` stop at the nearest day that can be chosen.

## Accessibility

Roles and keys follow the WAI-ARIA Authoring Practices
[Date Picker Dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/) example.

- The button has `aria-haspopup="dialog"` and `aria-expanded`. When the input has a label, the button is named
  "label, date" (or "label, placeholder"), and clicking the label moves focus to the button.
- The calendar has `role="dialog"`, named after the label, or the placeholder without one. The month title is a
  live region (`aria-live="polite"`), so a month change is announced.
- The days are a `role="grid"` named after the month: a row of `columnheader` weekdays with their full names, then
  one `row` of `gridcell`s per week. The cell of the chosen day has `aria-selected="true"`, today's button has
  `aria-current="date"`, and every day button carries its full date as `aria-label` ("Tuesday, 12 January 2027").
- One day at a time is in the tab order (a roving `tabindex`); days outside the limits are disabled buttons.
- While closed the calendar is `inert`, so nothing in it can be reached.
- Transitions and the month animation are removed under `prefers-reduced-motion: reduce`.

Known limits, stated plainly: the dialog is not modal, so `Tab` leaves it instead of cycling inside it, which is
the one deliberate difference from the example. The enhanced input is `type="hidden"`, so the browser no longer
validates `required` on it and `form.reset()` does not bring back its first value; see
[Limits](docs/index.md#limits).

## Documentation

[docs/index.md](docs/index.md): the markup and class names, the options in detail, the component's props, Symfony
forms, lazy loading and the limits.

## Requirements

- PHP **8.4** or newer
- Symfony **7.4**
- `symfony/stimulus-bundle` **3.x**
- Optional: `symfony/asset-mapper` **7.4** to serve the assets without a build step, `symfony/ux-twig-component`
  **3.x** for `<twig:Motownict:Datepicker>`
- A browser with ES2022 class fields, CSS `color-mix()` and the `inert` attribute (every evergreen browser since
  2023)

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). The gate runs PHP CS Fixer, PHPStan at level max, PHPUnit against real
kernels and Vitest against a real Stimulus application.

## Credits

Built and maintained by Motown ICT.

## Licence

AGPL-3.0-or-later, copyright Motown ICT; see [LICENSE](LICENSE).
