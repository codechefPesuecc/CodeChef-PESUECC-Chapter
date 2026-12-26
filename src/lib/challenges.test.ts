import { afterEach, describe, it, expect, vi } from "vitest";
import { formatClock } from "../components/cp-arena/mockData";
import {
  parseTimeLimitMs,
  parseMemoryLimitBytes,
  todayStr,
  isReleased,
  challengeStatus,
  toPublicContent,
  type Challenge,
} from "./challenges";

// These cover the pure helpers only. The readers (getDailyChallenge, …) hit the
// database and are exercised by the end-to-end/seed flow, not unit tests.

describe("parseTimeLimitMs", () => {
  it("parses seconds and milliseconds", () => {
    expect(parseTimeLimitMs("1s")).toBe(1000);
    expect(parseTimeLimitMs("2 s")).toBe(2000);
    expect(parseTimeLimitMs("500ms")).toBe(500);
    expect(parseTimeLimitMs("1.5s")).toBe(1500);
  });

  it("falls back when absent or unparseable", () => {
    expect(parseTimeLimitMs(undefined)).toBe(2000);
    expect(parseTimeLimitMs("abc")).toBe(2000);
    expect(parseTimeLimitMs(undefined, 3000)).toBe(3000);
  });
});

describe("parseMemoryLimitBytes", () => {
  it("parses binary units (MB == MiB)", () => {
    expect(parseMemoryLimitBytes("256 MB", 0)).toBe(256 * 1024 * 1024);
    expect(parseMemoryLimitBytes("256MiB", 0)).toBe(256 * 1024 * 1024);
    expect(parseMemoryLimitBytes("512m", 0)).toBe(512 * 1024 * 1024);
    expect(parseMemoryLimitBytes("1g", 0)).toBe(1024 ** 3);
  });

  it("falls back when absent or unparseable", () => {
    expect(parseMemoryLimitBytes(undefined, 42)).toBe(42);
    expect(parseMemoryLimitBytes("nope", 42)).toBe(42);
  });
});

describe("daily challenge release in India", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("switches to the new year at midnight IST", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2025-12-31T18:29:59.999Z"));
    expect(todayStr()).toBe("2025-12-31");
    vi.setSystemTime(new Date("2025-12-31T18:30:00.000Z"));
    expect(todayStr()).toBe("2026-01-01");
  });

  it.each([
    { date: null, status: "pool", released: false },
    { date: "2025-12-31", status: "past", released: true },
    { date: "2026-01-01", status: "live", released: true },
    { date: "2026-01-02", status: "scheduled", released: false },
  ])("classifies $date as $status", ({ date, status, released }) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2025-12-31T18:30:00Z"));
    expect(challengeStatus({ date })).toBe(status);
    expect(isReleased({ date })).toBe(released);
  });
});

describe("formatClock", () => {
  it.each([
    [-1, "00:00"],
    [0, "00:00"],
    [59.9, "00:59"],
    [60, "01:00"],
    [65, "01:05"],
    [6001, "100:01"],
  ] as const)("formats %s seconds as %s", (seconds, expected) => {
    expect(formatClock(seconds)).toBe(expected);
  });
});

describe("toPublicContent", () => {
  it("strips hidden tests and the checker", () => {
    const full: Challenge = {
      slug: "sample",
      title: "Sample",
      difficulty: "Easy",
      tags: ["x"],
      date: "2026-01-01",
      statement: "…",
      samples: [{ input: "1", output: "2" }],
      contentHtml: {
        statement: "<p>…</p>",
        inputFormat: "",
        outputFormat: "",
        constraints: "",
        sampleExplanations: [],
      },
      checker: { type: "token" },
      tests: [{ input: "3", output: "4" }],
    };
    const pub = toPublicContent(full);
    expect(pub).not.toHaveProperty("tests");
    expect(pub).not.toHaveProperty("checker");
    expect(pub.slug).toBe("sample");
    expect(pub.samples).toHaveLength(1);
    expect(pub.contentHtml.statement).toBe("<p>…</p>");
  });
});
