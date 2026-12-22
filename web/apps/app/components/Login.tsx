'use client';

import type { PropsWithChildren } from 'react';
import { Globe, LoaderSpinner } from '@signalco/ui-icons';
import { Button } from '@signalco/ui-primitives/Button';
import useLocale from '../src/hooks/useLocale';
import { KnownPages } from '../src/knownPages';
import UserSettingsProvider from '../src/services/UserSettingsProvider';
import SignalcoLogotype from './icons/SignalcoLogotype';
import { EmailCodeForm } from './auth/EmailCodeForm';
import { GoogleSignIn } from './auth/GoogleSignIn';
import { PasskeyButton } from './auth/PasskeyButton';

function AuthFrame({ children }: PropsWithChildren) {
    return (
        <main className="flex min-h-dvh w-full flex-col items-center justify-center bg-muted/50 px-4 py-8">
            <div className="mb-7 dark:invert">
                <SignalcoLogotype height={34} hideBadge />
            </div>
            <section className="flex w-full max-w-[26rem] flex-col gap-5 rounded-2xl border bg-background p-5 shadow-sm sm:p-8">
                {children}
            </section>
        </main>
    );
}

export function SessionStatus({ state, onRetry }: {
    state: 'loading' | 'unavailable' | 'changed' | 'logout' | 'logoutFailed';
    onRetry: () => void;
}) {
    const { t } = useLocale('App', 'Auth');
    const busy = state === 'loading' || state === 'logout';
    return (
        <AuthFrame>
            <p className="flex items-center justify-center gap-2 text-sm" role={busy ? 'status' : 'alert'}>
                {busy && <LoaderSpinner className="size-4 animate-spin" aria-hidden />}
                {t(state)}
            </p>
            {!busy && <Button variant="solid" onClick={onRetry}>{t('Retry')}</Button>}
            {!busy && state !== 'logoutFailed' && (
                <a className="text-center text-sm underline" href={KnownPages.Logout}>{t('SignOut')}</a>
            )}
        </AuthFrame>
    );
}

export default function Login({ googleEnabled, onSignedIn }: { googleEnabled: boolean; onSignedIn: () => void }) {
    const { t, locale } = useLocale('App', 'Auth');

    return (
        <AuthFrame>
            <div lang={locale}>
                <EmailCodeForm onVerified={onSignedIn}>
                    <h1 className="text-center text-2xl font-semibold tracking-tight">{t('Title')}</h1>
                    <div className="flex flex-col gap-3">
                        {googleEnabled && <GoogleSignIn locale={locale} onSignedIn={onSignedIn} />}
                        <PasskeyButton onSuccess={onSignedIn} />
                    </div>
                    <p className="text-sm leading-5 text-secondary-foreground">{t(googleEnabled ? 'GoogleHint' : 'GoogleDisabled')}</p>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        <span className="grow border-t" />{t('Or')}<span className="grow border-t" />
                    </div>
                </EmailCodeForm>
            </div>
            <label className="mx-auto flex items-center gap-1.5 text-sm text-secondary-foreground">
                <Globe className="size-4" aria-hidden />
                <select aria-label={t('Language')} className="cursor-pointer rounded bg-background py-1" value={locale}
                    onChange={event => {
                        UserSettingsProvider.set('locale', event.target.value);
                        window.location.reload();
                    }}>
                    <option lang="en" value="en">English</option>
                    <option lang="hr" value="hr">Hrvatski</option>
                </select>
            </label>
        </AuthFrame>
    );
}
