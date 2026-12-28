import { describe, expect, it } from "vitest";
import { builtHostEnvironment, signInUrl } from "./built-host";

describe("builtHostEnvironment", () => {
  it("gives each run its own database, port and session secret", () => {
    expect(builtHostEnvironment("e2e", 5179)).toEqual({
      DATABASE_PATH: "e2e.db",
      PORT: "5179",
      SESSION_SECRET: "e2e-only-session-secret",
    });
  });
});

describe("signInUrl", () => {
  it("is the sign-in page on the port", () => {
    expect(signInUrl(5182)).toBe("http://localhost:5182/login");
  });
});
