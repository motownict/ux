/*
 * Hand-written ES module: there is no build step, this file is what the browser loads.
 *
 * https://symfony.com/doc/current/frontend/create_ux_bundle.html ("You can either write raw JS in this
 * dist/controller.js file…"). The default export is required by the loader StimulusBundle generates
 * (symfony/stimulus-bundle src/AssetMapper/StimulusLoaderJavaScriptCompiler.php: "import controller_N from …").
 *
 * Roles, states and keys follow the WAI-ARIA Authoring Practices "Tabs" pattern,
 * https://www.w3.org/WAI/ARIA/apg/patterns/tabs/: tablist, tab and tabpanel; aria-selected, aria-controls,
 * aria-labelledby and aria-orientation; a roving tabindex; arrows that wrap, Home and End; automatic or manual
 * activation; tabindex="0" on a panel without focusable content. Every attribute the controller writes is recorded
 * with the value it replaced and given back on disconnect, so the markup returns to what the server rendered.
 */
import { Controller } from '@hotwired/stimulus';

const FOCUSABLE =
    'a[href], area[href], button, input, select, textarea, iframe, summary, audio[controls], video[controls], [contenteditable], [tabindex]:not([tabindex="-1"])';

let sequence = 0;

export default class extends Controller {
    static targets = ['list', 'tab', 'panel'];

    static values = {
        index: Number,
        activation: { type: String, default: 'automatic' },
        orientation: { type: String, default: 'horizontal' },
        hash: Boolean,
        label: String,
    };

    // Stimulus connects the targets before calling connect(), so the state they touch is created here.
    initialize() {
        this.prefix = `ux-tabs-${++sequence}`;
        /** The value each attribute had before the controller first wrote it: Map<element, Map<name, string|null>>. */
        this.saved = new Map();
        /** Tabs moved into the list target and where they came from, in the order they were moved. */
        this.moves = [];
        this.pairs = [];
        this.tablist = null;
        this.current = null;
        this.ready = false;
        this.pending = false;
    }

    connect() {
        this.element.addEventListener('click', this.click);
        this.element.addEventListener('keydown', this.keydown);
        window.addEventListener('hashchange', this.hashchange);

        this.build(this.initialPanel());
        this.ready = true;
    }

    disconnect() {
        this.ready = false;
        this.element.removeEventListener('click', this.click);
        this.element.removeEventListener('keydown', this.keydown);
        window.removeEventListener('hashchange', this.hashchange);

        for (const { tab, parent, next } of this.moves.reverse()) {
            parent.insertBefore(tab, null !== next && next.parentNode === parent ? next : null);
        }
        this.moves = [];
        this.restore();
        this.pairs = [];
        this.tablist = null;
        this.current = null;
    }

    tabTargetConnected() {
        this.schedule();
    }

    tabTargetDisconnected() {
        this.schedule();
    }

    panelTargetConnected() {
        this.schedule();
    }

    panelTargetDisconnected() {
        this.schedule();
    }

    indexValueChanged(index) {
        if (this.ready) {
            this.select(index);
        }
    }

    click = (event) => {
        const index = this.indexOf(event.target);
        if (-1 !== index) {
            this.select(index);
        }
    };

    keydown = (event) => {
        const index = this.indexOf(event.target);
        if (-1 === index || event.altKey || event.ctrlKey || event.metaKey) {
            return;
        }

        const manual = 'manual' === this.activationValue;
        if ('Enter' === event.key || ' ' === event.key) {
            if (manual) {
                event.preventDefault();
                this.select(index);
            }

            return;
        }

        const target = this.step(index, event.key);
        if (null === target) {
            return;
        }

        event.preventDefault();
        this.pairs[target].tab.focus();
        if (!manual) {
            this.select(target);
        }
    };

    hashchange = () => {
        const panel = this.hashPanel(this.pairs);
        if (null !== panel) {
            this.select(this.pairs.findIndex((pair) => pair.panel === panel));
        }
    };

    /** The index a key leads to from the tab at index, or null for a key the pattern does not use here. */
    step(index, key) {
        const vertical = 'vertical' === this.orientationValue;
        const rtl = !vertical && this.isRightToLeft();
        const last = this.pairs.length - 1;

        switch (key) {
            case vertical ? 'ArrowDown' : rtl ? 'ArrowLeft' : 'ArrowRight':
                return index === last ? 0 : index + 1;
            case vertical ? 'ArrowUp' : rtl ? 'ArrowRight' : 'ArrowLeft':
                return 0 === index ? last : index - 1;
            case 'Home':
                return 0;
            case 'End':
                return last;
            default:
                return null;
        }
    }

    /** The computed direction where the browser has one (dir attributes and CSS both set it), else the nearest dir. */
    isRightToLeft() {
        const element = this.tablist ?? this.element;
        const direction = window.getComputedStyle(element).direction;
        if ('rtl' === direction || 'ltr' === direction) {
            return 'rtl' === direction;
        }

        return 'rtl' === element.closest('[dir]')?.getAttribute('dir')?.toLowerCase();
    }

    /** Selects the pair at index; every change after the first is announced and, when opted in, written to the hash. */
    select(index) {
        const pair = this.pairs[index];
        if (undefined === pair || pair.panel === this.current) {
            return;
        }

        this.show(pair.panel);
        this.dispatch('change', { detail: { index, tab: pair.tab, panel: pair.panel } });
        if (this.hashValue) {
            history.replaceState(history.state, '', `#${encodeURIComponent(pair.panel.id)}`);
        }
    }

    show(panel) {
        this.current = panel;
        for (const pair of this.pairs) {
            const on = pair.panel === panel;
            this.set(pair.tab, 'aria-selected', String(on));
            this.set(pair.tab, 'tabindex', on ? '0' : '-1');
            this.set(pair.panel, 'hidden', on ? null : '');
        }
        this.set(this.element, 'data-on', panel.id);
    }

    /** Gives the current targets their roles, ids and states, and shows the preferred panel or else the first. */
    build(preferred) {
        this.pairs = this.pair();
        this.current = null;
        if (0 === this.pairs.length) {
            return;
        }

        this.tablist = this.hasListTarget ? this.listTarget : this.pairs[0].tab.parentElement;
        if (this.hasListTarget) {
            for (const { tab } of this.pairs) {
                if (tab.parentElement !== this.listTarget) {
                    this.moves.push({ tab, parent: tab.parentElement, next: tab.nextSibling });
                    this.listTarget.append(tab);
                }
            }
            this.set(this.listTarget, 'hidden', null);
        }

        this.set(this.tablist, 'role', 'tablist');
        this.set(this.tablist, 'aria-orientation', 'vertical' === this.orientationValue ? 'vertical' : null);
        if ('' !== this.labelValue) {
            this.set(this.tablist, 'aria-label', this.labelValue);
        }

        this.pairs.forEach(({ tab, panel }, index) => {
            if ('' === tab.id) {
                this.set(tab, 'id', `${this.prefix}-tab-${index}`);
            }
            if ('' === panel.id) {
                this.set(panel, 'id', `${this.prefix}-panel-${index}`);
            }
            this.set(tab, 'role', 'tab');
            this.set(tab, 'aria-controls', panel.id);
            this.set(panel, 'role', 'tabpanel');
            this.set(panel, 'aria-labelledby', tab.id);
            if (!panel.hasAttribute('tabindex') && null === panel.querySelector(FOCUSABLE)) {
                this.set(panel, 'tabindex', '0');
            }
        });

        this.show(this.pairs.find((pair) => pair.panel === preferred)?.panel ?? this.pairs[0].panel);
    }

    /** Each tab with the panel target its aria-controls names; the other tabs with the remaining panels, in order. */
    pair() {
        const panels = this.panelTargets;
        const named = new Map();
        for (const tab of this.tabTargets) {
            const id = tab.getAttribute('aria-controls');
            const panel = id ? panels.find((candidate) => candidate.id === id) : undefined;
            if (undefined !== panel && !Array.from(named.values()).includes(panel)) {
                named.set(tab, panel);
            }
        }

        const rest = panels.filter((panel) => !Array.from(named.values()).includes(panel));
        const pairs = [];
        for (const tab of this.tabTargets) {
            const panel = named.get(tab) ?? rest.shift();
            if (undefined !== panel) {
                pairs.push({ tab, panel });
            }
        }

        return pairs;
    }

    /** The URL hash when opted in, else a tab marked selected, else the index value, else the first tab. */
    initialPanel() {
        const pairs = this.pair();
        const marked = pairs.find(
            ({ tab }) => 'true' === tab.getAttribute('aria-selected') || tab.hasAttribute('data-selected')
        );

        return this.hashPanel(pairs) ?? marked?.panel ?? pairs[this.indexValue]?.panel ?? null;
    }

    /** The panel the URL fragment names, or the panel holding the element it names; null when the hash is off. */
    hashPanel(pairs) {
        if (!this.hashValue || location.hash.length < 2) {
            return null;
        }

        let element;
        try {
            element = document.getElementById(decodeURIComponent(location.hash.slice(1)));
        } catch {
            return null;
        }

        return null === element ? null : (pairs.find(({ panel }) => panel.contains(element))?.panel ?? null);
    }

    indexOf(element) {
        if (!(element instanceof Element)) {
            return -1;
        }

        return this.pairs.findIndex(({ tab }) => tab.contains(element));
    }

    /** Rebuilds once, after Stimulus has reported every target added or removed by one change of the page. */
    schedule() {
        if (!this.ready || this.pending) {
            return;
        }

        this.pending = true;
        queueMicrotask(() => {
            this.pending = false;
            if (this.ready) {
                const current = this.current;
                this.restore();
                this.build(current);
            }
        });
    }

    /** Writes an attribute (null removes it), remembering the value it had before the controller first wrote it. */
    set(element, name, value) {
        let saved = this.saved.get(element);
        if (undefined === saved) {
            saved = new Map();
            this.saved.set(element, saved);
        }
        if (!saved.has(name)) {
            saved.set(name, element.getAttribute(name));
        }

        if (null === value) {
            element.removeAttribute(name);
        } else if (element.getAttribute(name) !== value) {
            element.setAttribute(name, value);
        }
    }

    restore() {
        for (const [element, saved] of this.saved) {
            for (const [name, value] of saved) {
                if (null === value) {
                    element.removeAttribute(name);
                } else {
                    element.setAttribute(name, value);
                }
            }
        }
        this.saved.clear();
    }
}
