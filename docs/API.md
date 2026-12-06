# Ledgerline API

Base URL: `/api/v1`. All request and response bodies are JSON unless noted.

## Authentication

- Send `Authorization: Bearer <accessToken>` on every authenticated request.
- Tokens are issued by `POST /auth/login`, `POST /auth/register`, `POST /auth/invitations/accept`,
  `POST /me/password` and the MockID sign-in flow. They expire after `JWT_TTL` (default 1 hour).
- `POST /auth/logout` signs the user out everywhere (all of their tokens stop working).

## Roles and permissions

Every user belongs to exactly one organization (tenant) and has one role in it.
Users can only see and change data that belongs to their own organization, and every record an
invoice or project points to (client, project) must belong to that same organization.

| Action                                              | owner | admin | member |
| --------------------------------------------------- | :---: | :---: | :----: |
| View clients, projects, invoices, attachments, team |   ✓   |   ✓   |   ✓    |
| Create and edit clients and projects                |   ✓   |   ✓   |   ✓    |
| Delete clients and projects                         |   ✓   |   ✓   |        |
| Create and edit draft invoices, upload attachments  |   ✓   |   ✓   |   ✓    |
| Send invoices                                       |   ✓   |   ✓   |   ✓    |
| Void and delete invoices                            |   ✓   |   ✓   |        |
| Import clients, view reports, edit org settings     |   ✓   |   ✓   |        |
| View, create and revoke invitations                 |   ✓   |   ✓   |        |
| Change roles and remove members                     |   ✓   |  ✓\*  |        |
| Export all organization data                        |   ✓   |       |        |

\* Admins manage members only. Only owners can grant or revoke the admin role. Nobody can change
their own role or remove themselves. Ownership cannot be transferred through the API.

Platform admins (Ledgerline staff, `isPlatformAdmin`) can additionally use `/admin/*`.

## Business rules

**Invoices**

- Lifecycle: `draft` → `sent` → `paid`, or `draft`/`sent` → `void`.
- Status only changes through `POST /invoices/:id/send`, `POST /invoices/:id/void` and the payment
  provider's webhook. The server computes `totalCents` from the line items.
- Only drafts can be edited. Editable fields: `clientId`, `projectId`, `currency`, `issueDate`,
  `dueDate`, `lineItems`, `notes`, `internalNotes`.
- `notes` are shown to the client. `internalNotes` are for the team only and are never shown to
  clients.
- Sending an invoice emails the client a share link (`/i/:shareToken`).

**Share links**

Anyone with a share link can view the invoice and pay it. The client view shows: organization
name and address, invoice number, dates and status, client name and address, line items, total
and notes.

**Attachments**

- Allowed types: PDF, PNG, JPEG, SVG, CSV, plain text. Max size `UPLOAD_MAX_BYTES` (10 MB).
- Each attachment belongs to one invoice. Download links expire after 5 minutes.

**Accounts**

- Invitations are valid for 7 days and can be used once.
- Password reset links are emailed, valid for 30 minutes and single-use. Resetting a password
  signs the user out of every session. Changing a password signs out every other session.
- Sign-in with MockID links to the existing Ledgerline account with the same verified email
  address. It never creates new accounts. After sign-in the user returns to `returnTo`, which
  must be a path on Ledgerline.

**Rate limits**

- Login: 5 failed or successful attempts per account per 15 minutes.
- Password reset endpoints: 10 requests per IP per hour.
- Everything under `/api/v1`: 600 requests per IP per 15 minutes.

## Errors

```json
{ "error": { "code": "validation_failed", "message": "Request validation failed", "details": [] } }
```

Codes: `bad_request` (400), `unauthorized` (401), `forbidden` (403), `not_found` (404),
`conflict` (409), `invalid_upload` (400/413), `validation_failed` (422), `rate_limited` (429),
`internal_error` (500).

## Endpoints

### Auth (no token needed)

| Method | Path                                     | Body / query                                 |
| ------ | ---------------------------------------- | -------------------------------------------- |
| POST   | `/auth/register`                         | `organizationName, name, email, password`    |
| POST   | `/auth/login`                            | `email, password`                            |
| POST   | `/auth/logout`                           | (token required)                             |
| POST   | `/auth/password/forgot`                  | `email`                                      |
| POST   | `/auth/password/reset`                   | `token, password`                            |
| POST   | `/auth/invitations/accept?token=<token>` | `name, password`                             |
| GET    | `/auth/oauth/start?returnTo=/path`       | Redirects to MockID                          |
| GET    | `/auth/oauth/callback?code=&state=`      | Redirects to `returnTo#access_token=<token>` |

### Current user

| Method | Path           | Body                           |
| ------ | -------------- | ------------------------------ |
| GET    | `/me`          |                                |
| PATCH  | `/me`          | `name`                         |
| POST   | `/me/password` | `currentPassword, newPassword` |

### Organization

| Method | Path              | Body                                                |
| ------ | ----------------- | --------------------------------------------------- |
| GET    | `/tenant`         |                                                     |
| PATCH  | `/tenant`         | `name, address, defaultCurrency, invoicePrefix`     |
| POST   | `/tenant/exports` | Returns `{ url, expiresInSeconds }` for a `.tar.gz` |

### Team

| Method | Path                     | Body          |
| ------ | ------------------------ | ------------- |
| GET    | `/users`                 |               |
| GET    | `/users/invitations`     |               |
| POST   | `/users/invitations`     | `email, role` |
| DELETE | `/users/invitations/:id` |               |
| PATCH  | `/users/:id/role`        | `role`        |
| DELETE | `/users/:id`             |               |

### Clients and projects

| Method | Path            | Body / query                                    |
| ------ | --------------- | ----------------------------------------------- |
| GET    | `/clients`      | `?search=&page=&limit=`                         |
| POST   | `/clients`      | `name, email?, phone?, address?`                |
| GET    | `/clients/:id`  |                                                 |
| PATCH  | `/clients/:id`  | any client field                                |
| DELETE | `/clients/:id`  | Fails while the client has projects or invoices |
| GET    | `/projects`     | `?clientId=&status=&page=&limit=`               |
| POST   | `/projects`     | `clientId, name, description?, status?`         |
| GET    | `/projects/:id` |                                                 |
| PATCH  | `/projects/:id` | any project field                               |
| DELETE | `/projects/:id` | Fails while the project has invoices            |

### Invoices

| Method | Path                                      | Body / query                                                                                 |
| ------ | ----------------------------------------- | -------------------------------------------------------------------------------------------- |
| GET    | `/invoices`                               | `?filter[status]=&filter[clientId]=&filter[projectId]=&search=&sort=&page=&limit=`           |
| POST   | `/invoices`                               | `clientId, projectId?, currency?, issueDate?, dueDate?, lineItems[], notes?, internalNotes?` |
| GET    | `/invoices/:id`                           |                                                                                              |
| PATCH  | `/invoices/:id`                           | any editable field (drafts only)                                                             |
| DELETE | `/invoices/:id`                           | Drafts without attachments only                                                              |
| POST   | `/invoices/:id/send`                      | Emails the client, returns `shareUrl`                                                        |
| POST   | `/invoices/:id/void`                      |                                                                                              |
| GET    | `/invoices/:id/attachments`               |                                                                                              |
| POST   | `/invoices/:id/attachments`               | `multipart/form-data` with a `file` field                                                    |
| GET    | `/invoices/:id/attachments/:attachmentId` | Returns `{ filename, url, expiresInSeconds }`                                                |
| DELETE | `/invoices/:id/attachments/:attachmentId` |                                                                                              |

`lineItems[]`: `{ description, quantity, unitPriceCents }`. `sort`: `number`, `dueDate`,
`totalCents` or `createdAt`, prefixed with `-` for descending.

### Imports, reports, admin

| Method | Path               | Body / query                                                               |
| ------ | ------------------ | -------------------------------------------------------------------------- |
| POST   | `/imports/clients` | `url, dryRun` (default `true`). CSV columns: `name, email, phone, address` |
| GET    | `/reports/revenue` | `?from=&to=&groupBy=month\|client`                                         |
| GET    | `/admin/tenants`   | Platform admins only                                                       |

Imports only fetch public `http`/`https` URLs. A dry run returns the first 10 lines of the file
so the user can check it before importing.

### Public

| Method | Path                        | Notes                                          |
| ------ | --------------------------- | ---------------------------------------------- |
| GET    | `/public/invoices/:token`   | JSON for the client view of a shared invoice   |
| GET    | `/i/:token` (no `/api`)     | Client view (HTML)                             |
| GET    | `/i/:token/pay` (no `/api`) | Starts a hosted checkout, redirects to MockPay |

### Webhooks

`POST /webhooks/payments` receives events from MockPay. Each request carries
`Payments-Signature: t=<unix seconds>,v1=<hex>`, where `v1` is the HMAC-SHA256 of `<t>.<raw body>`
with `PAYMENTS_WEBHOOK_SECRET`. Requests older than 5 minutes or with a wrong signature are
rejected. Handled event: `checkout.session.completed` (marks the invoice paid).
