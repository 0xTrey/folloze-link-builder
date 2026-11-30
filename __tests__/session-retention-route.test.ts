import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const purgeExpiredSessions = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db", () => ({ purgeExpiredSessions }));

const oldCronSecret = process.env.CRON_SECRET;

describe("GET /api/internal/prune-expired-sessions", () => {
  beforeEach(() => {
    purgeExpiredSessions.mockReset();
    delete process.env.CRON_SECRET;
  });

  afterEach(() => {
    if (oldCronSecret === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = oldCronSecret;
  });

  it("fails closed when the cron secret is missing", async () => {
    const { GET } = await import("../app/api/internal/prune-expired-sessions/route");
    const response = await GET(new Request("http://localhost/api/internal/prune-expired-sessions"));
    expect(response.status).toBe(503);
    expect(purgeExpiredSessions).not.toHaveBeenCalled();
  });

  it("rejects unauthenticated requests before touching session rows", async () => {
    process.env.CRON_SECRET = "test-only-secret";
    const { GET } = await import("../app/api/internal/prune-expired-sessions/route");
    const response = await GET(new Request("http://localhost/api/internal/prune-expired-sessions", {
      headers: { authorization: "Bearer wrong-secret" },
    }));
    expect(response.status).toBe(401);
    expect(purgeExpiredSessions).not.toHaveBeenCalled();
  });

  it("runs the purge once for an authorized cron request", async () => {
    process.env.CRON_SECRET = "test-only-secret";
    purgeExpiredSessions.mockResolvedValue(4);
    const { GET } = await import("../app/api/internal/prune-expired-sessions/route");
    const response = await GET(new Request("http://localhost/api/internal/prune-expired-sessions", {
      headers: { authorization: "Bearer test-only-secret" },
    }));
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toContain("no-store");
    expect(await response.json()).toEqual({ deleted: 4 });
    expect(purgeExpiredSessions).toHaveBeenCalledTimes(1);
  });

  it("does not disclose database errors", async () => {
    process.env.CRON_SECRET = "test-only-secret";
    purgeExpiredSessions.mockRejectedValue(new Error("database detail"));
    const { GET } = await import("../app/api/internal/prune-expired-sessions/route");
    const response = await GET(new Request("http://localhost/api/internal/prune-expired-sessions", {
      headers: { authorization: "Bearer test-only-secret" },
    }));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "Cleanup failed" });
  });
});
