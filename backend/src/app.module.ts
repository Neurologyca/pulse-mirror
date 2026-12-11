import { Controller, Get, Module, type DynamicModule } from "@nestjs/common";
import { OpenAiController, TTS_LIMITER } from "./ai/openai.controller.js";
import { OpenAiService } from "./ai/openai.service.js";
import { ENV, type Env } from "./config/env.js";
import { AuthController } from "./auth/auth.controller.js";
import { AuthGuard } from "./auth/auth.guard.js";
import { LoginLimiter } from "./auth/login-limiter.js";
import { SessionService } from "./auth/session.js";
import { UsersRepository } from "./auth/users.repository.js";
import { EngineService } from "./engine/engine.service.js";
import { EnrolmentsRepository } from "./protocols/enrolments.repository.js";
import { ProtocolsController } from "./protocols/protocols.controller.js";
import { ProtocolsService } from "./protocols/protocols.service.js";

@Controller("health")
class HealthController {
  constructor(
    private readonly engine: EngineService,
    private readonly openai: OpenAiService,
  ) {}

  @Get()
  health(): { ok: true; engineConfigured: boolean; openaiConfigured: boolean } {
    return { ok: true, engineConfigured: this.engine.configured, openaiConfigured: this.openai.configured };
  }
}

export interface AppDeps {
  env: Env;
  // Persistence seams: pass your own implementations (same public methods) to
  // replace the in-memory stores. Tests inject fakes here too.
  users?: UsersRepository;
  enrolments?: EnrolmentsRepository;
  // Tests inject a fake Engine / OpenAI fetch.
  engineFetch?: typeof fetch;
  openaiFetch?: typeof fetch;
}

@Module({})
export class AppModule {
  static forRoot(deps: AppDeps): DynamicModule {
    const sessions = new SessionService(deps.env.sessionSecret);
    const users = deps.users ?? new UsersRepository();
    const enrolments = deps.enrolments ?? new EnrolmentsRepository();
    const engine = new EngineService(deps.env, deps.engineFetch);

    return {
      module: AppModule,
      controllers: [AuthController, ProtocolsController, OpenAiController, HealthController],
      providers: [
        { provide: ENV, useValue: deps.env },
        { provide: SessionService, useValue: sessions },
        { provide: UsersRepository, useValue: users },
        { provide: EnrolmentsRepository, useValue: enrolments },
        { provide: EngineService, useValue: engine },
        { provide: LoginLimiter, useValue: new LoginLimiter() },
        { provide: ProtocolsService, useValue: new ProtocolsService(engine, users, enrolments, deps.env) },
        { provide: OpenAiService, useValue: new OpenAiService(deps.env, deps.openaiFetch) },
        // Per user every 10 minutes: the spoken questions of several sessions
        // (the front caches the audio).
        { provide: TTS_LIMITER, useValue: new LoginLimiter(300, 10 * 60 * 1000) },
        AuthGuard,
      ],
    };
  }
}
