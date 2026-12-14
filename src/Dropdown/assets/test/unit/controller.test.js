import { Application } from '@hotwired/stimulus';
import { getByRole, getAllByRole, waitFor } from '@testing-library/dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DropdownController from '../../dist/controller.js';

const IDENTIFIER = 'motownict--ux-dropdown--dropdown';

let application;

const mount = async (html) => {
    document.body.innerHTML = html;
    const selects = Array.from(document.querySelectorAll('select'));
    await waitFor(() => {
        for (const select of selects) {
            expect(select.classList.contains('ux-dropdown__native')).toBe(true);
        }
    });

    return selects.map((select) => ({
        select,
        field: select.nextElementSibling,
        button: getByRole(select.nextElementSibling, 'button'),
        list: getByRole(select.nextElementSibling, 'listbox', { hidden: true }),
        options: getAllByRole(select.nextElementSibling, 'option', { hidden: true }),
    }));
};

const sizes = (attributes = '') => `
    <select name="size" data-controller="${IDENTIFIER}" ${attributes}>
        <option value="s">Small</option>
        <option value="m" selected>Medium</option>
        <option value="l">Large</option>
        <option value="xl">Extra large</option>
    </select>`;

const press = (element, key, init = {}) => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    element.dispatchEvent(event);

    return event;
};

const isOpen = (field) => field.classList.contains('ux-dropdown--open');
const activeText = (field) => field.querySelector('.ux-dropdown__option--active')?.textContent ?? null;

beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
    application = Application.start();
    application.register(IDENTIFIER, DropdownController);
});

afterEach(async () => {
    document.body.innerHTML = '';
    await Promise.resolve();
    application.stop();
    vi.useRealTimers();
});

describe('connect', () => {
    it('builds a button and a listbox from the options and keeps the select as the value', async () => {
        const [{ select, field, button, list, options }] = await mount(sizes());

        expect(field.classList.contains('ux-dropdown')).toBe(true);
        expect(select.isConnected).toBe(true);
        expect(select.tabIndex).toBe(-1);
        expect(select.value).toBe('m');

        expect(button.type).toBe('button');
        expect(button.getAttribute('aria-haspopup')).toBe('listbox');
        expect(button.getAttribute('aria-expanded')).toBe('false');
        expect(button.textContent).toBe('Medium');

        expect(list.classList.contains('ux-dropdown__list')).toBe(true);
        expect(options.map((option) => option.textContent)).toEqual(['Small', 'Medium', 'Large', 'Extra large']);
        expect(options.map((option) => option.getAttribute('aria-selected'))).toEqual(['false', 'true', 'false', 'false']);
    });

    it('leaves the select where it is, so Stimulus does not reconnect it', async () => {
        document.body.innerHTML = `<form>${sizes()}</form>`;
        const form = document.querySelector('form');
        const select = form.querySelector('select');
        await waitFor(() => expect(form.querySelectorAll('.ux-dropdown')).toHaveLength(1));
        await new Promise((resolve) => setTimeout(resolve, 0));

        expect(select.parentElement).toBe(form);
        expect(form.querySelectorAll('.ux-dropdown')).toHaveLength(1);
    });

    it('moves focus to the button when the select is focused', async () => {
        const [{ select, button }] = await mount(sizes());

        select.focus();

        expect(document.activeElement).toBe(button);
    });

    it('marks the value as empty when the selected option has no value', async () => {
        const [{ select, field }] = await mount(`
            <select data-controller="${IDENTIFIER}">
                <option value="">Choose a size</option>
                <option value="s">Small</option>
            </select>`);
        const value = field.querySelector('.ux-dropdown__value');

        expect(value.textContent).toBe('Choose a size');
        expect(value.classList.contains('ux-dropdown__value--empty')).toBe(true);

        select.value = 's';
        select.dispatchEvent(new Event('change', { bubbles: true }));

        expect(value.classList.contains('ux-dropdown__value--empty')).toBe(false);
    });
});

describe('pointer', () => {
    it('opens on click and closes on a second click', async () => {
        const [{ field, button }] = await mount(sizes());

        button.click();
        expect(isOpen(field)).toBe(true);
        expect(button.getAttribute('aria-expanded')).toBe('true');
        expect(activeText(field)).toBe('Medium');

        button.click();
        expect(isOpen(field)).toBe(false);
        expect(button.getAttribute('aria-expanded')).toBe('false');
    });

    it('sets the value of the select and fires a bubbling change when an option is chosen', async () => {
        const [{ select, field, button, options }] = await mount(sizes());
        const changes = vi.fn();
        document.body.addEventListener('change', changes);

        button.click();
        options[2].click();

        expect(select.value).toBe('l');
        expect(changes).toHaveBeenCalledTimes(1);
        expect(changes.mock.calls[0][0].target).toBe(select);
        expect(button.textContent).toBe('Large');
        expect(options[2].getAttribute('aria-selected')).toBe('true');
        expect(options[1].getAttribute('aria-selected')).toBe('false');
        expect(isOpen(field)).toBe(false);
        expect(document.activeElement).toBe(button);

        document.body.removeEventListener('change', changes);
    });

    it('marks the option under the pointer', async () => {
        const [{ field, button, options }] = await mount(sizes());

        button.click();
        options[3].dispatchEvent(new Event('pointerenter'));

        expect(activeText(field)).toBe('Extra large');
    });

    it('closes on a pointer press outside, not on one inside', async () => {
        const [{ field, button, list }] = await mount(`${sizes()}<p id="outside">Elsewhere</p>`);

        button.click();
        list.dispatchEvent(new Event('pointerdown', { bubbles: true }));
        expect(isOpen(field)).toBe(true);

        document.getElementById('outside').dispatchEvent(new Event('pointerdown', { bubbles: true }));
        expect(isOpen(field)).toBe(false);
    });

    it('keeps only one dropdown open at a time', async () => {
        const [first, second] = await mount(sizes() + sizes('id="other"'));

        first.button.click();
        second.button.click();

        expect(isOpen(first.field)).toBe(false);
        expect(first.button.getAttribute('aria-expanded')).toBe('false');
        expect(isOpen(second.field)).toBe(true);
    });

    it('opens upward when there is no room below and enough above', async () => {
        const [{ field, button }] = await mount(sizes());
        const popover = field.querySelector('.ux-dropdown__popover');
        Object.defineProperty(popover, 'offsetHeight', { value: 200 });
        vi.spyOn(field, 'getBoundingClientRect').mockReturnValue({ top: 600, bottom: 646 });
        vi.stubGlobal('innerHeight', 700);

        button.click();
        expect(field.classList.contains('ux-dropdown--up')).toBe(true);

        button.click();
        field.getBoundingClientRect.mockReturnValue({ top: 100, bottom: 146 });
        button.click();
        expect(field.classList.contains('ux-dropdown--up')).toBe(false);

        vi.unstubAllGlobals();
    });
});

describe('keyboard', () => {
    it('opens with ArrowDown and moves with the arrows without leaving the list', async () => {
        const [{ field, button }] = await mount(sizes());

        const opening = press(button, 'ArrowDown');
        expect(opening.defaultPrevented).toBe(true);
        expect(isOpen(field)).toBe(true);
        expect(activeText(field)).toBe('Medium');

        press(button, 'ArrowDown');
        expect(activeText(field)).toBe('Large');
        press(button, 'ArrowDown');
        press(button, 'ArrowDown');
        expect(activeText(field)).toBe('Extra large');

        press(button, 'ArrowUp');
        press(button, 'ArrowUp');
        press(button, 'ArrowUp');
        press(button, 'ArrowUp');
        expect(activeText(field)).toBe('Small');
    });

    it('opens with ArrowUp', async () => {
        const [{ field, button }] = await mount(sizes());

        press(button, 'ArrowUp');

        expect(isOpen(field)).toBe(true);
    });

    it('jumps to the first and last option with Home and End', async () => {
        const [{ field, button }] = await mount(sizes());

        button.click();
        press(button, 'End');
        expect(activeText(field)).toBe('Extra large');
        press(button, 'Home');
        expect(activeText(field)).toBe('Small');
    });

    it.each([['Enter'], [' ']])('opens with %j and chooses the marked option with it', async (key) => {
        const [{ select, field, button }] = await mount(sizes());
        const changes = vi.fn();
        select.addEventListener('change', changes);

        press(button, key);
        expect(isOpen(field)).toBe(true);

        press(button, 'ArrowDown');
        press(button, key);

        expect(select.value).toBe('l');
        expect(changes).toHaveBeenCalledTimes(1);
        expect(isOpen(field)).toBe(false);
    });

    it.each([['Escape'], ['Tab']])('closes with %s without changing the value', async (key) => {
        const [{ select, field, button }] = await mount(sizes());

        button.click();
        press(button, 'ArrowDown');
        press(button, key);

        expect(isOpen(field)).toBe(false);
        expect(select.value).toBe('m');
    });

    it('marks the option that starts with the typed letters while open', async () => {
        const [{ select, field, button }] = await mount(sizes());

        button.click();
        press(button, 'e');
        expect(activeText(field)).toBe('Extra large');

        expect(select.value).toBe('m');
    });

    it('selects by typed letters while closed and fires change', async () => {
        const [{ select, field, button }] = await mount(sizes());
        const changes = vi.fn();
        select.addEventListener('change', changes);

        press(button, 'l');

        expect(isOpen(field)).toBe(false);
        expect(select.value).toBe('l');
        expect(button.textContent).toBe('Large');
        expect(changes).toHaveBeenCalledTimes(1);
    });

    it('accumulates typed letters for 600 ms, then starts over', async () => {
        const [{ field, button }] = await mount(`
            <select data-controller="${IDENTIFIER}">
                <option>Small</option>
                <option>Smaller</option>
                <option>Standard</option>
                <option>Tall</option>
            </select>`);
        vi.useFakeTimers();

        button.click();
        press(button, 's');
        press(button, 't');
        expect(activeText(field)).toBe('Standard');

        vi.advanceTimersByTime(599);
        press(button, 'a');
        expect(activeText(field)).toBe('Standard');

        vi.advanceTimersByTime(600);
        press(button, 't');
        expect(activeText(field)).toBe('Tall');
    });

    it('ignores letters pressed with a modifier key', async () => {
        const [{ select, button }] = await mount(sizes());

        press(button, 'l', { ctrlKey: true });
        press(button, 'l', { metaKey: true });

        expect(select.value).toBe('m');
    });
});

describe('external change', () => {
    it('redraws when the select changes from outside', async () => {
        const [{ select, button, options }] = await mount(sizes());

        select.value = 'xl';
        select.dispatchEvent(new Event('change', { bubbles: true }));

        expect(button.textContent).toBe('Extra large');
        expect(options.map((option) => option.getAttribute('aria-selected'))).toEqual(['false', 'false', 'false', 'true']);
    });
});

describe('disabled', () => {
    const withDisabledOption = `
        <select data-controller="${IDENTIFIER}">
            <option value="s" selected>Small</option>
            <option value="m" disabled>Medium</option>
            <option value="l">Large</option>
            <option value="xl" disabled>Extra large</option>
        </select>`;

    it('does not select a disabled option on click', async () => {
        const [{ select, field, button, options }] = await mount(withDisabledOption);
        const changes = vi.fn();
        select.addEventListener('change', changes);

        expect(options[1].getAttribute('aria-disabled')).toBe('true');
        expect(options[0].hasAttribute('aria-disabled')).toBe(false);

        button.click();
        options[1].click();

        expect(select.value).toBe('s');
        expect(changes).not.toHaveBeenCalled();
        expect(isOpen(field)).toBe(true);
    });

    it('does not mark a disabled option under the pointer', async () => {
        const [{ field, button, options }] = await mount(withDisabledOption);

        button.click();
        options[1].dispatchEvent(new Event('pointerenter'));

        expect(activeText(field)).toBe('Small');
    });

    it('skips disabled options with the arrows, Home and End', async () => {
        const [{ field, button }] = await mount(withDisabledOption);

        button.click();
        press(button, 'ArrowDown');
        expect(activeText(field)).toBe('Large');
        press(button, 'ArrowDown');
        expect(activeText(field)).toBe('Large');
        press(button, 'Home');
        expect(activeText(field)).toBe('Small');
        press(button, 'End');
        expect(activeText(field)).toBe('Large');
    });

    it('skips disabled options in type-ahead', async () => {
        const [{ select, button }] = await mount(withDisabledOption);

        press(button, 'm');
        expect(select.value).toBe('s');

        press(button, 'e');
        expect(select.value).toBe('s');
    });

    it('marks the first enabled option on opening when the selected one is disabled', async () => {
        const [{ field, button }] = await mount(`
            <select data-controller="${IDENTIFIER}">
                <option value="" disabled selected>Choose a size</option>
                <option value="s">Small</option>
            </select>`);

        button.click();

        expect(activeText(field)).toBe('Small');
    });

    it('disables the button of a disabled select and never opens', async () => {
        const [{ field, button }] = await mount(sizes('disabled'));

        expect(button.disabled).toBe(true);

        button.click();
        press(button, 'ArrowDown');

        expect(isOpen(field)).toBe(false);
    });

    it('follows the select when it is disabled or enabled later', async () => {
        const [{ select, button }] = await mount(sizes());

        select.disabled = true;
        await waitFor(() => expect(button.disabled).toBe(true));

        select.disabled = false;
        await waitFor(() => expect(button.disabled).toBe(false));
    });
});

describe('disconnect', () => {
    it('restores the plain select', async () => {
        const [{ select, field }] = await mount(sizes('tabindex="3" class="wide"'));
        expect(select.tabIndex).toBe(-1);

        select.removeAttribute('data-controller');
        await waitFor(() => expect(field.isConnected).toBe(false));

        expect(select.isConnected).toBe(true);
        expect(select.className).toBe('wide');
        expect(select.getAttribute('tabindex')).toBe('3');
        expect(document.querySelector('.ux-dropdown')).toBeNull();

        select.focus();
        expect(document.activeElement).toBe(select);

        select.value = 'l';
        expect(() => select.dispatchEvent(new Event('change', { bubbles: true }))).not.toThrow();
    });

    it('removes the tabindex it added when the select had none', async () => {
        const [{ select, field }] = await mount(sizes());

        select.removeAttribute('data-controller');
        await waitFor(() => expect(field.isConnected).toBe(false));

        expect(select.hasAttribute('tabindex')).toBe(false);
    });

    it('stops listening for outside presses and lets another dropdown open', async () => {
        const [first, second] = await mount(sizes() + sizes('id="other"'));
        const removed = vi.spyOn(document, 'removeEventListener');

        first.button.click();
        first.select.remove();
        await waitFor(() => expect(first.field.isConnected).toBe(false));

        expect(removed).toHaveBeenCalledWith('pointerdown', expect.any(Function));

        second.button.click();
        expect(isOpen(second.field)).toBe(true);
    });
});
