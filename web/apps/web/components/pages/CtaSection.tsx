import { ArrowUpRight } from '@signalco/ui-icons';
import { KnownPages } from '../../src/knownPages';
import art from './art.module.css';

export default function CtaSection() {
    return (
        <section className="site-panel relative isolate flex flex-wrap items-center justify-between gap-6 overflow-hidden p-6 sm:p-10">
            <div className={`${art.art} ${art.signalco} pointer-events-none absolute! inset-y-0 right-0 -z-10 w-1/3 mask-l-from-10% mask-l-to-100% md:w-1/2`} />
            <div>
                <h2 className="site-heading">Automate your first routine</h2>
                <p className="site-copy mt-2">Start for free. No credit card required.</p>
            </div>
            <a className="site-button border border-white/40" href={KnownPages.App}>Get started <ArrowUpRight size={18} /></a>
        </section>
    );
}
