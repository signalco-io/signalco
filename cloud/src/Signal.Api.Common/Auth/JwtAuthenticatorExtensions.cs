using System;
using System.Linq;
using System.Net.Http.Headers;
using System.Security.Claims;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Azure.Functions.Worker.Http;
using Microsoft.IdentityModel.Tokens;

namespace Signal.Api.Common.Auth;

public static class JwtAuthenticatorExtensions
{
    /// <summary>
    /// Authenticates the user via an "Authorization: Bearer {token}" header in an HTTP request message.
    /// Returns a user principal containing claims from the token and a token that can be used to perform actions on behalf of the user.
    /// Throws an exception if the token fails to authenticate or if the Authentication header is missing or malformed.
    /// This method has an asynchronous signature, but usually completes synchronously.
    /// </summary>
    /// <param name="this">The authenticator instance.</param>
    /// <param name="request">The HTTP request.</param>
    /// <param name="cancellationToken">An optional cancellation token.</param>
    public static Task<(ClaimsPrincipal User, SecurityToken ValidatedToken)> AuthenticateAsync(
        this IJwtAuthenticator @this,
        HttpRequestData request,
        CancellationToken cancellationToken = default) =>
        @this.AuthenticateAsync(request.GetBearerToken(), cancellationToken);

    internal static string GetBearerToken(this HttpRequestData request)
    {
        if (!request.Headers.TryGetValues("Authorization", out var values) ||
            values.ToArray() is not [var header] ||
            !AuthenticationHeaderValue.TryParse(header, out var auth) ||
            !string.Equals(auth.Scheme, "Bearer", StringComparison.OrdinalIgnoreCase) ||
            string.IsNullOrWhiteSpace(auth.Parameter))
            throw new AuthenticationExpectedHttpException("A bearer token is required.");

        return auth.Parameter;
    }
}
