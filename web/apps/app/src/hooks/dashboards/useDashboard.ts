import { useMemo } from 'react';
import useEntity from '../signalco/entity/useEntity';
import { Dashboard, dashboardModelFromEntity } from '../../dashboards/DashboardsRepository';

export default function useDashboard(id?: string): Omit<ReturnType<typeof useEntity>, 'data'> & { data: Dashboard | null | undefined } {
    const dashboardEntity = useEntity(id);
    const entity = dashboardEntity.data;
    const result = useMemo(() => {
        if (!entity) return { data: null };
        if (entity.type !== 2) return { data: null, error: new Error('Invalid dashboard entity') };
        try {
            return { data: dashboardModelFromEntity(entity) };
        } catch {
            return { data: null, error: new Error('Invalid dashboard configuration') };
        }
    }, [entity]);
    return { ...dashboardEntity, ...result };
}
