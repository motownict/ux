<?php

declare(strict_types=1);

namespace Motownict\UX\Dropdown\Twig;

/**
 * The "Motownict:Dropdown" Twig component: a native select, enhanced by the Stimulus controller.
 *
 * Carries no AsTwigComponent attribute: a bundle registers its component explicitly, in config/twig_component.php.
 */
final class DropdownComponent
{
    /**
     * The name the value is submitted under.
     */
    public string $name;

    /**
     * Option labels by submitted value.
     *
     * @var array<array-key, string>
     */
    public array $choices = [];

    /**
     * The submitted value of the selected choice, or null when none is.
     */
    public string|int|null $value = null;

    /**
     * Text of the label wrapped around the select; no label element is rendered without it.
     */
    public ?string $label = null;

    /**
     * Text of an empty first option, shown until a choice is made.
     */
    public ?string $placeholder = null;

    /**
     * Whether a choice is the selected one. PHP turns numeric array keys into integers, so "2" and 2 are the same choice.
     */
    public function isSelected(string|int $choice): bool
    {
        return null !== $this->value && (string) $choice === (string) $this->value;
    }
}
