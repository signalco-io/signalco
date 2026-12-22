import UserSettingsProvider from '../services/UserSettingsProvider';
import IEntityDetails from '../entity/IEntityDetails';
import { entityAsync, entityUpsertAsync, entityDeleteAsync } from '../entity/EntityRepository';
import { setAsync } from '../contacts/ContactRepository';
import type { widgetType } from '../../components/widgets/Widget';

export type DashboardSet = {
    id?: string;
    alias: string;
}

export type Widget = {
    id: string,
    order: number,
    type: widgetType,
    config?: Record<string, unknown>
}

export type DashboardConfiguration = {
    widgets: Widget[];
    background?: string | undefined;
}

export type Dashboard = IEntityDetails & {
    configuration: DashboardConfiguration;
};

const configurationContact = { channelName: 'config', contactName: 'configuration' };

function serializedConfiguration(entity: IEntityDetails) {
    return entity.contacts.find(c => c.channelName === configurationContact.channelName &&
        c.contactName === configurationContact.contactName)?.valueSerialized;
}

function readConfiguration(entity: IEntityDetails): Partial<DashboardConfiguration> {
    const serialized = serializedConfiguration(entity);
    if (serialized == null) return {};
    const data = JSON.parse(serialized);
    if (!data || typeof data !== 'object' || Array.isArray(data) ||
        ('widgets' in data && data.widgets != null && !Array.isArray(data.widgets))) {
        throw new Error('Invalid dashboard configuration');
    }
    return data;
}

function orderedWidgets(widgets: Widget[]) {
    // Older dashboards have missing or repeated ids. Reserve all stored ids first.
    const reserved = new Set(widgets.map(widget => widget.id));
    const seen = new Set<string>();
    return widgets.map((widget, index) => {
        let id = widget.id;
        if (!id || id === 'new-widget' || seen.has(id)) {
            // Legacy checklists store browser data under their original array index.
            id = String(index);
            if (reserved.has(id)) id = `legacy-${index}`;
            while (reserved.has(id)) id += '-';
        }
        seen.add(id);
        return { ...widget, id };
    }).sort((a, b) => (a.order ?? Infinity) - (b.order ?? Infinity))
        .map((widget, order) => ({ ...widget, order }));
}

export function dashboardModelFromEntity(entity: IEntityDetails): Dashboard {
    const configuration = readConfiguration(entity);
    return {
        ...entity,
        configuration: {
            ...configuration,
            widgets: orderedWidgets(configuration.widgets ?? [])
        }
    };
}

export function saveDashboardAsync(dashboard: DashboardSet) {
    return entityUpsertAsync(dashboard.id, 2, dashboard.alias);
}

export type DashboardChange = { background: string | undefined } | { widgets: Widget[] };

export async function saveDashboardConfigurationAsync(id: string, change: DashboardChange) {
    // Background and widget editors share one contact. Merge only the edited field.
    const current = await entityAsync(id);
    if (!current || current.id !== id || current.type !== 2)
        throw new Error('Dashboard not found');
    const value = JSON.stringify({ ...readConfiguration(current), ...change });
    if (serializedConfiguration(current) === value) return current;

    await setAsync({ entityId: id, ...configurationContact }, value);

    // The contact endpoint can acknowledge a write without persisting it.
    const saved = await entityAsync(id);
    if (!saved || saved.id !== id || serializedConfiguration(saved) !== value)
        throw new Error('Dashboard configuration was not saved');
    return saved;
}

export function deleteDashboardAsync(id: string) {
    return entityDeleteAsync(id);
}

const DashboardsFavoritesLocalStorageKey = 'dashboards-favorites';
const DashboardsOrderLocalStorageKey = 'dashboards-order';

export function dashboardsSetFavorite(id: string, isFavorite: boolean) {
    const currentFavorites = UserSettingsProvider.value<string[]>(DashboardsFavoritesLocalStorageKey, []);
    const currentFavoriteIndex = currentFavorites.indexOf(id);
    const isCurrentlyFavorite = currentFavoriteIndex >= 0;

    // Set or remove
    if (!isCurrentlyFavorite && isFavorite) {
        UserSettingsProvider.set(DashboardsFavoritesLocalStorageKey, [...currentFavorites, id]);
    } else if (isCurrentlyFavorite && !isFavorite) {
        const newFavorites = [...currentFavorites];
        newFavorites.splice(currentFavoriteIndex, 1)
        UserSettingsProvider.set(DashboardsFavoritesLocalStorageKey, newFavorites);
    }
}

export function dashboardsGetFavorites() {
    return UserSettingsProvider.value<string[]>(DashboardsFavoritesLocalStorageKey, []);
}

export function dashboardsSetOrder(ordered: string[]) {
    UserSettingsProvider.set(DashboardsOrderLocalStorageKey, ordered);
}

export function dashboardsGetOrder() {
    return UserSettingsProvider.value<string[]>(DashboardsOrderLocalStorageKey, []);
}
