import Link from 'next/link';
import { ArrowRight, ArrowUpRight } from '@signalco/ui-icons';
import { channelsData } from '@signalco/data/data';
import { KnownPages } from '../../src/knownPages';
import { NewsletterSection } from '../../components/views/NewsletterSection';
import { FeatureCards } from '../../components/pages/Cards';
import { Routines } from '../../components/pages/Routines';
import { Plans } from '../../components/pages/Plans';
import ChannelLogo from '../../components/channels/ChannelLogo';

const featured = ['samsung', 'xiaomi', 'philipshue', 'zigbee2mqtt', 'irobot', 'github-app'];

export default function LandingPage() {
    return (
        <div className="space-y-16 md:space-y-24">
            <section className="grid items-center gap-9 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
                <div>
                    <h1 className="site-title text-5xl md:text-7xl xl:text-8xl">Automate your life</h1>
                    <p className="site-copy mt-6 max-w-md text-lg md:text-xl">
                        Connect your apps and devices. Build routines that run together, from your first coffee to movie night.
                    </p>
                    <div className="mt-8 flex flex-wrap items-center gap-5">
                        <a className="site-button" href={KnownPages.App}>Start for free <ArrowUpRight size={18} /></a>
                        <Link className="flex items-center gap-2 text-sm font-medium" href={KnownPages.Features}>Explore features <ArrowRight size={16} /></Link>
                    </div>
                </div>
                <Routines />
            </section>
            <section>
                <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                    <h2 className="site-heading">Featured channels</h2>
                    <Link href={KnownPages.Channels} className="flex items-center gap-2 text-sm">All channels <ArrowRight size={16} /></Link>
                </div>
                <div className="grid grid-cols-3 gap-3 md:grid-cols-6">
                    {channelsData.filter(c => featured.includes(c.channelName)).map(({ channelName, label }) => (
                        <Link key={channelName} href={`/channels/${channelName}`} className="site-panel flex flex-col items-center gap-3 px-1 py-5 text-center text-xs font-medium hover:border-foreground/40 sm:text-sm">
                            <ChannelLogo channelName={channelName} />{label}
                        </Link>
                    ))}
                </div>
            </section>
            <section>
                <h2 className="site-heading mb-6">How it works</h2>
                <FeatureCards />
            </section>
            <section>
                <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                    <h2 className="site-heading">Plans and pricing</h2>
                    <Link href={KnownPages.Pricing} className="flex items-center gap-2 text-sm">Compare plans <ArrowRight size={16} /></Link>
                </div>
                <Plans />
            </section>
            <NewsletterSection />
        </div>
    );
}
