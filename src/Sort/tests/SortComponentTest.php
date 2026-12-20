<?php

declare(strict_types=1);

namespace Motownict\UX\Sort\Tests;

use Motownict\UX\Sort\Tests\Kernel\TwigComponentAppKernel;
use Motownict\UX\Sort\Twig\SortComponent;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;
use Symfony\UX\TwigComponent\ComponentFactory;
use Twig\Environment;

final class SortComponentTest extends KernelTestCase
{
    private const string CONTROLLER = 'motownict--ux-sort--sort';
    private const string VALUE_PREFIX = 'data-motownict--ux-sort--sort-';

    protected static function getKernelClass(): string
    {
        return TwigComponentAppKernel::class;
    }

    public function testTheComponentIsRegisteredNextToTwigComponentBundle(): void
    {
        $factory = self::getContainer()->get('ux.twig_component.component_factory');
        self::assertInstanceOf(ComponentFactory::class, $factory);

        $metadata = $factory->metadataFor('Motownict:Sort');
        self::assertSame(SortComponent::class, $metadata->getClass());
        self::assertSame('.motownict_ux_sort.twig_component.sort', $metadata->getServiceId());
        self::assertSame('@MotownictUXSort/components/Sort.html.twig', $metadata->getTemplate());
    }

    public function testItRendersALabelledButtonGroupWiredToTheList(): void
    {
        $xpath = $this->render(<<<'TWIG'
            <twig:Motownict:Sort :options="{'days': 'Shortest', 'price': 'Lowest price', '-days': 'Longest'}" for="#items" label="Sort" />
            TWIG);

        $group = $this->one($xpath, '//body/div');
        self::assertSame(self::CONTROLLER, $group->getAttribute('data-controller'));
        self::assertSame('ux-sort', $group->getAttribute('class'));
        self::assertSame('group', $group->getAttribute('role'));
        self::assertSame('Sort', $group->getAttribute('aria-label'));
        self::assertTrue($group->hasAttribute('hidden'), 'Without JavaScript the buttons would do nothing.');
        self::assertSame(['for-value' => '#items'], $this->controllerValues($group));

        $label = $this->one($xpath, '//div/span');
        self::assertSame('ux-sort__label', $label->getAttribute('class'));
        self::assertSame('true', $label->getAttribute('aria-hidden'));
        self::assertSame('Sort', trim($label->textContent));

        $buttons = $this->all($xpath, '//div/button');
        self::assertSame(['Shortest', 'Lowest price', 'Longest'], array_map(static fn (\DOMElement $b): string => trim($b->textContent), $buttons));
        self::assertSame(['days', 'price', '-days'], array_map(static fn (\DOMElement $b): string => $b->getAttribute('value'), $buttons));
        foreach ($buttons as $button) {
            self::assertSame('button', $button->getAttribute('type'));
            self::assertSame('ux-sort__button', $button->getAttribute('class'));
            self::assertSame('button', $button->getAttribute('data-'.self::CONTROLLER.'-target'));
            self::assertSame('false', $button->getAttribute('aria-pressed'));
        }
    }

    public function testTheActiveChoiceIsPressed(): void
    {
        $xpath = $this->render(<<<'TWIG'
            <twig:Motownict:Sort :options="{'': 'Recommended', 'days': 'Shortest'}" for="#items" value="days" />
            TWIG);
        self::assertSame(['false', 'true'], $this->pressed($xpath));

        $xpath = $this->render(<<<'TWIG'
            <twig:Motownict:Sort :options="{'': 'Recommended', 'days': 'Shortest'}" for="#items" />
            TWIG);
        self::assertSame(['true', 'false'], $this->pressed($xpath), 'With no value the server order, the empty key, is the active one.');
        self::assertSame('', $this->all($xpath, '//button')[0]->getAttribute('value'));
    }

    public function testWithoutALabelNothingIsShownBeforeTheButtons(): void
    {
        $xpath = $this->render('<twig:Motownict:Sort :options="{days: \'Shortest\'}" for="#items" :label="null" />');

        self::assertCount(0, $this->all($xpath, '//span'));
        self::assertFalse($this->one($xpath, '//div')->hasAttribute('aria-label'));
    }

    public function testEveryOptionBecomesAControllerValue(): void
    {
        $xpath = $this->render(<<<'TWIG'
            <twig:Motownict:Sort :options="{days: 'Kürzeste'}" for="#items" persist param="order" announcement="Sortiert: {label}" :duration="200" easing="ease-out" />
            TWIG);

        self::assertSame(
            [
                'announcement-value' => 'Sortiert: {label}',
                'duration-value' => '200',
                'easing-value' => 'ease-out',
                'for-value' => '#items',
                'param-value' => 'order',
                'persist-value' => 'true',
            ],
            $this->controllerValues($this->one($xpath, '//div')),
        );
    }

    public function testExtraAttributesLandOnTheGroup(): void
    {
        $xpath = $this->render('<twig:Motownict:Sort :options="{days: \'Shortest\'}" for="#items" id="order" class="wide" data-controller="other" />');

        $group = $this->one($xpath, '//body/div');
        self::assertSame('order', $group->getAttribute('id'));
        self::assertSame('ux-sort wide', $group->getAttribute('class'));
        self::assertSame(self::CONTROLLER.' other', $group->getAttribute('data-controller'));
    }

    public function testTextIsEscaped(): void
    {
        $xpath = $this->render(
            '<twig:Motownict:Sort :options="options" :label="label" for="#items" />',
            ['label' => '<i>Sort</i>', 'options' => ['"><u>' => '<b>Price</b>']],
        );

        self::assertSame('<i>Sort</i>', trim($this->one($xpath, '//span')->textContent));
        self::assertSame('<b>Price</b>', trim($this->one($xpath, '//button')->textContent));
        self::assertSame('"><u>', $this->one($xpath, '//button')->getAttribute('value'));
        self::assertCount(0, $this->all($xpath, '//b|//i|//u'));
    }

    /**
     * @return list<string>
     */
    private function pressed(\DOMXPath $xpath): array
    {
        return array_map(static fn (\DOMElement $b): string => $b->getAttribute('aria-pressed'), $this->all($xpath, '//button'));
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
