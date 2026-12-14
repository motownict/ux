<?php

declare(strict_types=1);

namespace Motownict\UX\Disclosure\Twig;

/**
 * The "Motownict:Disclosure" Twig component: a container whose native details elements the Stimulus controller
 * opens and closes smoothly.
 *
 * Carries no AsTwigComponent attribute: a bundle registers its component explicitly, in config/twig_component.php.
 */
final class DisclosureComponent
{
    /**
     * Whether opening one item closes the others in the container.
     */
    public bool $exclusive = false;

    /**
     * A CSS selector the details elements must match to be enhanced; null for every details in the container.
     */
    public ?string $selector = null;

    /**
     * Whether an "open all / close all" button is rendered at the top of the container.
     */
    public bool $toggleAll = false;

    /**
     * Text of the button while at least one item is closed; null for the controller's own.
     */
    public ?string $openAllLabel = null;

    /**
     * Text of the button while every item is open; null for the controller's own.
     */
    public ?string $closeAllLabel = null;

    /**
     * Length of the opening and closing animation in milliseconds; null for the controller's own.
     */
    public ?int $duration = null;

    /**
     * CSS easing of the animation; null for the controller's own.
     */
    public ?string $easing = null;

    /**
     * The Stimulus values of the controller; StimulusBundle leaves out the ones that are null.
     *
     * @return array<string, string|int|bool|null>
     */
    public function getControllerValues(): array
    {
        return [
            'exclusive' => $this->exclusive ?: null,
            'selector' => $this->selector,
            'openAllLabel' => $this->openAllLabel,
            'closeAllLabel' => $this->closeAllLabel,
            'duration' => $this->duration,
            'easing' => $this->easing,
        ];
    }
}
