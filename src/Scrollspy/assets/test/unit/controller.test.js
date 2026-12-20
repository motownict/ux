import { Application } from '@hotwired/stimulus';
import { waitFor } from '@testing-library/dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ScrollspyController, { currentSection } from '../../dist/controller.js';

const IDENTIFIER = 'motownict--ux-scrollspy--scrollspy';
const VIEWPORT = 800;
const BAR = 46;

let application;
let observers;
let resizeObservers;
let media;
let reducedMotion;
let narrow;

/** jsdom has no IntersectionObserver: a stand-in whose entries the test delivers. */
class FakeIntersectionObserver {
    constructor(callback, options = {}) {
        this.callback = callback;
        this.rootMargin = options.rootMargin;
        this.threshold = options.threshold;
        this.targets = new Set();
        this.disconnected = false;
        observers.push(this);
    }

    observe(target) {
        this.targets.add(target);
    }

    unobserve(target) {
        this.targets.delete(target);
    }

    disconnect() {
        this.targets.clear();
        this.disconnected = true;
    }

    takeRecords() {
        return [];
    }

    deliver(entries) {
        this.callback(
            entries.map(([target, isIntersecting]) => ({ target, isIntersecting })),
            this
        );
    }
}

class FakeResizeObserver {
    constructor(callback) {
        this.callback = callback;
        this.targets = new Set();
        this.disconnected = false;
        resizeObservers.push(this);
    }

    observe(target) {
        this.targets.add(target);
    }

    disconnect() {
        this.targets.clear();
        this.disconnected = true;
    }

    deliver() {
        this.callback([], this);
    }
}

const live = () => observers.filter((observer) => !observer.disconnected);
const lineObserver = () => live().find((observer) => !observer.targets.has(document.documentElement));
const endObserver = () => live().find((observer) => observer.targets.has(document.documentElement));

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const value = (name, text) => `data-${IDENTIFIER}-${name}-value="${text}"`;
const bar = (attributes = '', links = ['one', 'two', 'three']) =>
    `<nav class="ux-scrollspy" aria-label="On this page" data-controller="${IDENTIFIER}" ${attributes}>` +
    `<ul class="ux-scrollspy__links" data-${IDENTIFIER}-target="list">` +
    links.map((id) => `<li><a class="ux-scrollspy__link" href="#${id}">${id[0].toUpperCase()}${id.slice(1)}</a></li>`).join('') +
    '</ul></nav>';
const sections = (ids = ['one', 'two', 'three']) => ids.map((id) => `<section id="${id}"><h2>${id}</h2></section>`).join('');

const mount = async (html) => {
    document.body.innerHTML = html;
    const nav = document.querySelector(`[data-controller~="${IDENTIFIER}"]`);
    await waitFor(() => expect(application.getControllerForElementAndIdentifier(nav, IDENTIFIER)).not.toBeNull());

    return nav;
};

const links = () => Array.from(document.querySelectorAll('nav a'));
const current = () => links().filter((link) => link.hasAttribute('aria-current')).map((link) => link.getAttribute('href'));
const section = (id) => document.getElementById(id);
const toggle = () => document.querySelector('.ux-scrollspy__toggle');
const passed = (...ids) => lineObserver().deliver(ids.map((id) => [section(id), true]));
const below = (...ids) => lineObserver().deliver(ids.map((id) => [section(id), false]));

const click = (element) => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 });
    element.dispatchEvent(event);

    return event;
};

const press = (element, key) => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    element.dispatchEvent(event);

    return event;
};

const rect = (element, box) => {
    element.getBoundingClientRect = () => ({ top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0, x: 0, y: 0, ...box });
};

beforeEach(() => {
    observers = [];
    resizeObservers = [];
    media = [];
    reducedMotion = false;
    narrow = false;
    window.IntersectionObserver = FakeIntersectionObserver;
    window.ResizeObserver = FakeResizeObserver;
    window.matchMedia = vi.fn((query) => {
        const list = {
            media: query,
            get matches() {
                if ('(prefers-reduced-motion: reduce)' === query) {
                    return reducedMotion;
                }

                return narrow && '(max-width: 640px)' === query;
            },
            listeners: new Set(),
            addEventListener(type, listener) {
                this.listeners.add(listener);
            },
            removeEventListener(type, listener) {
                this.listeners.delete(listener);
            },
        };
        media.push(list);

        return list;
    });
    Object.defineProperty(document.documentElement, 'clientHeight', { configurable: true, value: VIEWPORT });
    window.scrollTo = vi.fn();
    Element.prototype.getBoundingClientRect = function () {
        return this.matches?.('nav')
            ? { top: 0, bottom: BAR, left: 0, right: 1000, width: 1000, height: BAR, x: 0, y: 0 }
            : { top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0, x: 0, y: 0 };
    };
    application = Application.start();
    application.register(IDENTIFIER, ScrollspyController);
});

afterEach(async () => {
    document.body.innerHTML = '';
    await Promise.resolve();
    application.stop();
    delete window.IntersectionObserver;
    delete window.ResizeObserver;
    delete window.matchMedia;
    delete window.scrollTo;
    delete document.documentElement.clientHeight;
    delete Element.prototype.getBoundingClientRect;
    document.documentElement.removeAttribute('style');
});

describe('the current-section rule', () => {
    it('is the first section before any has passed the line', () => {
        expect(currentSection([false, false, false], false)).toBe(0);
    });

    it('is the last section whose top has passed the line', () => {
        expect(currentSection([true, false, false], false)).toBe(0);
        expect(currentSection([true, true, false], false)).toBe(1);
        expect(currentSection([true, true, true], false)).toBe(2);
    });

    it('is the last section at the bottom of the page, even one that never reaches the line', () => {
        expect(currentSection([true, false, false], true)).toBe(2);
    });

    it('skips sections whose target is missing', () => {
        expect(currentSection([null, false, false], false)).toBe(1);
        expect(currentSection([true, true, null], false)).toBe(1);
        expect(currentSection([false, false, null], true)).toBe(1);
    });

    it('has no current section without any target', () => {
        expect(currentSection([], false)).toBe(-1);
        expect(currentSection([null, null], true)).toBe(-1);
    });
});

describe('connect', () => {
    it('marks the first section and adds the ready class', async () => {
        const nav = await mount(bar() + sections());

        expect(current()).toEqual(['#one']);
        expect(links()[0].getAttribute('aria-current')).toBe('location');
        expect(links()[0].classList.contains('ux-scrollspy__link--current')).toBe(true);
        expect(nav.classList.contains('ux-scrollspy--ready')).toBe(true);
    });

    it('publishes the height of the bar and its sticky top as --ux-scrollspy-offset', async () => {
        await mount(bar('style="top: 20px"') + sections());

        expect(document.documentElement.style.getPropertyValue('--ux-scrollspy-offset')).toBe(`${20 + BAR}px`);
    });

    it('watches the sections against a line just under the bar, and the end of the page', async () => {
        await mount(bar('style="top: 20px"') + sections());
        const line = 20 + BAR + 40;

        expect(Array.from(lineObserver().targets)).toEqual([section('one'), section('two'), section('three')]);
        expect(lineObserver().rootMargin).toBe(`1000000px 0px ${line - VIEWPORT}px 0px`);
        expect(lineObserver().threshold).toBe(0);
        expect(endObserver().rootMargin).toBe(`${-(VIEWPORT + 2)}px 0px 1000000px 0px`);
    });

    it('moves the line by the lead value', async () => {
        await mount(bar(value('lead', '10')) + sections());

        expect(lineObserver().rootMargin).toBe(`1000000px 0px ${BAR + 10 - VIEWPORT}px 0px`);
    });

    it('does not watch the end of the page when the root element does not grow with the content', async () => {
        Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 5000 });
        try {
            await mount(bar() + sections());

            expect(endObserver()).toBeUndefined();
            expect(lineObserver()).toBeDefined();
        } finally {
            delete document.documentElement.scrollHeight;
        }
    });

    it('never scrolls the page while it reads the layout', async () => {
        await mount(bar() + sections());

        expect(window.scrollTo).not.toHaveBeenCalled();
    });
});

describe('scrolling', () => {
    it('follows the sections as they pass the line and come back', async () => {
        await mount(bar() + sections());

        passed('one');
        expect(current()).toEqual(['#one']);
        passed('two');
        expect(current()).toEqual(['#two']);
        passed('three');
        expect(current()).toEqual(['#three']);
        below('three', 'two');
        expect(current()).toEqual(['#one']);
        below('one');
        expect(current()).toEqual(['#one']);
    });

    it('marks the last section at the bottom of the page and lets go when the page scrolls up', async () => {
        await mount(bar() + sections());
        passed('one');

        endObserver().deliver([[document.documentElement, false]]);
        expect(current()).toEqual(['#three']);

        endObserver().deliver([[document.documentElement, true]]);
        expect(current()).toEqual(['#one']);
    });

    it('moves aria-current and the class from link to link, one at a time', async () => {
        await mount(bar() + sections());

        passed('one', 'two');

        expect(links().map((link) => link.getAttribute('aria-current'))).toEqual([null, 'location', null]);
        expect(links().map((link) => link.classList.contains('ux-scrollspy__link--current'))).toEqual([false, true, false]);
        expect(links()[0].hasAttribute('class')).toBe(true);
    });
});

describe('missing targets', () => {
    it('ignores links whose target is not on the page and links to other pages', async () => {
        await mount(
            `<nav data-controller="${IDENTIFIER}"><ul>` +
                '<li><a href="#gone">Gone</a></li><li><a href="/elsewhere">Elsewhere</a></li><li><a href="#">Top</a></li>' +
                '<li><a href="#one">One</a></li><li><a href="#two">Two</a></li></ul></nav>' +
                sections(['one', 'two'])
        );

        expect(Array.from(lineObserver().targets)).toEqual([section('one'), section('two')]);
        expect(current()).toEqual(['#one']);
        passed('one', 'two');
        expect(current()).toEqual(['#two']);
        endObserver().deliver([[document.documentElement, false]]);
        expect(current()).toEqual(['#two']);

        const event = click(links()[0]);
        expect(event.defaultPrevented).toBe(false);
        expect(window.scrollTo).not.toHaveBeenCalled();
    });

    it('marks nothing and throws nothing when no link has a target', async () => {
        await mount(bar('', ['gone', 'lost']));

        expect(current()).toEqual([]);
        expect(lineObserver()?.targets.size ?? 0).toBe(0);
    });

    it('finds a section whose id needs percent-decoding', async () => {
        await mount(`<nav data-controller="${IDENTIFIER}"><a href="#caf%C3%A9">Café</a></nav><section id="café"></section>`);

        expect(Array.from(lineObserver().targets)).toEqual([document.getElementById('café')]);
    });
});

describe('choosing a link', () => {
    it('scrolls smoothly so the section lands under the bar, and records it in the address', async () => {
        await mount(bar() + sections());
        rect(section('two'), { top: 500 });
        const scrollY = Object.getOwnPropertyDescriptor(window, 'scrollY');
        Object.defineProperty(window, 'scrollY', { configurable: true, value: 300 });
        const replaceState = vi.spyOn(window.history, 'replaceState');

        const event = click(links()[1]);

        expect(event.defaultPrevented).toBe(true);
        expect(window.scrollTo).toHaveBeenCalledWith({ top: 300 + 500 - BAR, behavior: 'smooth' });
        expect(replaceState).toHaveBeenCalledWith(window.history.state, '', '#two');
        Object.defineProperty(window, 'scrollY', scrollY);
    });

    it('honours a larger scroll-margin-top the page gives the section', async () => {
        await mount(bar() + sections());
        rect(section('two'), { top: 500 });
        section('two').style.scrollMarginTop = '80px';

        click(links()[1]);

        expect(window.scrollTo).toHaveBeenCalledWith({ top: 500 - 80, behavior: 'smooth' });
    });

    it('jumps without animation under prefers-reduced-motion', async () => {
        reducedMotion = true;
        await mount(bar() + sections());
        rect(section('three'), { top: 900 });

        click(links()[2]);

        expect(window.scrollTo).toHaveBeenCalledWith({ top: 900 - BAR, behavior: 'instant' });
    });

    it('moves focus to the section without scrolling, through a tabindex removed when focus leaves', async () => {
        await mount(bar() + sections() + '<button type="button" id="after">After</button>');
        const focus = vi.spyOn(section('two'), 'focus');

        click(links()[1]);

        expect(document.activeElement).toBe(section('two'));
        expect(focus).toHaveBeenCalledWith({ preventScroll: true });
        expect(section('two').getAttribute('tabindex')).toBe('-1');

        document.getElementById('after').focus();
        expect(section('two').hasAttribute('tabindex')).toBe(false);
    });

    it('keeps a tabindex the section already had', async () => {
        await mount(bar() + '<section id="one" tabindex="0"></section>' + sections(['two', 'three']));

        click(links()[0]);
        document.body.focus();
        section('two').focus();

        expect(section('one').getAttribute('tabindex')).toBe('0');
    });

    it('marks the chosen section at once and keeps it while the page scrolls there, until the reader scrolls', async () => {
        await mount(bar() + sections());

        click(links()[2]);
        expect(current()).toEqual(['#three']);

        passed('one', 'two');
        expect(current()).toEqual(['#three']);

        window.dispatchEvent(new Event('wheel'));
        expect(current()).toEqual(['#two']);
    });

    it('lets go at the first scroll after its own scroll has come to rest, as from a dragged scrollbar', async () => {
        await mount(bar() + sections());

        click(links()[2]);
        window.dispatchEvent(new Event('scroll'));
        passed('one', 'two');
        window.dispatchEvent(new Event('scroll'));
        expect(current()).toEqual(['#three']);

        await new Promise((resolve) => setTimeout(resolve, 250));
        expect(current()).toEqual(['#three']);
        window.dispatchEvent(new Event('scroll'));
        expect(current()).toEqual(['#two']);
    });

    it('leaves a click with a modifier key to the browser', async () => {
        await mount(bar() + sections());

        const event = new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true });
        links()[1].dispatchEvent(event);

        expect(event.defaultPrevented).toBe(false);
        expect(window.scrollTo).not.toHaveBeenCalled();
    });
});

describe('the phone fold', () => {
    it('is off on a wide screen: no toggle, links in a row', async () => {
        const nav = await mount(bar() + sections());

        expect(toggle().hidden).toBe(true);
        expect(nav.classList.contains('ux-scrollspy--folded')).toBe(false);
    });

    it('folds below the breakpoint into a toggle naming the label and the current section', async () => {
        narrow = true;
        const nav = await mount(bar() + sections());
        const button = toggle();

        expect(nav.classList.contains('ux-scrollspy--folded')).toBe(true);
        expect(button.hidden).toBe(false);
        expect(button.type).toBe('button');
        expect(button.getAttribute('aria-expanded')).toBe('false');
        expect(button.getAttribute('aria-controls')).toBe(nav.querySelector('ul').id);
        expect(nav.querySelector('ul').id).not.toBe('');
        expect(button.querySelector('.ux-scrollspy__label').textContent).toBe('On this page');
        expect(button.querySelector('.ux-scrollspy__current').textContent).toBe('One');
        expect(button.nextElementSibling).toBe(nav.querySelector('ul'));
    });

    it('takes its label from the label value and its breakpoint from the breakpoint value', async () => {
        await mount(bar(`${value('label', 'Sur cette page')} ${value('breakpoint', '900')}`) + sections());

        expect(toggle().querySelector('.ux-scrollspy__label').textContent).toBe('Sur cette page');
        expect(window.matchMedia).toHaveBeenCalledWith('(max-width: 900px)');
    });

    it('follows the media query as the window is resized', async () => {
        const nav = await mount(bar() + sections());
        const query = media.find((list) => '(max-width: 640px)' === list.media);

        narrow = true;
        query.listeners.forEach((listener) => listener({ matches: true }));
        expect(nav.classList.contains('ux-scrollspy--folded')).toBe(true);

        click(toggle());
        narrow = false;
        query.listeners.forEach((listener) => listener({ matches: false }));
        expect(nav.classList.contains('ux-scrollspy--folded')).toBe(false);
        expect(nav.classList.contains('ux-scrollspy--open')).toBe(false);
        expect(toggle().hidden).toBe(true);
    });

    it('opens and closes the list with the toggle', async () => {
        narrow = true;
        const nav = await mount(bar() + sections());

        click(toggle());
        expect(nav.classList.contains('ux-scrollspy--open')).toBe(true);
        expect(toggle().getAttribute('aria-expanded')).toBe('true');

        click(toggle());
        expect(nav.classList.contains('ux-scrollspy--open')).toBe(false);
        expect(toggle().getAttribute('aria-expanded')).toBe('false');
    });

    it('closes on Escape and gives focus back to the toggle', async () => {
        narrow = true;
        const nav = await mount(bar() + sections());
        click(toggle());
        links()[1].focus();

        press(links()[1], 'Escape');

        expect(nav.classList.contains('ux-scrollspy--open')).toBe(false);
        expect(document.activeElement).toBe(toggle());
    });

    it('closes on a press outside the bar, not on one inside', async () => {
        narrow = true;
        const nav = await mount(bar() + sections());
        click(toggle());

        nav.querySelector('ul').dispatchEvent(new Event('pointerdown', { bubbles: true }));
        expect(nav.classList.contains('ux-scrollspy--open')).toBe(true);

        section('two').dispatchEvent(new Event('pointerdown', { bubbles: true }));
        expect(nav.classList.contains('ux-scrollspy--open')).toBe(false);
    });

    it('closes when a link is chosen', async () => {
        narrow = true;
        const nav = await mount(bar() + sections());
        click(toggle());

        click(links()[2]);

        expect(nav.classList.contains('ux-scrollspy--open')).toBe(false);
        expect(toggle().querySelector('.ux-scrollspy__current').textContent).toBe('Three');
    });

    it('closes when focus leaves the bar', async () => {
        narrow = true;
        const nav = await mount(bar() + sections() + '<button type="button" id="after">After</button>');
        click(toggle());
        links()[0].focus();

        document.getElementById('after').focus();

        expect(nav.classList.contains('ux-scrollspy--open')).toBe(false);
    });

    it('keeps the toggle text on the current section', async () => {
        narrow = true;
        await mount(bar() + sections());

        passed('one', 'two');
        expect(toggle().querySelector('.ux-scrollspy__current').textContent).toBe('Two');
        endObserver().deliver([[document.documentElement, false]]);
        expect(toggle().querySelector('.ux-scrollspy__current').textContent).toBe('Three');
    });
});

describe('too many links for one line', () => {
    it('folds on a wide screen when the links do not fit, and unfolds when they do again', async () => {
        document.body.innerHTML = bar() + sections();
        const list = document.querySelector('ul');
        let needed = 1200;
        Object.defineProperty(list, 'scrollWidth', { configurable: true, get: () => needed });
        Object.defineProperty(list, 'clientWidth', { configurable: true, get: () => 900 });
        const nav = document.querySelector('nav');
        await waitFor(() => expect(application.getControllerForElementAndIdentifier(nav, IDENTIFIER)).not.toBeNull());

        expect(nav.classList.contains('ux-scrollspy--folded')).toBe(true);
        expect(toggle().hidden).toBe(false);

        needed = 800;
        resizeObservers.filter((observer) => !observer.disconnected).forEach((observer) => observer.deliver());

        expect(nav.classList.contains('ux-scrollspy--folded')).toBe(false);
        expect(toggle().hidden).toBe(true);
    });
});

describe('a change of size', () => {
    it('measures the bar again and moves the line when the bar or the window changes size', async () => {
        const nav = await mount(bar() + sections());
        const first = lineObserver();
        passed('one', 'two');

        nav.getBoundingClientRect = () => ({ top: 0, bottom: 60, height: 60, width: 1000, left: 0, right: 1000 });
        resizeObservers.find((observer) => observer.targets.has(nav)).deliver();

        expect(document.documentElement.style.getPropertyValue('--ux-scrollspy-offset')).toBe('60px');
        expect(first.disconnected).toBe(true);
        expect(lineObserver().rootMargin).toBe(`1000000px 0px ${60 + 40 - VIEWPORT}px 0px`);
        expect(current()).toEqual(['#two']);

        Object.defineProperty(document.documentElement, 'clientHeight', { configurable: true, value: 600 });
        window.dispatchEvent(new Event('resize'));
        expect(lineObserver().rootMargin).toBe(`1000000px 0px ${60 + 40 - 600}px 0px`);
    });
});

describe('refresh', () => {
    it('picks up sections and links added after connect', async () => {
        const nav = await mount(bar('', ['one', 'two', 'later']) + sections(['one', 'two']));
        expect(lineObserver().targets.size).toBe(2);

        document.body.insertAdjacentHTML('beforeend', '<section id="later"></section>');
        application.getControllerForElementAndIdentifier(nav, IDENTIFIER).refresh();

        expect(Array.from(lineObserver().targets)).toContain(section('later'));
        expect(live().filter((observer) => !observer.targets.has(document.documentElement))).toHaveLength(1);
    });
});

describe('disconnect', () => {
    it('stops observing and removes everything it added', async () => {
        narrow = true;
        const nav = await mount(bar() + sections());
        click(toggle());
        click(links()[1]);
        passed('one');

        nav.removeAttribute('data-controller');
        await waitFor(() => expect(live()).toHaveLength(0));

        expect(resizeObservers.every((observer) => observer.disconnected)).toBe(true);
        expect(media.every((list) => 0 === list.listeners.size)).toBe(true);
        expect(toggle()).toBeNull();
        expect(nav.getAttribute('class')).toBe('ux-scrollspy');
        expect(nav.querySelector('ul').hasAttribute('id')).toBe(false);
        expect(current()).toEqual([]);
        expect(links().map((link) => link.getAttribute('class'))).toEqual(['ux-scrollspy__link', 'ux-scrollspy__link', 'ux-scrollspy__link']);
        expect(section('two').hasAttribute('tabindex')).toBe(false);
        expect(document.documentElement.style.getPropertyValue('--ux-scrollspy-offset')).toBe('');
        expect(nav.innerHTML).toBe(document.createRange().createContextualFragment(bar()).firstElementChild.innerHTML);
    });

    it('no longer reacts to clicks, keys or presses outside', async () => {
        const nav = await mount(bar() + sections());

        nav.removeAttribute('data-controller');
        await waitFor(() => expect(live()).toHaveLength(0));

        expect(click(links()[1]).defaultPrevented).toBe(false);
        window.dispatchEvent(new Event('resize'));
        expect(live()).toHaveLength(0);
    });

    it('connects again cleanly after a disconnect', async () => {
        const nav = await mount(bar() + sections());

        nav.removeAttribute('data-controller');
        await waitFor(() => expect(live()).toHaveLength(0));
        nav.setAttribute('data-controller', IDENTIFIER);
        await waitFor(() => expect(live()).toHaveLength(2));
        await flush();

        expect(nav.querySelectorAll('.ux-scrollspy__toggle')).toHaveLength(1);
        expect(current()).toEqual(['#one']);
    });
});
