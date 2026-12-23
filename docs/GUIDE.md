# Pulse Mirror: Engine 2.0 integration guide

## General description

This repository is a working starter for integrating **Neurologyca Engine 2.0** in a web app.
It is a trimmed copy of Pulse (the Kopernica Pulse web app) that keeps only the Engine 2.0 flow:

1. **Sign in** (email and password, session cookie).
2. **Catalogue**: the published protocols of your Engine tenant.
3. **Capture**: baseline (calibration) plus the protocol steps, recorded in the browser with the
   `@neurologyca/capture` SDK.
4. **Results**: indicators (HCIs), timeline, circumplex and Engine's interpretation.
5. **History** of the user's sessions.
6. **Spoken questions**: optional OpenAI voice for the capture questions, active only when you
   set an OpenAI key in the backend (otherwise the browser's own voice reads them).

There is no AI chat: if you want one, see [Adding your own AI chat](#adding-your-own-ai-chat).

It is meant as a starting point: persistence, user management and deployment are yours to build.
The parts you are expected to replace are marked in the code with `Persistence seam`.

### Architecture

```
Browser (React + Vite)                     backend/ (NestJS)                    Engine 2.0
─────────────────────                      ─────────────────                    ──────────
LoginModal ──────── POST /api/auth/login ──► AuthController ─┐
ProtocolCatalog ─── GET  /api/protocols ───► ProtocolsService ├─ EngineService ──► catalogue, kit,
CapturePage ─────── POST /api/protocols/:pid/enrol ──────────┘   (API key here)    people, enrolments
  @neurologyca/capture ── /engine/* ──────► Engine proxy (session + ownsAll) ──► 13 SDK routes
Results2Page ────── /engine/* (results, analyze)
SessionsPage ────── GET  /api/history
speech.ts ───────── POST /api/openai-tts ──► OpenAiService (optional) ──► OpenAI
```

Key rules this design enforces:

- **The Engine API key never reaches the browser.** It lives in `backend/.env`. The browser calls
  `/engine/*` without a token; the backend proxy adds the tenant token.
- **The proxy is the security boundary.** Every `/engine/*` request needs a signed-in user, and
  every id in the route (enrolment, Engine person) must belong to that user
  (`backend/src/engine/engine-proxy.ts`, `ownsAll`).
- **Never invent Engine ids or URLs in the front.** The backend builds the SDK configuration per
  protocol (`buildTenantKit`) and returns it from `enrol`.
- **One enrolment per capture.** Measuring again means enrolling again.
- **The interpretation is billed per generation.** The front asks for it once and caches the
  outcome (`src/engine2/results/askInterpretation.ts`).

## Setup

### Requirements

- **Node 22.12 or newer** (raised for `@neurologyca/circumplex` 2.0; 2.1 needs only 18).
- **Registry token** for the private `@neurologyca/*` packages (GitHub Packages). Neurologyca gives
  it with the invitation. It is not the Engine API key.
- **Engine credentials** from DevLab: the Engine URL (your integration kit) and the API key (your
  account). Without them the app starts, but the catalogue and capture answer
  `503 E_ENGINE_NOT_CONFIGURED`.
- Chrome or Edge with a camera and microphone.

### 1. Frontend

```bash
cp .env.example .env          # put the registry token in NODE_AUTH_TOKEN
# Export the token to this shell; the backend install (step 2) reuses it
export NODE_AUTH_TOKEN="$(grep '^NODE_AUTH_TOKEN=' .env | cut -d= -f2- | tr -d '\r"')"
npm install
```

```powershell
# PowerShell equivalent of the export line
$env:NODE_AUTH_TOKEN = ((Select-String -Path .env -Pattern '^NODE_AUTH_TOKEN=(.*)$').Matches[0].Groups[1].Value).Trim('"')
```

`.npmrc` (committed in the root and in `backend/`, no secret) maps `@neurologyca` to GitHub
Packages and reads `NODE_AUTH_TOKEN` from the **shell environment**, never from `.env`. A `404` or
`401` on `npm install` means the token is not exported, or is missing or has no access.
`npm run setup` is an alternative for the frontend only: it reads the token from `.env` itself
(through `npx dotenv-cli`).

### 2. Backend

```bash
cd backend
cp .env.example .env          # fill ENGINE_BASE, ENGINE_API_KEY and the DEMO_USER_* account
npm install                   # same terminal as step 1, so the token is already exported
npm run build
npm start                     # reads backend/.env, listens on :3000
```

`npm run dev` runs the backend in watch mode instead. Check it with
`curl http://localhost:3000/api/health`, which answers
`{ ok, engineConfigured, openaiConfigured }`.

### 3. Run

```bash
npm run dev                   # at the repo root, http://localhost:5173
```

Vite proxies `/api` and `/engine` to the backend (`VITE_BACKEND_PROXY_TARGET`, default
`http://localhost:3000`), so the page and the API share one origin and the session cookie just
works. Sign in with `DEMO_USER_EMAIL` / `DEMO_USER_PASSWORD`.

### Environment variables

**Frontend (`.env`)**

| Variable | Required | Purpose |
| --- | --- | --- |
| `NODE_AUTH_TOKEN` | For install | Registry token for `@neurologyca/*` (only `npm install`) |
| `VITE_BACKEND_PROXY_TARGET` | No | Backend URL for the dev proxy (default `http://localhost:3000`) |
| `VITE_PROXY_BASE_URL` | No | Prefix of the spoken-question calls (default `/api`) |
| `VITE_APP_VERSION` | No | Version label on the welcome page |
| `VITE_DEV_EMAIL` / `VITE_DEV_PASSWORD` | No | Dev-only "Sign in as dev" button. Vite inlines `VITE_*` in the bundle: never set them in production |

**Backend (`backend/.env`)**

| Variable | Required | Purpose |
| --- | --- | --- |
| `ENGINE_BASE` / `ENGINE_API_KEY` | Yes, for Engine | Engine URL and API key (both or neither) |
| `DEMO_USER_EMAIL` / `DEMO_USER_PASSWORD` / `DEMO_USER_NAME` | Yes, to sign in | Account seeded in the in-memory user store at start-up |
| `SESSION_SECRET` | Outside development | Signs the session cookie (32+ characters) |
| `OPENAI_API_KEY` | No | OpenAI voice for the spoken questions |
| `ENGINE_USER_ROLE` / `ENGINE_USER_AUDIENCE` | No | Role and audience for the people created in Engine |
| `HIDDEN_PROTOCOL_GROUP_PIDS` | No | Comma-separated protocol group pids never offered |
| `PORT`, `NODE_ENV`, `TRUST_PROXY_HOPS`, `COOKIE_SECURE` | No | Server settings |

### Optional features (bring your own keys)

- **OpenAI voice** (`OPENAI_API_KEY`): reads the capture questions aloud with OpenAI TTS. Without
  it the browser's own voice reads them: the capture is never blocked. The key stays on the
  server; every input is capped and rate limited per user (`backend/src/ai/`).

## Backend API

| Route | What it does |
| --- | --- |
| `POST /api/auth/login` | `{ email, password }` → user, sets the `__session` cookie (httpOnly, SameSite=Lax). 401 `E_INVALID_CREDENTIALS`, 429 `E_TOO_MANY_ATTEMPTS` |
| `POST /api/auth/logout` | Clears the cookie |
| `GET /api/auth/me` | The signed-in user |
| `GET /api/protocols` | Published protocols of the tenant (Baseline and hidden groups excluded) |
| `POST /api/protocols/:pid/enrol` | Enrols the user, returns the pair (`userProtocolId`, `protocolMechanicId`), the SDK tenant config and `interpreted` |
| `POST /api/me/engine-user` | Creates the user's Engine person if needed (before the first baseline) |
| `POST /api/me/language` | `{ language: "en" \| "es" }`: interface language, also the interpretation's language in Engine |
| `GET /api/history` | The user's captures, newest first, joined with Engine's state |
| `POST /api/openai-tts` | Spoken questions, MP3 in base64 (503 without `OPENAI_API_KEY`) |
| `GET /api/health` | `{ ok, engineConfigured, openaiConfigured }` |
| `/engine/*` | Engine proxy: the SDK routes only, with the tenant token |

## Where to plug in your own pieces

### Persistence (your database)

The backend keeps users and enrolments **in memory**: everything is lost on restart. Two classes
hold all persistence, both marked `Persistence seam`:

- `backend/src/auth/users.repository.ts` (`UsersRepository`): users, password hashes, language and
  the Engine person id (`engine_external_id`).
- `backend/src/protocols/enrolments.repository.ts` (`EnrolmentsRepository`): which enrolments belong
  to which user. **This is what the Engine proxy checks** before forwarding a request.

Replace them with classes that keep the same public methods and pass them in `AppModule.forRoot`
(`backend/src/app.module.ts`, `users` and `enrolments` in `AppDeps`). Keep two guarantees:

- `claimEngineExternalId` must be atomic (set only when empty), so two concurrent first enrolments
  never create two Engine people for one user.
- `ownsUserProtocol` must answer from your data, never from the request.

### Auth

Only email + password sign-in exists, with one seeded account. Registration, password reset, SSO and
roles are yours. The session is a signed JWT in an httpOnly cookie (`backend/src/auth/session.ts`);
`AuthGuard` reads the user on every request, so deleting a user signs them out at once. If you
replace the session mechanism, keep the Engine proxy's `authorize` in step with it.

### Deployment

Serve the frontend build (`npm run build`, output in `dist/`) and the backend on the **same origin**
(`/api` and `/engine` routed to the backend), so the session cookie works without CORS. Then:

- set `SESSION_SECRET`, `NODE_ENV=production` and the real `TRUST_PROXY_HOPS`;
- make sure your proxy does not cut long requests: the Engine event stream (`/engine/stream/*`) stays
  open for the whole capture, and `/analyze` can take more than a minute;
- `backend/Dockerfile` builds a container (the registry token is a BuildKit secret).

## Adding your own AI chat

The starter has no chat. If you want one (for example, questions about a result), build it with
your own LLM provider and key, following the same pattern as the spoken questions:

1. **Backend route.** Add a method next to `speech()` in `backend/src/ai/openai.service.ts` (or a
   service for your provider) and a `@Post("chat")` route in `openai.controller.ts`, behind
   `AuthGuard`, with its own `LoginLimiter` (wire it in `app.module.ts` like `TTS_LIMITER`). The
   key lives only in `backend/.env`.
2. **Server-side limits.** Fix the model on the server (never take it from the request), cap the
   number of messages, their length and the reply tokens, and validate each role. Any signed-in
   user can reach the route and every call is billed.
3. **Grounding.** Give the model Engine's interpretation of the session, not raw indicators. The
   results page already reads it (`Results2Page.tsx`, `askInterpretation`); reuse that text in your
   system prompt instead of calling `analyze()` again, which is billed per generation.
4. **Front.** Call your route from the browser with `fetch` and `credentials: 'include'` (same
   origin, the session cookie authenticates it). Never call the provider directly from the
   browser and never put its key in a `VITE_*` variable.
5. **Wording.** Engine interprets, it does not diagnose: keep clinical or diagnostic language and
   raw scores out of the replies, and keep the crisis help visible for wellness protocols.

```ts
// backend/src/ai/openai.service.ts (sketch)
async chat(messages: { role: "system" | "user" | "assistant"; content: string }[]) {
  const res = await this.call("/chat/completions", {
    model: "gpt-4o-mini",          // fixed on the server
    max_completion_tokens: 1_500,
    messages,                      // validated and capped before this call
  });
  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? "";
}
```

## Best practices

- Never put the Engine API key, an LLM key or any secret in a `VITE_*` variable: Vite inlines
  them in the bundle.
- Decide how to draw a capture step from `describeStep` (`src/engine2/capture/classifyStep.ts`),
  never from the step type's name.
- Do not call `analyze()` again on every page load: each generation is billed
  (`src/engine2/results/askInterpretation.ts`).
- Wellness results always show the crisis help, chosen by the protocol's context, never by its name.
- Read the official documentation before changing the capture flow: https://labs.kopernica.io/docs

## Relevant code

| What | Where |
| --- | --- |
| Routes | `src/App.tsx` |
| Backend calls from the browser | `src/engine2/backendClient.ts` |
| Catalogue and start modal | `src/engine2/components/ProtocolCatalog.tsx`, `ProtocolStartModal.tsx` |
| Capture flow | `src/pages/CapturePage.tsx`, `src/engine2/capture/` |
| Baseline | `src/engine2/baseline.ts`, `src/engine2/components/BaselineCaptureModal2.tsx` |
| Results | `src/pages/Results2Page.tsx`, `src/engine2/results/`, `src/engine2/resultsClient.ts` |
| Enrolment and Engine people | `backend/src/protocols/protocols.service.ts` |
| Engine credentials and caches | `backend/src/engine/engine.service.ts` |
| Engine proxy | `backend/src/engine/engine-proxy.ts` |

Starting a capture from the browser, in short (`CapturePage.tsx`):

```ts
const enrolment = await backendClient.enrol(protocolPid)   // backend creates person + enrolment
// enrolment.tenant, with engineBaseUrl '/engine' and the transcription settings of the plan
const client = createProtocolClient({ tenant, onWarning, onError })
// client.captureProtocol(...) records the steps against userProtocolId / protocolMechanicId
// through /engine/*, then the results page reads /results and asks /analyze once.
```

## Dependencies and folder structure

**Frontend**: React 18, TypeScript, Vite 6, Tailwind 3, Zustand, react-router 6, i18next (en/es),
framer-motion, Plotly (circumplex), `@neurologyca/capture` 0.45.0 (exact, pinned with
`@neurologyca/capture-server` 0.20.1 in the backend), `@neurologyca/circumplex`,
`@vladmandic/face-api` (face centering step), driver.js (first-visit tour).

**Backend**: NestJS 10, `@neurologyca/capture-server`, argon2, `@nestjs/jwt`.

```
.
├── index.html, vite.config.ts, tailwind.config.cjs, tsconfig*.json
├── .env.example, .npmrc
├── Pulse-v1-StyleGuide.md        design system (tokens, components, accessibility)
├── docs/GUIDE.md                 this guide
├── public/                       fonts, illustrations, face-api model
├── src/
│   ├── App.tsx, main.tsx
│   ├── pages/                    Welcome, Dashboard, GuidedSessions, Capture, Results2, Sessions, NotFound
│   ├── layouts/AppLayout.tsx     sidebar shell
│   ├── components/               login, settings, privacy, results charts, camera centering
│   ├── engine2/                  Engine 2.0 client side: backend client, auth, capture, results
│   ├── lib/                      shared helpers: camera, TTS player, date format, results store
│   ├── store/                    Zustand stores (auth, capture, devices, home contexts, theme)
│   ├── i18n/                     en.json, es.json
│   └── test/                     Vitest unit tests
└── backend/
    ├── src/
    │   ├── auth/                 login, session cookie, guard, in-memory users (seam)
    │   ├── protocols/            catalogue, enrol, history, in-memory enrolments (seam)
    │   ├── engine/               Engine credentials, caches and the /engine proxy
    │   ├── ai/                   optional OpenAI TTS (spoken questions)
    │   └── config/env.ts         configuration
    ├── test/app.int.test.ts      HTTP integration test (no database needed)
    └── Dockerfile
```

### Tests

```bash
npm test                       # frontend (Vitest + jsdom)
cd backend && npm test         # backend (unit + HTTP integration, no external services)
npm run build                  # type check + production build (fails on unused variables)
```
