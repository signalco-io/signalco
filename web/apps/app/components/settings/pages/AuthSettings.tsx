import { Stack } from '@signalco/ui-primitives/Stack';
import useLocale from '../../../src/hooks/useLocale';
import { useSession } from '../../../src/hooks/useCurrentUser';
import { KnownPages } from '../../../src/knownPages';
import { EmailCodeForm } from '../../auth/EmailCodeForm';
import { PasskeyButton } from '../../auth/PasskeyButton';
import { CreateAuthPatButton } from '../components/CreateAuthPatButton';
import { AuthPatsTable } from '../components/AuthPatsTable';

export function AuthSettings() {
    const { t } = useLocale('App', 'Auth');
    const { user, emailEnabled, passkeyCount, refresh } = useSession();
    return (
        <Stack spacing={2}>
            <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="min-w-0 break-words font-medium">{user.email}</span>
                <a className="text-sm underline" href={KnownPages.Logout}>{t('SignOut')}</a>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
                <section className="space-y-3 rounded-xl border p-4">
                    <h2 className="font-semibold">{t('Passkeys')}</h2>
                    <p className="text-sm text-secondary-foreground">{t('PasskeyHint')}</p>
                    <p className="text-sm">{t('PasskeyCount', { count: passkeyCount })}</p>
                    <PasskeyButton register onSuccess={refresh} />
                </section>
                <section className="min-w-0 space-y-3 rounded-xl border p-4">
                    <h2 className="font-semibold">{t('EmailLogin')}</h2>
                    {emailEnabled
                        ? <p className="text-sm" role="status">{t('EmailEnabled')}</p>
                        : <EmailCodeForm linkEmail={user.email} onVerified={refresh} />}
                </section>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-semibold">{t('PersonalTokens')}</h2>
                <CreateAuthPatButton />
            </div>
            <AuthPatsTable />
        </Stack>
    );
}
