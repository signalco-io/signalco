import { EmailClient } from '@azure/communication-email';
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import {
    generateAuthenticationOptions, generateRegistrationOptions,
    verifyAuthenticationResponse, verifyRegistrationResponse,
    type AuthenticationResponseJSON, type RegistrationResponseJSON
} from '@simplewebauthn/server';
import { type Account, getAccount, googleAccount, normalizeEmail, userKey } from './identity';
import { AuthError, type Store, digest } from './store';

export async function sendCode(email: string, code: string, link: boolean, origin: string) {
    const connection = process.env.SIGNALCO_AUTH_EMAIL;
    const senderAddress = process.env.SIGNALCO_AUTH_SENDER;
    if (!connection || !senderAddress) throw new AuthError('unavailable', 503);
    const action = link ? 'enable email sign-in on your account' : 'sign in';
    const client = new EmailClient(connection);
    const abortSignal = AbortSignal.timeout(25000);
    const poller = await client.beginSend({
        senderAddress, recipients: { to: [{ address: email }] },
        content: {
            subject: link ? 'Confirm your Signalco email sign-in method' : 'Your Signalco sign-in code',
            plainText: 'Your Signalco code is ' + code + '.\n\nEnter it at ' + origin + ' to ' + action
                + '. It expires in 10 minutes. Never share this code. If you did not request it, ignore this email.'
        }
    }, { abortSignal });
    const delivery = await poller.pollUntilDone({ abortSignal });
    if (delivery.status !== 'Succeeded') throw new AuthError('unavailable', 503);
}

const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));

export async function verifyGoogle(store: Store, jwt: unknown, clientId: string, nonce: string, keys: JWTVerifyGetKey = googleKeys) {
    if (typeof jwt !== 'string' || !clientId) throw new AuthError('invalid_credential');
    const { payload } = await jwtVerify(jwt, keys, {
        issuer: ['https://accounts.google.com', 'accounts.google.com'], audience: clientId,
        algorithms: ['RS256'], maxTokenAge: '10m', requiredClaims: ['sub', 'iat', 'exp', 'nonce']
    }).catch(() => { throw new AuthError('invalid_credential'); });
    if (!payload.sub || !nonce || payload.nonce !== nonce || payload.email_verified !== true ||
        (payload.azp !== undefined && payload.azp !== clientId))
        throw new AuthError('invalid_credential');
    return googleAccount(store, payload.sub, normalizeEmail(payload.email),
        typeof payload.name === 'string' ? payload.name : undefined,
        typeof payload.picture === 'string' ? payload.picture : undefined);
}

type StoredCredential = { sub: string; id: string; publicKey: string; counter: number };
const credentialKey = (id: string) => 'credential-' + digest(id);

export async function passkeyOptions(origin: string, user?: Account) {
    const rpID = new URL(origin).hostname;
    if (!user) return generateAuthenticationOptions({ rpID, userVerification: 'required' });
    if (user.credentials.length >= 12) throw new AuthError('conflict', 409);
    return generateRegistrationOptions({
        rpID, rpName: 'Signalco', userName: user.email,
        userID: new Uint8Array(Buffer.from(user.handle, 'base64url')),
        excludeCredentials: user.credentials.map(id => ({ id })),
        authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
        attestationType: 'none'
    });
}

export async function savePasskey(store: Store, sub: string, origin: string, challenge: string, body: unknown) {
    const { value: user, etag } = await getAccount(store, sub);
    if (user.credentials.length >= 12) throw new AuthError('conflict', 409);
    const result = await verifyRegistrationResponse({
        response: body as RegistrationResponseJSON, expectedChallenge: challenge,
        expectedOrigin: origin, expectedRPID: new URL(origin).hostname, requireUserVerification: true
    }).catch(() => { throw new AuthError('invalid_credential'); });
    if (!result.verified) throw new AuthError('invalid_credential');
    const { id, publicKey, counter } = result.registrationInfo.credential;
    const credential: StoredCredential = { sub, id, publicKey: Buffer.from(publicKey).toString('base64url'), counter };
    await store.commit(
        { key: credentialKey(id), value: credential },
        { key: userKey(sub), etag, value: { ...user, credentials: [...user.credentials, id] } }
    );
}

export async function usePasskey(store: Store, origin: string, challenge: string, body: unknown) {
    const response = body as AuthenticationResponseJSON;
    if (typeof response?.id !== 'string') throw new AuthError('invalid_credential');
    const key = credentialKey(response.id);
    const row = await store.read<StoredCredential>(key);
    if (!row || row.value.id !== response.id) throw new AuthError('invalid_credential');
    const { value: user } = await getAccount(store, row.value.sub);
    if (!user.credentials.includes(response.id) || response.response?.userHandle !== user.handle)
        throw new AuthError('invalid_credential');
    const result = await verifyAuthenticationResponse({
        response, expectedOrigin: origin, expectedChallenge: challenge, expectedRPID: new URL(origin).hostname,
        requireUserVerification: true, credential: {
            id: row.value.id, counter: row.value.counter,
            publicKey: new Uint8Array(Buffer.from(row.value.publicKey, 'base64url'))
        }
    }).catch(() => { throw new AuthError('invalid_credential'); });
    if (!result.verified) throw new AuthError('invalid_credential');
    await store.commit({ key, etag: row.etag, value: { ...row.value, counter: result.authenticationInfo.newCounter } });
    return user;
}
