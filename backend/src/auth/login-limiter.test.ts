import { LoginLimiter } from "./login-limiter.js";

describe("LoginLimiter", () => {
  it("blocks after the maximum failures and unblocks when the window passes", () => {
    let now = 0;
    const limiter = new LoginLimiter(3, 1000, () => now);
    for (let i = 0; i < 3; i++) limiter.recordFailure("ip");
    expect(limiter.isBlocked("ip")).toBe(true);
    expect(limiter.isBlocked("other-ip")).toBe(false);
    now = 1001;
    expect(limiter.isBlocked("ip")).toBe(false);
  });

  it("forgets the failures after a successful login", () => {
    const limiter = new LoginLimiter(2, 1000, () => 0);
    limiter.recordFailure("ip");
    limiter.recordFailure("ip");
    limiter.reset("ip");
    expect(limiter.isBlocked("ip")).toBe(false);
  });
});
