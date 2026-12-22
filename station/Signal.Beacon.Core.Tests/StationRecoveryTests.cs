using System;
using System.Buffers.Text;
using System.Net;
using System.Net.Http;
using System.Net.Http.Json;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Extensions.Logging.Abstractions;
using Signal.Beacon.Application;
using Signal.Beacon.Application.Auth;
using Signal.Beacon.Application.Signal.Client;
using Signal.Beacon.Application.Signal.Station;
using Xunit;

namespace Signal.Beacon.Core.Tests;

public class StationRecoveryTests
{
    private const string Id = "29cd4426-ad52-4bdb-b22f-c042362e4990";
    private readonly SignalcoClient client = new(NullLogger<SignalcoClient>.Instance);

    // A deliberately unsigned placeholder for the mocked API. Only the API validates a real signature.
    private static string Candidate(string alg = "HS512", string iss = "https://api.signalco.io/", int seconds = 600)
    {
        var exp = DateTimeOffset.UtcNow.AddSeconds(seconds).ToUnixTimeSeconds();
        return Base64Url.EncodeToString(JsonSerializer.SerializeToUtf8Bytes(new { alg })) + "." +
               Base64Url.EncodeToString(JsonSerializer.SerializeToUtf8Bytes(new { iss, exp })) + "." +
               Base64Url.EncodeToString(new byte[64]);
    }

    [Fact]
    public async Task RecoveryChecksTheSavedStationBeforeAssigningThePat()
    {
        var files = new Files();
        var pat = Candidate();
        var handler = new AccessHandler(request =>
        {
            Assert.Equal(HttpMethod.Get, request.Method);
            Assert.Equal($"https://api.signalco.io/api/stations/{Id}/access", request.RequestUri?.AbsoluteUri);
            Assert.Equal("Bearer", request.Headers.Authorization?.Scheme);
            Assert.Equal(pat, request.Headers.Authorization?.Parameter);
            return new HttpResponseMessage(HttpStatusCode.OK) { Content = JsonContent.Create(new { id = Id }) };
        });
        var recovery = new StationRecovery(pat, handler);
        var config = await StationConfiguration.LoadAsync(files, recovery.Enabled, default);
        Assert.Same(files.Current, config);
        await recovery.AuthenticateAsync(config.Id, this.client, default);

        var active = await this.client.GetTokenAsync(default);
        Assert.Equal(pat, active.AccessToken);
        Assert.Empty(active.RefreshToken);
        Assert.Equal(active.Expire, recovery.Expires);
        Assert.Equal(Id, recovery.StationId);
        Assert.Equal(1, handler.Requests);
        Assert.Null(config.Token);
        Assert.NotNull(files.Legacy.Token);
    }

    [Fact]
    public async Task NormalModeRetainsDeviceTokenAndLegacyFallback()
    {
        var files = new Files();
        var recovery = new StationRecovery(null);
        Assert.False(recovery.Enabled);
        Assert.Same(files.Legacy, await StationConfiguration.LoadAsync(files, recovery.Enabled, default));
        files.Current.Token = new AuthToken("device", "refresh", DateTime.UtcNow.AddMinutes(5));
        var config = await StationConfiguration.LoadAsync(files, recovery.Enabled, default);
        Assert.Same(files.Current, config);
        this.client.AssignToken(config.Token);
        Assert.Same(config.Token, await this.client.GetTokenAsync(default));
    }

    [Fact]
    public async Task RecoveryAllowsLegacyOnlyButNeverSwitchesToAnotherIdOnCorruptConfiguration()
    {
        var files = new Files();
        files.Current.Id = null;
        Assert.Same(files.Legacy, await StationConfiguration.LoadAsync(files, true, default));
        files.Current.Token = files.Legacy.Token;
        Assert.Same(files.Current, await StationConfiguration.LoadAsync(files, true, default));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("00000000-0000-0000-0000-000000000000")]
    [InlineData("../other")]
    public async Task MissingOrInvalidIdSendsNoRequest(string id)
    {
        var handler = new AccessHandler(_ => throw new Exception());
        var recovery = new StationRecovery(Candidate(), handler);
        await Assert.ThrowsAsync<InvalidOperationException>(() => recovery.AuthenticateAsync(id, this.client, default));
        Assert.Equal(0, handler.Requests);
        Assert.Null(await this.client.GetTokenAsync(default));
    }

    [Fact]
    public async Task InvalidOrExpiredPatFailsLocallyWithoutLeakingTheValue()
    {
        var handler = new AccessHandler(_ => throw new Exception());
        foreach (var pat in new[] { "", "bad-value", Candidate("HS256"), Candidate(iss: "https://other.invalid/"),
                     Candidate(seconds: -30), Candidate() + "\r\n" })
        {
            var recovery = new StationRecovery(pat, handler);
            Assert.True(recovery.Enabled);
            var error = await Assert.ThrowsAsync<InvalidOperationException>(() =>
                recovery.AuthenticateAsync(Id, this.client, default));
            if (pat.Length > 0) Assert.DoesNotContain(pat, error.ToString());
            Assert.Null(recovery.StationId);
        }
        Assert.Equal(0, handler.Requests);
        Assert.Null(await this.client.GetTokenAsync(default));
    }

    [Theory]
    [InlineData(HttpStatusCode.Unauthorized)]
    [InlineData(HttpStatusCode.Forbidden)]
    [InlineData(HttpStatusCode.NotFound)]
    [InlineData(HttpStatusCode.BadGateway)]
    [InlineData(HttpStatusCode.Redirect)]
    [InlineData(HttpStatusCode.OK)] // wrong Station ID
    public async Task OnlySuccessfulVerificationForTheExactStationCanAssignCredentials(HttpStatusCode status)
    {
        var handler = new AccessHandler(_ => new HttpResponseMessage(status)
        {
            Content = JsonContent.Create(new { id = Guid.NewGuid() }),
            Headers = { Location = new Uri("https://other.invalid/") }
        });
        var recovery = new StationRecovery(Candidate(), handler);
        await Assert.ThrowsAsync<InvalidOperationException>(() => recovery.AuthenticateAsync(Id, this.client, default));
        Assert.Equal(1, handler.Requests);
        Assert.Null(recovery.StationId);
        Assert.Null(await this.client.GetTokenAsync(default));
    }

    [Fact]
    public async Task ExpiredPatCannotEnterDeviceRefresh()
    {
        this.client.AssignToken(new AuthToken(Candidate(seconds: -30), string.Empty, DateTime.UtcNow.AddSeconds(-30)));
        var error = await Assert.ThrowsAsync<InvalidOperationException>(() => this.client.GetTokenAsync(default));
        Assert.Contains("PAT expired", error.Message);
    }

    private sealed class AccessHandler(Func<HttpRequestMessage, HttpResponseMessage> respond) : HttpMessageHandler
    {
        public int Requests { get; private set; }
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            this.Requests++;
            return Task.FromResult(respond(request));
        }
    }

    private sealed class Files : IConfigurationService
    {
        public StationConfiguration Current { get; } = new() { Id = Id };
        public StationConfiguration Legacy { get; } = new()
        {
            Id = Guid.NewGuid().ToString(),
            Token = new AuthToken("device", "refresh", DateTime.UtcNow.AddMinutes(5))
        };

        public Task<T> LoadAsync<T>(string name, CancellationToken cancellationToken) where T : new() =>
            Task.FromResult((T)(object)(name == "station.json" ? this.Current : this.Legacy));

        public Task SaveAsync<T>(string name, T config, CancellationToken cancellationToken) =>
            throw new Exception("Recovery must never write the configuration.");
    }
}
