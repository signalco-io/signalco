import { ArrowRight, Bookmark, Check, Copy, Layers, Plus } from 'lucide-react';
import { Fragment } from 'react';
import { CollectionIcon, RichText } from '@/components/shared';
import { Button } from '@/components/ui/button';
import { childrenOf, kinds, lookup, plural, type Prompt } from '@/lib/catalog';

export type CardActions = {
    toggleSave: (id: string) => void;
    toggleChosen: (id: string) => void;
    openBuilder: (id: string, option?: string) => void;
    copy: (text: string) => void;
};

type PromptCardProps = CardActions & {
    prompt: Prompt;
    saved: boolean;
    chosen: boolean;
    activeTags: string[];
    toggleTopic: (topic: string) => void;
    toggleTag: (tag: string) => void;
};

export function PromptCard({
    prompt: p, saved, chosen, activeTags, toggleTag, toggleTopic,
    openBuilder, toggleSave, toggleChosen, copy,
}: PromptCardProps) {
    const isBase = p.kind === 'base';
    const customize = () => openBuilder(p.id);
    return (
        <article className={chosen ? 'entry picked' : 'entry'} data-id={p.id}>
            <div className="topline">
                <Button variant="ghost" className="tag" data-topic={p.topic}
                    title={`Browse ${p.topic}`} onClick={() => toggleTopic(p.topic)}>
                    <CollectionIcon collection={p.collection} />{p.topic}
                </Button>
                {!isBase && <span className="subtype">{kinds[p.kind]}</span>}
                <Button variant="ghost" data-act="save" data-agent-confirm="Change your saved prompts?" className={saved ? 'plain marked' : 'plain'}
                    aria-label={`Save ${p.title}`} aria-pressed={saved}
                    title={saved ? 'Remove from saved' : 'Save prompt'} onClick={() => toggleSave(p.id)}>
                    <Bookmark />
                </Button>
            </div>
            <h2>{isBase
                ? <Button variant="ghost" data-base={p.id} aria-haspopup="dialog" onClick={customize}>{p.title}</Button>
                : p.title}
            </h2>
            <p><RichText text={p.prompt} /></p>
            {isBase ? (
                <Button variant="ghost" className="options" data-base={p.id} aria-haspopup="dialog"
                    aria-label={`Customize ${p.title}`} onClick={customize}>
                    <span>Customize</span>
                    <span className="stats">
                        {plural(childrenOf(p.id, 'add-on').length, 'add-on')} · {plural(childrenOf(p.id, 'constraint').length, 'constraint')}
                    </span>
                    <ArrowRight />
                </Button>
            ) : (
                <div className="parentLinks">
                    Use with{' '}
                    {p.parentIds.map((id, i) => (
                        <Fragment key={id}>
                            {i > 0 && ' · '}
                            <Button variant="ghost" className="parent" data-base={id} data-option={p.id}
                                aria-label={`${lookup.get(id)?.title} with ${p.title}`}
                                aria-haspopup="dialog" onClick={() => openBuilder(id, p.id)}>
                                {lookup.get(id)?.title}
                            </Button>
                        </Fragment>
                    ))}
                </div>
            )}
            <div className="badges">
                {p.tags.filter((_, i) => i !== 1).map(tag => (
                    <Button key={tag} variant="ghost" data-tag={tag} aria-pressed={activeTags.includes(tag)}
                        title={`Filter by ${tag}`} onClick={() => toggleTag(tag)}>{tag}</Button>
                ))}
            </div>
            <div className="actions">
                <Button variant="ghost" className="add" data-act="add" aria-pressed={chosen}
                    aria-label={`${chosen ? 'Remove from composer' : 'Add to composer'}, ${p.title}`}
                    onClick={() => toggleChosen(p.id)}>
                    {chosen ? <><Check />Added</> : <><Plus />Add</>}
                </Button>
                <Button variant="ghost" className="copy" data-act="copy" data-agent-confirm="Copy this text to your clipboard?" aria-label={`Copy ${p.title}`}
                    onClick={() => copy(p.prompt)}>
                    <Copy />Copy
                </Button>
            </div>
        </article>
    );
}

export function CombinationCard({ name, ids, hasSelection, addCombination }: {
    name: string;
    ids: string[];
    hasSelection: boolean;
    addCombination: (ids: string[]) => void;
}) {
    return (
        <article>
            <div className="topline"><span className="tag"><Layers />{plural(ids.length, 'prompt')}</span></div>
            <h2>{name}</h2>
            <ol className="stack">{ids.map(id => <li key={id}>{lookup.get(id)?.title}</li>)}</ol>
            <div className="actions">
                <Button variant="ghost" className="copy" data-combo={name}
                    aria-label={`${hasSelection ? 'Add to composer' : 'Open in composer'}, ${name}`}
                    onClick={() => addCombination(ids)}>
                    {hasSelection ? 'Add to composer' : 'Open in composer'}<ArrowRight />
                </Button>
            </div>
        </article>
    );
}
