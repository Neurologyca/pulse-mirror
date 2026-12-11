import type { NestExpressApplication } from "@nestjs/platform-express";
import cookieParser from "cookie-parser";
import { SessionService } from "./auth/session.js";
import { ENV, type Env } from "./config/env.js";
import { UsersRepository } from "./auth/users.repository.js";
import { EngineService } from "./engine/engine.service.js";
import { engineProxyMiddleware } from "./engine/engine-proxy.js";
import { EnrolmentsRepository } from "./protocols/enrolments.repository.js";

// Everything about the Express app that wraps Nest, in one place, so the
// integration tests run exactly the production configuration.
export function configureApp(app: NestExpressApplication, opts: { engineFetch?: typeof fetch } = {}): void {
  const instance = app.getHttpAdapter().getInstance();
  instance.disable("x-powered-by");
  // Trust only the real proxy hops (TRUST_PROXY_HOPS), never any
  // X-Forwarded-For: with "true" a client could send its own and skip the
  // login limit.
  instance.set("trust proxy", app.get<Env>(ENV).trustProxyHops);

  // The Engine proxy goes FIRST, before any body parser: it streams the body
  // of /process-kpn-emo and the SSE itself.
  app.use(
    engineProxyMiddleware({
      engine: app.get(EngineService),
      sessions: app.get(SessionService),
      users: app.get(UsersRepository),
      enrolments: app.get(EnrolmentsRepository),
      fetch: opts.engineFetch,
    }),
  );

  app.useBodyParser("json", { limit: "1mb" });
  app.use(cookieParser());
  app.use((_req: unknown, res: { setHeader(n: string, v: string): void }, next: () => void) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    next();
  });
  app.setGlobalPrefix("api");
}
