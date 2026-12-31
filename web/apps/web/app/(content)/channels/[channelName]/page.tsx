import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, ArrowUpRight, Bug, Globe } from '@signalco/ui-icons';
import { channelCategories, channelsData } from '@signalco/data/data';
import { channelsFaq } from '../data';
import { KnownPages } from '../../../../src/knownPages';
import ShareSocial from '../../../../components/pages/ShareSocial';
import { Faq } from '../../../../components/pages/Faq';
import { PageHeader } from '../../../../components/pages/PageHeader';
import CtaSection from '../../../../components/pages/CtaSection';
import ChannelLogo from '../../../../components/channels/ChannelLogo';

type Props = { params: Promise<{ channelName: string }> };

export function generateStaticParams() {
    return channelsData.map(({ channelName }) => ({ channelName }));
}

async function getChannel({ params }: Props) {
    const { channelName } = await params;
    return channelsData.find(c => c.channelName === channelName) ?? notFound();
}

export async function generateMetadata(props: Props) {
    const { label } = await getChannel(props);
    return { title: `${label} channel | Signalco` };
}

export default async function ChannelPage(props: Props) {
    const { label, categories, channelName, description, planned, officialUrl } = await getChannel(props);
    return (
        <div className="space-y-12">
            <div>
                <Link className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary" href="/channels">
                    <ArrowLeft size={16} /> All channels
                </Link>
                <PageHeader title={label} description={description ?? `Use ${label} with your other apps and devices in Signalco.`} />
            </div>
            <div className="site-panel flex flex-wrap items-center justify-between gap-6 p-6">
                <div className="flex flex-wrap items-center gap-4">
                    <ChannelLogo channelName={channelName} />
                    {planned ? <span>Planned channel</span> : (
                        <a className="site-button" href={`${KnownPages.AppChannels}/${channelName}`}>Use this channel <ArrowUpRight size={16} /></a>
                    )}
                    <ShareSocial url={`https://www.signalco.io/channels/${channelName}`} />
                </div>
                <div className="flex flex-wrap items-center gap-5 text-sm">
                    {channelCategories.filter(c => categories.includes(c.id)).map(c => (
                        <Link className="rounded-full bg-muted px-3 py-2" key={c.id} href={`/channels?category=${c.id}`}>{c.label}</Link>
                    ))}
                    <a className="flex items-center gap-2 hover:underline" href={officialUrl}><Globe size={16} /> Official website</a>
                    <a className="flex items-center gap-2 hover:underline" href={`https://github.com/orgs/signalco-io/projects/2/views/1?filterQuery=label%3Achannel%3A${encodeURIComponent(channelName)}`}>
                        <Bug size={16} /> Known issues
                    </a>
                </div>
            </div>
            <Faq questions={channelsFaq} />
            <CtaSection />
        </div>
    );
}
