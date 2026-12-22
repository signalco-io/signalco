import { expect, test, type Page, type Route } from '@playwright/test';

const apiOrigin = 'https://api.signalco.dev';
const hubOrigin = 'https://fixture.service.signalr.net';
const negotiatePath = '/api/signalr/contacts/negotiate';
const dashboard = { id: 'test-space', alias: 'Test space', type: 2, contacts: [] };
const user = { sub: 'test-user', email: 'user@example.test', name: 'Test User' };
const code = '01234567';
const challenge = Buffer.from('local-only-browser-test-challenge').toString('base64url');

const googleScript = `
    window.google = { accounts: { id: {
        initialize(config) {
            if (config.client_id !== 'fixture-client' || config.nonce !== 'fixture-nonce')
                throw new Error('Incorrect Google configuration');
            this.callback = config.callback;
        },
        renderButton(target) {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = 'Continue with Google';
            button.onclick = () => this.callback({ credential: 'fixture-google' });
            target.appendChild(button);
        }
    } } };
`;

async function beginLogin(page: Page, baseURL: string, {
    failFirstNegotiation = false, googleEnabled = false, path = '/spaces', space = dashboard
} = {}) {
    const calls: string[] = [];
    const authCalls: string[] = [];
    const errors: string[] = [];
    const headers = { 'Access-Control-Allow-Origin': baseURL, 'Access-Control-Allow-Credentials': 'true' };
    let pendingSession: Route | undefined;
    let signedIn = false;
    let activeUser = user;
    let emailEnabled = false;
    let passkeyId: string | undefined;
    let handshakes = 0;
    let connected = false;

    // Legacy storage must never determine the destination or the credential.
    await page.addInitScript(() => {
        localStorage.setItem('dev:apiEndpoint', JSON.stringify('https://api.signalco.io/api/'));
        localStorage.setItem('accessToken', JSON.stringify('stale-token'));
    });
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
        if (message.type() === 'error' && /SignalR|negotiat|TokenFactory|real-time connection/i.test(message.text()))
            errors.push(message.text());
    });
    await page.routeWebSocket(/.*/, socket => {
        const url = new URL(socket.url());
        if (url.hostname !== new URL(hubOrigin).hostname || url.searchParams.get('access_token') !== 'offline-hub-token')
            errors.push('Unexpected WebSocket destination or credential');
        socket.onMessage(message => {
            // SignalR frames end in the ASCII record separator. The first ping follows a successful handshake.
            const frame = JSON.parse(message.toString().slice(0, -1)) as { protocol?: string; type?: number };
            if (frame.protocol === 'json') {
                handshakes++;
                socket.send('{}\x1e');
            } else if (frame.type === 6) {
                connected = true;
            }
        });
    });

    async function auth(route: Route, action: string) {
        const request = route.request();
        authCalls.push(action);
        const ok = () => route.fulfill({ json: { ok: true } });
        const invalid = (error: string) => route.fulfill({ status: 400, json: { error } });
        if (action === 'session' && request.method() === 'GET') {
            if (!pendingSession) {
                pendingSession = route;
                return;
            }
            return route.fulfill({ json: signedIn ? {
                user: activeUser, googleEnabled, emailEnabled, passkeyCount: passkeyId ? 1 : 0,
                accessToken: 'offline-access-token', expiresAt: Date.now() + 600_000
            } : { user: null, googleEnabled } });
        }
        if (request.method() !== 'POST' || !request.headers()['content-type']?.includes('application/json'))
            return invalid('invalid_request');
        const body = request.postDataJSON();
        switch (action) {
            case 'email/start':
            case 'email/link/start':
                return body.email === user.email ? ok() : invalid('invalid_request');
            case 'email/verify':
            case 'email/link/verify':
                if (body.code !== code)
                    return invalid('invalid_code');
                signedIn = emailEnabled = true;
                return ok();
            case 'google/start':
                return route.fulfill({ json: { clientId: 'fixture-client', nonce: 'fixture-nonce' } });
            case 'google/verify':
                if (body.credential !== 'fixture-google')
                    return invalid('invalid_credential');
                signedIn = true;
                return ok();
            case 'passkey/register/options':
                return route.fulfill({ json: {
                    rp: { id: 'localhost', name: 'Signalco' },
                    user: { id: Buffer.from(user.sub).toString('base64url'), name: user.email, displayName: user.name },
                    challenge, pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
                    authenticatorSelection: { residentKey: 'required', userVerification: 'required' }
                } });
            case 'passkey/register/verify':
                if (!signedIn || !body.id || !body.response?.attestationObject)
                    return invalid('invalid_credential');
                passkeyId = body.id;
                return ok();
            case 'passkey/login/options':
                return route.fulfill({ json: { challenge, rpId: 'localhost', userVerification: 'required' } });
            case 'passkey/login/verify':
                if (!passkeyId || body.id !== passkeyId || !body.response?.signature)
                    return invalid('invalid_credential');
                signedIn = true;
                return ok();
            case 'logout':
                signedIn = false;
                return ok();
            default:
                errors.push('Unexpected auth request: ' + action);
                return invalid('invalid_request');
        }
    }

    await page.context().route('**/*', route => {
        const request = route.request();
        const { origin, pathname } = new URL(request.url());
        if (origin === baseURL && pathname.startsWith('/api/auth/'))
            return auth(route, pathname.slice('/api/auth/'.length));
        if (origin === baseURL)
            return route.continue();
        if (googleEnabled && origin === 'https://accounts.google.com' && pathname === '/gsi/client')
            return route.fulfill({ contentType: 'application/javascript', body: googleScript });
        if (origin === apiOrigin) {
            calls.push(pathname);
            if (!signedIn || request.headers().authorization !== 'Bearer offline-access-token') {
                errors.push('Missing authenticated session');
                return route.fulfill({ headers, status: 401 });
            }
            if (pathname === negotiatePath) {
                if (failFirstNegotiation && calls.filter(call => call === negotiatePath).length === 1)
                    return route.fulfill({ status: 502, headers });
                return route.fulfill({ headers, json: { url: hubOrigin + '/client/?hub=contacts', accessToken: 'offline-hub-token' } });
            }
            if (pathname === '/api/auth/pats' && request.method() === 'POST') {
                const data = request.postDataJSON();
                if (data.alias !== 'Station' || !data.expire?.endsWith('Z') || Date.parse(data.expire) <= Date.now())
                    return route.fulfill({ status: 400, headers, json: {} });
                return route.fulfill({ headers, json: { pat: 'local-test-value' } });
            }
            if (pathname === '/api/auth/pats')
                return route.fulfill({ headers, json: [] });
            return route.fulfill({ headers, json: pathname === '/api/entities' ? [space] : space });
        }
        if (origin === hubOrigin && pathname === '/client/negotiate') {
            if (request.headers().authorization !== 'Bearer offline-hub-token')
                errors.push('Unexpected hub credential');
            return route.fulfill({ headers, json: {
                connectionId: 'offline-connection',
                availableTransports: [{ transport: 'WebSockets', transferFormats: ['Text'] }]
            } });
        }
        if (request.headers().authorization || origin === 'https://api.signalco.io' || origin === 'https://accounts.google.com')
            errors.push('Unexpected external request to ' + origin);
        return route.abort();
    });

    function expectNoConnection() {
        expect(errors).toEqual([]);
        expect(calls).toEqual([]);
        expect(handshakes).toBe(0);
    }

    await page.goto(path);
    await expect.poll(() => Boolean(pendingSession)).toBe(true);
    expectNoConnection();
    await pendingSession!.fulfill({ json: { user: null, googleEnabled } });
    await expect(page.getByRole('heading', { name: 'Sign in to Signalco' })).toBeVisible();
    expectNoConnection();
    return {
        expectNoConnection, calls, authCalls, errors,
        connected: () => connected, handshakes: () => handshakes,
        switchAccount: () => { activeUser = { ...user, sub: 'different-user' }; }
    };
}

async function submitEmail(page: Page, value: string) {
    await page.getByLabel('Email address').fill(user.email);
    await page.getByRole('button', { name: 'Send code', exact: true }).click();
    await page.getByLabel('Verification code').fill(value);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

test('invalid codes keep the dashboard and SignalR disconnected', async ({ page, baseURL }) => {
    const login = await beginLogin(page, baseURL!);
    await submitEmail(page, '11111111');
    await expect(page.getByRole('alert').filter({ hasText: 'That code' })).toBeVisible();
    expect(login.authCalls).toEqual(['session', 'email/start', 'email/verify']);
    login.expectNoConnection();
});

test('a failed dashboard rename preserves the draft and retries once', async ({ page, baseURL, isMobile }) => {
    const space = { ...dashboard };
    const login = await beginLogin(page, baseURL!, { path: '/spaces?dashboard=test-space&settings=true', space });
    const writes: Route[] = [];
    const headers = { 'Access-Control-Allow-Origin': baseURL! };
    await page.route(apiOrigin + '/api/entity', route => { writes.push(route); });
    await submitEmail(page, code);
    if (isMobile) {
        await page.evaluate(() => {
            localStorage.setItem('locale', JSON.stringify('hr'));
            window.dispatchEvent(new StorageEvent('storage', { key: 'locale' }));
        });
    }

    const dialog = page.getByRole('dialog');
    const field = dialog.getByRole('textbox', { name: isMobile ? 'Naziv' : 'Name' });
    const save = dialog.getByRole('button', { name: isMobile ? 'Spremi promjene' : 'Save changes' });
    const saving = dialog.getByRole('status');
    const error = dialog.getByRole('alert');
    const draft = 'Weekend';
    await expect(field).toHaveValue(space.alias);
    await field.fill(draft);
    await field.press('Enter');
    await expect.poll(() => writes.length).toBe(1);
    await expect(saving).toHaveText(isMobile ? 'Spremanje promjena…' : 'Saving changes…');
    await expect(field).not.toBeEditable();
    await expect(save).toBeDisabled();
    await expect(dialog.getByRole('button', { name: isMobile ? 'Otkaži' : 'Cancel' })).toBeDisabled();
    await field.press('Escape');
    await dialog.locator('form').evaluate((form: HTMLFormElement) => form.requestSubmit());
    await writes[0]!.fulfill({ headers, status: 503 });
    await expect(error).toBeVisible();
    await expect(field).toHaveAccessibleDescription(isMobile
        ? 'Spremanje postavki nadzorne ploče nije uspjelo.'
        : 'Could not save dashboard settings.');
    await expect(field).toBeEditable();
    await expect(field).toHaveValue(draft);

    await dialog.getByRole('button', { name: isMobile ? 'Pokušaj ponovno' : 'Try again' }).click();
    await expect.poll(() => writes.length).toBe(2);
    await expect(saving).toBeVisible();
    await expect(error).toBeHidden();
    await expect(field).toHaveAccessibleDescription('');
    await expect(field).not.toBeEditable();
    space.alias = draft;
    await writes[1]!.fulfill({ headers, json: { id: space.id } });
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('button', { name: draft })).toBeVisible();
    const payload = { id: space.id, type: space.type, alias: draft };
    expect(writes.map(route => route.request().postDataJSON())).toEqual([payload, payload]);
    expect(login.errors).toEqual([]);
});

test('a session changed in another tab stops the previous dashboard', async ({ page, baseURL }) => {
    const login = await beginLogin(page, baseURL!);
    await submitEmail(page, code);
    await expect.poll(login.connected).toBe(true);
    await expect(page.getByRole('button', { name: 'User profile' })).toBeVisible();
    login.switchAccount();
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await expect(page.getByRole('alert').filter({ hasText: 'Your account changed' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'User profile' })).toHaveCount(0);
    expect(login.handshakes()).toBe(1);
    expect(login.errors).toEqual([]);
});

for (const failFirstNegotiation of [false, true]) {
    const scenario = failFirstNegotiation
        ? 'SignalR recovers from an initial 502 without another login'
        : 'only a verified email session loads spaces and connects SignalR once';
    test(scenario, async ({ page, baseURL }) => {
        const login = await beginLogin(page, baseURL!, { failFirstNegotiation });
        await submitEmail(page, code);
        await expect(page).toHaveURL(/\/spaces\?.*dashboard=test-space/);
        await expect.poll(login.connected).toBe(true);
        expect(login.calls).toContain('/api/entities');
        expect(login.calls.filter(path => path === negotiatePath)).toHaveLength(failFirstNegotiation ? 2 : 1);
        expect(login.authCalls.filter(action => action === 'email/verify')).toHaveLength(1);
        expect(login.handshakes()).toBe(1);
        expect(login.errors.filter(message => !failFirstNegotiation || !message.includes('502'))).toEqual([]);
    });
}

test('Google sign-in requires explicit email verification to enable email access', async ({ page, baseURL }) => {
    const login = await beginLogin(page, baseURL!, { googleEnabled: true, path: '/settings?category=auth' });
    await page.getByRole('button', { name: 'Continue with Google' }).click();
    await page.getByRole('button', { name: 'Enable email sign-in' }).click();
    await page.getByLabel('Verification code').fill(code);
    await page.getByRole('button', { name: 'Confirm email' }).click();
    await expect(page.getByText('You can sign in to this account', { exact: false })).toBeVisible();
    expect(login.authCalls.filter(action => action !== 'session')).toEqual([
        'google/start', 'google/verify', 'email/link/start', 'email/link/verify'
    ]);
    expect(login.errors).toEqual([]);
});

test('enroll a passkey, sign out, then sign back in with the same authenticator', async ({ page, baseURL }) => {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('WebAuthn.enable');
    await cdp.send('WebAuthn.addVirtualAuthenticator', { options: {
        protocol: 'ctap2', transport: 'internal', hasResidentKey: true,
        hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true
    } });
    const login = await beginLogin(page, baseURL!, { path: '/settings?category=auth' });
    await submitEmail(page, code);
    await page.getByRole('button', { name: 'Add a passkey' }).click();
    await expect(page.getByText('Passkey added.')).toBeVisible();
    await page.getByRole('link', { name: 'Sign out', exact: true }).click();
    await page.getByRole('button', { name: 'Sign in with a passkey' }).click();
    await expect(page).toHaveURL(/\/spaces\?.*dashboard=test-space/);
    expect(login.authCalls.filter(action => action !== 'session')).toEqual([
        'email/start', 'email/verify', 'passkey/register/options', 'passkey/register/verify',
        'logout', 'passkey/login/options', 'passkey/login/verify'
    ]);
    expect(login.errors).toEqual([]);
});

test('Station recovery tokens need a future expiry and are shown only once', async ({ page, baseURL }) => {
    const login = await beginLogin(page, baseURL!, { path: '/settings?category=auth' });
    await submitEmail(page, code);
    const open = page.getByRole('button', { name: 'New PAT' });
    await open.click();
    await page.getByLabel('Alias', { exact: true }).fill('Station');
    const expiry = page.getByLabel('Expires (local time)');
    await expiry.fill('2001-01-01T10:00');
    await page.getByRole('button', { name: 'Create token' }).click();
    await expect(page.getByText('Choose a future expiry.')).toBeVisible();
    await expiry.fill('2099-01-01T10:00');
    await page.getByRole('button', { name: 'Create token' }).click();
    await expect(page.getByText(/Copy the token now/)).toBeVisible();
    await page.keyboard.press('Escape');
    await open.click();
    await expect(page.getByText(/Copy the token now/)).toHaveCount(0);
    expect(login.errors).toEqual([]);
});
