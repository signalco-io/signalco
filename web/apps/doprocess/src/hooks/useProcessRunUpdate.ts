import { UseMutationResult, useMutation, useQueryClient } from '@tanstack/react-query';
import { putJson } from '../helpers/putJson';
import { processRunsKey } from './useProcessRuns';

type ProcessRunUpdateArgs = {
    processId: string;
    runId: string;
    name: string;
}

export function useProcessRunUpdate(): UseMutationResult<void, Error, ProcessRunUpdateArgs, unknown> {
    const client = useQueryClient();
    return useMutation({
        mutationFn: (data: ProcessRunUpdateArgs) =>
            putJson(`/api/processes/${data.processId}/runs/${data.runId}`, data),
        onSettled: (_, __, { processId }) => client.invalidateQueries({ queryKey: processRunsKey(processId) })
    });
}
