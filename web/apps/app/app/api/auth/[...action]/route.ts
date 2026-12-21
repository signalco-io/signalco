import 'server-only';
import { after, type NextRequest, NextResponse } from 'next/server';
import { randomInt } from 'node:crypto';
import { AuthError, AzureStore, digest, limit, opaque } from '../../../../src/server/auth/store';
import { emailAccount, enableEmail, getAccount, normalizeEmail } from '../../../../src/server/auth/identity';
import {
    activeSession, challengeAge, consume, createCode, issueSession, recent, revoke,
    sessionAge, sessionResponse, startChallenge, type Session
} from '../../../../src/server/auth/session';
import { passkeyOptions, savePasskey, sendCode, usePasskey, verifyGoogle } from '../../../../src/server/auth/providers';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ action: string[] }> };
const sessionCookie = '__Host-signalco';
const cookie = { httpOnly: true, secure: true, sameSite: 'lax' as const, path: '/' };
const challengeCookie = (purpose: string) => '__Host-signalco-' + purpose;
const json = (body: object, status = 200) =>
    NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } });

function config(request: NextRequest) {
    const origin = process.env.SIGNALCO_AUTH_ISSUER;
    const connection = process.env.SIGNALCO_AUTH_STORAGE;
    const key = Buffer.from(process.env.SIGNALCO_AUTH_SIGNING_KEY ?? '', 'base64');
    if (!origin || !['https://app.signalco.dev', 'https://app.signalco.io'].includes(origin) ||
        !connection || key.length !== 32) throw new AuthError('unavailable', 503);
    // Preview aliases, other subdomains, and third-party forms cannot mint sessions.
    const source = request.headers.get('origin');
    const site = request.headers.get('sec-fetch-site');
    if (request.headers.get('host') !== new URL(origin).host ||
        ((request.method === 'POST' || source) && source !== origin) ||
        (site && site !== 'same-origin' && site !== 'none'))
        throw new AuthError('invalid_request', 403);
    return { origin, connection, key, googleId: process.env.SIGNALCO_GOOGLE_CLIENT_ID ?? '' };
}

async function parseBody(request: NextRequest) {
    if (request.headers.get('content-type')?.split(';')[0] !== 'application/json' ||
        Number(request.headers.get('content-length')) > 65536) throw new AuthError('invalid_request');
    const text = await request.text();
    if (text.length > 65536) throw new AuthError('invalid_request');
    let body;
    try { body = JSON.parse(text); } catch { throw new AuthError('invalid_request'); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new AuthError('invalid_request');
    return body as Record<string, unknown>;
}

async function dispatch(request: NextRequest, path: string) {
    const { origin, connection, key, googleId } = config(request);
    const store = new AzureStore(connection);
    const token = request.cookies.get(sessionCookie)?.value ?? '';
    const challenge = (purpose: string) => request.cookies.get(challengeCookie(purpose))?.value ?? '';
    const ok = () => json({ ok: true });
    const withChallenge = (purpose: string, value: string, body: object) => {
        const response = json(body);
        response.cookies.set(challengeCookie(purpose), value, { ...cookie, maxAge: challengeAge });
        return response;
    };
    const finish = async (sub: string, method: Session['method'], verifiedEmail?: string) => {
        await revoke(store, token);
        const session = await issueSession(store, sub, method, verifiedEmail);
        const response = ok();
        response.cookies.set(sessionCookie, session, { ...cookie, maxAge: sessionAge });
        for (const purpose of ['email', 'link', 'google', 'login', 'register'])
            response.cookies.set(challengeCookie(purpose), '', { ...cookie, maxAge: 0 });
        return response;
    };
    if (request.method === 'GET') {
        if (path !== 'session') throw new AuthError('invalid_request', 404);
        return json(await sessionResponse(store, await activeSession(store, token), origin, key, Boolean(googleId)));
    }

    const body = await parseBody(request);
    if (path === 'logout') {
        await revoke(store, token);
        const response = ok();
        for (const name of [sessionCookie, ...['email', 'link', 'google', 'login', 'register'].map(challengeCookie)])
            response.cookies.set(name, '', { ...cookie, maxAge: 0 });
        return response;
    }
    const ip = request.headers.get('x-real-ip') ?? 'unknown';
    const current = async () => recent(await activeSession(store, token));
    if (randomInt(20) === 0) after(() => store.prune().catch(() => console.warn('Auth cleanup failed')));

    if (path === 'email/start' || path === 'email/link/start') {
        const link = path === 'email/link/start';
        const email = normalizeEmail(body.email);
        if (link) {
            const session = await current();
            const { value } = await getAccount(store, session.sub);
            if (session.method !== 'google' || email !== value.email || value.emailEnabled)
                throw new AuthError('recent_sign_in_required', 403);
        }
        await limit(store, 'mail-ip:' + ip, 20);
        await limit(store, 'mail-address:' + email, 5);
        const c = await createCode(store, key, email, link ? digest(token) : undefined);
        await sendCode(email, c.code, link, origin);
        return withChallenge(link ? 'link' : 'email', c.token, { ok: true });
    }
    if (path === 'email/verify' || path === 'email/link/verify') {
        const link = path === 'email/link/verify';
        const purpose = link ? 'link' : 'email';
        const result = await consume(store, challenge(purpose), purpose, link ? digest(token) : undefined, { key, code: body.code });
        if (link) {
            const session = await current();
            if (session.method !== 'google') throw new AuthError('recent_sign_in_required', 403);
            await enableEmail(store, session.sub, result.email!);
            return ok();
        }
        return finish((await emailAccount(store, result.email!)).sub, 'email', result.email);
    }

    if (path === 'google/start' && googleId) {
        await limit(store, 'google:' + ip, 90);
        const nonce = opaque();
        const c = await startChallenge(store, { purpose: 'google', value: nonce });
        return withChallenge('google', c, { clientId: googleId, nonce });
    }
    if (path === 'google/verify' && googleId) {
        const c = await consume(store, challenge('google'), 'google');
        const user = await verifyGoogle(store, body.credential, googleId, c.value);
        return finish(user.sub, 'google');
    }

    if (path === 'passkey/register/options' || path === 'passkey/login/options') {
        const registration = path === 'passkey/register/options';
        await limit(store, 'passkey:' + ip, 60);
        const user = registration ? (await getAccount(store, (await current()).sub)).value : undefined;
        const options = await passkeyOptions(origin, user);
        const purpose = registration ? 'register' : 'login';
        const c = await startChallenge(store, { purpose, value: options.challenge, session: registration ? digest(token) : undefined });
        return withChallenge(purpose, c, options);
    }
    if (path === 'passkey/register/verify') {
        const session = await current();
        const c = await consume(store, challenge('register'), 'register', digest(token));
        await savePasskey(store, session.sub, origin, c.value, body);
        return ok();
    }
    if (path === 'passkey/login/verify') {
        const c = await consume(store, challenge('login'), 'login');
        const user = await usePasskey(store, origin, c.value, body);
        return finish(user.sub, 'passkey');
    }
    throw new AuthError('invalid_request', 404);
}

async function handler(request: NextRequest, context: Context) {
    try {
        return await dispatch(request, (await context.params).action.join('/'));
    } catch (error) {
        if (error instanceof AuthError) return json({ error: error.code }, error.status);
        // Provider errors can contain credentials and email addresses.
        console.error('Sign-in service unavailable', error instanceof Error ? error.name : 'unknown');
        return json({ error: 'unavailable' }, 503);
    }
}

export { handler as GET, handler as POST };
