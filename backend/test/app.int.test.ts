import "reflect-metadata";
import { Test } from "@nestjs/testing";
import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { AppModule } from "../src/app.module.js";
import { hashPassword } from "../src/auth/passwords.js";
import { UsersRepository } from "../src/auth/users.repository.js";
import { readEnv } from "../src/config/env.js";
import { configureApp } from "../src/configure-app.js";

// The whole HTTP app with the in-memory stores and no Engine / OpenAI configured.
async function createApp(): Promise<NestExpressApplication> {
  const users = new UsersRepository();
  await users.create({
    email: "alex@example.com",
    displayName: "Alex",
    language: "en",
    passwordHash: await hashPassword("a-long-password"),
  });
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule.forRoot({ env: readEnv({ NODE_ENV: "test" }), users })],
  }).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({ bodyParser: false });
  configureApp(app);
  await app.init();
  return app;
}

describe("backend app", () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it("reports what is configured", async () => {
    const res = await request(app.getHttpServer()).get("/api/health").expect(200);
    expect(res.body).toEqual({ ok: true, engineConfigured: false, openaiConfigured: false });
  });

  it("refuses wrong credentials", async () => {
    const res = await request(app.getHttpServer())
      .post("/api/auth/login")
      .send({ email: "alex@example.com", password: "wrong-password" })
      .expect(401);
    expect(res.body.code).toBe("E_INVALID_CREDENTIALS");
  });

  it("signs in with a cookie, reads the user and signs out", async () => {
    const agent = request.agent(app.getHttpServer());
    await agent.get("/api/auth/me").expect(401);

    const login = await agent.post("/api/auth/login").send({ email: "ALEX@example.com", password: "a-long-password" }).expect(200);
    expect(login.body).toMatchObject({ email: "alex@example.com", displayName: "Alex", engineUserId: null });
    expect(login.headers["set-cookie"]?.[0]).toMatch(/HttpOnly/);

    await agent.get("/api/auth/me").expect(200);
    await agent.get("/api/history").expect(200, []);

    await agent.post("/api/auth/logout").expect(204);
    await agent.get("/api/auth/me").expect(401);
  });

  it("answers 503 on Engine routes and OpenAI routes while they are not configured", async () => {
    const agent = request.agent(app.getHttpServer());
    await agent.post("/api/auth/login").send({ email: "alex@example.com", password: "a-long-password" }).expect(200);

    const engine = await request(app.getHttpServer()).get("/engine/anything").expect(503);
    expect(engine.body.error.code).toBe("E_ENGINE_NOT_CONFIGURED");

    await agent.post("/api/openai-tts").send({ text: "hi" }).expect(503);
  });

  it("keeps the API behind the session", async () => {
    await request(app.getHttpServer()).get("/api/protocols").expect(401);
    await request(app.getHttpServer()).get("/api/history").expect(401);
  });
});
