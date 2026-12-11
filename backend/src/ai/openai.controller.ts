import { Body, Controller, HttpCode, HttpException, HttpStatus, Inject, Post, UseGuards } from "@nestjs/common";
import { AuthGuard, CurrentUserId } from "../auth/auth.guard.js";
import { LoginLimiter } from "../auth/login-limiter.js";
import { OpenAiService } from "./openai.service.js";

// DI token for the per-user call limit (a limiter that counts every call).
export const TTS_LIMITER = Symbol("TTS_LIMITER");

@Controller()
@UseGuards(AuthGuard)
export class OpenAiController {
  constructor(
    private readonly openai: OpenAiService,
    @Inject(TTS_LIMITER) private readonly ttsLimiter: LoginLimiter,
  ) {}

  @Post("openai-tts")
  @HttpCode(200)
  speech(@CurrentUserId() userId: string, @Body() body: unknown): Promise<{ audio: string }> {
    count(this.ttsLimiter, userId);
    return this.openai.speech(body);
  }
}

function count(limiter: LoginLimiter, userId: string): void {
  if (limiter.isBlocked(userId)) {
    throw new HttpException({ code: "E_TOO_MANY_REQUESTS" }, HttpStatus.TOO_MANY_REQUESTS);
  }
  limiter.recordFailure(userId);
}
