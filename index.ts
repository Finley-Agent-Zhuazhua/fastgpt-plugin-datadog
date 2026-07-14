import { createToolHandler, defineToolSet } from "@fastgpt-plugin/sdk-factory";
import { listMonitors, queryMetrics, searchLogs } from "./src/operations";
import {
  listMonitorsInputSchema,
  listMonitorsOutputSchema,
  queryMetricsInputSchema,
  queryMetricsOutputSchema,
  searchLogsInputSchema,
  searchLogsOutputSchema,
  secretSchema,
  type DatadogSecrets,
} from "./src/schemas";

function requireSecrets(secrets: DatadogSecrets | undefined): DatadogSecrets {
  if (!secrets?.site?.trim() || !secrets.apiKey?.trim() || !secrets.appKey?.trim()) {
    throw new Error("Datadog site, apiKey, and appKey secrets are required");
  }
  return secrets;
}

const queryMetricsHandler = createToolHandler({
  inputSchema: queryMetricsInputSchema,
  outputSchema: queryMetricsOutputSchema,
  secretSchema,
  handler: async (input, ctx) => queryMetrics({ ...input, ...requireSecrets(ctx.secrets) }),
});

const searchLogsHandler = createToolHandler({
  inputSchema: searchLogsInputSchema,
  outputSchema: searchLogsOutputSchema,
  secretSchema,
  handler: async (input, ctx) => searchLogs({ ...input, ...requireSecrets(ctx.secrets) }),
});

const listMonitorsHandler = createToolHandler({
  inputSchema: listMonitorsInputSchema,
  outputSchema: listMonitorsOutputSchema,
  secretSchema,
  handler: async (input, ctx) => listMonitors({ ...input, ...requireSecrets(ctx.secrets) }),
});

export default defineToolSet({
  manifest: {
    pluginId: "datadog",
    name: { en: "Datadog", "zh-CN": "Datadog" },
    description: {
      en: "Query Datadog metrics and logs, and inspect monitors for operations workflows.",
      "zh-CN": "查询 Datadog 指标和日志，并读取监控器告警配置。",
    },
    version: "0.1.0",
    versionDescription: {
      en: "Initial read-only Datadog metrics, logs, and monitor tools.",
      "zh-CN": "初始只读版本，支持指标、日志和监控器查询。",
    },
    toolDescription:
      "Use Datadog API credentials to investigate service health, search logs, and inspect monitor configuration. All operations are read-only and credentials are never returned.",
    tutorialUrl: "https://docs.datadoghq.com/api/latest/",
    tags: ["tools", "productivity"],
    permission: [],
  },
  secretSchema,
  children: [
    {
      id: "queryMetrics",
      name: { en: "Query Metrics", "zh-CN": "查询指标" },
      description: { en: "Query Datadog time-series metrics.", "zh-CN": "查询 Datadog 时间序列指标。" },
      toolDescription: "Run a Datadog metrics query for a Unix-second time window and return normalized time series.",
      handler: queryMetricsHandler,
    },
    {
      id: "searchLogs",
      name: { en: "Search Logs", "zh-CN": "搜索日志" },
      description: { en: "Search Datadog log events.", "zh-CN": "搜索 Datadog 日志事件。" },
      toolDescription: "Search Datadog logs by query and time window, with cursor pagination for follow-up calls.",
      handler: searchLogsHandler,
    },
    {
      id: "listMonitors",
      name: { en: "List Monitors", "zh-CN": "查询监控器" },
      description: { en: "List and filter Datadog monitors.", "zh-CN": "列出并筛选 Datadog 监控器。" },
      toolDescription: "Inspect Datadog monitor definitions and current group-state filters without changing alert configuration.",
      handler: listMonitorsHandler,
    },
  ],
});
