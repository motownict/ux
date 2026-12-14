/*
 * Hand-written ES module: there is no build step, this file is what the browser loads.
 *
 * https://symfony.com/doc/current/frontend/create_ux_bundle.html ("You can either write raw JS in this
 * dist/controller.js file…"). The default export is required by the loader StimulusBundle generates
 * (symfony/stimulus-bundle src/AssetMapper/StimulusLoaderJavaScriptCompiler.php: "import controller_N from …").
 *
 * Roles and keys follow the WAI-ARIA Authoring Practices spinbutton pattern and its Quantity Spin Button example:
 * https://www.w3.org/WAI/ARIA/apg/patterns/spinbutton/
 * https://www.w3.org/WAI/ARIA/apg/patterns/spinbutton/examples/quantity-spinbutton/
 * The input keeps the implicit spinbutton role of <input type="number">, which already exposes its value, minimum
 * and maximum and handles ArrowUp and ArrowDown; the buttons are out of the tab order, as in the example.
 */
import { Controller } from '@hotwired/stimulus';

const REPEAT_DELAY_MS = 400;
const REPEAT_INTERVAL_MS = 80;
const DEFAULT_MIN = 0;

function create(tag, className) {
    const node = document.createElement(tag);
    node.className = className;

    return node;
}

/** A number read from an attribute or a value, or NaN when there is none. */
function toNumber(text) {
    return null === text || '' === text.trim() ? Number.NaN : Number(text);
}

export default class extends Controller {
    static values = {
        decreaseLabel: { type: String, default: 'Decrease' },
        increaseLabel: { type: String, default: 'Increase' },
    };

    connect() {
        const input = this.element;

        this.labelText = (input.getAttribute('aria-label') || input.labels?.[0]?.textContent || '').replace(/\s+/g, ' ').trim();
        this.repeatTimer = null;

        this.decrease = this.createButton('decrease', '−', -1);
        this.increase = this.createButton('increase', '+', 1);

        /*
         * The input itself is never moved: Stimulus disconnects and reconnects a controller element that is
         * removed and re-inserted. The buttons are its siblings, so the input stays the visible field, typed
         * into and focused as before, with no wrapper around it.
         */
        input.before(this.decrease);
        input.after(this.increase);
        this.initialClass = input.getAttribute('class');
        input.classList.add('ux-stepper__input');

        input.addEventListener('input', this.draw);
        input.addEventListener('change', this.clampTyped);
        input.addEventListener('keydown', this.key);
        // Every limit is an attribute of the input (min, max, step, disabled, readonly, the Stimulus values).
        this.attributeObserver = new MutationObserver(this.draw);
        this.attributeObserver.observe(input, { attributes: true });

        this.draw();
    }

    disconnect() {
        const input = this.element;

        this.stopRepeat();
        this.attributeObserver.disconnect();
        input.removeEventListener('input', this.draw);
        input.removeEventListener('change', this.clampTyped);
        input.removeEventListener('keydown', this.key);

        this.decrease.remove();
        this.increase.remove();
        if (null === this.initialClass) {
            input.removeAttribute('class');
        } else {
            input.setAttribute('class', this.initialClass);
        }
    }

    createButton(name, glyph, direction) {
        const button = create('button', `ux-stepper__button ux-stepper__button--${name}`);
        button.type = 'button';
        button.tabIndex = -1;
        const text = create('span', 'ux-stepper__glyph');
        text.setAttribute('aria-hidden', 'true');
        text.textContent = glyph;
        button.append(text);

        // A pointer press steps at once and may repeat; the click that follows it is then ignored. A click
        // without a pointer press (keyboard, assistive technology) has detail 0 and steps once.
        button.addEventListener('click', (event) => {
            if (0 === event.detail) {
                this.stepBy(direction);
            }
        });
        button.addEventListener('pointerdown', (event) => this.startRepeat(event, direction));
        button.addEventListener('pointerup', this.stopRepeat);
        button.addEventListener('pointerleave', this.stopRepeat);
        button.addEventListener('pointercancel', this.stopRepeat);
        button.addEventListener('mousedown', (event) => event.preventDefault());

        return button;
    }

    get isDisabled() {
        return this.element.disabled || this.element.readOnly;
    }

    get current() {
        return toNumber(this.element.value);
    }

    get min() {
        const min = toNumber(this.element.getAttribute('min'));

        return Number.isFinite(min) ? min : DEFAULT_MIN;
    }

    get max() {
        const max = toNumber(this.element.getAttribute('max'));

        return Number.isFinite(max) ? max : null;
    }

    get step() {
        const step = toNumber(this.element.getAttribute('step'));

        return Number.isInteger(step) && step > 0 ? step : 1;
    }

    /** The highest value on the step grid that is not above the maximum, or null without a maximum. */
    get top() {
        const { min, max, step } = this;

        return null === max ? null : min + Math.floor((max - min) / step) * step;
    }

    clamp(number) {
        const { min, max } = this;

        return Math.min(Math.max(number, min), null === max ? Number.POSITIVE_INFINITY : max);
    }

    /** The next value on the step grid (min, min + step, …) in a direction, kept inside the limits. */
    next(direction) {
        const { current, min, step, top } = this;
        if (Number.isNaN(current)) {
            return min;
        }

        const steps = (current - min) / step;
        const next = min + (direction > 0 ? Math.floor(steps) + 1 : Math.ceil(steps) - 1) * step;

        return Math.min(Math.max(next, min), null === top ? Number.POSITIVE_INFINITY : top);
    }

    /** Sets the value as a user edit would; false when it stays as it was. */
    commit(number) {
        if (this.isDisabled || number === this.current) {
            return false;
        }

        this.element.value = String(number);
        this.element.dispatchEvent(new Event('input', { bubbles: true }));
        this.element.dispatchEvent(new Event('change', { bubbles: true }));

        return true;
    }

    stepBy(direction) {
        return this.commit(this.next(direction));
    }

    startRepeat(event, direction) {
        if (0 !== event.button || false === event.isPrimary || this.isDisabled) {
            return;
        }

        this.stopRepeat();
        if (!this.stepBy(direction)) {
            return;
        }

        this.repeatTimer = setTimeout(() => {
            this.repeatTimer = setInterval(() => {
                if (!this.stepBy(direction)) {
                    this.stopRepeat();
                }
            }, REPEAT_INTERVAL_MS);
        }, REPEAT_DELAY_MS);
    }

    stopRepeat = () => {
        clearTimeout(this.repeatTimer);
        clearInterval(this.repeatTimer);
        this.repeatTimer = null;
    };

    clampTyped = () => {
        const { current } = this;
        if (!Number.isNaN(current) && this.clamp(current) !== current) {
            this.element.value = String(this.clamp(current));
        }
        this.draw();
    };

    key = (event) => {
        if (this.isDisabled) {
            return;
        }

        if ('Home' === event.key) {
            event.preventDefault();
            this.commit(this.min);
        } else if ('End' === event.key && null !== this.top) {
            event.preventDefault();
            this.commit(this.top);
        }
    };

    draw = () => {
        const { current, min, top, isDisabled } = this;
        const known = !Number.isNaN(current);

        this.decrease.disabled = isDisabled || (known && current <= min);
        this.increase.disabled = isDisabled || (known && null !== top && current >= top);

        for (const [button, words] of [
            [this.decrease, this.decreaseLabelValue],
            [this.increase, this.increaseLabelValue],
        ]) {
            button.setAttribute('aria-label', '' === this.labelText ? words : `${words} ${this.labelText}`);
            if (this.element.id) {
                button.setAttribute('aria-controls', this.element.id);
            } else {
                button.removeAttribute('aria-controls');
            }
        }

        if (this.decrease.disabled && this.increase.disabled) {
            this.stopRepeat();
        }
    };
}
