<?php

declare(strict_types=1);

namespace Motownict\UX\Tabs\Tests;

use Motownict\UX\Tabs\Tests\Kernel\TwigComponentAppKernel;
use Motownict\UX\Tabs\Twig\TabComponent;
use Motownict\UX\Tabs\Twig\TabsComponent;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;
use Symfony\UX\TwigComponent\ComponentFactory;
use Twig\Environment;
use Twig\Error\RuntimeError;

final class TabsComponentTest extends KernelTestCase
{
    private const string CONTROLLER = 'motownict--ux-tabs--tabs';
    private const string VALUE_PREFIX = 'data-motownict--ux-tabs--tabs-';
    private const string TARGET = 'data-motownict--ux-tabs--tabs-target';

    protected static function getKernelClass(): string
    {
        return TwigComponentAppKernel::class;
    }

    public function testBothComponentsAreRegisteredNextToTwigComponentBundle(): void
    {
        $factory = self::getContainer()->get('ux.twig_component.component_factory');
        self::assertInstanceOf(ComponentFactory::class, $factory);

        $tabs = $factory->metadataFor('Motownict:Tabs');
        self::assertSame(TabsComponent::class, $tabs->getClass());
        self::assertSame('.motownict_ux_tabs.twig_component.tabs', $tabs->getServiceId());
        self::assertSame('@MotownictUXTabs/components/Tabs.html.twig', $tabs->getTemplate());

        $tab = $factory->metadataFor('Motownict:Tabs:Tab');
        self::assertSame(TabComponent::class, $tab->getClass());
        self::assertSame('.motownict_ux_tabs.twig_component.tab', $tab->getServiceId());
        self::assertSame('@MotownictUXTabs/components/Tabs/Tab.html.twig', $tab->getTemplate());
    }

    /**
     * Without JavaScript every panel shows under a heading that carries its label; the empty list waits hidden for
     * the controller, which moves the headings into it.
     */
    public function testItRendersEveryPanelUnderItsHeadingAndAHiddenEmptyList(): void
    {
        $xpath = $this->render(<<<'TWIG'
            <twig:Motownict:Tabs>
                <twig:Motownict:Tabs:Tab label="Overview">Two days on foot.</twig:Motownict:Tabs:Tab>
                <twig:Motownict:Tabs:Tab label="Prices">From 120 a day.</twig:Motownict:Tabs:Tab>
            </twig:Motownict:Tabs>
            TWIG);

        $container = $this->one($xpath, '//body/div');
        self::assertSame(self::CONTROLLER, $container->getAttribute('data-controller'));
        self::assertSame('ux-tabs', $container->getAttribute('class'));
        self::assertSame([], $this->controllerValues($container));

        $children = $this->all($xpath, '//body/div/*');
        self::assertSame(['div', 'h3', 'div', 'h3', 'div'], array_map(static fn (\DOMElement $e): string => $e->nodeName, $children));

        $list = $children[0];
        self::assertSame('list', $list->getAttribute(self::TARGET));
        self::assertSame('ux-tabs__list', $list->getAttribute('class'));
        self::assertTrue($list->hasAttribute('hidden'), 'An empty list would show as a gap without JavaScript.');
        self::assertSame('', trim($list->textContent));

        $headings = $this->all($xpath, '//body/div/h3');
        self::assertSame(['Overview', 'Prices'], array_map(static fn (\DOMElement $h): string => trim($h->textContent), $headings));
        foreach ($headings as $heading) {
            self::assertSame('tab', $heading->getAttribute(self::TARGET));
            self::assertSame('ux-tabs__label', $heading->getAttribute('class'));
            self::assertFalse($heading->hasAttribute('data-selected'));
            self::assertFalse($heading->hasAttribute('role'), 'The controller sets the roles.');
        }

        $panels = $this->all($xpath, '//body/div/div[@class="ux-tabs__panel"]');
        self::assertCount(2, $panels);
        self::assertSame('Two days on foot.', trim($panels[0]->textContent));
        foreach ($panels as $panel) {
            self::assertSame('panel', $panel->getAttribute(self::TARGET));
            self::assertFalse($panel->hasAttribute('hidden'));
            self::assertFalse($panel->hasAttribute('id'));
        }
    }

    public function testEveryOptionBecomesAControllerValue(): void
    {
        $xpath = $this->render(<<<'TWIG'
            <twig:Motownict:Tabs :index="2" activation="manual" orientation="vertical" hash label="Trip details" />
            TWIG);

        self::assertSame(
            [
                'activation-value' => 'manual',
                'hash-value' => 'true',
                'index-value' => '2',
                'label-value' => 'Trip details',
                'orientation-value' => 'vertical',
            ],
            $this->controllerValues($this->one($xpath, '//body/div')),
        );
    }

    public function testATabMarkedSelectedCarriesTheMarkerAndAHeadingLevelCanBeChosen(): void
    {
        $xpath = $this->render(<<<'TWIG'
            <twig:Motownict:Tabs>
                <twig:Motownict:Tabs:Tab label="One" :level="2">1</twig:Motownict:Tabs:Tab>
                <twig:Motownict:Tabs:Tab label="Two" :level="2" selected>2</twig:Motownict:Tabs:Tab>
            </twig:Motownict:Tabs>
            TWIG);

        $headings = $this->all($xpath, '//body/div/h2');
        self::assertCount(2, $headings);
        self::assertFalse($headings[0]->hasAttribute('data-selected'));
        self::assertTrue($headings[1]->hasAttribute('data-selected'));
    }

    public function testAHeadingLevelOutsideOneToSixIsRefused(): void
    {
        $this->expectException(RuntimeError::class);
        $this->expectExceptionMessage('between 1 and 6');

        $this->render('<twig:Motownict:Tabs><twig:Motownict:Tabs:Tab label="One" :level="7">1</twig:Motownict:Tabs:Tab></twig:Motownict:Tabs>');
    }

    public function testExtraAttributesLandOnTheContainerAndThePanel(): void
    {
        $xpath = $this->render(<<<'TWIG'
            <twig:Motownict:Tabs id="trip" class="wide" data-controller="other">
                <twig:Motownict:Tabs:Tab label="One" id="one" class="note">1</twig:Motownict:Tabs:Tab>
            </twig:Motownict:Tabs>
            TWIG);

        $container = $this->one($xpath, '//body/div');
        self::assertSame('trip', $container->getAttribute('id'));
        self::assertSame('ux-tabs wide', $container->getAttribute('class'));
        self::assertSame(self::CONTROLLER.' other', $container->getAttribute('data-controller'));

        $panel = $this->one($xpath, '//body/div/div[@'.self::TARGET.'="panel"]');
        self::assertSame('one', $panel->getAttribute('id'));
        self::assertSame('ux-tabs__panel note', $panel->getAttribute('class'));
        self::assertFalse($this->one($xpath, '//h3')->hasAttribute('id'));
    }

    public function testTextIsEscaped(): void
    {
        $xpath = $this->render(
            '<twig:Motownict:Tabs :label="label"><twig:Motownict:Tabs:Tab :label="tab">x</twig:Motownict:Tabs:Tab></twig:Motownict:Tabs>',
            ['label' => '"><u>', 'tab' => '<b>One</b>'],
        );

        self::assertSame('"><u>', $this->one($xpath, '//body/div')->getAttribute(self::VALUE_PREFIX.'label-value'));
        self::assertSame('<b>One</b>', trim($this->one($xpath, '//h3')->textContent));
        self::assertCount(0, $this->all($xpath, '//b|//u'));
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
