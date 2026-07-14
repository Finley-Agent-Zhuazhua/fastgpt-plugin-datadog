import { afterEach, describe, expect, it, vi } from "vitest";
import { normalizeSite } from "./client";
import { listMonitors, queryMetrics, searchLogs } from "./operations";
import { secretSchema } from "./schemas";

const secrets = {
  site: "https://api.datadoghq.com",
  apiKey: "unit-test-api-key",
  appKey: "unit-test-app-key",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

afterEach(() => vi.restoreAllMocks());

describe("schemas and site validation", () => {
  it("requires safe site and both credentials", () => {
    expect(() => secretSchema.parse({ ...secrets, site: "https://user:pass@datadog.example.test" })).toThrow(/credentials/);
    expect(() => secretSchema.parse({ ...secrets, site: "ftp://api.datadoghq.com" })).toThrow();
    expect(() => secretSchema.parse({ ...secrets, apiKey: "" })).toThrow();
    expect(() => secretSchema.parse({ ...secrets, appKey: "" })).toThrow();
  });

  it("normalizes a site URL without creating a credential-bearing URL", () => {
    expect(normalizeSite("https://api.datadoghq.com/").toString()).toBe("https://api.datadoghq.com/");
    expect(() => normalizeSite("https://api.datadoghq.com/?token=secret")).toThrow(/query/);
  });
});

describe("Datadog operations", () => {
  it("constructs metric query parameters and Datadog headers", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      json({ series: [{ metric: "system.cpu.user", pointlist: [[1700000000, 12.5]] }] }),
    );

    await expect(queryMetrics({ ...secrets, query: "avg:system.cpu.user{*} by {host}", from: 1700000000, to: 1700003600 })).resolves.toEqual({
      success: true,
      from: 1700000000,
      to: 1700003600,
      series: [{ metric: "system.cpu.user", pointlist: [[1700000000, 12.5]] }],
    });

    const [url, init] = fetchMock.mock.calls[0]!;
    const parsed = new URL(String(url));
    expect(parsed.pathname).toBe("/api/v1/query");
    expect(parsed.searchParams.get("from")).toBe("1700000000");
    expect(parsed.searchParams.get("to")).toBe("1700003600");
    expect(parsed.searchParams.get("query")).toBe("avg:system.cpu.user{*} by {host}");
    expect(init?.method).toBe("GET");
    expect(init?.headers).toMatchObject({
      Accept: "application/json",
      "DD-API-KEY": "unit-test-api-key",
      "DD-APPLICATION-KEY": "unit-test-app-key",
    });
  });

  it("constructs the logs body, converts Unix seconds to ISO, and exposes the next cursor", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      json({ data: [{ id: "log-1", attributes: { message: "timeout" } }], meta: { page: { after: "next-page" } } }),
    );

    await expect(searchLogs({ ...secrets, query: "service:checkout status:error", from: 1700000000, to: 1700003600, limit: 10 })).resolves.toEqual({
      success: true,
      items: [{ id: "log-1", attributes: { message: "timeout" } }],
      nextCursor: "next-page",
    });

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(new URL(String(url)).pathname).toBe("/api/v2/logs/events/search");
    expect(init?.method).toBe("POST");
    expect(init?.headers).toMatchObject({ "Content-Type": "application/json" });
    expect(JSON.parse(String(init?.body))).toEqual({
      filter: {
        from: "2023-11-14T22:13:20.000Z",
        to: "2023-11-14T23:13:20.000Z",
        query: "service:checkout status:error",
      },
      page: { limit: 10 },
      sort: "timestamp",
    });
  });

  it("adds monitor filters and preserves the requested page", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(json([{ id: 42, name: "Checkout errors", overall_state: "Alert" }]));

    await expect(listMonitors({ ...secrets, name: "Checkout", tags: ["service:checkout", "team:platform"], groupStates: ["alert", "warn"], page: 2, pageSize: 50 })).resolves.toEqual({
      success: true,
      page: 2,
      pageSize: 50,
      items: [{ id: 42, name: "Checkout errors", overall_state: "Alert" }],
    });

    const [url] = fetchMock.mock.calls[0]!;
    const parsed = new URL(String(url));
    expect(parsed.pathname).toBe("/api/v1/monitor");
    expect(parsed.searchParams.get("name")).toBe("Checkout");
    expect(parsed.searchParams.get("tags")).toBe("service:checkout,team:platform");
    expect(parsed.searchParams.get("group_states")).toBe("alert,warn");
    expect(parsed.searchParams.get("page")).toBe("2");
    expect(parsed.searchParams.get("page_size")).toBe("50");
  });

  it("reports API errors, malformed JSON, and malformed response items", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(json({ errors: ["invalid application key"] }, 403))
      .mockResolvedValueOnce(new Response("not-json", { status: 502 }))
      .mockResolvedValueOnce(json({ series: ["not-an-object"] }));

    await expect(queryMetrics({ ...secrets, query: "avg:test{*}", from: 1, to: 2 })).rejects.toThrow(/invalid application key/);
    await expect(queryMetrics({ ...secrets, query: "avg:test{*}", from: 1, to: 2 })).rejects.toThrow(/Invalid JSON from Datadog/);
    await expect(queryMetrics({ ...secrets, query: "avg:test{*}", from: 1, to: 2 })).rejects.toThrow(/metric series item must be an object/);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
