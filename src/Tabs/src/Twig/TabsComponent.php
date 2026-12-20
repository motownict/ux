<?php

declare(strict_types=1);

namespace Motownict\UX\Tabs\Twig;

/**
 * The "Motownict:Tabs" Twig component: a container whose tabs and panels the Stimulus controller turns into a tab
 * set.
 *
 * Carries no AsTwigComponent attribute: a bundle registers its component explicitly, in config/twig_component.php.
 */
final class TabsComponent
{
    /**
     * Position of the tab shown first, counted from 0, when no tab is marked selected; null for the first.
     */
    public ?int $index = null;

    /**
     * "automatic" (the arrow keys select) or "manual" (the arrow keys move focus, Enter or Space selects); null for
     * the controller's own, automatic.
     */
    public ?string $activation = null;

    /**
     * "horizontal" or "vertical", which decides the arrow keys; null for the controller's own, horizontal.
     */
    public ?string $orientation = null;

    /**
     * Whether the URL hash selects the tab whose panel it names, and selecting a tab rewrites the hash.
     */
    public bool $hash = false;

    /**
     * The accessible name of the tab list; null for none.
     */
    public ?string $label = null;

    /**
     * The Stimulus values of the controller; StimulusBundle leaves out the ones that are null.
     *
     * @return array<string, string|int|bool|null>
     */
    public function getControllerValues(): array
    {
        return [
            'index' => $this->index,
            'activation' => $this->activation,
            'orientation' => $this->orientation,
            'hash' => $this->hash ?: null,
            'label' => $this->label,
        ];
    }
}
