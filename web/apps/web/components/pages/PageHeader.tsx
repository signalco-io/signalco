import type { ReactNode } from 'react';

export function SignalWave() {
    return (
        <svg aria-hidden="true" viewBox="0 0 760 180" fill="none"
            className="absolute right-0 top-1/2 hidden w-[calc(100%-28rem)] max-w-[49%] -translate-y-1/2 opacity-50 md:block dark:opacity-70">
            <defs>
                <linearGradient id="wave-ink">
                    <stop stopColor="currentColor" stopOpacity="0" />
                    <stop offset="0.35" stopColor="currentColor" stopOpacity="0.5" />
                    <stop offset="0.7" stopColor="currentColor" />
                    <stop offset="1" stopColor="currentColor" stopOpacity="0" />
                </linearGradient>
            </defs>
            <g stroke="url(#wave-ink)" strokeWidth="1.8" strokeLinecap="round" strokeDasharray="0.1 5">
                {Array.from({ length: 28 }, (_, i) => (
                    <path key={i} d={`M0 ${90 + i}
                        C130 ${-45 + i * 6} 190 ${235 - i * 6} 345 ${111 - i * 2}
                        S520 ${22 + i * 6} 610 ${86 + i * 2}
                        S710 ${40 + i} 760 ${78 - i}`} />
                ))}
            </g>
        </svg>
    );
}

export function PageHeader({ title, description, children }: {
    title: string;
    description?: string;
    children?: ReactNode;
}) {
    return (
        <header className="relative md:py-5">
            <SignalWave />
            <div className="relative md:max-w-[50%]">
                <h1 className="site-title wrap-anywhere">{title}</h1>
                {description && <p className="site-copy mt-4 md:text-lg">{description}</p>}
                {children}
            </div>
        </header>
    );
}
