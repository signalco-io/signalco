import library from '@/public/prompts.json';
import settings from './browse.json';

export type Prompt = {
    id: string;
    title: string;
    collection: string;
    topic: string;
    tags: string[];
    role: string;
    kind: 'base' | 'add-on' | 'constraint';
    prompt: string;
    parentIds: string[];
    suggestedBaseIds?: string[];
    conflicts: string[];
    promptByParent?: Record<string, string>;
};

export const prompts = library as Prompt[];
export const { featured, combinations } = settings;
export const renamed: Record<string, string> = settings.renamed;
const aliases: Record<string, string> = settings.aliases;
export const lookup = new Map(prompts.map(p => [p.id, p]));
export const bases = prompts.filter(p => p.kind === 'base');
export const kinds = { base: 'Base prompt', 'add-on': 'Add-on', constraint: 'Constraint' };
export const unique = <T>(a: T[]) => [...new Set(a)];
export const intents = unique(prompts.map(p => p.role)).sort();
export const groups = unique(prompts.map(p => p.collection));
export const names = ['Browse prompts', 'Saved', 'Combinations', ...groups];
export const viewName = (i: number) => names[i] === 'Add-ons' ? 'General options' : names[i];
export const plural = (n: number, word: string) => n + ' ' + word + (n === 1 ? '' : 's');
const children = new Map(bases.map(p => [p.id, [] as Prompt[]]));
for (const p of prompts) for (const id of p.parentIds) children.get(id)!.push(p);
for (const [id, options] of children) {
    const topic = lookup.get(id)!.topic;
    options.sort((a,b) => Number(b.topic === topic) - Number(a.topic === topic));
}
export const childrenOf = (id: string, kind: Prompt['kind']) =>
    children.get(id)?.filter(p => p.kind === kind) ?? [];

export function norm(t: string) {
    return t.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
}

export function tagTerms(t: string) {
    return t.replace(/\b(debug|debugging|troubleshoot|troubleshooting|diagnose|diagnostics)\b/g, 'diagnostic')
        .replace(/\bdropzone\b/g, 'drop zone').replace(/\bmultifile\b/g, 'multi file').replace(/\baddons?\b/g, 'add on');
}

const index = new Map(prompts.map(p => [p.id, [
    p.title, p.topic, p.tags.join(' '), p.prompt, aliases[p.topic] ?? '', p.collection, p.kind,
].map(norm)]));

export function matchesSearch(pool: Prompt[], query: string) {
    const input = query.trim().toLowerCase();
    if (!input) return pool;
    const pattern = /#[a-z0-9]+(?:-[a-z0-9]+)*/g;
    const tags = (input.match(pattern) ?? []).map(tag => tag.slice(1));
    const phrase = tagTerms(norm(input.replace(pattern, ' ')));
    const terms = phrase.split(' ').filter(Boolean);
    const results: { prompt: Prompt; score: number }[] = [];
    outer: for (const prompt of pool) {
        if (!tags.every(tag => prompt.kind === tag || prompt.tags.includes(tag))) continue;
        const fields = index.get(prompt.id)!;
        let score = 0;
        for (const term of terms) {
            const field = fields.findIndex(v => v.includes(term) ||
                (term.length > 4 && term.endsWith('s') && v.includes(term.slice(0, -1))));
            if (field < 0) continue outer;
            score += [12, 8, 7, 5, 2, 1, 1][field];
        }
        if (phrase && fields[0].includes(phrase)) score += 18;
        if (fields[1] === phrase) score += 10;
        results.push({ prompt, score });
    }
    return results.sort((a, b) => b.score - a.score).map(row => row.prompt);
}

export function promptText(p: Prompt, parent?: string) {
    return (parent && p.promptByParent?.[parent]) || p.prompt;
}

export function combinedText(ids: string[], inputs: Record<string, string>, parents: Map<string, string | undefined>) {
    return ids.map(id => promptText(lookup.get(id)!, parents.get(id))
        .replace(/\[([^\]]+)\]/g, (original, key) => inputs[key]?.trim() || original)).join('\n\n');
}

export function keysFor(ids: string[]) {
    return unique(ids.flatMap(id => Array.from(lookup.get(id)!.prompt.matchAll(/\[([^\]]+)\]/g), m => m[1])));
}
