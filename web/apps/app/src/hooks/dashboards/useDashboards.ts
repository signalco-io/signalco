import useAllEntities from '../signalco/entity/useAllEntities';

export default function useDashboards() {
    // Only the selected dashboard needs to parse its configuration.
    return useAllEntities(2);
}
