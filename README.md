# Ledgerline

Multi-tenant invoicing API for small studios and agencies: clients, projects, invoices with
attachments, hosted card payments, team roles and a thin web UI.

> **Training target.** Ledgerline is a deliberately vulnerable app for practicing secure code
> review. Run it locally or in an isolated environment. Do not expose it to the internet or
> reuse its code in production.

## Stack

- Node.js 22, Express 5, Mongoose 9 (MongoDB 7), Zod 4
- JWT access tokens, OAuth 2.0 + PKCE sign-in (mock identity provider)
- S3-compatible object storage (MinIO), SMTP email (MailHog)
- Hosted checkout and signed webhooks (mock payment provider)

## Quick start

```bash
docker compose up -d --build
```

```bash
docker compose exec api npm run seed
```

Then open <http://localhost:3000> and sign in with one of the accounts below.

| Service       | URL                                  | Notes                                               |
| ------------- | ------------------------------------ | --------------------------------------------------- |
| App + API     | http://localhost:3000                | API under `/api/v1`, see [docs/API.md](docs/API.md) |
| MailHog       | http://localhost:8025                | Every email the app sends                           |
| MinIO console | http://localhost:9001                | User `ledgerline` / `ledgerline-secret`             |
| MockID        | http://localhost:4001                | OAuth identity provider                             |
| MockPay       | http://localhost:4002                | Hosted checkout + webhooks                          |
| MongoDB       | mongodb://localhost:27017/ledgerline |                                                     |

### Demo accounts

Password for every account: `Password123!`

| Organization | Owner              | Admin              | Member              |
| ------------ | ------------------ | ------------------ | ------------------- |
| Acme Studio  | `alice@acme.test`  | `bob@acme.test`    | `carol@acme.test`   |
| Globex Corp  | `dave@globex.test` | `erin@globex.test` | `frank@globex.test` |

Platform admin: `root@ledgerline.test`. The seed script also prints each shared invoice's
client link. Re-running the seed resets the database.

### Example requests

```bash
TOKEN=$(curl -s localhost:3000/api/v1/auth/login -H 'content-type: application/json' \
  -d '{"email":"alice@acme.test","password":"Password123!"}' | jq -r .accessToken)
```

```bash
curl -s "localhost:3000/api/v1/invoices?filter[status]=sent" -H "authorization: Bearer $TOKEN" | jq
```

## Project layout

```
src/
  server.js            Process entrypoint: DB connection, HTTP server, graceful shutdown
  app.js               Express app: security headers, CORS, logging, routers, error handling
  routes.js            Mounts every API module under /api/v1
  config/              Environment parsing and validation (Zod)
  lib/                 Shared helpers: db, logger, errors, crypto, storage, mail, templates
  middleware/          authenticate, authorize, validate, rate limits, error handler
  models/              Mongoose models
  modules/<feature>/   *.routes.js (HTTP) → *.service.js (logic) + *.schemas.js (validation)
  templates/           Handlebars templates for the client invoice page and emails
public/                Thin single-page UI (vanilla JS)
mocks/                 Zero-dependency mock OAuth and payment providers
scripts/seed.js        Demo data
docs/API.md            Endpoints, permissions and business rules
```

## Local development without Docker for the API

Start the dependencies, then run the API on your machine with auto-reload:

```bash
docker compose up -d mongo minio mailhog mock-oauth mock-payments
```

```bash
cp .env.example .env && npm install && npm run seed && npm run dev
```

MockPay sends webhooks to `http://api:3000`. To receive them on your host, set its
`WEBHOOK_URL` to `http://host.docker.internal:3000/api/v1/webhooks/payments`.

| Script           | What it does                      |
| ---------------- | --------------------------------- |
| `npm run dev`    | Start with `--watch` and `.env`   |
| `npm start`      | Start (production)                |
| `npm run seed`   | Reset the database with demo data |
| `npm run lint`   | ESLint                            |
| `npm run format` | Prettier                          |

## Configuration

All configuration comes from environment variables, validated at startup in
[`src/config/index.js`](src/config/index.js). [`.env.example`](.env.example) lists every
variable.

| Group    | Variables                                                                                                                     |
| -------- | ----------------------------------------------------------------------------------------------------------------------------- |
| App      | `NODE_ENV`, `PORT`, `LOG_LEVEL`, `APP_URL`, `TRUST_PROXY`, `CORS_ORIGINS`                                                     |
| Database | `MONGO_URI`                                                                                                                   |
| Auth     | `JWT_SECRET`, `JWT_TTL`, `COOKIE_SECRET`, `PASSWORD_RESET_TTL_MINUTES`, `INVITATION_TTL_DAYS`                                 |
| Storage  | `S3_ENDPOINT`, `S3_PUBLIC_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `UPLOAD_MAX_BYTES` |
| Email    | `SMTP_HOST`, `SMTP_PORT`, `MAIL_FROM`                                                                                         |
| OAuth    | `OAUTH_CLIENT_ID`, `OAUTH_CLIENT_SECRET`, `OAUTH_AUTHORIZE_URL`, `OAUTH_TOKEN_URL`, `OAUTH_USERINFO_URL`                      |
| Payments | `PAYMENTS_API_URL`, `PAYMENTS_API_KEY`, `PAYMENTS_WEBHOOK_SECRET`                                                             |

## Deployment notes

The `Dockerfile` builds a production image: multi-stage, production dependencies only,
non-root user, health check on `/healthz` (readiness with dependency checks on `/readyz`),
JSON logs, and graceful shutdown on `SIGTERM`.

To run it somewhere other than your laptop:

- Replace the mocks with real services: MongoDB, an S3 bucket, SMTP, an OIDC provider, a
  payment provider. Set every variable from `.env.example` with real values and secrets.
- Serve it over HTTPS behind a reverse proxy and set `APP_URL` and `TRUST_PROXY` to match.
- Keep it on a private network. See the warning at the top.

MinIO no longer publishes official images on Docker Hub, so Compose uses the frozen
`bitnamilegacy/minio` image. Any S3-compatible service works.
