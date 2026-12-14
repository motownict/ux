<?php

declare(strict_types=1);

namespace Motownict\UX\Viewer\Twig;

/**
 * The "Motownict:Viewer" Twig component: a gallery wrapper whose images open in the photo viewer.
 *
 * Carries no AsTwigComponent attribute: a bundle registers its component explicitly, in config/twig_component.php.
 */
final class ViewerComponent
{
    /**
     * Text of the button that opens the first photograph, followed by the count; no button is added without it.
     */
    public ?string $label = null;

    /**
     * Start of the accessible name of each photograph, followed by its alt text; null for the controller's own.
     */
    public ?string $openLabel = null;

    /**
     * Accessible name of the viewer dialog; null for the controller's own.
     */
    public ?string $dialogLabel = null;

    /**
     * Accessible name of the close button; null for the controller's own.
     */
    public ?string $closeLabel = null;

    /**
     * Accessible name of the button to the previous photograph; null for the controller's own.
     */
    public ?string $previousLabel = null;

    /**
     * Accessible name of the button to the next photograph; null for the controller's own.
     */
    public ?string $nextLabel = null;

    /**
     * The Stimulus values of the controller; StimulusBundle leaves out the ones that are null.
     *
     * @return array<string, string|null>
     */
    public function getControllerValues(): array
    {
        return [
            'label' => $this->label,
            'openLabel' => $this->openLabel,
            'dialogLabel' => $this->dialogLabel,
            'closeLabel' => $this->closeLabel,
            'previousLabel' => $this->previousLabel,
            'nextLabel' => $this->nextLabel,
        ];
    }
}
