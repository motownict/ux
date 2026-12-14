/*
 * Hand-written ES module: there is no build step, this file is what the browser loads.
 *
 * https://symfony.com/doc/current/frontend/create_ux_bundle.html ("You can either write raw JS in this
 * dist/controller.js file…"). The default export is required by the loader StimulusBundle generates
 * (symfony/stimulus-bundle src/AssetMapper/StimulusLoaderJavaScriptCompiler.php: "import controller_N from …").
 */
import { Controller } from '@hotwired/stimulus';

const TYPE_AHEAD_RESET_MS = 600;
const VIEWPORT_MARGIN_PX = 16;

let openDropdown = null;

function create(tag, className, text = null) {
    const node = document.createElement(tag);
    node.className = className;
    if (null !== text) {
        node.textContent = text;
    }

    return node;
}

export default class extends Controller {
    connect() {
        const select = this.element;

        this.typed = '';
        this.typeTimer = null;
        this.active = -1;

        this.value = create('span', 'ux-dropdown__value');
        this.button = create('button', 'ux-dropdown__button');
        this.button.type = 'button';
        this.button.setAttribute('aria-haspopup', 'listbox');
        this.button.setAttribute('aria-expanded', 'false');
        this.button.append(this.value, create('i', 'ux-dropdown__caret'));

        this.list = create('div', 'ux-dropdown__list');
        this.list.setAttribute('role', 'listbox');
        this.items = Array.from(select.options, (option, index) => {
            const item = create('div', 'ux-dropdown__option', option.textContent);
            item.setAttribute('role', 'option');
            if (option.disabled) {
                item.setAttribute('aria-disabled', 'true');
            }
            item.addEventListener('pointerenter', () => this.mark(index));
            item.addEventListener('click', (event) => {
                event.preventDefault();
                this.choose(index);
            });
            this.list.append(item);

            return item;
        });

        this.popover = create('div', 'ux-dropdown__popover');
        this.popover.append(this.list);

        this.field = create('div', 'ux-dropdown');
        this.field.append(this.button, this.popover);

        // The select itself is never moved: Stimulus disconnects and reconnects a controller element that
        // is removed and re-inserted, which would tear this enhancement down as soon as it is built.
        select.after(this.field);
        this.initialTabIndex = select.getAttribute('tabindex');
        select.tabIndex = -1;
        select.classList.add('ux-dropdown__native');

        this.button.addEventListener('click', this.toggle);
        this.button.addEventListener('keydown', this.key);
        select.addEventListener('change', this.draw);
        select.addEventListener('focus', this.focusButton);
        document.addEventListener('pointerdown', this.closeOnOutsidePress);
        this.disabledObserver = new MutationObserver(this.draw);
        this.disabledObserver.observe(select, { attributes: true, attributeFilter: ['disabled'] });

        this.draw();
    }

    disconnect() {
        const select = this.element;

        this.close();
        clearTimeout(this.typeTimer);
        this.disabledObserver.disconnect();
        document.removeEventListener('pointerdown', this.closeOnOutsidePress);
        select.removeEventListener('change', this.draw);
        select.removeEventListener('focus', this.focusButton);

        this.field.remove();
        select.classList.remove('ux-dropdown__native');
        if (null === this.initialTabIndex) {
            select.removeAttribute('tabindex');
        } else {
            select.setAttribute('tabindex', this.initialTabIndex);
        }
    }

    get isOpen() {
        return this.field.classList.contains('ux-dropdown--open');
    }

    draw = () => {
        const select = this.element;
        const selected = select.options[select.selectedIndex];

        this.value.textContent = selected ? selected.textContent : '';
        this.value.classList.toggle('ux-dropdown__value--empty', !selected || '' === selected.value);
        this.items.forEach((item, index) => {
            item.setAttribute('aria-selected', index === select.selectedIndex ? 'true' : 'false');
        });

        this.button.disabled = select.disabled;
        if (select.disabled) {
            this.close();
        }
    };

    toggle = (event) => {
        event.preventDefault();
        if (this.isOpen) {
            this.close();
        } else {
            this.open();
        }
    };

    focusButton = () => {
        this.button.focus();
    };

    closeOnOutsidePress = (event) => {
        if (this.isOpen && !this.field.contains(event.target)) {
            this.close();
        }
    };

    open() {
        if (this.element.disabled) {
            return;
        }

        if (openDropdown && openDropdown !== this) {
            openDropdown.close();
        }
        openDropdown = this;

        const { top, bottom } = this.field.getBoundingClientRect();
        const needed = this.popover.offsetHeight + VIEWPORT_MARGIN_PX;
        this.field.classList.toggle('ux-dropdown--up', window.innerHeight - bottom < needed && top > needed);
        this.field.classList.add('ux-dropdown--open');
        this.button.setAttribute('aria-expanded', 'true');

        const selected = this.element.selectedIndex;
        this.mark(this.isSelectable(selected) ? selected : this.nextSelectable(-1, 1));
    }

    close() {
        this.field.classList.remove('ux-dropdown--open');
        this.button.setAttribute('aria-expanded', 'false');
        if (openDropdown === this) {
            openDropdown = null;
        }
    }

    isSelectable(index) {
        const option = this.element.options[index];

        return undefined !== option && !option.disabled;
    }

    /** The nearest selectable index after `from` in the direction of `step`, or `from` when there is none. */
    nextSelectable(from, step) {
        for (let index = from + step; index >= 0 && index < this.items.length; index += step) {
            if (this.isSelectable(index)) {
                return index;
            }
        }

        return from;
    }

    mark(index) {
        if (!this.isSelectable(index)) {
            return;
        }

        this.active = index;
        this.items.forEach((item, at) => {
            item.classList.toggle('ux-dropdown__option--active', at === index);
        });
        this.items[index].scrollIntoView({ block: 'nearest' });
    }

    choose(index) {
        if (!this.isSelectable(index)) {
            return;
        }

        this.select(index);
        this.close();
        this.button.focus();
    }

    select(index) {
        this.element.selectedIndex = index;
        this.element.dispatchEvent(new Event('change', { bubbles: true }));
    }

    key = (event) => {
        if (this.element.disabled) {
            return;
        }

        const { key } = event;

        if ('ArrowDown' === key || 'ArrowUp' === key) {
            event.preventDefault();
            if (this.isOpen) {
                this.mark(this.nextSelectable(this.active, 'ArrowDown' === key ? 1 : -1));
            } else {
                this.open();
            }
        } else if ('Home' === key || 'End' === key) {
            event.preventDefault();
            this.mark('Home' === key ? this.nextSelectable(-1, 1) : this.nextSelectable(this.items.length, -1));
        } else if ('Enter' === key || ' ' === key) {
            event.preventDefault();
            if (this.isOpen) {
                this.choose(this.active);
            } else {
                this.open();
            }
        } else if ('Escape' === key || 'Tab' === key) {
            this.close();
        } else if (1 === key.length && !event.ctrlKey && !event.metaKey && !event.altKey) {
            this.typeAhead(key);
        }
    };

    typeAhead(character) {
        this.typed += character.toLowerCase();
        clearTimeout(this.typeTimer);
        this.typeTimer = setTimeout(() => {
            this.typed = '';
        }, TYPE_AHEAD_RESET_MS);

        const hit = this.items.findIndex(
            (item, index) => this.isSelectable(index) && item.textContent.trim().toLowerCase().startsWith(this.typed)
        );
        if (-1 === hit) {
            return;
        }

        if (this.isOpen) {
            this.mark(hit);
        } else {
            this.select(hit);
        }
    }
}
