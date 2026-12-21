# Infrastrcuture

This is infrastructure monorepo for all services and applications under the Signalco project.

## Development

### Prerequisites

- [Node.js](https://nodejs.org/en/) (v20)
- [pnpm](https://pnpm.io/)
- [Pulumi](https://www.pulumi.com/docs/get-started/install/)

### Setup

```bash
pnpm i
```

### Commands

- `pnpm lint` - Run all linters
- `pnpm build` - Build all packages
- `pnpm preview` - Runs infrastructure deployment preview

## Remote browser releases

The remote browser runs on Azure Container Apps. Only the image publishing job on
a trusted push has package write permission. It tags the Linux AMD64 build in
`ghcr.io/signalco-io/signalco-remote-browser` with the Git tree ID of the browser
project. The `next` branch publishes missing builds. Promote the same project
tree to `main` to reuse the tested build. An infrastructure-only release reuses
the existing image.

The job signs out of GHCR and checks anonymous access, then runs the screenshot
fixture against the pinned image. A first publication defaults to private. The
first deployment stops before changing the Container App if the package is
private. Only after approval to publish publicly, set the package visibility to
public and rerun the failed job. The visibility change is permanent. No package
token is passed to the Container App.

For a local Pulumi update, set `REMOTE_BROWSER_IMAGE` to the verified
`ghcr.io/signalco-io/signalco-remote-browser@sha256:…` reference. Previews can
leave it unset. After a successful update, the release checks the ready revision
and exercises the deployed screenshot endpoint.

### Retiring the previous registry

The `cloud-primary-shared` stack is deployed separately. The existing registry
is protected in Pulumi state. Keep it available while switching `next` and
production. Before retiring it, preserve the current and rollback images by
digest and verify they can be restored. Check that no active revision, other
consumer or deployment still pulls from `signalco.azurecr.io`.

After both environments pass, review the shared stack and unprotect only the
`acr-signalco` resource in that stack. Preview the update and proceed only if
the registry is the sole resource scheduled for deletion. Retain the shared
resource group. Verify the registry is gone and retest both environments.
To roll back an app after retirement, redeploy its previous verified GHCR digest.

## Azure Functions package retention

Keep the repository variable `SIGNALCO_ARCHIVE_PRUNING` unset until both
environments pass the GHCR rollout checks. After it is set to `enabled`,
each successful cloud-primary push checks the target environment's Functions
packages inside the existing deployment lock. The cleanup only touches the
`zips` container in the two allowlisted Functions storage accounts. An unexpected
subscription, app inventory, package URL or missing live ZIP stops cleanup.
The script preserves every app and slot reference, the three newest additional
packages per function, all uploads from the last 30 days, and blobs with
snapshots or active leases. The final check verifies the live packages are
unchanged. Azure soft delete and version retention can delay storage savings.

To preview the counts and bytes from the `infra` directory, use Python 3.10+
with `azure-storage-blob==12.27.1` and the Signalco subscription selected in
the Azure CLI. The script uses the current identity and falls back to the
target storage account's key if the identity lacks Blob data access.

```sh
python3 -B apps/cloud-primary/scripts/cleanup_archives.py next
python3 -B apps/cloud-primary/scripts/cleanup_archives.py production
```

Only the deployment workflow supplies `--apply` while holding the lock.
The JSON summary reports byte counts for live blobs, excluding retained versions.

## Staging timers

The two public APIs and seven channel apps in `next` set
`AzureWebJobs.KeepWarm.Disabled=true`. These apps may have slower first requests
after idle periods. Internal timers, queue triggers, health checks and production
settings are unchanged. Compare the next Functions account's blob transactions
and request latency over equivalent weeks. Remove the setting in Pulumi to
restore warmups.

## Cloudflare Email Routing

The `cloud-primary-production` stack adopts the existing `signalco.io` Email
Routing configuration: nine forwarding rules, one verified destination address,
the disabled drop catch-all, and Cloudflare's managed routing DNS. The inventory
was captured from Cloudflare on 2026-10-24. Other stacks do not register routing
resources unless explicitly configured.

Two secret stack settings configure adoption:

- `cloud-primary:emailRouting` contains the inventory described by
  [`EmailRoutingConfig`](./packages/pulumi/src/cloudflare/emailRouting.ts), including
  the existing zone, account, destination and rule IDs. Keep recipient addresses
  and routing actions encrypted. The inventory's zone and domain must match the
  stack's `zoneid` and `domain` settings.
- `cloud-primary:emailRoutingApiToken` is a dedicated Cloudflare token. It needs
  **Email Routing Addresses: Edit** on the destination's account and **Email
  Routing Rules: Edit** plus **Zone Settings: Edit** on `signalco.io`. The settings
  permission is required by Cloudflare's routing DNS endpoint. The general DNS
  provider and its token remain separate.

Every routing resource uses its existing Cloudflare ID as a Pulumi `import` and
has deletion protection. Rule priorities, enabled flags, matchers and actions are
preserved, including disabled rules and the disabled catch-all. Rules depend on
the routing DNS and adopted destinations. Cloudflare manages its locked MX/SPF
records through `EmailRoutingDns`; do not declare these again as `DnsRecord`
resources or unlock them during adoption.

Cloud Primary disables ACS SPF record management when an Email Routing inventory
is configured. For an older stack that still tracks a deleted ACS SPF record,
release this ownership change first, then retire only the obsolete SPF state entry
under the deployment mutex. Cloudflare
continues to own its routing DNS.

Destination addresses belong to a Cloudflare account, not a zone. Each address
must have exactly one owning Pulumi stack, even when rules in other zones use it.
The production inventory only adopts the destination used by `signalco.io`;
other destinations in the account stay under their existing ownership. A stack
that only owns zone rules must use an empty `destinations` array.

Before applying the initial adoption, run a production preview and confirm that
it imports the twelve existing resources without updating, replacing or deleting
mail resources. A preview does not import resources into state or verify email
delivery. Production adoption occurs when the change is released to `main` and
the production deployment succeeds; merging into `next` alone does not perform
that adoption.

Run the routing adoption tests with:

```bash
pnpm --filter @infra/cloud-primary test
```

The tests check the actual Pulumi registration requests for import IDs,
protection, the dedicated provider, dependencies and preserved behavior, and
verify that private routing fields remain secret. They also run before the
Cloud Primary CI preview and deployment.

Import formats and routing DNS permissions are documented in the
[Pulumi Cloudflare provider](https://www.pulumi.com/registry/packages/cloudflare/api-docs/)
and [Cloudflare routing DNS API](https://developers.cloudflare.com/api/resources/email_routing/subresources/dns/methods/get/).

## Pulumi tips & tricks

### Transfer state from Pulumi Cloud to DIY (Azure Storage with Azure KeyVault)

Pre-requisites:

- Azure Storage Account
- Azure KeyVault

For each stack export state to local file:

```bash
pulumi stack rename <NEW_STACK_NAME>
pulumi stack change-secrets-provider passphrase
pulumi stack export --show-secrets --file <NEW_STACK_NAME>.stack.json
pulumi logout
```

Then configure your environment to be able to connect to Azure Storage Account:

```powershell
$env:AZURE_STORAGE_ACCOUNT='YOUR_STORAGE_ACCOUNT_NAME'
$env:AZURE_STORAGE_KEY='YOUR_STORAGE_KEY'
```

```bash
pulumi login azblob://<CONTAINER_NAME>
pulumi stack init <NEW_STACK_NAME>
pulumi stack import --file <NEW_STACK_NAME>.stack.json
pulumi stack change-secrets-provider "azurekeyvault://<VAULT_NAME>.vault.azure.net/keys/<KEY_NAME>/<KEY_ID>"
```
