/*
 * Hand-written ES module: there is no build step, this file is what the browser loads.
 *
 * https://symfony.com/doc/current/frontend/create_ux_bundle.html ("You can either write raw JS in this
 * dist/controller.js file…"). The default export is required by the loader StimulusBundle generates
 * (symfony/stimulus-bundle src/AssetMapper/StimulusLoaderJavaScriptCompiler.php: "import controller_N from …").
 *
 * Roles and keys follow the WAI-ARIA Authoring Practices "Dialog (Modal)" pattern:
 * https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/
 * ("The dialog container element has aria-modal set to true"; Tab and Shift + Tab wrap inside the dialog; Escape
 * closes it; "When a dialog closes, focus returns to the element that invoked the dialog".)
 */
import { Controller } from '@hotwired/stimulus';

const SWAP_DELAY_MS = 160;
const SWIPE_MIN_PX = 50;
const OPENER_CLASS = 'ux-viewer__opener';
const GALLERY_CLASS = 'ux-viewer-gallery';
const OPENER_ATTRIBUTES = ['role', 'tabindex', 'aria-label'];

/** The one dialog of the page, shared by every gallery; built on the first open. */
let viewer = null;

function create(tag, className) {
    const node = document.createElement(tag);
    node.className = className;

    return node;
}

/** Removes a class, and the attribute with it when nothing is left, so the element is serialised as it was. */
function removeClass(element, className) {
    element.classList.remove(className);
    if (0 === element.classList.length) {
        element.removeAttribute('class');
    }
}

function prefersReducedMotion() {
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

function isViewerOpen() {
    return null !== viewer && viewer.root.classList.contains('ux-viewer--open');
}

function buildViewer() {
    const root = create('div', 'ux-viewer');
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    // Focusable, so that a click on the image keeps focus, and with it the keys, inside the dialog.
    root.tabIndex = -1;
    root.toggleAttribute('inert', true);

    const close = create('button', 'ux-viewer__close');
    const previous = create('button', 'ux-viewer__nav ux-viewer__nav--previous');
    const next = create('button', 'ux-viewer__nav ux-viewer__nav--next');
    [close, previous, next].forEach((button) => {
        button.type = 'button';
    });

    const image = create('img', 'ux-viewer__image');
    image.alt = '';
    const figure = create('figure', 'ux-viewer__figure');
    figure.append(image);

    const text = create('span', 'ux-viewer__text');
    const counter = create('span', 'ux-viewer__counter');
    const caption = create('div', 'ux-viewer__caption');
    caption.setAttribute('aria-live', 'polite');
    caption.append(text, counter);

    root.append(close, previous, figure, next, caption);

    close.addEventListener('click', closeViewer);
    previous.addEventListener('click', () => step(-1));
    next.addEventListener('click', () => step(1));
    root.addEventListener('click', (event) => {
        if (event.target === root || event.target === figure) {
            closeViewer();
        }
    });
    root.addEventListener('keydown', onViewerKey);
    root.addEventListener('touchstart', onTouchStart, { passive: true });
    root.addEventListener('touchend', onTouchEnd);
    image.addEventListener('load', () => image.classList.add('ux-viewer__image--in'));

    return { root, close, previous, next, figure, image, text, counter, items: [], index: 0, owner: null, opener: null, overflow: '', timer: null, touch: null };
}

/** The file the viewer shows for an image: data-full, else the link around it inside the gallery, else the image. */
function largeFile(image, gallery) {
    const link = image.closest('a[href]');

    return (
        image.dataset.full ||
        (null !== link && gallery.contains(link) ? link.getAttribute('href') : null) ||
        image.currentSrc ||
        image.getAttribute('src')
    );
}

function openViewer(owner, index, opener) {
    if (null === viewer) {
        viewer = buildViewer();
    }
    // A Turbo visit replaces the body, and the dialog with it.
    if (!viewer.root.isConnected) {
        document.body.append(viewer.root);
    }

    viewer.owner = owner;
    viewer.opener = opener;
    viewer.items = owner.images.map((image) => ({ src: largeFile(image, owner.element), alt: image.alt }));
    viewer.root.setAttribute('aria-label', owner.dialogLabelValue);
    viewer.close.setAttribute('aria-label', owner.closeLabelValue);
    viewer.previous.setAttribute('aria-label', owner.previousLabelValue);
    viewer.next.setAttribute('aria-label', owner.nextLabelValue);

    if (!isViewerOpen()) {
        viewer.overflow = document.documentElement.style.overflow;
        document.documentElement.style.overflow = 'hidden';
        document.addEventListener('focusin', keepFocusInside);
    }

    show(index, { immediate: true });
    viewer.root.classList.add('ux-viewer--open');
    viewer.root.toggleAttribute('inert', false);
    viewer.close.focus();
}

function closeViewer() {
    if (!isViewerOpen()) {
        return;
    }

    const opener = viewer.opener;
    clearTimeout(viewer.timer);
    viewer.root.classList.remove('ux-viewer--open');
    viewer.root.toggleAttribute('inert', true);
    document.documentElement.style.overflow = viewer.overflow;
    document.removeEventListener('focusin', keepFocusInside);
    viewer.owner = null;
    viewer.opener = null;

    if (opener?.isConnected) {
        opener.focus();
    }
}

function show(index, { immediate = false } = {}) {
    const { items, image } = viewer;
    const count = items.length;
    viewer.index = ((index % count) + count) % count;
    const item = items[viewer.index];

    viewer.text.textContent = item.alt;
    viewer.counter.textContent = `${viewer.index + 1} / ${count}`;
    viewer.previous.hidden = count < 2;
    viewer.next.hidden = count < 2;

    clearTimeout(viewer.timer);
    image.classList.remove('ux-viewer__image--in');
    const swap = () => {
        image.src = item.src;
        image.alt = item.alt;
        if (image.complete) {
            image.classList.add('ux-viewer__image--in');
        }
    };

    // The old image fades out first; the new one fades in on "load".
    if (immediate || prefersReducedMotion()) {
        swap();
    } else {
        viewer.timer = setTimeout(swap, SWAP_DELAY_MS);
    }
}

function step(by) {
    if (viewer.items.length > 1) {
        show(viewer.index + by);
    }
}

function onViewerKey(event) {
    if (!isViewerOpen()) {
        return;
    }

    const { key } = event;
    if ('Escape' === key) {
        closeViewer();
    } else if ('ArrowLeft' === key) {
        step(-1);
    } else if ('ArrowRight' === key) {
        step(1);
    } else if ('Tab' === key) {
        trapTab(event);

        return;
    } else {
        return;
    }

    event.preventDefault();
}

/** Tab past the last button goes to the first, Shift + Tab before the first goes to the last. */
function trapTab(event) {
    const stops = [viewer.close, viewer.previous, viewer.next].filter((button) => !button.hidden);
    const first = stops[0];
    const last = stops.at(-1);
    const active = document.activeElement;
    const edge = event.shiftKey ? first : last;

    if (active === edge || active === viewer.root || !viewer.root.contains(active)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
    }
}

function keepFocusInside(event) {
    if (isViewerOpen() && !viewer.root.contains(event.target)) {
        viewer.close.focus();
    }
}

function onTouchStart(event) {
    const point = event.touches[0];
    viewer.touch = undefined === point ? null : { x: point.clientX, y: point.clientY };
}

function onTouchEnd(event) {
    const start = viewer.touch;
    const point = event.changedTouches[0];
    viewer.touch = null;
    if (null === start || undefined === point || !isViewerOpen()) {
        return;
    }

    const dx = point.clientX - start.x;
    const dy = point.clientY - start.y;
    if (Math.abs(dx) > SWIPE_MIN_PX && Math.abs(dx) > Math.abs(dy)) {
        step(dx < 0 ? 1 : -1);
    }
}

export default class extends Controller {
    static values = {
        label: String,
        openLabel: { type: String, default: 'Open photograph' },
        dialogLabel: { type: String, default: 'Photographs' },
        closeLabel: { type: String, default: 'Close' },
        previousLabel: { type: String, default: 'Previous photograph' },
        nextLabel: { type: String, default: 'Next photograph' },
    };

    connect() {
        const gallery = this.element;

        this.images = Array.from(gallery.querySelectorAll('img'));
        this.openers = new Map();
        this.images.forEach((image, index) => {
            // An image directly in the gallery is its own opener: the gallery itself never becomes a button.
            const element = image.parentElement === gallery ? image : image.parentElement;
            if (this.openers.has(element)) {
                return;
            }

            this.openers.set(element, {
                index,
                image,
                saved: OPENER_ATTRIBUTES.map((name) => [name, element.getAttribute(name)]),
                hadClass: element.classList.contains(OPENER_CLASS),
            });
            element.setAttribute('role', 'button');
            element.tabIndex = 0;
            element.classList.add(OPENER_CLASS);
        });

        this.hadGalleryClass = gallery.classList.contains(GALLERY_CLASS);
        gallery.classList.add(GALLERY_CLASS);
        gallery.addEventListener('click', this.openFromClick);
        gallery.addEventListener('keydown', this.openFromKey);

        this.nameOpeners();
        this.drawViewAll();
    }

    disconnect() {
        const gallery = this.element;

        gallery.removeEventListener('click', this.openFromClick);
        gallery.removeEventListener('keydown', this.openFromKey);
        this.openers.forEach(({ saved, hadClass }, element) => {
            saved.forEach(([name, original]) => {
                if (null === original) {
                    element.removeAttribute(name);
                } else {
                    element.setAttribute(name, original);
                }
            });
            if (!hadClass) {
                removeClass(element, OPENER_CLASS);
            }
        });
        if (!this.hadGalleryClass) {
            removeClass(gallery, GALLERY_CLASS);
        }
        this.viewAll?.remove();
        this.viewAll = null;
        this.openers = null;

        if (null !== viewer && viewer.owner === this) {
            closeViewer();
        }
    }

    labelValueChanged() {
        if (this.openers) {
            this.drawViewAll();
        }
    }

    openLabelValueChanged() {
        if (this.openers) {
            this.nameOpeners();
        }
    }

    nameOpeners() {
        this.openers.forEach(({ image }, element) => {
            element.setAttribute('aria-label', '' === image.alt ? this.openLabelValue : `${this.openLabelValue}: ${image.alt}`);
        });
    }

    drawViewAll() {
        this.viewAll?.remove();
        this.viewAll = null;
        if ('' === this.labelValue || 0 === this.images.length) {
            return;
        }

        this.viewAll = create('button', 'ux-viewer__all');
        this.viewAll.type = 'button';
        this.viewAll.textContent = `${this.labelValue} · ${this.images.length}`;
        this.viewAll.addEventListener('click', (event) => {
            event.preventDefault();
            openViewer(this, 0, event.currentTarget);
        });
        this.element.append(this.viewAll);
    }

    /** The opener an event happened in, looking no further up than the gallery. */
    openerOf(target) {
        for (let node = target; null !== node && node !== this.element; node = node.parentElement) {
            if (this.openers.has(node)) {
                return node;
            }
        }

        return null;
    }

    openFromClick = (event) => {
        const opener = this.openerOf(event.target);
        // A click with a modifier key or another button keeps what the browser does with it, such as a new tab.
        if (null === opener || event.defaultPrevented || 0 !== event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
            return;
        }

        event.preventDefault();
        openViewer(this, this.openers.get(opener).index, opener);
    };

    openFromKey = (event) => {
        if (('Enter' !== event.key && ' ' !== event.key) || !this.openers.has(event.target)) {
            return;
        }

        event.preventDefault();
        openViewer(this, this.openers.get(event.target).index, event.target);
    };
}
