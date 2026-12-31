import { ArrowUpRight, Check } from '@signalco/ui-icons';
import { KnownPages } from '../../src/knownPages';
import art from './art.module.css';

const plans = [
    { name: 'Free', price: 0, benefits: ['10 entities', '2,000 executions', 'No credit card required'], color: art.uier },
    { name: 'Plus', price: 2, benefits: ['20 entities', '10,000 executions', '7 days of history'], color: art.workingparty },
    { name: 'Pro', price: 5, benefits: ['50 entities', '50,000 executions', '30 days of history'], color: art.slco }
];

export function Plans() {
    return (
        <div className="grid gap-4 md:grid-cols-3">
            {plans.map(({ name, price, benefits, color }) => (
                <section key={name} className="site-panel overflow-hidden">
                    <div className={`${art.art} ${color} h-14`} />
                    <div className="p-6 lg:p-8">
                        <h2 className="text-xl font-semibold">{name}</h2>
                        <p className="my-5 flex items-baseline gap-2 text-muted-foreground">
                            <span className="text-5xl font-semibold tracking-tight text-primary">€{price}</span> / month
                        </p>
                        <ul className="space-y-3 border-t py-6">
                            {benefits.map(benefit => (
                                <li key={benefit} className="flex items-center gap-3 text-sm">
                                    <Check size={16} aria-hidden />{benefit}
                                </li>
                            ))}
                        </ul>
                        <a className="site-button w-full" href={KnownPages.App}>
                            {price ? 'Open app' : 'Start for free'} <ArrowUpRight size={16} />
                        </a>
                    </div>
                </section>
            ))}
        </div>
    );
}
