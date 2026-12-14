<?php

declare(strict_types=1);

namespace Symfony\Component\DependencyInjection\Loader\Configurator;

use Motownict\UX\Datepicker\Twig\DatepickerComponent;

/*
 * Loaded only when TwigComponentBundle is registered (see MotownictUXDatepickerBundle::loadExtension()).
 *
 * https://symfony.com/doc/current/bundles/best_practices.html#services: explicit definition, id prefixed with
 * the bundle alias, dot-prefixed because applications use the component through Twig, never the service.
 *
 * Patterned on symfony/ux-icons config/twig_component.php. Two tag attributes replace what the AsTwigComponent
 * attribute would have supplied through autoconfiguration:
 *  - "template": without it symfony/ux-twig-component src/DependencyInjection/Compiler/TwigComponentPass.php
 *    derives "components/Motownict/Datepicker.html.twig", looked up in the application's own templates;
 *  - "expose_public_props": src/ComponentMetadata.php defaults it to false, and the template then only
 *    receives the props the caller passed, not the component's defaults.
 */
return static function (ContainerConfigurator $container): void {
    $container->services()
        ->set('.motownict_ux_datepicker.twig_component.datepicker', DatepickerComponent::class)
            ->tag('twig.component', [
                'key' => 'Motownict:Datepicker',
                'template' => '@MotownictUXDatepicker/components/Datepicker.html.twig',
                'expose_public_props' => true,
            ])
    ;
};
