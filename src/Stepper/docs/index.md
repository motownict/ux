# Stepper documentation

Reference for `motownict/ux-stepper`: what the controller builds, how it steps and clamps a value, what the Twig
component accepts and how the package plugs into an application. The [README](../README.md) covers installation
and everyday use.

## Contents

- [How it works](#how-it-works)
- [The Stimulus controller](#the-stimulus-controller)
- [Stepping and clamping](#stepping-and-clamping)
- [Markup and class names](#markup-and-class-names)
- [The Twig component](#the-twig-component)
- [Symfony forms](#symfony-forms)
- [What the bundle registers](#what-the-bundle-registers)
- [Loading the controller lazily](#loading-the-controller-lazily)
- [Limits](#limits)

## How it works

The page is rendered with a native `<input type="number">`. When the controller connects it puts a decrease button
right before the input and an increase button right after it. The input is not moved, hidden or retyped: it is
still the field people type into, the one the browser validates and submits. Pressing a button sets the input's
`value` and dispatches bubbling `input` and `change` events on it, as a user edit does, so code that listens to the
input keeps working.

When the controller disconnects, the two buttons are removed and the input is exactly as it was, with the value it
has by then.

## The Stimulus controller

| | |
|---|---|
| Identifier | `motownict--ux-stepper--stepper` |
| Twig | `stimulus_controller('@motownict/ux-stepper/stepper')` |
| Controller element | the `<input type="number">` itself |
| Values | `decreaseLabel`, `increaseLabel`; both optional |
| Targets, actions | none |

The identifier is the one StimulusBundle derives from the package and controller names; it is deliberately not
shortened, so it cannot collide with an application's own controller.

The controller reads `min`, `max`, `step`, `disabled` and `readonly` on the input, and its `value`. It watches
every attribute of the input, so a change to any of them, or to a Stimulus value, is followed without
reconnecting. It listens to `input` on the input, so a typed value, a step with the arrow keys or an `input` event
dispatched by other code redraws the buttons. A value set from a script without any event is not seen until the
next one.

## Stepping and clamping

| Attribute | Read as | When absent or unusable |
|---|---|---|
| `min` | the lowest value | `0` |
| `max` | the highest value | no limit |
| `step` | a positive whole number | `1`; also for `any`, `0`, negative and fractional steps |

- A button moves to the next value on the grid `min`, `min + step`, `min + 2 × step`, …, up or down, as the
  browser's own `stepUp()` and `stepDown()` do. With `min="1" step="2"`, increasing from `4` gives `5`, decreasing
  gives `3`.
- It never goes below `min`, and never above the highest grid value that is not above `max` (`9` for `min="1"
  max="10" step="2"`).
- On an empty input either button sets `min`.
- The decrease button is disabled at `min` or below, the increase button at that highest grid value or above. On
  an empty input both are enabled.
- A value typed outside the limits is set to the nearest limit when the browser fires `change`, that is when the
  field is left or `Enter` is pressed. The controller sets it before `change` reaches the input's ancestors, so a
  listener on the form already reads the clamped value. A typed value inside the limits but off the grid is left
  for the browser's own validation (`stepMismatch`), and an empty value is left empty for `required`.
- Holding a button with the primary pointer button steps once at once, then again every 80 ms after 400 ms, until
  the pointer is released, leaves the button, the press is cancelled or the limit is reached. A click from the
  keyboard or an assistive technology steps once.

## Markup and class names

For `<input type="number" name="adults" id="adults" value="2" min="1" data-controller="motownict--ux-stepper--stepper">`
the connected markup is:

```html
<button type="button" class="ux-stepper__button ux-stepper__button--decrease" tabindex="-1"
    aria-label="Decrease Adults" aria-controls="adults">
    <span class="ux-stepper__glyph" aria-hidden="true">−</span>
</button><input type="number" name="adults" id="adults" value="2" min="1" class="ux-stepper__input"
    data-controller="…"><button type="button" class="ux-stepper__button ux-stepper__button--increase"
    tabindex="-1" aria-label="Increase Adults" aria-controls="adults">
    <span class="ux-stepper__glyph" aria-hidden="true">+</span>
</button>
```

| Class | Meaning |
|---|---|
| `ux-stepper` | optional frame around the input, rendered by the Twig component; keeps the three parts on one line |
| `ux-stepper__input` | the enhanced input; it draws the field: border, background, focus ring |
| `ux-stepper__button` | either button |
| `ux-stepper__button--decrease`, `ux-stepper__button--increase` | the button before and the button after the input |
| `ux-stepper__glyph` | the − or + sign inside a button |

The buttons are siblings of the input, not a wrapper around it: Stimulus disconnects and reconnects a controller
element that is taken out of the document and put back. Each button is pulled over one end of the input by a
negative margin as wide as itself, into the padding the input keeps free, so the input stays the visible field and
can be clicked and typed into between them.

That layout needs the three elements on one line. Inline content, a block and a flex row give it; a grid, or a
flex column, would put each in a cell or a row of its own. Put the input inside an element of its own there, such
as `<span class="ux-stepper">`, the frame the Twig component renders.

## The Twig component

Available as `<twig:Motownict:Stepper>` when `symfony/ux-twig-component` is installed.

| Prop | Type | Default | |
|---|---|---|---|
| `name` | string | required | the name the value is submitted under |
| `value` | int or null | `null` | the count when the page loads; empty without it |
| `min` | int or null | `null` | the `min` attribute; the controller stops at `0` without it |
| `max` | int or null | `null` | the `max` attribute |
| `step` | int or null | `null` | the `step` attribute |
| `label` | string or null | `null` | a `<label>` before the input, pointing at it with `for` |
| `id` | string or null | `null` | the input's `id`; with a label and no `id`, `ux-stepper-` followed by the name |
| `decreaseLabel`, `increaseLabel` | string or null | `null` | the words of the buttons' names |

A prop left `null` renders nothing and the controller's default applies. The input is rendered with
`inputmode="numeric"`, so phones show a keypad of digits; pass another `inputmode` to change it. The label does not
wrap the input, so the buttons the controller adds are not inside it; a derived `id` turns `order[quantity]` into
`ux-stepper-order-quantity`. Give the `id` yourself when the same name appears twice on a page.

Every other attribute (`class`, `required`, `disabled`, `readonly`, `data-*`, …) is rendered on the `<input>`. A
`data-controller` passed this way is added to the stepper's own.

## Symfony forms

An `IntegerType` field is a number input already; give it the controller:

```php
// src/Form/BookingType.php
$builder->add('adults', IntegerType::class, [
    'attr' => [
        'min' => 1,
        'max' => 12,
        'data-controller' => 'motownict--ux-stepper--stepper',
    ],
]);
```

The label that `form_row()` renders points at the input by `id`, so the buttons are named after it. A theme that
puts the input inside a flex column or a grid needs the frame described in
[Markup and class names](#markup-and-class-names).

## What the bundle registers

- With AssetMapper available: the path `assets/dist` under the namespace `@motownict/ux-stepper`
  (`framework.asset_mapper.paths`), which is what lets StimulusBundle load `controller.js` and `style.css`.
- With TwigComponentBundle registered: the service `.motownict_ux_stepper.twig_component.stepper`, tagged as the
  component `Motownict:Stepper` with the template `@MotownictUXStepper/components/Stepper.html.twig`.
- Nothing else. The bundle has no configuration.

## Loading the controller lazily

The controller is loaded eagerly by default, so that the input is enhanced as soon as the page starts. To load it
only on pages that use it, change `fetch` in the application:

```json
// assets/controllers.json
{
    "controllers": {
        "@motownict/ux-stepper": {
            "stepper": {
                "enabled": true,
                "fetch": "lazy",
                "autoimport": {
                    "@motownict/ux-stepper/dist/style.css": true
                }
            }
        }
    }
}
```

## Limits

- Whole numbers only: a fractional `step` is read as `1`, and decimals are not formatted.
- Without a `min` attribute the controller stops at `0`, while the browser's own arrow keys and validation allow
  negative numbers. Set `min` when negative counts are meant, or whenever the server checks a lower limit.
- The labels of the input are read when the controller connects. A label added or changed later is not followed
  until the controller reconnects.
- A value set from a script without an `input` or `change` event does not redraw the buttons until the next event
  or attribute change.
- `PageUp` and `PageDown` do not step by a larger amount, and no live region announces the value; see
  [Accessibility](../README.md#accessibility).
- Right-to-left pages are not mirrored: the decrease button stays on the left.
