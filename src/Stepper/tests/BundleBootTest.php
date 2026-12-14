<?php

declare(strict_types=1);

namespace Motownict\UX\Stepper\Tests;

use Motownict\UX\Stepper\MotownictUXStepperBundle;
use Motownict\UX\Stepper\Tests\Kernel\FrameworkAppKernel;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;

final class BundleBootTest extends KernelTestCase
{
    protected static function getKernelClass(): string
    {
        return FrameworkAppKernel::class;
    }

    public function testItBootsWithoutTwigComponentAndWithoutAssetMapper(): void
    {
        $kernel = self::bootKernel();
        $container = self::getContainer();

        self::assertInstanceOf(MotownictUXStepperBundle::class, $kernel->getBundle('MotownictUXStepperBundle'));
        self::assertFalse($container->has('asset_mapper'));
        self::assertFalse($container->has('ux.twig_component.component_factory'));
        self::assertFalse($container->has('.motownict_ux_stepper.twig_component.stepper'));
    }

    public function testEachCheckoutKeepsItsOwnTestCache(): void
    {
        $kernel = new FrameworkAppKernel('test', true);

        self::assertStringContainsString(substr(hash('xxh3', \dirname(__DIR__)), 0, 12), $kernel->getCacheDir());
    }

    public function testTheBundleIsNamedAfterItsPackage(): void
    {
        $bundle = new MotownictUXStepperBundle();

        self::assertSame('motownict_ux_stepper', $bundle->getContainerExtension()?->getAlias());
        self::assertSame(\dirname(__DIR__), $bundle->getPath());
    }
}
