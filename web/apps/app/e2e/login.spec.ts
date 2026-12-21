import { generateKeyPairSync, sign } from 'node:crypto';
import { expect, test, type Page, type Route } from '@playwright/test';

const authOrigin = 'https://dfnoise.eu.auth0.com';
const hubOrigin = 'https://fixture.service.signalr.net';
const nextApi = { origin: 'https://api.signalco.dev', audience: 'https://next-api.signalco.io' };
const productionApi = { origin: 'https://api.signalco.io', audience: 'https://api.signalco.io' };
const negotiatePath = '/api/signalr/contacts/negotiate';
const dashboard = { id: 'test-space', alias: 'Test space', type: 2, contacts: [] };

// Use a disposable test identity and keep both the token exchange and the API offline.
function tokenResponse(authorization: URLSearchParams) {
    const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
    const now = Math.floor(Date.now() / 1000);
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
    const claims = {
        iss: authOrigin + '/',
        aud: authorization.get('client_id'),
        nonce: authorization.get('nonce'),
        sub: 'auth0|test-user',
        name: 'Test User',
        iat: now,
        exp: now + 3600
    };
    const body = encode({ alg: 'RS256', typ: 'JWT' }) + '.' + encode(claims);
    return {
        id_token: body + '.' + sign('sha256', Buffer.from(body), privateKey).toString('base64url'),
        access_token: 'offline-access-token',
        token_type: 'Bearer',
        expires_in: 3600
    };
}

async function beginLogin(page: Page, baseURL: string, api = nextApi, failFirstNegotiation = false) {
    const calls: URL[] = [];
    const errors: string[] = [];
    const headers = { 'Access-Control-Allow-Origin': baseURL, 'Access-Control-Allow-Credentials': 'true' };
    let tokenRequest: Route | undefined;
    let redirects = 0;
    let handshakes = 0;
    let connected = false;

    // Local and preview builds default to next. Exercise the app's developer override for production.
    if (api.origin === productionApi.origin) {
        await page.addInitScript(({ app, endpoint }) => {
            if (location.origin === app)
                localStorage.setItem('dev:apiEndpoint', JSON.stringify(endpoint));
        }, { app: baseURL, endpoint: productionApi.origin + '/api/' });
    }

    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
        if (message.type() === 'error' && /SignalR|negotiat|TokenFactory|real-time connection/i.test(message.text()))
            errors.push(message.text());
    });

    await page.routeWebSocket(/.*/, socket => {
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
    await page.context().route('**/*', route => {
        const request = route.request();
        const url = new URL(request.url());
        const { origin, pathname } = url;
        if (origin === baseURL)
            return route.continue();
        if (origin === authOrigin && pathname === '/authorize') {
            redirects++;
            return route.fulfill({ contentType: 'text/html', body: '<h1>Test login</h1>' });
        }
        if (origin === authOrigin && pathname === '/oauth/token') {
            // Leave initialization pending until the test explicitly completes it.
            tokenRequest = route;
            return;
        }
        if (origin === nextApi.origin || origin === productionApi.origin) {
            calls.push(url);
            if (request.headers().authorization !== 'Bearer offline-access-token')
                return route.fulfill({ headers, status: 401 });
            if (pathname === negotiatePath) {
                if (failFirstNegotiation && calls.filter(call => call.pathname === negotiatePath).length === 1)
                    return route.fulfill({ status: 502, headers });
                return route.fulfill({ headers, json: { url: hubOrigin + '/client/?hub=contacts', accessToken: 'offline-hub-token' } });
            }
            return route.fulfill({ headers, json: pathname === '/api/entities' ? [dashboard] : dashboard });
        }
        if (origin === hubOrigin && pathname === '/client/negotiate') {
            return route.fulfill({ headers, json: {
                connectionId: 'offline-connection',
                availableTransports: [{ transport: 'WebSockets', transferFormats: ['Text'] }]
            } });
        }
        return route.abort();
    });

    function expectNoConnection() {
        expect(redirects).toBe(1);
        expect(errors).toEqual([]);
        expect(calls).toEqual([]);
        expect(handshakes).toBe(0);
    }

    await page.goto('/spaces');
    await expect(page.getByRole('heading', { name: 'Test login' })).toBeVisible();
    expectNoConnection();
    const authorization = new URL(page.url()).searchParams;
    expect(authorization.get('redirect_uri')).toBe(baseURL + '/login-return');
    expect(authorization.getAll('audience')).toEqual([api.audience]);
    const callback = new URL('/login-return', baseURL);
    callback.searchParams.set('state', authorization.get('state')!);
    callback.searchParams.set('code', 'offline-code');
    await page.goto(callback.href);
    await expect.poll(() => Boolean(tokenRequest)).toBe(true);
    expectNoConnection();
    return {
        tokenRequest: tokenRequest!, authorization, headers, expectNoConnection, calls, errors,
        connected: () => connected, handshakes: () => handshakes
    };
}

test('a failed login callback stops without a reconnect or a redirect loop', async ({ page, baseURL }) => {
    const login = await beginLogin(page, baseURL!);
    await login.tokenRequest.fulfill({ headers: login.headers, status: 400, json: { error: 'invalid_grant' } });
    await expect(page.getByRole('alert').filter({ hasText: 'sign you in' })).toBeVisible();
    login.expectNoConnection();
});

test('a signed-in user without dashboards can start their first space', async ({ page, baseURL }) => {
    const login = await beginLogin(page, baseURL!);
    await page.route(nextApi.origin + '/api/entities?*', route => route.fulfill({ headers: login.headers, json: [] }));
    await login.tokenRequest.fulfill({ headers: login.headers, json: tokenResponse(login.authorization) });
    await expect(page.getByRole('button', { name: 'New Dashboard' })).toBeVisible();
    await expect.poll(login.connected).toBe(true);
    expect(login.errors).toEqual([]);
});

for (const { scenario, api, failFirstNegotiation = false } of [
    { scenario: 'only an authenticated session loads spaces and connects SignalR once on next', api: nextApi },
    { scenario: 'SignalR recovers from an initial 502 without another login', api: nextApi, failFirstNegotiation: true },
    { scenario: 'the production API override uses its own audience for spaces and SignalR', api: productionApi }
]) {
    test(scenario, async ({ page, baseURL }) => {
        const login = await beginLogin(page, baseURL!, api, failFirstNegotiation);
        await login.tokenRequest.fulfill({ headers: login.headers, json: tokenResponse(login.authorization) });
        await expect(page).toHaveURL(/\/spaces\?.*dashboard=test-space/);
        await expect.poll(login.connected).toBe(true);
        expect(new Set(login.calls.map(call => call.origin))).toEqual(new Set([api.origin]));
        expect(login.calls.map(call => call.pathname)).toContain('/api/entities');
        expect(login.calls.filter(call => call.pathname === negotiatePath)).toHaveLength(failFirstNegotiation ? 2 : 1);
        expect(login.handshakes()).toBe(1);
        expect(login.errors.filter(message => !failFirstNegotiation || !message.includes('502'))).toEqual([]);
    });
}
