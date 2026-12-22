import { TableClient, type TransactionAction } from '@azure/data-tables';
import { createHash, randomBytes } from 'node:crypto';

export class AuthError extends Error {
    constructor(public readonly code: string, public readonly status = 400) {
        super(code);
    }
}

export function opaque() {
    return randomBytes(32).toString('base64url');
}

export function digest(value: string) {
    return createHash('sha256').update(value).digest('base64url');
}

export type RecordValue<T> = { value: T; etag: string };
export type Change = { key: string; value: unknown; etag?: string; expires?: number };
export interface Store {
    read<T>(key: string): Promise<RecordValue<T> | undefined>;
    commit(...changes: Change[]): Promise<void>;
    remove(key: string, etag: string): Promise<void>;
}

function httpStatus(e: unknown) {
    return e && typeof e === 'object' && 'statusCode' in e ? e.statusCode : undefined;
}

// The dedicated account contains no app data. Keep linked identities, credentials
// and users in one partition so a unique binding and its owner change atomically.
export class AzureStore implements Store {
    private readonly client: TableClient;

    constructor(connection: string) {
        this.client = TableClient.fromConnectionString(connection, 'signin');
    }

    async read<T>(key: string) {
        try {
            const row = await this.client.getEntity<{ payload: string }>('auth', key);
            return { value: JSON.parse(row.payload) as T, etag: row.etag };
        } catch (e) {
            if (httpStatus(e) === 404) return undefined;
            throw e;
        }
    }

    async commit(...changes: Change[]) {
        const batch = changes.map(({ key, value, etag, expires }): TransactionAction => {
            const entity = {
                partitionKey: 'auth', rowKey: key, payload: JSON.stringify(value),
                ...(expires && { expires: new Date(expires).toISOString() })
            };
            return etag ? ['update', entity, 'Replace', { etag }] : ['create', entity];
        });
        try {
            await this.client.submitTransaction(batch);
        } catch (e) {
            if ([409, 412].includes(Number(httpStatus(e)))) throw new AuthError('conflict', 409);
            throw e;
        }
    }

    async remove(key: string, etag: string) {
        try {
            await this.client.deleteEntity('auth', key, { etag });
        } catch (e) {
            if ([404, 412].includes(Number(httpStatus(e)))) throw new AuthError('expired');
            throw e;
        }
    }

    async prune() {
        const pages = this.client.listEntities({ queryOptions: {
            filter: "PartitionKey eq 'auth' and expires lt '" + new Date().toISOString() + "'",
            select: ['PartitionKey', 'RowKey']
        } }).byPage({ maxPageSize: 50 });
        const { value: rows } = await pages.next();
        if (rows?.length) {
            await Promise.allSettled(rows.map((row: { rowKey: string; etag: string }) =>
                this.client.deleteEntity('auth', row.rowKey, { etag: row.etag })));
        }
    }
}

export async function limit(store: Store, name: string, max: number, period = 3600000) {
    const bucket = Math.floor(Date.now() / period);
    const key = 'budget-' + digest(name + ':' + bucket);
    const row = await store.read<number>(key);
    const count = (row?.value ?? 0) + 1;
    if (count > max) throw new AuthError('rate_limited', 429);
    // A competing request is rejected on ETag conflict, never silently admitted.
    await store.commit({ key, value: count, etag: row?.etag, expires: (bucket + 1) * period });
}
