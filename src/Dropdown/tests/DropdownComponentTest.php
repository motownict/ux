<?php

declare(strict_types=1);

namespace Motownict\UX\Dropdown\Tests;

use Motownict\UX\Dropdown\Tests\Kernel\TwigComponentAppKernel;
use Motownict\UX\Dropdown\Twig\DropdownComponent;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;
use Symfony\UX\TwigComponent\ComponentFactory;
use Twig\Environment;

final class DropdownComponentTest extends KernelTestCase
{
    protected static function getKernelClass(): string
    {
        return TwigComponentAppKernel::class;
    }

    public function testTheComponentIsRegisteredNextToTwigComponentBundle(): void
    {
        $factory = self::getContainer()->get('ux.twig_component.component_factory');
        self::assertInstanceOf(ComponentFactory::class, $factory);

        $metadata = $factory->metadataFor('Motownict:Dropdown');

        self::assertSame(DropdownComponent::class, $metadata->getClass());
        self::assertSame('.motownict_ux_dropdown.twig_component.dropdown', $metadata->getServiceId());
        self::assertSame('@MotownictUXDropdown/components/Dropdown.html.twig', $metadata->getTemplate());
    }

    public function testItRendersALabelledSelectWithTheControllerAndTheSelectedOption(): void
    {
        $xpath = $this->render(<<<'TWIG'
            <twig:Motownict:Dropdown name="size" :choices="{s: 'Small', m: 'Medium', l: 'Large'}" value="m" label="Size" />
            TWIG);

        $select = $this->one($xpath, '//label/select');
        self::assertSame('size', $select->getAttribute('name'));
        self::assertSame('motownict--ux-dropdown--dropdown', $select->getAttribute('data-controller'));
        self::assertSame('Size', trim($this->one($xpath, '//label/span')->textContent));

        self::assertSame(
            ['s' => 'Small', 'm' => 'Medium', 'l' => 'Large'],
            $this->options($xpath),
        );
        self::assertSame(['m'], $this->selected($xpath));
    }

    public function testItRendersNoLabelWhenNoneIsGiven(): void
    {
        $xpath = $this->render('<twig:Motownict:Dropdown name="size" :choices="{s: \'Small\'}" />');

        self::assertCount(0, $this->all($xpath, '//label'));
        self::assertSame('size', $this->one($xpath, '//select')->getAttribute('name'));
        self::assertSame([], $this->selected($xpath));
    }

    public function testThePlaceholderIsAnEmptyFirstOptionSelectedUntilThereIsAValue(): void
    {
        $empty = $this->render('<twig:Motownict:Dropdown name="size" :choices="{s: \'Small\'}" placeholder="Choose a size" />');
        self::assertSame(['' => 'Choose a size', 's' => 'Small'], $this->options($empty));
        self::assertSame([''], $this->selected($empty));

        $chosen = $this->render('<twig:Motownict:Dropdown name="size" :choices="{s: \'Small\'}" value="s" placeholder="Choose a size" />');
        self::assertSame(['s'], $this->selected($chosen));
    }

    public function testExtraAttributesLandOnTheSelect(): void
    {
        $xpath = $this->render(<<<'TWIG'
            <twig:Motownict:Dropdown name="size" :choices="{s: 'Small'}" label="Size" id="order-size" class="wide" required disabled data-controller="other" />
            TWIG);

        $select = $this->one($xpath, '//select');
        self::assertSame('order-size', $select->getAttribute('id'));
        self::assertSame('wide', $select->getAttribute('class'));
        self::assertTrue($select->hasAttribute('required'));
        self::assertTrue($select->hasAttribute('disabled'));
        self::assertSame('motownict--ux-dropdown--dropdown other', $select->getAttribute('data-controller'));
        self::assertFalse($this->one($xpath, '//label')->hasAttribute('id'));
    }

    public function testNumericChoiceKeysMatchANumericOrStringValue(): void
    {
        self::assertSame(['2'], $this->selected($this->render('<twig:Motownict:Dropdown name="n" :choices="{1: \'One\', 2: \'Two\'}" :value="2" />')));
        self::assertSame(['2'], $this->selected($this->render('<twig:Motownict:Dropdown name="n" :choices="{1: \'One\', 2: \'Two\'}" value="2" />')));
        self::assertSame(['0'], $this->selected($this->render('<twig:Motownict:Dropdown name="n" :choices="{0: \'None\', 1: \'One\'}" :value="0" />')));
        self::assertSame([], $this->selected($this->render('<twig:Motownict:Dropdown name="n" :choices="{0: \'None\', 1: \'One\'}" />')));
    }

    public function testTextIsEscaped(): void
    {
        $xpath = $this->render(
            '<twig:Motownict:Dropdown name="size" :choices="choices" :label="label" />',
            ['choices' => ['a"b' => '<b>Small</b>'], 'label' => '<i>Size</i>'],
        );

        self::assertSame(['a"b' => '<b>Small</b>'], $this->options($xpath));
        self::assertCount(0, $this->all($xpath, '//b|//i'));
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
     * @return array<string, string> option text by value, in document order
     */
    private function options(\DOMXPath $xpath, string $filter = ''): array
    {
        $options = [];
        foreach ($this->all($xpath, '//select/option'.$filter) as $option) {
            $options[$option->getAttribute('value')] = trim($option->textContent);
        }

        return $options;
    }

    /**
     * @return list<string>
     */
    private function selected(\DOMXPath $xpath): array
    {
        return array_map(strval(...), array_keys($this->options($xpath, '[@selected]')));
    }
}
