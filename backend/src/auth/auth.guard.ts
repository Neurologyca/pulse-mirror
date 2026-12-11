import {
  createParamDecorator,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import type { Request } from "express";
import { SessionService } from "./session.js";
import { UsersRepository } from "./users.repository.js";

export interface AuthedRequest extends Request {
  userId?: string;
}

// A valid cookie is not enough: the user is read on every request, so a
// deleted account is signed out at once (not when its cookie expires).
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly sessions: SessionService,
    private readonly users: UsersRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthedRequest>();
    const userId = this.sessions.userIdFromCookieHeader(req.headers.cookie);
    if (!userId) throw new UnauthorizedException({ code: "E_UNAUTHENTICATED" });
    const user = await this.users.findById(userId);
    if (!user) throw new UnauthorizedException({ code: "E_UNAUTHENTICATED" });
    req.userId = userId;
    return true;
  }
}

export const CurrentUserId = createParamDecorator((_data: unknown, context: ExecutionContext): string => {
  const req = context.switchToHttp().getRequest<AuthedRequest>();
  if (!req.userId) throw new UnauthorizedException({ code: "E_UNAUTHENTICATED" });
  return req.userId;
});
