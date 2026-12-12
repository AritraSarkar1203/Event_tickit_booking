# Event Ticket Booking System

A full-stack Event Ticket Booking System built in structured stages.

## Project Roadmap

| Section | Scope | Status |
|---|---|---|
| Section 1 | Architecture + Backend Setup + Authentication + Event Management | Completed |
| Section 2 | Booking Engine + Inventory + Temporary Ticket Reservation | Pending approval |
| Section 3 | Frontend + Payment Integration | Pending |
| Section 4 | Testing + Optimization + Deployment + Documentation | Pending |

## Architecture Overview (Section 1)

- **Backend**: Node.js (ESM), TypeScript (strict mode), Express.js, Prisma ORM, PostgreSQL
- **Security & Validation**: JWT (access + rotating DB-backed refresh tokens), `bcrypt`, `zod`, `helmet`, `cors`, `express-rate-limit` (in-memory, no Redis)
- **Observability**: `pino` + `pino-http` structured logging with automatic secret redaction, `/api/v1/health` DB readiness probe, graceful `SIGINT`/`SIGTERM` shutdown
- **Testing**: Jest (ESM) + Supertest

### Layered Backend Structure

```text
backend/
├── prisma/
│   ├── schema.prisma
│   └── seed.ts
├── src/
│   ├── config/         # env validation, Prisma client, Pino logger
│   ├── controllers/    # HTTP request/response mapping
│   ├── middlewares/    # auth, RBAC, rate limiting, Zod validation, error handling, logging
│   ├── repositories/   # Prisma data-access layer
│   ├── routes/         # Express route definitions (/api/v1/*)
│   ├── services/       # Business logic & transaction boundaries
│   ├── types/          # DTOs & Express request extensions
│   ├── utils/          # AppError, asyncHandler, JWT & bcrypt helpers
│   ├── validators/     # Zod request schemas
│   ├── app.ts          # Express application factory
│   └── server.ts       # HTTP server & graceful shutdown
└── tests/              # Jest + Supertest suites
```

## Local Setup Instructions (Backend)

### Prerequisites

- Node.js `>= 20` (verified on `v22.4.1`)
- npm `>= 10`
- PostgreSQL database (local PostgreSQL 15+ or a hosted **Render PostgreSQL** instance)

### 1. Install Dependencies

```bash
cd backend
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Generate strong 64-byte hex secrets for `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

Update `backend/.env` with:
- `DATABASE_URL` (your PostgreSQL connection string; add `?sslmode=require` for Render PostgreSQL)
- `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`
- `CORS_ORIGIN` (e.g., `http://localhost:5173`)
- Optional `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` if seeding an initial Admin user

### 3. Run Prisma Client Generation & Database Migrations

```bash
cd backend
npm run prisma:generate
npm run prisma:migrate -- --name init
```

(Optional) Seed an Admin account after setting `SEED_ADMIN_*` in `backend/.env`:

```bash
npm run prisma:seed
```

### 4. Start the Development Server

```bash
cd backend
npm run dev
```

Verify health endpoint:

```bash
curl http://localhost:5000/api/v1/health
```

### 5. Run Verification Checks

```bash
cd backend
npm run typecheck
npm run build
npm test
```

## API Endpoints (Section 1)

Base path: `/api/v1`

- `GET /health` — Health & PostgreSQL connectivity check
- `POST /auth/register` — Register a `USER` account (rate-limited)
- `POST /auth/login` — Authenticate and issue access + refresh tokens (rate-limited)
- `POST /auth/refresh` — Rotate refresh token and issue a new token pair (rate-limited)
- `POST /auth/logout` — Revoke refresh token
- `GET /auth/me` — Fetch authenticated user profile
- `GET /events` — List upcoming events with search, filters, pagination, and sorting
- `GET /events/:id` — Get event details
- `POST /events` — Create event (`ADMIN` only)
- `PATCH /events/:id` — Update event (`ADMIN` only)
- `POST /events/:id/seats` — Add seats atomically (`ADMIN` only)
- `DELETE /events/:id` — Delete event (`ADMIN` only)
