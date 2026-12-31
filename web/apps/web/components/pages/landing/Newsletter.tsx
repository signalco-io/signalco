'use client';

import { useActionState, useId, useRef, useState } from 'react';
import { Typography } from '@signalco/ui-primitives/Typography';
import { Stack } from '@signalco/ui-primitives/Stack';
import { Row } from '@signalco/ui-primitives/Row';
import { Input } from '@signalco/ui-primitives/Input';
import { Button } from '@signalco/ui-primitives/Button';
import { GentleSlide } from '@signalco/ui/GentleSlide';
import { Fade } from '@signalco/ui/Fade';
import { Alert } from '@signalco/ui/Alert';
import HCaptcha from '@hcaptcha/react-hcaptcha';

function Newsletter() {
    const [email, setEmail] = useState('');
    const errorId = useId();
    const hcaptchaRef = useRef<HCaptcha>(null);
    const [result, subscribe, pending] = useActionState(async () => {
        const captcha = hcaptchaRef.current;
        try {
            const token = captcha?.isReady() && (await captcha.execute({ async: true })).response;
            if (!token)
                return { email, error: 'Could not verify your request. Please try again.' };

            const response = await fetch('https://api.signalco.io/api/website/newsletter-subscribe', {
                method: 'POST',
                body: JSON.stringify({ email }),
                headers: { 'HCAPTCHA-RESPONSE': token, 'Content-Type': 'application/json' }
            });
            if (response.ok)
                return { email };
        } catch {
            // The verification challenge or the subscription request failed.
        } finally {
            captcha?.resetCaptcha();
        }
        return { email, error: 'Could not subscribe to the newsletter. Please try again.' };
    }, null);
    const error = !pending && result?.email === email ? result.error : undefined;
    const subscribed = result != null && !result.error;

    const key = process.env.NEXT_PUBLIC_HCAPTCHA_SITE_KEY;
    if (!key)
        return null;

    return (
        <form action={subscribe} className="site-panel p-6 md:p-10">
            <HCaptcha ref={hcaptchaRef} size="invisible" sitekey={key} />
            <Stack spacing={4}>
                <h2 className="site-heading">{'What\'s new?'}</h2>
                <Stack spacing={1}>
                    <Typography>{'Get Signalco news and product updates by email.'}</Typography>
                    <GentleSlide collapsedWhenHidden appear={!subscribed} duration={200}>
                        {!subscribed && <Row spacing={1}>
                            <Input
                                aria-label="Email address"
                                aria-describedby={error ? errorId : undefined}
                                disabled={pending}
                                type="email"
                                name="email"
                                autoComplete="email"
                                placeholder="you@email.com"
                                required
                                className="w-full max-w-md"
                                value={email}
                                onChange={event => setEmail(event.target.value)} />
                            <Button loading={pending} type="submit" variant="solid">
                                {error ? 'Retry' : 'Subscribe'}
                            </Button>
                        </Row>}
                    </GentleSlide>
                    <span role="status" className="sr-only">{pending && 'Subscribing…'}</span>
                    <GentleSlide collapsedWhenHidden appear={!!error} direction="down" duration={200}>
                        {error && <Alert id={errorId} color="danger">{error}</Alert>}
                    </GentleSlide>
                    <Fade collapsedWhenHidden appear={subscribed}>
                        {subscribed && <Alert role="status" color="success">You are our new favorite subscriber</Alert>}
                    </Fade>
                </Stack>
            </Stack>
        </form>
    );
}

export default Newsletter;
