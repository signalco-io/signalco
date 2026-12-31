'use client';

import { ArrowRight, Copy, Layers, Plus, Search, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
    attach, childBranches, openDraft, removeBranch, selectedParts, selectPart, showPart,
    type Draft, type Part,
} from '@/lib/builder';
import {
    childrenOf, combinedText, keysFor, lookup, matchesSearch, plural, prompts, promptText, type Prompt,
} from '@/lib/catalog';
import { Fields, RichText } from '@/components/shared';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';

type Request = { id: string; option?: string };
type BuilderProps = {
    request: Request | null;
    onClose: () => void;
    onSend: (ids: string[], inputs: Record<string, string>, parents: Map<string, string | undefined>) => void;
    copy: (text: string) => void;
    announce: (message: string) => void;
};

const basePrompts = prompts
    .filter(p => p.kind === 'base')
    .sort((a, b) => a.title.localeCompare(b.title));

function BasePicker({ draft, base, onAdd }: {
    draft: Draft;
    base: Prompt;
    onAdd: (id: string) => void;
}) {
    const [query, setQuery] = useState('');
    const input = useRef<HTMLInputElement>(null);
    const available = basePrompts.filter(p => !draft.nodes.has(p.id));
    const suggested = query.trim() ? [] : (base.suggestedBaseIds ?? [])
        .filter(id => !draft.nodes.has(id)).map(id => lookup.get(id)!);
    const matches = matchesSearch(available, query)
        .filter(p => !suggested.some(item => item.id === p.id));

    function group(title: string, items: Prompt[]) {
        if (!items.length) return null;
        return (
            <>
                <h3 className="label">{title}</h3>
                {items.map(p => (
                    <Button key={p.id} data-attach={p.id} variant="ghost" className="h-auto whitespace-normal"
                        aria-label={`Add ${p.title}`} onClick={() => onAdd(p.id)}>
                        <span>
                            <b>{p.title}</b>
                            <span><RichText text={promptText(p, base.id)} /></span>
                            <small>
                                {p.topic} · {plural(childrenOf(p.id, 'add-on').length, 'add-on')} ·{' '}
                                {plural(childrenOf(p.id, 'constraint').length, 'constraint')}
                            </small>
                        </span>
                        <Plus />
                    </Button>
                ))}
            </>
        );
    }

    return (
        <section className="basePicker" id="basePicker" aria-label="Add a base prompt">
            <div className="search">
                <Search />
                <Input ref={input} type="search" autoFocus autoComplete="off" spellCheck={false}
                    id="baseQuery" placeholder="Search bases by name, topic or tag" aria-label="Search base prompts"
                    value={query} onValueChange={setQuery} onKeyDown={event => {
                        if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
                        event.preventDefault();
                        const first = suggested[0] ?? matches[0];
                        if (first) onAdd(first.id);
                    }} />
                {query && (
                    <Button className="plain" variant="ghost" size="icon" id="clearBaseQuery"
                        aria-label="Clear base search" onClick={() => { setQuery(''); input.current?.focus(); }}>
                        <X />
                    </Button>
                )}
            </div>
            <div id="baseMatches" key={query}>
                {group(`Suggested for ${base.title}`, suggested)}
                {group(query.trim() ? plural(matches.length, 'result') : suggested.length ? 'More bases' : 'All available bases', matches)}
                {!suggested.length && !matches.length && (
                    <p>No available bases match. Each base can be added once per combination.</p>
                )}
            </div>
        </section>
    );
}

export function Builder({ request, ...props }: BuilderProps) {
    const [drafts, setDrafts] = useState<Record<string, Draft>>({});
    if (!request || lookup.get(request.id)?.kind !== 'base') return null;
    return (
        <Editor key={`${request.id}/${request.option ?? ''}`} {...props} request={request}
            saved={drafts[request.id]}
            save={draft => setDrafts(previous => ({ ...previous, [request.id]: draft }))} />
    );
}

function Editor({ request, saved, save, copy, announce, onClose, onSend }: Omit<BuilderProps, 'request'> & {
    request: Request;
    saved?: Draft;
    save: (draft: Draft) => void;
}) {
    const [initial] = useState(() => openDraft(request.id, request.option, saved));
    const [draft, setDraft] = useState(initial.draft);
    const [active, setActive] = useState(request.id);
    const [picking, setPicking] = useState(false);
    const [preview, setPreview] = useState(false);
    const addButton = useRef<HTMLButtonElement>(null);
    const branch = draft.nodes.get(active)!;
    const base = lookup.get(active)!;
    const parent = branch.parent ? lookup.get(branch.parent) : undefined;
    const parents = new Map([...draft.nodes].map(([id, node]) => [id, node.parent]));
    const selected = selectedParts(draft, request.id);
    const fields = keysFor(selected);
    const text = (ids: string[]) => combinedText(ids, draft.inputs, parents);

    const initialNotice = useRef(initial.notice);
    useEffect(() => {
        if (initialNotice.current) {
            announce(initialNotice.current);
            initialNotice.current = '';
        }
    }, [announce]);

    useEffect(() => {
        if (!request.option) return;
        const option = CSS.escape(request.option);
        const frame = requestAnimationFrame(() => {
            document.querySelector<HTMLElement>(`#optionList [data-pick="${option}"]`)?.scrollIntoView({ block: 'nearest' });
        });
        return () => cancelAnimationFrame(frame);
    }, [request.option]);

    useEffect(() => {
        const mobile = window.matchMedia('(max-width:740px)');
        const onResize = () => setPreview(false);
        mobile.addEventListener('change', onResize);
        return () => mobile.removeEventListener('change', onResize);
    }, []);

    function close() {
        save(draft);
        onClose();
    }

    function cancelPicker() {
        setPicking(false);
        addButton.current?.focus({ preventScroll: true });
    }

    function goTo(id: string) {
        setPicking(false);
        setPreview(false);
        setActive(id);
        requestAnimationFrame(() => {
            const focus = id === branch.parent
                ? document.querySelector<HTMLElement>(`[data-edit-base="${active}"]`)
                : document.getElementById('builderTitle');
            focus?.focus();
        });
    }

    function pick(p: Prompt) {
        const title = p.kind === 'base' ? 'Include base prompt' : p.title;
        const checked = branch.selected.has(p.id);
        return (
            <div key={p.id} className="pick" data-selected={checked}>
                <label>
                    <Checkbox data-pick={p.id} aria-label={title} checked={checked}
                        onCheckedChange={next => {
                            const result = selectPart(draft, active, p.id, next);
                            setDraft(result.draft);
                            if (result.notice) announce(result.notice);
                        }} />
                    <span>
                        <b>{title}</b>
                        <small><RichText text={promptText(p, branch.parent)} /></small>
                    </span>
                </label>
                <Button className="plain" variant="ghost" size="icon" data-copy-part={p.id} data-agent-confirm="Copy this text to your clipboard?"
                    title="Copy only this prompt" aria-label={`Copy only ${p.title}`}
                    onClick={() => copy(text([p.id]))}>
                    <Copy />
                </Button>
            </div>
        );
    }

    function partButton(kind: Part, label: string, countId: string) {
        const options = childrenOf(active, kind);
        const count = options.filter(p => branch.selected.has(p.id)).length;
        return (
            <Button data-part={kind} aria-pressed={!preview && branch.part === kind} variant="ghost"
                onClick={() => { setDraft(showPart(draft, active, kind)); setPreview(false); }}>
                {label} <span id={countId}>{count ? `${count}/` : ''}{options.length}</span>
            </Button>
        );
    }

    return (
        <Dialog open onOpenChange={(open, details) => {
            if (open) return;
            if (picking && details.reason === 'escape-key') {
                details.cancel();
                cancelPicker();
            } else close();
        }}>
            <DialogContent id="builder" aria-labelledby="builderTitle" className={preview ? 'preview' : ''} showCloseButton={false}
                initialFocus="#builderTitle">
                <div className="dialogtop">
                    <div>
                        {parent ? (
                            <Button id="parentBase" variant="ghost" className="h-auto"
                                aria-label={`Back to ${parent.title}`} onClick={() => goTo(parent.id)}>
                                <ArrowRight /><span>{parent.title}</span>
                            </Button>
                        ) : <div id="builderTopic" className="label">{base.topic}</div>}
                        <DialogTitle id="builderTitle" tabIndex={-1}>{base.title}</DialogTitle>
                    </div>
                    <Button ref={addButton} id="addBase" variant="outline"
                        aria-label={picking ? 'Cancel adding a base' : 'Add base prompt'}
                        aria-expanded={picking} aria-controls={picking ? 'basePicker' : undefined}
                        title={picking ? 'Back to customization' : 'Add another base prompt with its own options'}
                        onClick={() => {
                            if (picking) cancelPicker();
                            else { setPreview(false); setPicking(true); }
                        }}>
                        {picking ? 'Cancel' : <><Plus />Add base</>}
                    </Button>
                    <Button className="plain" id="builderClose" variant="ghost" size="icon"
                        aria-label="Close customization" onClick={close}>
                        <X />
                    </Button>
                </div>
                <div className="builderBody" key={active}>
                    {picking ? (
                        <BasePicker draft={draft} base={base} onAdd={id => {
                            setDraft(attach(draft, id, active));
                            goTo(id);
                        }} />
                    ) : (
                        <section className="builderLeft" aria-label="Select prompt parts">
                            <div id="primary">{pick(base)}</div>
                            <div id="attachedBases" role="group" aria-label="Added bases">
                                {childBranches(draft, active).map(({ id }) => {
                                    const title = lookup.get(id)!.title;
                                    const items = selectedParts(draft, id);
                                    return (
                                        <div className="attached" key={id}>
                                            <Button variant="ghost" data-edit-base={id} aria-label={`Customize ${title}`}
                                                className="h-auto whitespace-normal" onClick={() => goTo(id)}>
                                                <Layers />
                                                <span><b>{title}</b><small>{items.length} selected · Customize</small></span>
                                                <ArrowRight />
                                            </Button>
                                            <Button className="plain" variant="ghost" size="icon" data-copy-base={id} data-agent-confirm="Copy this group to your clipboard?"
                                                aria-label={`Copy ${title} with its options`} title="Copy this group"
                                                disabled={!items.length} onClick={() => copy(text(items))}>
                                                <Copy />
                                            </Button>
                                            <Button className="plain" variant="ghost" size="icon" data-remove-base={id}
                                                aria-label={`Remove ${title} with its options`} title="Remove this group"
                                                onClick={() => {
                                                    setDraft(removeBranch(draft, id));
                                                    addButton.current?.focus({ preventScroll: true });
                                                    announce(`Removed ${title}`);
                                                }}>
                                                <X />
                                            </Button>
                                        </div>
                                    );
                                })}
                            </div>
                            <div className="parts" role="group" aria-label="Prompt parts">
                                {partButton('add-on', 'Add-ons', 'addonCount')}
                                {partButton('constraint', 'Constraints', 'constraintCount')}
                                <Button id="previewTab" variant="ghost" data-part="preview" aria-pressed={preview}
                                    className={fields.some(key => !draft.inputs[key]?.trim()) ? 'hasInputs' : ''}
                                    onClick={() => setPreview(true)}>Preview</Button>
                            </div>
                            <div id="optionList" key={branch.part}>{childrenOf(active, branch.part).map(pick)}</div>
                        </section>
                    )}
                    <section className="builderRight" aria-label="Combined prompt" key={preview ? 'preview' : 'summary'}>
                        <Fields id="builderFields" keys={fields} values={draft.inputs}
                            onChange={(key, value) => setDraft(prev => ({ ...prev, inputs: { ...prev.inputs, [key]: value } }))} />
                        <h3 className="label">Prompt preview</h3>
                        <div id="builderPreview" tabIndex={0}>{text(selected) || 'Select a base prompt or any of its options.'}</div>
                    </section>
                </div>
                <div className="builderFoot">
                    <Button id="builderReset" variant="ghost" onClick={() => {
                        setDraft(removeBranch(draft, active, true));
                        goTo(active);
                    }}>Reset</Button>
                    <span id="pickedCount" aria-live="polite">{selected.length} selected</span>
                    <Button id="sendParts" variant="outline" disabled={!selected.length}
                        onClick={() => { save(draft); onSend(selected, draft.inputs, parents); }}>Add to composer</Button>
                    <Button className="solid" id="copyParts" data-agent-confirm="Copy this text to your clipboard?" disabled={!selected.length}
                        onClick={() => copy(text(selected))}><Copy />Copy selected</Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
