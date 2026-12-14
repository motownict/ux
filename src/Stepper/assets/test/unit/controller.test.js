import { Application } from '@hotwired/stimulus';
import { waitFor } from '@testing-library/dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import StepperController from '../../dist/controller.js';

const IDENTIFIER = 'motownict--ux-stepper--stepper';

let application;

const mount = async (html) => {
    document.body.innerHTML = html;
    const inputs = Array.from(document.querySelectorAll(`[data-controller~="${IDENTIFIER}"]`));
    await waitFor(() => {
        for (const input of inputs) {
            expect(input.classList.contains('ux-stepper__input')).toBe(true);
        }
    });

    return inputs.map((input) => ({
        input,
        decrease: input.previousElementSibling,
        increase: input.nextElementSibling,
    }));
};

const stepper = (attributes = '') => `<input type="number" name="adults" data-controller="${IDENTIFIER}" ${attributes}>`;
const value = (name, text) => `data-${IDENTIFIER}-${name}-value="${text}"`;

const pointer = (element, type, init = {}) => {
    const event = new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, detail: 1, ...init });
    element.dispatchEvent(event);

    return event;
};

const press = (element, key) => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    element.dispatchEvent(event);

    return event;
};

const type = (input, text, events = ['input', 'change']) => {
    input.value = text;
    for (const name of events) {
        input.dispatchEvent(new Event(name, { bubbles: true }));
    }
};

const record = () => {
    const events = [];
    const listener = (event) => events.push(`${event.type}:${event.target.value}`);
    document.body.addEventListener('input', listener);
    document.body.addEventListener('change', listener);

    return events;
};

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
    application = Application.start();
    application.register(IDENTIFIER, StepperController);
});

afterEach(async () => {
    document.body.innerHTML = '';
    await Promise.resolve();
    application.stop();
    vi.useRealTimers();
});

describe('connect', () => {
    it('puts a decrease button before the input and an increase button after it', async () => {
        const [{ input, decrease, increase }] = await mount(stepper('value="2"'));

        expect(input.type).toBe('number');
        expect(input.value).toBe('2');

        for (const button of [decrease, increase]) {
            expect(button.tagName).toBe('BUTTON');
            expect(button.type).toBe('button');
            expect(button.classList.contains('ux-stepper__button')).toBe(true);
        }
        expect(decrease.classList.contains('ux-stepper__button--decrease')).toBe(true);
        expect(increase.classList.contains('ux-stepper__button--increase')).toBe(true);
        expect(decrease.textContent).toBe('−');
        expect(increase.textContent).toBe('+');
        expect(decrease.firstElementChild.getAttribute('aria-hidden')).toBe('true');
        expect(increase.firstElementChild.getAttribute('aria-hidden')).toBe('true');
    });

    it('keeps the input as the focusable, typed field with its native spinbutton role', async () => {
        const [{ input, decrease, increase }] = await mount(stepper('value="2"'));

        expect(input.hasAttribute('role')).toBe(false);
        expect(input.tabIndex).toBe(0);
        input.focus();
        expect(document.activeElement).toBe(input);

        expect(decrease.tabIndex).toBe(-1);
        expect(increase.tabIndex).toBe(-1);
    });

    it('points the buttons at the input when it has an id', async () => {
        const [first, second] = await mount(`${stepper('id="adults"')}${stepper()}`);

        expect(first.decrease.getAttribute('aria-controls')).toBe('adults');
        expect(first.increase.getAttribute('aria-controls')).toBe('adults');
        expect(second.decrease.hasAttribute('aria-controls')).toBe(false);
    });

    it('leaves the input where it is and connects once', async () => {
        const connects = vi.spyOn(StepperController.prototype, 'connect');
        const disconnects = vi.spyOn(StepperController.prototype, 'disconnect');
        document.body.innerHTML = `<form>${stepper()}</form>`;
        const form = document.querySelector('form');
        const input = form.querySelector('input');
        await waitFor(() => expect(input.classList.contains('ux-stepper__input')).toBe(true));
        await tick();
        await tick();

        expect(input.parentElement).toBe(form);
        expect(form.querySelectorAll('.ux-stepper__button')).toHaveLength(2);
        expect(connects).toHaveBeenCalledTimes(1);
        expect(disconnects).not.toHaveBeenCalled();
    });
});

describe('buttons', () => {
    it('increase and decrease the value by one by default', async () => {
        const [{ input, decrease, increase }] = await mount(stepper('value="2"'));

        increase.click();
        expect(input.value).toBe('3');

        decrease.click();
        decrease.click();
        expect(input.value).toBe('1');
    });

    it('move by the step of the input, on the grid that starts at the minimum', async () => {
        const [{ input, decrease, increase }] = await mount(stepper('value="1" min="1" step="2"'));

        increase.click();
        expect(input.value).toBe('3');

        type(input, '4');
        increase.click();
        expect(input.value).toBe('5');

        type(input, '4');
        decrease.click();
        expect(input.value).toBe('3');
    });

    it('fire bubbling input and change events on the input, like a user edit', async () => {
        const [{ input, increase }] = await mount(stepper('value="2"'));
        const events = record();
        const targets = [];
        document.body.addEventListener('change', (event) => targets.push(event.target));

        increase.click();

        expect(events).toEqual(['input:3', 'change:3']);
        expect(targets).toEqual([input]);
    });

    it('start an empty input at the minimum', async () => {
        const [first, second] = await mount(`${stepper('min="1"')}${stepper()}`);

        first.increase.click();
        expect(first.input.value).toBe('1');

        second.decrease.click();
        expect(second.input.value).toBe('0');
    });

    it('treat a missing, zero, negative or fractional step as one', async () => {
        for (const step of ['', 'step="0"', 'step="-3"', 'step="any"', 'step="0.5"']) {
            const [{ input, increase }] = await mount(stepper(`value="2" ${step}`));

            increase.click();
            expect(input.value, step).toBe('3');
        }
    });
});

describe('limits', () => {
    it('never go below the minimum, which is zero by default', async () => {
        const [{ input, decrease }] = await mount(stepper('value="1"'));
        const events = record();

        decrease.click();
        expect(input.value).toBe('0');
        expect(decrease.disabled).toBe(true);

        decrease.click();
        expect(input.value).toBe('0');
        expect(events).toEqual(['input:0', 'change:0']);
    });

    it('never go above the maximum, and stop at the last step below it', async () => {
        const [{ input, decrease, increase }] = await mount(stepper('value="9" min="1" max="10" step="2"'));

        expect(increase.disabled).toBe(true);
        increase.click();
        expect(input.value).toBe('9');

        decrease.click();
        expect(increase.disabled).toBe(false);
        expect(decrease.disabled).toBe(false);
    });

    it('disable each button at its limit and enable it again away from it', async () => {
        const [{ input, decrease, increase }] = await mount(stepper('value="1" min="1" max="3"'));

        expect(decrease.disabled).toBe(true);
        expect(increase.disabled).toBe(false);

        increase.click();
        expect(decrease.disabled).toBe(false);

        increase.click();
        expect(input.value).toBe('3');
        expect(increase.disabled).toBe(true);
    });

    it('have no maximum without a max attribute', async () => {
        const [{ input, increase }] = await mount(stepper('value="9999"'));

        increase.click();
        expect(input.value).toBe('10000');
        expect(increase.disabled).toBe(false);
    });

    it('allow negative counts when the minimum is negative', async () => {
        const [{ input, decrease }] = await mount(stepper('value="0" min="-2"'));

        decrease.click();
        decrease.click();
        expect(input.value).toBe('-2');
        expect(decrease.disabled).toBe(true);
    });
});

describe('typing and the keyboard', () => {
    it('keeps the buttons in step with a typed or arrowed value', async () => {
        const [{ input, decrease, increase }] = await mount(stepper('value="2" min="1" max="12"'));

        type(input, '12', ['input']);
        expect(increase.disabled).toBe(true);

        type(input, '1', ['input']);
        expect(decrease.disabled).toBe(true);
        expect(increase.disabled).toBe(false);
    });

    it('clamps a typed value outside the limits when it is committed', async () => {
        const [{ input, decrease, increase }] = await mount(stepper('value="2" min="1" max="12"'));

        type(input, '40');
        expect(input.value).toBe('12');
        expect(increase.disabled).toBe(true);

        type(input, '-5');
        expect(input.value).toBe('1');
        expect(decrease.disabled).toBe(true);
    });

    it('hands the clamped value to change listeners further up', async () => {
        const [{ input }] = await mount(stepper('value="2" max="12"'));
        const events = record();

        type(input, '40', ['change']);

        expect(events).toEqual(['change:12']);
    });

    it('leaves an empty value empty, for the browser to validate', async () => {
        const [{ input, decrease, increase }] = await mount(stepper('value="2" min="1" required'));

        type(input, '');

        expect(input.value).toBe('');
        expect(decrease.disabled).toBe(false);
        expect(increase.disabled).toBe(false);
    });

    it('sets the minimum with Home and the maximum with End', async () => {
        const [{ input }] = await mount(stepper('value="5" min="1" max="10" step="2"'));
        const events = record();

        expect(press(input, 'End').defaultPrevented).toBe(true);
        expect(input.value).toBe('9');

        expect(press(input, 'Home').defaultPrevented).toBe(true);
        expect(input.value).toBe('1');
        expect(events).toEqual(['input:9', 'change:9', 'input:1', 'change:1']);
    });

    it('leaves End to the text field when there is no maximum', async () => {
        const [{ input }] = await mount(stepper('value="5"'));

        expect(press(input, 'End').defaultPrevented).toBe(false);
        expect(input.value).toBe('5');
    });

    it('leaves the arrow keys to the browser', async () => {
        const [{ input }] = await mount(stepper('value="5"'));

        expect(press(input, 'ArrowUp').defaultPrevented).toBe(false);
        expect(press(input, 'ArrowDown').defaultPrevented).toBe(false);
        expect(input.value).toBe('5');
    });
});

describe('accessible names', () => {
    it('name the buttons Decrease and Increase without a label', async () => {
        const [{ decrease, increase }] = await mount(stepper());

        expect(decrease.getAttribute('aria-label')).toBe('Decrease');
        expect(increase.getAttribute('aria-label')).toBe('Increase');
    });

    it('add the text of the label to the names', async () => {
        const [{ decrease, increase }] = await mount(`<label for="adults">  Adults\n </label>${stepper('id="adults"')}`);

        expect(decrease.getAttribute('aria-label')).toBe('Decrease Adults');
        expect(increase.getAttribute('aria-label')).toBe('Increase Adults');
    });

    it('prefer the aria-label of the input to its label', async () => {
        const [{ decrease }] = await mount(`<label for="a">Guests</label>${stepper('id="a" aria-label="Adult guests"')}`);

        expect(decrease.getAttribute('aria-label')).toBe('Decrease Adult guests');
    });

    it('take the words from Stimulus values, followed at once when they change', async () => {
        const [{ input, decrease, increase }] = await mount(
            `<label for="a">Rooms</label>${stepper(`id="a" ${value('decrease-label', 'Fewer')} ${value('increase-label', 'More')}`)}`
        );

        expect(decrease.getAttribute('aria-label')).toBe('Fewer Rooms');
        expect(increase.getAttribute('aria-label')).toBe('More Rooms');

        input.setAttribute(`data-${IDENTIFIER}-increase-label-value`, 'Add');
        await waitFor(() => expect(increase.getAttribute('aria-label')).toBe('Add Rooms'));
    });
});

describe('disabled and read-only', () => {
    it('disables both buttons on a disabled or read-only input', async () => {
        const [first, second] = await mount(`${stepper('value="2" disabled')}${stepper('value="2" readonly')}`);

        for (const { input, decrease, increase } of [first, second]) {
            expect(decrease.disabled).toBe(true);
            expect(increase.disabled).toBe(true);
            decrease.click();
            increase.click();
            expect(input.value).toBe('2');
        }
    });

    it('ignores Home and End on a read-only input', async () => {
        const [{ input }] = await mount(stepper('value="5" max="9" readonly'));

        press(input, 'End');

        expect(input.value).toBe('5');
    });

    it('follows the disabled, readonly, min and max attributes when they change', async () => {
        const [{ input, decrease, increase }] = await mount(stepper('value="2" min="1" max="5"'));

        input.disabled = true;
        await waitFor(() => expect(increase.disabled).toBe(true));
        input.disabled = false;
        await waitFor(() => expect(increase.disabled).toBe(false));

        input.readOnly = true;
        await waitFor(() => expect(decrease.disabled).toBe(true));
        input.readOnly = false;
        await waitFor(() => expect(decrease.disabled).toBe(false));

        input.setAttribute('max', '2');
        await waitFor(() => expect(increase.disabled).toBe(true));

        input.setAttribute('min', '2');
        await waitFor(() => expect(decrease.disabled).toBe(true));
    });
});

describe('holding a button', () => {
    it('steps once on press, then repeats after a delay until the pointer is released', async () => {
        const [{ input, increase }] = await mount(stepper('value="0"'));
        vi.useFakeTimers();

        pointer(increase, 'pointerdown');
        expect(input.value).toBe('1');

        vi.advanceTimersByTime(399);
        expect(input.value).toBe('1');

        vi.advanceTimersByTime(1 + 80 * 3);
        expect(input.value).toBe('4');

        pointer(increase, 'pointerup');
        pointer(increase, 'click');
        vi.advanceTimersByTime(1000);
        expect(input.value).toBe('4');
    });

    it('stops repeating when the pointer leaves the button or the press is cancelled', async () => {
        const [{ input, decrease }] = await mount(stepper('value="20"'));
        vi.useFakeTimers();

        pointer(decrease, 'pointerdown');
        vi.advanceTimersByTime(400 + 80);
        expect(input.value).toBe('18');
        pointer(decrease, 'pointerleave');
        vi.advanceTimersByTime(1000);
        expect(input.value).toBe('18');

        pointer(decrease, 'pointerdown');
        pointer(decrease, 'pointercancel');
        vi.advanceTimersByTime(1000);
        expect(input.value).toBe('17');
    });

    it('stops repeating at the limit', async () => {
        const [{ input, increase }] = await mount(stepper('value="0" max="3"'));
        vi.useFakeTimers();
        const events = record();

        pointer(increase, 'pointerdown');
        vi.advanceTimersByTime(5000);

        expect(input.value).toBe('3');
        expect(increase.disabled).toBe(true);
        expect(events).toEqual(['input:1', 'change:1', 'input:2', 'change:2', 'input:3', 'change:3']);
    });

    it('ignores other mouse buttons', async () => {
        const [{ input, increase }] = await mount(stepper('value="0"'));

        pointer(increase, 'pointerdown', { button: 2 });

        expect(input.value).toBe('0');
    });

    it('keeps focus where it was when a button is pressed', async () => {
        const [{ increase }] = await mount(stepper('value="0"'));

        expect(pointer(increase, 'mousedown').defaultPrevented).toBe(true);
    });
});

describe('disconnect', () => {
    it('removes the buttons and restores the input untouched, with its value', async () => {
        document.body.innerHTML = `<p>${stepper('value="2" id="adults"')}</p>`;
        const paragraph = document.querySelector('p');
        const before = paragraph.innerHTML;
        const [{ input, increase }] = await mount(paragraph.outerHTML);
        increase.click();

        input.removeAttribute('data-controller');
        await waitFor(() => expect(increase.isConnected).toBe(false));

        expect(document.querySelectorAll('button')).toHaveLength(0);
        expect(input.hasAttribute('class')).toBe(false);
        expect(input.value).toBe('3');
        expect(document.querySelector('p').innerHTML).toBe(before.replace(` data-controller="${IDENTIFIER}"`, ''));
    });

    it('keeps the classes the input had', async () => {
        const [{ input, increase }] = await mount(stepper('class="wide"'));

        input.removeAttribute('data-controller');
        await waitFor(() => expect(increase.isConnected).toBe(false));

        expect(input.className).toBe('wide');
    });

    it('stops listening and stops a running repeat', async () => {
        const [{ input, increase }] = await mount(stepper('value="0" max="5"'));
        vi.useFakeTimers();
        pointer(increase, 'pointerdown');

        input.removeAttribute('data-controller');
        await vi.waitFor(() => expect(increase.isConnected).toBe(false));
        vi.advanceTimersByTime(5000);
        expect(input.value).toBe('1');

        expect(() => type(input, '40')).not.toThrow();
        expect(input.value).toBe('40');
        expect(press(input, 'End').defaultPrevented).toBe(false);
    });

    it('connects again cleanly after a disconnect, once', async () => {
        const connects = vi.spyOn(StepperController.prototype, 'connect');
        const disconnects = vi.spyOn(StepperController.prototype, 'disconnect');
        const [{ input, increase }] = await mount(stepper('value="2"'));

        input.removeAttribute('data-controller');
        await waitFor(() => expect(increase.isConnected).toBe(false));

        input.setAttribute('data-controller', IDENTIFIER);
        await waitFor(() => expect(input.classList.contains('ux-stepper__input')).toBe(true));
        await tick();
        await tick();

        expect(connects).toHaveBeenCalledTimes(2);
        expect(disconnects).toHaveBeenCalledTimes(1);
        expect(document.querySelectorAll('.ux-stepper__button')).toHaveLength(2);

        input.nextElementSibling.click();
        expect(input.value).toBe('3');
    });
});
