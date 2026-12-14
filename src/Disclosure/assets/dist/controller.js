/*
 * Hand-written ES module: there is no build step, this file is what the browser loads.
 *
 * https://symfony.com/doc/current/frontend/create_ux_bundle.html ("You can either write raw JS in this
 * dist/controller.js file…"). The default export is required by the loader StimulusBundle generates
 * (symfony/stimulus-bundle src/AssetMapper/StimulusLoaderJavaScriptCompiler.php: "import controller_N from …").
 *
 * The details element and its summary keep their native behaviour; only the click on the summary (which is also
 * what the browser makes of Enter and Space on it) is taken over, to animate the content before or after "open"
 * changes: https://html.spec.whatwg.org/multipage/interactive-elements.html#the-summary-element (activation
 * behaviour). Native exclusive groups (the "name" attribute,
 * https://html.spec.whatwg.org/multipage/interactive-elements.html#attr-details-name) close the other members the
 * moment "open" is set, which would cut their animation short; the names are therefore held by the controller while
 * it is connected and given back on disconnect.
 */
import { Controller } from '@hotwired/stimulus';

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';
const CLOSING = 'ux-disclosure__closing';
const INTERACTIVE = 'a[href], button, input, select, textarea, label, [contenteditable], [tabindex]:not([tabindex="-1"])';
const SHUT = { height: '0px', paddingTop: '0px', paddingBottom: '0px', opacity: 0 };

function summaryOf(details) {
    return details.querySelector(':scope > summary');
}

function contentOf(details) {
    const summary = summaryOf(details);

    return Array.from(details.children).filter((child) => child !== summary);
}

function measure(element) {
    const style = window.getComputedStyle(element);

    return {
        height: style.height,
        paddingTop: style.paddingTop,
        paddingBottom: style.paddingBottom,
        opacity: '' === style.opacity ? 1 : Number(style.opacity),
    };
}

export default class extends Controller {
    static targets = ['toggleAll'];

    static values = {
        exclusive: Boolean,
        selector: { type: String, default: 'details' },
        openAllLabel: { type: String, default: 'Open all' },
        closeAllLabel: { type: String, default: 'Close all' },
        duration: { type: Number, default: 300 },
        easing: { type: String, default: 'cubic-bezier(.2, .7, .2, 1)' },
    };

    // Stimulus connects the targets before calling connect(), so the state they touch is created here.
    initialize() {
        /** Running animations by details element: { open, animations, overflow }. */
        this.folds = new Map();
        /** Native group names lifted off the details elements, given back on disconnect. */
        this.names = new Map();
        /** Open all buttons that were hidden until the controller connected. */
        this.revealed = new Set();
        this.observer = null;
    }

    connect() {
        /** The open state this controller last gave each details element, to tell its own toggle events apart. */
        this.expected = new WeakMap();

        this.element.addEventListener('click', this.click);
        // "toggle" does not bubble; a capturing listener on the container still receives it.
        this.element.addEventListener('toggle', this.toggled, true);
        this.observer = new MutationObserver(this.adopt);
        this.observer.observe(this.element, { childList: true, subtree: true });

        this.adopt();
    }

    disconnect() {
        this.observer.disconnect();
        this.observer = null;
        this.element.removeEventListener('click', this.click);
        this.element.removeEventListener('toggle', this.toggled, true);

        for (const details of Array.from(this.folds.keys())) {
            this.settle(details);
        }
        for (const [details, name] of this.names) {
            details.setAttribute('name', name);
        }
        this.names.clear();
        for (const button of Array.from(this.revealed)) {
            this.conceal(button);
        }
    }

    toggleAllTargetConnected(button) {
        if (button.hidden) {
            button.hidden = false;
            this.revealed.add(button);
        }
        this.refresh();
    }

    toggleAllTargetDisconnected(button) {
        this.conceal(button);
    }

    selectorValueChanged() {
        if (this.observer) {
            this.adopt();
        }
    }

    openAllLabelValueChanged() {
        if (this.observer) {
            this.refresh();
        }
    }

    closeAllLabelValueChanged() {
        if (this.observer) {
            this.refresh();
        }
    }

    /** Opens every item when at least one is closed, else closes them all. */
    toggleAll() {
        const items = this.items();
        const open = items.some((details) => !this.isOpen(details));

        for (const details of items) {
            this.fold(details, open, false);
        }
    }

    click = (event) => {
        if (event.defaultPrevented || !(event.target instanceof Element)) {
            return;
        }

        const summary = event.target.closest('summary');
        if (null === summary || !this.element.contains(summary)) {
            return;
        }

        const details = summary.parentElement;
        if (!this.isItem(details) || summaryOf(details) !== summary) {
            return;
        }

        const interactive = event.target.closest(INTERACTIVE);
        if (null !== interactive && interactive !== summary && summary.contains(interactive)) {
            return;
        }

        event.preventDefault();
        this.fold(details, !this.isOpen(details));
    };

    toggled = (event) => {
        const details = event.target;
        if (!this.isItem(details)) {
            return;
        }

        if (this.expected.get(details) !== details.open) {
            this.expected.set(details, details.open);
            this.drop(details);
            if (details.open) {
                this.closeOthers(details);
            }
        }
        this.refresh();
    };

    adopt = () => {
        const items = this.items();

        for (const details of items) {
            if (!this.expected.has(details)) {
                this.expected.set(details, details.open);
            }
            const name = details.getAttribute('name');
            if (name) {
                this.names.set(details, name);
                details.removeAttribute('name');
            }
        }
        for (const [details, name] of Array.from(this.names)) {
            if (!items.includes(details)) {
                details.setAttribute('name', name);
                this.names.delete(details);
            }
        }
        for (const details of Array.from(this.folds.keys())) {
            if (!items.includes(details)) {
                this.settle(details);
            }
        }

        this.refresh();
    };

    items() {
        return Array.from(this.element.querySelectorAll(this.selectorValue)).filter(
            (element) => 'details' === element.localName
        );
    }

    isItem(element) {
        return (
            element instanceof Element &&
            'details' === element.localName &&
            this.element.contains(element) &&
            element.matches(this.selectorValue)
        );
    }

    /** The state an item is in, or is on its way to. */
    isOpen(details) {
        return this.folds.get(details)?.open ?? details.open;
    }

    animates(details) {
        return 'function' === typeof details.animate && !(window.matchMedia?.(REDUCED_MOTION).matches ?? false);
    }

    fold(details, open, exclusive = true) {
        if (this.isOpen(details) === open) {
            return;
        }
        if (open && exclusive) {
            this.closeOthers(details);
        }

        const content = contentOf(details);
        const from = this.folds.has(details) ? content.map(measure) : null;
        this.drop(details);

        if (0 === content.length || !this.animates(details)) {
            this.setOpen(details, open);
            this.refresh();

            return;
        }

        this.setOpen(details, true);
        const full = content.map(measure);
        const fold = { open, animations: [], overflow: new Map() };
        if (!open) {
            details.classList.add(CLOSING);
        }
        content.forEach((element, index) => {
            const start = from?.[index] ?? (open ? SHUT : full[index]);
            fold.overflow.set(element, element.style.overflow);
            element.style.overflow = 'hidden';
            fold.animations.push(
                element.animate([start, open ? full[index] : SHUT], {
                    duration: this.durationValue,
                    easing: this.easingValue,
                })
            );
        });
        this.folds.set(details, fold);

        Promise.all(fold.animations.map((animation) => animation.finished)).then(
            () => {
                if (this.folds.get(details) === fold) {
                    this.settle(details);
                }
            },
            () => {}
        );

        this.refresh();
    }

    closeOthers(details) {
        const name = this.names.get(details);

        for (const other of this.items()) {
            if (other === details || other.contains(details) || details.contains(other)) {
                continue;
            }
            const grouped = this.exclusiveValue || (undefined !== name && this.names.get(other) === name);
            if (grouped && this.isOpen(other)) {
                this.fold(other, false, false);
            }
        }
    }

    /** Cancels a running animation and puts the item in the state it was heading for. */
    settle(details) {
        const fold = this.folds.get(details);
        if (undefined === fold) {
            return;
        }

        this.drop(details);
        this.setOpen(details, fold.open);
    }

    /** Cancels a running animation without changing "open". */
    drop(details) {
        const fold = this.folds.get(details);
        if (undefined === fold) {
            return;
        }

        this.folds.delete(details);
        fold.animations.forEach((animation) => animation.cancel());
        fold.overflow.forEach((overflow, element) => {
            element.style.overflow = overflow;
            if ('' === element.getAttribute('style')) {
                element.removeAttribute('style');
            }
        });
        details.classList.remove(CLOSING);
        if ('' === details.getAttribute('class')) {
            details.removeAttribute('class');
        }
    }

    setOpen(details, open) {
        this.expected.set(details, open);
        details.open = open;
    }

    refresh() {
        if (!this.observer || !this.hasToggleAllTarget) {
            return;
        }

        const items = this.items();
        const allOpen = items.length > 0 && items.every((details) => this.isOpen(details));
        const label = allOpen ? this.closeAllLabelValue : this.openAllLabelValue;

        // Only real changes are written: the observer sees text changes inside the container.
        for (const button of this.toggleAllTargets) {
            if (button.textContent !== label) {
                button.textContent = label;
            }
            if (button.getAttribute('aria-expanded') !== String(allOpen)) {
                button.setAttribute('aria-expanded', String(allOpen));
            }
        }
    }

    conceal(button) {
        if (this.revealed.delete(button)) {
            button.hidden = true;
        }
    }
}
