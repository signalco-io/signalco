using System.Threading;
using System.Threading.Tasks;
using Signal.Beacon.Application.Auth;

namespace Signal.Beacon.Application.Signal.Station;

public class StationConfiguration
{
    public string? Id { get; set; }

    public AuthToken? Token { get; set; }

    public static async Task<StationConfiguration> LoadAsync(
        IConfigurationService files, bool recovery, CancellationToken cancellationToken)
    {
        var config = await files.LoadAsync<StationConfiguration>("station.json", cancellationToken);
        // Recovery uses the current ID even if its device token is missing.
        // Only consult the legacy file when there is no current configuration.
        var useLegacy = recovery
            ? config.Id == null && config.Token == null
            : config.Id == null || config.Token == null;
        return useLegacy
            ? await files.LoadAsync<StationConfiguration>("beacon.json", cancellationToken)
            : config;
    }
}
