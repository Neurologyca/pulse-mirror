// Runtime configuration, read once from process.env.
//
// The Engine credentials are optional at start-up: the backend can serve login
// and the history without them, and the Engine routes answer 503 until they are
// set. SESSION_SECRET is not optional outside development.

export interface Env {
  nodeEnv: string;
  port: number;
  sessionSecret: string;
  cookieSecure: boolean;
  engineBase: string | null;
  engineApiKey: string | null;
  engineUserRole: string | null;
  engineUserAudience: string | null;
  // Protocol groups never offered in the catalogue (comma-separated group pids).
  hiddenGroupPids: string[];
  // The account seeded in the in-memory user store at start-up. Null when unset
  // (then nobody can sign in until you plug in your own user store).
  demoUser: { email: string; password: string; displayName: string } | null;
  // OpenAI for the spoken questions. Null answers 503 on /api/openai-tts.
  openaiApiKey: string | null;
  // How many proxies in front of the backend append to X-Forwarded-For
  // (Express "trust proxy" hop count). req.ip, which keys the login limit, is
  // the address that many hops back. Default 0: the backend is reached directly
  // (local development). Set it to the real number of proxies in production;
  // never "true", or any client could fake its address.
  trustProxyHops: number;
}

const DEV_SESSION_SECRET = "dev-only-session-secret-change-me-0123456789";

function optional(value: string | undefined): string | null {
  const v = value?.trim();
  return v ? v : null;
}

function list(value: string | undefined): string[] {
  return (value ?? "").split(",").map((s) => s.trim()).filter(Boolean);
}

export function readEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const nodeEnv = source.NODE_ENV ?? "development";
  const isDev = nodeEnv === "development" || nodeEnv === "test";

  const sessionSecret = optional(source.SESSION_SECRET) ?? (isDev ? DEV_SESSION_SECRET : null);
  if (!sessionSecret || sessionSecret.length < 32) {
    throw new Error("SESSION_SECRET must be set to at least 32 characters outside development");
  }

  const engineBase = optional(source.ENGINE_BASE);
  const engineApiKey = optional(source.ENGINE_API_KEY);
  if ((engineBase === null) !== (engineApiKey === null)) {
    throw new Error("Set both ENGINE_BASE and ENGINE_API_KEY, or neither");
  }

  const demoEmail = optional(source.DEMO_USER_EMAIL);
  const demoPassword = optional(source.DEMO_USER_PASSWORD);
  if ((demoEmail === null) !== (demoPassword === null)) {
    throw new Error("Set both DEMO_USER_EMAIL and DEMO_USER_PASSWORD, or neither");
  }

  return {
    nodeEnv,
    port: Number(source.PORT ?? 3000),
    sessionSecret,
    // HTTPS in production; plain http in local development.
    cookieSecure: source.COOKIE_SECURE ? source.COOKIE_SECURE === "true" : !isDev,
    engineBase: engineBase?.replace(/\/+$/, "") ?? null,
    engineApiKey,
    engineUserRole: optional(source.ENGINE_USER_ROLE),
    engineUserAudience: optional(source.ENGINE_USER_AUDIENCE),
    hiddenGroupPids: list(source.HIDDEN_PROTOCOL_GROUP_PIDS),
    demoUser:
      demoEmail && demoPassword
        ? { email: demoEmail, password: demoPassword, displayName: optional(source.DEMO_USER_NAME) ?? "Demo" }
        : null,
    openaiApiKey: optional(source.OPENAI_API_KEY),
    trustProxyHops: readHops(source.TRUST_PROXY_HOPS),
  };
}

function readHops(value: string | undefined): number {
  const v = optional(value);
  if (v === null) return 0;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0 || n > 10) throw new Error("TRUST_PROXY_HOPS must be an integer from 0 to 10");
  return n;
}

export const ENV = Symbol("ENV");
