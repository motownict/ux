import { Application } from '@hotwired/stimulus';
import { getByRole, waitFor } from '@testing-library/dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DatepickerController from '../../dist/controller.js';

const IDENTIFIER = 'motownict--ux-datepicker--datepicker';
const TODAY = new Date(2027, 0, 15);

let application;

const mount = async (html) => {
    document.body.innerHTML = html;
    const inputs = Array.from(document.querySelectorAll(`[data-controller="${IDENTIFIER}"]`));
    await waitFor(() => {
        for (const input of inputs) {
            expect(input.type).toBe('hidden');
        }
    });

    return inputs.map((input) => {
        const field = input.nextElementSibling;

        return {
            input,
            field,
            button: field.querySelector('.ux-datepicker__button'),
            dialog: getByRole(field, 'dialog', { hidden: true }),
            title: field.querySelector('.ux-datepicker__title'),
            previous: field.querySelector('.ux-datepicker__nav--previous'),
            next: field.querySelector('.ux-datepicker__nav--next'),
            day: (iso) => field.querySelector(`[data-date="${iso}"]`),
            days: () => Array.from(field.querySelectorAll('.ux-datepicker__day')),
        };
    });
};

const value = (name, text) => `data-${IDENTIFIER}-${name}-value="${text}"`;
const picker = (attributes = '') => `<input type="date" name="arrival" data-controller="${IDENTIFIER}" ${attributes}>`;

const press = (element, key, init = {}) => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    element.dispatchEvent(event);

    return event;
};

const isOpen = (field) => field.classList.contains('ux-datepicker--open');
const focused = () => document.activeElement.dataset.date ?? null;
const disabledDates = (days) => days.filter((day) => day.disabled).map((day) => day.dataset.date);
const format = (locale, options, date) => new Intl.DateTimeFormat(locale, options).format(date);
const BUTTON_FORMAT = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' };
const TITLE_FORMAT = { month: 'long', year: 'numeric' };
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(TODAY);
    application = Application.start();
    application.register(IDENTIFIER, DatepickerController);
});

afterEach(async () => {
    document.body.innerHTML = '';
    document.documentElement.removeAttribute('lang');
    await Promise.resolve();
    application.stop();
    vi.useRealTimers();
});

describe('connect', () => {
    it('builds a button and a calendar dialog after the input and keeps the input as the value', async () => {
        const [{ input, field, button, dialog, title, previous, next, days }] = await mount(picker('value="2027-01-12"'));

        expect(field.classList.contains('ux-datepicker')).toBe(true);
        expect(input.isConnected).toBe(true);
        expect(input.name).toBe('arrival');
        expect(input.value).toBe('2027-01-12');

        expect(button.type).toBe('button');
        expect(button.getAttribute('aria-haspopup')).toBe('dialog');
        expect(button.getAttribute('aria-expanded')).toBe('false');
        expect(button.querySelector('svg').getAttribute('aria-hidden')).toBe('true');

        expect(dialog.classList.contains('ux-datepicker__popover')).toBe(true);
        expect(dialog.getAttribute('aria-label')).toBe('Choose a date');
        expect(dialog.hasAttribute('inert')).toBe(true);
        expect(title.getAttribute('aria-live')).toBe('polite');
        expect(title.textContent).toBe('January 2027');
        expect(previous.getAttribute('aria-label')).toBe('Previous month');
        expect(next.getAttribute('aria-label')).toBe('Next month');
        expect(days()).toHaveLength(31);
        expect(days().every((day) => 'button' === day.type)).toBe(true);
    });

    it('lays the days out as a grid of weeks under a row of weekday headers', async () => {
        const [{ field }] = await mount(picker());
        const grid = getByRole(field, 'grid', { hidden: true });
        const headers = Array.from(grid.querySelectorAll('[role="columnheader"]'));
        const weeks = Array.from(grid.querySelectorAll('.ux-datepicker__week'));

        expect(grid.getAttribute('aria-label')).toBe('January 2027');
        expect(headers.map((header) => header.textContent)).toEqual(['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']);
        expect(headers[0].getAttribute('aria-label')).toBe('Monday');
        expect(headers[0].parentElement.getAttribute('role')).toBe('row');

        expect(weeks).toHaveLength(5);
        for (const week of weeks) {
            expect(week.getAttribute('role')).toBe('row');
            expect(week.querySelectorAll('[role="gridcell"]')).toHaveLength(7);
        }
        expect(Array.from(weeks[0].children, (cell) => cell.textContent)).toEqual(['', '', '', '', '1', '2', '3']);
        expect(Array.from(weeks[4].children, (cell) => cell.textContent)).toEqual(['25', '26', '27', '28', '29', '30', '31']);
    });

    it('gives every day its full date as accessible name', async () => {
        const [{ day }] = await mount(picker());

        expect(day('2027-01-12').textContent).toBe('12');
        expect(day('2027-01-12').getAttribute('aria-label')).toBe(
            format('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }, new Date(2027, 0, 12))
        );
        expect(day('2027-01-12').getAttribute('aria-label')).toContain('Tuesday');
    });

    it('leaves the input where it is and connects once, although its type changes', async () => {
        const connects = vi.spyOn(DatepickerController.prototype, 'connect');
        const disconnects = vi.spyOn(DatepickerController.prototype, 'disconnect');
        document.body.innerHTML = `<form>${picker()}</form>`;
        const form = document.querySelector('form');
        const input = form.querySelector('input');
        await waitFor(() => expect(input.type).toBe('hidden'));
        await tick();
        await tick();

        expect(input.parentElement).toBe(form);
        expect(form.querySelectorAll('.ux-datepicker')).toHaveLength(1);
        expect(connects).toHaveBeenCalledTimes(1);
        expect(disconnects).not.toHaveBeenCalled();
    });
});

describe('button text', () => {
    it('shows the placeholder while there is no date', async () => {
        const [{ field, button }] = await mount(picker());
        const text = field.querySelector('.ux-datepicker__value');

        expect(button.textContent).toBe('Choose a date');
        expect(text.classList.contains('ux-datepicker__value--empty')).toBe(true);
    });

    it('takes the placeholder from its value', async () => {
        const [{ button, dialog }] = await mount(picker(value('placeholder', 'Pick a day')));

        expect(button.textContent).toBe('Pick a day');
        expect(dialog.getAttribute('aria-label')).toBe('Pick a day');
    });

    it('shows the date with short weekday, day, short month and year, plain English as en-GB', async () => {
        const [{ field, button }] = await mount(picker('value="2027-01-12"'));
        const date = new Date(2027, 0, 12);

        expect(button.textContent).toBe(format('en-GB', BUTTON_FORMAT, date));
        expect(button.textContent).not.toBe(format('en-US', BUTTON_FORMAT, date));
        expect(button.textContent).toMatch(/^Tue,? 12 Jan 2027$/);
        expect(field.querySelector('.ux-datepicker__value').classList.contains('ux-datepicker__value--empty')).toBe(false);
    });

    it('formats for the language of the page', async () => {
        document.documentElement.lang = 'fr';
        const [{ button, title, field }] = await mount(picker('value="2027-01-12"'));

        expect(button.textContent).toBe(format('fr', BUTTON_FORMAT, new Date(2027, 0, 12)));
        expect(title.textContent).toBe(format('fr', TITLE_FORMAT, new Date(2027, 0, 1)));
        expect(field.querySelector('[role="columnheader"]').getAttribute('aria-label')).toBe('lundi');
    });

    it('lets the locale value win over the language of the page', async () => {
        document.documentElement.lang = 'fr';
        const [{ button }] = await mount(picker(`value="2027-01-12" ${value('locale', 'de')}`));

        expect(button.textContent).toBe(format('de', BUTTON_FORMAT, new Date(2027, 0, 12)));
    });

    it('falls back to the browser locale when the page names one Intl rejects', async () => {
        document.documentElement.lang = 'en_GB';
        const [{ button }] = await mount(picker('value="2027-01-12"'));

        expect(button.textContent).toBe(format(undefined, BUTTON_FORMAT, new Date(2027, 0, 12)));
    });

    it('treats a value that is not a real date as no date', async () => {
        document.body.innerHTML = `<input type="text" value="2027-02-31" data-controller="${IDENTIFIER}">`;
        const input = document.querySelector('input');
        await waitFor(() => expect(input.type).toBe('hidden'));

        expect(input.nextElementSibling.querySelector('.ux-datepicker__button').textContent).toBe('Choose a date');
    });
});

describe('open and close', () => {
    it('opens on click, moves focus into the calendar and closes on a second click', async () => {
        const [{ field, button, dialog }] = await mount(picker('value="2027-01-12"'));

        button.click();
        expect(isOpen(field)).toBe(true);
        expect(button.getAttribute('aria-expanded')).toBe('true');
        expect(dialog.hasAttribute('inert')).toBe(false);
        expect(focused()).toBe('2027-01-12');

        button.click();
        expect(isOpen(field)).toBe(false);
        expect(button.getAttribute('aria-expanded')).toBe('false');
        expect(dialog.hasAttribute('inert')).toBe(true);
    });

    it('opens on the month of the chosen date, or of today without one', async () => {
        const [chosen, empty] = await mount(picker('value="2027-03-09"') + picker());

        chosen.button.click();
        expect(chosen.title.textContent).toBe('March 2027');
        expect(focused()).toBe('2027-03-09');

        empty.button.click();
        expect(empty.title.textContent).toBe('January 2027');
        expect(focused()).toBe('2027-01-15');
    });

    it('opens on the first month that can be chosen when today is before the minimum', async () => {
        const [{ button, title }] = await mount(picker(value('min', '2027-04-10')));

        button.click();

        expect(title.textContent).toBe('April 2027');
        expect(focused()).toBe('2027-04-10');
    });

    it('returns to the month of the chosen date when reopened after browsing', async () => {
        const [{ button, next, title }] = await mount(picker('value="2027-01-12"'));

        button.click();
        next.click();
        expect(title.textContent).toBe('February 2027');
        button.click();
        button.click();

        expect(title.textContent).toBe('January 2027');
    });

    it('has exactly one day in the tab order', async () => {
        const [{ button, days, next }] = await mount(picker('value="2027-01-12"'));

        button.click();
        expect(days().filter((day) => 0 === day.tabIndex).map((day) => day.dataset.date)).toEqual(['2027-01-12']);

        next.click();
        expect(days().filter((day) => 0 === day.tabIndex).map((day) => day.dataset.date)).toEqual(['2027-02-01']);
    });

    it('closes on a pointer press outside, not on one inside', async () => {
        const [{ field, button, dialog }] = await mount(`${picker()}<p id="outside">Elsewhere</p>`);

        button.click();
        dialog.dispatchEvent(new Event('pointerdown', { bubbles: true }));
        expect(isOpen(field)).toBe(true);

        document.getElementById('outside').dispatchEvent(new Event('pointerdown', { bubbles: true }));
        expect(isOpen(field)).toBe(false);
    });

    it('closes when focus lands outside', async () => {
        const [{ field, button }] = await mount(`${picker()}<button id="outside">Elsewhere</button>`);

        button.click();
        document.getElementById('outside').focus();

        expect(isOpen(field)).toBe(false);
    });

    it('keeps only one calendar open at a time', async () => {
        const [first, second] = await mount(picker() + picker('id="other"'));

        first.button.click();
        second.button.click();

        expect(isOpen(first.field)).toBe(false);
        expect(first.button.getAttribute('aria-expanded')).toBe('false');
        expect(isOpen(second.field)).toBe(true);
    });

    it('opens upward when there is no room below and enough above', async () => {
        const [{ field, button, dialog }] = await mount(picker());
        Object.defineProperty(dialog, 'offsetHeight', { value: 320 });
        vi.spyOn(field, 'getBoundingClientRect').mockReturnValue({ top: 600, bottom: 646 });
        vi.stubGlobal('innerHeight', 700);

        button.click();
        expect(field.classList.contains('ux-datepicker--up')).toBe(true);

        button.click();
        field.getBoundingClientRect.mockReturnValue({ top: 100, bottom: 146 });
        button.click();
        expect(field.classList.contains('ux-datepicker--up')).toBe(false);

        vi.unstubAllGlobals();
    });
});

describe('choosing', () => {
    it('writes the ISO date to the input, fires a bubbling change, closes and returns focus', async () => {
        const [{ input, field, button, day }] = await mount(picker());
        const changes = vi.fn();
        document.body.addEventListener('change', changes);

        button.click();
        day('2027-01-28').click();

        expect(input.value).toBe('2027-01-28');
        expect(changes).toHaveBeenCalledTimes(1);
        expect(changes.mock.calls[0][0].target).toBe(input);
        expect(button.textContent).toBe(format('en-GB', BUTTON_FORMAT, new Date(2027, 0, 28)));
        expect(isOpen(field)).toBe(false);
        expect(document.activeElement).toBe(button);

        document.body.removeEventListener('change', changes);
    });

    it('marks the chosen day with aria-selected and today with aria-current', async () => {
        const [{ button, day, days }] = await mount(picker('value="2027-01-12"'));
        const selected = () => days().filter((each) => 'true' === each.parentElement.getAttribute('aria-selected'));

        expect(selected().map((each) => each.dataset.date)).toEqual(['2027-01-12']);
        expect(day('2027-01-13').parentElement.getAttribute('aria-selected')).toBe('false');
        expect(day('2027-01-12').parentElement.getAttribute('role')).toBe('gridcell');

        expect(days().filter((each) => each.classList.contains('ux-datepicker__day--today'))).toEqual([day('2027-01-15')]);
        expect(day('2027-01-15').getAttribute('aria-current')).toBe('date');
        expect(day('2027-01-12').hasAttribute('aria-current')).toBe(false);

        button.click();
        day('2027-01-20').click();

        expect(selected().map((each) => each.dataset.date)).toEqual(['2027-01-20']);
    });

    it.each([['America/Los_Angeles'], ['Pacific/Kiritimati'], ['UTC']])('writes the day that was chosen in the timezone %s', async (zone) => {
        const initialZone = process.env.TZ;
        process.env.TZ = zone;
        try {
            vi.setSystemTime(new Date(2027, 0, 15));
            const [{ input, button, day, title }] = await mount(picker('value="2027-03-01"'));

            expect(button.textContent).toBe(format('en-GB', BUTTON_FORMAT, new Date(2027, 2, 1)));
            expect(button.textContent).toMatch(/^Mon,? 1 Mar 2027$/);

            button.click();
            expect(title.textContent).toBe('March 2027');
            expect(day('2027-03-01').textContent).toBe('1');
            day('2027-03-31').click();
            expect(input.value).toBe('2027-03-31');

            button.click();
            day('2027-03-01').click();
            expect(input.value).toBe('2027-03-01');
        } finally {
            if (undefined === initialZone) {
                delete process.env.TZ;
            } else {
                process.env.TZ = initialZone;
            }
        }
    });
});

describe('limits', () => {
    it('has no limits by default', async () => {
        const [{ previous, next, days }] = await mount(picker());

        expect(disabledDates(days())).toEqual([]);
        expect(previous.disabled).toBe(false);
        expect(next.disabled).toBe(false);
    });

    it('disables the days before today and the previous arrow with min "today"', async () => {
        const [{ button, previous, next, days, day }] = await mount(picker(value('min', 'today')));

        expect(days().filter((each) => each.disabled)).toHaveLength(14);
        expect(day('2027-01-14').disabled).toBe(true);
        expect(day('2027-01-15').disabled).toBe(false);
        expect(day('2027-01-14').parentElement.hasAttribute('aria-selected')).toBe(false);
        expect(previous.disabled).toBe(true);
        expect(next.disabled).toBe(false);

        button.click();
        next.click();
        expect(previous.disabled).toBe(false);
    });

    it('disables the days outside a minimum and a maximum date, and the arrows past them', async () => {
        const [{ button, previous, next, days, title }] = await mount(
            picker(`${value('min', '2027-01-10')} ${value('max', '2027-02-05')}`)
        );

        expect(disabledDates(days())).toEqual(Array.from({ length: 9 }, (_, index) => `2027-01-0${index + 1}`));
        expect(previous.disabled).toBe(true);
        expect(next.disabled).toBe(false);

        button.click();
        next.click();
        expect(title.textContent).toBe('February 2027');
        expect(days().filter((each) => !each.disabled).map((each) => each.dataset.date)).toEqual([
            '2027-02-01',
            '2027-02-02',
            '2027-02-03',
            '2027-02-04',
            '2027-02-05',
        ]);
        expect(previous.disabled).toBe(false);
        expect(next.disabled).toBe(true);
    });

    it('reads the limits from the min and max attributes of the input', async () => {
        const [{ day, next }] = await mount(picker('min="2027-01-10" max="2027-01-20"'));

        expect(day('2027-01-09').disabled).toBe(true);
        expect(day('2027-01-10').disabled).toBe(false);
        expect(day('2027-01-20').disabled).toBe(false);
        expect(day('2027-01-21').disabled).toBe(true);
        expect(next.disabled).toBe(true);
    });

    it('lets the values win over the attributes, and "none" lift a limit', async () => {
        const [{ day }] = await mount(picker(`min="2027-01-10" max="2027-01-20" ${value('min', 'none')} ${value('max', '2027-01-25')}`));

        expect(day('2027-01-01').disabled).toBe(false);
        expect(day('2027-01-25').disabled).toBe(false);
        expect(day('2027-01-26').disabled).toBe(true);
    });

    it('does not choose a disabled day', async () => {
        const [{ input, field, button, day }] = await mount(picker(value('min', 'today')));
        const changes = vi.fn();
        input.addEventListener('change', changes);

        button.click();
        day('2027-01-05').click();

        expect(input.value).toBe('');
        expect(changes).not.toHaveBeenCalled();
        expect(isOpen(field)).toBe(true);
    });

    it('follows a limit that changes later', async () => {
        const [{ input, day }] = await mount(picker());

        input.setAttribute(`data-${IDENTIFIER}-min-value`, '2027-01-10');
        await waitFor(() => expect(day('2027-01-09').disabled).toBe(true));

        input.setAttribute('max', '2027-01-20');
        await waitFor(() => expect(day('2027-01-21').disabled).toBe(true));
    });
});

describe('month navigation', () => {
    it('shows the next and the previous month with the arrows, across a year', async () => {
        const [{ button, previous, next, title, days, field }] = await mount(picker());
        const grid = getByRole(field, 'grid', { hidden: true });

        button.click();
        next.click();
        expect(title.textContent).toBe('February 2027');
        expect(grid.getAttribute('aria-label')).toBe('February 2027');
        expect(days()).toHaveLength(28);
        expect(field.querySelector('.ux-datepicker__week').children[0].textContent).toBe('1');

        previous.click();
        previous.click();
        expect(title.textContent).toBe('December 2026');
        expect(days()).toHaveLength(31);
        expect(days()[0].dataset.date).toBe('2026-12-01');
    });

    it('stays open and restarts the animation of the days', async () => {
        const [{ field, button, next }] = await mount(picker());
        const days = field.querySelector('.ux-datepicker__days');

        button.click();
        expect(days.classList.contains('ux-datepicker__days--swap')).toBe(false);
        next.click();

        expect(isOpen(field)).toBe(true);
        expect(days.classList.contains('ux-datepicker__days--swap')).toBe(true);
    });

    it('moves focus to a day when the arrow that was pressed becomes disabled', async () => {
        const [{ button, next }] = await mount(picker(value('max', '2027-02-10')));

        button.click();
        next.focus();
        next.click();

        expect(next.disabled).toBe(true);
        expect(focused()).toBe('2027-02-01');
    });
});

describe('week start', () => {
    it('starts the week on Monday by default', async () => {
        const [{ field }] = await mount(picker());

        expect(field.querySelector('[role="columnheader"]').textContent).toBe('Mo');
        expect(Array.from(field.querySelector('.ux-datepicker__week').children, (cell) => cell.textContent)).toEqual([
            '',
            '',
            '',
            '',
            '1',
            '2',
            '3',
        ]);
    });

    it.each([
        [0, ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'], ['', '', '', '', '', '1', '2'], 6],
        [6, ['Sa', 'Su', 'Mo', 'Tu', 'We', 'Th', 'Fr'], ['', '', '', '', '', '', '1'], 6],
        [5, ['Fr', 'Sa', 'Su', 'Mo', 'Tu', 'We', 'Th'], ['1', '2', '3', '4', '5', '6', '7'], 5],
    ])('starts the week on day %i', async (weekStart, headers, firstWeek, weekCount) => {
        const [{ field }] = await mount(picker(value('week-start', weekStart)));

        expect(Array.from(field.querySelectorAll('[role="columnheader"]'), (header) => header.textContent)).toEqual(headers);
        expect(Array.from(field.querySelector('.ux-datepicker__week').children, (cell) => cell.textContent)).toEqual(firstWeek);
        expect(field.querySelectorAll('.ux-datepicker__week')).toHaveLength(weekCount);
    });
});

describe('keyboard', () => {
    it.each([['Enter'], [' ']])('opens with %j on the button and closes with it again', async (key) => {
        const [{ field, button }] = await mount(picker('value="2027-01-12"'));

        button.focus();
        const opening = press(button, key);

        expect(opening.defaultPrevented).toBe(true);
        expect(isOpen(field)).toBe(true);
        expect(focused()).toBe('2027-01-12');

        press(button, key);
        expect(isOpen(field)).toBe(false);
    });

    it('moves a day with ArrowLeft and ArrowRight and a week with ArrowUp and ArrowDown', async () => {
        const [{ button }] = await mount(picker('value="2027-01-12"'));
        button.click();

        expect(press(document.activeElement, 'ArrowRight').defaultPrevented).toBe(true);
        expect(focused()).toBe('2027-01-13');
        press(document.activeElement, 'ArrowLeft');
        press(document.activeElement, 'ArrowLeft');
        expect(focused()).toBe('2027-01-11');
        press(document.activeElement, 'ArrowDown');
        expect(focused()).toBe('2027-01-18');
        press(document.activeElement, 'ArrowUp');
        press(document.activeElement, 'ArrowUp');
        expect(focused()).toBe('2027-01-04');
        expect(document.activeElement.tabIndex).toBe(0);
    });

    it('crosses into the adjacent month with the arrows', async () => {
        const [{ button, title }] = await mount(picker('value="2027-01-31"'));
        button.click();

        press(document.activeElement, 'ArrowRight');
        expect(title.textContent).toBe('February 2027');
        expect(focused()).toBe('2027-02-01');

        press(document.activeElement, 'ArrowLeft');
        expect(title.textContent).toBe('January 2027');
        expect(focused()).toBe('2027-01-31');

        press(document.activeElement, 'ArrowDown');
        expect(focused()).toBe('2027-02-07');

        press(document.activeElement, 'ArrowUp');
        press(document.activeElement, 'ArrowUp');
        expect(title.textContent).toBe('January 2027');
        expect(focused()).toBe('2027-01-24');
    });

    it('crosses into the previous year', async () => {
        const [{ button, title }] = await mount(picker('value="2027-01-01"'));
        button.click();

        press(document.activeElement, 'ArrowLeft');

        expect(title.textContent).toBe('December 2026');
        expect(focused()).toBe('2026-12-31');
    });

    it('does not move onto a day outside the limits', async () => {
        const [{ button }] = await mount(picker(`value="2027-01-12" ${value('min', '2027-01-10')} ${value('max', '2027-01-14')}`));
        button.click();

        press(document.activeElement, 'ArrowUp');
        expect(focused()).toBe('2027-01-12');
        press(document.activeElement, 'ArrowDown');
        expect(focused()).toBe('2027-01-12');

        press(document.activeElement, 'ArrowLeft');
        press(document.activeElement, 'ArrowLeft');
        press(document.activeElement, 'ArrowLeft');
        expect(focused()).toBe('2027-01-10');

        for (let presses = 0; presses < 6; presses++) {
            press(document.activeElement, 'ArrowRight');
        }
        expect(focused()).toBe('2027-01-14');
    });

    it('changes month with PageUp and PageDown, keeping the day or taking the last one', async () => {
        const [{ button, title }] = await mount(picker('value="2027-01-31"'));
        button.click();

        expect(press(document.activeElement, 'PageDown').defaultPrevented).toBe(true);
        expect(title.textContent).toBe('February 2027');
        expect(focused()).toBe('2027-02-28');

        press(document.activeElement, 'PageDown');
        expect(focused()).toBe('2027-03-28');

        press(document.activeElement, 'PageUp');
        press(document.activeElement, 'PageUp');
        press(document.activeElement, 'PageUp');
        expect(title.textContent).toBe('December 2026');
        expect(focused()).toBe('2026-12-28');
    });

    it('changes year with Shift and PageUp or PageDown', async () => {
        const [{ button, title }] = await mount(picker('value="2027-01-12"'));
        button.click();

        press(document.activeElement, 'PageDown', { shiftKey: true });
        expect(title.textContent).toBe('January 2028');
        expect(focused()).toBe('2028-01-12');

        press(document.activeElement, 'PageUp', { shiftKey: true });
        press(document.activeElement, 'PageUp', { shiftKey: true });
        expect(focused()).toBe('2026-01-12');
    });

    it('stops PageUp and PageDown at the limits', async () => {
        const [{ button, title }] = await mount(picker(`value="2027-01-20" ${value('min', '2027-01-10')} ${value('max', '2027-02-05')}`));
        button.click();

        press(document.activeElement, 'PageUp');
        expect(title.textContent).toBe('January 2027');
        expect(focused()).toBe('2027-01-10');

        press(document.activeElement, 'PageDown');
        expect(title.textContent).toBe('February 2027');
        expect(focused()).toBe('2027-02-05');
    });

    it('goes to the start and the end of the week with Home and End', async () => {
        const [{ button }] = await mount(picker('value="2027-01-13"'));
        button.click();

        expect(press(document.activeElement, 'Home').defaultPrevented).toBe(true);
        expect(focused()).toBe('2027-01-11');
        press(document.activeElement, 'End');
        expect(focused()).toBe('2027-01-17');
        press(document.activeElement, 'End');
        expect(focused()).toBe('2027-01-17');
    });

    it('follows the week start with Home and End, into the adjacent month when the week continues there', async () => {
        const [{ button, title }] = await mount(picker(`value="2027-01-01" ${value('week-start', 0)}`));
        button.click();

        press(document.activeElement, 'End');
        expect(focused()).toBe('2027-01-02');

        press(document.activeElement, 'Home');
        expect(title.textContent).toBe('December 2026');
        expect(focused()).toBe('2026-12-27');
    });

    it.each([['Enter'], [' ']])('chooses the focused day with %j', async (key) => {
        const [{ input, field, button }] = await mount(picker('value="2027-01-12"'));
        const changes = vi.fn();
        input.addEventListener('change', changes);
        button.click();

        press(document.activeElement, 'ArrowRight');
        const choosing = press(document.activeElement, key);

        expect(choosing.defaultPrevented).toBe(true);
        expect(input.value).toBe('2027-01-13');
        expect(changes).toHaveBeenCalledTimes(1);
        expect(isOpen(field)).toBe(false);
        expect(document.activeElement).toBe(button);
    });

    it('closes with Escape, returns focus and keeps the value', async () => {
        const [{ input, field, button }] = await mount(picker('value="2027-01-12"'));
        button.click();

        press(document.activeElement, 'ArrowRight');
        press(document.activeElement, 'Escape');

        expect(isOpen(field)).toBe(false);
        expect(document.activeElement).toBe(button);
        expect(input.value).toBe('2027-01-12');
    });

    it('closes with Escape from an arrow button too', async () => {
        const [{ field, button, next }] = await mount(picker());
        button.click();
        next.focus();

        press(next, 'Escape');

        expect(isOpen(field)).toBe(false);
        expect(document.activeElement).toBe(button);
    });

    it('leaves and closes with Tab from the day, letting the browser move on from the button', async () => {
        const [{ input, field, button }] = await mount(picker('value="2027-01-12"'));
        button.click();

        const leaving = press(document.activeElement, 'Tab');

        expect(leaving.defaultPrevented).toBe(false);
        expect(isOpen(field)).toBe(false);
        expect(document.activeElement).toBe(button);
        expect(input.value).toBe('2027-01-12');
    });

    it('leaves and closes with Shift and Tab from the first arrow, stopping on the button', async () => {
        const [{ field, button, previous }] = await mount(picker());
        button.click();
        previous.focus();

        const leaving = press(previous, 'Tab', { shiftKey: true });

        expect(leaving.defaultPrevented).toBe(true);
        expect(isOpen(field)).toBe(false);
        expect(document.activeElement).toBe(button);
    });

    it('stays open while Tab moves between the arrows and the day', async () => {
        const [{ field, button, previous, next }] = await mount(picker());
        button.click();

        previous.focus();
        expect(press(previous, 'Tab').defaultPrevented).toBe(false);
        next.focus();
        press(next, 'Tab', { shiftKey: true });
        press(field.querySelector('.ux-datepicker__day[tabindex="0"]'), 'Tab', { shiftKey: true });

        expect(isOpen(field)).toBe(true);
    });

    it('treats the next arrow as the first stop when the previous one is disabled', async () => {
        const [{ field, button, next }] = await mount(picker(value('min', 'today')));
        button.click();
        next.focus();

        press(next, 'Tab', { shiftKey: true });

        expect(isOpen(field)).toBe(false);
        expect(document.activeElement).toBe(button);
    });

    it('closes with Tab on the button', async () => {
        const [{ field, button }] = await mount(picker());
        button.click();
        button.focus();

        press(button, 'Tab');

        expect(isOpen(field)).toBe(false);
    });
});

describe('label', () => {
    it('names the button and the dialog after a label wrapped around the input', async () => {
        const [{ button, dialog, day }] = await mount(`<label><span>Arrival</span> ${picker()}</label>`);

        expect(button.getAttribute('aria-label')).toBe('Arrival, Choose a date');
        expect(dialog.getAttribute('aria-label')).toBe('Arrival');

        button.click();
        day('2027-01-28').click();

        expect(button.getAttribute('aria-label')).toBe(`Arrival, ${format('en-GB', BUTTON_FORMAT, new Date(2027, 0, 28))}`);
    });

    it('moves focus to the button, without opening, when the label is clicked', async () => {
        const [wrapped, pointed] = await mount(
            `<label><span id="text">Arrival</span> ${picker()}</label><label for="leave">Departure</label>${picker('id="leave"')}`
        );

        document.getElementById('text').click();
        expect(document.activeElement).toBe(wrapped.button);
        expect(isOpen(wrapped.field)).toBe(false);

        document.querySelector('label[for="leave"]').click();
        expect(document.activeElement).toBe(pointed.button);
        expect(pointed.button.getAttribute('aria-label')).toBe('Departure, Choose a date');
    });

    it('stays open when a press lands between the days of a calendar inside a label', async () => {
        const [{ field, button, title, next }] = await mount(`<label><span>Arrival</span> ${picker()}</label>`);

        button.click();
        title.click();
        field.querySelector('[role="columnheader"]').click();
        expect(isOpen(field)).toBe(true);

        next.click();
        expect(isOpen(field)).toBe(true);
        expect(title.textContent).toBe('February 2027');
    });

    it('uses the aria-label of the input before a label element', async () => {
        const [{ button }] = await mount(`<label>Arrival ${picker('aria-label="Day of arrival"')}</label>`);

        expect(button.getAttribute('aria-label')).toBe('Day of arrival, Choose a date');
    });

    it('leaves the button named by its text when there is no label', async () => {
        const [{ button }] = await mount(picker());

        expect(button.hasAttribute('aria-label')).toBe(false);
    });
});

describe('external change', () => {
    it('redraws when the input changes from outside', async () => {
        const [{ input, button, day, title }] = await mount(picker('value="2027-01-12"'));

        input.value = '2027-01-20';
        input.dispatchEvent(new Event('change', { bubbles: true }));

        expect(button.textContent).toBe(format('en-GB', BUTTON_FORMAT, new Date(2027, 0, 20)));
        expect(day('2027-01-20').parentElement.getAttribute('aria-selected')).toBe('true');
        expect(day('2027-01-12').parentElement.getAttribute('aria-selected')).toBe('false');

        input.value = '2027-05-03';
        input.dispatchEvent(new Event('change', { bubbles: true }));
        button.click();

        expect(title.textContent).toBe('May 2027');
    });

    it('redraws when the value is set without an event', async () => {
        const [{ input, button }] = await mount(picker('value="2027-01-12"'));

        input.value = '2027-01-20';

        await waitFor(() => expect(button.textContent).toBe(format('en-GB', BUTTON_FORMAT, new Date(2027, 0, 20))));
    });

    it('shows the placeholder again when the value is cleared', async () => {
        const [{ input, button }] = await mount(picker('value="2027-01-12"'));

        input.value = '';
        input.dispatchEvent(new Event('change', { bubbles: true }));

        expect(button.textContent).toBe('Choose a date');
    });

    it('keeps focus in the calendar when it is redrawn while open', async () => {
        const [{ input, button }] = await mount(picker('value="2027-01-12"'));
        button.click();
        press(document.activeElement, 'ArrowRight');

        input.setAttribute('max', '2027-01-25');
        await tick();

        expect(focused()).toBe('2027-01-13');
    });
});

describe('disabled', () => {
    it.each([['disabled'], ['readonly']])('disables the button of a %s input and never opens', async (attribute) => {
        const [{ field, button }] = await mount(picker(attribute));

        expect(button.disabled).toBe(true);

        button.click();
        press(button, 'Enter');

        expect(isOpen(field)).toBe(false);
    });

    it('follows the input when it is disabled or enabled later, closing an open calendar', async () => {
        const [{ input, field, button }] = await mount(picker());

        button.click();
        input.disabled = true;
        await waitFor(() => expect(button.disabled).toBe(true));
        expect(isOpen(field)).toBe(false);

        input.disabled = false;
        await waitFor(() => expect(button.disabled).toBe(false));

        input.readOnly = true;
        await waitFor(() => expect(button.disabled).toBe(true));
    });
});

describe('disconnect', () => {
    it('restores the plain date input and keeps its value', async () => {
        const [{ input, field, button, day }] = await mount(picker('value="2027-01-12" class="wide"'));
        button.click();
        day('2027-01-20').click();

        input.removeAttribute('data-controller');
        await waitFor(() => expect(field.isConnected).toBe(false));

        expect(input.isConnected).toBe(true);
        expect(input.type).toBe('date');
        expect(input.value).toBe('2027-01-20');
        expect(input.className).toBe('wide');
        expect(document.querySelector('.ux-datepicker')).toBeNull();

        input.value = '2027-01-21';
        expect(() => input.dispatchEvent(new Event('change', { bubbles: true }))).not.toThrow();
    });

    it('connects again cleanly after a disconnect, once', async () => {
        const connects = vi.spyOn(DatepickerController.prototype, 'connect');
        const disconnects = vi.spyOn(DatepickerController.prototype, 'disconnect');
        const [{ input, field }] = await mount(picker('value="2027-01-12"'));

        input.removeAttribute('data-controller');
        await waitFor(() => expect(field.isConnected).toBe(false));
        expect(input.type).toBe('date');

        input.setAttribute('data-controller', IDENTIFIER);
        await waitFor(() => expect(input.type).toBe('hidden'));
        await tick();
        await tick();

        expect(connects).toHaveBeenCalledTimes(2);
        expect(disconnects).toHaveBeenCalledTimes(1);
        expect(document.querySelectorAll('.ux-datepicker')).toHaveLength(1);
        expect(input.value).toBe('2027-01-12');

        const button = input.nextElementSibling.querySelector('.ux-datepicker__button');
        button.click();
        input.nextElementSibling.querySelector('[data-date="2027-01-14"]').click();
        expect(input.value).toBe('2027-01-14');
    });

    it('stops listening on the document and the label, and lets another calendar open', async () => {
        const [first, second] = await mount(`<label id="label">Arrival ${picker()}</label>${picker('id="other"')}`);
        const removed = vi.spyOn(document, 'removeEventListener');
        const label = document.getElementById('label');

        first.button.click();
        first.input.removeAttribute('data-controller');
        await waitFor(() => expect(first.field.isConnected).toBe(false));

        expect(removed).toHaveBeenCalledWith('pointerdown', expect.any(Function));
        expect(removed).toHaveBeenCalledWith('focusin', expect.any(Function));

        const click = new MouseEvent('click', { bubbles: true, cancelable: true });
        label.dispatchEvent(click);
        expect(click.defaultPrevented).toBe(false);

        second.button.click();
        expect(isOpen(second.field)).toBe(true);
    });
});
