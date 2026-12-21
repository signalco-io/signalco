import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { generateKeyPair, jwtVerify, type JWTVerifyGetKey, SignJWT } from 'jose';
import {
    emailAccount, enableEmail, getAccount, googleAccount, normalizeEmail, userKey
} from '../src/server/auth/identity';
import { passkeyOptions, savePasskey, usePasskey, verifyGoogle } from '../src/server/auth/providers';
import {
    activeSession, challengeAge, consume, createCode, issueSession, recent, revoke,
    sessionAge, sessionResponse, startChallenge
} from '../src/server/auth/session';
import { AuthError, type Change, digest, limit, type RecordValue, type Store } from '../src/server/auth/store';

// Each read is a snapshot. All transaction preconditions must pass before any row changes.
class MemoryStore implements Store {
    readonly rows = new Map<string, RecordValue<unknown>>();
    private version = 0;

    async read<T>(key: string) {
        return structuredClone(this.rows.get(key)) as RecordValue<T> | undefined;
    }

    async commit(...changes: Change[]) {
        for (const { key, etag } of changes) {
            if (this.rows.get(key)?.etag !== etag) throw new AuthError('conflict', 409);
        }
        for (const { key, value } of changes) {
            this.rows.set(key, { value: structuredClone(value), etag: String(++this.version) });
        }
    }

    async remove(key: string, etag: string) {
        if (this.rows.get(key)?.etag !== etag) throw new AuthError('expired');
        this.rows.delete(key);
    }
}

const email = 'person@example.test';
const origin = 'https://app.signalco.dev';
const key = randomBytes(32);
const now = Date.UTC(2030, 0, 1);
const expired = { code: 'expired', status: 400 };
const invalidCode = { code: 'invalid_code', status: 400 };
const invalidCredential = { code: 'invalid_credential', status: 400 };

test('session cookies are opaque, revocable and expire after 14 days', async t => {
    t.mock.timers.enable({ apis: ['Date'], now });
    const store = new MemoryStore();
    const { sub } = await emailAccount(store, email);
    const token = await issueSession(store, sub, 'email');
    const session = await activeSession(store, token);
    assert.ok(session);
    assert.equal(sessionAge, 14 * 86400);
    assert.deepEqual(session, { sub, created: now, expires: now + sessionAge * 1000, method: 'email' });
    assert.equal(JSON.stringify([...store.rows]).includes(token), false);
    assert.equal(await activeSession(store, token + 'x'), undefined);
    assert.equal(recent(session), session);
    assert.throws(() => recent(), { code: 'unauthorized', status: 401 });

    const other = await issueSession(store, sub, 'passkey');
    await revoke(store, token);
    await revoke(store, token);
    assert.equal(await activeSession(store, token), undefined);
    assert.deepEqual(await sessionResponse(store, undefined, origin, key, true), { user: null, googleEnabled: true });
    assert.equal(challengeAge, 600);
    t.mock.timers.setTime(now + challengeAge * 1000 + 1);
    assert.throws(() => recent(session), { code: 'recent_sign_in_required', status: 403 });
    assert.equal((await activeSession(store, other))?.method, 'passkey');
    t.mock.timers.setTime(session.expires);
    assert.equal(await activeSession(store, other), undefined);
});

for (const domain of ['signalco.dev', 'signalco.io']) {
    test(`API token for ${domain} lasts at most five minutes and never outlives the session`, async t => {
        t.mock.timers.enable({ apis: ['Date'], now });
        const store = new MemoryStore();
        const issuer = 'https://app.' + domain;
        const audience = 'https://api.' + domain;
        const { sub } = await googleAccount(store, '12345', email);
        const session = await activeSession(store, await issueSession(store, sub, 'google'));
        assert.ok(session);
        const result = await sessionResponse(store, session, issuer, key, true);
        assert.ok(result.accessToken);
        const { payload } = await jwtVerify(result.accessToken, key, { algorithms: ['HS256'], issuer, audience });
        assert.equal(payload.sub, 'google-oauth2|12345');
        assert.equal(payload.iat, now / 1000);
        assert.equal(payload.exp, now / 1000 + 300);
        assert.equal(result.expiresAt, now + 300000);
        await assert.rejects(jwtVerify(result.accessToken, randomBytes(32)));
        await assert.rejects(jwtVerify(result.accessToken, key, { audience: audience + '/' }));
        const [header, , signature] = result.accessToken.split('.');
        const fake = Buffer.from(JSON.stringify({ ...payload, sub: 'other' })).toString('base64url');
        await assert.rejects(jwtVerify([header, fake, signature].join('.'), key));

        t.mock.timers.setTime(session.expires - 15000);
        await assert.rejects(jwtVerify(result.accessToken, key), { code: 'ERR_JWT_EXPIRED' });
        const last = await sessionResponse(store, session, issuer, key, true);
        assert.ok(last.accessToken);
        assert.equal((await jwtVerify(last.accessToken, key)).payload.exp, session.expires / 1000);
    });
}

test('email codes are not stored in plaintext and cannot be replayed or used after expiry', async t => {
    t.mock.timers.enable({ apis: ['Date'], now });
    const store = new MemoryStore();
    const { token, code } = await createCode(store, key, email);
    assert.match(code, /^\d{8}$/);
    const row = await store.read<{ value: string }>('challenge-' + digest(token));
    assert.ok(row);
    assert.notEqual(row.value.value, code);
    const verify = () => consume(store, token, 'email', undefined, { key, code });
    await assert.rejects(consume(store, token, 'email', undefined, { key: randomBytes(32), code }), invalidCode);
    assert.equal((await verify()).email, email);
    await assert.rejects(verify(), expired);

    const next = await createCode(store, key, email);
    t.mock.timers.setTime(now + challengeAge * 1000);
    await assert.rejects(consume(store, next.token, 'email', undefined, { key, code: next.code }), expired);
});

test('five incorrect guesses exhaust the challenge, including malformed input', async () => {
    const store = new MemoryStore();
    const { token, code } = await createCode(store, key, email);
    const verify = (guess: unknown) => consume(store, token, 'email', undefined, { key, code: guess });
    const wrong = code === '00000000' ? '00000001' : '00000000';
    for (const guess of [null, 12345678, '123', wrong, wrong])
        await assert.rejects(verify(guess), invalidCode);
    await assert.rejects(verify(code), expired);
});

test('only the originating Google session can use its one-time email link challenge', async () => {
    const store = new MemoryStore();
    const google = await googleAccount(store, '56789', email);
    const session = digest(await issueSession(store, google.sub, 'google'));
    const other = digest(await issueSession(store, google.sub, 'google'));
    const { token, code } = await createCode(store, key, email, session);
    await assert.rejects(consume(store, token, 'email', undefined, { key, code }), expired);
    await assert.rejects(consume(store, token, 'link', other, { key, code }), expired);
    const verified = await consume(store, token, 'link', session, { key, code });
    await assert.rejects(consume(store, token, 'link', session, { key, code }), expired);
    assert.ok(verified.email);
    await assert.rejects(enableEmail(store, google.sub, 'other@example.test'), { code: 'invalid_request' });
    await enableEmail(store, google.sub, verified.email);
    assert.equal((await emailAccount(store, email)).sub, google.sub);
});

test('email verification alone cannot claim a legacy Google subject or replace a binding', async () => {
    const store = new MemoryStore();
    const google = await googleAccount(store, '12345', email);
    const independent = await emailAccount(store, normalizeEmail(' Person@Example.Test '));
    assert.match(independent.sub, /^email\|/);
    assert.notEqual(independent.sub, google.sub);
    assert.equal((await googleAccount(store, '12345', email)).sub, 'google-oauth2|12345');
    await assert.rejects(enableEmail(store, google.sub, email), { code: 'conflict', status: 409 });
    assert.equal((await getAccount(store, google.sub)).value.emailEnabled, false);
    assert.equal((await emailAccount(store, email)).sub, independent.sub);
});

test('renamed Google accounts keep their identity and stop accepting the old inbox', async () => {
    const store = new MemoryStore();
    const google = await googleAccount(store, '98765', email);
    await enableEmail(store, google.sub, email);
    const token = await issueSession(store, google.sub, 'email', email);
    assert.ok(await activeSession(store, token));
    const changed = await googleAccount(store, '98765', 'new@example.test');
    assert.equal(changed.sub, google.sub);
    assert.equal(changed.handle, google.handle);
    assert.equal(changed.emailEnabled, false);
    assert.equal(await activeSession(store, token), undefined);
    assert.notEqual((await emailAccount(store, email)).sub, google.sub);
    await assert.rejects(enableEmail(store, google.sub, email), { code: 'invalid_request' });
    await enableEmail(store, google.sub, changed.email);
    assert.equal((await emailAccount(store, changed.email)).sub, google.sub);
    assert.equal(await activeSession(store, token), undefined);
});

test('concurrent OTP redemption and email creation each have one winner', async () => {
    const store = new MemoryStore();
    const { token, code } = await createCode(store, key, email);
    const verify = () => consume(store, token, 'email', undefined, { key, code });
    const verifications = await Promise.allSettled([verify(), verify()]);
    assert.equal(verifications.filter(r => r.status === 'fulfilled').length, 1);
    const accounts = await Promise.allSettled([emailAccount(store, email), emailAccount(store, email)]);
    assert.equal(accounts.filter(r => r.status === 'fulfilled').length, 1);
    assert.equal(store.rows.size, 2);
    assert.ok(await getAccount(store, (await emailAccount(store, email)).sub));
});

test('a concurrent request cannot exceed the rate limit and the next bucket resets it', async t => {
    t.mock.timers.enable({ apis: ['Date'], now });
    const store = new MemoryStore();
    const attempt = () => limit(store, 'mail-address:' + email, 2, 60000);
    await attempt();
    const attempts = await Promise.allSettled([attempt(), attempt()]);
    assert.equal(attempts.filter(r => r.status === 'fulfilled').length, 1);
    await assert.rejects(attempt(), { code: 'rate_limited', status: 429 });
    t.mock.timers.setTime(now + 60000);
    await attempt();
});

const googleKeys = generateKeyPair('RS256');
const resolveKey: JWTVerifyGetKey = async () => (await googleKeys).publicKey;
const clientId = 'test-client';
const nonce = 'test-nonce';
async function googleToken(changes: Record<string, unknown> = {}) {
    const iat = Math.floor(Date.now() / 1000);
    return new SignJWT({
        iss: 'https://accounts.google.com', aud: clientId, sub: '12345', iat, exp: iat + 3600,
        nonce, email, email_verified: true, ...changes
    }).setProtectedHeader({ alg: 'RS256' }).sign((await googleKeys).privateKey);
}

test('verified Google subject preserves the exact legacy ID and consumes a unique nonce', async () => {
    const store = new MemoryStore();
    const token = await startChallenge(store, { purpose: 'google', value: nonce });
    const challenge = await consume(store, token, 'google');
    const jwt = await googleToken({ azp: clientId, email: email.toUpperCase(), picture: 'https://example.test/a' });
    const account = await verifyGoogle(store, jwt, clientId, challenge.value, resolveKey);
    assert.equal(account.sub, 'google-oauth2|12345');
    assert.equal(account.email, email);
    assert.equal(account.emailEnabled, false);
    assert.equal(account.picture, undefined);
    await assert.rejects(consume(store, token, 'google'), expired);
    const other = await verifyGoogle(store, await googleToken({ sub: '67890' }), clientId, nonce, resolveKey);
    assert.notEqual(other.sub, account.sub);
});

test('invalid Google claims or signatures cannot create an account', async () => {
    const store = new MemoryStore();
    const iat = Math.floor(Date.now() / 1000);
    const invalid = [
        { iss: 'https://example.test' }, { aud: 'other-client' }, { azp: 'other-client' },
        { nonce: 'another' }, { nonce: undefined }, { email_verified: false }, { email_verified: 'true' },
        { sub: 'public' }, { sub: undefined }, { sub: 12345 }, { sub: ['12345'] },
        { exp: iat - 1 }, { exp: undefined }, { iat: iat - 660 }, { iat: iat + 60 }
    ];
    for (const claims of invalid) {
        const token = await googleToken(claims);
        await assert.rejects(verifyGoogle(store, token, clientId, nonce, resolveKey), invalidCredential, JSON.stringify(claims));
    }
    const wrong = await generateKeyPair('RS256');
    await assert.rejects(verifyGoogle(store, await googleToken(), clientId, nonce, async () => wrong.publicKey), invalidCredential);
    assert.equal(store.rows.size, 0);
});

test('passkeys require user verification and malformed registrations and assertions fail closed', async () => {
    const store = new MemoryStore();
    const user = await emailAccount(store, email);
    const options = await passkeyOptions(origin, user);
    assert.ok('rp' in options);
    assert.equal(options.rp.id, 'app.signalco.dev');
    assert.equal(options.authenticatorSelection?.userVerification, 'required');
    await assert.rejects(savePasskey(store, user.sub, origin, options.challenge, {}), invalidCredential);
    assert.deepEqual((await getAccount(store, user.sub)).value.credentials, []);
    const login = await passkeyOptions(origin);
    assert.ok('rpId' in login);
    assert.equal(login.rpId, 'app.signalco.dev');
    assert.equal(login.userVerification, 'required');
    await assert.rejects(usePasskey(store, origin, login.challenge, { id: 'unknown' }), invalidCredential);

    const id = 'credential';
    const credentialKey = 'credential-' + digest(id);
    const row = await getAccount(store, user.sub);
    await store.commit(
        { key: userKey(user.sub), etag: row.etag, value: { ...user, credentials: [id] } },
        { key: credentialKey, value: { id, sub: user.sub, counter: 1, publicKey: 'invalid' } }
    );
    const before = await store.read(credentialKey);
    for (const userHandle of ['wrong', user.handle]) {
        const body = { id, response: { userHandle } };
        await assert.rejects(usePasskey(store, origin, login.challenge, body), invalidCredential);
    }
    assert.deepEqual(await store.read(credentialKey), before);
});
