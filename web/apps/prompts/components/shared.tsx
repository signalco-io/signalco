import { Box, PanelsTopLeft, Code, Globe, Plus, ListChecks, ClipboardCheck, Images, LayoutGrid, ShieldCheck, Sparkles } from 'lucide-react';
import { groups } from '@/lib/catalog';
import { Input } from '@/components/ui/input';

const icons = [ShieldCheck, Box, PanelsTopLeft, Sparkles, Globe, Images, Code, ListChecks, ClipboardCheck, Plus];

export function CollectionIcon({ collection }: { collection: string }) {
    const Icon = icons[groups.indexOf(collection)] ?? LayoutGrid;
    return <Icon aria-hidden="true" />;
}

export function RichText({ text }: { text: string }) {
    return text.split(/(\[[^\]]+\])/g).map((part, i) =>
        i % 2 ? <span key={i} className="slot">{part}</span> : part);
}

export function Fields({ id, keys, values, onChange }: {
    id: string;
    keys: string[];
    values: Record<string, string>;
    onChange: (key: string, value: string) => void;
}) {
    return <div id={id} hidden={!keys.length}>
        {keys.map(key => <label key={key}>
            {key[0].toUpperCase() + key.slice(1)}
            <Input autoComplete="off" data-key={key} data-agent-secret="" placeholder={'[' + key + ']'}
                value={values[key] ?? ''} onValueChange={value => onChange(key, value)} />
        </label>)}
    </div>;
}
