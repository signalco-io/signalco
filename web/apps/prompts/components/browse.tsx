'use client';

import Image from "next/image";
import { ArrowRight, ChevronDown, Layers, Menu, Search, Tag, X } from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react';
import { type CardActions, CombinationCard, PromptCard } from '@/components/cards';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
    combinations, featured, intents, kinds, lookup, matchesSearch, names, norm, plural, prompts,
    tagTerms, unique, viewName, type Prompt,
} from '@/lib/catalog';

const pageSize = 36;
const kindOptions = ['base', 'add-on', 'constraint', 'all'] as const;
type Kind = (typeof kindOptions)[number];
const popularTopics = ['Authentication', 'Editors', 'Uploads', 'Rate limiting', 'MCP', 'AI plugins', 'SEO', 'GEO', 'Visuals', 'Motion'];
const roles = unique(['all', 'implementation', 'diagnostic', 'audit', 'verification', 'optimization', 'generation', 'design', 'planning', ...intents]);
const priority = new Map(featured.map((id, i) => [id, i]));
const home = [...prompts].sort((a, b) => (priority.get(a.id) ?? featured.length) - (priority.get(b.id) ?? featured.length));

// A combination can match a phrase in its title and tags on several different parts.
const stacks = Object.entries(combinations).map(([name, ids]) => {
    const parts = ids.map(id => lookup.get(id)!);
    const tags = new Set(parts.flatMap(p => p.tags));
    const text = norm([name, ...parts.map(p => p.title + ' ' + p.prompt), ...tags].join(' '));
    return { name, ids, tags, text };
});

function findStacks(query: string) {
    const tagPattern = /#([a-z0-9]+(?:-[a-z0-9]+)*)/g;
    const tags = Array.from(query.toLowerCase().matchAll(tagPattern), match => match[1]);
    const terms = tagTerms(norm(query.toLowerCase().replace(tagPattern, ' '))).split(' ');
    return stacks.filter(stack => tags.every(t => stack.tags.has(t)) && terms.every(t => stack.text.includes(t)));
}

function watchWidth(notify: () => void) {
    const media = window.matchMedia('(max-width:740px)');
    media.addEventListener('change', notify);
    return () => media.removeEventListener('change', notify);
}

function RoleTabs({ counts, selected, onChange }: {
    counts: Map<string, number>;
    selected: string;
    onChange: (role: string) => void;
}) {
    const list = useRef<HTMLDivElement>(null);
    const [overflow, setOverflow] = useState(false);
    const [atStart, setAtStart] = useState(true);
    const [atEnd, setAtEnd] = useState(false);
    const available = roles.filter(role => counts.has(role));

    function updateEdges() {
        const tabs = list.current;
        if (!tabs) return;
        setAtStart(tabs.scrollLeft <= 1);
        setAtEnd(tabs.scrollWidth - tabs.clientWidth - tabs.scrollLeft <= 1);
    }

    useLayoutEffect(() => {
        const tabs = list.current;
        const bar = tabs?.parentElement;
        if (!tabs || !bar) return;
        function fit() {
            if (!tabs || !bar) return;
            const buttons = Array.from(tabs.children);
            const width = buttons.reduce((total, tab) => total + tab.getBoundingClientRect().width, 0)
                + (buttons.length - 1) * parseFloat(getComputedStyle(tabs).columnGap);
            setOverflow(width > bar.clientWidth);
            const current = tabs.querySelector('[aria-selected=true]')?.getBoundingClientRect();
            const bounds = tabs.getBoundingClientRect();
            if (current && current.left < bounds.left + 18) tabs.scrollLeft += current.left - bounds.left - 18;
            else if (current && current.right > bounds.right - 18) tabs.scrollLeft += current.right - bounds.right + 18;
            updateEdges();
        }
        fit();
        const observer = new ResizeObserver(fit);
        observer.observe(bar);
        observer.observe(tabs);
        return () => observer.disconnect();
    }, [counts, selected]);

    function handleKey(event: KeyboardEvent<HTMLDivElement>) {
        const current = available.indexOf(selected);
        const length = available.length;
        const target = new Map([
            ['ArrowLeft', (current + length - 1) % length], ['ArrowRight', (current + 1) % length],
            ['Home', 0], ['End', length - 1],
        ]).get(event.key);
        if (target === undefined) return;
        event.preventDefault();
        onChange(available[target]);
        list.current?.querySelectorAll<HTMLButtonElement>('[role=tab]')[target]?.focus({ preventScroll: true });
    }

    function scroll(direction: number) {
        const tabs = list.current;
        if (tabs) tabs.scrollLeft += direction * tabs.clientWidth * 0.8;
    }

    return (
        <div id="roleBar">
            <Button variant="ghost" className="plain" id="rolePrev" aria-label="Scroll roles left" hidden={!overflow}
                disabled={atStart} onClick={() => scroll(-1)}><ChevronDown /></Button>
            <div id="roles" role="tablist" aria-label="Prompt roles" ref={list} onKeyDown={handleKey} onScroll={updateEdges}>
                {available.map(role => (
                    <button type="button" key={role} role="tab" data-role={role} id={`role-${role}`} aria-controls="results"
                        aria-selected={selected === role} tabIndex={selected === role ? 0 : -1} onClick={() => onChange(role)}>
                        {role === 'all' ? 'All roles' : role[0].toUpperCase() + role.slice(1)}
                        <span>{counts.get(role)}</span>
                    </button>
                ))}
            </div>
            <Button variant="ghost" className="plain" id="roleNext" aria-label="Scroll roles right" hidden={!overflow}
                disabled={atEnd} onClick={() => scroll(1)}><ChevronDown /></Button>
        </div>
    );
}

function TagDialog({ matches, selected, onChange, onClose }: {
    matches: Prompt[];
    selected: string[];
    onChange: (tags: string[]) => void;
    onClose: () => void;
}) {
    const [query, setQuery] = useState('');
    const list = useRef<HTMLDivElement>(null);
    const field = useRef<HTMLInputElement>(null);
    const counts = new Map<string, number>();
    for (const p of matches) for (const tag of p.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
    const term = tagTerms(norm(query));
    const choices = [...counts.keys()].filter(t => !selected.includes(t) && norm(t).includes(term)).sort();

    function search(value: string) {
        setQuery(value);
        if (list.current) list.current.scrollTop = 0;
    }

    function toggle(tag: string, keyboard: boolean) {
        search('');
        onChange(selected.includes(tag) ? selected.filter(t => t !== tag) : [...selected, tag]);
        if (keyboard) requestAnimationFrame(() => list.current?.querySelector<HTMLButtonElement>(`[data-tag="${tag}"]`)?.focus());
    }

    function section(title: string, tags: string[]) {
        if (!tags.length) return null;
        return (
            <>
                <h3 className="label">{title}</h3>
                <div className="choices">
                    {tags.map(tag => {
                        const active = selected.includes(tag);
                        return (
                            <Button variant="ghost" key={tag} data-tag={tag} aria-pressed={active}
                                onClick={event => toggle(tag, event.detail === 0)}>
                                {tag}{active ? <X /> : <small>{counts.get(tag)}</small>}
                            </Button>
                        );
                    })}
                </div>
            </>
        );
    }

    return (
        <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
            <DialogContent id="tagDialog" showCloseButton={false} aria-labelledby="tagHeading"
                aria-describedby="tagHint" initialFocus="#tagQuery" finalFocus="#tagPicker">
                <div className="dialogtop">
                    <DialogTitle id="tagHeading">Filter by tags</DialogTitle>
                    <Button variant="ghost" className="plain" id="closeTags" aria-label="Close tag filters" onClick={onClose}><X /></Button>
                </div>
                <div className="tagSearch">
                    <p id="tagHint">Results must match every tag you select.</p>
                    <div className="search">
                        <Search />
                        <Input ref={field} id="tagQuery" type="search" autoComplete="off" placeholder="Find a tag"
                            aria-label="Find a tag" value={query} onValueChange={search} />
                        <Button variant="ghost" className="plain" id="clearTagQuery" aria-label="Clear tag search" hidden={!query}
                            onClick={() => { search(''); field.current?.focus(); }}><X /></Button>
                    </div>
                </div>
                <div className="scroll" id="tagList" ref={list}>
                    {section('Selected', selected)}
                    {section('Task', choices.filter(t => intents.includes(t)))}
                    {section('Topics and details', choices.filter(t => !intents.includes(t)))}
                    {!choices.length && <p>No other tags match the current filters.</p>}
                </div>
                <div className="dialogfoot">
                    <Button variant="ghost" id="clearTags" disabled={!selected.length} onClick={() => onChange([])}>Clear tags</Button>
                    <Button className="solid" id="showTags" onClick={onClose}>Show {plural(matches.length, 'prompt')}</Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}

type BrowseProps = CardActions & {
    view: number;
    navigate: (index: number) => void;
    saved: Set<string>;
    chosen: string[];
    openComposer: () => void;
    addCombination: (ids: string[]) => void;
    menuOpen: boolean;
    openMenu: () => void;
    blocked: boolean;
};

export function Browse({
    view, navigate, saved, chosen, openComposer, addCombination, menuOpen, openMenu, blocked, ...actions
}: BrowseProps) {
    const [query, setQuery] = useState('');
    const [topic, setTopic] = useState('');
    const [kindOverride, setKindOverride] = useState<Kind | null>(null);
    const [role, setRole] = useState('all');
    const [tags, setTags] = useState<string[]>([]);
    const [pickingTags, setPickingTags] = useState(false);
    const [limit, setLimit] = useState(pageSize);
    const field = useRef<HTMLInputElement>(null);
    const results = useRef<HTMLDivElement>(null);
    const compact = useSyncExternalStore(watchWidth, () => window.matchMedia('(max-width:740px)').matches, () => false);
    const isSaved = view === 1;
    const isCombo = view === 2;
    const collection = names[view];
    const pool = useMemo(() => {
        if (view === 0) return home;
        if (isSaved) return prompts.filter(p => saved.has(p.id));
        return prompts.filter(p => p.collection === collection);
    }, [view, collection, isSaved, saved]);

    const topics = useMemo(() => unique(pool.map(p => p.topic)).sort(), [pool]);
    if (topic && !topics.includes(topic)) setTopic('');
    const quick = view === 0 ? popularTopics : isSaved || topics.length < 2 ? [] : topics;
    const shortcuts = topic && !quick.includes(topic) ? [...quick, topic] : quick;

    const broad = isSaved || collection === 'Add-ons' || topic === 'Add-ons' || query.trim() || tags.length;
    const kind = kindOverride ?? (broad ? 'all' : 'base');
    const filtered = useMemo(() => {
        const scope = topic ? pool.filter(p => p.topic === topic) : pool;
        return matchesSearch(scope, query).filter(p => tags.every(t => p.tags.includes(t)));
    }, [pool, query, topic, tags]);
    const eligible = useMemo(() => filtered.filter(p => kind === 'all' || p.kind === kind), [filtered, kind]);
    const counts = useMemo(() => {
        const totals = new Map([['all', eligible.length]]);
        for (const p of eligible) totals.set(p.role, (totals.get(p.role) ?? 0) + 1);
        return totals;
    }, [eligible]);
    if (eligible.length && !counts.has(role)) setRole('all');
    const visible = eligible.filter(p => role === 'all' || p.role === role);
    const byRole = filtered.filter(p => role === 'all' || p.role === role);
    const presets = isCombo ? findStacks(query) : [];
    const size = isCombo ? presets.length : visible.length;
    const showRoles = !isCombo && eligible.length > 0;
    const emptySaved = isSaved && !saved.size;

    function resetPage() {
        setLimit(pageSize);
        window.scrollTo(0, 0);
    }

    function search(value: string) {
        setQuery(value);
        resetPage();
    }

    function clearSearch() {
        setKindOverride(null);
        search('');
        field.current?.focus();
    }

    useEffect(() => {
        if (blocked || pickingTags) return;
        function keydown(event: globalThis.KeyboardEvent) {
            if (event.isComposing || event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return;
            if (event.key === 'Escape' && field.current?.value) {
                event.preventDefault();
                clearSearch();
            } else if (event.key === '/' && !(event.target instanceof Element && event.target.matches('input,textarea,select,[contenteditable]'))) {
                event.preventDefault();
                field.current?.focus();
                field.current?.select();
            }
        }
        document.addEventListener('keydown', keydown);
        return () => document.removeEventListener('keydown', keydown);
    }, [blocked, pickingTags]);

    function filterTopic(next: string) {
        if (next === 'Add-ons' && kindOverride === 'base') setKindOverride(null);
        setTopic(next);
        resetPage();
    }

    function toggleTopic(next: string) {
        filterTopic(topic === next ? '' : next);
    }

    function filterTags(next: string[]) {
        setKindOverride(null);
        setTags(next);
        if (!pickingTags) resetPage();
    }

    function toggleTag(tag: string) {
        filterTags(tags.includes(tag) ? tags.filter(t => t !== tag) : [...tags, tag]);
    }

    function more() {
        setLimit(limit + pageSize);
        requestAnimationFrame(() => results.current?.children[limit]?.querySelector('button')?.focus({ preventScroll: true }));
    }

    return (
        <main inert={menuOpen}>
            <header><div>
                <Button variant="ghost" className="plain" id="menu" aria-label="Open navigation" aria-expanded={menuOpen} onClick={openMenu}><Menu /></Button>
                <a className="compact-brand" aria-label="Prompts" href="/"><Image src="/mark.svg" alt="" width={28} height={28} /><span>Prompts</span></a>
                <div className="search">
                    <Search />
                    <Input type="search" id="q" ref={field} aria-label="Search prompts" placeholder="Search prompts"
                        autoComplete="off" spellCheck={false} value={query} onValueChange={search} />
                    <kbd hidden={Boolean(query)}>/</kbd>
                    <Button variant="ghost" className="plain" id="reset" aria-label="Clear search" hidden={!query}
                        onClick={clearSearch}><X /></Button>
                </div>
                <Button className={chosen.length ? 'solid ready' : 'solid'} id="compose"
                    aria-label="Open composer" aria-haspopup="dialog" onClick={openComposer}>
                    <Layers /><span className="word">Compose</span><span id="counter">{chosen.length}</span>
                </Button>
            </div></header>
            <div>
                <div className="title">
                    <div>
                        <h1>{viewName(view)}</h1>
                        <p id="summary" aria-live="polite">
                            {isCombo ? 'Start with a combination and adjust it in the composer.' : (
                                <>
                                    <b>{plural(size, kind === 'all' ? 'prompt' : kinds[kind].toLowerCase())}</b>
                                    {topic && ` in ${topic}`} &nbsp;·&nbsp; {kind === 'base'
                                        ? 'Customize a base or copy it as is.'
                                        : 'Copy one or add several to compose.'}
                                </>
                            )}
                        </p>
                    </div>
                    {!isCombo && (
                        <div className="filters">
                            <select id="kind" aria-label="Prompt type" value={kind}
                                onChange={event => { setKindOverride(event.target.value as Kind); resetPage(); }}>
                                {kindOptions.map(key => {
                                    const count = key === 'all' ? byRole.length : byRole.filter(p => p.kind === key).length;
                                    return (
                                        <option key={key} value={key}>
                                            {key === 'all' ? 'All types' : kinds[key] + 's'}{!compact && ` (${count})`}
                                        </option>
                                    );
                                })}
                            </select>
                            <select id="topic" aria-label="Filter by topic" value={topic}
                                hidden={topics.length < 2} onChange={event => filterTopic(event.target.value)}>
                                <option value="">All topics ({topics.length})</option>
                                {topics.map(name => <option key={name} value={name}>{name}</option>)}
                            </select>
                            <Button variant="ghost" id="tagPicker" aria-haspopup="dialog" className={tags.length ? 'active' : ''}
                                onClick={() => setPickingTags(true)}>
                                <Tag /><span id="tagLabel">Tags{tags.length > 0 && ` (${tags.length})`}</span>
                            </Button>
                        </div>
                    )}
                </div>
                <div id="topics" aria-label="Popular topics" hidden={isCombo || !shortcuts.length}>
                    {shortcuts.map(name => (
                        <Button variant="ghost" key={name} data-topic={name} className={name === topic ? 'active' : ''}
                            aria-pressed={name === topic} onClick={() => toggleTopic(name)}>{name}</Button>
                    ))}
                </div>
                <div id="applied" aria-label="Selected tags" hidden={!tags.length}>
                    {tags.map(tag => (
                        <Button variant="ghost" key={tag} data-tag={tag} aria-label={`Remove tag ${tag}`}
                            onClick={() => toggleTag(tag)}>{tag}<X /></Button>
                    ))}
                    <Button variant="ghost" data-clear-tags="" onClick={() => filterTags([])}>Clear tags</Button>
                </div>
                {showRoles && <RoleTabs counts={counts} selected={role} onChange={value => {
                    setRole(value);
                    setLimit(pageSize);
                }} />}
                <div id="results" role={showRoles ? 'tabpanel' : undefined} aria-labelledby={showRoles ? `role-${role}` : undefined}>
                    <div id="cards" className="cards" ref={results}>
                        {!size && (
                            <div id="empty">
                                <h2>{emptySaved ? 'No saved prompts yet' : 'No matches here'}</h2>
                                <p>{emptySaved ? 'Use the bookmark on a prompt to save it in this browser.' :
                                    'Try a different search or clear the current filters.'}</p>
                                <Button variant="ghost" className="copy" data-view="0" onClick={() => navigate(0)}>Browse all prompts</Button>
                            </div>
                        )}
                        {isCombo ? presets.slice(0, limit).map(({ name, ids }) => (
                            <CombinationCard key={name} name={name} ids={ids} hasSelection={!!chosen.length} addCombination={addCombination} />
                        )) : visible.slice(0, limit).map(p => (
                            <PromptCard key={p.id} prompt={p} saved={saved.has(p.id)} chosen={chosen.includes(p.id)}
                                activeTags={tags} toggleTopic={toggleTopic} toggleTag={toggleTag} {...actions} />
                        ))}
                    </div>
                    <Button variant="ghost" id="more" hidden={size <= limit} onClick={more}>Show more ({Math.max(0, size - limit)} remaining)</Button>
                </div>
                <Button className="solid" id="tray" hidden={!chosen.length} onClick={openComposer} aria-haspopup="dialog">
                    <Layers />Compose {plural(chosen.length, 'prompt')}<ArrowRight />
                </Button>
            </div>
            {pickingTags && (
                <TagDialog matches={byRole} selected={tags} onChange={filterTags}
                    onClose={() => { setPickingTags(false); resetPage(); }} />
            )}
        </main>
    );
}
