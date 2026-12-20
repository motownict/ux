/*
 * Hand-written ES module: there is no build step, this file is what the browser loads.
 *
 * https://symfony.com/doc/current/frontend/create_ux_bundle.html ("You can either write raw JS in this
 * dist/controller.js file…"). The default export is required by the loader StimulusBundle generates
 * (symfony/stimulus-bundle src/AssetMapper/StimulusLoaderJavaScriptCompiler.php: "import controller_N from …").
 *
 * The buttons are toggle buttons in the sense of the WAI-ARIA Authoring Practices "Button" pattern
 * (https://www.w3.org/WAI/ARIA/apg/patterns/button/): "To tell assistive technologies that a button is a toggle
 * button, specify a value for the attribute aria-pressed", and "it is critical the label on a toggle does not change
 * when its state changes". The new order is announced through a status region
 * (https://www.w3.org/TR/wai-aria-1.2/#status). The elements themselves are moved, so the reading and tab order
 * follow what is seen; the movement is animated with the FLIP technique through the Web Animations API.
 */
import { Controller } from '@hotwired/stimulus';

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';
const ORDER = /^-?[a-z0-9]+(?:-[a-z0-9]+)*$/;
const STORAGE_PREFIX = 'motownict--ux-sort:';
const VISUALLY_HIDDEN =
    'position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; ' +
    'clip: rect(0 0 0 0); clip-path: inset(50%); white-space: nowrap; border: 0';

function isOrder(by) {
    return '' === by || ORDER.test(by);
}

function parse(by) {
    if ('' === by) {
        return { key: null, direction: null };
    }
    const descending = by.startsWith('-');

    return { key: descending ? by.slice(1) : by, direction: descending ? 'desc' : 'asc' };
}

function isMissing(text) {
    return null === text || '' === text.trim();
}

function isNumeric(text) {
    return Number.isFinite(Number(text));
}

function move(list, element, before) {
    // moveBefore() keeps focus and other state of the moved element where the browser has it.
    if ('function' === typeof list.moveBefore) {
        try {
            list.moveBefore(element, before);

            return;
        } catch {
            // Falls back to insertBefore() below.
        }
    }
    list.insertBefore(element, before);
}

export default class extends Controller {
    static targets = ['list', 'button', 'select'];

    static values = {
        for: String,
        persist: Boolean,
        param: String,
        announcement: { type: String, default: 'Sorted by {label}' },
        duration: { type: Number, default: 300 },
        easing: { type: String, default: 'cubic-bezier(.2, .7, .2, 1)' },
    };

    initialize() {
        /** Running FLIP animations by item. */
        this.flights = new Map();
        /** The items in the order the server rendered them, recorded at connect. */
        this.initial = [];
        /** The active order: a key, "-" and a key, or "" for the server's order. */
        this.current = '';
        this.status = null;
        this.revealed = false;
    }

    connect() {
        const list = this.list();
        this.initial = list ? Array.from(list.children) : [];
        this.current = this.pressedOrder();

        this.status = document.createElement('span');
        this.status.className = 'ux-sort__status';
        this.status.setAttribute('role', 'status');
        this.status.setAttribute('aria-live', 'polite');
        this.status.style.cssText = VISUALLY_HIDDEN;
        this.element.append(this.status);

        if (this.element.hidden) {
            this.element.hidden = false;
            this.revealed = true;
        }

        this.element.addEventListener('click', this.click);
        this.element.addEventListener('change', this.change);

        const restored = this.restore();
        this.apply(restored ?? this.current, { quiet: true, animate: false });
    }

    disconnect() {
        this.element.removeEventListener('click', this.click);
        this.element.removeEventListener('change', this.change);
        this.land();
        this.status?.remove();
        this.status = null;
        if (this.revealed) {
            this.element.hidden = true;
            this.revealed = false;
        }
        this.initial = [];
    }

    /** Sorts the list: "price" ascending, "-price" descending, "" back to the server's order. */
    sortBy(by) {
        if ('string' !== typeof by || !isOrder(by)) {
            return;
        }

        this.apply(by, { quiet: false, animate: true });
    }

    click = (event) => {
        if (!(event.target instanceof Element)) {
            return;
        }
        const button = event.target.closest('button');
        if (null === button || button.disabled || !this.buttonTargets.includes(button)) {
            return;
        }

        this.sortBy(button.value);
    };

    change = (event) => {
        if (!this.hasSelectTarget || event.target !== this.selectTarget || this.selectTarget.value === this.current) {
            return;
        }

        this.sortBy(this.selectTarget.value);
    };

    list() {
        if (this.hasListTarget) {
            return this.listTarget;
        }

        return this.forValue ? document.querySelector(this.forValue) : null;
    }

    apply(by, { quiet, animate }) {
        const list = this.list();
        if (null === list) {
            return;
        }

        this.current = by;
        this.sync();
        this.reorder(list, this.ordered(list, by), animate);

        if (quiet) {
            return;
        }
        this.store(by);
        this.status.textContent = this.announcementValue.replace('{label}', this.labelOf(by));
        this.dispatch('sorted', { detail: { by, ...parse(by) } });
    }

    /** The list's items in the requested order; ties keep the server's order, items added later come after it. */
    ordered(list, by) {
        const rank = new Map(this.initial.map((element, index) => [element, index]));
        const items = Array.from(list.children)
            .map((element, index) => ({ element, rank: rank.get(element) ?? this.initial.length + index }))
            .sort((a, b) => a.rank - b.rank)
            .map(({ element }) => element);

        const { key, direction } = parse(by);
        if (null === key) {
            return items;
        }

        const attribute = `data-sort-${key}`;
        const sign = 'desc' === direction ? -1 : 1;
        const collator = new Intl.Collator(list.closest('[lang]')?.lang || undefined, { numeric: true });

        return items
            .map((element) => ({ element, text: element.getAttribute(attribute) }))
            .sort((a, b) => {
                const missingA = isMissing(a.text);
                const missingB = isMissing(b.text);
                if (missingA || missingB) {
                    return Number(missingA) - Number(missingB);
                }
                const compared =
                    isNumeric(a.text) && isNumeric(b.text)
                        ? Math.sign(Number(a.text) - Number(b.text))
                        : collator.compare(a.text, b.text);

                return sign * compared;
            })
            .map(({ element }) => element);
    }

    reorder(list, sorted, animate) {
        if (sorted.every((element, index) => list.children[index] === element)) {
            return;
        }

        const motion = animate && this.animates(list);
        // Measured before the running animations are cancelled: where each item is seen now is where it starts.
        const before = motion ? new Map(sorted.map((element) => [element, element.getBoundingClientRect()])) : null;
        this.land();

        const focused = document.activeElement;
        sorted.forEach((element, index) => {
            const at = list.children[index];
            if (at !== element) {
                move(list, element, at);
            }
        });
        if (focused instanceof HTMLElement && focused.isConnected && document.activeElement !== focused) {
            focused.focus({ preventScroll: true });
        }

        if (!motion) {
            return;
        }
        for (const element of sorted) {
            const from = before.get(element);
            const to = element.getBoundingClientRect();
            const dx = from.left - to.left;
            const dy = from.top - to.top;
            if (0 === dx && 0 === dy) {
                continue;
            }

            const flight = element.animate(
                [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }],
                { duration: this.durationValue, easing: this.easingValue }
            );
            this.flights.set(element, flight);
            flight.finished.then(
                () => {
                    if (this.flights.get(element) === flight) {
                        this.flights.delete(element);
                    }
                },
                () => {}
            );
        }
    }

    /** Cancels every running animation; the items are already where they belong. */
    land() {
        this.flights.forEach((flight) => flight.cancel());
        this.flights.clear();
    }

    animates(list) {
        return 'function' === typeof list.animate && !(window.matchMedia?.(REDUCED_MOTION).matches ?? false);
    }

    /** Reflects the active order on the controls. */
    sync() {
        for (const button of this.buttonTargets) {
            const pressed = String(button.value === this.current);
            if (button.getAttribute('aria-pressed') !== pressed) {
                button.setAttribute('aria-pressed', pressed);
            }
        }

        if (!this.hasSelectTarget) {
            return;
        }
        const select = this.selectTarget;
        if (select.value !== this.current && Array.from(select.options).some((o) => o.value === this.current)) {
            select.value = this.current;
            // An enhancing control on the select, such as motownict/ux-dropdown, redraws on "change".
            select.dispatchEvent(new Event('change', { bubbles: true }));
        }
    }

    pressedOrder() {
        const pressed = this.buttonTargets.find((button) => 'true' === button.getAttribute('aria-pressed'));
        if (undefined !== pressed) {
            return pressed.value;
        }

        return this.hasSelectTarget ? this.selectTarget.value : '';
    }

    /** The orders the controls offer, or null when there are none and any well-formed order is accepted. */
    offered() {
        const orders = this.buttonTargets.map((button) => button.value);
        if (this.hasSelectTarget) {
            orders.push(...Array.from(this.selectTarget.options).map((option) => option.value));
        }

        return 0 === orders.length ? null : orders;
    }

    isOffered(by) {
        if ('string' !== typeof by || !isOrder(by)) {
            return false;
        }
        const offered = this.offered();

        return null === offered || offered.includes(by);
    }

    labelOf(by) {
        const button = this.buttonTargets.find((element) => element.value === by);
        if (undefined !== button) {
            return button.textContent.trim();
        }
        const option = this.hasSelectTarget
            ? Array.from(this.selectTarget.options).find((element) => element.value === by)
            : undefined;

        return undefined !== option ? option.textContent.trim() : by;
    }

    storageKey() {
        const list = this.list();

        return `${STORAGE_PREFIX}${window.location.pathname}:${list?.id || this.forValue}`;
    }

    /** The order remembered from earlier in the visit: the query parameter first, then sessionStorage. */
    restore() {
        if (this.paramValue) {
            const fromQuery = new URLSearchParams(window.location.search).get(this.paramValue);
            if (null !== fromQuery && this.isOffered(fromQuery)) {
                return fromQuery;
            }
        }

        if (this.persistValue) {
            let stored = null;
            try {
                stored = window.sessionStorage.getItem(this.storageKey());
            } catch {
                // Storage may be blocked or unavailable; the choice is then not remembered.
            }
            if (null !== stored && this.isOffered(stored)) {
                return stored;
            }
        }

        return null;
    }

    store(by) {
        if (this.persistValue) {
            try {
                window.sessionStorage.setItem(this.storageKey(), by);
            } catch {
                // Storage may be blocked or full; the choice is then not remembered.
            }
        }

        if (this.paramValue) {
            try {
                const url = new URL(window.location.href);
                if ('' === by) {
                    url.searchParams.delete(this.paramValue);
                } else {
                    url.searchParams.set(this.paramValue, by);
                }
                window.history.replaceState(window.history.state, '', url);
            } catch {
                // replaceState() can be refused, for example in a sandboxed frame.
            }
        }
    }
}
