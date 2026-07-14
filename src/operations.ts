import { DatadogClient } from "./client";
import type {
  DatadogSecrets,
  ListMonitorsInput,
  ListMonitorsOutput,
  QueryMetricsInput,
  QueryMetricsOutput,
  SearchLogsInput,
  SearchLogsOutput,
} from "./schemas";

type WithSecrets<T> = T & DatadogSecrets;

type JsonObject = Record<string, unknown>;

export async function queryMetrics(input: WithSecrets<QueryMetricsInput>): Promise<QueryMetricsOutput> {
  const payload = await new DatadogClient(input).queryMetrics(input);
  const body = asObject(payload.payload, "metrics response");
  const series = body.series;
  if (!Array.isArray(series)) throw new Error("Datadog metrics response must contain a series array");
  return {
    success: true,
    from: input.from,
    to: input.to,
    series: series.map((item) => asObject(item, "metric series item")),
  };
}

export async function searchLogs(input: WithSecrets<SearchLogsInput>): Promise<SearchLogsOutput> {
  const payload = await new DatadogClient(input).searchLogs(input);
  const body = asObject(payload.payload, "logs response");
  const data = body.data;
  if (!Array.isArray(data)) throw new Error("Datadog logs response must contain a data array");
  const meta = body.meta;
  const nextCursor = meta && typeof meta === "object" && !Array.isArray(meta)
    ? ((meta as JsonObject).page && typeof (meta as JsonObject).page === "object" && !Array.isArray((meta as JsonObject).page)
      ? ((meta as JsonObject).page as JsonObject).after
      : undefined)
    : undefined;
  return {
    success: true,
    items: data.map((item) => asObject(item, "log item")),
    ...(typeof nextCursor === "string" && nextCursor ? { nextCursor } : {}),
  };
}

export async function listMonitors(input: WithSecrets<ListMonitorsInput>): Promise<ListMonitorsOutput> {
  const payload = await new DatadogClient(input).listMonitors(input);
  if (!Array.isArray(payload.payload)) throw new Error("Datadog monitors response must be an array");
  return {
    success: true,
    page: input.page,
    pageSize: input.pageSize,
    items: payload.payload.map((item) => asObject(item, "monitor item")),
  };
}

function asObject(value: unknown, kind: string): JsonObject {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`Datadog ${kind} must be an object`);
  return value as JsonObject;
}
