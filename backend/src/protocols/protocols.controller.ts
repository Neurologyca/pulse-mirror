import { BadRequestException, Body, Controller, Get, HttpCode, Param, Post, UseGuards } from "@nestjs/common";
import { AuthGuard, CurrentUserId } from "../auth/auth.guard.js";
import { ProtocolsService, type EnrolResponse, type HistoryItem, type ProtocolCard } from "./protocols.service.js";

@Controller()
@UseGuards(AuthGuard)
export class ProtocolsController {
  constructor(private readonly protocols: ProtocolsService) {}

  @Get("protocols")
  list(): Promise<ProtocolCard[]> {
    return this.protocols.listProtocols();
  }

  // One enrolment per capture: Engine closes a position after one completed
  // capture, so measuring again means enrolling again (DevLab, "Measurement only").
  @Post("protocols/:pid/enrol")
  @HttpCode(201)
  enrol(@CurrentUserId() userId: string, @Param("pid") pid: string): Promise<EnrolResponse> {
    return this.protocols.enrol(userId, pid);
  }

  @Post("me/engine-user")
  @HttpCode(200)
  ensureEngineUser(@CurrentUserId() userId: string): Promise<{ engineUserId: string }> {
    return this.protocols.ensureEngineUserFor(userId);
  }

  // The interface language, which is also the interpretation's language
  // (narrative.language of the Engine person). The page calls it before enrol.
  @Post("me/language")
  @HttpCode(204)
  async setLanguage(@CurrentUserId() userId: string, @Body() body: { language?: unknown }): Promise<void> {
    const language = body?.language;
    if (language !== "en" && language !== "es") throw new BadRequestException({ code: "E_INVALID_BODY" });
    await this.protocols.setLanguage(userId, language);
  }

  @Get("history")
  history(@CurrentUserId() userId: string): Promise<HistoryItem[]> {
    return this.protocols.history(userId);
  }
}
