# Date picker documentation

Reference for `motownict/ux-datepicker`: what the controller builds, which options it reads, what the Twig
component accepts and how the package plugs into an application. The [README](../README.md) covers installation
and everyday use.

## Contents

- [How it works](#how-it-works)
- [The Stimulus controller](#the-stimulus-controller)
- [Options](#options)
- [Markup and class names](#markup-and-class-names)
- [The Twig component](#the-twig-component)
- [Symfony forms](#symfony-forms)
- [What the bundle registers](#what-the-bundle-registers)
- [Loading the controller lazily](#loading-the-controller-lazily)
- [Limits](#limits)

## How it works

The page is rendered with a native `<input type="date">`. When the controller connects it adds a button and a
popover calendar right after the input and turns the input into `type="hidden"`. The input stays in the form, with
its name: it is still what the browser submits, as `YYYY-MM-DD`. Choosing a day sets the input's `value` and
dispatches a bubbling `change` event on it, so code that listens to the input keeps working. A value set by other
code, with or without a `change` event, redraws the button and the calendar.

When the controller disconnects, the added elements are removed and the input is a plain date input again, with
the value it had.

Dates are built from local year, month and day parts only. The day that is clicked is the day that is written,
in every timezone.

## The Stimulus controller

| | |
|---|---|
| Identifier | `motownict--ux-datepicker--datepicker` |
| Twig | `stimulus_controller('@motownict/ux-datepicker/datepicker')` |
| Controller element | the `<input type="date">` itself |
| Values | `min`, `max`, `weekStart`, `locale`, `placeholder`, `previousLabel`, `nextLabel`; all optional |
| Targets, actions | none |

The identifier is the one StimulusBundle derives from the package and controller names; it is deliberately not
shortened, so it cannot collide with an application's own controller.

The controller reads `disabled` and `readonly` on the input (the button is disabled with either), and its `value`,
`min` and `max`. It watches every attribute of the input, so a change to any of them, or to a Stimulus value, is
followed without reconnecting.

## Options

| Value | Attribute on the input | Accepts | Default |
|---|---|---|---|
| `min` | `data-motownict--ux-datepicker--datepicker-min-value` | `today`, `YYYY-MM-DD`, `none` | the `min` attribute, else no limit |
| `max` | `data-motownict--ux-datepicker--datepicker-max-value` | `today`, `YYYY-MM-DD`, `none` | the `max` attribute, else no limit |
| `weekStart` | `data-motownict--ux-datepicker--datepicker-week-start-value` | `0` (Sunday) to `6` (Saturday) | `1` |
| `locale` | `data-motownict--ux-datepicker--datepicker-locale-value` | a BCP 47 language tag | the `lang` of `<html>` |
| `placeholder` | `data-motownict--ux-datepicker--datepicker-placeholder-value` | text | `Choose a date` |
| `previousLabel` | `data-motownict--ux-datepicker--datepicker-previous-label-value` | text | `Previous month` |
| `nextLabel` | `data-motownict--ux-datepicker--datepicker-next-label-value` | text | `Next month` |

- **`min` and `max`.** `today` is the day the calendar is drawn, in the visitor's timezone. A Stimulus value wins
  over the native attribute; `none`, or any text that is not a date, lifts the limit the attribute sets. Days
  outside the limits are disabled, and the arrow to a month that lies wholly outside is disabled. A value the
  input already holds is shown even when it is outside the limits.
- **`weekStart`.** The weekday of the first column. It also decides where `Home` and `End` go.
- **`locale`.** Used for the button text, the month title, the weekday names and the accessible names of the days,
  through `Intl.DateTimeFormat`. A page whose language is plain `en`, or that names none, formats as `en-GB`
  (day before month). A tag that `Intl` rejects falls back to the browser's own locale.
- **`placeholder`.** Shown on the button while the input is empty; also the accessible name of the calendar when
  the input has no label.
- **`previousLabel` and `nextLabel`.** The only fixed English texts of the control besides the placeholder;
  translate all three on a page in another language.

## Markup and class names

For `<input type="date" name="arrival" value="2027-01-12" data-controller="motownict--ux-datepicker--datepicker">`
the connected markup is:

```html
<input type="hidden" name="arrival" value="2027-01-12" data-controller="…">
<div class="ux-datepicker">
    <button type="button" class="ux-datepicker__button" aria-haspopup="dialog" aria-expanded="false">
        <span class="ux-datepicker__value">Tue, 12 Jan 2027</span>
        <svg class="ux-datepicker__icon" aria-hidden="true">…</svg>
    </button>
    <div class="ux-datepicker__popover" role="dialog" aria-label="Choose a date" inert>
        <div class="ux-datepicker__header">
            <button type="button" class="ux-datepicker__nav ux-datepicker__nav--previous" aria-label="Previous month"></button>
            <div class="ux-datepicker__title" aria-live="polite">January 2027</div>
            <button type="button" class="ux-datepicker__nav ux-datepicker__nav--next" aria-label="Next month"></button>
        </div>
        <div class="ux-datepicker__grid" role="grid" aria-label="January 2027">
            <div class="ux-datepicker__weekdays" role="row">
                <div class="ux-datepicker__weekday" role="columnheader" aria-label="Monday">Mo</div>
                …
            </div>
            <div class="ux-datepicker__days" role="rowgroup">
                <div class="ux-datepicker__week" role="row">
                    <div class="ux-datepicker__cell" role="gridcell"></div>
                    …
                    <div class="ux-datepicker__cell" role="gridcell" aria-selected="false">
                        <button type="button" class="ux-datepicker__day" tabindex="-1" data-date="2027-01-01"
                            aria-label="Friday, 1 January 2027">1</button>
                    </div>
                    …
                </div>
                …
            </div>
        </div>
    </div>
</div>
```

| Class | Meaning |
|---|---|
| `ux-datepicker` | the added wrapper; carries the theme properties |
| `ux-datepicker--open` | the calendar is shown |
| `ux-datepicker--up` | the calendar opens above the button |
| `ux-datepicker__button` | the button that shows the chosen date |
| `ux-datepicker__value` | the text inside the button |
| `ux-datepicker__value--empty` | no date is chosen: the text is the placeholder |
| `ux-datepicker__icon` | the calendar icon |
| `ux-datepicker__popover` | the floating panel, the dialog |
| `ux-datepicker__header` | the row with the arrows and the month title |
| `ux-datepicker__title` | the month and year |
| `ux-datepicker__nav`, `ux-datepicker__nav--previous`, `ux-datepicker__nav--next` | the arrows |
| `ux-datepicker__grid` | the weekday row and the days |
| `ux-datepicker__weekdays`, `ux-datepicker__weekday` | the row of weekday names, one name |
| `ux-datepicker__days` | the weeks of the month |
| `ux-datepicker__days--swap` | set on a month change, to run the animation |
| `ux-datepicker__week` | one week |
| `ux-datepicker__cell` | one cell; empty before the first and after the last day of the month |
| `ux-datepicker__day` | one day button; `data-date` holds its date as `YYYY-MM-DD` |
| `ux-datepicker__day--today` | today |

The input is not moved into the wrapper. Stimulus disconnects and reconnects a controller element that is taken
out of the document and put back, so the wrapper is added beside it instead. Changing the input's `type` does not
reconnect it: Stimulus only compares the `data-controller` attribute again.

## The Twig component

Available as `<twig:Motownict:Datepicker>` when `symfony/ux-twig-component` is installed.

| Prop | Type | Default | |
|---|---|---|---|
| `name` | string | required | the name the value is submitted under |
| `value` | string or null | `null` | the chosen date as `YYYY-MM-DD` |
| `min` | string or null | `null` | `today` or a date; see [Options](#options) |
| `max` | string or null | `null` | `today` or a date |
| `label` | string or null | `null` | wraps the input in a `<label>` with this text |
| `placeholder` | string or null | `null` | text of the button while no date is chosen |
| `weekStart` | int or null | `null` | first day of the week, `0` to `6` |
| `locale` | string or null | `null` | locale of the dates |
| `previousLabel`, `nextLabel` | string or null | `null` | accessible names of the arrows |

A prop left `null` renders nothing and the controller's default applies. A `min` or `max` that is a date is
rendered twice: as the Stimulus value and as the native `min` or `max` attribute, so the limit also holds in a
browser without JavaScript. `today` is only a Stimulus value, because a native input does not understand it.

Every other attribute (`id`, `class`, `required`, `disabled`, `data-*`, …) is rendered on the `<input>`. A
`data-controller` passed this way is added to the date picker's own.

## Symfony forms

A `DateType` field rendered as a single text widget is a date input already; give it the controller:

```php
// src/Form/BookingType.php
$builder->add('arrival', DateType::class, [
    'widget' => 'single_text',
    'attr' => [
        'data-controller' => 'motownict--ux-datepicker--datepicker',
        'data-motownict--ux-datepicker--datepicker-min-value' => 'today',
    ],
]);
```

The label that `form_row()` renders points at the input by `id`; the controller reads it, names the button after
it and moves focus to the button when it is clicked.

## What the bundle registers

- With AssetMapper available: the path `assets/dist` under the namespace `@motownict/ux-datepicker`
  (`framework.asset_mapper.paths`), which is what lets StimulusBundle load `controller.js` and `style.css`.
- With TwigComponentBundle registered: the service `.motownict_ux_datepicker.twig_component.datepicker`, tagged as
  the component `Motownict:Datepicker` with the template `@MotownictUXDatepicker/components/Datepicker.html.twig`.
- Nothing else. The bundle has no configuration.

## Loading the controller lazily

The controller is loaded eagerly by default, so that the input is enhanced as soon as the page starts. To load it
only on pages that use it, change `fetch` in the application:

```json
// assets/controllers.json
{
    "controllers": {
        "@motownict/ux-datepicker": {
            "datepicker": {
                "enabled": true,
                "fetch": "lazy",
                "autoimport": {
                    "@motownict/ux-datepicker/dist/style.css": true
                }
            }
        }
    }
}
```

## Limits

- One date only: no range, no time, no typing a date by hand.
- A hidden input is not validated by the browser. `required` on the input is no longer enforced on the client once
  the controller has connected; validate on the server, as always, and in your own script where the page needs
  it.
- `form.reset()` does not bring back the input's first value: a hidden input keeps what was last written.
- The labels of the input are read when the controller connects. A label added later is not followed until the
  controller reconnects.
- The calendar is 300 pixels wide, or as wide as the button when that is wider. It is positioned from the left
  edge of the button and is not moved to stay inside a narrow viewport.
- Right-to-left pages are not mirrored.
- The dialog is not modal: `Tab` leaves it. See [Accessibility](../README.md#accessibility).
