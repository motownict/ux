import { Application } from '@hotwired/stimulus';
import { waitFor } from '@testing-library/dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import TabsController from '../../dist/controller.js';

const IDENTIFIER = 'motownict--ux-tabs--tabs';
const TARGET = `data-${IDENTIFIER}-target`;

let application;

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const register = () => application.register(IDENTIFIER, TabsController);

const mount = async (html) => {
    document.body.innerHTML = html;
    register();
    const container = document.querySelector(`[data-controller~="${IDENTIFIER}"]`);
    await waitFor(() => expect(application.getControllerForElementAndIdentifier(container, IDENTIFIER)).not.toBeNull());
    await flush();

    return container;
};

const value = (name, text) => `data-${IDENTIFIER}-${name}-value="${text}"`;

/** The markup the Twig components render: an empty hidden list, then each label as a heading above its panel. */
const item = (label, attributes = '', content = `<p>About ${label}</p>`, tabAttributes = '') =>
    `<h3 class="ux-tabs__label" ${TARGET}="tab" ${tabAttributes}>${label}</h3>` +
    `<div class="ux-tabs__panel" ${TARGET}="panel" ${attributes}>${content}</div>`;
const rendered = (attributes = '', inner = item('One') + item('Two') + item('Three')) =>
    `<div data-controller="${IDENTIFIER}" class="ux-tabs" ${attributes}>` +
    `<div class="ux-tabs__list" ${TARGET}="list" hidden></div>${inner}</div>`;

/** Hand-written markup: the tabs already sit in their own list, the panels follow. */
const handWritten = (attributes = '', tabs = ['One', 'Two', 'Three']) =>
    `<div data-controller="${IDENTIFIER}" ${attributes}>` +
    `<div class="bar">${tabs.map((label) => `<button type="button" ${TARGET}="tab">${label}</button>`).join('')}</div>` +
    tabs.map((label) => `<section ${TARGET}="panel"><p>About ${label}</p></section>`).join('') +
    '</div>';

const tabs = () => Array.from(document.querySelectorAll(`[${TARGET}="tab"]`));
const panels = () => Array.from(document.querySelectorAll(`[${TARGET}="panel"]`));
const list = () => document.querySelector(`[${TARGET}="list"]`);
const selected = () => tabs().map((tab) => tab.getAttribute('aria-selected'));
const visible = () => panels().map((panel) => !panel.hidden);
const selectedIndex = () => selected().indexOf('true');

const click = (element) => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });
    element.dispatchEvent(event);

    return event;
};

const press = (element, key) => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    element.dispatchEvent(event);

    return event;
};

const changes = (container) => {
    const events = [];
    container.addEventListener(`${IDENTIFIER}:change`, (event) => events.push(event));

    return events;
};

beforeEach(() => {
    history.replaceState(null, '', '/');
    application = Application.start();
});

afterEach(async () => {
    document.body.innerHTML = '';
    await Promise.resolve();
    application.stop();
    history.replaceState(null, '', '/');
});

describe('connect', () => {
    it('moves the headings into the list in order and shows the list', async () => {
        await mount(rendered());

        expect(list().hidden).toBe(false);
        expect(Array.from(list().children)).toEqual(tabs());
        expect(tabs().map((tab) => tab.textContent)).toEqual(['One', 'Two', 'Three']);
        expect(panels().every((panel) => panel.parentElement === list().parentElement)).toBe(true);
    });

    it('sets the roles, the ids and the links between each tab and its panel', async () => {
        await mount(rendered());

        expect(list().getAttribute('role')).toBe('tablist');
        expect(list().hasAttribute('aria-orientation')).toBe(false);
        tabs().forEach((tab, index) => {
            const panel = panels()[index];
            expect(tab.getAttribute('role')).toBe('tab');
            expect(tab.id).not.toBe('');
            expect(panel.id).not.toBe('');
            expect(panel.getAttribute('role')).toBe('tabpanel');
            expect(tab.getAttribute('aria-controls')).toBe(panel.id);
            expect(panel.getAttribute('aria-labelledby')).toBe(tab.id);
        });
        expect(selected()).toEqual(['true', 'false', 'false']);
        expect(tabs().map((tab) => tab.getAttribute('tabindex'))).toEqual(['0', '-1', '-1']);
        expect(visible()).toEqual([true, false, false]);
    });

    it('keeps the ids already in the markup and generates ids unique on the page', async () => {
        document.body.innerHTML =
            rendered('', item('One', 'id="first"') + item('Two')) + rendered('', item('Three') + item('Four'));
        register();
        await waitFor(() => expect(application.controllers).toHaveLength(2));
        await flush();

        expect(panels()[0].id).toBe('first');
        expect(tabs()[0].getAttribute('aria-controls')).toBe('first');
        const ids = [...tabs(), ...panels()].map((element) => element.id);
        expect(new Set(ids).size).toBe(8);
    });

    it('uses the parent of the tabs as the tab list when there is no list target', async () => {
        await mount(handWritten());

        expect(document.querySelector('.bar').getAttribute('role')).toBe('tablist');
        expect(tabs().every((tab) => tab.parentElement.className === 'bar')).toBe(true);
        expect(visible()).toEqual([true, false, false]);
    });

    it('pairs a tab with the panel its aria-controls names, the others in order', async () => {
        await mount(
            `<div data-controller="${IDENTIFIER}"><div>` +
                `<button ${TARGET}="tab" aria-controls="c">C</button>` +
                `<button ${TARGET}="tab">A</button>` +
                `<button ${TARGET}="tab">B</button>` +
                `</div><div id="a" ${TARGET}="panel">a</div><div id="b" ${TARGET}="panel">b</div>` +
                `<div id="c" ${TARGET}="panel">c</div></div>`
        );

        expect(tabs().map((tab) => tab.getAttribute('aria-controls'))).toEqual(['c', 'a', 'b']);
        expect(visible()).toEqual([false, false, true]);
    });

    it('lets a panel without focusable content take focus, as the pattern asks', async () => {
        await mount(
            rendered('', item('One') + item('Two', '', '<p><a href="#x">A link</a></p>') + item('Three', 'tabindex="-1"'))
        );

        expect(panels().map((panel) => panel.getAttribute('tabindex'))).toEqual(['0', null, '-1']);
    });

    it('names the list with the label value and marks a vertical one', async () => {
        await mount(rendered(`${value('label', 'Trip details')} ${value('orientation', 'vertical')}`));

        expect(list().getAttribute('aria-label')).toBe('Trip details');
        expect(list().getAttribute('aria-orientation')).toBe('vertical');
    });

    it('sets data-on on the container to the id of the shown panel', async () => {
        const container = await mount(rendered('', item('One', 'id="one"') + item('Two', 'id="two"')));

        expect(container.dataset.on).toBe('one');
    });
});

describe('initial selection', () => {
    it('is the first tab by default, and announces nothing', async () => {
        document.body.innerHTML = rendered();
        const events = changes(document.body);
        register();
        await waitFor(() => expect(selectedIndex()).toBe(0));

        expect(events).toHaveLength(0);
    });

    it('follows the index value', async () => {
        await mount(rendered(value('index', 2)));

        expect(selectedIndex()).toBe(2);
        expect(visible()).toEqual([false, false, true]);
    });

    it('falls back to the first tab when the index is out of range', async () => {
        await mount(rendered(value('index', 9)));

        expect(selectedIndex()).toBe(0);
    });

    it('prefers a tab marked data-selected over the index value', async () => {
        await mount(rendered(value('index', 2), item('One') + item('Two', '', 'x', 'data-selected') + item('Three')));

        expect(selectedIndex()).toBe(1);
    });

    it('accepts aria-selected="true" in hand-written markup', async () => {
        document.body.innerHTML = handWritten();
        tabs()[2].setAttribute('aria-selected', 'true');
        register();
        await waitFor(() => expect(visible()).toEqual([false, false, true]));

        expect(selected()).toEqual(['false', 'false', 'true']);
    });
});

describe('click', () => {
    it('selects the tab, shows its panel, updates data-on and dispatches change', async () => {
        const container = await mount(rendered('', item('One', 'id="one"') + item('Two', 'id="two"')));
        const events = changes(container);

        click(tabs()[1]);

        expect(selected()).toEqual(['false', 'true']);
        expect(tabs().map((tab) => tab.getAttribute('tabindex'))).toEqual(['-1', '0']);
        expect(visible()).toEqual([false, true]);
        expect(container.dataset.on).toBe('two');
        expect(events).toHaveLength(1);
        expect(events[0].type).toBe('motownict--ux-tabs--tabs:change');
        expect(events[0].bubbles).toBe(true);
        expect(events[0].detail).toEqual({ index: 1, tab: tabs()[1], panel: panels()[1] });
    });

    it('works on an element inside a tab, and does nothing on the tab already selected', async () => {
        const container = await mount(rendered('', item('<span>One</span>') + item('<span>Two</span>')));
        const events = changes(container);

        click(tabs()[1].querySelector('span'));
        click(tabs()[1]);

        expect(selectedIndex()).toBe(1);
        expect(events).toHaveLength(1);
    });

    it('ignores clicks inside the panels', async () => {
        const container = await mount(rendered());
        const events = changes(container);

        click(panels()[0].querySelector('p'));

        expect(events).toHaveLength(0);
    });
});

describe('keyboard, automatic activation', () => {
    it('ArrowRight and ArrowLeft move focus and selection, wrapping at both ends', async () => {
        await mount(rendered());
        const [first, second, third] = tabs();
        first.focus();

        expect(press(first, 'ArrowRight').defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(second);
        expect(selectedIndex()).toBe(1);

        press(second, 'ArrowRight');
        press(third, 'ArrowRight');
        expect(document.activeElement).toBe(first);
        expect(selectedIndex()).toBe(0);

        press(first, 'ArrowLeft');
        expect(document.activeElement).toBe(third);
        expect(selectedIndex()).toBe(2);
        expect(visible()).toEqual([false, false, true]);
    });

    it('Home and End go to the first and the last tab', async () => {
        await mount(rendered(value('index', 1)));

        expect(press(tabs()[1], 'End').defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(tabs()[2]);
        expect(selectedIndex()).toBe(2);

        press(tabs()[2], 'Home');
        expect(document.activeElement).toBe(tabs()[0]);
        expect(selectedIndex()).toBe(0);
    });

    it('leaves ArrowUp and ArrowDown to the page in a horizontal list', async () => {
        await mount(rendered());

        expect(press(tabs()[0], 'ArrowDown').defaultPrevented).toBe(false);
        expect(press(tabs()[0], 'ArrowUp').defaultPrevented).toBe(false);
        expect(selectedIndex()).toBe(0);
    });

    it('ignores keys pressed outside the tabs', async () => {
        await mount(rendered());

        expect(press(panels()[0], 'ArrowRight').defaultPrevented).toBe(false);
        expect(selectedIndex()).toBe(0);
    });

    it('dispatches change for every tab the arrows select', async () => {
        const container = await mount(rendered());
        const events = changes(container);

        press(tabs()[0], 'ArrowRight');
        press(tabs()[1], 'ArrowRight');

        expect(events.map((event) => event.detail.index)).toEqual([1, 2]);
    });
});

describe('keyboard, manual activation', () => {
    it('arrows, Home and End move focus only', async () => {
        await mount(rendered(value('activation', 'manual')));

        press(tabs()[0], 'ArrowRight');
        expect(document.activeElement).toBe(tabs()[1]);
        press(tabs()[1], 'End');
        expect(document.activeElement).toBe(tabs()[2]);

        expect(selectedIndex()).toBe(0);
        expect(visible()).toEqual([true, false, false]);
        expect(tabs().map((tab) => tab.getAttribute('tabindex'))).toEqual(['0', '-1', '-1']);
    });

    it('Enter and Space select the focused tab', async () => {
        await mount(rendered(value('activation', 'manual')));

        press(tabs()[0], 'ArrowRight');
        expect(press(tabs()[1], 'Enter').defaultPrevented).toBe(true);
        expect(selectedIndex()).toBe(1);

        press(tabs()[1], 'ArrowRight');
        expect(press(tabs()[2], ' ').defaultPrevented).toBe(true);
        expect(selectedIndex()).toBe(2);
    });

    it('a click still selects', async () => {
        await mount(rendered(value('activation', 'manual')));

        click(tabs()[2]);

        expect(selectedIndex()).toBe(2);
    });
});

describe('vertical orientation', () => {
    it('ArrowDown and ArrowUp move, ArrowLeft and ArrowRight are left alone', async () => {
        await mount(rendered(value('orientation', 'vertical')));

        press(tabs()[0], 'ArrowDown');
        expect(selectedIndex()).toBe(1);
        press(tabs()[1], 'ArrowUp');
        press(tabs()[0], 'ArrowUp');
        expect(selectedIndex()).toBe(2);

        expect(press(tabs()[2], 'ArrowRight').defaultPrevented).toBe(false);
        expect(press(tabs()[2], 'ArrowLeft').defaultPrevented).toBe(false);
        expect(selectedIndex()).toBe(2);
    });
});

describe('right-to-left documents', () => {
    it('swap ArrowLeft and ArrowRight', async () => {
        document.documentElement.setAttribute('dir', 'rtl');
        try {
            await mount(rendered());

            press(tabs()[0], 'ArrowLeft');
            expect(selectedIndex()).toBe(1);
            press(tabs()[1], 'ArrowRight');
            press(tabs()[0], 'ArrowRight');
            expect(selectedIndex()).toBe(2);
        } finally {
            document.documentElement.removeAttribute('dir');
        }
    });

    it('follow the nearest dir attribute', async () => {
        await mount(`<div dir="rtl">${rendered()}</div>`);

        press(tabs()[0], 'ArrowLeft');

        expect(selectedIndex()).toBe(1);
    });

    it('leave a vertical list as it is', async () => {
        await mount(`<div dir="rtl">${rendered(value('orientation', 'vertical'))}</div>`);

        press(tabs()[0], 'ArrowDown');

        expect(selectedIndex()).toBe(1);
    });
});

describe('the URL hash', () => {
    const withIds = () => item('One', 'id="one"') + item('Two', 'id="two"') + item('Three', 'id="three"');

    it('is ignored unless the hash value is set', async () => {
        history.replaceState(null, '', '/#two');
        const replace = vi.spyOn(history, 'replaceState');
        await mount(rendered('', withIds()));

        expect(selectedIndex()).toBe(0);
        click(tabs()[2]);
        expect(replace).not.toHaveBeenCalled();
        expect(location.hash).toBe('#two');
    });

    it('selects the tab whose panel it names, before a marked tab', async () => {
        history.replaceState(null, '', '/#three');
        await mount(rendered(value('hash', 'true'), item('One', 'id="one"', 'x', 'data-selected') + item('Three', 'id="three"')));

        expect(selectedIndex()).toBe(1);
    });

    it('selects the tab whose panel holds the element it names', async () => {
        history.replaceState(null, '', '/#deep');
        await mount(rendered(value('hash', 'true'), item('One') + item('Two', '', '<p id="deep">Deep</p>')));

        expect(selectedIndex()).toBe(1);
    });

    it('is replaced, not pushed, when a tab is selected', async () => {
        await mount(rendered(value('hash', 'true'), withIds()));
        const replace = vi.spyOn(history, 'replaceState');
        const length = history.length;

        click(tabs()[1]);

        expect(replace).toHaveBeenCalledTimes(1);
        expect(location.hash).toBe('#two');
        expect(history.length).toBe(length);
    });

    it('is not written for the initial selection', async () => {
        const replace = vi.spyOn(history, 'replaceState');
        await mount(rendered(value('hash', 'true'), withIds()));

        expect(replace).not.toHaveBeenCalled();
        expect(location.hash).toBe('');
    });

    it('selects again when it changes, and an unknown one changes nothing', async () => {
        await mount(rendered(value('hash', 'true'), withIds()));

        location.hash = '#three';
        await waitFor(() => expect(selectedIndex()).toBe(2));

        location.hash = '#nowhere';
        await flush();
        expect(selectedIndex()).toBe(2);
    });
});

describe('the index value after connect', () => {
    it('selects that tab and dispatches change', async () => {
        const container = await mount(rendered());
        const events = changes(container);

        container.setAttribute(`data-${IDENTIFIER}-index-value`, '2');

        await waitFor(() => expect(selectedIndex()).toBe(2));
        expect(events).toHaveLength(1);
    });
});

describe('content added later', () => {
    it('becomes a tab and a panel like the first ones', async () => {
        const container = await mount(rendered('', item('One') + item('Two')));

        container.insertAdjacentHTML('beforeend', item('Three'));

        await waitFor(() => expect(tabs()).toHaveLength(3));
        await waitFor(() => expect(tabs()[2].parentElement).toBe(list()));
        expect(tabs()[2].getAttribute('role')).toBe('tab');
        expect(panels()[2].hidden).toBe(true);
        expect(selectedIndex()).toBe(0);

        click(tabs()[2]);
        expect(visible()).toEqual([false, false, true]);
    });
});

describe('without JavaScript', () => {
    it('the rendered markup shows every panel, each under its heading', () => {
        document.body.innerHTML = rendered();

        expect(list().hidden).toBe(true);
        expect(visible()).toEqual([true, true, true]);
        panels().forEach((panel, index) => expect(panel.previousElementSibling).toBe(tabs()[index]));
        expect(tabs().every((tab) => 'H3' === tab.tagName && !tab.hasAttribute('role'))).toBe(true);
    });
});

describe('disconnect', () => {
    it('gives back the rendered markup exactly, every panel visible', async () => {
        const html = rendered('', item('One') + item('Two', 'id="two"') + item('Three'));
        const container = await mount(html);
        click(tabs()[1]);

        container.removeAttribute('data-controller');
        await waitFor(() => expect(application.controllers).toHaveLength(0));

        expect(container.outerHTML).toBe(
            document.createRange().createContextualFragment(html).firstElementChild.outerHTML.replace(
                ` data-controller="${IDENTIFIER}"`,
                ''
            )
        );
        expect(visible()).toEqual([true, true, true]);
    });

    it('puts back the attributes hand-written markup had', async () => {
        document.body.innerHTML = handWritten('data-on="mine"');
        const [, second] = tabs();
        second.setAttribute('aria-selected', 'true');
        second.id = 'kept';
        panels()[0].setAttribute('hidden', '');
        const before = document.body.innerHTML;
        register();
        const container = document.querySelector(`[data-controller]`);
        await waitFor(() => expect(container.dataset.on).not.toBe('mine'));

        container.removeAttribute('data-controller');
        await waitFor(() => expect(application.controllers).toHaveLength(0));

        expect(document.body.innerHTML).toBe(before.replace(` data-controller="${IDENTIFIER}"`, ''));
    });

    it('stops listening', async () => {
        const container = await mount(rendered());
        container.removeAttribute('data-controller');
        await waitFor(() => expect(application.controllers).toHaveLength(0));
        const events = changes(container);

        click(tabs()[1]);
        press(tabs()[0], 'ArrowRight');

        expect(events).toHaveLength(0);
        expect(tabs().some((tab) => tab.hasAttribute('aria-selected'))).toBe(false);
    });
});
