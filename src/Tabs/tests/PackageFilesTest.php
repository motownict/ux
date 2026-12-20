<?php

declare(strict_types=1);

namespace Motownict\UX\Tabs\Tests;

use PHPUnit\Framework\TestCase;

/**
 * Flex and StimulusBundle read these files from the installed package; a wrong path only fails in an application.
 */
final class PackageFilesTest extends TestCase
{
    private const string PACKAGE = '@motownict/ux-tabs';

    public function testEveryControllerFileNamedInPackageJsonExists(): void
    {
        $controllers = $this->section($this->readJson('assets/package.json'), 'symfony', 'controllers');
        self::assertSame(['tabs'], array_keys($controllers));

        $controller = $this->section($controllers, 'tabs');
        self::assertIsString($controller['main']);
        self::assertFileExists($this->path('assets/'.$controller['main']));
        self::assertContains($controller['fetch'], ['eager', 'lazy']);
        self::assertTrue($controller['enabled']);
        self::assertArrayNotHasKey('name', $controller, 'The identifier is derived from the package name.');

        $autoimports = array_keys($this->section($controller, 'autoimport'));
        self::assertSame([self::PACKAGE.'/dist/style.css'], $autoimports);
        self::assertFileExists($this->path('assets/dist/style.css'));
    }

    public function testPackageJsonIsNamedForTheImportmapAndListsItsPeers(): void
    {
        $package = $this->readJson('assets/package.json');

        self::assertSame(self::PACKAGE, $package['name']);
        self::assertSame('module', $package['type']);
        self::assertIsString($package['main']);
        self::assertFileExists($this->path('assets/'.$package['main']));
        self::assertSame($package['peerDependencies'], $this->section($package, 'symfony', 'importmap'));
    }

    public function testComposerJsonDeclaresAUxBundleUnderItsOwnName(): void
    {
        $composer = $this->readJson('composer.json');

        self::assertSame('motownict/ux-tabs', $composer['name']);
        self::assertSame('symfony-bundle', $composer['type']);
        self::assertContains('symfony-ux', $this->section($composer, 'keywords'));
        self::assertSame('AGPL-3.0-or-later', $composer['license']);
        self::assertStringContainsString('GNU AFFERO GENERAL PUBLIC LICENSE', (string) file_get_contents($this->path('LICENSE')));
        self::assertArrayNotHasKey('replace', $composer);
        self::assertSame(['Motownict\\UX\\Tabs\\' => 'src/'], $this->section($composer, 'autoload', 'psr-4'));
    }

    /**
     * Flex writes the first of these class names that exists into config/bundles.php
     * (symfony/flex src/SymfonyBundle.php, extractClassNames()); any other name is never enabled.
     */
    public function testTheBundleClassIsOneFlexDerivesFromTheNamespace(): void
    {
        $candidates = ['TabsBundle', 'MotownictTabsBundle', 'UXTabsBundle', 'MotownictUXTabsBundle'];
        $files = array_map(static fn (string $path): string => basename($path, '.php'), glob($this->path('src/*Bundle.php')) ?: []);

        self::assertCount(1, $files);
        self::assertContains($files[0], $candidates);
    }

    public function testTheControllerHasADefaultExport(): void
    {
        self::assertMatchesRegularExpression(
            '/^export default class extends Controller\b/m',
            (string) file_get_contents($this->path('assets/dist/controller.js')),
        );
    }

    public function testTheStylesheetIsThemedThroughUxPropertiesOnly(): void
    {
        $css = (string) file_get_contents($this->path('assets/dist/style.css'));
        $readme = (string) file_get_contents($this->path('README.md'));

        preg_match_all('/var\((--ux-[a-z-]+),/', $css, $matches);
        $properties = array_values(array_unique($matches[1]));
        sort($properties);

        self::assertSame(
            ['--ux-accent', '--ux-dim', '--ux-fg', '--ux-hover', '--ux-line', '--ux-radius'],
            $properties,
        );
        foreach ($properties as $property) {
            self::assertStringContainsString('`'.$property.'`', $readme, 'Every property is in the theming table.');
        }

        preg_match_all('/\.(-?[a-z_][a-z0-9_-]*)/', (string) preg_replace('~/\*.*?\*/~s', '', $css), $classes);
        self::assertNotEmpty($classes[1]);
        foreach (array_unique($classes[1]) as $class) {
            self::assertStringStartsWith('ux-tabs', $class);
        }
    }

    public function testTheIndicatorAndThePanelMoveAndStandStillUnderReducedMotion(): void
    {
        $css = (string) file_get_contents($this->path('assets/dist/style.css'));

        self::assertMatchesRegularExpression('/transition: transform/', $css);
        self::assertMatchesRegularExpression('/animation: ux-tabs-in /', $css);
        self::assertMatchesRegularExpression('/@media \(prefers-reduced-motion: reduce\) \{[^@]*transition: none;[^@]*animation: none;/', $css);
    }

    /**
     * Before the controller connects, and without JavaScript, nothing is styled as a tab: the stylesheet only reaches
     * the roles the controller sets.
     */
    public function testTabsAndPanelsAreOnlyStyledOnceTheControllerHasSetTheirRoles(): void
    {
        $css = (string) preg_replace('~/\*.*?\*/~s', '', (string) file_get_contents($this->path('assets/dist/style.css')));

        self::assertStringContainsString('[role="tablist"]', $css);
        self::assertStringContainsString('[role="tab"]', $css);
        self::assertStringContainsString('[role="tabpanel"]', $css);
        self::assertStringNotContainsString('ux-tabs__label', $css);
        self::assertStringNotContainsString('ux-tabs__panel', $css);
    }

    private function path(string $relative): string
    {
        return \dirname(__DIR__).'/'.$relative;
    }

    /**
     * @return array<array-key, mixed>
     */
    private function readJson(string $relative): array
    {
        $data = json_decode((string) file_get_contents($this->path($relative)), true, flags: \JSON_THROW_ON_ERROR);
        self::assertIsArray($data);

        return $data;
    }

    /**
     * @param array<array-key, mixed> $data
     *
     * @return array<array-key, mixed>
     */
    private function section(array $data, string ...$keys): array
    {
        foreach ($keys as $key) {
            self::assertArrayHasKey($key, $data);
            $data = $data[$key];
            self::assertIsArray($data);
        }

        return $data;
    }
}
