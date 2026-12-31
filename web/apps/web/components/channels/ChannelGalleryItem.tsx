import Link from 'next/link';
import { ArrowUpRight } from '@signalco/ui-icons';
import { channelCategories, type ChannelDataItem } from '@signalco/data/data';
import ChannelLogo from './ChannelLogo';

export default function ChannelGalleryItem({ channel }: { channel: ChannelDataItem }) {
    const { channelName, label, categories, planned } = channel;
    return (
        <Link href={`/channels/${channelName}`} className="site-panel group flex flex-col gap-5 p-5 transition-colors hover:border-foreground/40">
            <div className="flex items-start justify-between gap-2">
                <ChannelLogo channelName={channelName} />
                <ArrowUpRight aria-hidden size={18} className="text-muted-foreground transition group-hover:text-primary motion-safe:group-hover:-translate-y-0.5 motion-safe:group-hover:translate-x-0.5" />
            </div>
            <div>
                <h3 className="text-lg font-semibold tracking-tight">{label}</h3>
                <div className="site-copy mt-1 flex flex-wrap items-center justify-between gap-2 text-sm">
                    {channelCategories.filter(c => categories.includes(c.id)).map(c => c.label).join(', ')}
                    {planned && <span className="rounded-md bg-muted px-2 py-1 text-xs">Planned</span>}
                </div>
            </div>
        </Link>
    );
}
