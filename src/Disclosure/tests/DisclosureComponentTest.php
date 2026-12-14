<?php

declare(strict_types=1);

namespace Motownict\UX\Disclosure\Tests;

use Motownict\UX\Disclosure\Tests\Kernel\TwigComponentAppKernel;
use Motownict\UX\Disclosure\Twig\DisclosureComponent;
use Motownict\UX\Disclosure\Twig\DisclosureItemComponent;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;
use Symfony\UX\TwigComponent\ComponentFactory;
use Twig\Environment;

final class DisclosureComponentTest extends KernelTestCase
{
    private const string CONTROLLER = 'motownict--ux-disclosure--disclosure';
    private const string VALUE_PREFIX = 'data-motownict--ux-disclosure--disclosure-';

    protected static function getKernelClass(): string
    {
        return TwigComponentAppKernel::class;
    }

    public function testBothComponentsAreRegisteredNextToTwigComponentBundle(): void
    {
        $factory = self::getContainer()->get('ux.twig_component.component_factory');
        self::assertInstanceOf(ComponentFactory::class, $factory);

        $container = $factory->metadataFor('Motownict:Disclosure');
        self::assertSame(DisclosureComponent::class, $container->getClass());
        self::assertSame('.motownict_ux_disclosure.twig_component.disclosure', $container->getServiceId());
        self::assertSame('@MotownictUXDisclosure/components/Disclosure.html.twig', $container->getTemplate());

        $item = $factory->metadataFor('Motownict:Disclosure:Item');
        self::assertSame(DisclosureItemComponent::class, $item->getClass());
        self::assertSame('.motownict_ux_disclosure.twig_component.disclosure_item', $item->getServiceId());
        self::assertSame('@MotownictUXDisclosure/components/Disclosure/Item.html.twig', $item->getTemplate());
    }

    public function testItRendersAContainerWithTheControllerAroundNativeDetails(): void
    {
        $xpath = $this->render(<<<'TWIG'
            <twig:Motownict:Disclosure>
                <twig:Motownict:Disclosure:Item summary="Opening hours">Every day from nine.</twig:Motownict:Disclosure:Item>
                <twig:Motownict:Disclosure:Item summary="Parking" open>Behind the building.</twig:Motownict:Disclosure:Item>
            </twig:Motownict:Disclosure>
            TWIG);

        $container = $this->one($xpath, '//body/div');
        self::assertSame(self::CONTROLLER, $container->getAttribute('data-controller'));
        self::assertSame('ux-disclosure', $container->getAttribute('class'));
        self::assertSame([], $this->controllerValues($container));

        $details = $this->all($xpath, '//body/div/details');
        self::assertCount(2, $details);
        self::assertSame(['Opening hours', 'Parking'], array_map(fn (\DOMElement $d): string => trim($this->one($xpath, 'summary', $d)->textContent), $details));
        self::assertSame('Every day from nine.', trim($this->one($xpath, 'div[@class="ux-disclosure__content"]', $details[0])->textContent));
        self::assertFalse($details[0]->hasAttribute('open'));
        self::assertTrue($details[1]->hasAttribute('open'));
        self::assertFalse($details[0]->hasAttribute('name'));
        self::assertCount(0, $this->all($xpath, '//button'), 'No open all button unless asked for.');
    }

    public function testEveryOptionBecomesAControllerValue(): void
    {
        $xpath = $this->render(<<<'TWIG'
            <twig:Motownict:Disclosure exclusive selector=".faq" openAllLabel="Alles öffnen" closeAllLabel="Alles schließen" :duration="200" easing="ease-out" />
            TWIG);

        self::assertSame(
            [
                'close-all-label-value' => 'Alles schließen',
                'duration-value' => '200',
                'easing-value' => 'ease-out',
                'exclusive-value' => 'true',
                'open-all-label-value' => 'Alles öffnen',
                'selector-value' => '.faq',
            ],
            $this->controllerValues($this->one($xpath, '//div')),
        );
    }

    public function testTheOpenAllButtonIsHiddenUntilTheControllerShowsIt(): void
    {
        $xpath = $this->render('<twig:Motownict:Disclosure toggleAll openAllLabel="Expand all"><twig:Motownict:Disclosure:Item summary="One">1</twig:Motownict:Disclosure:Item></twig:Motownict:Disclosure>');

        $button = $this->one($xpath, '//div/button');
        self::assertSame('button', $button->getAttribute('type'));
        self::assertTrue($button->hasAttribute('hidden'), 'Without JavaScript the button would do nothing.');
        self::assertSame('false', $button->getAttribute('aria-expanded'));
        self::assertSame(self::CONTROLLER.'#toggleAll', $button->getAttribute('data-action'));
        self::assertSame('toggleAll', $button->getAttribute('data-'.self::CONTROLLER.'-target'));
        self::assertSame('Expand all', trim($button->textContent));
        self::assertSame('One', trim($this->one($xpath, '//div/details/summary')->textContent));

        $default = $this->one($this->render('<twig:Motownict:Disclosure toggleAll />'), '//div/button');
        self::assertSame('Open all', trim($default->textContent));
    }

    public function testANameOnTheItemsMakesThemExclusiveWithoutJavaScript(): void
    {
        $xpath = $this->render(<<<'TWIG'
            <twig:Motownict:Disclosure exclusive>
                <twig:Motownict:Disclosure:Item summary="One" name="faq">1</twig:Motownict:Disclosure:Item>
                <twig:Motownict:Disclosure:Item summary="Two" name="faq">2</twig:Motownict:Disclosure:Item>
            </twig:Motownict:Disclosure>
            TWIG);

        self::assertSame(['faq', 'faq'], array_map(static fn (\DOMElement $d): string => $d->getAttribute('name'), $this->all($xpath, '//details')));
    }

    public function testExtraAttributesLandOnTheContainerAndTheDetails(): void
    {
        $xpath = $this->render(<<<'TWIG'
            <twig:Motownict:Disclosure id="faq" class="wide" data-controller="other">
                <twig:Motownict:Disclosure:Item summary="One" id="one" class="item">1</twig:Motownict:Disclosure:Item>
            </twig:Motownict:Disclosure>
            TWIG);

        $container = $this->one($xpath, '//body/div');
        self::assertSame('faq', $container->getAttribute('id'));
        self::assertSame('ux-disclosure wide', $container->getAttribute('class'));
        self::assertSame(self::CONTROLLER.' other', $container->getAttribute('data-controller'));

        $details = $this->one($xpath, '//details');
        self::assertSame('one', $details->getAttribute('id'));
        self::assertSame('item', $details->getAttribute('class'));
    }

    public function testTextIsEscaped(): void
    {
        $xpath = $this->render(
            '<twig:Motownict:Disclosure toggleAll :openAllLabel="label"><twig:Motownict:Disclosure:Item :summary="summary" :name="name">x</twig:Motownict:Disclosure:Item></twig:Motownict:Disclosure>',
            ['label' => '<i>Open</i>', 'summary' => '<b>One</b>', 'name' => '"><u>'],
        );

        self::assertSame('<i>Open</i>', trim($this->one($xpath, '//button')->textContent));
        self::assertSame('<b>One</b>', trim($this->one($xpath, '//summary')->textContent));
        self::assertSame('"><u>', $this->one($xpath, '//details')->getAttribute('name'));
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
