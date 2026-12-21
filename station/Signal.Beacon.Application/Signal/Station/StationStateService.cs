using System;
using System.Reflection;
using System.Threading;
using System.Threading.Tasks;

namespace Signal.Beacon.Application.Signal.Station;

internal class StationStateService : IStationStateService
{
    private readonly IConfigurationService configurationService;
    private readonly StationRecovery recovery;
    private readonly Lazy<IWorkerServiceManager> workerServiceManager;

    public StationStateService(
        IConfigurationService configurationService,
        StationRecovery recovery,
        Lazy<IWorkerServiceManager> workerServiceManager)
    {
        this.configurationService = configurationService ?? throw new ArgumentNullException(nameof(configurationService));
        this.recovery = recovery;
        this.workerServiceManager = workerServiceManager ?? throw new ArgumentNullException(nameof(workerServiceManager));
    }

    public async Task<StationState> GetAsync(CancellationToken cancellationToken)
    {
        var id = this.recovery.Enabled
            ? this.recovery.StationId
            : (await StationConfiguration.LoadAsync(this.configurationService, false, cancellationToken)).Id;
        if (string.IsNullOrWhiteSpace(id))
            throw new Exception("Can't generate state report without id.");

        return new StationState
        {
            Id = id,
            Version = Assembly.GetEntryAssembly()?.GetName().Version?.ToString() ?? "Unknown",
            WorkerServices = this.workerServiceManager.Value.WorkerServices
        };
    }
}
