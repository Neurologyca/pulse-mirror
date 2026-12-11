# Pulse Mirror: Neurologyca Engine 2.0 reference integration

A complete, working web application that integrates **Neurologyca Engine 2.0** end to end:
user sign-in, the protocol catalogue of your Engine tenant, camera and microphone capture in the
browser with the official `@neurologyca/capture` SDK, results with Engine's interpretation, and the
user's session history.

It is intended as the starting point for your own integration. The Engine integration is complete
and production-shaped. Persistence, user management and deployment are deliberately minimal so
you can replace them with your own stack.

## Contents

1. [What is included](#what-is-included)
2. [Architecture](#architecture)
3. [How the Engine 2.0 integration works](#how-the-engine-20-integration-works)
4. [Prerequisites](#prerequisites)
5. [Getting started](#getting-started)
6. [Configuration reference](#configuration-reference)
7. [Required vs optional](#required-vs-optional)
8. [What you are expected to implement](#what-you-are-expected-to-implement)
9. [Project structure](#project-structure)
10. [Scripts and tests](#scripts-and-tests)
11. [Troubleshooting](#troubleshooting)
12. [Further documentation](#further-documentation)

---

## What is included

| Area | Description |
| --- | --- |
| **Sign-in** | Email and password, backed by an httpOnly session cookie. One demo account is seeded from configuration. |
| **Catalogue** | The protocols published in your Engine tenant, grouped and with a level selector per group. |
| **Baseline** | The per-user calibration capture that Engine uses as the person's reference. |
| **Capture** | The protocol steps (instructions, questions, stimuli), recorded in the browser with `@neurologyca/capture`. |
| **Results** | Human Context Indicators (HCIs), timeline, circumplex chart and Engine's written interpretation. |
| **History** | The user's previous captures, joined with their state in Engine. |
| **Spoken questions** *(optional)* | Capture questions read aloud with OpenAI TTS, falling back to the browser's built-in voice. |

**Stack**
- **Frontend:** React 18, TypeScript, Vite 6, Tailwind CSS, Zustand, i18next (English and Spanish).
- **Backend:** NestJS 10 with `@neurologyca/capture-server`.

---

## Architecture

```
┌──────────────────────────┐        ┌──────────────────────────────┐        ┌──────────────┐
│ Browser (React + Vite)   │        │ backend/ (NestJS)            │        │ Engine 2.0   │
│                          │  /api  │                              │        │              │
│ Sign-in, catalogue,      ├───────►│ Auth (session cookie)        │        │              │
│ history                  │        │ Protocols: catalogue, enrol, ├───────►│ Catalogue,   │
│                          │        │ history (API key held here)  │        │ people,      │
│ @neurologyca/capture SDK │ /engine│                              │        │ enrolments   │
│ (capture and results)    ├───────►│ Engine proxy                 ├───────►│ SDK routes   │
│                          │        │ (session + ownership checks) │        │              │
└──────────────────────────┘        └──────────────────────────────┘        └──────────────┘
```

The browser never talks to Engine directly and never holds a credential. Every call goes to your
backend, on the same origin:

- **`/api/*`**: the application API (sign-in, catalogue, enrolment, history).
- **`/engine/*`**: a proxy for the SDK. It authenticates the user, checks that every id in the
  route belongs to them, adds the tenant token and forwards the request to Engine.

In development, the Vite dev server forwards `/api` and `/engine` to the backend, so the page and
the API share one origin and the session cookie works without any CORS configuration.

---

## How the Engine 2.0 integration works

### Security model

1. **The Engine API key lives only in the backend** (`backend/.env`). The backend exchanges it for
   short-lived tenant tokens (`createTokenSource` in `@neurologyca/capture-server`).
2. **The `/engine/*` proxy is the security boundary.** The tenant token can reach the whole tenant,
   so the proxy's `authorize` callback (`backend/src/engine/engine-proxy.ts`) only forwards a
   request when two conditions hold:
   - the request carries a valid session;
   - every enrolment and person id in the route belongs to that user (`ownsAll`).
3. **The frontend never builds Engine ids or URLs.** The backend generates the SDK configuration
   for each protocol (`buildTenantKit`) and returns it at enrolment time.

### Capture flow

| Step | Where it happens | What happens |
| --- | --- | --- |
| 1. Catalogue | `GET /api/protocols` | The backend reads the tenant's published protocols and filters out Baseline and hidden groups. |
| 2. Engine person | `POST /api/me/engine-user` | Before the first baseline, the backend creates the user's person in Engine and stores its id. This happens once per user. |
| 3. Enrolment | `POST /api/protocols/:pid/enrol` | The backend enrols the person in the protocol. It returns the pair `userProtocolId` / `protocolMechanicId` and the SDK tenant configuration. Every capture uses a new enrolment. |
| 4. Capture | Browser, `src/pages/CapturePage.tsx` | `createProtocolClient({ tenant })` with `engineBaseUrl: '/engine'`. Then `client.captureProtocol(...)` records each step and streams it to Engine through the proxy. |
| 5. Results | Browser, `src/pages/Results2Page.tsx` | The page reads the indicators first. It then asks for the interpretation (`analyze`) once and caches the outcome, because each generation is billed. |
| 6. History | `GET /api/history` | The user's enrolments, newest first, joined with Engine's state. |

The SDK packages are pinned to a verified pair:
- `@neurologyca/capture` **0.45.0** (exact) in the frontend;
- `@neurologyca/capture-server` **0.20.1** in the backend.

Upgrade them together, following the migration notes in the official documentation.

---

## Prerequisites

### Software

- **Node.js 20.12 or newer.** Node 22 LTS is recommended.
- **npm 9 or newer.**
- **A Chromium-based browser** (Chrome or Edge), with camera and microphone. Browsers allow camera
  access only on `localhost` or over HTTPS.

### Credentials, provided by Neurologyca

| Credential | Used for | Where it goes |
| --- | --- | --- |
| **Package registry token** | Installing the private `@neurologyca/*` packages from GitHub Packages | `NODE_AUTH_TOKEN` in the root `.env` |
| **Engine base URL** | Your tenant's Engine endpoint (DevLab › *Your integration*) | `ENGINE_BASE` in `backend/.env` |
| **Engine API key** | Server-side authentication against Engine (DevLab › *Your account*) | `ENGINE_API_KEY` in `backend/.env` |

The registry token and the Engine API key are different credentials. The registry token is used
only by `npm install`. Neither of them ever reaches the browser.

---

## Getting started

The commands below use a POSIX shell (macOS, Linux, Git Bash). PowerShell equivalents are given
where they differ.

### 1. Configure the registry token

```bash
cp .env.example .env
```

Set `NODE_AUTH_TOKEN` in `.env`. The committed `.npmrc` files (root and `backend/`) map the
`@neurologyca` scope to GitHub Packages and read the token from the **shell environment**, not
from `.env`. They contain no secret.

Load the token from `.env` into the current shell. Run both installs (steps 2 and 3) from this same
terminal:

```bash
export NODE_AUTH_TOKEN="$(grep '^NODE_AUTH_TOKEN=' .env | cut -d= -f2- | tr -d '\r"')"
```

```powershell
# PowerShell
$env:NODE_AUTH_TOKEN = ((Select-String -Path .env -Pattern '^NODE_AUTH_TOKEN=(.*)$').Matches[0].Groups[1].Value).Trim('"')
```

### 2. Install the frontend

```bash
npm install
```

`npm run setup` is equivalent: it reads the token from `.env` itself (through `npx dotenv-cli`),
so it also works without step 1. The backend install below still needs the exported token.

### 3. Configure and install the backend

```bash
cd backend
cp .env.example .env
```

Edit `backend/.env` and set at least:

| Variable | Value |
| --- | --- |
| `ENGINE_BASE` | Your Engine base URL |
| `ENGINE_API_KEY` | Your Engine API key |
| `DEMO_USER_EMAIL` | Email of the demo account |
| `DEMO_USER_PASSWORD` | Password of the demo account |

Install the dependencies, in the same terminal as step 1 (the token is already exported):

```bash
npm install
```

In a new terminal, export the token again first (step 1, run from the repository root).

### 4. Start the backend

```bash
npm run build
npm start              # or `npm run dev` for watch mode; listens on http://localhost:3000
```

The start-up log reports whether Engine and OpenAI are configured. Verify it:

```bash
curl http://localhost:3000/api/health
# {"ok":true,"engineConfigured":true,"openaiConfigured":false}
```

`engineConfigured` must be `true` before you continue.

### 5. Start the frontend

In a second terminal, at the repository root:

```bash
npm run dev            # http://localhost:5173
```

### 6. First run

1. Open `http://localhost:5173` and sign in with `DEMO_USER_EMAIL` / `DEMO_USER_PASSWORD`.
2. Grant camera and microphone access when prompted.
3. Choose a protocol from the catalogue. The first capture starts with the baseline (calibration).
4. When the capture finishes, the results page shows the indicators, then Engine's interpretation.
   The interpretation can take up to a minute or more.
5. The capture is listed under **Results** in the sidebar.

---

## Configuration reference

### Frontend, `.env`

| Variable | Required | Description |
| --- | --- | --- |
| `NODE_AUTH_TOKEN` | Install only | Registry token for `@neurologyca/*`. Used only by `npm install`: exported to the shell (step 1), or read by `npm run setup`. |
| `VITE_BACKEND_PROXY_TARGET` | No | Backend URL used by the dev proxy. Default `http://localhost:3000`. |
| `VITE_PROXY_BASE_URL` | No | Prefix of the spoken-question calls. Default `/api`. |
| `VITE_APP_VERSION` | No | Version label shown on the welcome page. |
| `VITE_DEV_EMAIL`, `VITE_DEV_PASSWORD` | No | Adds a "Sign in as dev" button. **Development only:** see the note below. |

Vite inlines every `VITE_*` variable into the JavaScript bundle. Never put a secret in a `VITE_*`
variable, and never set the dev sign-in variables in a production build.

### Backend, `backend/.env`

The backend reads `backend/.env` at start-up. Real environment variables take precedence over the
file.

| Variable | Required | Description |
| --- | --- | --- |
| `ENGINE_BASE`, `ENGINE_API_KEY` | **Yes** | Engine endpoint and API key. Set both or neither. Without them the app starts, but the catalogue and capture answer `503 E_ENGINE_NOT_CONFIGURED`. |
| `DEMO_USER_EMAIL`, `DEMO_USER_PASSWORD` | **Yes** | Demo account created at start-up. Set both or neither. Without them nobody can sign in. |
| `DEMO_USER_NAME` | No | Display name of the demo account. Default `Demo`. |
| `SESSION_SECRET` | Outside development | Signs the session cookie. Use at least 32 random characters. |
| `OPENAI_API_KEY` | No | Enables OpenAI voice for the spoken questions. |
| `ENGINE_USER_ROLE`, `ENGINE_USER_AUDIENCE` | No | Role and audience of the people created in Engine. Empty uses Engine's defaults per context. |
| `HIDDEN_PROTOCOL_GROUP_PIDS` | No | Comma-separated protocol group ids to hide from the catalogue. |
| `PORT` | No | HTTP port. Default `3000`. |
| `NODE_ENV` | No | `development` or `production`. |
| `TRUST_PROXY_HOPS` | No | Number of reverse proxies in front of the backend. Default `0`. |
| `COOKIE_SECURE` | No | Forces the `Secure` flag of the session cookie. Default: on outside development. |

---

## Required vs optional

### Required to run the application

- [ ] Node.js 20.12+.
- [ ] Registry token in the root `.env`, with both installs completed.
- [ ] `ENGINE_BASE` and `ENGINE_API_KEY` in `backend/.env`.
- [ ] `DEMO_USER_EMAIL` and `DEMO_USER_PASSWORD` in `backend/.env`.
- [ ] Backend running, and `/api/health` reporting `engineConfigured: true`.
- [ ] A browser with camera and microphone access on `localhost` or HTTPS.

### Optional features

| Feature | How to enable it | Behaviour when disabled |
| --- | --- | --- |
| **Spoken questions with OpenAI voice** | Set `OPENAI_API_KEY` in `backend/.env`. The key stays on the server; requests are size-capped and rate-limited per user. | The questions are read with the browser's built-in speech synthesis. The capture is never blocked. |
| **"Sign in as dev" button** | Set `VITE_DEV_EMAIL` and `VITE_DEV_PASSWORD` in the root `.env`, matching the demo account. | Standard email and password form only. |
| **Hidden protocol groups** | List the group ids in `HIDDEN_PROTOCOL_GROUP_PIDS`. | Every published group is offered. |
| **Engine person role and audience** | `ENGINE_USER_ROLE`, `ENGINE_USER_AUDIENCE`. | Engine's defaults for each context. |
| **AI chat about the results** | Not included. `docs/GUIDE.md` › *Adding your own AI chat* describes how to add one with your own provider and keys. | Not available. |

---

## What you are expected to implement

The starter covers the Engine integration completely. The following parts are intentionally
minimal and belong to your platform.

### 1. Persistence

Users and enrolments are stored **in memory** and are lost when the backend restarts. All
persistence is behind two classes, marked `Persistence seam` in the code:

| Class | File | Holds |
| --- | --- | --- |
| `UsersRepository` | `backend/src/auth/users.repository.ts` | Users, password hashes, language, Engine person id |
| `EnrolmentsRepository` | `backend/src/protocols/enrolments.repository.ts` | Which enrolments belong to which user |

Replace them with implementations that expose the same public methods and inject them through
`AppModule.forRoot({ env, users, enrolments })` (`backend/src/app.module.ts`). Two guarantees must
hold in your implementation:

- **`claimEngineExternalId` must be atomic** (set only when empty). Otherwise two concurrent first
  enrolments could create two Engine people for the same user.
- **`ownsUserProtocol` must answer from your data store.** The Engine proxy relies on it to keep
  users out of each other's captures.

### 2. Authentication and user management

Only email and password sign-in exists, with a single seeded account. You need to provide the
rest:
- registration;
- password reset;
- single sign-on;
- roles.

The session is a signed JWT in an httpOnly cookie (`backend/src/auth/session.ts`). If you replace
the session mechanism, update the proxy's `authorize` callback accordingly.

### 3. Deployment

Serve the frontend build (`dist/`) and the backend **on the same origin**, with `/api` and
`/engine` routed to the backend. In production:

- set `NODE_ENV=production` and a strong `SESSION_SECRET`;
- serve over HTTPS (the cookie is `Secure` outside development);
- set `TRUST_PROXY_HOPS` to the real number of proxies in front of the backend;
- **do not cut long requests.** The Engine event stream (`/engine/stream/*`) stays open for the
  whole capture, and interpretation requests can exceed 60 seconds;
- build the backend container with `backend/Dockerfile`. The registry token is passed as a
  BuildKit secret, so it never stays in an image layer.

---

## Project structure

```
.
├── README.md                     this file
├── docs/GUIDE.md                 detailed integration guide
├── Pulse-v1-StyleGuide.md        design system (tokens, components, accessibility)
├── .env.example, .npmrc          frontend configuration and registry mapping
├── vite.config.ts                dev server and /api, /engine proxy
├── public/                       fonts, illustrations, face detection model
├── src/
│   ├── App.tsx, main.tsx         routes and bootstrap
│   ├── engine2/                  Engine 2.0 client side
│   │   ├── backendClient.ts      typed calls to /api
│   │   ├── auth.ts               sign-in and sign-out
│   │   ├── capture/              step classification, plan reading, speech
│   │   ├── results/              results normalisation, interpretation handling
│   │   └── components/           catalogue, start modal, baseline, results blocks
│   ├── pages/                    Welcome, Dashboard, GuidedSessions, Capture, Results2, Sessions, NotFound
│   ├── components/               login, settings, privacy, charts, camera centering
│   ├── lib/                      camera control, TTS player, date formatting, results store
│   ├── store/                    Zustand stores (auth, capture, devices, home contexts, theme)
│   ├── i18n/                     en.json, es.json
│   └── test/                     unit tests (Vitest)
└── backend/
    ├── src/
    │   ├── auth/                 sign-in, session cookie, guard, users (persistence seam)
    │   ├── protocols/            catalogue, enrolment, history, enrolments (persistence seam)
    │   ├── engine/               Engine credentials and caches, /engine proxy
    │   ├── ai/                   optional OpenAI TTS
    │   └── config/env.ts         configuration loading and validation
    ├── test/app.int.test.ts      HTTP integration tests (no external services)
    └── Dockerfile
```

---

## Scripts and tests

| Location | Command | Description |
| --- | --- | --- |
| Root | `npm run setup` | Install dependencies with the registry token read from `.env` (no need to export it) |
| Root | `npm run dev` | Vite dev server on port 5173 |
| Root | `npm run build` | Type check and production build into `dist/` |
| Root | `npm test` | Frontend unit tests |
| `backend/` | `npm run dev` | Backend in watch mode |
| `backend/` | `npm run build` / `npm start` | Compile, then run `dist/main.js` |
| `backend/` | `npm test` | Backend unit and HTTP integration tests |
| `backend/` | `npm run typecheck` | Type check only |

The frontend build fails on unused variables and parameters (`noUnusedLocals`,
`noUnusedParameters`). None of the test suites needs Engine, OpenAI or a database.

---

## Troubleshooting

| Symptom | Cause and fix |
| --- | --- |
| `npm install` fails with `401` or `404` on `@neurologyca/*` | The registry token is missing, expired or has no access. Check `NODE_AUTH_TOKEN` in `.env` and that it is exported in the shell running `npm install` (*Getting started*, step 1). |
| The backend exits at start-up with a configuration error | A paired variable is half set (`ENGINE_BASE` / `ENGINE_API_KEY`, `DEMO_USER_EMAIL` / `DEMO_USER_PASSWORD`), or `SESSION_SECRET` is missing outside development. |
| Sign-in answers "invalid credentials" | The credentials do not match `DEMO_USER_*` in `backend/.env`. Restart the backend after changing them. |
| The catalogue is empty, or answers `503 E_ENGINE_NOT_CONFIGURED` | Engine is not configured (check `/api/health`), or the tenant has no published protocols. |
| `/api` calls fail from the browser | The backend is not running, or `VITE_BACKEND_PROXY_TARGET` points elsewhere. |
| Camera or microphone unavailable | Permission denied, the device is in use by another application, or the page is not served from `localhost` or HTTPS. |
| Sessions and history disappear after a restart | Expected: persistence is in memory until you plug in your own store. |
| The interpretation takes long, or the capture stalls behind a proxy | A reverse proxy is timing out long requests. Raise the timeout for `/engine/*`. |

---

## Further documentation

- **[docs/GUIDE.md](docs/GUIDE.md):** detailed integration guide. It covers the backend API
  reference, the relevant code locations, best practices and how to add your own AI chat.
- **[backend/README.md](backend/README.md):** backend quick reference.
- **[Pulse-v1-StyleGuide.md](Pulse-v1-StyleGuide.md):** design system.
- **Neurologyca Engine and SDK documentation:** https://labs.kopernica.io/docs
