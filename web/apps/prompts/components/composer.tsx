import { ArrowDown, ArrowRight, ArrowUp, Copy, X } from 'lucide-react';
import { combinedText, keysFor, lookup, promptText } from '@/lib/catalog';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogTitle } from './ui/dialog';
import { Fields } from './shared';

export type Composition = {
    ids: string[];
    inputs: Record<string, string>;
    parents: Map<string, string | undefined>;
};

export function retainParts(previous: Composition, ids: string[]): Composition {
    const keys = new Set(keysFor(ids));
    return {
        ids,
        inputs: Object.fromEntries(Object.entries(previous.inputs).filter(([k]) => keys.has(k))),
        parents: new Map([...previous.parents].filter(([id]) => ids.includes(id))),
    };
}

export function Composer({ value, update, close, browse, copy }: {
    value: Composition;
    update: (next: Composition) => void;
    close: () => void;
    browse: () => void;
    copy: (text: string) => void;
}) {
    const { ids, inputs, parents } = value;
    const output = combinedText(ids, inputs, parents);
    const moves = [ArrowUp, ArrowDown, X];
    const labels = ['Move up', 'Move down', 'Remove'];

    function move(index: number, step: number) {
        const next = [...ids];
        const [item] = next.splice(index, 1);
        if (step) next.splice(index + step, 0, item);
        update(retainParts(value, next));
    }

    return <Dialog open onOpenChange={open => { if (!open) close(); }}>
        <DialogContent id="drawer" aria-labelledby="composerTitle" aria-describedby="tip" showCloseButton={false}>
            <div className="dialogtop">
                <DialogTitle id="composerTitle">Compose</DialogTitle>
                <Button variant="ghost" className="plain" id="close" aria-label="Close composer" onClick={close}><X /></Button>
            </div>
            <div className="scroll">
                <p id="tip">{output ? 'Reorder or remove prompts. Only the text below will be copied.' :
                    'Add prompts from the library or start with a combination.'}</p>
                <div id="chosen">{ids.map((id, i) => {
                    const p = lookup.get(id)!;
                    return <div key={id} className="item">
                        <div>
                            <b>{i + 1}. {p.title}</b>
                            {moves.map((Icon, j) => {
                                const step = [-1, 1, 0][j];
                                return <Button variant="ghost" className="plain" key={j} aria-label={labels[j] + ' ' + p.title}
                                    disabled={i + step < 0 || i + step >= ids.length} data-pos={i} data-move={step}
                                    onClick={() => move(i, step)}><Icon /></Button>;
                            })}
                        </div>
                        <p>{promptText(p, parents.get(id))}</p>
                    </div>;
                })}</div>
                <Fields id="fields" keys={keysFor(ids)} values={inputs}
                    onChange={(key, text) => update({ ...value, inputs: { ...inputs, [key]: text } })} />
                {output && <div id="preview">
                    <div className="label">Ready to copy</div><div id="output" tabIndex={0}>{output}</div>
                </div>}
            </div>
            <div className="dialogfoot">
                <Button variant="ghost" hidden={!output} id="clear" onClick={() => update(retainParts(value, []))}>Clear all</Button>
                <Button id="finish" data-agent-confirm="Copy this text to your clipboard?" className="solid" onClick={() => output ? copy(output) : browse()}>
                    {output ? <><Copy />{ids.length === 1 ? 'Copy prompt' : 'Copy combined text'}</> :
                        <>Browse combinations <ArrowRight /></>}
                </Button>
            </div>
        </DialogContent>
    </Dialog>;
}
