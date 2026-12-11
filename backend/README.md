# Backend (Engine 2.0)

NestJS service that holds the Engine API key: sign-in, protocol catalogue, enrolment, history,
the `/engine/*` proxy for the browser SDK, and optional OpenAI TTS for the spoken questions. Users and enrolments
are kept in memory (`Persistence seam` in `src/auth/users.repository.ts` and
`src/protocols/enrolments.repository.ts`).

```bash
cp .env.example .env
export NODE_AUTH_TOKEN=<registry token>   # same token as the frontend .env
npm install
npm run build && npm start                 # or: npm run dev
npm test
```

Full guide: [../docs/GUIDE.md](../docs/GUIDE.md).
