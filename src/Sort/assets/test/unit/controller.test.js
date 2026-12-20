import { Application } from '@hotwired/stimulus';
import { waitFor } from '@testing-library/dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SortController from '../../dist/controller.js';

const IDENTIFIER = 'motownict--ux-sort--sort';

let application;
let animations;
let reducedMotion;

/** jsdom has no Web Animations API: a stand-in that runs until the test finishes or the controller cancels it. */
function stubAnimate() {
    Element.prototype.animate = vi.fn(function animate(keyframes, options) {
        let resolve;
        let reject;
        const finished = new Promise((res, rej) => {
            resolve = res;
            reject = rej;
        });
        finished.catch(() => {});
        const animation = {
            element: this,
            keyframes,
            options,
            playState: 'running',
            finished,
            finish() {
                if ('running' === this.playState) {
                    this.playState = 'finished';
                    resolve(this);
                }
            },
            cancel() {
                if ('running' === this.playState) {
                    this.playState = 'idle';
                    reject(new DOMException('The animation was cancelled.', 'AbortError'));
                }
            },
        };
        animations.push(animation);

        return animation;
    });
}

/** jsdom has no layout: each child of a list stands 100px below the one before it. */
function stubLayout() {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function rect() {
        const index = this.parentElement ? Array.from(this.parentElement.children).indexOf(this) : 0;
        const top = index * 100;

        return { x: 0, y: top, top, left: 0, right: 300, bottom: top + 90, width: 300, height: 90, toJSON() {} };
    });
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const running = () => animations.filter((animation) => 'running' === animation.playState);

const value = (name, text) => `data-${IDENTIFIER}-${name}-value="${text}"`;
const button = (by, text, pressed = false) =>
    `<button type="button" value="${by}" aria-pressed="${pressed}" data-${IDENTIFIER}-target="button">${text}</button>`;
const buttons = (pressed = '') =>
    button('', 'Recommended', '' === pressed) +
    button('days', 'Shortest', 'days' === pressed) +
    button('price', 'Lowest price', 'price' === pressed) +
    button('-days', 'Longest', '-days' === pressed);
const item = (name, keys = {}) =>
    `<li id="${name}"${Object.entries(keys)
        .map(([key, text]) => ` data-sort-${key}="${text}"`)
        .join('')}><a href="#${name}">${name}</a></li>`;
const trips = () =>
    item('a', { days: 6, price: 1020 }) + item('b', { days: 3, price: 695 }) + item('c', { days: 4, price: 1070 });
const list = (inner = trips(), attributes = '') => `<ul id="items" ${attributes}>${inner}</ul>`;
const control = (attributes = '', inner = buttons()) =>
    `<div data-controller="${IDENTIFIER}" ${value('for', '#items')} ${attributes}>${inner}</div>`;

const ids = () => Array.from(document.querySelector('#items').children).map((element) => element.id);
const pressed = () =>
    Array.from(document.querySelectorAll('button')).map((element) => element.getAttribute('aria-pressed'));
const byText = (text) => Array.from(document.querySelectorAll('button')).find((element) => element.textContent === text);
const status = () => document.querySelector('[role="status"]');

const mount = async (html) => {
    document.body.innerHTML = html;
    const container = document.querySelector(`[data-controller~="${IDENTIFIER}"]`);
    await waitFor(() => expect(application.getControllerForElementAndIdentifier(container, IDENTIFIER)).not.toBeNull());

    return container;
};

const controllerOf = (container) => application.getControllerForElementAndIdentifier(container, IDENTIFIER);

const click = (element) => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 });
    element.dispatchEvent(event);

    return event;
};

beforeEach(() => {
    animations = [];
    reducedMotion = false;
    stubAnimate();
    stubLayout();
    window.matchMedia = vi.fn((query) => ({
        matches: '(prefers-reduced-motion: reduce)' === query && reducedMotion,
        media: query,
        addEventListener() {},
        removeEventListener() {},
    }));
    window.sessionStorage.clear();
    window.history.replaceState(null, '', '/trips');
    application = Application.start();
    application.register(IDENTIFIER, SortController);
});

afterEach(async () => {
    document.body.innerHTML = '';
    await Promise.resolve();
    application.stop();
    delete Element.prototype.animate;
    delete window.matchMedia;
    document.documentElement.removeAttribute('lang');
});

describe('connect', () => {
    it('leaves the server order, shows a hidden group and adds a polite live region', async () => {
        const container = await mount(control('hidden') + list());

        expect(ids()).toEqual(['a', 'b', 'c']);
        expect(container.hidden).toBe(false);
        expect(pressed()).toEqual(['true', 'false', 'false', 'false']);
        expect(status().getAttribute('aria-live')).toBe('polite');
        expect(status().parentElement).toBe(container);
        expect(status().textContent).toBe('');
        expect(animations).toHaveLength(0);
    });

    it('puts the list in the order the server marked as pressed, without animation or announcement', async () => {
        await mount(control('', buttons('-days')) + list());

        expect(ids()).toEqual(['a', 'c', 'b']);
        expect(animations).toHaveLength(0);
        expect(status().textContent).toBe('');
    });

    it('finds the list through a list target as well', async () => {
        await mount(
            `<div data-controller="${IDENTIFIER}">${buttons()}${list(trips(), `data-${IDENTIFIER}-target="list"`)}</div>`
        );

        click(byText('Shortest'));

        expect(ids()).toEqual(['b', 'c', 'a']);
    });
});

describe('sorting', () => {
    it('compares numbers as numbers, ascending and descending', async () => {
        await mount(control() + list(item('a', { price: 30 }) + item('b', { price: 4 }) + item('c', { price: 100 })));
        const controller = controllerOf(document.querySelector(`[data-controller]`));

        controller.sortBy('price');
        expect(ids()).toEqual(['b', 'a', 'c']);

        controller.sortBy('-price');
        expect(ids()).toEqual(['c', 'a', 'b']);
    });

    it('reads decimals and negative numbers', async () => {
        await mount(control() + list(item('a', { x: '10' }) + item('b', { x: '-1.5' }) + item('c', { x: '2.25' })));

        controllerOf(document.querySelector('[data-controller]')).sortBy('x');

        expect(ids()).toEqual(['b', 'c', 'a']);
    });

    it('compares text with the collation of the page language, numbers inside text included', async () => {
        document.documentElement.lang = 'en';
        await mount(
            control() +
                list(
                    item('a', { name: 'Zebra' }) +
                        item('b', { name: 'émile' }) +
                        item('c', { name: 'adam' }) +
                        item('d', { name: 'Item 10' }) +
                        item('e', { name: 'Item 2' })
                )
        );

        controllerOf(document.querySelector('[data-controller]')).sortBy('name');

        expect(ids()).toEqual(['c', 'b', 'e', 'd', 'a']);
    });

    it('puts items without the key last, in either direction', async () => {
        await mount(
            control() +
                list(item('a') + item('b', { price: 5 }) + item('c', { price: '' }) + item('d', { price: 9 }))
        );
        const controller = controllerOf(document.querySelector('[data-controller]'));

        controller.sortBy('price');
        expect(ids()).toEqual(['b', 'd', 'a', 'c']);

        controller.sortBy('-price');
        expect(ids()).toEqual(['d', 'b', 'a', 'c']);
    });

    it('is stable: equal items keep the server order, also descending and after other sorts', async () => {
        await mount(
            control() +
                list(
                    item('a', { days: 3, price: 2 }) +
                        item('b', { days: 1, price: 1 }) +
                        item('c', { days: 3, price: 3 }) +
                        item('d', { days: 1, price: 0 })
                )
        );
        const controller = controllerOf(document.querySelector('[data-controller]'));

        controller.sortBy('price');
        controller.sortBy('days');
        expect(ids()).toEqual(['b', 'd', 'a', 'c']);

        controller.sortBy('-days');
        expect(ids()).toEqual(['a', 'c', 'b', 'd']);
    });

    it('restores the server order with the empty choice', async () => {
        await mount(control() + list());

        click(byText('Lowest price'));
        expect(ids()).toEqual(['b', 'a', 'c']);

        click(byText('Recommended'));
        expect(ids()).toEqual(['a', 'b', 'c']);
    });

    it('changes the order of the elements themselves, so the reading order follows', async () => {
        await mount(control() + list());
        const first = document.querySelector('#items').firstElementChild;

        click(byText('Shortest'));

        expect(document.querySelector('#items').firstElementChild.id).toBe('b');
        expect(first.isConnected).toBe(true);
        expect(document.querySelector('#items').children).toHaveLength(3);
        expect(document.querySelector('#items li').style.order).toBe('');
    });

    it('sorts items added after connect after the ones the server rendered when keys tie', async () => {
        await mount(control() + list());
        document.querySelector('#items').insertAdjacentHTML('afterbegin', item('z', { days: 3, price: 1 }));

        click(byText('Shortest'));
        expect(ids()).toEqual(['b', 'z', 'c', 'a']);

        click(byText('Recommended'));
        expect(ids()).toEqual(['a', 'b', 'c', 'z']);
    });

    it('ignores an order that is not a key', async () => {
        await mount(control() + list());

        controllerOf(document.querySelector('[data-controller]')).sortBy('price]"');

        expect(ids()).toEqual(['a', 'b', 'c']);
        expect(pressed()).toEqual(['true', 'false', 'false', 'false']);
    });
});

describe('controls', () => {
    it('presses the chosen button and releases the others', async () => {
        await mount(control() + list());

        click(byText('Longest'));

        expect(pressed()).toEqual(['false', 'false', 'false', 'true']);
        expect(ids()).toEqual(['a', 'c', 'b']);
    });

    it('leaves clicks on other elements and on disabled buttons alone', async () => {
        await mount(control('', `${buttons()}<button type="button" value="price">Other</button>`) + list());
        byText('Shortest').disabled = true;

        click(byText('Other'));
        click(byText('Shortest'));

        expect(ids()).toEqual(['a', 'b', 'c']);
    });

    it('sorts from a select whose options name the order', async () => {
        await mount(
            control(
                '',
                `<select data-${IDENTIFIER}-target="select"><option value="">Recommended</option><option value="price">Lowest price</option><option value="-price">Highest price</option></select>`
            ) + list()
        );
        const select = document.querySelector('select');

        select.value = '-price';
        select.dispatchEvent(new Event('change', { bubbles: true }));

        expect(ids()).toEqual(['c', 'a', 'b']);
        expect(status().textContent).toBe('Sorted by Highest price');
    });

    it('tells an enhancing control on the select when it sets the value itself', async () => {
        window.sessionStorage.setItem('motownict--ux-sort:/trips:items', 'price');
        const changes = vi.fn();
        document.addEventListener('change', changes);

        await mount(
            control(
                value('persist', 'true'),
                `<select data-${IDENTIFIER}-target="select"><option value="">Recommended</option><option value="price">Lowest price</option></select>`
            ) + list()
        );

        expect(document.querySelector('select').value).toBe('price');
        expect(ids()).toEqual(['b', 'a', 'c']);
        expect(changes).toHaveBeenCalledTimes(1);
        document.removeEventListener('change', changes);
    });
});

describe('announcement', () => {
    it('announces the new order politely, with the chosen label', async () => {
        await mount(control() + list());

        click(byText('Lowest price'));

        expect(status().textContent).toBe('Sorted by Lowest price');
    });

    it('takes its text from the announcement value', async () => {
        await mount(control(value('announcement', 'Sortiert: {label}')) + list());

        click(byText('Longest'));

        expect(status().textContent).toBe('Sortiert: Longest');
    });
});

describe('focus', () => {
    it('stays on the element that had it, also when that element moves', async () => {
        await mount(control() + list());
        const link = document.querySelector('#b a');
        link.focus();
        // Browsers blur a focused element that is taken out of the document, as moving it with insertBefore() does.
        const insertBefore = Node.prototype.insertBefore;
        vi.spyOn(Node.prototype, 'insertBefore').mockImplementation(function moveAndBlur(node, child) {
            if (node.contains(document.activeElement)) {
                document.activeElement.blur();
            }

            return insertBefore.call(this, node, child);
        });

        click(byText('Shortest'));

        expect(ids()).toEqual(['b', 'c', 'a']);
        expect(document.activeElement).toBe(link);
    });

    it('moves with moveBefore() where the browser has it, which keeps focus, and falls back when it throws', async () => {
        await mount(control() + list());
        const items = document.querySelector('#items');
        items.moveBefore = vi.fn(function moveBefore(node, child) {
            return this.insertBefore(node, child);
        });

        click(byText('Shortest'));
        expect(items.moveBefore).toHaveBeenCalled();
        expect(ids()).toEqual(['b', 'c', 'a']);

        items.moveBefore = vi.fn(() => {
            throw new DOMException('Not allowed', 'HierarchyRequestError');
        });
        click(byText('Recommended'));
        expect(ids()).toEqual(['a', 'b', 'c']);
    });

    it('stays on the pressed button', async () => {
        await mount(control() + list());
        const shortest = byText('Shortest');
        shortest.focus();

        click(shortest);

        expect(document.activeElement).toBe(shortest);
    });
});

describe('animation', () => {
    it('slides each moved item from where it was to where it is (FLIP)', async () => {
        await mount(control(`${value('duration', '200')} ${value('easing', 'ease-out')}`) + list());

        click(byText('Shortest'));

        expect(ids()).toEqual(['b', 'c', 'a']);
        const moves = Object.fromEntries(animations.map((animation) => [animation.element.id, animation]));
        expect(Object.keys(moves).sort()).toEqual(['a', 'b', 'c']);
        expect(moves.a.keyframes).toEqual([{ transform: 'translate(0px, -200px)' }, { transform: 'none' }]);
        expect(moves.b.keyframes).toEqual([{ transform: 'translate(0px, 100px)' }, { transform: 'none' }]);
        expect(moves.c.keyframes).toEqual([{ transform: 'translate(0px, 100px)' }, { transform: 'none' }]);
        expect(moves.a.options).toEqual({ duration: 200, easing: 'ease-out' });
    });

    it('animates nothing when the order does not change', async () => {
        await mount(control() + list());

        click(byText('Recommended'));

        expect(animations).toHaveLength(0);
    });

    it('moves at once under reduced motion', async () => {
        reducedMotion = true;
        await mount(control() + list());

        click(byText('Shortest'));

        expect(ids()).toEqual(['b', 'c', 'a']);
        expect(Element.prototype.animate).not.toHaveBeenCalled();
    });

    it('moves at once in a browser without the Web Animations API', async () => {
        delete Element.prototype.animate;
        await mount(control() + list());

        click(byText('Shortest'));

        expect(ids()).toEqual(['b', 'c', 'a']);
        expect(animations).toHaveLength(0);
    });

    it('cancels a running animation before sorting again, leaving no transform behind', async () => {
        await mount(control() + list());

        click(byText('Shortest'));
        const first = running();
        expect(first).toHaveLength(3);

        click(byText('Longest'));

        expect(first.every((animation) => 'idle' === animation.playState)).toBe(true);
        expect(running().length).toBeGreaterThan(0);
        expect(ids()).toEqual(['a', 'c', 'b']);
        document.querySelectorAll('#items li').forEach((element) => {
            expect(element.hasAttribute('style')).toBe(false);
        });
    });

    it('forgets animations that finished', async () => {
        await mount(control() + list());

        click(byText('Shortest'));
        running().forEach((animation) => animation.finish());
        await flush();
        const finished = animations.length;

        click(byText('Recommended'));

        expect(animations.slice(0, finished).every((animation) => 'finished' === animation.playState)).toBe(true);
    });
});

describe('persist', () => {
    it('remembers the choice for the list in sessionStorage and restores it on connect', async () => {
        await mount(control(value('persist', 'true')) + list());

        click(byText('Lowest price'));
        expect(window.sessionStorage.getItem('motownict--ux-sort:/trips:items')).toBe('price');
        const count = animations.length;

        await mount(control(value('persist', 'true')) + list());

        expect(ids()).toEqual(['b', 'a', 'c']);
        expect(pressed()).toEqual(['false', 'false', 'true', 'false']);
        expect(animations).toHaveLength(count);
        expect(status().textContent).toBe('');
    });

    it('stores nothing without persist', async () => {
        await mount(control() + list());

        click(byText('Lowest price'));

        expect(window.sessionStorage.length).toBe(0);
    });

    it('ignores a stored value that none of the controls offers', async () => {
        window.sessionStorage.setItem('motownict--ux-sort:/trips:items', 'colour');

        await mount(control(value('persist', 'true')) + list());

        expect(ids()).toEqual(['a', 'b', 'c']);
        expect(pressed()).toEqual(['true', 'false', 'false', 'false']);
    });

    it('still sorts when storage refuses to be read or written', async () => {
        vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
            throw new DOMException('Denied', 'SecurityError');
        });
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
            throw new DOMException('Full', 'QuotaExceededError');
        });

        await mount(control(value('persist', 'true')) + list());
        click(byText('Shortest'));

        expect(ids()).toEqual(['b', 'c', 'a']);
        expect(status().textContent).toBe('Sorted by Shortest');
    });

    it('writes the choice to the query parameter named by param, and removes it for the server order', async () => {
        window.history.replaceState({ page: 1 }, '', '/trips?page=2#top');
        await mount(control(value('param', 'order')) + list());

        click(byText('Longest'));
        expect(window.location.search).toBe('?page=2&order=-days');
        expect(window.location.hash).toBe('#top');
        expect(window.history.state).toEqual({ page: 1 });

        click(byText('Recommended'));
        expect(window.location.search).toBe('?page=2');
    });

    it('restores the choice from the query parameter, ahead of storage', async () => {
        window.sessionStorage.setItem('motownict--ux-sort:/trips:items', 'price');
        window.history.replaceState(null, '', '/trips?order=-days');

        await mount(control(`${value('param', 'order')} ${value('persist', 'true')}`) + list());

        expect(ids()).toEqual(['a', 'c', 'b']);
        expect(pressed()).toEqual(['false', 'false', 'false', 'true']);
    });

    it('ignores a query value that none of the controls offers', async () => {
        window.history.replaceState(null, '', '/trips?order=x');

        await mount(control(value('param', 'order')) + list());

        expect(ids()).toEqual(['a', 'b', 'c']);
    });
});

describe('sorted event', () => {
    it('is dispatched with the order, the key and the direction', async () => {
        const container = await mount(control() + list());
        const events = [];
        container.addEventListener(`${IDENTIFIER}:sorted`, (event) => events.push(event.detail));

        click(byText('Longest'));
        click(byText('Shortest'));
        click(byText('Recommended'));

        expect(events).toEqual([
            { by: '-days', key: 'days', direction: 'desc' },
            { by: 'days', key: 'days', direction: 'asc' },
            { by: '', key: null, direction: null },
        ]);
    });

    it('is not dispatched on connect', async () => {
        const events = vi.fn();
        document.addEventListener(`${IDENTIFIER}:sorted`, events);

        await mount(control('', buttons('days')) + list());

        expect(events).not.toHaveBeenCalled();
        document.removeEventListener(`${IDENTIFIER}:sorted`, events);
    });
});

describe('disconnect', () => {
    it('keeps the current order, removes the live region, hides the group again and stops listening', async () => {
        const container = await mount(control('hidden') + list());
        click(byText('Shortest'));
        const flights = running();

        container.removeAttribute('data-controller');
        await waitFor(() => expect(status()).toBeNull());

        expect(ids()).toEqual(['b', 'c', 'a']);
        expect(container.hidden).toBe(true);
        expect(flights.every((animation) => 'idle' === animation.playState)).toBe(true);

        click(byText('Longest'));
        expect(ids()).toEqual(['b', 'c', 'a']);
    });

    it('does not hide a group that was visible before', async () => {
        const container = await mount(control() + list());

        container.removeAttribute('data-controller');
        await waitFor(() => expect(status()).toBeNull());

        expect(container.hidden).toBe(false);
    });
});
