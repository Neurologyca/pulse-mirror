import { readEnv } from "./env.js";

describe("readEnv", () => {
  it("uses a development secret only in development", () => {
    expect(readEnv({ NODE_ENV: "development" }).sessionSecret.length).toBeGreaterThanOrEqual(32);
    expect(() => readEnv({ NODE_ENV: "production" })).toThrow(/SESSION_SECRET/);
  });

  it("requires both Engine variables or neither", () => {
    expect(() => readEnv({ ENGINE_BASE: "https://engine" })).toThrow(/both/);
    expect(readEnv({}).engineBase).toBeNull();
    expect(readEnv({ ENGINE_BASE: "https://engine/", ENGINE_API_KEY: "k" }).engineBase).toBe("https://engine");
  });

  it("requires both demo user variables or neither", () => {
    expect(() => readEnv({ DEMO_USER_EMAIL: "a@b.c" })).toThrow(/DEMO_USER/);
    expect(readEnv({}).demoUser).toBeNull();
    expect(readEnv({ DEMO_USER_EMAIL: "a@b.c", DEMO_USER_PASSWORD: "p" }).demoUser).toEqual({
      email: "a@b.c",
      password: "p",
      displayName: "Demo",
    });
  });

  it("reads the hidden protocol groups as a list", () => {
    expect(readEnv({}).hiddenGroupPids).toEqual([]);
    expect(readEnv({ HIDDEN_PROTOCOL_GROUP_PIDS: " a, b ,," }).hiddenGroupPids).toEqual(["a", "b"]);
  });

  it("trusts a fixed number of proxy hops, never any X-Forwarded-For", () => {
    expect(readEnv({}).trustProxyHops).toBe(0);
    expect(readEnv({ TRUST_PROXY_HOPS: "1" }).trustProxyHops).toBe(1);
    expect(() => readEnv({ TRUST_PROXY_HOPS: "true" })).toThrow(/TRUST_PROXY_HOPS/);
  });

  it("marks cookies secure outside development", () => {
    expect(readEnv({}).cookieSecure).toBe(false);
    expect(readEnv({ NODE_ENV: "production", SESSION_SECRET: "x".repeat(40) }).cookieSecure).toBe(true);
  });
});
