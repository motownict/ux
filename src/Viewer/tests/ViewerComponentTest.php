<?php

declare(strict_types=1);

namespace Motownict\UX\Viewer\Tests;

use Motownict\UX\Viewer\Tests\Kernel\TwigComponentAppKernel;
use Motownict\UX\Viewer\Twig\ViewerComponent;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;
use Symfony\UX\TwigComponent\ComponentFactory;
use Twig\Environment;

final class ViewerComponentTest extends KernelTestCase
{
    private const string VALUE_PREFIX = 'data-motownict--ux-viewer--viewer-';

    protected static function getKernelClass(): string
    {
        return TwigComponentAppKernel::class;
    }

    public function testTheComponentIsRegisteredNextToTwigComponentBundle(): void
    {
        $factory = self::getContainer()->get('ux.twig_component.component_factory');
        self::assertInstanceOf(ComponentFactory::class, $factory);

        $metadata = $factory->metadataFor('Motownict:Viewer');

        self::assertSame(ViewerComponent::class, $metadata->getClass());
        self::assertSame('.motownict_ux_viewer.twig_component.viewer', $metadata->getServiceId());
        self::assertSame('@MotownictUXViewer/components/Viewer.html.twig', $metadata->getTemplate());
    }

    public function testItWrapsTheGalleryInAnElementThatCarriesTheController(): void
    {
        $xpath = $this->render(<<<'TWIG'
            <twig:Motownict:Viewer label="View photos">
                <div class="photo"><img src="/photos/lake.jpg" data-full="/photos/lake-large.jpg" alt="A lake at dawn"></div>
                <div class="photo"><a href="/photos/hill-large.jpg"><img src="/photos/hill.jpg" alt="A hill"></a></div>
            </twig:Motownict:Viewer>
            TWIG);

        $gallery = $this->one($xpath, '//body/div');
        self::assertSame('motownict--ux-viewer--viewer', $gallery->getAttribute('data-controller'));
        self::assertSame(['label-value' => 'View photos'], $this->controllerValues($gallery));

        $images = $this->all($xpath, '//body/div/div//img');
        self::assertCount(2, $images);
        self::assertSame('/photos/lake-large.jpg', $images[0]->getAttribute('data-full'));
        self::assertSame('/photos/hill-large.jpg', $this->one($xpath, '//body/div/div/a')->getAttribute('href'));
    }

    public function testItRendersNoControllerValuesWhenNoneAreGiven(): void
    {
        $xpath = $this->render('<twig:Motownict:Viewer><img src="/photos/lake.jpg" alt="A lake"></twig:Motownict:Viewer>');

        self::assertSame([], $this->controllerValues($this->one($xpath, '//body/div')));
        self::assertCount(1, $this->all($xpath, '//body/div/img'));
    }

    public function testEveryOptionBecomesAControllerValue(): void
    {
        $xpath = $this->render(<<<'TWIG'
            <twig:Motownict:Viewer label="Alle foto's" openLabel="Foto openen" dialogLabel="Foto's" closeLabel="Sluiten" previousLabel="Vorige foto" nextLabel="Volgende foto" />
            TWIG);

        self::assertSame(
            [
                'close-label-value' => 'Sluiten',
                'dialog-label-value' => "Foto's",
                'label-value' => "Alle foto's",
                'next-label-value' => 'Volgende foto',
                'open-label-value' => 'Foto openen',
                'previous-label-value' => 'Vorige foto',
            ],
            $this->controllerValues($this->one($xpath, '//body/div')),
        );
    }

    public function testExtraAttributesLandOnTheWrapper(): void
    {
        $gallery = $this->one(
            $this->render('<twig:Motownict:Viewer id="photos" class="grid" data-controller="other" />'),
            '//body/div',
        );

        self::assertSame('photos', $gallery->getAttribute('id'));
        self::assertSame('grid', $gallery->getAttribute('class'));
        self::assertSame('motownict--ux-viewer--viewer other', $gallery->getAttribute('data-controller'));
    }

    public function testTextIsEscaped(): void
    {
        $xpath = $this->render('<twig:Motownict:Viewer :label="label" />', ['label' => '"><b>']);

        self::assertSame(['label-value' => '"><b>'], $this->controllerValues($this->one($xpath, '//body/div')));
        self::assertCount(0, $this->all($xpath, '//b'));
    }

    /**
     * @param array<string, mixed> $context
     */
    private function render(string $template, array $context = []): \DOMXPath
    {
        $twig = self::getContainer()->get('twig');
        self::assertInstanceOf(Environment::class, $twig);

        $document = new \DOMDocument();
        $document->loadHTML('<!DOCTYPE html><html><body>'.$twig->createTemplate($template)->render($context).'</body></html>');

        return new \DOMXPath($document);
    }

    private function one(\DOMXPath $xpath, string $expression): \DOMElement
    {
        $nodes = $this->all($xpath, $expression);
        self::assertCount(1, $nodes, $expression);

        return $nodes[0];
    }

    /**
     * @return list<\DOMElement>
     */
    private function all(\DOMXPath $xpath, string $expression): array
    {
        $nodes = $xpath->query($expression);
        self::assertInstanceOf(\DOMNodeList::class, $nodes);

        $elements = [];
        foreach ($nodes as $node) {
            self::assertInstanceOf(\DOMElement::class, $node);
            $elements[] = $node;
        }

        return $elements;
    }

    /**
     * @return array<string, string> the Stimulus value attributes of the controller, without their prefix, sorted by name
     */
    private function controllerValues(\DOMElement $gallery): array
    {
        $values = [];
        foreach ($gallery->attributes as $attribute) {
            if (str_starts_with($attribute->name, self::VALUE_PREFIX)) {
                $values[substr($attribute->name, \strlen(self::VALUE_PREFIX))] = $attribute->value;
            }
        }
        ksort($values);

        return $values;
    }
}
