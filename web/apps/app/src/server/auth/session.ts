import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { SignJWT } from 'jose';
import { type Store, AuthError, digest, opaque } from './store';
import { getAccount } from './identity';

export type Session = { sub: string; created: number; expires: number; method: 'email' | 'google' | 'passkey'; linkedEmail?: string };
export type Challenge = {
    purpose: string;
    expires: number;
    value: string;
    email?: string;
    session?: string;
    attempts?: number;
};

export const sessionAge = 14 * 86400;
export const challengeAge = 600;
const sessionKey = (token: string) => 'session-' + digest(token);

export async function activeSession(store: Store, token: string) {
    if (!token) return;
    const record = await store.read<Session>(sessionKey(token));
    if (!record || record.value.expires <= Date.now()) return;
    const session = record.value;
    if (session.method === 'email' && session.sub.startsWith('google-oauth2|')) {
        const { value: account } = await getAccount(store, session.sub);
        if (!account.emailEnabled || session.linkedEmail !== digest(account.email)) return;
    }
    return session;
}

export async function revoke(store: Store, token: string) {
    if (!token) return;
    const record = await store.read<Session>(sessionKey(token));
    if (record) await store.remove(sessionKey(token), record.etag);
}

export async function issueSession(store: Store, sub: string, method: Session['method'], verifiedEmail?: string) {
    const token = opaque();
    const created = Date.now();
    const expires = created + sessionAge * 1000;
    const value: Session = { sub, created, expires, method };
    if (method === 'email' && sub.startsWith('google-oauth2|')) {
        if (!verifiedEmail) throw new AuthError('invalid_request');
        value.linkedEmail = digest(verifiedEmail);
    }
    await store.commit({ key: sessionKey(token), value, expires });
    return token;
}

export function recent(session?: Session) {
    if (!session) throw new AuthError('unauthorized', 401);
    if (Date.now() - session.created > challengeAge * 1000)
        throw new AuthError('recent_sign_in_required', 403);
    return session;
}

export async function sessionResponse(store: Store, session: Session | undefined, issuer: string, key: Uint8Array, googleEnabled: boolean) {
    if (!session) return { user: null, googleEnabled };
    const { value: { sub, name, email, picture, emailEnabled, credentials } } = await getAccount(store, session.sub);
    const now = Math.floor(Date.now() / 1000);
    const exp = Math.min(now + 300, Math.floor(session.expires / 1000));
    const audience = issuer === 'https://app.signalco.io' ? 'https://api.signalco.io' : 'https://api.signalco.dev';
    const accessToken = await new SignJWT({})
        .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
        .setIssuer(issuer).setAudience(audience).setSubject(sub)
        .setIssuedAt(now).setExpirationTime(exp).sign(key);
    return { user: { sub, name, email, picture }, emailEnabled, passkeyCount: credentials.length, googleEnabled, accessToken, expiresAt: exp * 1000 };
}

export async function startChallenge(store: Store, challenge: Omit<Challenge, 'expires'>) {
    const token = opaque();
    const expires = Date.now() + challengeAge * 1000;
    await store.commit({ key: 'challenge-' + digest(token), value: { ...challenge, expires }, expires });
    return token;
}

const codeDigest = (key: Uint8Array, email: string, token: string, code: string) =>
    createHmac('sha256', key).update(JSON.stringify(['login-code', email, token, code])).digest();

export async function createCode(store: Store, key: Uint8Array, email: string, session?: string) {
    const token = opaque();
    const code = randomInt(100000000).toString().padStart(8, '0');
    const expires = Date.now() + challengeAge * 1000;
    const value: Challenge = {
        purpose: session ? 'link' : 'email', email, session, expires, attempts: 0,
        value: codeDigest(key, email, token, code).toString('base64url')
    };
    await store.commit({ key: 'challenge-' + digest(token), value, expires });
    return { token, code };
}

// A challenge lives in one browser and is valid for one operation. An ETag
// precondition makes one racing request the sole winner, including failed guesses.
export async function consume(store: Store, token: string, purpose: string, session?: string,
    verification?: { key: Uint8Array; code: unknown }) {
    if (!token) throw new AuthError('expired');
    const key = 'challenge-' + digest(token);
    const row = await store.read<Challenge>(key);
    if (!row || row.value.purpose !== purpose || row.value.session !== session || row.value.expires <= Date.now())
        throw new AuthError('expired');
    const { value, etag } = row;
    if (purpose === 'email' || purpose === 'link') {
        if (!verification || !value.email) throw new AuthError('invalid_code');
        const code = verification.code;
        const passed = typeof code === 'string' && /^\d{8}$/.test(code)
            && timingSafeEqual(codeDigest(verification.key, value.email, token, code), Buffer.from(value.value, 'base64url'));
        if (!passed) {
            const attempts = (value.attempts ?? 0) + 1;
            if (attempts >= 5) await store.remove(key, etag);
            else await store.commit({ key, etag, expires: value.expires, value: { ...value, attempts } });
            throw new AuthError('invalid_code');
        }
    }
    await store.remove(key, etag);
    return value;
}
