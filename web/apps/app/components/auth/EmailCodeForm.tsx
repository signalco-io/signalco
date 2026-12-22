'use client';

import { useId, useRef, useState, type ReactNode } from 'react';
import { Button } from '@signalco/ui-primitives/Button';
import { ArrowLeft, ArrowRight, Mail, MailCheck } from '@signalco/ui-icons';
import useLocale from '../../src/hooks/useLocale';
import { authPost, AuthError } from '../../src/services/authSession';

const fieldClass = 'w-full rounded-lg border border-input bg-background px-3 py-2.5 text-base shadow-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20';

type EmailCodeFormProps = {
    children?: ReactNode;
    linkEmail?: string;
    onVerified: () => void | Promise<void>;
};

export function EmailCodeForm({ children, linkEmail, onVerified }: EmailCodeFormProps) {
    const { t } = useLocale('App', 'Auth');
    const id = useId();
    const [email, setEmail] = useState(linkEmail ?? '');
    const [sent, setSent] = useState(false);
    const [pending, setPending] = useState<'send' | 'verify'>();
    const [error, setError] = useState<string>();
    const code = useRef<HTMLInputElement>(null);
    const path = linkEmail ? 'email/link/' : 'email/';

    async function submit(action: 'send' | 'verify') {
        if (pending)
            return;
        setPending(action);
        setError(undefined);
        try {
            if (action === 'send') {
                await authPost(path + 'start', { email: email.trim() });
                setSent(true);
                if (code.current) {
                    code.current.value = '';
                    code.current.focus();
                }
            } else {
                await authPost(path + 'verify', { code: code.current?.value });
                await onVerified();
            }
        } catch (reason) {
            const key = reason instanceof AuthError ? reason.code : '';
            setError(['invalid_code', 'rate_limited', 'expired', 'recent_sign_in_required', 'conflict'].includes(key)
                ? key : 'unavailable');
            code.current?.select();
        } finally {
            setPending(undefined);
        }
    }

    return (
        <form className="flex flex-col gap-4" onSubmit={event => {
            event.preventDefault();
            void submit(sent ? 'verify' : 'send');
        }}>
            {sent ? (
                <>
                    <div className="space-y-2" role="status">
                        <MailCheck aria-hidden className="size-6" />
                        <h2 className="text-xl font-semibold">{t('CheckEmail')}</h2>
                        <p className="break-words text-sm text-secondary-foreground">{t('CodeSent', { email: email.trim() })}</p>
                    </div>
                    <div className="space-y-1.5">
                        <label htmlFor={id} className="text-sm font-medium">{t('Code')}</label>
                        <input key="code" ref={code} id={id} required type="text" inputMode="numeric"
                            className={fieldClass + ' text-center font-mono text-lg tracking-[0.3em]'}
                            pattern="[0-9]{8}" autoComplete="one-time-code" maxLength={8} autoFocus
                            aria-invalid={error === 'invalid_code'} aria-describedby={error ? id + '-error' : undefined} />
                    </div>
                </>
            ) : (
                <>
                    {children}
                    {linkEmail ? (
                        <p className="break-words text-sm text-secondary-foreground">{t('LinkHint', { email: linkEmail })}</p>
                    ) : (
                        <div className="space-y-1.5">
                            <label htmlFor={id} className="text-sm font-medium">{t('Email')}</label>
                            <input key="email" id={id} required type="email" name="email" autoComplete="email"
                                className={fieldClass} placeholder="you@example.com" value={email}
                                readOnly={!!pending} onChange={event => setEmail(event.target.value)} />
                        </div>
                    )}
                </>
            )}
            {error && <p role="alert" id={id + '-error'} className="text-sm text-red-700 dark:text-red-300">{t(error)}</p>}
            <Button type="submit" variant="solid" size="lg" loading={!!pending}
                endDecorator={sent ? <ArrowRight aria-hidden className="size-4" /> : <Mail aria-hidden className="size-4" />}>
                {sent ? t(linkEmail ? 'ConfirmLink' : 'SignIn') : t(linkEmail ? 'EnableEmail' : 'SendCode')}
            </Button>
            {sent && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <Button type="button" variant="link" disabled={!!pending}
                        startDecorator={<ArrowLeft aria-hidden className="size-4" />}
                        onClick={() => { setSent(false); setError(undefined); }}>
                        {t(linkEmail ? 'Cancel' : 'ChangeEmail')}
                    </Button>
                    <Button type="button" variant="link" disabled={!!pending} onClick={() => void submit('send')}>
                        {t('Resend')}
                    </Button>
                </div>
            )}
        </form>
    );
}
