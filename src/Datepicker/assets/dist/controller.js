/*
 * Hand-written ES module: there is no build step, this file is what the browser loads.
 *
 * https://symfony.com/doc/current/frontend/create_ux_bundle.html ("You can either write raw JS in this
 * dist/controller.js file…"). The default export is required by the loader StimulusBundle generates
 * (symfony/stimulus-bundle src/AssetMapper/StimulusLoaderJavaScriptCompiler.php: "import controller_N from …").
 *
 * Roles and keys follow the WAI-ARIA Authoring Practices "Date Picker Dialog" example:
 * https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/
 * One difference is deliberate: the dialog is not modal, Tab leaves it and closes it.
 */
import { Controller } from '@hotwired/stimulus';

const VIEWPORT_MARGIN_PX = 16;
const DAYS_IN_WEEK = 7;
const MONTHS_IN_YEAR = 12;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_STEPS = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -DAYS_IN_WEEK, ArrowDown: DAYS_IN_WEEK };
const ICON =
    '<svg class="ux-datepicker__icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true">' +
    '<rect x="1.7" y="2.7" width="12.6" height="11.6" rx="2.2"/><path d="M1.7 6.4h12.6M5 1v3M11 1v3"/></svg>';

let openDatepicker = null;

function create(tag, className, text = null) {
    const node = document.createElement(tag);
    node.className = className;
    if (null !== text) {
        node.textContent = text;
    }

    return node;
}

/*
 * Dates are only ever built from local year, month and day parts. new Date('YYYY-MM-DD') reads the text as
 * UTC and toISOString() writes UTC, so either one shifts the day in every timezone that is not UTC.
 */
function parseIso(text) {
    const match = ISO_DATE.exec(text ?? '');
    if (null === match) {
        return null;
    }

    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));

    return date.getMonth() === Number(match[2]) - 1 ? date : null;
}

function formatIso(date) {
    const pad = (number, length) => String(number).padStart(length, '0');

    return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1, 2)}-${pad(date.getDate(), 2)}`;
}

function addDays(date, days) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** The same day of another month, or that month's last day when it is shorter. */
function addMonths(date, months) {
    const lastDay = new Date(date.getFullYear(), date.getMonth() + months + 1, 0).getDate();

    return new Date(date.getFullYear(), date.getMonth() + months, Math.min(date.getDate(), lastDay));
}

function firstOfMonth(date) {
    return new Date(date.getFullYear(), date.getMonth(), 1);
}

export default class extends Controller {
    static values = {
        min: String,
        max: String,
        weekStart: { type: Number, default: 1 },
        locale: String,
        placeholder: { type: String, default: 'Choose a date' },
        previousLabel: { type: String, default: 'Previous month' },
        nextLabel: { type: String, default: 'Next month' },
    };

    connect() {
        const input = this.element;

        // Read before the input becomes hidden: a hidden input has no labels.
        this.labels = Array.from(input.labels ?? []);
        this.labelText = input.getAttribute('aria-label') || this.labels[0]?.textContent.trim() || '';

        this.value = create('span', 'ux-datepicker__value');
        this.button = create('button', 'ux-datepicker__button');
        this.button.type = 'button';
        this.button.setAttribute('aria-haspopup', 'dialog');
        this.button.setAttribute('aria-expanded', 'false');
        this.button.append(this.value);
        this.button.insertAdjacentHTML('beforeend', ICON);

        this.previous = create('button', 'ux-datepicker__nav ux-datepicker__nav--previous');
        this.next = create('button', 'ux-datepicker__nav ux-datepicker__nav--next');
        this.previous.type = 'button';
        this.next.type = 'button';
        this.title = create('div', 'ux-datepicker__title');
        this.title.setAttribute('aria-live', 'polite');
        const header = create('div', 'ux-datepicker__header');
        header.append(this.previous, this.title, this.next);

        this.weekdays = create('div', 'ux-datepicker__weekdays');
        this.weekdays.setAttribute('role', 'row');
        this.days = create('div', 'ux-datepicker__days');
        this.days.setAttribute('role', 'rowgroup');
        this.grid = create('div', 'ux-datepicker__grid');
        this.grid.setAttribute('role', 'grid');
        this.grid.append(this.weekdays, this.days);

        this.popover = create('div', 'ux-datepicker__popover');
        this.popover.setAttribute('role', 'dialog');
        this.popover.toggleAttribute('inert', true);
        this.popover.append(header, this.grid);

        this.field = create('div', 'ux-datepicker');
        this.field.append(this.button, this.popover);

        this.view = firstOfMonth(this.selected ?? this.today);
        this.focusDate = null;

        /*
         * The input itself is never moved: Stimulus disconnects and reconnects a controller element that is
         * removed and re-inserted. Changing its type is safe: Stimulus does see every attribute change on
         * the element (ElementObserver observes { attributes: true } in @hotwired/stimulus dist/stimulus.js),
         * but only compares the data-controller tokens again, and those are unchanged.
         */
        input.after(this.field);
        this.initialType = input.getAttribute('type');
        input.type = 'hidden';

        this.button.addEventListener('click', this.toggle);
        this.previous.addEventListener('click', this.showPreviousMonth);
        this.next.addEventListener('click', this.showNextMonth);
        this.days.addEventListener('click', this.chooseClickedDay);
        this.field.addEventListener('keydown', this.key);
        input.addEventListener('change', this.draw);
        this.labels.forEach((label) => label.addEventListener('click', this.focusFromLabel));
        document.addEventListener('pointerdown', this.closeWhenOutside);
        document.addEventListener('focusin', this.closeWhenOutside);
        // Every option is an attribute of the input (value, min, max, disabled, readonly, the Stimulus values).
        this.attributeObserver = new MutationObserver(this.draw);
        this.attributeObserver.observe(input, { attributes: true });

        this.draw();
    }

    disconnect() {
        const input = this.element;

        this.close();
        this.attributeObserver.disconnect();
        document.removeEventListener('pointerdown', this.closeWhenOutside);
        document.removeEventListener('focusin', this.closeWhenOutside);
        this.labels.forEach((label) => label.removeEventListener('click', this.focusFromLabel));
        input.removeEventListener('change', this.draw);

        this.field.remove();
        if (null === this.initialType) {
            input.removeAttribute('type');
        } else {
            input.setAttribute('type', this.initialType);
        }
    }

    get isOpen() {
        return this.field.classList.contains('ux-datepicker--open');
    }

    get isDisabled() {
        return this.element.disabled || this.element.readOnly;
    }

    get selected() {
        return parseIso(this.element.value);
    }

    get today() {
        const now = new Date();

        return new Date(now.getFullYear(), now.getMonth(), now.getDate());
    }

    get min() {
        return this.limit(this.hasMinValue ? this.minValue : this.element.getAttribute('min'));
    }

    get max() {
        return this.limit(this.hasMaxValue ? this.maxValue : this.element.getAttribute('max'));
    }

    get weekStart() {
        const day = Number.isFinite(this.weekStartValue) ? Math.trunc(this.weekStartValue) : 1;

        return ((day % DAYS_IN_WEEK) + DAYS_IN_WEEK) % DAYS_IN_WEEK;
    }

    /** A locale Intl accepts, or undefined (the browser's own) when the page names one it rejects. */
    get locale() {
        const tag = this.localeValue || document.documentElement.lang || 'en';
        const locale = 'en' === tag ? 'en-GB' : tag;

        try {
            Intl.DateTimeFormat.supportedLocalesOf(locale);
        } catch {
            return undefined;
        }

        return locale;
    }

    limit(text) {
        return 'today' === text ? this.today : parseIso(text);
    }

    isSelectable(date) {
        const { min, max } = this;

        return (null === min || date >= min) && (null === max || date <= max);
    }

    /** The nearest date inside the limits. */
    clamp(date) {
        const { min, max } = this;
        if (null !== min && date < min) {
            return min;
        }

        return null !== max && date > max ? max : date;
    }

    draw = () => {
        const selected = this.selected;
        const text =
            null === selected
                ? this.placeholderValue
                : new Intl.DateTimeFormat(this.locale, {
                      weekday: 'short',
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                  }).format(selected);

        this.value.textContent = text;
        this.value.classList.toggle('ux-datepicker__value--empty', null === selected);
        if ('' === this.labelText) {
            this.button.removeAttribute('aria-label');
        } else {
            this.button.setAttribute('aria-label', `${this.labelText}, ${text}`);
        }
        this.popover.setAttribute('aria-label', this.labelText || this.placeholderValue);
        this.previous.setAttribute('aria-label', this.previousLabelValue);
        this.next.setAttribute('aria-label', this.nextLabelValue);

        this.button.disabled = this.isDisabled;
        if (this.isDisabled) {
            this.close();
        }

        this.drawWeekdays();
        this.drawMonth();
    };

    drawWeekdays() {
        const short = new Intl.DateTimeFormat(this.locale, { weekday: 'short' });
        const long = new Intl.DateTimeFormat(this.locale, { weekday: 'long' });

        this.weekdays.replaceChildren(
            ...Array.from({ length: DAYS_IN_WEEK }, (_, index) => {
                // 7 January 2024 was a Sunday, day 0 of the week.
                const date = new Date(2024, 0, DAYS_IN_WEEK + this.weekStart + index);
                const weekday = create('div', 'ux-datepicker__weekday', short.format(date).slice(0, 2));
                weekday.setAttribute('role', 'columnheader');
                weekday.setAttribute('aria-label', long.format(date));

                return weekday;
            })
        );
    }

    drawMonth() {
        const year = this.view.getFullYear();
        const month = this.view.getMonth();
        const { min, max, today, selected } = this;
        const label = new Intl.DateTimeFormat(this.locale, {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
        });
        const hadFocus = this.days.contains(document.activeElement);

        this.title.textContent = new Intl.DateTimeFormat(this.locale, { month: 'long', year: 'numeric' }).format(this.view);
        this.grid.setAttribute('aria-label', this.title.textContent);
        this.previous.disabled = null !== min && new Date(year, month, 0) < min;
        this.next.disabled = null !== max && new Date(year, month + 1, 1) > max;

        const leading = (this.view.getDay() - this.weekStart + DAYS_IN_WEEK) % DAYS_IN_WEEK;
        const dayCount = new Date(year, month + 1, 0).getDate();
        const weeks = [];
        const buttons = [];

        for (let slot = 0; slot < leading + dayCount || 0 !== slot % DAYS_IN_WEEK; slot++) {
            if (0 === slot % DAYS_IN_WEEK) {
                weeks.push(create('div', 'ux-datepicker__week'));
                weeks.at(-1).setAttribute('role', 'row');
            }

            const cell = create('div', 'ux-datepicker__cell');
            cell.setAttribute('role', 'gridcell');
            weeks.at(-1).append(cell);

            const dayOfMonth = slot - leading + 1;
            if (dayOfMonth < 1 || dayOfMonth > dayCount) {
                continue;
            }

            const date = new Date(year, month, dayOfMonth);
            const button = create('button', 'ux-datepicker__day', String(dayOfMonth));
            button.type = 'button';
            button.tabIndex = -1;
            button.dataset.date = formatIso(date);
            button.setAttribute('aria-label', label.format(date));
            button.disabled = !this.isSelectable(date);
            if (date.getTime() === today.getTime()) {
                button.classList.add('ux-datepicker__day--today');
                button.setAttribute('aria-current', 'date');
            }
            if (!button.disabled) {
                cell.setAttribute('aria-selected', date.getTime() === selected?.getTime() ? 'true' : 'false');
            }
            cell.append(button);
            buttons.push(button);
        }

        this.days.replaceChildren(...weeks);

        const wanted = this.focusDate ?? selected ?? today;
        const tabStop =
            buttons.find((button) => !button.disabled && button.dataset.date === formatIso(wanted)) ??
            buttons.find((button) => !button.disabled);
        if (undefined !== tabStop) {
            tabStop.tabIndex = 0;
        }
        if (hadFocus) {
            this.focusCalendar();
        }
    }

    /** Focus goes to the day that is the calendar's tab stop, or to an arrow when the month has no day to choose. */
    focusCalendar() {
        const target = this.days.querySelector('[tabindex="0"]') ?? [this.previous, this.next].find((arrow) => !arrow.disabled);

        target?.focus();
    }

    toggle = (event) => {
        event.preventDefault();
        if (this.isOpen) {
            this.close();
        } else {
            this.open();
        }
    };

    open() {
        if (this.isDisabled) {
            return;
        }

        if (openDatepicker && openDatepicker !== this) {
            openDatepicker.close();
        }
        openDatepicker = this;

        this.focusDate = this.selected ?? this.clamp(this.today);
        this.view = firstOfMonth(this.focusDate);
        this.drawMonth();

        const { top, bottom } = this.field.getBoundingClientRect();
        const needed = this.popover.offsetHeight + VIEWPORT_MARGIN_PX;
        this.field.classList.toggle('ux-datepicker--up', window.innerHeight - bottom < needed && top > needed);
        this.field.classList.add('ux-datepicker--open');
        this.button.setAttribute('aria-expanded', 'true');
        this.popover.toggleAttribute('inert', false);

        this.focusCalendar();
    }

    close() {
        this.field.classList.remove('ux-datepicker--open');
        this.button.setAttribute('aria-expanded', 'false');
        // Takes the arrows and the days out of the tab order at once, while the popover is still fading out.
        this.popover.toggleAttribute('inert', true);
        if (openDatepicker === this) {
            openDatepicker = null;
        }
    }

    closeWhenOutside = (event) => {
        if (this.isOpen && !this.field.contains(event.target)) {
            this.close();
        }
    };

    /*
     * A hidden input has no label behaviour of its own. A label wrapped around the field would click the
     * button on every press that lands on the calendar's padding, and a label pointing at the input by id
     * would do nothing; both move focus to the button instead.
     */
    focusFromLabel = (event) => {
        if (this.button.contains(event.target)) {
            return;
        }

        event.preventDefault();
        if (!this.field.contains(event.target)) {
            this.button.focus();
        }
    };

    showPreviousMonth = (event) => {
        event.preventDefault();
        this.showMonth(-1, this.previous);
    };

    showNextMonth = (event) => {
        event.preventDefault();
        this.showMonth(1, this.next);
    };

    showMonth(months, arrow) {
        this.view = addMonths(this.view, months);
        this.focusDate = null;
        this.drawMonth();
        this.animate();
        // A disabled button keeps focus in some browsers but receives no keys.
        if (arrow.disabled) {
            this.focusCalendar();
        }
    }

    /** Restarts the CSS animation of the days; reading offsetWidth makes the browser notice the class was removed. */
    animate() {
        this.days.classList.remove('ux-datepicker__days--swap');
        void this.days.offsetWidth;
        this.days.classList.add('ux-datepicker__days--swap');
    }

    chooseClickedDay = (event) => {
        const date = parseIso(event.target.closest('.ux-datepicker__day')?.dataset.date);
        if (null !== date) {
            event.preventDefault();
            this.choose(date);
        }
    };

    choose(date) {
        if (this.isDisabled || !this.isSelectable(date)) {
            return;
        }

        this.element.value = formatIso(date);
        this.element.dispatchEvent(new Event('change', { bubbles: true }));
        this.close();
        this.button.focus();
    }

    /** Moves focus to a date, showing its month first. Outside the limits it goes to the nearest date, or nowhere. */
    moveTo(date, { clamp }) {
        const target = clamp ? this.clamp(date) : date;
        if (!this.isSelectable(target)) {
            return;
        }

        const changesMonth = firstOfMonth(target).getTime() !== this.view.getTime();
        this.focusDate = target;
        this.view = firstOfMonth(target);
        this.drawMonth();
        if (changesMonth) {
            this.animate();
        }
        this.focusCalendar();
    }

    key = (event) => {
        const { key, target } = event;

        if (target === this.button) {
            if ('Enter' === key || ' ' === key) {
                this.toggle(event);
            } else if ('Escape' === key || 'Tab' === key) {
                this.close();
            }

            return;
        }

        if (!this.isOpen) {
            return;
        }

        if ('Escape' === key) {
            event.preventDefault();
            this.close();
            this.button.focus();
        } else if ('Tab' === key) {
            this.leaveWithTab(event);
        } else {
            this.dayKey(event);
        }
    };

    /*
     * Tab walks the arrows and the day that is the tab stop. Past either end it closes the calendar and
     * continues from the button: forward the browser takes it from there, backward it stops on the button.
     */
    leaveWithTab(event) {
        const stops = [this.previous, this.next, this.days.querySelector('[tabindex="0"]')].filter(
            (stop) => null !== stop && !stop.disabled
        );
        const edge = event.shiftKey ? stops[0] : stops.at(-1);
        if (event.target !== edge) {
            return;
        }

        this.close();
        this.button.focus();
        if (event.shiftKey) {
            event.preventDefault();
        }
    }

    dayKey(event) {
        const { key } = event;
        const date = parseIso(event.target.dataset?.date);
        if (null === date) {
            return;
        }

        const dayOfWeek = (date.getDay() - this.weekStart + DAYS_IN_WEEK) % DAYS_IN_WEEK;
        const months = event.shiftKey ? MONTHS_IN_YEAR : 1;

        if (key in DAY_STEPS) {
            this.moveTo(addDays(date, DAY_STEPS[key]), { clamp: false });
        } else if ('Home' === key) {
            this.moveTo(addDays(date, -dayOfWeek), { clamp: true });
        } else if ('End' === key) {
            this.moveTo(addDays(date, DAYS_IN_WEEK - 1 - dayOfWeek), { clamp: true });
        } else if ('PageUp' === key) {
            this.moveTo(addMonths(date, -months), { clamp: true });
        } else if ('PageDown' === key) {
            this.moveTo(addMonths(date, months), { clamp: true });
        } else if ('Enter' === key || ' ' === key) {
            this.choose(date);
        } else {
            return;
        }

        event.preventDefault();
    }
}
