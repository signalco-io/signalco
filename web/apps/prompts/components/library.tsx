'use client';

import { Bookmark, Layers, LayoutGrid, X } from 'lucide-react';
import Image from 'next/image';
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { bases, combinations, groups, keysFor, lookup, names, prompts, renamed, unique, viewName } from '@/lib/catalog';
import { Browse } from './browse';
import { Builder } from './builder';
import { Composer, type Composition, retainParts } from './composer';
import { CollectionIcon } from './shared';
import { Button } from './ui/button';

const bookmarkKey = 'prompt-library.saved.v1';
const icons = [LayoutGrid, Bookmark, Layers];
const collectionCounts = groups.map(group =>
    prompts.filter(p => p.collection === group && (group === 'Add-ons' || p.kind === 'base')).length);

export function Library() {
    const [page, setPage] = useState({ view: 0, revision: 0 });
    const [menu, setMenu] = useState(false);
    const [saved, setSaved] = useState<Set<string>>(new Set());
    const [request, setRequest] = useState<{ id: string; option?: string } | null>(null);
    const [drawer, setDrawer] = useState(false);
    const [composition, setComposition] = useState<Composition>({ ids: [], inputs: {}, parents: new Map() });
    const [notice, setNotice] = useState('');
    const timeout = useRef<number | undefined>(undefined);
    const counts = [bases.length, saved.size, Object.keys(combinations).length, ...collectionCounts];
    const announce = useCallback((message: string) => {
        setNotice(message);
        window.clearTimeout(timeout.current);
        timeout.current = window.setTimeout(() => setNotice(''), 2600);
    }, []);

    useEffect(() => {
        try {
            const ids: string[] = JSON.parse(localStorage.getItem(bookmarkKey) ?? '[]');
            setSaved(new Set(ids.map(id => renamed[id] ?? id).filter(id => lookup.has(id))));
        } catch { /* Saving is optional. */ }

        function openLinkedPrompt() {
            const id = location.hash.slice(1);
            if (lookup.get(id)?.kind === 'base') {
                setDrawer(false);
                setMenu(false);
                setRequest({ id });
            } else setRequest(null);
        }
        openLinkedPrompt();
        window.addEventListener('hashchange', openLinkedPrompt);
        return () => {
            window.removeEventListener('hashchange', openLinkedPrompt);
            window.clearTimeout(timeout.current);
        };
    }, []);

    useEffect(() => {
        if (!menu) return;
        const wide = window.matchMedia('(min-width:981px)');
        const close = () => setMenu(false);
        function escape(event: KeyboardEvent) { if (event.key === 'Escape') close(); }
        document.getElementById('navClose')?.focus();
        wide.addEventListener('change', close);
        window.addEventListener('keydown', escape);
        return () => {
            wide.removeEventListener('change', close);
            window.removeEventListener('keydown', escape);
            document.getElementById('menu')?.focus({ preventScroll: true });
        };
    }, [menu]);

    function navigate(view: number) {
        setPage(prev => ({ view, revision: prev.revision + 1 }));
        setMenu(false);
        setDrawer(false);
        window.scrollTo(0, 0);
    }

    function toggleSave(id: string) {
        const next = new Set(saved);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        setSaved(next);
        try {
            localStorage.setItem(bookmarkKey, JSON.stringify([...next]));
            announce(next.has(id) ? 'Saved' : 'Removed from saved');
        } catch { announce('Bookmarks are only available in this tab.'); }
    }

    async function copy(text: string) {
        try {
            await navigator.clipboard.writeText(text);
            announce('Copied to clipboard');
        } catch { window.prompt('Copy the selected prompt', text); }
    }

    function closeBuilder() {
        setRequest(null);
        if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    }

    function add(ids: string[], fields: Record<string, string> = {}, parents = new Map<string, string | undefined>()) {
        const conflict = composition.ids.find(id => ids.some(key => lookup.get(key)!.conflicts.includes(id)));
        if (conflict) {
            announce('Remove “' + lookup.get(conflict)!.title + '” from the composer first.');
            return false;
        }
        const next = retainParts(composition, unique([...composition.ids, ...ids]));
        for (const key of keysFor(ids)) if (fields[key]?.trim()) next.inputs[key] = fields[key];
        for (const [id, parent] of parents) if (ids.includes(id)) next.parents.set(id, parent);
        setComposition(next);
        return true;
    }

    function send(ids: string[], fields?: Record<string, string>, parents?: Map<string, string | undefined>) {
        if (add(ids, fields, parents)) { closeBuilder(); setDrawer(true); }
    }

    function toggleChosen(id: string) {
        if (!composition.ids.includes(id)) add([id]);
        else setComposition(retainParts(composition, composition.ids.filter(key => key !== id)));
    }

    return <div id="appShell" className={menu ? 'open' : ''}>
        <div id="veil" onClick={() => setMenu(false)} />
        <aside aria-label="Library navigation">
            <div className="brand">
                <Image src="/mark.svg" width={36} height={36} alt="" /> Prompts
                <Button variant="ghost" className="plain" id="navClose" aria-label="Close navigation" onClick={() => setMenu(false)}><X /></Button>
            </div>
            <nav aria-label="Collections">
                {names.map((name, i) => {
                    const Icon = icons[i];
                    return <Fragment key={name}>
                        {i === 3 && <div className="label">Collections</div>}
                        <Button variant="ghost" data-view={i} aria-current={i === page.view ? 'page' : undefined}
                            onClick={() => navigate(i)}>
                            {Icon ? <Icon /> : <CollectionIcon collection={name} />}
                            {viewName(i)}<span className="number">{counts[i]}</span>
                        </Button>
                    </Fragment>;
                })}
            </nav>
            <div className="aside-foot">
                <a href="https://www.signalco.io/products">by Signalco</a>
                <a href="/prompts.json" download>JSON ↓</a>
            </div>
        </aside>
        <Browse key={page.revision} view={page.view} navigate={navigate} saved={saved} chosen={composition.ids}
            toggleSave={toggleSave} toggleChosen={toggleChosen} openBuilder={(id, option) => {
                history.pushState(null, '', '#' + id);
                setRequest({ id, option });
            }}
            openComposer={() => setDrawer(true)} addCombination={send}
            menuOpen={menu} openMenu={() => setMenu(true)} copy={copy} blocked={menu || !!request || drawer} />
        <Builder request={request} onClose={closeBuilder} onSend={send} copy={copy} announce={announce} />
        {drawer && <Composer value={composition} update={setComposition} close={() => setDrawer(false)}
            browse={() => navigate(2)} copy={copy} />}
        {notice && createPortal(<div id="status" role="status">{notice}</div>,
            document.querySelector('.prompt-dialog[data-open]') ?? document.body)}
    </div>;
}
