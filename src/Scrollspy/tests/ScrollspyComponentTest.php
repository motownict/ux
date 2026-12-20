<?php

declare(strict_types=1);

namespace Motownict\UX\Scrollspy\Tests;

use Motownict\UX\Scrollspy\Tests\Kernel\TwigComponentAppKernel;
use Motownict\UX\Scrollspy\Twig\ScrollspyComponent;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;
use Symfony\UX\TwigComponent\ComponentFactory;
use Twig\Environment;

final class ScrollspyComponentTest extends KernelTestCase
{
    private const string CONTROLLER = 'motownict--ux-scrollspy--scrollspy';
    private const string VALUE_PREFIX = 'data-motownict--ux-scrollspy--scrollspy-';

    protected static function getKernelClass(): string
    {
        return TwigComponentAppKernel::class;
    }

    public function testTheComponentIsRegisteredNextToTwigComponentBundle(): void
    {
        $factory = self::getContainer()->get('ux.twig_component.component_factory');
        self::assertInstanceOf(ComponentFactory::class, $factory);

        $metadata = $factory->metadataFor('Motownict:Scrollspy');
        self::assertSame(ScrollspyComponent::class, $metadata->getClass());
        self::assertSame('.motownict_ux_scrollspy.twig_component.scrollspy', $metadata->getServiceId());
        self::assertSame('@MotownictUXScrollspy/components/Scrollspy.html.twig', $metadata->getTemplate());
    }

    public function testItRendersANavWithTheControllerAndOneLinkPerSection(): void
    {
        $xpath = $this->render(<<<'TWIG'
            <twig:Motownict:Scrollspy :sections="{overview: 'Overview', prices: 'Prices', 2026: 'Dates'}" />
            TWIG);

        $nav = $this->one($xpath, '//body/nav');
        self::assertSame(self::CONTROLLER, $nav->getAttribute('data-controller'));
        self::assertSame('ux-scrollspy', $nav->getAttribute('class'));
        self::assertSame('On this page', $nav->getAttribute('aria-label'));
        self::assertSame([], $this->controllerValues($nav));

        $list = $this->one($xpath, '//nav/ul');
        self::assertSame('ux-scrollspy__links', $list->getAttribute('class'));
        self::assertSame('list', $list->getAttribute('data-'.self::CONTROLLER.'-target'));

        $links = $this->all($xpath, '//nav/ul/li/a');
        self::assertSame(['#overview', '#prices', '#2026'], array_map(static fn (\DOMElement $a): string => $a->getAttribute('href'), $links));
        self::assertSame(['Overview', 'Prices', 'Dates'], array_map(static fn (\DOMElement $a): string => trim($a->textContent), $links));
        self::assertSame('ux-scrollspy__link', $links[0]->getAttribute('class'));
        self::assertFalse($links[0]->hasAttribute('aria-current'), 'Only the controller knows which section is in view.');
        self::assertCount(0, $this->all($xpath, '//button'), 'The controller adds the phone toggle itself.');
    }

    public function testTheLabelNamesTheNavAndBecomesAControllerValue(): void
    {
        $xpath = $this->render(<<<'TWIG'
            <twig:Motownict:Scrollspy :sections="{a: 'A'}" label="Auf dieser Seite" :breakpoint="720" :lead="24" />
            TWIG);

        $nav = $this->one($xpath, '//nav');
        self::assertSame('Auf dieser Seite', $nav->getAttribute('aria-label'));
        self::assertSame(
            [
                'breakpoint-value' => '720',
                'label-value' => 'Auf dieser Seite',
                'lead-value' => '24',
            ],
            $this->controllerValues($nav),
        );
    }

    public function testExtraAttributesLandOnTheNav(): void
    {
        $xpath = $this->render(<<<'TWIG'
            <twig:Motownict:Scrollspy :sections="{a: 'A'}" id="sections" class="wide" data-controller="other" />
            TWIG);

        $nav = $this->one($xpath, '//nav');
        self::assertSame('sections', $nav->getAttribute('id'));
        self::assertSame('ux-scrollspy wide', $nav->getAttribute('class'));
        self::assertSame(self::CONTROLLER.' other', $nav->getAttribute('data-controller'));
    }

    public function testTextIsEscaped(): void
    {
        $xpath = $this->render(
            '<twig:Motownict:Scrollspy :sections="sections" :label="label" />',
            ['sections' => ['x"><u>' => '<b>One</b>'], 'label' => '<i>Here</i>'],
        );

        $link = $this->one($xpath, '//a');
        self::assertSame('#x"><u>', $link->getAttribute('href'));
        self::assertSame('<b>One</b>', trim($link->textContent));
        self::assertSame('<i>Here</i>', $this->one($xpath, '//nav')->getAttribute('aria-label'));
        self::assertCount(0, $this->all($xpath, '//b|//i|//u'));
    }

    /**
     * @param array<string, mixed> $context
     */
    private function render(string $template, array $context = []): \DOMXPath
    {
        $twig = self::getContainer()->get('twig');
        self::assertInstanceOf(Environment::class, $twig);

        $document = new \DOMDocument();
        $document->loadHTML('<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>'.$twig->createTemplate($template)->render($context).'</body></html>', \LIBXML_NOERROR);

        return new \DOMXPath($document);
    }

    private function one(\DOMXPath $xpath, string $expression, ?\DOMNode $context = null): \DOMElement
    {
        $nodes = $this->all($xpath, $expression, $context);
        self::assertCount(1, $nodes, $expression);

        return $nodes[0];
    }

    /**
     * @return list<\DOMElement>
     */
    private function all(\DOMXPath $xpath, string $expression, ?\DOMNode $context = null): array
    {
        $nodes = $xpath->query($expression, $context);
        self::assertInstanceOf(\DOMNodeList::class, $nodes);

        $elements = [];
        foreach ($nodes as $node) {
            self::assertInstanceOf(\DOMElement::class, $node);
            $elements[] = $node;
        }

        return $elements;
    }

    /**
     * @return array<string, string> the controller's value attributes without their prefix, sorted by name
     */
    private function controllerValues(\DOMElement $element): array
    {
        $values = [];
        foreach ($element->attributes as $attribute) {
            if (str_starts_with($attribute->name, self::VALUE_PREFIX)) {
                $values[substr($attribute->name, \strlen(self::VALUE_PREFIX))] = $attribute->value;
            }
        }
        ksort($values);

        return $values;
    }
}
