import { Application } from '@hotwired/stimulus';
import { waitFor } from '@testing-library/dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ViewerController from '../../dist/controller.js';

const IDENTIFIER = 'motownict--ux-viewer--viewer';

let application;

const value = (name, text) => `data-${IDENTIFIER}-${name}-value="${text}"`;
const gallery = (content, attributes = '') => `<div class="gallery" data-controller="${IDENTIFIER}" ${attributes}>${content}</div>`;
const photo = (name, alt, extra = '') => `<figure><img src="/photos/${name}.jpg" alt="${alt}" ${extra}></figure>`;
const THREE = photo('lake', 'A lake at dawn') + photo('hill', 'A hill in fog') + photo('road', 'A dusty road');

const mount = async (html) => {
    document.body.innerHTML = html;
    const galleries = Array.from(document.querySelectorAll(`[data-controller~="${IDENTIFIER}"]`));
    await waitFor(() => {
        for (const element of galleries) {
            expect(element.classList.contains('ux-viewer-gallery')).toBe(true);
        }
    });

    return galleries.map((element) => ({
        element,
        images: Array.from(element.querySelectorAll('img')),
        openers: Array.from(element.querySelectorAll('img'), (image) => image.parentElement),
        all: element.querySelector('.ux-viewer__all'),
    }));
};

const viewer = () => {
    const dialog = document.querySelector('.ux-viewer');

    return {
        dialog,
        close: dialog.querySelector('.ux-viewer__close'),
        previous: dialog.querySelector('.ux-viewer__nav--previous'),
        next: dialog.querySelector('.ux-viewer__nav--next'),
        figure: dialog.querySelector('.ux-viewer__figure'),
        image: dialog.querySelector('.ux-viewer__image'),
        caption: dialog.querySelector('.ux-viewer__caption'),
        text: dialog.querySelector('.ux-viewer__text'),
        counter: dialog.querySelector('.ux-viewer__counter'),
    };
};

const isOpen = () => document.querySelector('.ux-viewer')?.classList.contains('ux-viewer--open') ?? false;

const press = (element, key, init = {}) => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    element.dispatchEvent(event);

    return event;
};

const touch = (element, type, x, y = 0) => {
    const event = new Event(type, { bubbles: true, cancelable: true });
    const points = [{ clientX: x, clientY: y }];
    Object.defineProperty(event, 'touches', { value: 'touchend' === type ? [] : points });
    Object.defineProperty(event, 'changedTouches', { value: points });
    element.dispatchEvent(event);
};

const shows = async (alt, src) => {
    await waitFor(() => {
        expect(viewer().image.getAttribute('alt')).toBe(alt);
        expect(viewer().image.getAttribute('src')).toBe(src);
    });
};

beforeEach(() => {
    application = Application.start();
    application.register(IDENTIFIER, ViewerController);
});

afterEach(async () => {
    document.body.innerHTML = '';
    await Promise.resolve();
    application.stop();
    document.documentElement.removeAttribute('style');
});

describe('connect', () => {
    it('makes the parent of every image a button that opens it', async () => {
        const [{ openers }] = await mount(gallery(THREE));

        expect(openers).toHaveLength(3);
        openers.forEach((opener) => {
            expect(opener.getAttribute('role')).toBe('button');
            expect(opener.getAttribute('tabindex')).toBe('0');
            expect(opener.classList.contains('ux-viewer__opener')).toBe(true);
        });
        expect(openers[0].getAttribute('aria-label')).toBe('Open photograph: A lake at dawn');
        expect(openers[2].getAttribute('aria-label')).toBe('Open photograph: A dusty road');
    });

    it('makes the image itself the button when it sits directly in the gallery', async () => {
        const [{ element, images }] = await mount(gallery('<img src="/photos/lake.jpg" alt="A lake">'));

        expect(element.hasAttribute('role')).toBe(false);
        expect(images[0].getAttribute('role')).toBe('button');
        expect(images[0].getAttribute('tabindex')).toBe('0');
    });

    it('names an image without alternative text by the open label alone', async () => {
        const [{ openers }] = await mount(gallery(photo('lake', ''), value('open-label', 'Foto openen')));

        expect(openers[0].getAttribute('aria-label')).toBe('Foto openen');
    });

    it('creates no dialog before the first photograph is opened', async () => {
        await mount(gallery(THREE));

        expect(document.querySelector('.ux-viewer')).toBeNull();
    });

    it('adds no view-all button without a label', async () => {
        const [{ all }] = await mount(gallery(THREE));

        expect(all).toBeNull();
    });
});

describe('opening', () => {
    it('opens the clicked photograph in a modal dialog', async () => {
        const [{ openers }] = await mount(gallery(THREE));
        openers[1].click();

        const { dialog, image, text, counter, caption } = viewer();
        expect(isOpen()).toBe(true);
        expect(dialog.parentElement).toBe(document.body);
        expect(dialog.getAttribute('role')).toBe('dialog');
        expect(dialog.getAttribute('aria-modal')).toBe('true');
        expect(dialog.getAttribute('aria-label')).toBe('Photographs');
        expect(dialog.hasAttribute('inert')).toBe(false);
        expect(image.getAttribute('src')).toBe('/photos/hill.jpg');
        expect(image.getAttribute('alt')).toBe('A hill in fog');
        expect(text.textContent).toBe('A hill in fog');
        expect(counter.textContent).toBe('2 / 3');
        expect(caption.getAttribute('aria-live')).toBe('polite');
    });

    it('opens with Enter and with Space, and keeps the page from scrolling on Space', async () => {
        const [{ openers }] = await mount(gallery(THREE));

        const enter = press(openers[2], 'Enter');
        expect(isOpen()).toBe(true);
        expect(enter.defaultPrevented).toBe(true);
        expect(viewer().counter.textContent).toBe('3 / 3');

        press(viewer().dialog, 'Escape');
        const space = press(openers[0], ' ');
        expect(isOpen()).toBe(true);
        expect(space.defaultPrevented).toBe(true);
        expect(viewer().counter.textContent).toBe('1 / 3');
    });

    it('ignores other keys on a photograph', async () => {
        const [{ openers }] = await mount(gallery(THREE));
        press(openers[0], 'a');

        expect(isOpen()).toBe(false);
    });

    it('moves focus to the close button and labels the buttons', async () => {
        const [{ openers }] = await mount(gallery(THREE));
        openers[0].click();

        const { close, previous, next } = viewer();
        expect(document.activeElement).toBe(close);
        expect(close.getAttribute('aria-label')).toBe('Close');
        expect(previous.getAttribute('aria-label')).toBe('Previous photograph');
        expect(next.getAttribute('aria-label')).toBe('Next photograph');
        [close, previous, next].forEach((button) => expect(button.type).toBe('button'));
    });

    it('takes its labels from the gallery that opened it', async () => {
        const [{ openers }] = await mount(
            gallery(
                THREE,
                [
                    value('dialog-label', 'Fotos'),
                    value('close-label', 'Sluiten'),
                    value('previous-label', 'Vorige foto'),
                    value('next-label', 'Volgende foto'),
                ].join(' ')
            )
        );
        openers[0].click();

        const { dialog, close, previous, next } = viewer();
        expect(dialog.getAttribute('aria-label')).toBe('Fotos');
        expect(close.getAttribute('aria-label')).toBe('Sluiten');
        expect(previous.getAttribute('aria-label')).toBe('Vorige foto');
        expect(next.getAttribute('aria-label')).toBe('Volgende foto');
    });

    it('shows the larger file an image names with data-full', async () => {
        const [{ openers }] = await mount(gallery(photo('lake', 'A lake', 'data-full="/photos/lake-large.jpg"')));
        openers[0].click();

        expect(viewer().image.getAttribute('src')).toBe('/photos/lake-large.jpg');
    });

    it('shows the file a link around the image points to, without following the link', async () => {
        const [{ openers }] = await mount(gallery('<a href="/photos/lake-large.jpg"><img src="/photos/lake.jpg" alt="A lake"></a>'));
        const click = new MouseEvent('click', { bubbles: true, cancelable: true });
        openers[0].dispatchEvent(click);

        expect(click.defaultPrevented).toBe(true);
        expect(viewer().image.getAttribute('src')).toBe('/photos/lake-large.jpg');
    });

    it('lets a click with a modifier key follow the link', async () => {
        const [{ openers }] = await mount(gallery('<a href="/photos/lake-large.jpg"><img src="/photos/lake.jpg" alt="A lake"></a>'));
        let followed = null;
        const follow = (event) => {
            followed = !event.defaultPrevented;
            event.preventDefault();
        };
        document.addEventListener('click', follow);
        openers[0].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }));
        document.removeEventListener('click', follow);

        expect(followed).toBe(true);
        expect(isOpen()).toBe(false);
    });

    it('prefers data-full over the link', async () => {
        const [{ openers }] = await mount(
            gallery('<a href="/photos/lake-link.jpg"><img src="/photos/lake.jpg" data-full="/photos/lake-full.jpg" alt="A lake"></a>')
        );
        openers[0].click();

        expect(viewer().image.getAttribute('src')).toBe('/photos/lake-full.jpg');
    });

    it('locks the page scroll while open and restores what was there', async () => {
        document.documentElement.style.overflow = 'clip';
        const [{ openers }] = await mount(gallery(THREE));

        openers[0].click();
        expect(document.documentElement.style.overflow).toBe('hidden');

        viewer().close.click();
        expect(document.documentElement.style.overflow).toBe('clip');
    });

    it('fades the image in once it has loaded', async () => {
        const [{ openers }] = await mount(gallery(THREE));
        openers[0].click();
        const { image } = viewer();

        image.dispatchEvent(new Event('load'));
        expect(image.classList.contains('ux-viewer__image--in')).toBe(true);
    });
});

describe('moving between photographs', () => {
    it('goes to the next and the previous photograph with the buttons, wrapping around', async () => {
        const [{ openers }] = await mount(gallery(THREE));
        openers[2].click();
        const { next, previous, counter, text } = viewer();

        next.click();
        expect(counter.textContent).toBe('1 / 3');
        expect(text.textContent).toBe('A lake at dawn');
        await shows('A lake at dawn', '/photos/lake.jpg');

        previous.click();
        expect(counter.textContent).toBe('3 / 3');
        await shows('A dusty road', '/photos/road.jpg');

        previous.click();
        expect(counter.textContent).toBe('2 / 3');
        await shows('A hill in fog', '/photos/hill.jpg');
    });

    it('goes to the next and the previous photograph with the arrow keys, wrapping around', async () => {
        const [{ openers }] = await mount(gallery(THREE));
        openers[0].click();
        const { dialog, counter } = viewer();

        const left = press(document.activeElement, 'ArrowLeft');
        expect(left.defaultPrevented).toBe(true);
        expect(counter.textContent).toBe('3 / 3');

        press(dialog, 'ArrowRight');
        expect(counter.textContent).toBe('1 / 3');
        press(dialog, 'ArrowRight');
        expect(counter.textContent).toBe('2 / 3');
        await shows('A hill in fog', '/photos/hill.jpg');
    });

    it('swipes to the next photograph leftward and to the previous rightward', async () => {
        const [{ openers }] = await mount(gallery(THREE));
        openers[0].click();
        const { dialog, counter } = viewer();

        touch(dialog, 'touchstart', 300);
        touch(dialog, 'touchend', 200);
        expect(counter.textContent).toBe('2 / 3');

        touch(dialog, 'touchstart', 100);
        touch(dialog, 'touchend', 300);
        expect(counter.textContent).toBe('1 / 3');

        touch(dialog, 'touchstart', 100);
        touch(dialog, 'touchend', 130);
        expect(counter.textContent).toBe('1 / 3');
    });

    it('does not take a mostly vertical swipe for a sideways one', async () => {
        const [{ openers }] = await mount(gallery(THREE));
        openers[0].click();
        const { dialog, counter } = viewer();

        touch(dialog, 'touchstart', 300, 0);
        touch(dialog, 'touchend', 220, 300);
        expect(counter.textContent).toBe('1 / 3');
    });

    it('hides the arrows when the gallery holds one photograph', async () => {
        const [{ openers }] = await mount(gallery(photo('lake', 'A lake')));
        openers[0].click();
        const { previous, next, dialog, counter } = viewer();

        expect(previous.hidden).toBe(true);
        expect(next.hidden).toBe(true);
        expect(counter.textContent).toBe('1 / 1');
        press(dialog, 'ArrowRight');
        expect(counter.textContent).toBe('1 / 1');
    });
});

describe('closing', () => {
    it('closes with the close button and returns focus to the photograph that opened it', async () => {
        const [{ openers }] = await mount(gallery(THREE));
        openers[1].focus();
        openers[1].click();

        viewer().close.click();
        expect(isOpen()).toBe(false);
        expect(viewer().dialog.hasAttribute('inert')).toBe(true);
        expect(document.activeElement).toBe(openers[1]);
    });

    it('closes with Escape', async () => {
        const [{ openers }] = await mount(gallery(THREE));
        openers[0].click();

        const escape = press(document.activeElement, 'Escape');
        expect(escape.defaultPrevented).toBe(true);
        expect(isOpen()).toBe(false);
        expect(document.activeElement).toBe(openers[0]);
    });

    it('closes on a click on the backdrop, not on a click on the image or a button', async () => {
        const [{ openers }] = await mount(gallery(THREE));
        openers[0].click();
        const { dialog, image, figure, next } = viewer();

        image.click();
        next.click();
        expect(isOpen()).toBe(true);

        figure.click();
        expect(isOpen()).toBe(false);

        openers[0].click();
        dialog.click();
        expect(isOpen()).toBe(false);
    });

    it('ignores keys once closed', async () => {
        const [{ openers }] = await mount(gallery(THREE));
        openers[0].click();
        const { dialog, counter } = viewer();
        dialog.click();

        press(dialog, 'ArrowRight');
        expect(counter.textContent).toBe('1 / 3');
    });
});

describe('focus trap', () => {
    it('keeps Tab and Shift+Tab inside the dialog', async () => {
        const [{ openers }] = await mount(gallery(THREE));
        openers[0].click();
        const { close, previous, next } = viewer();

        next.focus();
        const forward = press(next, 'Tab');
        expect(forward.defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(close);

        const backward = press(close, 'Tab', { shiftKey: true });
        expect(backward.defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(next);

        previous.focus();
        expect(press(previous, 'Tab').defaultPrevented).toBe(false);
    });

    it('skips the hidden arrows with one photograph', async () => {
        const [{ openers }] = await mount(gallery(photo('lake', 'A lake')));
        openers[0].click();
        const { close } = viewer();

        expect(press(close, 'Tab').defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(close);
        expect(press(close, 'Tab', { shiftKey: true }).defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(close);
    });

    it('takes Tab from the dialog itself to its first or last button', async () => {
        const [{ openers }] = await mount(gallery(THREE));
        openers[0].click();
        const { dialog, close, next } = viewer();

        dialog.focus();
        press(dialog, 'Tab');
        expect(document.activeElement).toBe(close);

        dialog.focus();
        press(dialog, 'Tab', { shiftKey: true });
        expect(document.activeElement).toBe(next);
    });

    it('brings focus back when it lands outside the dialog', async () => {
        const [{ openers }] = await mount(gallery(THREE) + '<button id="outside">Outside</button>');
        openers[0].click();

        document.getElementById('outside').focus();
        expect(document.activeElement).toBe(viewer().close);
    });
});

describe('view-all button', () => {
    it('adds a button with the label and the count that opens the first photograph', async () => {
        const [{ element, all }] = await mount(gallery(THREE, value('label', 'View photos')));

        expect(all.type).toBe('button');
        expect(all.parentElement).toBe(element);
        expect(all.textContent).toBe('View photos · 3');

        all.focus();
        all.click();
        expect(isOpen()).toBe(true);
        expect(viewer().counter.textContent).toBe('1 / 3');

        viewer().close.click();
        expect(document.activeElement).toBe(all);
    });

    it('follows a label that changes after the page has loaded', async () => {
        const [{ element }] = await mount(gallery(THREE, value('open-label', 'Open')));

        element.setAttribute(`data-${IDENTIFIER}-label-value`, 'All photos');
        await waitFor(() => expect(element.querySelector('.ux-viewer__all')?.textContent).toBe('All photos · 3'));
        expect(element.querySelectorAll('.ux-viewer__all')).toHaveLength(1);

        element.setAttribute(`data-${IDENTIFIER}-open-label-value`, 'Show');
        await waitFor(() => expect(element.querySelector('figure').getAttribute('aria-label')).toBe('Show: A lake at dawn'));

        element.removeAttribute(`data-${IDENTIFIER}-label-value`);
        await waitFor(() => expect(element.querySelector('.ux-viewer__all')).toBeNull());
    });

    it('adds none to a gallery without images', async () => {
        const [{ all }] = await mount(gallery('<p>No photographs yet</p>', value('label', 'View photos')));

        expect(all).toBeNull();
    });
});

describe('sharing', () => {
    it('uses one dialog for every gallery of the page', async () => {
        const [first, second] = await mount(
            gallery(THREE) + gallery(photo('dune', 'A dune') + photo('reef', 'A reef'), value('dialog-label', 'Coast'))
        );

        first.openers[0].click();
        const dialog = viewer().dialog;
        viewer().close.click();

        second.openers[1].click();
        expect(document.querySelectorAll('.ux-viewer')).toHaveLength(1);
        expect(viewer().dialog).toBe(dialog);
        expect(dialog.getAttribute('aria-label')).toBe('Coast');
        expect(viewer().counter.textContent).toBe('2 / 2');
        expect(viewer().text.textContent).toBe('A reef');

        press(dialog, 'ArrowRight');
        expect(viewer().text.textContent).toBe('A dune');
    });

    it('puts the dialog back on the page when the body was replaced', async () => {
        const [{ openers }] = await mount(gallery(THREE));
        openers[0].click();
        viewer().close.click();

        const [{ openers: fresh }] = await mount(gallery(photo('dune', 'A dune')));
        fresh[0].click();

        expect(document.querySelectorAll('.ux-viewer')).toHaveLength(1);
        expect(viewer().text.textContent).toBe('A dune');
    });
});

describe('disconnect', () => {
    it('removes what it added to the gallery and leaves the images as they were', async () => {
        const content = photo('lake', 'A lake') + '<a href="/photos/hill-large.jpg" class="link"><img src="/photos/hill.jpg" alt="A hill"></a>';
        const pristine = document.createElement('div');
        pristine.innerHTML = content;
        const [{ element, openers }] = await mount(gallery(content, value('label', 'View photos')));

        element.removeAttribute('data-controller');
        await waitFor(() => expect(element.classList.contains('ux-viewer-gallery')).toBe(false));

        expect(element.innerHTML).toBe(pristine.innerHTML);
        expect(element.getAttribute('class')).toBe('gallery');

        openers[0].click();
        press(openers[1], 'Enter');
        expect(isOpen()).toBe(false);
    });

    it('keeps the attributes an opener already had', async () => {
        const [{ element, openers }] = await mount(
            gallery('<span role="link" tabindex="-1" aria-label="Lake" class="ux-viewer__opener"><img src="/photos/lake.jpg" alt="A lake"></span>')
        );

        element.removeAttribute('data-controller');
        await waitFor(() => expect(element.classList.contains('ux-viewer-gallery')).toBe(false));

        expect(openers[0].getAttribute('role')).toBe('link');
        expect(openers[0].getAttribute('tabindex')).toBe('-1');
        expect(openers[0].getAttribute('aria-label')).toBe('Lake');
        expect(openers[0].classList.contains('ux-viewer__opener')).toBe(true);
    });

    it('closes the dialog when it shows this gallery, and restores the page scroll', async () => {
        const [{ element, openers }] = await mount(gallery(THREE));
        openers[0].click();

        element.remove();
        await waitFor(() => expect(isOpen()).toBe(false));
        expect(document.documentElement.style.overflow).toBe('');
    });

    it('leaves the dialog open when it shows another gallery', async () => {
        const [first, second] = await mount(gallery(THREE) + gallery(photo('dune', 'A dune')));
        second.openers[0].click();

        first.element.remove();
        await new Promise((resolve) => setTimeout(resolve, 0));
        expect(isOpen()).toBe(true);
        expect(viewer().text.textContent).toBe('A dune');
    });
});

describe('motion', () => {
    it('swaps the image at once when the visitor prefers reduced motion', async () => {
        window.matchMedia = vi.fn(() => ({ matches: true }));
        try {
            const [{ openers }] = await mount(gallery(THREE));
            openers[0].click();
            viewer().next.click();

            expect(viewer().image.getAttribute('src')).toBe('/photos/hill.jpg');
            expect(window.matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)');
        } finally {
            delete window.matchMedia;
        }
    });
});
