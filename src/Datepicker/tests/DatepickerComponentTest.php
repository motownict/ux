<?php

declare(strict_types=1);

namespace Motownict\UX\Datepicker\Tests;

use Motownict\UX\Datepicker\Tests\Kernel\TwigComponentAppKernel;
use Motownict\UX\Datepicker\Twig\DatepickerComponent;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;
use Symfony\UX\TwigComponent\ComponentFactory;
use Twig\Environment;

final class DatepickerComponentTest extends KernelTestCase
{
    private const string VALUE_PREFIX = 'data-motownict--ux-datepicker--datepicker-';

    protected static function getKernelClass(): string
    {
        return TwigComponentAppKernel::class;
    }

    public function testTheComponentIsRegisteredNextToTwigComponentBundle(): void
    {
        $factory = self::getContainer()->get('ux.twig_component.component_factory');
        self::assertInstanceOf(ComponentFactory::class, $factory);

        $metadata = $factory->metadataFor('Motownict:Datepicker');

        self::assertSame(DatepickerComponent::class, $metadata->getClass());
        self::assertSame('.motownict_ux_datepicker.twig_component.datepicker', $metadata->getServiceId());
        self::assertSame('@MotownictUXDatepicker/components/Datepicker.html.twig', $metadata->getTemplate());
    }

    public function testItRendersALabelledDateInputWithTheControllerAndItsValues(): void
    {
        $xpath = $this->render(<<<'TWIG'
            <twig:Motownict:Datepicker name="arrival" value="2027-01-12" min="today" label="Arrival" placeholder="Choose a date" />
            TWIG);

        $input = $this->one($xpath, '//label/input');
        self::assertSame('date', $input->getAttribute('type'));
        self::assertSame('arrival', $input->getAttribute('name'));
        self::assertSame('2027-01-12', $input->getAttribute('value'));
        self::assertSame('motownict--ux-datepicker--datepicker', $input->getAttribute('data-controller'));
        self::assertSame('Arrival', trim($this->one($xpath, '//label/span')->textContent));

        self::assertSame(['min-value' => 'today', 'placeholder-value' => 'Choose a date'], $this->controllerValues($input));
        self::assertFalse($input->hasAttribute('min'), '"today" is not a date a native input understands.');
    }

    public function testItRendersNoLabelNoValueAndNoControllerValuesWhenNoneAreGiven(): void
    {
        $xpath = $this->render('<twig:Motownict:Datepicker name="arrival" />');

        self::assertCount(0, $this->all($xpath, '//label'));
        $input = $this->one($xpath, '//input');
        self::assertSame('arrival', $input->getAttribute('name'));
        self::assertFalse($input->hasAttribute('value'));
        self::assertFalse($input->hasAttribute('min'));
        self::assertFalse($input->hasAttribute('max'));
        self::assertSame([], $this->controllerValues($input));
    }

    public function testEveryOptionBecomesAControllerValue(): void
    {
        $xpath = $this->render(<<<'TWIG'
            <twig:Motownict:Datepicker name="arrival" min="2027-01-05" max="2027-03-31" :weekStart="0" locale="nl" placeholder="Kies een datum" previousLabel="Vorige maand" nextLabel="Volgende maand" />
            TWIG);

        self::assertSame(
            [
                'locale-value' => 'nl',
                'max-value' => '2027-03-31',
                'min-value' => '2027-01-05',
                'next-label-value' => 'Volgende maand',
                'placeholder-value' => 'Kies een datum',
                'previous-label-value' => 'Vorige maand',
                'week-start-value' => '0',
            ],
            $this->controllerValues($this->one($xpath, '//input')),
        );
    }

    public function testDateLimitsAreAlsoNativeAttributesSoTheyHoldWithoutJavaScript(): void
    {
        $input = $this->one($this->render('<twig:Motownict:Datepicker name="arrival" min="2027-01-05" max="today" />'), '//input');

        self::assertSame('2027-01-05', $input->getAttribute('min'));
        self::assertFalse($input->hasAttribute('max'));
    }

    public function testExtraAttributesLandOnTheInput(): void
    {
        $xpath = $this->render(<<<'TWIG'
            <twig:Motownict:Datepicker name="arrival" label="Arrival" id="booking-arrival" class="wide" required disabled data-controller="other" />
            TWIG);

        $input = $this->one($xpath, '//input');
        self::assertSame('booking-arrival', $input->getAttribute('id'));
        self::assertSame('wide', $input->getAttribute('class'));
        self::assertTrue($input->hasAttribute('required'));
        self::assertTrue($input->hasAttribute('disabled'));
        self::assertSame('motownict--ux-datepicker--datepicker other', $input->getAttribute('data-controller'));
        self::assertFalse($this->one($xpath, '//label')->hasAttribute('id'));
    }

    public function testTextIsEscaped(): void
    {
        $xpath = $this->render(
            '<twig:Motownict:Datepicker name="arrival" :label="label" :value="value" :placeholder="placeholder" />',
            ['label' => '<i>Arrival</i>', 'value' => '"><b>', 'placeholder' => '"><u>'],
        );

        $input = $this->one($xpath, '//input');
        self::assertSame('"><b>', $input->getAttribute('value'));
        self::assertSame(['placeholder-value' => '"><u>'], $this->controllerValues($input));
        self::assertSame('<i>Arrival</i>', trim($this->one($xpath, '//label/span')->textContent));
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
    private function controllerValues(\DOMElement $input): array
    {
        $values = [];
        foreach ($input->attributes as $attribute) {
            if (str_starts_with($attribute->name, self::VALUE_PREFIX)) {
                $values[substr($attribute->name, \strlen(self::VALUE_PREFIX))] = $attribute->value;
            }
        }
        ksort($values);

        return $values;
    }
}
