import { Application } from '@hotwired/stimulus';
import { waitFor } from '@testing-library/dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DisclosureController from '../../dist/controller.js';

const IDENTIFIER = 'motownict--ux-disclosure--disclosure';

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

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const running = () => animations.filter((animation) => 'running' === animation.playState);
const finishAll = async () => {
    running().forEach((animation) => animation.finish());
    await flush();
};

const mount = async (html) => {
    document.body.innerHTML = html;
    const container = document.querySelector(`[data-controller~="${IDENTIFIER}"]`);
    await waitFor(() => expect(application.getControllerForElementAndIdentifier(container, IDENTIFIER)).not.toBeNull());

    return container;
};

const value = (name, text) => `data-${IDENTIFIER}-${name}-value="${text}"`;
const item = (summary, attributes = '', content = `<div class="body">About ${summary}</div>`) =>
    `<details ${attributes}><summary>${summary}</summary>${content}</details>`;
const accordion = (attributes = '', inner = item('One') + item('Two') + item('Three')) =>
    `<div data-controller="${IDENTIFIER}" ${attributes}>${inner}</div>`;
const toggleAllButton = (attributes = '') =>
    `<button type="button" data-action="${IDENTIFIER}#toggleAll" data-${IDENTIFIER}-target="toggleAll" ${attributes}>Toggle</button>`;

const details = () => Array.from(document.querySelectorAll('details'));
const summaryOf = (element) => element.querySelector(':scope > summary');
const openStates = () => details().map((element) => element.open);

const click = (element, init = {}) => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, ...init });
    element.dispatchEvent(event);

    return event;
};

const press = (element, key) => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    element.dispatchEvent(event);

    return event;
};

beforeEach(() => {
    animations = [];
    reducedMotion = false;
    stubAnimate();
    window.matchMedia = vi.fn((query) => ({
        matches: '(prefers-reduced-motion: reduce)' === query && reducedMotion,
        media: query,
        addEventListener() {},
        removeEventListener() {},
    }));
    application = Application.start();
    application.register(IDENTIFIER, DisclosureController);
});

afterEach(async () => {
    document.body.innerHTML = '';
    await Promise.resolve();
    application.stop();
    delete Element.prototype.animate;
    delete window.matchMedia;
});

describe('connect', () => {
    it('changes nothing in the markup and keeps each open state', async () => {
        const html = accordion('', item('One') + item('Two', 'open'));
        const container = await mount(html);

        expect(container.innerHTML).toBe(document.createRange().createContextualFragment(html).firstElementChild.innerHTML);
        expect(openStates()).toEqual([false, true]);
        expect(animations).toHaveLength(0);
    });

    it('leaves details outside the container to the browser', async () => {
        document.body.innerHTML = `${item('Outside')}${accordion()}`;
        await waitFor(() => expect(application.controllers).toHaveLength(1));
        const outside = details()[0];

        const event = click(summaryOf(outside));

        expect(event.defaultPrevented).toBe(false);
        expect(Element.prototype.animate).not.toHaveBeenCalled();
    });
});

describe('click', () => {
    it('opens a closed item: open at once, the content grows and fades in, then the overflow is restored', async () => {
        await mount(accordion());
        const [first] = details();
        const body = first.querySelector('.body');
        body.style.overflow = 'auto';

        const event = click(summaryOf(first));

        expect(event.defaultPrevented).toBe(true);
        expect(first.open).toBe(true);
        expect(animations).toHaveLength(1);
        const [{ element, keyframes, options }] = animations;
        expect(element).toBe(body);
        expect(keyframes[0]).toMatchObject({ height: '0px', paddingTop: '0px', paddingBottom: '0px', opacity: 0 });
        expect(keyframes[1].opacity).toBe(1);
        expect(options).toEqual({ duration: 300, easing: 'cubic-bezier(.2, .7, .2, 1)' });
        expect(body.style.overflow).toBe('hidden');

        await finishAll();

        expect(first.open).toBe(true);
        expect(body.style.overflow).toBe('auto');
    });

    it('closes an open item only when the content has shrunk', async () => {
        await mount(accordion('', item('One', 'open')));
        const [first] = details();

        click(summaryOf(first));

        expect(first.open).toBe(true);
        expect(first.classList.contains('ux-disclosure__closing')).toBe(true);
        expect(animations[0].keyframes[0].opacity).toBe(1);
        expect(animations[0].keyframes[1]).toMatchObject({ height: '0px', opacity: 0 });

        await finishAll();

        expect(first.open).toBe(false);
        expect(first.hasAttribute('class')).toBe(false);
        expect(first.querySelector('.body').getAttribute('style')).toBeNull();
    });

    it('fires toggle as the native element does', async () => {
        await mount(accordion());
        const [first] = details();
        const toggles = [];
        first.addEventListener('toggle', () => toggles.push(first.open));

        click(summaryOf(first));
        await finishAll();
        click(summaryOf(first));
        await finishAll();
        await flush();

        expect(toggles).toEqual([true, false]);
    });

    it('reads the duration and the easing from its values', async () => {
        await mount(accordion(`${value('duration', '120')} ${value('easing', 'linear')}`));

        click(summaryOf(details()[1]));

        expect(animations[0].options).toEqual({ duration: 120, easing: 'linear' });
    });

    it('animates every element of the content and closes when all of them are done', async () => {
        await mount(accordion('', item('One', 'open', '<p>First</p>text<p>Second</p>')));
        const [first] = details();

        click(summaryOf(first));
        expect(animations.map((animation) => animation.element.textContent)).toEqual(['First', 'Second']);

        animations[0].finish();
        await flush();
        expect(first.open).toBe(true);

        animations[1].finish();
        await flush();
        expect(first.open).toBe(false);
    });

    it('toggles an item without content at once', async () => {
        await mount(accordion('', item('Empty', '', '')));

        click(summaryOf(details()[0]));

        expect(details()[0].open).toBe(true);
        expect(animations).toHaveLength(0);
    });

    it('leaves a click on a link inside the summary alone', async () => {
        await mount(accordion('', item('<a href="#more">More</a> One')));

        const event = click(document.querySelector('summary a'));

        expect(event.defaultPrevented).toBe(false);
        expect(animations).toHaveLength(0);
    });

    it('enhances only the details matching its selector', async () => {
        await mount(accordion(value('selector', '.faq'), item('One', 'class="faq"') + item('Two')));
        const [faq, other] = details();

        click(summaryOf(faq));
        const event = click(summaryOf(other));

        expect(animations.map((animation) => animation.element.closest('details'))).toEqual([faq]);
        expect(event.defaultPrevented).toBe(false);
    });

    it('handles a nested item by its own summary', async () => {
        await mount(accordion('', item('Outer', 'open', `<div class="body">${item('Inner')}</div>`)));
        const [outer, inner] = details();

        click(summaryOf(inner));

        expect(inner.open).toBe(true);
        expect(outer.open).toBe(true);
        expect(animations.map((animation) => animation.element.closest('details'))).toEqual([inner]);
    });
});

describe('keyboard', () => {
    it('lets Enter and Space through and animates the click the browser makes of them', async () => {
        await mount(accordion());
        const [first, second] = details();

        expect(press(summaryOf(first), 'Enter').defaultPrevented).toBe(false);
        click(summaryOf(first), { detail: 0 });
        expect(press(summaryOf(second), ' ').defaultPrevented).toBe(false);
        click(summaryOf(second), { detail: 0 });

        expect(animations).toHaveLength(2);
        await finishAll();
        expect(openStates()).toEqual([true, true, false]);
    });
});

describe('a second click during the animation', () => {
    it('turns an opening item back from where it is and ends closed', async () => {
        await mount(accordion());
        const [first] = details();

        click(summaryOf(first));
        const opening = animations[0];
        const midway = { height: '37px', paddingTop: '2px', paddingBottom: '3px', opacity: '0.4' };
        const full = { height: '80px', paddingTop: '8px', paddingBottom: '8px', opacity: '1' };
        vi.spyOn(window, 'getComputedStyle').mockImplementation((element) => ('hidden' === element.style.overflow ? midway : full));
        click(summaryOf(first));

        expect(opening.playState).toBe('idle');
        expect(animations).toHaveLength(2);
        expect(animations[1].keyframes[0]).toEqual({ height: '37px', paddingTop: '2px', paddingBottom: '3px', opacity: 0.4 });
        expect(animations[1].keyframes[1]).toMatchObject({ height: '0px', opacity: 0 });
        vi.mocked(window.getComputedStyle).mockRestore();

        await finishAll();

        expect(first.open).toBe(false);
        expect(first.querySelector('.body').getAttribute('style')).toBeNull();
    });

    it('turns a closing item back and the cancelled close never lands', async () => {
        await mount(accordion('', item('One', 'open')));
        const [first] = details();

        click(summaryOf(first));
        click(summaryOf(first));
        await flush();

        expect(first.open).toBe(true);
        expect(first.classList.contains('ux-disclosure__closing')).toBe(false);

        await finishAll();
        expect(first.open).toBe(true);
    });

    it('ends in the state of the last of many quick clicks', async () => {
        await mount(accordion());
        const [first] = details();

        for (let i = 0; i < 5; ++i) {
            click(summaryOf(first));
        }
        await finishAll();

        expect(first.open).toBe(true);
        expect(running()).toHaveLength(0);
    });
});

describe('without motion', () => {
    it('toggles at once under prefers-reduced-motion', async () => {
        reducedMotion = true;
        await mount(accordion());
        const [first] = details();
        const toggled = new Promise((resolve) => first.addEventListener('toggle', resolve, { once: true }));

        const event = click(summaryOf(first));

        expect(event.defaultPrevented).toBe(true);
        expect(first.open).toBe(true);
        expect(Element.prototype.animate).not.toHaveBeenCalled();
        await toggled;

        click(summaryOf(first));
        expect(first.open).toBe(false);
    });

    it('toggles at once in a browser without the Web Animations API', async () => {
        delete Element.prototype.animate;
        await mount(accordion('', item('One', 'open')));
        const [first] = details();

        click(summaryOf(first));

        expect(first.open).toBe(false);
    });

    it('toggles at once where matchMedia is missing too', async () => {
        delete Element.prototype.animate;
        delete window.matchMedia;
        await mount(accordion());

        click(summaryOf(details()[0]));

        expect(details()[0].open).toBe(true);
    });
});

describe('exclusive', () => {
    it('closes the other open items, animated, when one opens', async () => {
        await mount(accordion(value('exclusive', 'true'), item('One', 'open') + item('Two') + item('Three', 'open')));
        const [one, two, three] = details();

        click(summaryOf(two));

        expect(one.classList.contains('ux-disclosure__closing')).toBe(true);
        expect(three.classList.contains('ux-disclosure__closing')).toBe(true);
        expect(animations).toHaveLength(3);

        await finishAll();
        expect(openStates()).toEqual([false, true, false]);
    });

    it('keeps the others open without it', async () => {
        await mount(accordion('', item('One', 'open') + item('Two')));

        click(summaryOf(details()[1]));
        await finishAll();

        expect(openStates()).toEqual([true, true]);
    });

    it('never closes the item an opened one sits in', async () => {
        await mount(accordion(value('exclusive', 'true'), item('Outer', 'open', `<div class="body">${item('Inner')}</div>`) + item('Other')));
        const [outer, inner] = details();

        click(summaryOf(inner));
        await finishAll();

        expect(outer.open).toBe(true);
        expect(inner.open).toBe(true);
    });

    it('also applies when other code opens an item', async () => {
        await mount(accordion(value('exclusive', 'true'), item('One', 'open') + item('Two')));
        const [one, two] = details();

        two.open = true;
        await flush();
        await finishAll();

        expect(one.open).toBe(false);
        expect(two.open).toBe(true);
    });

    it('takes over the native name groups, so their closing is animated too, and gives the names back', async () => {
        const container = await mount(accordion('', item('One', 'name="a" open') + item('Two', 'name="a"') + item('Three', 'open')));
        const [one, two, three] = details();

        expect(details().map((element) => element.getAttribute('name'))).toEqual([null, null, null]);

        click(summaryOf(two));
        expect(one.classList.contains('ux-disclosure__closing')).toBe(true);
        await finishAll();
        expect(openStates()).toEqual([false, true, true]);
        expect(three.open).toBe(true);

        container.removeAttribute('data-controller');
        await waitFor(() => expect(one.getAttribute('name')).toBe('a'));
        expect(two.getAttribute('name')).toBe('a');
        expect(three.hasAttribute('name')).toBe(false);
    });
});

describe('open all and close all', () => {
    it('shows its button, labels it and reflects the state in aria-expanded', async () => {
        await mount(accordion('', toggleAllButton('hidden') + item('One') + item('Two', 'open')));
        const button = document.querySelector('button');

        await waitFor(() => expect(button.hidden).toBe(false));
        expect(button.textContent).toBe('Open all');
        expect(button.getAttribute('aria-expanded')).toBe('false');

        click(button);
        expect(button.textContent).toBe('Close all');
        expect(button.getAttribute('aria-expanded')).toBe('true');
        await finishAll();
        expect(openStates()).toEqual([true, true]);

        click(button);
        expect(button.textContent).toBe('Open all');
        expect(button.getAttribute('aria-expanded')).toBe('false');
        expect(animations.filter((animation) => 'running' === animation.playState)).toHaveLength(2);
        await finishAll();
        expect(openStates()).toEqual([false, false]);
    });

    it('takes its labels from the values', async () => {
        await mount(accordion(`${value('open-all-label', 'Expand all')} ${value('close-all-label', 'Collapse all')}`, toggleAllButton() + item('One')));
        const button = document.querySelector('button');

        await waitFor(() => expect(button.textContent).toBe('Expand all'));
        click(button);
        expect(button.textContent).toBe('Collapse all');
    });

    it('follows the items opened and closed one by one', async () => {
        await mount(accordion('', toggleAllButton() + item('One') + item('Two', 'open')));
        const button = document.querySelector('button');
        await waitFor(() => expect(button.textContent).toBe('Open all'));

        click(summaryOf(details()[0]));
        expect(button.textContent).toBe('Close all');
        expect(button.getAttribute('aria-expanded')).toBe('true');

        click(summaryOf(details()[1]));
        expect(button.textContent).toBe('Open all');
    });

    it('opens every item in an exclusive container too', async () => {
        await mount(accordion(value('exclusive', 'true'), toggleAllButton() + item('One', 'open') + item('Two') + item('Three')));

        click(document.querySelector('button'));
        await flush();
        await finishAll();

        expect(openStates()).toEqual([true, true, true]);
    });

    it('works on items without animation as well', async () => {
        reducedMotion = true;
        await mount(accordion('', toggleAllButton() + item('One') + item('Two')));

        click(document.querySelector('button'));

        expect(openStates()).toEqual([true, true]);
    });
});

describe('content added later', () => {
    it('animates a details added after the controller connected and counts it for open all', async () => {
        const container = await mount(accordion('', toggleAllButton() + item('One', 'open')));
        const button = document.querySelector('button');
        await waitFor(() => expect(button.textContent).toBe('Close all'));

        container.insertAdjacentHTML('beforeend', item('Later', 'name="g"'));
        const later = details()[1];
        await waitFor(() => expect(button.textContent).toBe('Open all'));
        expect(later.hasAttribute('name')).toBe(false);

        click(summaryOf(later));
        expect(animations).toHaveLength(1);
        expect(animations[0].element.closest('details')).toBe(later);
        expect(button.textContent).toBe('Close all');
    });

    it('gives the name back to a details taken out of the container', async () => {
        await mount(accordion('', item('One', 'name="g"')));
        const [one] = details();

        one.remove();

        await waitFor(() => expect(one.getAttribute('name')).toBe('g'));
    });
});

describe('disconnect', () => {
    it('stops listening and leaves each item as it is', async () => {
        const container = await mount(accordion('', toggleAllButton('hidden') + item('One', 'open') + item('Two')));
        const button = document.querySelector('button');
        await waitFor(() => expect(button.hidden).toBe(false));

        container.removeAttribute('data-controller');
        await waitFor(() => expect(button.hidden).toBe(true));

        expect(openStates()).toEqual([true, false]);
        const event = click(summaryOf(details()[1]));
        expect(event.defaultPrevented).toBe(false);
        expect(Element.prototype.animate).not.toHaveBeenCalled();
    });

    it('settles a running animation in the state that was asked for', async () => {
        const container = await mount(accordion('', item('One', 'open') + item('Two')));
        const [one, two] = details();
        click(summaryOf(one));
        click(summaryOf(two));

        container.removeAttribute('data-controller');
        await waitFor(() => expect(running()).toHaveLength(0));

        expect(openStates()).toEqual([false, true]);
        expect(one.hasAttribute('class')).toBe(false);
        expect(one.querySelector('.body').getAttribute('style')).toBeNull();
        expect(two.querySelector('.body').getAttribute('style')).toBeNull();
    });

    it('connects again cleanly after a disconnect, once', async () => {
        const connects = vi.spyOn(DisclosureController.prototype, 'connect');
        const disconnects = vi.spyOn(DisclosureController.prototype, 'disconnect');
        const container = await mount(accordion());

        container.removeAttribute('data-controller');
        await waitFor(() => expect(disconnects).toHaveBeenCalledTimes(1));
        container.setAttribute('data-controller', IDENTIFIER);
        await waitFor(() => expect(connects).toHaveBeenCalledTimes(2));
        await flush();

        click(summaryOf(details()[0]));

        expect(animations).toHaveLength(1);
        expect(connects).toHaveBeenCalledTimes(2);
        expect(disconnects).toHaveBeenCalledTimes(1);
    });
});
