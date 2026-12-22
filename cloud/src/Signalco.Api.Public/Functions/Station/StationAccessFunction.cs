using System;
using System.Net;
using System.Text.Json.Serialization;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Azure.Functions.Worker;
using Microsoft.Azure.Functions.Worker.Http;
using Microsoft.OpenApi.Models;
using Signal.Api.Common.Auth;
using Signal.Api.Common.Exceptions;
using Signal.Api.Common.OpenApi;
using Signal.Core.Auth;
using Signal.Core.Entities;
using Signal.Core.Exceptions;
using Signal.Core.Storage;

namespace Signalco.Api.Public.Functions.Station;

public class StationAccessFunction(
    IFunctionAuthenticator authenticator,
    IPatService pats,
    IAzureStorageDao storage)
{
    [Function("Station-Access")]
    [OpenApiSecurityAuth0Token]
    [OpenApiOperation<StationAccessFunction>("Station", Description = "Check direct Station access for recovery using a personal access token.")]
    [OpenApiParameter("id", In = ParameterLocation.Path, Required = true, Type = typeof(Guid))]
    [OpenApiOkJsonResponse<StationAccess>]
    [OpenApiResponseWithoutBody(HttpStatusCode.NotFound)]
    public async Task<HttpResponseData> Run(
        [HttpTrigger(AuthorizationLevel.Anonymous, "get", Route = "stations/{id:guid}/access")]
        HttpRequestData req,
        string id,
        CancellationToken cancellationToken = default)
    {
        var response = await req.UserRequest(cancellationToken, authenticator, async context =>
        {
            var userId = context.User.UserId;
            await pats.VerifyAsync(userId, req.GetBearerToken(), cancellationToken);

            // Public visibility and a profile's display email never authorize device recovery.
            if (userId == "public" || !await storage.IsUserDirectAssignedAsync(userId, id, cancellationToken))
                throw new ExpectedHttpException(HttpStatusCode.NotFound);
            var station = await storage.GetAsync(id, cancellationToken);
            if (station?.Type != EntityType.Station || station.Id != id)
                throw new ExpectedHttpException(HttpStatusCode.NotFound);

            return new StationAccess(id);
        });
        response.Headers.Add("Cache-Control", "private, no-store");
        return response;
    }

    public record StationAccess([property: JsonPropertyName("id")] string Id);
}
