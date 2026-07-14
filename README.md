# Datadog for FastGPT

FastGPT tool suite for read-only Datadog metrics, logs, and monitor investigation.

## Tools

- **Query Metrics**: run a Datadog metric query for a Unix-second time window and return time series.
- **Search Logs**: search Datadog log events with a query, time window, result limit, and cursor pagination.
- **List Monitors**: list and filter monitor definitions by name, tags, group states, and page.

All operations are read-only. The plugin never creates, updates, or deletes Datadog resources, and API credentials are not included in tool output.

## Secrets

Configure these FastGPT secrets:

- `site`: Datadog API base URL, normally `https://api.datadoghq.com`. Use the API endpoint for your Datadog site when applicable. Do not include credentials, query parameters, or fragments.
- `apiKey`: Datadog API key for the selected site.
- `appKey`: Datadog application key with read access to metrics, logs, and monitors.

Use least-privilege keys and keep them in FastGPT secrets rather than source code, input values, or `.env` files.

The Datadog application key should have read permissions for the resources used by the workflow. The plugin does not require write permissions because every operation is read-only.

## Examples

- Metrics: query `avg:system.cpu.user{*} by {host}` for a Unix-second window.
- Logs: query `service:checkout status:error` for a recent window, then use `nextCursor` in a follow-up call.
- Monitors: filter with tags such as `service:checkout` and group state `alert`.

## Local verification

```bash
corepack pnpm install
corepack pnpm test
corepack pnpm type-check
corepack pnpm build
corepack pnpm check
corepack pnpm pack
```

Tests mock Datadog responses and cover URL/body construction, API headers, cursor parsing, response validation, API errors, malformed JSON, and malformed result items. No live Datadog credential integration test was performed.
