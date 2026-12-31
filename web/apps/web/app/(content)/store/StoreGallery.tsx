'use client';

import { useState } from 'react';
import Image from 'next/image';
import { ArrowUpRight, Device } from '@signalco/ui-icons';
import content from './content.json';

const stock: Record<string, { inStock?: number }> = content.stock;
const filters = {
    Category: Array.from(new Set(content.items.flatMap(item => item.categories))),
    Brand: Array.from(new Set(content.items.flatMap(item => item.manufacturer ?? []))),
    Connection: Array.from(new Set(content.items.flatMap(item => item.communication ?? [])))
};

export function StoreGallery() {
    const [selected, setSelected] = useState<Record<keyof typeof filters, string[]>>({ Category: [], Brand: [], Connection: [] });
    const [order, setOrder] = useState('Featured');
    const matches = (key: keyof typeof filters, values: string[]) =>
        !selected[key].length || selected[key].some(value => values.includes(value));
    const items = content.items.filter(item => matches('Category', item.categories)
        && matches('Brand', [item.manufacturer ?? '']) && matches('Connection', item.communication ?? []));
    if (order === 'Name')
        items.sort((a, b) => a.name.localeCompare(b.name));
    if (order === 'In stock first')
        items.sort((a, b) => (stock[b.id]?.inStock ?? 0) - (stock[a.id]?.inStock ?? 0));

    return (
        <div className="grid items-start gap-6 md:grid-cols-[14rem_1fr]">
            <aside className="space-y-4">
                {(Object.keys(filters) as (keyof typeof filters)[]).map(key => (
                    <details key={key} className="site-panel p-4">
                        <summary className="font-medium">{key}</summary>
                        {[...filters[key]].sort().map(value => (
                            <label key={value} className="mt-3 flex items-center gap-2 text-sm capitalize">
                                <input type="checkbox" checked={selected[key].includes(value)}
                                    onChange={event => setSelected({ ...selected, [key]: event.target.checked
                                        ? [...selected[key], value] : selected[key].filter(v => v !== value) })} />
                                {value}
                            </label>
                        ))}
                    </details>
                ))}
                <button type="button" className="px-4 text-sm underline" onClick={() => setSelected({ Category: [], Brand: [], Connection: [] })}>Clear filters</button>
            </aside>
            <section>
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-xl font-semibold" aria-live="polite">{items.length} products</h2>
                    <select className="rounded-xl border bg-background p-3 text-sm" aria-label="Sort" value={order} onChange={e => setOrder(e.target.value)}>
                        <option>Featured</option><option>Name</option><option>In stock first</option>
                    </select>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {items.map(item => (
                        <article key={item.id} className="site-panel overflow-hidden">
                            <div className="grid h-36 place-items-center bg-muted">
                                {item.imagesCount ? (
                                    <Image className="size-full max-h-36 bg-white object-contain p-2" src={`/store/${item.id}_cover.png`} alt="" width={240} height={144} />
                                ) : <Device size={48} aria-hidden className="text-muted-foreground" />}
                            </div>
                            <div className="space-y-3 p-5">
                                <p className="site-copy text-sm">{(stock[item.id]?.inStock ?? 0) > 0 ? 'In stock' : 'Out of stock'}</p>
                                <h3 className="font-semibold">{item.name}</h3>
                                <p className="site-copy text-sm capitalize">{[...item.categories, ...(item.communication ?? [])].join(' · ')}</p>
                                {item.officialWebsite && <a className="inline-flex items-center gap-2 text-sm hover:underline" href={item.officialWebsite}>View product <ArrowUpRight size={16} /></a>}
                            </div>
                        </article>
                    ))}
                </div>
            </section>
        </div>
    );
}
