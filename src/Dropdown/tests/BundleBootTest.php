<?php

declare(strict_types=1);

namespace Motownict\UX\Dropdown\Tests;

use Motownict\UX\Dropdown\MotownictUXDropdownBundle;
use Motownict\UX\Dropdown\Tests\Kernel\FrameworkAppKernel;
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

        self::assertInstanceOf(MotownictUXDropdownBundle::class, $kernel->getBundle('MotownictUXDropdownBundle'));
        self::assertFalse($container->has('asset_mapper'));
        self::assertFalse($container->has('ux.twig_component.component_factory'));
        self::assertFalse($container->has('.motownict_ux_dropdown.twig_component.dropdown'));
    }

    public function testEachCheckoutKeepsItsOwnTestCache(): void
    {
        $kernel = new FrameworkAppKernel('test', true);

        self::assertStringContainsString(substr(hash('xxh3', \dirname(__DIR__)), 0, 12), $kernel->getCacheDir());
    }

    public function testTheBundleIsNamedAfterItsPackage(): void
    {
        $bundle = new MotownictUXDropdownBundle();

        self::assertSame('motownict_ux_dropdown', $bundle->getContainerExtension()?->getAlias());
        self::assertSame(\dirname(__DIR__), $bundle->getPath());
    }
}
