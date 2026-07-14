import type { DatadogSecrets, ListMonitorsInput, QueryMetricsInput, SearchLogsInput } from "./schemas";

type JsonObject = Record<string, unknown>;
type ResponseData = { payload: unknown; status: number };

export class DatadogClient {
  private readonly baseUrl: URL;
  private readonly apiKey: string;
  private readonly appKey: string;

  constructor(
    secrets: DatadogSecrets,
    private readonly fetchFn: typeof fetch = fetch,
  ) {
    this.baseUrl = normalizeSite(secrets.site);
    if (!secrets.apiKey.trim()) throw new Error("Datadog apiKey secret is required");
    if (!secrets.appKey.trim()) throw new Error("Datadog appKey secret is required");
    this.apiKey = secrets.apiKey;
    this.appKey = secrets.appKey;
  }

  queryMetrics(input: QueryMetricsInput) {
    return this.request("GET", "api/v1/query", {
      from: String(input.from),
      to: String(input.to),
      query: input.query,
    });
  }

  searchLogs(input: SearchLogsInput) {
    return this.request("POST", "api/v2/logs/events/search", undefined, {
      filter: {
        from: new Date(input.from * 1000).toISOString(),
        to: new Date(input.to * 1000).toISOString(),
        query: input.query,
      },
      page: {
        limit: input.limit,
        ...(input.cursor ? { cursor: input.cursor } : {}),
      },
      sort: "timestamp",
    });
  }

  listMonitors(input: ListMonitorsInput) {
    return this.request("GET", "api/v1/monitor", {
      ...(input.name ? { name: input.name } : {}),
      ...(input.tags.length > 0 ? { tags: input.tags.join(",") } : {}),
      ...(input.groupStates.length > 0 ? { group_states: input.groupStates.join(",") } : {}),
      page: String(input.page),
      page_size: String(input.pageSize),
    });
  }

  private async request(
    method: "GET" | "POST",
    path: string,
    params?: Record<string, string>,
    body?: unknown,
  ): Promise<ResponseData> {
    const url = new URL(path, this.baseUrl);
    if (params) {
      for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
    }
    const response = await this.fetchFn(url, {
      method,
      headers: {
        Accept: "application/json",
        "DD-API-KEY": this.apiKey,
        "DD-APPLICATION-KEY": this.appKey,
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const payload = await parseJson(response, url.pathname);
    if (!response.ok) throw new Error(`Datadog ${method} ${url.pathname} failed: ${errorMessage(payload, response.statusText)}`);
    return { payload, status: response.status };
  }
}

export function normalizeSite(value: string): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("Datadog site must be a valid HTTP(S) URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Datadog site must use HTTP or HTTPS");
  if (url.username || url.password || url.search || url.hash) throw new Error("Datadog site must not contain credentials, query parameters, or fragments");
  url.pathname = `${url.pathname.replace(/\/+$/, "")}/`;
  return url;
}

async function parseJson(response: Response, path: string): Promise<unknown> {
  const text = await response.text();
  if (!text) return {};
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new Error(`Invalid JSON from Datadog ${path}`);
  }
}

function errorMessage(value: unknown, fallback: string): string {
  if (value && typeof value === "object") {
    const record = value as JsonObject;
    if (typeof record.message === "string" && record.message) return record.message;
    if (typeof record.error === "string" && record.error) return record.error;
    if (Array.isArray(record.errors)) {
      const messages = record.errors.filter((item): item is string => typeof item === "string");
      if (messages.length > 0) return messages.join("; ");
    }
  }
  return fallback || "request failed";
}
