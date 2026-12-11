import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpException,
  HttpStatus,
  Inject,
  Post,
  Res,
  Req,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import type { CookieOptions, Request, Response } from "express";
import { ENV, type Env } from "../config/env.js";
import { AuthGuard, CurrentUserId } from "./auth.guard.js";
import { LoginLimiter } from "./login-limiter.js";
import { verifyPassword } from "./passwords.js";
import { SESSION_COOKIE, SESSION_TTL_SECONDS, SessionService } from "./session.js";
import { toPublicUser, UsersRepository, type PublicUser, type UserRow } from "./users.repository.js";

// Minimal email + password auth with an httpOnly session cookie. Registration,
// password reset, SSO and roles are left to the integrator (see README, "Auth").
@Controller("auth")
export class AuthController {
  constructor(
    private readonly users: UsersRepository,
    private readonly sessions: SessionService,
    private readonly limiter: LoginLimiter,
    @Inject(ENV) private readonly env: Env,
  ) {}

  private cookieOptions(): CookieOptions {
    // Lax: the cookie travels on top-level navigation but not on cross-site
    // POSTs, which is what stops another site from acting as the user.
    return { httpOnly: true, secure: this.env.cookieSecure, sameSite: "lax", path: "/" };
  }

  private startSession(res: Response, user: UserRow): void {
    res.cookie(SESSION_COOKIE, this.sessions.sign(user.id), {
      ...this.cookieOptions(),
      maxAge: SESSION_TTL_SECONDS * 1000,
    });
  }

  @Post("login")
  @HttpCode(200)
  async login(
    @Body() body: { email?: unknown; password?: unknown },
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<PublicUser> {
    const email = typeof body?.email === "string" ? body.email.trim() : "";
    const password = typeof body?.password === "string" ? body.password : "";
    const key = req.ip ?? "unknown";

    if (this.limiter.isBlocked(key)) {
      throw new HttpException({ code: "E_TOO_MANY_ATTEMPTS" }, HttpStatus.TOO_MANY_REQUESTS);
    }

    const user = email && password ? await this.users.findByEmail(email) : null;
    const ok = await verifyPassword(user?.password_hash ?? null, password);
    if (!user || !ok) {
      this.limiter.recordFailure(key);
      throw new UnauthorizedException({ code: "E_INVALID_CREDENTIALS" });
    }

    this.limiter.reset(key);
    await this.users.touchLogin(user.id);
    this.startSession(res, user);
    return toPublicUser(user);
  }

  @Post("logout")
  @HttpCode(204)
  logout(@Res({ passthrough: true }) res: Response): void {
    res.clearCookie(SESSION_COOKIE, this.cookieOptions());
  }

  @Get("me")
  @UseGuards(AuthGuard)
  async me(@CurrentUserId() userId: string): Promise<PublicUser> {
    const user = await this.users.findById(userId);
    // A valid cookie for a deleted user is a signed-out user.
    if (!user) throw new UnauthorizedException({ code: "E_UNAUTHENTICATED" });
    return toPublicUser(user);
  }
}
