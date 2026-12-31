'use client';

import { useSearchParam } from '@signalco/hooks/useSearchParam';
import { channelsData, channelCategories } from '@signalco/data/data';
import ChannelGalleryItem from './ChannelGalleryItem';

const channels = [...channelsData].sort((a, b) => a.label.localeCompare(b.label));
const categories = [{ id: '', label: 'All' }, ...channelCategories];

export default function ChannelsGallery() {
    const [category, setCategory] = useSearchParam('category');
    const active = categories.find(c => c.id === category)?.id ?? '';
    const filtered = active ? channels.filter(c => c.categories.includes(active)) : channels;

    return (
        <section>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <h2 className="flex items-center gap-3 text-2xl font-semibold tracking-tight">
                    Channels <span aria-live="polite" className="rounded-md bg-muted px-2 py-1 text-sm">{filtered.length}</span>
                </h2>
                <div role="group" aria-label="Categories" className="flex flex-wrap gap-2">
                    {categories.map(({ id, label }) => (
                        <button key={id} type="button" aria-pressed={id === active} onClick={() => setCategory(id || undefined)}
                            className="rounded-full border px-3 py-2 text-sm transition hover:border-foreground/40 aria-pressed:bg-primary aria-pressed:text-primary-foreground">
                            {label}
                        </button>
                    ))}
                </div>
            </div>
            <div className="grid gap-4 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {filtered.map(channel => <ChannelGalleryItem key={channel.channelName} channel={channel} />)}
            </div>
        </section>
    );
}
