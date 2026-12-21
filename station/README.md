<p align="center">
  <a href="https://www.signalco.io">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://www.signalco.io/LogotypeDark.png">
      <img height="98" width="350" alt="signalco logotype" src="https://www.signalco.io/LogotypeLight.png">
    </picture>
  </a>
</p>
<h4 align="center">Automate your life.</h4>

<p align="center">
  <a href="#getting-started">Getting Started</a> •
  <a href="#development-for-station">Development for Station</a>
</p>

## Getting Started

Visit <a aria-label="Signalco learn" href="https://www.signalco.io/learn">https://www.signalco.io/learn</a> to get started with Signalco.

## Recover an existing Station with a personal access token

If device sign-in or refresh is unavailable, you can run an existing Station with a dedicated personal access token (PAT). Use a Station release and production API that both support recovery. This option keeps the same Station ID and channel assignments. New devices still use the regular pairing flow.

1. Keep the existing `station.json` and any legacy `beacon.json` in the Station service account’s `SignalBeacon/config` folder under local application data. Leave the saved ID and device credentials intact.
2. Sign in to [Signalco](https://app.signalco.io) with the account directly assigned to the Station. If you previously used Google, use Google again to reach the original account. In **Settings → Auth → New PAT**, choose a unique alias for this Station and an explicit future expiry. Treat the PAT as a secret with the account’s API permissions.
3. Configure the service manager or secret manager to supply the raw PAT in the `SIGNALCO_STATION_PAT` environment variable each time the Station starts. Keep it out of command arguments, shell history, configuration JSON and logs.
4. Restart the service. Check the log for **Station access verified** and the expiry time, then confirm the existing Station reports its status in the dashboard.

At startup the Station verifies the saved ID and PAT with the production API. Public visibility alone is insufficient. A missing ID, invalid token or failed check stops startup without pairing another device or overwriting the files. A PAT does not refresh. Rotate it in the service manager and restart before expiry. To resume the saved device flow, remove the variable and restart.

## Contributing

More info on development can be found in [Development](/DEVELOPMENT.md) document.

## Related

- [🌐 Website](https://www.signalco.io)
- [✔️ Status page](https://status.signalco.io)
- [🖌️ Figma files](https://www.figma.com/file/8cMJOfjFdQBiGdWTvr2SB1/Signalco.io-Design?node-id=78%3A684)
