using System;
using System.Collections.Specialized;
using System.IdentityModel.Tokens.Jwt;
using System.IO;
using System.Net;
using System.Security.Cryptography;
using System.Text.Json;
using System.Threading.Tasks;
using Azure.Core.Serialization;
using Microsoft.AspNetCore.Http.Connections;
using Microsoft.Azure.Functions.Worker;
using Microsoft.Azure.Functions.Worker.Http;
using Microsoft.Azure.SignalR.Management;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.IdentityModel.Tokens;
using Moq;
using Signal.Api.Common.Auth;
using Signal.Api.Common.SignalR;
using Signal.Core.Auth;
using Signal.Core.Entities;
using Signal.Core.Secrets;
using Signal.Core.Storage;
using Signalco.Api.Public.Functions.Entity;
using Signalco.Api.Public.Functions.SignalR;
using Signalco.Api.Public.Functions.Station;
using Signalco.Common.Channel;
using Xunit;

namespace Signal.Api.Common.Tests;

public class FunctionAuthenticatorTests
{
    private const string Next = "https://app.signalco.dev";
    private const string NextApi = "https://api.signalco.dev";
    private const string Production = "https://app.signalco.io";
    private const string ProductionApi = "https://api.signalco.io";
    private const string ExistingId = "google-oauth2|12345";
    private readonly Mock<ISecretsProvider> secrets = new(MockBehavior.Strict);
    private readonly byte[] key = RandomNumberGenerator.GetBytes(32);

    private IConfiguration Configuration(string? issuer, string? encodedKey)
    {
        var config = new Mock<IConfiguration>();
        config.SetupGet(c => c["SIGNALCO_AUTH_ISSUER"]).Returns(issuer);
        config.SetupGet(c => c["SIGNALCO_AUTH_SIGNING_KEY"]).Returns(encodedKey ?? Convert.ToBase64String(this.key));
        return config.Object;
    }

    private FunctionAuth0Authenticator Authenticator(string? issuer = Next, string? encodedKey = null) =>
        new(this.secrets.Object, Configuration(issuer, encodedKey), NullLogger<FunctionAuth0Authenticator>.Instance);

    private string Token(Action<JwtPayload>? change = null, string? algorithm = SecurityAlgorithms.HmacSha256, byte[]? signingKey = null)
    {
        var now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        var payload = new JwtPayload
        {
            ["iss"] = Next, ["aud"] = NextApi, ["sub"] = ExistingId,
            ["iat"] = now, ["exp"] = now + 300
        };
        change?.Invoke(payload);
        var credentials = algorithm == null ? null : new SigningCredentials(new SymmetricSecurityKey(signingKey ?? this.key), algorithm);
        return new JwtSecurityTokenHandler().WriteToken(new JwtSecurityToken(new JwtHeader(credentials), payload));
    }

    private static HttpRequestData Request(string token)
    {
        var context = new Mock<FunctionContext>();
        context.SetupGet(c => c.InstanceServices).Returns(new ServiceCollection()
            .Configure<WorkerOptions>(o => o.Serializer = new JsonObjectSerializer())
            .BuildServiceProvider());
        var request = new Mock<HttpRequestData>(context.Object);
        request.SetupGet(r => r.Headers).Returns(new HttpHeadersCollection { { "Authorization", $"Bearer {token}" } });
        request.SetupGet(r => r.Query).Returns(new NameValueCollection());
        var response = new Mock<HttpResponseData>(context.Object);
        response.SetupProperty(r => r.StatusCode);
        response.SetupProperty(r => r.Headers, new HttpHeadersCollection());
        response.SetupProperty(r => r.Body, new MemoryStream());
        request.Setup(r => r.CreateResponse()).Returns(response.Object);
        return request.Object;
    }

    [Theory]
    [InlineData(Next, NextApi, ExistingId)]
    [InlineData(Production, ProductionApi, "signalco|local-id")]
    public async Task EntityAndSignalRRequestsUseTheVerifiedSubjectWithoutAuth0(string issuer, string audience, string id)
    {
        var token = Token(p =>
        {
            p["iss"] = issuer;
            p["aud"] = audience;
            p["sub"] = id;
            p["nameid"] = "ignored";
        });
        var auth = Authenticator(issuer);
        var entities = new Mock<IEntityService>(MockBehavior.Strict);
        entities.Setup(e => e.AllDetailedAsync(id, null, default)).ReturnsAsync(Array.Empty<IEntityDetailed>());
        var hub = new Mock<ServiceHubContext>(MockBehavior.Strict);
        hub.Setup(h => h.NegotiateAsync(It.Is<NegotiationOptions>(o => o.UserId == id), default))
            .ReturnsAsync(new NegotiationResponse { Url = "https://hub.invalid", AccessToken = "test" });
        var provider = new Mock<ISignalRHubContextProvider>(MockBehavior.Strict);
        provider.Setup(p => p.GetAsync("contacts", default)).ReturnsAsync(hub.Object);

        var response = await new EntityRetrieveFunction(auth, entities.Object).RunGet(Request(token));
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var negotiation = await new ContactsNegotiateFunction(auth, provider.Object).Negotiate(Request(token));
        Assert.Equal(HttpStatusCode.OK, negotiation.StatusCode);
        entities.VerifyAll();
        hub.VerifyAll();
        this.secrets.VerifyNoOtherCalls();
    }

    [Fact]
    public async Task ChannelFunctionsResolveTheSameWebAuthentication()
    {
        using var services = new ServiceCollection()
            .AddLogging()
            .AddChannel()
            .AddSingleton(Configuration(Next, null))
            .AddSingleton(this.secrets.Object)
            .BuildServiceProvider();
        var user = await services.GetRequiredService<IFunctionAuthenticator>().AuthenticateAsync(Request(Token()));
        Assert.Equal(ExistingId, user.UserId);
        this.secrets.VerifyNoOtherCalls();
    }

    [Fact]
    public async Task WrongEnvironmentCannotFetchEntitiesOrNegotiate()
    {
        var token = Token();
        var auth = Authenticator(Production);
        var entities = new Mock<IEntityService>(MockBehavior.Strict);
        var provider = new Mock<ISignalRHubContextProvider>(MockBehavior.Strict);

        var response = await new EntityRetrieveFunction(auth, entities.Object).RunGet(Request(token));
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        var negotiation = await new ContactsNegotiateFunction(auth, provider.Object).Negotiate(Request(token));
        Assert.Equal(HttpStatusCode.Forbidden, negotiation.StatusCode);
        entities.VerifyNoOtherCalls();
        provider.VerifyNoOtherCalls();
        this.secrets.VerifyNoOtherCalls();
    }

    [Theory]
    [InlineData("iss", Production)]
    [InlineData("iss", Next + "/")]
    [InlineData("iss", null)]
    [InlineData("aud", ProductionApi)]
    [InlineData("aud", NextApi + "/")]
    [InlineData("aud", null)]
    [InlineData("sub", null)]
    [InlineData("sub", " ")]
    [InlineData("sub", "PUBLIC")]
    [InlineData("sub", "public")]
    [InlineData("sub", "malformed/id")]
    [InlineData("iat", null)]
    [InlineData("exp", null)]
    public async Task RequiresExactClaims(string claim, string? value)
    {
        var token = Token(p =>
        {
            p["nameid"] = ExistingId;
            if (value == null)
                p.Remove(claim);
            else
                p[claim] = value;
        });
        await Reject(token);
    }

    [Fact]
    public async Task RejectsMultipleAudiencesAndNonStringSubjects()
    {
        await Reject(Token(p => p["aud"] = new[] { NextApi, ProductionApi }));
        await Reject(Token(p => p["sub"] = new[] { ExistingId, "another" }));
        await Reject(Token(p => p["sub"] = 123));
    }

    [Fact]
    public async Task RejectsTokensBeforeTheirNotBeforeDate()
    {
        await Reject(Token(p => p["nbf"] = DateTimeOffset.UtcNow.ToUnixTimeSeconds() + 60));
    }

    [Theory]
    [InlineData(-300, -1)]
    [InlineData(60, 300)]
    [InlineData(0, 301)]
    [InlineData(1, 1)]
    public async Task RequiresAnActiveTokenLastingAtMostFiveMinutes(int issued, int expires)
    {
        var now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        await Reject(Token(p =>
        {
            p["iat"] = now + issued;
            p["exp"] = now + expires;
        }));
    }

    [Fact]
    public async Task RequiresConfiguredIssuerAndKeyAndAnHs256Signature()
    {
        var token = Token();
        await Reject(token, Authenticator(null));
        await Reject(token, Authenticator(Next + "/"));
        await Reject(token, Authenticator(encodedKey: ""));
        await Reject(token, Authenticator(encodedKey: "bad base64"));
        await Reject(token, Authenticator(encodedKey: Convert.ToBase64String(RandomNumberGenerator.GetBytes(31))));
        await Reject(token, Authenticator(encodedKey: Convert.ToBase64String(RandomNumberGenerator.GetBytes(32))));
        await Reject(Token(algorithm: null));
        var longKey = RandomNumberGenerator.GetBytes(64);
        await Reject(Token(algorithm: SecurityAlgorithms.HmacSha512, signingKey: longKey),
            Authenticator(encodedKey: Convert.ToBase64String(longKey)));
    }

    [Fact]
    public async Task WebTokenCannotRefreshAStation()
    {
        await Assert.ThrowsAsync<AuthenticationExpectedHttpException>(() =>
            Authenticator().RefreshTokenAsync(Request(Token()), "unused"));
        this.secrets.VerifyNoOtherCalls();
    }

    [Fact]
    public async Task ExistingPersonalAccessTokensStillWorkWhenWebConfigurationIsInvalid()
    {
        this.secrets.Setup(s => s.GetSecretAsync(SecretKeys.Auth0.Domain, default)).ReturnsAsync("auth.invalid");
        this.secrets.Setup(s => s.GetSecretAsync(SecretKeys.Auth0.ApiIdentifier, default)).ReturnsAsync(NextApi);
        this.secrets.Setup(s => s.GetSecretAsync(SecretKeys.PatSigningToken, default))
            .ReturnsAsync(Convert.ToBase64String(RandomNumberGenerator.GetBytes(64)));
        var pat = new PatService(Mock.Of<IAzureStorage>(), Mock.Of<IAzureStorageDao>(), this.secrets.Object);
        var token = await pat.CreateAsync(Mock.Of<IPatCreate>(p => p.UserId == ExistingId));
        var user = await Authenticator(encodedKey: "invalid").AuthenticateAsync(Request(token));
        Assert.Equal(ExistingId, user.UserId);
    }

    [Theory]
    [InlineData(true, true, EntityType.Station, HttpStatusCode.OK)]
    [InlineData(true, false, EntityType.Station, HttpStatusCode.NotFound)]
    [InlineData(true, true, EntityType.Device, HttpStatusCode.NotFound)]
    [InlineData(false, true, EntityType.Station, HttpStatusCode.Unauthorized)]
    public async Task StationRecoveryRequiresAnExistingPatAndDirectStationAssignment(
        bool active, bool assigned, EntityType type, HttpStatusCode expected)
    {
        var id = Guid.NewGuid().ToString();
        this.secrets.Setup(s => s.GetSecretAsync(SecretKeys.Auth0.Domain, default)).ReturnsAsync("auth.invalid");
        this.secrets.Setup(s => s.GetSecretAsync(SecretKeys.Auth0.ApiIdentifier, default)).ReturnsAsync(NextApi);
        this.secrets.Setup(s => s.GetSecretAsync(SecretKeys.PatSigningToken, default))
            .ReturnsAsync(Convert.ToBase64String(RandomNumberGenerator.GetBytes(64)));
        var storage = new Mock<IAzureStorageDao>(MockBehavior.Strict);
        storage.Setup(s => s.PatExistsAsync(ExistingId, It.IsAny<string>(), default)).ReturnsAsync(active);
        storage.Setup(s => s.IsUserDirectAssignedAsync(ExistingId, id, default)).ReturnsAsync(assigned);
        storage.Setup(s => s.GetAsync(id, default)).ReturnsAsync(new Entity(type, id, "private"));
        var pats = new PatService(Mock.Of<IAzureStorage>(), storage.Object, this.secrets.Object);
        var token = await pats.CreateAsync(Mock.Of<IPatCreate>(p => p.UserId == ExistingId));
        var station = new StationAccessFunction(Authenticator(), pats, storage.Object);
        var response = await station.Run(Request(token), id);
        Assert.Equal(expected, response.StatusCode);
        storage.Verify(s => s.GetAsync(id, default), active && assigned ? Times.Once() : Times.Never());
        if (expected == HttpStatusCode.OK)
        {
            response.Body.Position = 0;
            using var json = await JsonDocument.ParseAsync(response.Body);
            Assert.Single(json.RootElement.EnumerateObject());
            Assert.Equal(id, json.RootElement.GetProperty("id").GetString());
        }
    }

    private async Task Reject(string token, FunctionAuth0Authenticator? authenticator = null)
    {
        var error = await Assert.ThrowsAsync<AuthenticationExpectedHttpException>(() =>
            (authenticator ?? Authenticator()).AuthenticateAsync(Request(token)));
        Assert.DoesNotContain(token, error.Message);
        this.secrets.VerifyNoOtherCalls();
    }
}
