<?php

declare(strict_types=1);

namespace Motownict\UX\Stepper\Tests;

use Motownict\UX\Stepper\Tests\Kernel\TwigComponentAppKernel;
use Motownict\UX\Stepper\Twig\StepperComponent;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;
use Symfony\UX\TwigComponent\ComponentFactory;
use Twig\Environment;

final class StepperComponentTest extends KernelTestCase
{
    private const string VALUE_PREFIX = 'data-motownict--ux-stepper--stepper-';

    protected static function getKernelClass(): string
    {
        return TwigComponentAppKernel::class;
    }

    public function testTheComponentIsRegisteredNextToTwigComponentBundle(): void
    {
        $factory = self::getContainer()->get('ux.twig_component.component_factory');
        self::assertInstanceOf(ComponentFactory::class, $factory);

        $metadata = $factory->metadataFor('Motownict:Stepper');

        self::assertSame(StepperComponent::class, $metadata->getClass());
        self::assertSame('.motownict_ux_stepper.twig_component.stepper', $metadata->getServiceId());
        self::assertSame('@MotownictUXStepper/components/Stepper.html.twig', $metadata->getTemplate());
    }

    public function testItRendersALabelledNumberInputWithTheControllerAndItsLimits(): void
    {
        $xpath = $this->render('<twig:Motownict:Stepper name="adults" value="2" min="1" max="12" label="Adults" />');

        $input = $this->one($xpath, '//span[@class="ux-stepper"]/input');
        self::assertSame('number', $input->getAttribute('type'));
        self::assertSame('adults', $input->getAttribute('name'));
        self::assertSame('2', $input->getAttribute('value'));
        self::assertSame('1', $input->getAttribute('min'));
        self::assertSame('12', $input->getAttribute('max'));
        self::assertFalse($input->hasAttribute('step'));
        self::assertSame('numeric', $input->getAttribute('inputmode'));
        self::assertSame('motownict--ux-stepper--stepper', $input->getAttribute('data-controller'));
        self::assertSame([], $this->controllerValues($input));

        $label = $this->one($xpath, '//label');
        self::assertSame('Adults', trim($label->textContent));
        self::assertSame('ux-stepper-adults', $label->getAttribute('for'));
        self::assertSame('ux-stepper-adults', $input->getAttribute('id'));
        self::assertCount(0, $this->all($xpath, '//label//input'), 'The buttons land beside the input; inside the label they would join its name.');
    }

    public function testItRendersNoLabelNoIdNoValueAndNoLimitsWhenNoneAreGiven(): void
    {
        $xpath = $this->render('<twig:Motownict:Stepper name="rooms" />');

        self::assertCount(0, $this->all($xpath, '//label'));
        $input = $this->one($xpath, '//input');
        self::assertSame('rooms', $input->getAttribute('name'));
        foreach (['id', 'value', 'min', 'max', 'step'] as $attribute) {
            self::assertFalse($input->hasAttribute($attribute), $attribute);
        }
    }

    public function testZeroIsAValueAndALimitLikeAnyOther(): void
    {
        $input = $this->one($this->render('<twig:Motownict:Stepper name="children" :value="0" :min="0" :max="0" />'), '//input');

        self::assertSame('0', $input->getAttribute('value'));
        self::assertSame('0', $input->getAttribute('min'));
        self::assertSame('0', $input->getAttribute('max'));
    }

    public function testTheStepAndTheButtonNamesAreRendered(): void
    {
        $input = $this->one($this->render(<<<'TWIG'
            <twig:Motownict:Stepper name="seats" :step="2" decreaseLabel="Fewer" increaseLabel="More" />
            TWIG), '//input');

        self::assertSame('2', $input->getAttribute('step'));
        self::assertSame(['decrease-label-value' => 'Fewer', 'increase-label-value' => 'More'], $this->controllerValues($input));
    }

    public function testAGivenIdIsUsedForTheInputAndTheLabel(): void
    {
        $xpath = $this->render('<twig:Motownict:Stepper name="order[quantity]" id="order-quantity" label="Quantity" />');

        self::assertSame('order-quantity', $this->one($xpath, '//input')->getAttribute('id'));
        self::assertSame('order-quantity', $this->one($xpath, '//label')->getAttribute('for'));
    }

    public function testTheGeneratedIdIsDerivedFromTheName(): void
    {
        $xpath = $this->render('<twig:Motownict:Stepper name="order[quantity]" label="Quantity" />');

        self::assertSame('ux-stepper-order-quantity', $this->one($xpath, '//input')->getAttribute('id'));
    }

    public function testExtraAttributesLandOnTheInput(): void
    {
        $xpath = $this->render(<<<'TWIG'
            <twig:Motownict:Stepper name="adults" label="Adults" class="wide" required disabled inputmode="decimal" data-controller="other" />
            TWIG);

        $input = $this->one($xpath, '//input');
        self::assertSame('wide', $input->getAttribute('class'));
        self::assertTrue($input->hasAttribute('required'));
        self::assertTrue($input->hasAttribute('disabled'));
        self::assertSame('decimal', $input->getAttribute('inputmode'));
        self::assertSame('motownict--ux-stepper--stepper other', $input->getAttribute('data-controller'));
        self::assertFalse($this->one($xpath, '//label')->hasAttribute('class'));
    }

    public function testTextIsEscaped(): void
    {
        $xpath = $this->render(
            '<twig:Motownict:Stepper :name="name" :label="label" :decreaseLabel="fewer" />',
            ['name' => '"><b>', 'label' => '<i>Adults</i>', 'fewer' => '"><u>'],
        );

        $input = $this->one($xpath, '//input');
        self::assertSame('"><b>', $input->getAttribute('name'));
        self::assertSame(['decrease-label-value' => '"><u>'], $this->controllerValues($input));
        self::assertSame('<i>Adults</i>', trim($this->one($xpath, '//label')->textContent));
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
