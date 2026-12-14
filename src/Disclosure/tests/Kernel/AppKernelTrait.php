<?php

declare(strict_types=1);

namespace Motownict\UX\Disclosure\Tests\Kernel;

use Symfony\Component\DependencyInjection\ContainerBuilder;

/**
 * Patterned on symfony/ux test kernels (e.g. src/Dropzone/tests/Kernel/AppKernelTrait.php).
 */
trait AppKernelTrait
{
    public function getCacheDir(): string
    {
        return $this->createTmpDir('cache');
    }

    public function getLogDir(): string
    {
        return $this->createTmpDir('logs');
    }

    // Without this the package root would be the project directory, and its templates/ would be found
    // through Twig's default path even if the bundle failed to register them.
    public function getProjectDir(): string
    {
        return __DIR__;
    }

    // One folder per checkout: a container cached by another clone or worktree would point at its files.
    private function createTmpDir(string $type): string
    {
        $dir = sys_get_temp_dir().'/motownict_ux_disclosure_'.substr(hash('xxh3', \dirname(__DIR__, 2)), 0, 12).'/'.(new \ReflectionClass($this))->getShortName().'/'.$type;

        if (!is_dir($dir) && !@mkdir($dir, 0o777, true) && !is_dir($dir)) {
            throw new \RuntimeException(\sprintf('Could not create the directory "%s".', $dir));
        }

        return $dir;
    }

    private function loadFrameworkConfig(ContainerBuilder $container, bool $assetMapper): void
    {
        $container->loadFromExtension('framework', [
            'secret' => 'test',
            'test' => true,
            'http_method_override' => false,
            'php_errors' => ['log' => true],
            'handle_all_throwables' => true,
            'asset_mapper' => ['enabled' => $assetMapper],
        ]);
    }
}
