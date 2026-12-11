import type { IncomingMessage, ServerResponse } from "node:http";
import { createEngineProxy, ownsAll } from "@neurologyca/capture-server";
import { toNodeListener } from "@neurologyca/capture-server/node";
import type { SessionService } from "../auth/session.js";
import type { UsersRepository } from "../auth/users.repository.js";
import type { EnrolmentsRepository } from "../protocols/enrolments.repository.js";
import type { EngineService } from "./engine.service.js";

export const ENGINE_MOUNT_PATH = "/engine";

type NodeMiddleware = (req: IncomingMessage, res: ServerResponse, next: (err?: unknown) => void) => void;

// The browser's SDK calls /engine/* with no token; this proxy adds the
// tenant's token and forwards only the 13 SDK routes. It must be mounted
// before any body parser: it reads the body itself.
//
// The tenant token reaches the whole tenant, so authorize is the boundary:
// a signed-in user, and every id in the route (enrolment and person) theirs.
export function engineProxyMiddleware(deps: {
  engine: EngineService;
  sessions: SessionService;
  users: UsersRepository;
  enrolments: EnrolmentsRepository;
  fetch?: typeof fetch;
}): NodeMiddleware {
  const { engine, sessions, users, enrolments } = deps;

  const listener =
    engine.baseUrl && engine.tokens
      ? toNodeListener(
          createEngineProxy({
            baseUrl: engine.baseUrl,
            tokens: engine.tokens,
            mountPath: ENGINE_MOUNT_PATH,
            fetch: deps.fetch,
            onError: (ctx) => console.error("[engine proxy]", ctx),
            authorize: async (req, route) => {
              const userId = sessions.userIdFromCookieHeader(req.headers.get("cookie"));
              if (!userId) return false;
              const user = await users.findById(userId);
              if (!user) return false;
              return ownsAll(route, {
                // The position is part of the enrolment: owning the enrolment
                // is what matters, whatever position of it is captured.
                userProtocol: (userProtocolId) => enrolments.ownsUserProtocol(userId, userProtocolId),
                user: async (engineUserId) => user.engine_external_id !== null && engineUserId === user.engine_external_id,
              });
            },
          }),
        )
      : null;

  return (req, res, next) => {
    const url = req.url ?? "";
    if (url !== ENGINE_MOUNT_PATH && !url.startsWith(`${ENGINE_MOUNT_PATH}/`)) return next();
    if (!listener) {
      res.statusCode = 503;
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ error: { code: "E_ENGINE_NOT_CONFIGURED", message: "Engine is not configured" } }));
      return;
    }
    listener(req, res, next);
  };
}
