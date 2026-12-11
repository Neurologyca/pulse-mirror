import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { AppModule } from "./app.module.js";
import { hashPassword } from "./auth/passwords.js";
import { UsersRepository } from "./auth/users.repository.js";
import { configureApp } from "./configure-app.js";
import { readEnv } from "./config/env.js";

async function bootstrap(): Promise<void> {
  // Reads backend/.env when it exists (Node >= 20.12); real environment
  // variables win over the file.
  try {
    process.loadEnvFile();
  } catch {
    // No .env: configuration comes from the environment only.
  }
  const env = readEnv();
  // bodyParser: false, so the Engine proxy can be mounted before the JSON
  // parser (configureApp registers it afterwards).
  const app = await NestFactory.create<NestExpressApplication>(AppModule.forRoot({ env }), { bodyParser: false });
  configureApp(app);

  // The in-memory user store starts empty: seed the demo account from .env.
  if (env.demoUser) {
    await app.get(UsersRepository).create({
      email: env.demoUser.email,
      displayName: env.demoUser.displayName,
      language: "en",
      passwordHash: await hashPassword(env.demoUser.password),
    });
    console.log(`[backend] demo user ready: ${env.demoUser.email}`);
  } else {
    console.warn("[backend] DEMO_USER_EMAIL / DEMO_USER_PASSWORD not set: nobody can sign in");
  }

  await app.listen(env.port, "0.0.0.0");
  console.log(
    `[backend] listening on :${env.port} (engine ${env.engineBase ? "configured" : "NOT configured"}, ` +
      `openai ${env.openaiApiKey ? "configured" : "not configured"})`,
  );
}

bootstrap().catch((err) => {
  console.error(err);
  process.exit(1);
});
