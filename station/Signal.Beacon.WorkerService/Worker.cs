using System;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Signal.Beacon.Application;
using Signal.Beacon.Application.Auth;
using Signal.Beacon.Application.Auth0;
using Signal.Beacon.Application.Signal.Client;
using Signal.Beacon.Application.Signal.Station;
using Signal.Beacon.Core.Entity;

namespace Signal.Beacon;

public class Worker : BackgroundService
{
    private readonly ISignalcoClientAuthFlow signalcoClientAuthFlow;
    private readonly IEntityService entityService;
    private readonly IConfigurationService configurationService;
    private readonly StationRecovery recovery;
    private readonly IHostApplicationLifetime lifetime;
    private readonly IWorkerServiceManager workerServiceManager;
    private readonly IStationStateManager stationStateManager;
    private readonly ILogger<Worker> logger;

    public Worker(
        ISignalcoClientAuthFlow signalcoClientAuthFlow,
        IEntityService entityService,
        IConfigurationService configurationService,
        StationRecovery recovery,
        IHostApplicationLifetime lifetime,
        IWorkerServiceManager workerServiceManager,
        IStationStateManager stationStateManager,
        ILogger<Worker> logger)
    {
        this.signalcoClientAuthFlow = signalcoClientAuthFlow ?? throw new ArgumentNullException(nameof(signalcoClientAuthFlow));
        this.entityService = entityService ?? throw new ArgumentNullException(nameof(entityService));
        this.configurationService = configurationService ?? throw new ArgumentNullException(nameof(configurationService));
        this.recovery = recovery;
        this.lifetime = lifetime;
        this.workerServiceManager = workerServiceManager ?? throw new ArgumentNullException(nameof(workerServiceManager));
        this.stationStateManager = stationStateManager;
        this.logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    private async Task SaveConfigurationAsync(
        StationConfiguration configuration,
        CancellationToken cancellationToken = default)
    {
        await this.configurationService.SaveAsync("station.json", configuration, cancellationToken);
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        // Load configuration
        var config = await StationConfiguration.LoadAsync(this.configurationService, this.recovery.Enabled, stoppingToken);
        if (this.recovery.Enabled)
        {
            // Never register, persist credentials or fall back to another identity on recovery failure.
            await this.recovery.AuthenticateAsync(config.Id, this.signalcoClientAuthFlow, stoppingToken);
            this.logger.LogInformation("Station access verified. Replace the PAT before {Expiry}", this.recovery.Expires);
        }
        else if (config.Token == null || config.Id == null)
        {
            this.logger.LogInformation("Station not registered. Started registration...");
                
            try
            {
                // Authorize Beacon
                var deviceCodeResponse = await new Auth0DeviceAuthorization().GetDeviceCodeAsync(stoppingToken);
                this.logger.LogInformation("Device auth: {Response}",
                    JsonSerializer.Serialize(deviceCodeResponse));
                    
                // TODO: Post device flow request to user (CTA)
                    
                var token = await new Auth0DeviceAuthorization().WaitTokenAsync(deviceCodeResponse, stoppingToken);
                if (token == null)
                    throw new Exception("Token response not received");
                this.logger.LogDebug("Authorized successfully");

                // Register Beacon
                this.signalcoClientAuthFlow.AssignToken(token);
                var id = await this.entityService.UpsertAsync(
                    EntityType.Station,
                    null,
                    "Signalco Station",
                    stoppingToken);
                config.Id = id;
                config.Token = token;
                await this.SaveConfigurationAsync(config, stoppingToken);

                this.logger.LogDebug("Token saved");
                this.logger.LogInformation("Registered successfully as {Id}", id);
            }
            catch (Exception ex)
            {
                this.logger.LogError(ex, "Failed to register Station. Some functionality will be limited.");
            }
        }
        else
        {
            this.signalcoClientAuthFlow.AssignToken(config.Token);
        }

        this.logger.LogInformation("Visit entity at {Url}", $"https://app.signalco.io/entities/{config.Id}");

        if (!this.recovery.Enabled)
            this.signalcoClientAuthFlow.OnTokenRefreshed += this.SignalcoClientAuthFlowOnOnTokenRefreshed;

        // Start state reporting
        await this.stationStateManager.BeginMonitoringStateAsync(stoppingToken);

        // Start worker services
        await this.workerServiceManager.StartAllInternalWorkerServicesAsync(stoppingToken);
        await this.workerServiceManager.StartAllWorkerServicesAsync(stoppingToken);

        // Stop active channels and existing hub connections when the PAT expires.
        while (!stoppingToken.IsCancellationRequested)
        {
            var delay = Timeout.InfiniteTimeSpan;
            if (this.recovery.Expires is { } expires)
            {
                var remaining = expires - DateTime.UtcNow;
                if (remaining <= TimeSpan.Zero)
                {
                    this.logger.LogError("Station PAT expired. Replace SIGNALCO_STATION_PAT and restart.");
                    this.lifetime.StopApplication();
                    break;
                }
                delay = remaining < TimeSpan.FromDays(1) ? remaining : TimeSpan.FromDays(1);
            }
            await Task.WhenAny(Task.Delay(delay, stoppingToken));
        }

        // Stop services
        await this.workerServiceManager.StopAllWorkerServicesAsync();
        await this.workerServiceManager.StopAllInternalWorkerServicesAsync();
    }

    private async void SignalcoClientAuthFlowOnOnTokenRefreshed(object? sender, AuthToken? e)
    {
        try
        {
            var config = await StationConfiguration.LoadAsync(this.configurationService, false, CancellationToken.None);
            config.Token = e;
            await this.SaveConfigurationAsync(config);
        }
        catch (Exception ex)
        {
            this.logger.LogWarning(ex, "Failed to persist refreshed token.");
        }
    }
}
