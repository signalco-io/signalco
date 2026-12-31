FROM mcr.microsoft.com/dotnet/aspnet:11.0 AS base
WORKDIR /app
EXPOSE 80
EXPOSE 443

RUN apt-get update && \
    apt-get install -y --no-install-recommends libatomic1 libglib2.0-0t64 libnss3 libatk1.0-0t64 libatk-bridge2.0-0t64 libcups2t64 libdrm2 libxkbcommon0 libxcomposite1 libxdamage1 libxfixes3 libxrandr2 libgbm1 libasound2t64 libpango-1.0-0 libpangocairo-1.0-0

# Compile portable .NET assemblies natively even when targeting linux/amd64 on an ARM host.
FROM --platform=$BUILDPLATFORM mcr.microsoft.com/dotnet/sdk:11.0 AS build
WORKDIR /src

COPY . .
RUN dotnet restore "Signalco.Api.RemoteBrowser.csproj"
RUN dotnet build "Signalco.Api.RemoteBrowser.csproj" -c Release -o /app/build

FROM build AS publish
RUN dotnet publish "Signalco.Api.RemoteBrowser.csproj" -c Release -o /app/publish /p:UseAppHost=false

FROM base AS final
WORKDIR /app
ENV ASPNETCORE_HTTP_PORTS=80
COPY --from=publish /app/publish .
ENTRYPOINT ["dotnet", "Signalco.Api.RemoteBrowser.dll"]
