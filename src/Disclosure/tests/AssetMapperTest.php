<?php

declare(strict_types=1);

namespace Motownict\UX\Disclosure\Tests;

use Motownict\UX\Disclosure\Tests\Kernel\AssetMapperAppKernel;
use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;
use Symfony\Component\AssetMapper\AssetMapperInterface;

final class AssetMapperTest extends KernelTestCase
{
    protected static function getKernelClass(): string
    {
        return AssetMapperAppKernel::class;
    }

    /**
     * StimulusBundle resolves a controller with getAssetFromSourcePath() and refuses the package when it
     * returns null (symfony/stimulus-bundle src/AssetMapper/ControllersMapGenerator.php).
     */
    #[DataProvider('provideDistFiles')]
    public function testDistFilesAreMappedUnderThePackageNamespace(string $file): void
    {
        $assetMapper = self::getContainer()->get('asset_mapper');
        self::assertInstanceOf(AssetMapperInterface::class, $assetMapper);

        $asset = $assetMapper->getAssetFromSourcePath(\dirname(__DIR__).'/assets/dist/'.$file);

        self::assertNotNull($asset, \sprintf('"%s" is not in an AssetMapper path.', $file));
        self::assertSame('@motownict/ux-disclosure/'.$file, $asset->logicalPath);
    }

    /**
     * @return iterable<string, array{string}>
     */
    public static function provideDistFiles(): iterable
    {
        yield 'controller' => ['controller.js'];
        yield 'stylesheet' => ['style.css'];
    }
}
