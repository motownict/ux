/*
 * Hand-written ES module: there is no build step, this file is what the browser loads.
 *
 * https://symfony.com/doc/current/frontend/create_ux_bundle.html ("You can either write raw JS in this
 * dist/controller.js file…"). The default export is required by the loader StimulusBundle generates
 * (symfony/stimulus-bundle src/AssetMapper/StimulusLoaderJavaScriptCompiler.php: "import controller_N from …").
 *
 * The section in view is decided from IntersectionObserver entries, never from layout reads on scroll
 * (https://w3c.github.io/IntersectionObserver/). Two observers, both on the viewport:
 *  - the line: the root rectangle is stretched far upwards and its bottom edge moved to a line just under the bar,
 *    so a section intersects it exactly while its top is at or above the line. A section that jumps from below the
 *    line to far above it in one frame still changes from not intersecting to intersecting, so no crossing is
 *    missed;
 *  - the end: the root rectangle starts just below the viewport and reaches far down, so the root element stops
 *    intersecting it when the page is scrolled to the bottom.
 * The current link carries aria-current="location", "the current location within an environment or context"
 * (https://www.w3.org/TR/wai-aria-1.2/#aria-current): the reader's place in the page.
 */
import { Controller } from '@hotwired/stimulus';

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';
const REACH = 1000000;
const END_TOLERANCE = 2;
const OFFSET = '--ux-scrollspy-offset';
const READY = 'ux-scrollspy--ready';
const FOLDED = 'ux-scrollspy--folded';
const OPEN = 'ux-scrollspy--open';
const CURRENT = 'ux-scrollspy__link--current';
const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ']);
const SCROLL_REST = 150;

let lists = 0;

/**
 * The index of the current section. passed holds, per link in page order, whether its section's top is at or above
 * the line (true or false), or null when the link has no section on the page. The current section is the last one
 * that has passed; the first one while none has; the last one when the page is scrolled to the bottom. -1 when no
 * link has a section.
 */
export function currentSection(passed, atBottom) {
    let first = -1;
    let last = -1;
    let reached = -1;

    passed.forEach((state, index) => {
        if (null === state || undefined === state) {
            return;
        }
        if (-1 === first) {
            first = index;
        }
        last = index;
        if (true === state) {
            reached = index;
        }
    });

    if (atBottom) {
        return last;
    }

    return -1 === reached ? first : reached;
}

function targetOf(link) {
    const href = link.getAttribute('href') ?? '';
    if (!href.startsWith('#') || href.length < 2) {
        return null;
    }

    const id = href.slice(1);
    const target = document.getElementById(id);
    if (null !== target) {
        return target;
    }
    try {
        return document.getElementById(decodeURIComponent(id));
    } catch {
        return null;
    }
}

function reducedMotion() {
    return window.matchMedia?.(REDUCED_MOTION).matches ?? false;
}

function pixels(value) {
    const number = parseFloat(value);

    return Number.isFinite(number) ? number : 0;
}

function dropEmptyClass(element) {
    if ('' === element.getAttribute('class')) {
        element.removeAttribute('class');
    }
}

export default class extends Controller {
    static targets = ['list'];

    static values = {
        label: { type: String, default: 'On this page' },
        breakpoint: { type: Number, default: 640 },
        lead: { type: Number, default: 40 },
    };

    initialize() {
        this.connected = false;
    }

    connect() {
        this.sections = [];
        this.passed = new Map();
        this.atBottom = false;
        this.pinned = null;
        this.settled = false;
        this.rest = null;
        this.tabbed = null;
        this.offset = null;
        this.viewport = null;
        this.lineObserver = null;
        this.endObserver = null;
        this.query = null;

        this.list = this.findList();
        this.addedId = false;
        if (null !== this.list && '' === this.list.id) {
            this.list.id = `ux-scrollspy-${++lists}`;
            this.addedId = true;
        }
        this.toggle = this.buildToggle();
        if (null !== this.list) {
            this.list.before(this.toggle);
        } else {
            this.element.prepend(this.toggle);
        }
        this.element.classList.add(READY);

        this.element.addEventListener('click', this.choose);
        this.element.addEventListener('focusout', this.left);
        document.addEventListener('pointerdown', this.pressed);
        document.addEventListener('keydown', this.keyed);
        window.addEventListener('resize', this.resized);
        this.resizeObserver = 'function' === typeof window.ResizeObserver ? new window.ResizeObserver(this.resized) : null;
        this.resizeObserver?.observe(this.element);

        this.connected = true;
        this.watchBreakpoint();
        this.refresh();
    }

    disconnect() {
        this.connected = false;
        this.stopObserving();
        this.resizeObserver?.disconnect();
        this.resizeObserver = null;
        this.unwatchBreakpoint();
        this.unpin();
        this.untab();

        this.element.removeEventListener('click', this.choose);
        this.element.removeEventListener('focusout', this.left);
        document.removeEventListener('pointerdown', this.pressed);
        document.removeEventListener('keydown', this.keyed);
        window.removeEventListener('resize', this.resized);

        this.toggle.remove();
        if (this.addedId) {
            this.list.removeAttribute('id');
        }
        this.element.classList.remove(READY, FOLDED, OPEN);
        dropEmptyClass(this.element);
        this.mark(-1);

        const root = document.documentElement;
        if (null !== this.offset && root.style.getPropertyValue(OFFSET) === `${this.offset}px`) {
            root.style.removeProperty(OFFSET);
            if ('' === root.getAttribute('style')) {
                root.removeAttribute('style');
            }
        }
    }

    labelValueChanged() {
        if (this.connected) {
            this.toggle.querySelector('.ux-scrollspy__label').textContent = this.labelValue;
        }
    }

    breakpointValueChanged() {
        if (this.connected) {
            this.watchBreakpoint();
            this.fold();
        }
    }

    leadValueChanged() {
        if (this.connected) {
            this.measure(true);
        }
    }

    /** Reads the links and their sections again, for sections or links added after the controller connected. */
    refresh() {
        if (!this.connected) {
            return;
        }

        this.unpin();
        this.mark(-1);
        this.sections = Array.from(this.element.querySelectorAll('a[href]')).map((link) => ({ link, target: targetOf(link) }));
        this.fold();
        this.measure(true);
        this.render();
    }

    choose = (event) => {
        if (event.defaultPrevented || event.button > 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
            return;
        }

        const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
        const index = this.sections.findIndex((section) => section.link === link);
        if (-1 === index || null === this.sections[index].target) {
            return;
        }

        event.preventDefault();
        this.setOpen(false);
        this.go(index);
    };

    flip = () => {
        this.setOpen(!this.element.classList.contains(OPEN));
    };

    pressed = (event) => {
        if (this.element.classList.contains(OPEN) && !this.element.contains(event.target)) {
            this.setOpen(false);
        }
    };

    keyed = (event) => {
        if ('Escape' !== event.key || !this.element.classList.contains(OPEN)) {
            return;
        }

        const inside = this.element.contains(document.activeElement);
        this.setOpen(false);
        if (inside) {
            this.toggle.focus();
        }
    };

    left = (event) => {
        if (null !== event.relatedTarget && !this.element.contains(event.relatedTarget)) {
            this.setOpen(false);
        }
    };

    resized = () => {
        if (this.connected) {
            this.fold();
            this.measure(false);
        }
    };

    crossed = (entries) => {
        for (const entry of entries) {
            this.passed.set(entry.target, entry.isIntersecting);
        }
        this.render();
    };

    ended = (entries) => {
        if (entries.length > 0) {
            this.atBottom = !entries[entries.length - 1].isIntersecting;
            this.render();
        }
    };

    unpinOnScroll = (event) => {
        if ('keydown' === event.type && !SCROLL_KEYS.has(event.key)) {
            return;
        }
        if ('scroll' === event.type && !this.settled) {
            this.awaitRest();

            return;
        }
        this.unpin();
        this.render();
    };

    untab = () => {
        if (null !== this.tabbed) {
            this.tabbed.removeEventListener('blur', this.untab);
            this.tabbed.removeAttribute('tabindex');
            this.tabbed = null;
        }
    };

    findList() {
        if (this.hasListTarget) {
            return this.listTarget;
        }

        const link = this.element.querySelector('a[href]');
        const list = link?.closest('ul, ol') ?? link?.parentElement ?? null;

        return null !== list && list !== this.element && this.element.contains(list) ? list : null;
    }

    buildToggle() {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'ux-scrollspy__toggle';
        button.hidden = true;
        button.setAttribute('aria-expanded', 'false');
        if (null !== this.list) {
            button.setAttribute('aria-controls', this.list.id);
        }

        const label = document.createElement('span');
        label.className = 'ux-scrollspy__label';
        label.textContent = this.labelValue;
        const current = document.createElement('span');
        current.className = 'ux-scrollspy__current';
        const caret = document.createElement('span');
        caret.className = 'ux-scrollspy__caret';
        caret.setAttribute('aria-hidden', 'true');
        button.append(label, current, caret);
        button.addEventListener('click', this.flip);

        return button;
    }

    watchBreakpoint() {
        this.unwatchBreakpoint();
        if ('function' === typeof window.matchMedia && this.breakpointValue > 0) {
            this.query = window.matchMedia(`(max-width: ${this.breakpointValue}px)`);
            this.query.addEventListener('change', this.resized);
        }
    }

    unwatchBreakpoint() {
        this.query?.removeEventListener('change', this.resized);
        this.query = null;
    }

    /** Folds the bar below the breakpoint, and on a wider screen when the links do not fit on one line. */
    fold() {
        let folded = this.query?.matches ?? false;
        if (!folded && null !== this.list) {
            this.element.classList.remove(FOLDED);
            folded = this.list.scrollWidth > this.list.clientWidth + 1;
        }

        this.element.classList.toggle(FOLDED, folded);
        this.toggle.hidden = !folded;
        if (!folded) {
            this.setOpen(false);
        }
    }

    setOpen(open) {
        const opened = open && this.element.classList.contains(FOLDED);
        this.element.classList.toggle(OPEN, opened);
        this.toggle.setAttribute('aria-expanded', String(opened));
    }

    /** Publishes where content must land to clear the bar, and moves the line when that or the viewport changed. */
    measure(force) {
        const offset = Math.round(pixels(window.getComputedStyle(this.element).top) + this.element.getBoundingClientRect().height);
        const viewport = document.documentElement.clientHeight;

        if (offset !== this.offset) {
            document.documentElement.style.setProperty(OFFSET, `${offset}px`);
        }
        if (!force && offset === this.offset && viewport === this.viewport) {
            return;
        }
        this.offset = offset;
        this.viewport = viewport;
        this.observe();
    }

    observe() {
        this.stopObserving();

        const targets = Array.from(new Set(this.sections.map((section) => section.target).filter((target) => null !== target)));
        if (0 === targets.length || 'function' !== typeof window.IntersectionObserver) {
            return;
        }

        const line = this.offset + this.leadValue;
        this.lineObserver = new window.IntersectionObserver(this.crossed, {
            rootMargin: `${REACH}px 0px ${line - this.viewport}px 0px`,
            threshold: 0,
        });
        targets.forEach((target) => this.lineObserver.observe(target));

        // The end of the page is only known from the root element when that element grows with the content.
        const root = document.documentElement;
        const scroller = document.scrollingElement ?? root;
        if (root.getBoundingClientRect().height + END_TOLERANCE >= scroller.scrollHeight) {
            this.endObserver = new window.IntersectionObserver(this.ended, {
                rootMargin: `${-(this.viewport + END_TOLERANCE)}px 0px ${REACH}px 0px`,
                threshold: 0,
            });
            this.endObserver.observe(root);
        } else {
            this.atBottom = false;
        }
    }

    stopObserving() {
        this.lineObserver?.disconnect();
        this.endObserver?.disconnect();
        this.lineObserver = null;
        this.endObserver = null;
    }

    render() {
        const passed = this.sections.map(({ target }) => (null === target ? null : (this.passed.get(target) ?? false)));

        this.mark(null !== this.pinned ? this.pinned : currentSection(passed, this.atBottom));
    }

    mark(index) {
        this.sections.forEach(({ link }, i) => {
            if (i === index) {
                if ('location' !== link.getAttribute('aria-current')) {
                    link.setAttribute('aria-current', 'location');
                }
                link.classList.add(CURRENT);
            } else {
                link.removeAttribute('aria-current');
                link.classList.remove(CURRENT);
                dropEmptyClass(link);
            }
        });

        if (this.toggle) {
            const current = this.toggle.querySelector('.ux-scrollspy__current');
            const text = -1 === index ? '' : (this.sections[index]?.link.textContent.trim() ?? '');
            if (current.textContent !== text) {
                current.textContent = text;
            }
        }
    }

    go(index) {
        const { link, target } = this.sections[index];
        const margin = Math.max(this.offset ?? 0, pixels(window.getComputedStyle(target).scrollMarginTop));

        window.scrollTo({
            top: window.scrollY + target.getBoundingClientRect().top - margin,
            behavior: reducedMotion() ? 'instant' : 'smooth',
        });
        window.history.replaceState(window.history.state, '', link.getAttribute('href'));
        this.focus(target);
        this.pin(index);
    }

    /** Moves focus to the section for keyboard and screen-reader users, without a second scroll. */
    focus(target) {
        this.untab();
        if (target.tabIndex < 0 && !target.hasAttribute('tabindex')) {
            target.setAttribute('tabindex', '-1');
            this.tabbed = target;
            target.addEventListener('blur', this.untab);
        }
        target.focus({ preventScroll: true });
    }

    /**
     * Keeps the chosen link marked while the page scrolls to it: until the reader scrolls on their own, by wheel,
     * touch or keys at once, or by any other means (a dragged scrollbar, a script) once the page's own scroll has
     * come to rest. Only a timer is restarted on scroll; nothing is measured.
     */
    pin(index) {
        this.unpin();
        this.pinned = index;
        window.addEventListener('wheel', this.unpinOnScroll, { passive: true });
        window.addEventListener('touchmove', this.unpinOnScroll, { passive: true });
        window.addEventListener('keydown', this.unpinOnScroll);
        window.addEventListener('scroll', this.unpinOnScroll, { passive: true });
        this.awaitRest();
        this.render();
    }

    awaitRest() {
        this.settled = false;
        clearTimeout(this.rest);
        this.rest = setTimeout(() => {
            this.settled = true;
        }, SCROLL_REST);
    }

    unpin() {
        if (null === this.pinned) {
            return;
        }
        this.pinned = null;
        this.settled = false;
        clearTimeout(this.rest);
        this.rest = null;
        window.removeEventListener('wheel', this.unpinOnScroll);
        window.removeEventListener('touchmove', this.unpinOnScroll);
        window.removeEventListener('keydown', this.unpinOnScroll);
        window.removeEventListener('scroll', this.unpinOnScroll);
    }
}
