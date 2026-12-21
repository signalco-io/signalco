import { type Store, AuthError, digest, opaque } from './store';

export type Account = {
    sub: string;
    email: string;
    name?: string;
    picture?: string;
    emailEnabled: boolean;
    credentials: string[];
    handle: string;
};

export const userKey = (sub: string) => 'user-' + digest(sub);
const emailKey = (email: string) => 'email-' + digest(email);

export function normalizeEmail(email: unknown) {
    if (typeof email !== 'string') throw new AuthError('invalid_request');
    const address = email.trim().toLowerCase();
    if (address.length > 254 || !/^[a-z0-9._%+-]{1,64}@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(address))
        throw new AuthError('invalid_request');
    return address;
}

export async function getAccount(store: Store, sub: string) {
    const record = await store.read<Account>(userKey(sub));
    if (!record || record.value.sub !== sub || !sub || sub === 'public') throw new AuthError('unauthorized', 401);
    return record;
}

// Only the email verified on this browser can be used. The existing user table
// contains unverified and sometimes missing email addresses, never login bindings.
export async function emailAccount(store: Store, email: string) {
    const key = emailKey(email);
    const binding = await store.read<string | null>(key);
    if (binding?.value) {
        const { value } = await getAccount(store, binding.value);
        if (!value.emailEnabled || value.email !== email) throw new AuthError('conflict', 409);
        return value;
    }
    const user: Account = { sub: 'email|' + opaque(), email, emailEnabled: true, credentials: [], handle: opaque() };
    await store.commit({ key, value: user.sub, etag: binding?.etag }, { key: userKey(user.sub), value: user });
    return user;
}

export async function enableEmail(store: Store, sub: string, email: string) {
    const { value, etag } = await getAccount(store, sub);
    if (value.email !== email) throw new AuthError('invalid_request');
    if (value.emailEnabled) return;
    const binding = await store.read<string | null>(emailKey(email));
    if (binding?.value) throw new AuthError('conflict', 409);
    await store.commit(
        { key: emailKey(email), value: sub, etag: binding?.etag },
        { key: userKey(sub), etag, value: { ...value, emailEnabled: true } }
    );
}

// Call only after verifying Google's signature, audience, issuer and one-use
// nonce. Reproduce Auth0's Google provider key exactly, never infer it by email.
export async function googleAccount(store: Store, id: string, email: string, name?: string, picture?: string) {
    if (typeof id !== 'string' || !/^\d{1,64}$/.test(id)) throw new AuthError('invalid_credential');
    const sub = 'google-oauth2|' + id;
    const key = userKey(sub);
    const existing = await store.read<Account>(key);
    if (existing) {
        if (existing.value.sub !== sub) throw new AuthError('conflict', 409);
        if (existing.value.email === email) return existing.value;

        // A Workspace address can be renamed or reassigned. Retain the immutable
        // subject and passkeys, revoke the old email login and require new proof.
        const updated = { ...existing.value, email, emailEnabled: false };
        const oldKey = emailKey(existing.value.email);
        const old = await store.read<string | null>(oldKey);
        await store.commit(
            { key, etag: existing.etag, value: updated },
            ...old?.value === sub ? [{ key: oldKey, etag: old.etag, value: null }] : []
        );
        return updated;
    }
    const user: Account = {
        sub, email, name: name?.slice(0, 100),
        picture: picture?.startsWith('https://lh3.googleusercontent.com/') ? picture : undefined,
        emailEnabled: false, credentials: [], handle: opaque()
    };
    await store.commit({ key, value: user });
    return user;
}
