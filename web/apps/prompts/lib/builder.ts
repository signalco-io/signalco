import { childrenOf, keysFor, lookup, type Prompt } from '@/lib/catalog';

export type Part = Exclude<Prompt['kind'], 'base'>;
export type Branch = {
    id: string;
    parent?: string;
    part: Part;
    selected: Set<string>;
};

// Each root gets its own tree. A stable key per base prevents duplicate branches
// and keeps an attached base independent of its standalone draft.
export type Draft = {
    nodes: Map<string, Branch>;
    inputs: Record<string, string>;
};

export function attach(draft: Draft, id: string, parent?: string): Draft {
    if (draft.nodes.has(id) || lookup.get(id)?.kind !== 'base') return draft;
    const nodes = new Map(draft.nodes);
    nodes.set(id, { id, parent, part: 'add-on', selected: new Set([id]) });
    return { ...draft, nodes };
}

export function childBranches(draft: Draft, parent: string) {
    return Array.from(draft.nodes.values()).filter(node => node.parent === parent);
}

function subtree(draft: Draft, id: string): Branch[] {
    return [
        draft.nodes.get(id)!,
        ...childBranches(draft, id).flatMap(node => subtree(draft, node.id)),
    ];
}

export function selectedParts(draft: Draft, id: string) {
    // Preserve catalog order inside each base; shared options appear once.
    const result = new Set<string>();
    for (const node of subtree(draft, id)) {
        if (node.selected.has(node.id)) result.add(node.id);
        for (const kind of ['add-on', 'constraint'] as const) {
            for (const option of childrenOf(node.id, kind)) {
                if (node.selected.has(option.id)) result.add(option.id);
            }
        }
    }
    return [...result];
}

export function selectPart(draft: Draft, base: string, id: string, checked: boolean) {
    const nodes = new Map(draft.nodes);
    const removed = new Set<string>();
    const conflicts = checked ? lookup.get(id)!.conflicts : [];
    for (const node of nodes.values()) {
        const previous = conflicts.filter(other => node.selected.has(other));
        if (node.id !== base && !previous.length) continue;
        const selected = new Set(node.selected);
        for (const other of previous) {
            selected.delete(other);
            removed.add(other);
        }
        if (node.id === base) {
            if (checked) selected.add(id);
            else selected.delete(id);
        }
        nodes.set(node.id, { ...node, selected });
    }
    const names = [...removed].map(other => `“${lookup.get(other)!.title}”`);
    return {
        draft: { ...draft, nodes },
        notice: names.length ? `Replaced ${names.join(', ')}` : '',
    };
}

export function showPart(draft: Draft, base: string, part: Part): Draft {
    const nodes = new Map(draft.nodes);
    nodes.set(base, { ...nodes.get(base)!, part });
    return { ...draft, nodes };
}

export function openDraft(id: string, option?: string, saved?: Draft) {
    const draft = saved ?? attach({ nodes: new Map(), inputs: {} }, id);
    const prompt = option && lookup.get(option);
    if (!prompt || prompt.kind === 'base' || !prompt.parentIds.includes(id)) {
        return { draft, notice: '' };
    }
    const included = selectPart(draft, id, id, true).draft;
    return selectPart(showPart(included, id, prompt.kind), id, prompt.id, true);
}

export function removeBranch(draft: Draft, id: string, reset = false): Draft {
    const nodes = new Map(draft.nodes);
    for (const node of subtree(draft, id)) {
        if (reset && node.id === id) {
            nodes.set(id, { ...node, selected: new Set([id]), part: 'add-on' });
        } else {
            nodes.delete(node.id);
        }
    }
    const used = keysFor([...nodes.values()].flatMap(node => [...node.selected]));
    const inputs = reset && !draft.nodes.get(id)?.parent
        ? {}
        : Object.fromEntries(Object.entries(draft.inputs).filter(([key]) => used.includes(key)));
    return { nodes, inputs };
}
