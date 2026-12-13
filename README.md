# Event Ticket Booking System

A full-stack Event Ticket Booking System built in structured stages.

## Project Roadmap

| Section | Scope | Status |
|---|---|---|
| Section 1 | Architecture + Backend Setup + Authentication + Event Management | Completed |
| Section 2 | Booking Engine + Atomic Seat Inventory + Cancellation | Completed |
| Section 3 | Single-Page React + TypeScript + Tailwind Frontend & Backend Integration | Completed |
| Section 4 | Testing + Optimization + Deployment + Documentation | Pending |

## Architecture Overview (Section 1)

- **Backend**: Node.js (ESM), TypeScript (strict mode), Express.js, Prisma ORM, PostgreSQL
- **Security & Validation**: JWT (access + rotating DB-backed refresh tokens), `bcrypt`, `zod`, `helmet`, `cors`, `express-rate-limit` (in-memory, no Redis)
- **Observability**: `pino` + `pino-http` structured logging with automatic secret redaction, `/api/v1/health` DB readiness probe, graceful `SIGINT`/`SIGTERM` shutdown
- **Testing**: Jest (ESM) + Supertest

## Phase 2: Booking Engine & Inventory

- **Atomic Ticket Booking** (`POST /api/v1/bookings`): Transactional seat reservation that validates event existence, future event date, positive integer quantity, and sufficient `availableSeats` before decrementing inventory.
- **User Bookings** (`GET /api/v1/bookings/me`): Returns the authenticated user's bookings with event details, quantity, total price, booking date, and status.
- **Booking Cancellation** (`POST /api/v1/bookings/:id/cancel`): Prevents duplicate cancellations, blocks cancellation of past events or other users' bookings, and atomically restores `availableSeats`.

## Phase 3: Single-Page Event Booking Frontend

- **Stack**: React 19, TypeScript, Vite, Tailwind CSS v4, Axios, Vitest + React Testing Library (`happy-dom`)
- **Features**:
  - **Header**: App branding, user profile info, Login/Register modal trigger, and Logout.
  - **Events Section**: Upcoming event cards with category, venue, date, price, available seats, live search, and disabled states for sold-out/past events.
  - **Booking Section**: Ticket quantity selector, dynamic total price calculation, validation, and loading/success/error feedback.
  - **My Bookings Section**: Displays user bookings with status badges and Cancel Booking support.
  - **Authentication**: Login/Register modal with client-side validation and automatic JWT refresh via Axios interceptors.

### Frontend Structure

```text
frontend/
├── .env                    # VITE_API_URL=http://localhost:5000/api/v1
├── .env.example
├── vite.config.ts          # Vite + Tailwind CSS v4 + Vitest
└── src/
    ├── api/
    │   ├── client.ts       # Central Axios instance & token refresh
    │   └── services.ts     # Typed API functions
    ├── components/
    │   ├── AuthModal.tsx
    │   ├── BookingSection.tsx
    │   ├── EventsSection.tsx
    │   ├── Header.tsx
    │   └── MyBookingsSection.tsx
    ├── types/index.ts
    ├── App.tsx
    └── App.test.tsx
```

### Local Setup (Frontend)

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173` in your browser (with the backend running on `http://localhost:5000`).

### Running Tests

```bash
# Backend tests (Jest + Supertest)
cd backend
npm test

# Frontend tests (Vitest + React Testing Library)
cd frontend
npm test
```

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


## Admin Panel

An Admin Dashboard view is integrated into the existing React single-page application (`frontend/src/components/AdminDashboard.tsx`) and is accessible only to users with the `ADMIN` role.

### Features
- **Role-Based Access**: Admin navigation (`Admin Panel` toggle in the header) is shown only to `ADMIN` users; all admin API endpoints are protected by backend `authenticate` and `authorize(Role.ADMIN)` middleware.
- **Dashboard Summary**: Displays total events, total bookings, total available seats, and booking statistics (confirmed vs. cancelled count and confirmed revenue).
- **Event Management**: List all events, create new events (name, unique event code, venue, category, date, ticket price, total seats), edit existing event details, and delete events (`POST /api/v1/events`, `PATCH /api/v1/events/:id`, `DELETE /api/v1/events/:id`).
- **Booking Management**: View all customer bookings (`GET /api/v1/bookings`) with booking ID, user details, event name, quantity, total price, booking date, and status.
- **No Payment Integration**: Payment processing is intentionally not implemented.

## AI Usage:
- For making this project at initial level I brainstrom with Claude and Chatgpt to define the project structure, how would be the flow of the project and teh data, how to identify the bottleneck during the architecture level.
- So during selection of the tech stack, chossing correct dataase, the database approx schema,I learn and discuss with AI for the best possible way to find and build a operetional prototype.
- I use Antigravity gemni for building the project in a phase wise structure , for better development and follow the TDD approach(for first time in development) of the project structure from backend-> ticket booking system->frontend.
- The testing of the api routes with the help of AI I testes in the POSTMAN in manual level and try to resolve if any issue come with the gemni help.
- (pending work) This is totally a local system for now, after the test I will deploy this and update the README.
