<?php

declare(strict_types=1);

namespace Motownict\UX\Scrollspy\Twig;

/**
 * The "Motownict:Scrollspy" Twig component: the section bar of a long page, a nav of links to the page's sections
 * that the Stimulus controller keeps marked and folds on a phone.
 *
 * Carries no AsTwigComponent attribute: a bundle registers its component explicitly, in config/twig_component.php.
 */
final class ScrollspyComponent
{
    /**
     * Link texts by the id of the section each link jumps to, in page order.
     *
     * @var array<array-key, string>
     */
    public array $sections = [];

    /**
     * The name of the bar, for assistive technology and in front of the current section on a phone; null for the
     * controller's own.
     */
    public ?string $label = null;

    /**
     * The widest viewport, in CSS pixels, at which the bar folds into one line; null for the controller's own.
     */
    public ?int $breakpoint = null;

    /**
     * How far below the bar, in CSS pixels, a section's top must come to make it the current one; null for the
     * controller's own.
     */
    public ?int $lead = null;

    /**
     * The Stimulus values of the controller; StimulusBundle leaves out the ones that are null.
     *
     * @return array<string, string|int|null>
     */
    public function getControllerValues(): array
    {
        return [
            'label' => $this->label,
            'breakpoint' => $this->breakpoint,
            'lead' => $this->lead,
        ];
    }
}
