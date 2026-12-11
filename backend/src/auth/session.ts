import { JwtService } from "@nestjs/jwt";

// "__session" is also the only cookie some hosting rewrites (Firebase Hosting
// in front of Cloud Run, for example) forward to the backend.
export const SESSION_COOKIE = "__session";
export const SESSION_TTL_SECONDS = 12 * 60 * 60;

// The session is a signed JWT in an httpOnly cookie. The same check serves the
// Nest guard (Express request) and the Engine proxy's authorize (Fetch Request),
// so it only depends on the raw Cookie header.
export class SessionService {
  private readonly jwt: JwtService;

  constructor(secret: string) {
    this.jwt = new JwtService({ secret, signOptions: { algorithm: "HS256" } });
  }

  sign(userId: string): string {
    return this.jwt.sign({ sub: userId }, { expiresIn: SESSION_TTL_SECONDS });
  }

  verify(token: string | undefined | null): string | null {
    if (!token) return null;
    try {
      const payload = this.jwt.verify<{ sub?: unknown }>(token, { algorithms: ["HS256"] });
      return typeof payload.sub === "string" ? payload.sub : null;
    } catch {
      return null;
    }
  }

  userIdFromCookieHeader(header: string | null | undefined): string | null {
    return this.verify(readCookie(header, SESSION_COOKIE));
  }
}

export function readCookie(header: string | null | undefined, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() === name) {
      try {
        return decodeURIComponent(part.slice(eq + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}
