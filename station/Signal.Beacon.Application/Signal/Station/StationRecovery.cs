using System;
using System.Buffers.Text;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using Signal.Beacon.Application.Auth;
using Signal.Beacon.Application.Signal.Client;

namespace Signal.Beacon.Application.Signal.Station;

public sealed class StationRecovery
{
    private const string Variable = "SIGNALCO_STATION_PAT";
    private string? token;
    private readonly HttpMessageHandler? handler;

    public bool Enabled { get; }
    public string? StationId { get; private set; }
    public DateTime? Expires { get; private set; }

    internal StationRecovery(string? token, HttpMessageHandler? handler = null)
    {
        this.token = token;
        this.handler = handler;
        this.Enabled = token != null;
    }

    public static StationRecovery FromEnvironment()
    {
        var pat = Environment.GetEnvironmentVariable(Variable);
        // Read once, before host configuration is built or any child processes start.
        if (pat != null)
            Environment.SetEnvironmentVariable(Variable, null);
        return new StationRecovery(pat);
    }

    public async Task AuthenticateAsync(string? stationId, ISignalcoClientAuthFlow auth, CancellationToken cancellationToken)
    {
        if (stationId?.Length != 36 || !Guid.TryParseExact(stationId, "D", out var id) || id == Guid.Empty)
            throw new InvalidOperationException("Station recovery requires a saved Station ID.");

        var pat = Interlocked.Exchange(ref this.token, null);
        if (string.IsNullOrWhiteSpace(pat) || pat.Length > 8192)
            throw new InvalidOperationException("Provide a valid Signalco PAT in " + Variable + ".");

        DateTime expires;
        try
        {
            // Local checks reject mistakes early. Only the API can verify the signature
            // and confirm that this user has a direct grant on the saved Station.
            if (pat.Any(c => !char.IsAsciiLetterOrDigit(c) && c is not ('-' or '_' or '.')) ||
                pat.Split('.') is not [var headerPart, var payloadPart, var signature] ||
                !Base64Url.IsValid(signature, out var length) || length != 64)
                throw new FormatException();
            using var header = JsonDocument.Parse(Base64Url.DecodeFromChars(headerPart));
            using var payload = JsonDocument.Parse(Base64Url.DecodeFromChars(payloadPart));
            expires = DateTimeOffset.FromUnixTimeSeconds(payload.RootElement.GetProperty("exp").GetInt64()).UtcDateTime;
            if (header.RootElement.GetProperty("alg").GetString() != "HS512" ||
                payload.RootElement.GetProperty("iss").GetString() != "https://api.signalco.io/" ||
                expires <= DateTime.UtcNow)
                throw new FormatException();
        }
        catch (Exception)
        {
            // Parsing errors can include parts of the credential.
            throw new InvalidOperationException("Invalid or expired Signalco PAT. Replace " + Variable + ".");
        }

        using var client = new HttpClient(this.handler ?? new HttpClientHandler { AllowAutoRedirect = false })
        {
            Timeout = TimeSpan.FromSeconds(30)
        };
        using var request = new HttpRequestMessage(HttpMethod.Get, $"{SignalcoClient.ApiUrl}/stations/{stationId}/access");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", pat);
        using var response = await client.SendAsync(request, cancellationToken);
        if (response.StatusCode != HttpStatusCode.OK ||
            response.Content.Headers.ContentType?.MediaType != "application/json" ||
            (await response.Content.ReadFromJsonAsync<Access>(cancellationToken))?.Id != stationId ||
            expires <= DateTime.UtcNow)
            throw new InvalidOperationException("Could not verify the Signalco PAT for this Station.");

        auth.AssignToken(new AuthToken(pat, string.Empty, expires));
        this.StationId = stationId;
        this.Expires = expires;
    }

    private sealed record Access(string Id);
}
