import { describe, expect, it } from "vitest";
import {
  bombadilArgs,
  DEFAULT_TIME_LIMIT,
  EXPLORE_DATABASE,
  EXPLORE_PORT,
  EXPLORE_TRACE,
  hostEnvironment,
  origin,
  timeLimit,
} from "./plan";

describe("timeLimit", () => {
  it.each([undefined, "", "  "])("is the default for %o", (value) => {
    expect(timeLimit(value)).toBe(DEFAULT_TIME_LIMIT);
  });

  it.each(["30s", "10m", "2h", "1d", " 5m "])("takes %o", (value) => {
    expect(timeLimit(value)).toBe(value.trim());
  });

  it.each(["10", "m", "0m", "1.5m", "10 m", "10min", "-1m", "x10m"])(
    "refuses %o",
    (value) => {
      expect(() => timeLimit(value)).toThrow(
        `"${value.trim()}" is not a time limit`
      );
    }
  );
});

describe("the host it explores", () => {
  it("is served on its own port from its own database", () => {
    expect(hostEnvironment()).toEqual({
      DATABASE_PATH: EXPLORE_DATABASE,
      PORT: String(EXPLORE_PORT),
      SESSION_SECRET: expect.stringMatching(/\S/),
    });
    expect(EXPLORE_DATABASE).not.toBe("data.db");
    expect(EXPLORE_DATABASE).not.toBe("e2e.db");
  });

  it("starts on the sign-in page", () => {
    expect(origin()).toBe(`http://localhost:${EXPLORE_PORT}/login`);
  });
});

describe("bombadilArgs", () => {
  it("explores headless with the spec, stopping at the first failure or the limit", () => {
    expect(bombadilArgs("scripts/explore/spec.ts", "2m")).toEqual([
      "browser",
      "test",
      origin(),
      "scripts/explore/spec.ts",
      "--headless",
      "--no-sandbox",
      "--no-screenshots",
      "--exit-on-violation",
      "--time-limit",
      "2m",
      "--output-path",
      EXPLORE_TRACE,
      "--output-path-overwrite",
    ]);
  });
});
