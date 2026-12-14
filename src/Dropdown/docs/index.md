# Dropdown documentation

Reference for `motownict/ux-dropdown`: what the controller builds, what the Twig component accepts and how the
package plugs into an application. The [README](../README.md) covers installation and everyday use.

## Contents

- [How it works](#how-it-works)
- [The Stimulus controller](#the-stimulus-controller)
- [Markup and class names](#markup-and-class-names)
- [The Twig component](#the-twig-component)
- [Symfony forms](#symfony-forms)
- [What the bundle registers](#what-the-bundle-registers)
- [Loading the controller lazily](#loading-the-controller-lazily)
- [Limits](#limits)

## How it works

The page is rendered with a native `<select>`. When the controller connects it adds a button and a popover listbox
right after the select and hides the select visually. The select stays in the form: it is still what the browser
submits and validates. Choosing an option sets the select's `selectedIndex` and dispatches a bubbling `change` event
on it, so code that listens to the select keeps working. A `change` dispatched on the select by other code redraws
the button.

When the controller disconnects, the added elements are removed and the select is a plain select again.

## The Stimulus controller

| | |
|---|---|
| Identifier | `motownict--ux-dropdown--dropdown` |
| Twig | `stimulus_controller('@motownict/ux-dropdown/dropdown')` |
| Controller element | the `<select>` itself |
| Targets, values, actions | none required |

The identifier is the one StimulusBundle derives from the package and controller names; it is deliberately not
shortened, so it cannot collide with an application's own controller.

The controller reads `disabled` on the select (the button is disabled with it, also when the attribute changes
later) and `disabled` on each option (shown, but not selectable by pointer, keyboard or type-ahead).

## Markup and class names

For `<select name="size" data-controller="motownict--ux-dropdown--dropdown">` the connected markup is:

```html
<select name="size" class="ux-dropdown__native" tabindex="-1" data-controller="…">…</select>
<div class="ux-dropdown">
    <button type="button" class="ux-dropdown__button" aria-haspopup="listbox" aria-expanded="false">
        <span class="ux-dropdown__value">Medium</span>
        <i class="ux-dropdown__caret"></i>
    </button>
    <div class="ux-dropdown__popover">
        <div class="ux-dropdown__list" role="listbox">
            <div class="ux-dropdown__option" role="option" aria-selected="false">Small</div>
            <div class="ux-dropdown__option" role="option" aria-selected="true">Medium</div>
        </div>
    </div>
</div>
```

| Class | Meaning |
|---|---|
| `ux-dropdown` | the added wrapper; carries the theme properties |
| `ux-dropdown--open` | the popover is shown |
| `ux-dropdown--up` | the popover opens above the button |
| `ux-dropdown__native` | the hidden native select |
| `ux-dropdown__button` | the button that shows the selected option |
| `ux-dropdown__value` | the text inside the button |
| `ux-dropdown__value--empty` | the selected option has an empty value (a placeholder) |
| `ux-dropdown__caret` | the arrow |
| `ux-dropdown__popover` | the floating panel |
| `ux-dropdown__list` | the listbox |
| `ux-dropdown__option` | one option |
| `ux-dropdown__option--active` | the option marked by keyboard or pointer |

The select is not moved into the wrapper. Stimulus disconnects and reconnects a controller element that is taken out
of the document and put back, so the wrapper is added beside it instead.

## The Twig component

Available as `<twig:Motownict:Dropdown>` when `symfony/ux-twig-component` is installed.

| Prop | Type | Default | |
|---|---|---|---|
| `name` | string | required | the name the value is submitted under |
| `choices` | array | `{}` | option labels by submitted value |
| `value` | string, int or null | `null` | the selected choice |
| `label` | string or null | `null` | wraps the select in a `<label>` with this text |
| `placeholder` | string or null | `null` | an empty first option, selected while `value` is null |

Every other attribute (`id`, `class`, `required`, `disabled`, `data-*`, …) is rendered on the `<select>`. A
`data-controller` passed this way is added to the dropdown's own.

Numeric choice keys match a value of either type: `value="2"` and `:value="2"` select the same choice.

## Symfony forms

A `ChoiceType` field is a select already; give it the controller:

```php
// src/Form/OrderType.php
$builder->add('size', ChoiceType::class, [
    'choices' => ['Small' => 's', 'Medium' => 'm', 'Large' => 'l'],
    'attr' => ['data-controller' => 'motownict--ux-dropdown--dropdown'],
]);
```

## What the bundle registers

- With AssetMapper available: the path `assets/dist` under the namespace `@motownict/ux-dropdown`
  (`framework.asset_mapper.paths`), which is what lets StimulusBundle load `controller.js` and `style.css`.
- With TwigComponentBundle registered: the service `.motownict_ux_dropdown.twig_component.dropdown`, tagged as the
  component `Motownict:Dropdown` with the template `@MotownictUXDropdown/components/Dropdown.html.twig`.
- Nothing else. The bundle has no configuration.

## Loading the controller lazily

The controller is loaded eagerly by default, so that the select is enhanced as soon as the page starts. To load it
only on pages that use it, change `fetch` in the application:

```json
// assets/controllers.json
{
    "controllers": {
        "@motownict/ux-dropdown": {
            "dropdown": {
                "enabled": true,
                "fetch": "lazy",
                "autoimport": {
                    "@motownict/ux-dropdown/dist/style.css": true
                }
            }
        }
    }
}
```

## Limits

- Single selection only: a `<select multiple>` is not supported.
- Options are read when the controller connects. After adding or removing `<option>` elements, reconnect the
  controller (re-render the select, or remove and restore its `data-controller` attribute).
- `<optgroup>` labels are not shown; the options of all groups are listed flat.
- The button's accessible name is the selected option's text. See
  [Accessibility](../README.md#accessibility) for what that means for labels.
