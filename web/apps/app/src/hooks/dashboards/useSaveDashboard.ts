import { useMutation, useQueryClient } from '@tanstack/react-query';
import { entityKey } from '../signalco/entity/useEntities';
import { allEntitiesKey } from '../signalco/entity/useAllEntities';
import { type DashboardChange, saveDashboardAsync, saveDashboardConfigurationAsync } from '../../dashboards/DashboardsRepository';

export default function useSaveDashboard() {
    const client = useQueryClient();
    return useMutation({
        mutationFn: saveDashboardAsync,
        onSuccess: id => {
            client.invalidateQueries({ queryKey: allEntitiesKey() });
            client.invalidateQueries({ queryKey: entityKey(id) });
        }
    });
}

export function useSaveDashboardConfiguration(id: string) {
    const client = useQueryClient();
    return useMutation({
        scope: { id: `dashboard-configuration-${id}` },
        mutationFn: (change: DashboardChange) => saveDashboardConfigurationAsync(id, change),
        onSuccess: async entity => {
            // A realtime notification may already have started a refetch.
            await client.cancelQueries({ queryKey: entityKey(id) });
            client.setQueryData(entityKey(id), entity);
            client.invalidateQueries({ queryKey: allEntitiesKey() });
        }
    });
}
