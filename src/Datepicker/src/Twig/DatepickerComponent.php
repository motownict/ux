<?php

declare(strict_types=1);

namespace Motownict\UX\Datepicker\Twig;

/**
 * The "Motownict:Datepicker" Twig component: a native date input, enhanced by the Stimulus controller.
 *
 * Carries no AsTwigComponent attribute: a bundle registers its component explicitly, in config/twig_component.php.
 */
final class DatepickerComponent
{
    /**
     * The name the value is submitted under.
     */
    public string $name;

    /**
     * The chosen date as YYYY-MM-DD, or null when none is.
     */
    public ?string $value = null;

    /**
     * The earliest date that can be chosen: "today" or a date as YYYY-MM-DD; null for no limit.
     */
    public ?string $min = null;

    /**
     * The latest date that can be chosen: "today" or a date as YYYY-MM-DD; null for no limit.
     */
    public ?string $max = null;

    /**
     * Text of the label wrapped around the input; no label element is rendered without it.
     */
    public ?string $label = null;

    /**
     * Text shown on the button until a date is chosen; null for the controller's own.
     */
    public ?string $placeholder = null;

    /**
     * The first day of the week, 0 (Sunday) to 6 (Saturday); null for the controller's default, Monday.
     */
    public ?int $weekStart = null;

    /**
     * The BCP 47 locale dates are formatted in; null for the language of the page.
     */
    public ?string $locale = null;

    /**
     * Accessible name of the arrow to the previous month; null for the controller's own.
     */
    public ?string $previousLabel = null;

    /**
     * Accessible name of the arrow to the next month; null for the controller's own.
     */
    public ?string $nextLabel = null;

    /**
     * The Stimulus values of the controller; StimulusBundle leaves out the ones that are null.
     *
     * @return array<string, string|int|null>
     */
    public function getControllerValues(): array
    {
        return [
            'min' => $this->min,
            'max' => $this->max,
            'weekStart' => $this->weekStart,
            'locale' => $this->locale,
            'placeholder' => $this->placeholder,
            'previousLabel' => $this->previousLabel,
            'nextLabel' => $this->nextLabel,
        ];
    }

    /**
     * Whether a limit is a date a native input accepts in its min and max attributes; "today" is not.
     */
    public function isDate(?string $limit): bool
    {
        return null !== $limit && 1 === preg_match('/^\d{4}-\d{2}-\d{2}$/', $limit);
    }
}
