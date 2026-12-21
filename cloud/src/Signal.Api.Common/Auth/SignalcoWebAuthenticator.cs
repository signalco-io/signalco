using System;
using System.IdentityModel.Tokens.Jwt;
using System.Linq;
using System.Text.Json;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.Tokens;

namespace Signal.Api.Common.Auth;

internal sealed class SignalcoWebAuthenticator(IConfiguration configuration)
{
    private const string NextIssuer = "https://app.signalco.dev";
    private const string ProductionIssuer = "https://app.signalco.io";
    private readonly JwtSecurityTokenHandler handler = new() { MapInboundClaims = false };
    private readonly TokenValidationParameters? parameters = CreateParameters(configuration);

    private static TokenValidationParameters? CreateParameters(IConfiguration configuration)
    {
        var issuer = configuration["SIGNALCO_AUTH_ISSUER"];
        var audience = issuer switch
        {
            NextIssuer => "https://api.signalco.dev",
            ProductionIssuer => "https://api.signalco.io",
            _ => null
        };
        var key = configuration["SIGNALCO_AUTH_SIGNING_KEY"];
        if (audience == null || string.IsNullOrWhiteSpace(key))
            return null;

        // A missing or malformed web credential must not disable existing station and PAT clients.
        byte[] bytes;
        try
        {
            bytes = Convert.FromBase64String(key);
        }
        catch (FormatException)
        {
            return null;
        }
        if (bytes.Length < 32)
            return null;

        return new TokenValidationParameters
        {
            RequireSignedTokens = true,
            ValidAlgorithms = [SecurityAlgorithms.HmacSha256],
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(bytes),
            ValidateIssuer = true,
            ValidIssuer = issuer,
            ValidateAudience = true,
            ValidAudience = audience,
            IgnoreTrailingSlashWhenValidatingAudience = false,
            RequireExpirationTime = true,
            ValidateLifetime = true,
            ClockSkew = TimeSpan.Zero
        };
    }

    public bool Handles(string token)
    {
        // These unverified fields only select a validator. Never retry a failed web token as Auth0 or a PAT.
        try
        {
            var jwt = this.handler.ReadJwtToken(token);
            return jwt.Issuer is NextIssuer or ProductionIssuer || jwt.Header.Alg == SecurityAlgorithms.HmacSha256;
        }
        catch (Exception ex) when (ex is SecurityTokenException or ArgumentException)
        {
            throw new AuthenticationExpectedHttpException("Malformed bearer token.");
        }
    }

    public UserAuth Authenticate(string token)
    {
        if (this.parameters == null)
            throw new AuthenticationExpectedHttpException("Web authentication is unavailable.");

        this.handler.ValidateToken(token, this.parameters, out var validated);
        if (validated is not JwtSecurityToken jwt)
            throw new AuthenticationExpectedHttpException("Invalid web token.");

        // IdentityModel can coerce a numeric subject to a string. Check the original signed JSON types.
        using var payload = JsonDocument.Parse(Base64UrlEncoder.DecodeBytes(jwt.RawPayload));
        var claims = payload.RootElement;
        if (claims.GetProperty("aud").ValueKind != JsonValueKind.String ||
            !claims.TryGetProperty("iat", out var iat) || !iat.TryGetInt64(out var issued) ||
            !claims.GetProperty("exp").TryGetInt64(out var expires) ||
            issued <= 0 || issued > DateTimeOffset.UtcNow.ToUnixTimeSeconds() + 5 ||
            expires <= issued || expires - issued > 300)
            throw new AuthenticationExpectedHttpException("Invalid web token claims.");

        // Use only the original subject, preserving existing user, grant and SignalR identifiers verbatim.
        if (!claims.TryGetProperty("sub", out var value) || value.ValueKind != JsonValueKind.String ||
            value.GetString() is not string subject || string.IsNullOrWhiteSpace(subject) ||
            subject.Equals("public", StringComparison.OrdinalIgnoreCase) ||
            subject.Any(c => char.IsControl(c) || char.IsWhiteSpace(c) || c is '/' or '\\' or '#' or '?'))
            throw new AuthenticationExpectedHttpException("Invalid web token subject.");

        return new UserAuth(subject);
    }
}
