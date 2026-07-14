import type { InputSchemaMetaType, OutputSchemaMetaType, SecretSchemaMetaType } from "@fastgpt-plugin/sdk-factory";
import z from "zod";

const text = (title: string, description: string, max = 2048) =>
  z.string().min(1).max(max).meta({ title, description, toolDescription: description } satisfies InputSchemaMetaType);

const unixSeconds = (title: string, description: string) =>
  z.number().int().min(0).max(4102444800).meta({ title, description, toolDescription: description } satisfies InputSchemaMetaType);

export const secretSchema = z.object({
  site: z
    .string()
    .url()
    .refine((value) => {
      const url = new URL(value);
      return (url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password && !url.search && !url.hash;
    }, "site must be an HTTP(S) URL without embedded credentials, query parameters, or fragments")
    .meta({
      title: "Datadog API Site",
      description: "Datadog API base URL, usually https://api.datadoghq.com or the endpoint for your Datadog site.",
      isSecret: false,
    } satisfies SecretSchemaMetaType),
  apiKey: z
    .string()
    .min(1)
    .max(512)
    .meta({
      title: "Datadog API Key",
      description: "Datadog API key with the minimum access needed for the selected site.",
      isSecret: true,
    } satisfies SecretSchemaMetaType),
  appKey: z
    .string()
    .min(1)
    .max(512)
    .meta({
      title: "Datadog Application Key",
      description: "Datadog application key with read access to metrics, logs, and monitors.",
      isSecret: true,
    } satisfies SecretSchemaMetaType),
});

export const queryMetricsInputSchema = z.object({
  query: text("Metric Query", "Datadog metric query, for example avg:system.cpu.user{*} by {host}.", 2000),
  from: unixSeconds("From", "Start of the metric window as Unix seconds."),
  to: unixSeconds("To", "End of the metric window as Unix seconds."),
});

export const searchLogsInputSchema = z.object({
  query: text("Log Query", "Datadog log search query. Use * to match all logs.", 10000).default("*"),
  from: unixSeconds("From", "Start of the log window as Unix seconds."),
  to: unixSeconds("To", "End of the log window as Unix seconds."),
  limit: z.number().int().min(1).max(1000).default(25).meta({
    title: "Limit",
    description: "Maximum number of log events to return (1-1000).",
    toolDescription: "Maximum log events to return.",
  } satisfies InputSchemaMetaType),
  cursor: z.string().min(1).max(512).optional().meta({
    title: "Cursor",
    description: "Optional cursor returned by a previous Datadog logs search.",
    toolDescription: "Datadog logs pagination cursor.",
  } satisfies InputSchemaMetaType),
});

export const listMonitorsInputSchema = z.object({
  name: z.string().max(500).optional().meta({
    title: "Name",
    description: "Optional text used to filter monitor names.",
    toolDescription: "Monitor name filter.",
  } satisfies InputSchemaMetaType),
  tags: z.array(text("Tag", "Datadog monitor tag filter.", 200)).max(50).default([]).meta({
    title: "Tags",
    description: "Optional monitor tags, for example service:checkout.",
    toolDescription: "Monitor tag filters.",
  } satisfies InputSchemaMetaType),
  groupStates: z.array(z.enum(["alert", "warn", "no_data", "ok"])).max(20).default([]).meta({
    title: "Group States",
    description: "Optional monitor group states to include.",
    toolDescription: "Monitor group state filters.",
  } satisfies InputSchemaMetaType),
  page: z.number().int().min(0).max(10000).default(0).meta({
    title: "Page",
    description: "Zero-based page number.",
    toolDescription: "Monitor result page.",
  } satisfies InputSchemaMetaType),
  pageSize: z.number().int().min(1).max(1000).default(100).meta({
    title: "Page Size",
    description: "Maximum monitors returned on one page (1-1000).",
    toolDescription: "Maximum monitors to return.",
  } satisfies InputSchemaMetaType),
});

const success = z.literal(true).meta({ title: "Success" } satisfies OutputSchemaMetaType);
const object = z.record(z.string(), z.unknown());

export const queryMetricsOutputSchema = z.object({
  success,
  from: z.number().int().nonnegative(),
  to: z.number().int().nonnegative(),
  series: z.array(object),
});

export const searchLogsOutputSchema = z.object({
  success,
  items: z.array(object),
  nextCursor: z.string().optional(),
});

export const listMonitorsOutputSchema = z.object({
  success,
  page: z.number().int().nonnegative(),
  pageSize: z.number().int().positive(),
  items: z.array(object),
});

export type DatadogSecrets = z.output<typeof secretSchema>;
export type QueryMetricsInput = z.output<typeof queryMetricsInputSchema>;
export type SearchLogsInput = z.output<typeof searchLogsInputSchema>;
export type ListMonitorsInput = z.output<typeof listMonitorsInputSchema>;
export type QueryMetricsOutput = z.output<typeof queryMetricsOutputSchema>;
export type SearchLogsOutput = z.output<typeof searchLogsOutputSchema>;
export type ListMonitorsOutput = z.output<typeof listMonitorsOutputSchema>;
