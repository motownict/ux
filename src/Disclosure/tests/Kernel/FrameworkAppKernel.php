<?php

declare(strict_types=1);

namespace Motownict\UX\Disclosure\Tests\Kernel;

use Motownict\UX\Disclosure\MotownictUXDisclosureBundle;
use Symfony\Bundle\FrameworkBundle\FrameworkBundle;
use Symfony\Bundle\TwigBundle\TwigBundle;
use Symfony\Component\Config\Loader\LoaderInterface;
use Symfony\Component\DependencyInjection\ContainerBuilder;
use Symfony\Component\HttpKernel\Kernel;
use Symfony\UX\StimulusBundle\StimulusBundle;

/**
 * The smallest application the bundle supports: no TwigComponentBundle, AssetMapper switched off.
 */
final class FrameworkAppKernel extends Kernel
{
    use AppKernelTrait;

    public function registerBundles(): iterable
    {
        return [new FrameworkBundle(), new TwigBundle(), new StimulusBundle(), new MotownictUXDisclosureBundle()];
    }

    public function registerContainerConfiguration(LoaderInterface $loader): void
    {
        $loader->load(function (ContainerBuilder $container): void {
            $this->loadFrameworkConfig($container, assetMapper: false);
        });
    }
}
