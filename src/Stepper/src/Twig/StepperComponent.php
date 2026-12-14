<?php

declare(strict_types=1);

namespace Motownict\UX\Stepper\Twig;

/**
 * The "Motownict:Stepper" Twig component: a native number input, enhanced by the Stimulus controller.
 *
 * Carries no AsTwigComponent attribute: a bundle registers its component explicitly, in config/twig_component.php.
 */
final class StepperComponent
{
    /**
     * The name the value is submitted under.
     */
    public string $name;

    /**
     * The count shown when the page loads, or null for an empty field.
     */
    public ?int $value = null;

    /**
     * The lowest count; null leaves the attribute out, and the controller then stops at 0.
     */
    public ?int $min = null;

    /**
     * The highest count; null for no limit.
     */
    public ?int $max = null;

    /**
     * How much one press of a button changes the count; null for 1.
     */
    public ?int $step = null;

    /**
     * Text of the label rendered before the input; no label element is rendered without it.
     */
    public ?string $label = null;

    /**
     * The id of the input; null derives one from the name when there is a label to point at it.
     */
    public ?string $id = null;

    /**
     * The word that names the decrease button, followed by the label; null for the controller's own.
     */
    public ?string $decreaseLabel = null;

    /**
     * The word that names the increase button, followed by the label; null for the controller's own.
     */
    public ?string $increaseLabel = null;

    /**
     * The id rendered on the input and in the label's "for", or null when neither needs one.
     */
    public function getInputId(): ?string
    {
        if (null !== $this->id || null === $this->label) {
            return $this->id;
        }

        return 'ux-stepper-'.trim((string) preg_replace('/[^A-Za-z0-9_-]+/', '-', $this->name), '-');
    }

    /**
     * The Stimulus values of the controller; StimulusBundle leaves out the ones that are null.
     *
     * @return array<string, string|null>
     */
    public function getControllerValues(): array
    {
        return [
            'decreaseLabel' => $this->decreaseLabel,
            'increaseLabel' => $this->increaseLabel,
        ];
    }
}
