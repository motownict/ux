<?php

declare(strict_types=1);

namespace Motownict\UX\Sort\Twig;

/**
 * The "Motownict:Sort" Twig component: a labelled group of toggle buttons that sort a list already on the page.
 *
 * Carries no AsTwigComponent attribute: a bundle registers its component explicitly, in config/twig_component.php.
 */
final class SortComponent
{
    /**
     * Button labels by order: a sort key, with a leading "-" for descending, or "" for the order the server rendered.
     *
     * @var array<array-key, string>
     */
    public array $options = [];

    /**
     * A CSS selector of the list whose children are sorted, such as "#results".
     */
    public string $for;

    /**
     * Name of the group, shown before the buttons; nothing is shown and the group is unnamed when null.
     */
    public ?string $label = 'Sort';

    /**
     * The order the list is in when the page loads; null for the server's own, the "" option.
     */
    public string|int|null $value = null;

    /**
     * Whether the choice is remembered in sessionStorage for the rest of the visit.
     */
    public bool $persist = false;

    /**
     * Name of a query parameter the choice is also written to and read from; null to leave the address alone.
     */
    public ?string $param = null;

    /**
     * Text announced after sorting, "{label}" standing for the chosen button's text; null for the controller's own.
     */
    public ?string $announcement = null;

    /**
     * Length of the reordering animation in milliseconds; null for the controller's own.
     */
    public ?int $duration = null;

    /**
     * CSS easing of the animation; null for the controller's own.
     */
    public ?string $easing = null;

    /**
     * Whether an option is the active one. PHP turns numeric array keys into integers, so "2" and 2 are the same.
     */
    public function isPressed(string|int $option): bool
    {
        return (string) $option === (string) ($this->value ?? '');
    }

    /**
     * The Stimulus values of the controller; StimulusBundle leaves out the ones that are null.
     *
     * @return array<string, string|int|bool|null>
     */
    public function getControllerValues(): array
    {
        return [
            'for' => $this->for,
            'persist' => $this->persist ?: null,
            'param' => $this->param,
            'announcement' => $this->announcement,
            'duration' => $this->duration,
            'easing' => $this->easing,
        ];
    }
}
