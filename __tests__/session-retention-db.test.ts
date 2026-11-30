import { afterEach, describe, expect, it, vi } from "vitest";

const query = vi.hoisted(() => vi.fn());
const neon = vi.hoisted(() => vi.fn(() => query));
vi.mock("@neondatabase/serverless", () => ({ neon }));

const oldDatabaseUrl = process.env.DATABASE_URL;

describe("expired session storage cleanup", () => {
  afterEach(() => {
    if (oldDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = oldDatabaseUrl;
    query.mockReset();
    neon.mockClear();
  });

  it("deletes expired rows and returns the count without reading CSV content", async () => {
    process.env.DATABASE_URL = "postgresql://test.invalid/test";
    query.mockResolvedValue([{ deleted_count: 3 }]);
    const { purgeExpiredSessions } = await import("../lib/db");

    expect(await purgeExpiredSessions()).toBe(3);
    expect(neon).toHaveBeenCalledWith("postgresql://test.invalid/test");
    const statement = (query.mock.calls[0]?.[0] as TemplateStringsArray).join("");
    expect(statement).toContain("DELETE FROM link_sessions");
    expect(statement).toContain("expires_at <= NOW()");
    expect(statement).not.toContain("csv_data");
  });
});
