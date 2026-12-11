import { readCookie, SESSION_COOKIE, SessionService } from "./session.js";

const SECRET = "a-test-secret-that-is-long-enough-0123456789";

describe("SessionService", () => {
  it("round-trips a user id through a signed token", () => {
    const s = new SessionService(SECRET);
    expect(s.verify(s.sign("user-1"))).toBe("user-1");
  });

  it("rejects a token signed with another secret", () => {
    const other = new SessionService("another-secret-that-is-long-enough-987654321");
    expect(new SessionService(SECRET).verify(other.sign("user-1"))).toBeNull();
  });

  it("rejects garbage and missing tokens", () => {
    const s = new SessionService(SECRET);
    expect(s.verify("not-a-jwt")).toBeNull();
    expect(s.verify(undefined)).toBeNull();
  });

  it("reads the user from a Cookie header with several cookies", () => {
    const s = new SessionService(SECRET);
    const header = `a=1; ${SESSION_COOKIE}=${encodeURIComponent(s.sign("user-2"))}; b=2`;
    expect(s.userIdFromCookieHeader(header)).toBe("user-2");
    expect(s.userIdFromCookieHeader("a=1")).toBeNull();
    expect(s.userIdFromCookieHeader(null)).toBeNull();
  });
});

describe("readCookie", () => {
  it("does not match a cookie whose name only contains the wanted one", () => {
    expect(readCookie("x__session=1", SESSION_COOKIE)).toBeNull();
  });
});
