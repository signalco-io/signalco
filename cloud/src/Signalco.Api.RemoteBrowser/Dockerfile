FROM mcr.microsoft.com/dotnet/aspnet:8.0-bookworm-slim AS base
WORKDIR /app
EXPOSE 80
EXPOSE 443

RUN apt-get update && \
    apt install -y libatomic1 libglib2.0-0 libnss3 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 libxkbcommon0 libxcomposite1 libxdamage1 libxfixes3 libxrandr2 libgbm1 libasound2 libpango-1.0-0 libpangocairo-1.0-0

# Compile portable .NET assemblies natively even when targeting linux/amd64 on an ARM host.
FROM --platform=$BUILDPLATFORM mcr.microsoft.com/dotnet/sdk:8.0-bookworm-slim AS build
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
