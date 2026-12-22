'use client';

import { useState } from 'react';
import { Password } from '@signalco/ui-icons';
import { Button } from '@signalco/ui-primitives/Button';
import {
    browserSupportsWebAuthn, startAuthentication, startRegistration,
    type PublicKeyCredentialCreationOptionsJSON, type PublicKeyCredentialRequestOptionsJSON
} from '@simplewebauthn/browser';
import useLocale from '../../src/hooks/useLocale';
import { AuthError, authPost } from '../../src/services/authSession';

export function PasskeyButton({ register = false, onSuccess }: {
    register?: boolean;
    onSuccess: () => void | Promise<void>;
}) {
    const { t } = useLocale('App', 'Auth');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string>();
    const [added, setAdded] = useState(false);

    async function run() {
        if (busy)
            return;
        setAdded(false);
        if (!browserSupportsWebAuthn())
            return setError('Unsupported');
        setBusy(true);
        setError(undefined);
        try {
            if (register) {
                const optionsJSON = await authPost<PublicKeyCredentialCreationOptionsJSON>('passkey/register/options');
                const response = await startRegistration({ optionsJSON });
                await authPost('passkey/register/verify', response);
            } else {
                const optionsJSON = await authPost<PublicKeyCredentialRequestOptionsJSON>('passkey/login/options');
                const response = await startAuthentication({ optionsJSON });
                await authPost('passkey/login/verify', response);
            }
            await onSuccess();
            setAdded(register);
        } catch (reason) {
            if (reason instanceof AuthError && ['recent_sign_in_required', 'rate_limited', 'conflict'].includes(reason.code))
                setError(reason.code);
            else if (reason instanceof Error && reason.name === 'NotAllowedError')
                setError('PasskeyCancelled');
            else
                setError('PasskeyFailed');
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="space-y-2">
            <Button variant="outlined" size="lg" type="button" fullWidth className="cursor-pointer rounded-lg"
                startDecorator={<Password className="size-4" aria-hidden />} loading={busy} onClick={() => void run()}>
                {t(register ? 'AddPasskey' : 'UsePasskey')}
            </Button>
            {error && <p className="text-sm text-red-700 dark:text-red-300" role="alert">{t(error)}</p>}
            {added && <p className="text-sm" role="status">{t('PasskeyAdded')}</p>}
        </div>
    );
}
