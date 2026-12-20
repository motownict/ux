<?php

declare(strict_types=1);

namespace Motownict\UX\Tabs\Twig;

/**
 * The "Motownict:Tabs:Tab" Twig component: one label, rendered as a heading the controller turns into a tab, and
 * the panel under it.
 *
 * Carries no AsTwigComponent attribute: a bundle registers its component explicitly, in config/twig_component.php.
 */
final class TabComponent
{
    /**
     * The text of the tab, and of the heading above the panel without JavaScript.
     */
    public string $label;

    /**
     * Whether this tab is the one shown when the page loads.
     */
    public bool $selected = false;

    /**
     * The level of the heading the label is rendered as, 1 to 6.
     */
    public int $level = 3;

    /**
     * The heading element's name, "h1" to "h6".
     */
    public function getHeading(): string
    {
        if ($this->level < 1 || $this->level > 6) {
            throw new \InvalidArgumentException(\sprintf('The heading level of a tab must be between 1 and 6, %d given.', $this->level));
        }

        return 'h'.$this->level;
    }
}
