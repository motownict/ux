<?php

declare(strict_types=1);

namespace Motownict\UX\Disclosure;

use Symfony\Component\AssetMapper\AssetMapperInterface;
use Symfony\Component\DependencyInjection\ContainerBuilder;
use Symfony\Component\DependencyInjection\Loader\Configurator\ContainerConfigurator;
use Symfony\Component\HttpKernel\Bundle\AbstractBundle;

/**
 * Registers the disclosure's Stimulus controller, stylesheet and Twig components.
 *
 * Configuration is loaded in the bundle class, as recommended for new bundles:
 * https://symfony.com/doc/current/bundles/extension.html#loading-services-directly-in-your-bundle-class
 * https://symfony.com/doc/current/frontend/create_ux_bundle.html
 *
 * Patterned on symfony/ux-live-component src/DependencyInjection/LiveComponentExtension.php (the AssetMapper
 * path and its guard) and symfony/ux-icons src/DependencyInjection/UXIconsExtension.php (the Twig component
 * loaded only next to TwigComponentBundle).
 */
final class MotownictUXDisclosureBundle extends AbstractBundle
{
    /**
     * The namespace AssetMapper serves assets/dist under; equal to the npm name in assets/package.json, so
     * that the "autoimport" path "@motownict/ux-disclosure/dist/style.css" resolves inside the package.
     */
    public const string ASSET_NAMESPACE = '@motownict/ux-disclosure';

    public function prependExtension(ContainerConfigurator $container, ContainerBuilder $builder): void
    {
        if (!$this->isAssetMapperAvailable($builder)) {
            return;
        }

        // StimulusBundle only accepts a controller file that AssetMapper knows.
        $builder->prependExtensionConfig('framework', [
            'asset_mapper' => [
                'paths' => [
                    $this->getPath().'/assets/dist' => self::ASSET_NAMESPACE,
                ],
            ],
        ]);
    }

    /**
     * @param array<array-key, mixed> $config
     */
    public function loadExtension(array $config, ContainerConfigurator $container, ContainerBuilder $builder): void
    {
        $bundles = $builder->getParameter('kernel.bundles');

        if (\is_array($bundles) && isset($bundles['TwigComponentBundle'])) {
            $container->import('../config/twig_component.php');
        }
    }

    private function isAssetMapperAvailable(ContainerBuilder $builder): bool
    {
        if (!interface_exists(AssetMapperInterface::class)) {
            return false;
        }

        $bundlesMetadata = $builder->getParameter('kernel.bundles_metadata');
        if (!\is_array($bundlesMetadata)) {
            return false;
        }

        $frameworkBundle = $bundlesMetadata['FrameworkBundle'] ?? null;
        if (!\is_array($frameworkBundle) || !\is_string($frameworkBundle['path'] ?? null)) {
            return false;
        }

        // Up to Symfony 8.1 FrameworkBundle carries the AssetMapper configuration; later a bundle of its own does.
        return isset($bundlesMetadata['AssetMapperBundle'])
            || is_file($frameworkBundle['path'].'/Resources/config/asset_mapper.php');
    }
}
