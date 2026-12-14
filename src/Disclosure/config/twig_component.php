<?php

declare(strict_types=1);

namespace Symfony\Component\DependencyInjection\Loader\Configurator;

use Motownict\UX\Disclosure\Twig\DisclosureComponent;
use Motownict\UX\Disclosure\Twig\DisclosureItemComponent;

/*
 * Loaded only when TwigComponentBundle is registered (see MotownictUXDisclosureBundle::loadExtension()).
 *
 * https://symfony.com/doc/current/bundles/best_practices.html#services: explicit definition, id prefixed with
 * the bundle alias, dot-prefixed because applications use the components through Twig, never the services.
 *
 * Patterned on symfony/ux-icons config/twig_component.php. Two tag attributes replace what the AsTwigComponent
 * attribute would have supplied through autoconfiguration:
 *  - "template": without it symfony/ux-twig-component src/DependencyInjection/Compiler/TwigComponentPass.php
 *    derives "components/Motownict/Disclosure.html.twig" (and ".../Disclosure/Item.html.twig"), looked up in
 *    the application's own templates;
 *  - "expose_public_props": src/ComponentMetadata.php defaults it to false, and the template then only
 *    receives the props the caller passed, not the component's defaults.
 */
return static function (ContainerConfigurator $container): void {
    $container->services()
        ->set('.motownict_ux_disclosure.twig_component.disclosure', DisclosureComponent::class)
            ->tag('twig.component', [
                'key' => 'Motownict:Disclosure',
                'template' => '@MotownictUXDisclosure/components/Disclosure.html.twig',
                'expose_public_props' => true,
            ])
        ->set('.motownict_ux_disclosure.twig_component.disclosure_item', DisclosureItemComponent::class)
            ->tag('twig.component', [
                'key' => 'Motownict:Disclosure:Item',
                'template' => '@MotownictUXDisclosure/components/Disclosure/Item.html.twig',
                'expose_public_props' => true,
            ])
    ;
};
