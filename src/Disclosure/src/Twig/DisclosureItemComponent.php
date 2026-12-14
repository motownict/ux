<?php

declare(strict_types=1);

namespace Motownict\UX\Disclosure\Twig;

/**
 * The "Motownict:Disclosure:Item" Twig component: one native details element, its summary and its content.
 *
 * Carries no AsTwigComponent attribute: a bundle registers its component explicitly, in config/twig_component.php.
 */
final class DisclosureItemComponent
{
    /**
     * The text of the summary, the line that opens and closes the item.
     */
    public string $summary;

    /**
     * Whether the item is open when the page loads.
     */
    public bool $open = false;

    /**
     * The native exclusive group: of the details sharing a name only one is open, also without JavaScript.
     */
    public ?string $name = null;
}
