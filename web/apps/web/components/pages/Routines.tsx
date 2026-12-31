'use client';

import { useState } from 'react';
import { Desktop, Moon, Sun } from '@signalco/ui-icons';
import { cx } from '@signalco/ui-primitives/cx';
import art from './art.module.css';

const routines = [
    { name: 'Morning', icon: Sun, background: art.slco, steps: ['At 7 am', 'Raise the blinds', 'Start the coffee machine'] },
    { name: 'Movie night', icon: Moon, background: art.workingparty, steps: ['When the movie starts', 'Dim the lights', 'Turn on the projector'] },
    { name: 'Work mode', icon: Desktop, background: art.signalco, steps: ['When work starts', 'Mute notifications', 'Turn on the desk lamp'] }
] as const;

export function Routines() {
    const [active, setActive] = useState<(typeof routines)[number]>(routines[1]);
    return (
        <section aria-label="Example routines" className={cx(art.art, active.background, 'flex-col gap-6 rounded-3xl p-4 py-8 sm:py-12')}>
            <div className="relative z-10 flex rounded-xl border border-white/20 bg-black/70 p-1 text-xs text-white sm:text-sm">
                {routines.map(routine => (
                    <button key={routine.name} type="button" aria-pressed={routine === active} onClick={() => setActive(routine)}
                        className="rounded-lg px-2 py-2 font-medium aria-pressed:bg-white aria-pressed:text-black sm:px-4">
                        {routine.name}
                    </button>
                ))}
            </div>
            <ol aria-live="polite" className="relative z-10 w-full max-w-[340px] space-y-5">
                {active.steps.map((step, index) => (
                    <li key={step} className="relative flex items-center gap-4 rounded-2xl border border-white/20 bg-neutral-950/85 px-5 py-4 text-sm font-medium text-white shadow-xl backdrop-blur-md before:absolute before:-top-[21px] before:left-8 before:h-5 before:border-l before:border-dashed before:border-white first:before:hidden">
                        {index === 0 ? <active.icon size={22} /> : <span className="grid size-6 place-items-center rounded-full bg-white/15 text-xs">{index}</span>}
                        {step}
                    </li>
                ))}
            </ol>
        </section>
    );
}
