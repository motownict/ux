<?php

declare(strict_types=1);

namespace Symfony\Component\DependencyInjection\Loader\Configurator;

use Motownict\UX\Tabs\Twig\TabComponent;
use Motownict\UX\Tabs\Twig\TabsComponent;

/*
 * Loaded only when TwigComponentBundle is registered (see MotownictUXTabsBundle::loadExtension()).
 *
 * https://symfony.com/doc/current/bundles/best_practices.html#services: explicit definition, id prefixed with
 * the bundle alias, dot-prefixed because applications use the components through Twig, never the services.
 *
 * Patterned on symfony/ux-icons config/twig_component.php. Two tag attributes replace what the AsTwigComponent
 * attribute would have supplied through autoconfiguration:
 *  - "template": without it symfony/ux-twig-component src/DependencyInjection/Compiler/TwigComponentPass.php
 *    derives "components/Motownict/Tabs.html.twig" (and ".../Tabs/Tab.html.twig"), looked up in the application's
 *    own templates;
 *  - "expose_public_props": src/ComponentMetadata.php defaults it to false, and the template then only receives
 *    the props the caller passed, not the component's defaults.
 */
return static function (ContainerConfigurator $container): void {
    $container->services()
        ->set('.motownict_ux_tabs.twig_component.tabs', TabsComponent::class)
            ->tag('twig.component', [
                'key' => 'Motownict:Tabs',
                'template' => '@MotownictUXTabs/components/Tabs.html.twig',
                'expose_public_props' => true,
            ])
        ->set('.motownict_ux_tabs.twig_component.tab', TabComponent::class)
            ->tag('twig.component', [
                'key' => 'Motownict:Tabs:Tab',
                'template' => '@MotownictUXTabs/components/Tabs/Tab.html.twig',
                'expose_public_props' => true,
            ])
    ;
};
