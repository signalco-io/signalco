import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { dashboardModelFromEntity, saveDashboardConfigurationAsync } from '../src/dashboards/DashboardsRepository';
import type IEntityDetails from '../src/entity/IEntityDetails';
import { setTokenFactory } from '../src/services/HttpService';

const id = '18a42821-f39d-46b4-a475-c150b2ae275b';
const path = `/api/entity/${id}`;
const saveRequests = [`GET ${path}`, `PUT ${path}/contacts/config/configuration`, `GET ${path}`];

function entity(valueSerialized: string): IEntityDetails {
    return {
        id, type: 2, alias: 'Home', sharedWith: [], timeStamp: undefined,
        contacts: [{
            entityId: id, channelName: 'config', contactName: 'configuration',
            timeStamp: undefined, valueSerialized
        }]
    };
}

function mockDashboard(t: TestContext, serialized: string, persist = true) {
    const requests: string[] = [];
    setTokenFactory(async () => 'test-session');
    t.after(() => setTokenFactory(undefined));
    t.mock.method(globalThis, 'fetch', async (input: URL, init: RequestInit) => {
        const request = new Request(input, init);
        requests.push(`${request.method} ${new URL(request.url).pathname}`);
        if (request.method === 'GET') return Response.json(entity(serialized));
        if (persist) {
            const body = await request.json() as { valueSerialized: string };
            serialized = body.valueSerialized;
        }
        return new Response(null, { status: 200 });
    });
    return { requests, read: () => JSON.parse(serialized) };
}

test('legacy widgets get stable unique IDs and missing orders follow the last explicit order', () => {
    const data = entity(JSON.stringify({ widgets: [
        { id: 'clock', type: 'time', order: 8 },
        { id: 'clock', type: 'button' },
        { type: 'state' },
        { id: 'legacy-1', type: 'graph', order: 2 },
        { id: '1', type: 'button', order: 4 }
    ] }));
    const { widgets } = dashboardModelFromEntity(data).configuration;
    assert.deepEqual(dashboardModelFromEntity(data).configuration.widgets, widgets);
    assert.ok(widgets.every(widget => widget.id));
    assert.equal(new Set(widgets.map(widget => widget.id)).size, 5);
    assert.equal(widgets.find(widget => widget.type === 'time')?.id, 'clock');
    assert.equal(widgets.find(widget => widget.type === 'graph')?.id, 'legacy-1');
    assert.deepEqual(widgets.map(widget => widget.type), ['graph', 'button', 'time', 'button', 'state']);
    assert.deepEqual(widgets.map(widget => widget.order), [0, 1, 2, 3, 4]);
});

test('legacy checklist storage keys follow the original index across reordering', () => {
    const data = entity(JSON.stringify({ widgets: [
        { id: 'new-widget', type: 'checklist', order: 1 },
        { type: 'checklist', order: 0 }
    ] }));
    const { widgets } = dashboardModelFromEntity(data).configuration;
    assert.deepEqual(widgets.map(widget => widget.id), ['1', '0']);
    const reloaded = dashboardModelFromEntity(entity(JSON.stringify({ widgets })));
    assert.deepEqual(reloaded.configuration.widgets, widgets);
});

test('clearing a background preserves stored widgets, nested options and unknown fields', async t => {
    const stored = {
        widgets: [{ id: 'clock', type: 'time', order: 0, config: { style: { seconds: true } }, custom: 1 }],
        layout: { version: 3 }
    };
    const api = mockDashboard(t, JSON.stringify({ ...stored, background: 'blue' }));
    await saveDashboardConfigurationAsync(id, { background: undefined });
    assert.deepEqual(api.requests, saveRequests);
    assert.deepEqual(api.read(), stored);
});

test('saving widget changes preserves the current background and other dashboard fields', async t => {
    const stored = { background: 'sunset', layout: { version: 3 } };
    const api = mockDashboard(t, JSON.stringify({ ...stored, widgets: [] }));
    const widgets = [{ id: 'clock', order: 0, type: 'time' as const, config: { rows: 2 } }];
    await saveDashboardConfigurationAsync(id, { widgets });
    assert.deepEqual(api.requests, saveRequests);
    assert.deepEqual(api.read(), { ...stored, widgets });
});

test('an acknowledged but unpersisted configuration is a failed save', async t => {
    const api = mockDashboard(t, '{"widgets":[]}', false);
    await assert.rejects(saveDashboardConfigurationAsync(id, { background: 'blue' }), /not saved/);
    assert.deepEqual(api.requests, saveRequests);
});

test('an unreadable configuration is never overwritten', async t => {
    const api = mockDashboard(t, '{"widgets":');
    await assert.rejects(saveDashboardConfigurationAsync(id, { widgets: [] }), SyntaxError);
    assert.deepEqual(api.requests, [`GET ${path}`]);
});

test('saving the last widget removal persists an empty list and a retry skips a duplicate write', async t => {
    const api = mockDashboard(t, '{"widgets":[{"type":"time"}],"background":"blue"}');
    await saveDashboardConfigurationAsync(id, { widgets: [] });
    assert.deepEqual(api.read(), { widgets: [], background: 'blue' });
    await saveDashboardConfigurationAsync(id, { widgets: [] });
    assert.deepEqual(api.requests, [...saveRequests, `GET ${path}`]);
});
