# Event Ticket Booking System

A React and Express event discovery and booking app backed by MongoDB. It supports role-restricted event management, category-specific event data, atomic ticket bookings, cancellations, and a category-driven admin create form.

## Stack and layout

- Backend: Node.js, Express, Mongoose, MongoDB, JWT, bcryptjs, Zod, Helmet, CORS, and `express-rate-limit`.
- Backend integration tests: Vitest, Supertest, and temporary MongoDB replica sets.
- Frontend: React, Vite, Tailwind CSS, Fetch API, and Vitest with React Testing Library.

```text
backend/src/
  routes/          Express API endpoints
  services/        Authentication, events, admin, and booking rules
  models/          Mongoose User, Event, and Booking schemas
  middleware/      Authentication, role checks, and JSON errors
  events/          Category taxonomy and dynamic-form schema
  scripts/         Admin and sample-event seed commands
frontend/src/
  components/      Authentication, discovery, admin form, booking history
  App.jsx          Session, navigation, and API orchestration
prompts/           Unedited assessment prompt and AI chat exports
screenshots/       UI evidence
```

The current backend flow is `routes → services → Mongoose models`. MongoDB transactions protect ticket decrements, booking creation, and cancellation seat returns; this requires a replica set.

```mermaid
flowchart LR
  Browser[React and Tailwind UI] -->|JSON and bearer JWT| API[Express routes and middleware]
  API --> Services[Auth, event, booking, admin services]
  Services --> Models[Mongoose models]
  Models --> Mongo[(MongoDB replica set)]
```

## Local setup

Requirements: Node.js 20.19+, npm, and MongoDB configured as a replica set (Atlas works).

1. Install from the repository root: `npm install`.
2. Copy `.env.example` to `.env`. Set `MONGODB_URI` to a dedicated application database and replace `JWT_SECRET` with a private random secret of at least 32 characters. Configure `ADMIN_EMAIL` and `ADMIN_PASSWORD` for the seed command.
3. Start the API with `npm run dev:backend` and the frontend with `npm run dev:frontend`.
4. Create the administrator with `npm run seed:admin`; add the 23 Indian sample events with `npm run seed:events`.
5. Run automated tests with `npm test`; build the frontend with `npm run build --workspace frontend`.

The admin seed requires a Gmail address and a password with 8–64 characters, uppercase and lowercase letters, a digit, a special character, and no whitespace. Public registration always assigns `USER`; only the seed command assigns `ADMIN`. Never commit `.env` or real credentials. The API health check is `GET http://localhost:5000/api/health`.

| Environment variable | Purpose |
| --- | --- |
| `MONGODB_URI` | Replica-set MongoDB connection string |
| `JWT_SECRET` | Private signing secret (at least 32 characters) |
| `CLIENT_ORIGIN` | Allowed frontend origin |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Credentials for `npm run seed:admin` |
| `PORT` | Optional API port (defaults to 5000) |

## Roles and business rules

- `USER` can browse/search events, book tickets, view their bookings, and cancel eligible bookings. They cannot manage events.
- `ADMIN` can create, update, delete, and add seats to events. They cannot book or view customer bookings.
- Event categories use the nine identifiers and schemas returned by `GET /api/events/categories`.
- Events with booking history cannot be deleted; the API returns `409`.
- Ticket quantities must be positive integers, fit available seats and the event's per-booking limit, and target an event that has not started.
- Booking totals preserve the ticket price at purchase time. Booking references are unique. Cancellation is owner-only, allowed before event start, and returns seats once.
- Online meeting links are removed from event responses. A confirmed booking returns the link to its owner.
- Registration is Gmail-only by design; email addresses are normalized to lowercase.

## API overview

All routes return JSON. Errors include `{ "error": { "code", "message", "details" } }` (a top-level `message` remains for older clients).

| Method and path | Access | Purpose |
| --- | --- | --- |
| `POST /api/auth/register` | Public | Register a `USER` with `{ "name", "email", "password" }` |
| `POST /api/auth/login` | Public | Return `{ "token", "user" }` |
| `GET /api/auth/me` | Authenticated | Return the current user |
| `GET /api/events/categories` | Authenticated | Return category groups and field schemas |
| `GET /api/events` | Authenticated | Upcoming events with page, limit, and sort parameters |
| `GET /api/events/search` | Authenticated | Search by `q`, category, city, dates, price, and availability |
| `GET /api/events/:id` | Authenticated | Event details without private meeting link |
| `POST /api/events` | `ADMIN` | Create an event |
| `PUT /api/events/:id` | `ADMIN` | Update an event while preserving booked capacity |
| `DELETE /api/events/:id` | `ADMIN` | Delete an event without booking history |
| `POST /api/events/:id/add-seats` | `ADMIN` | Add seats with `{ "seats": 50 }` |
| `POST /api/events/:id/book` | `USER` | Book with `{ "tickets": 2 }` |
| `GET /api/bookings/me` | `USER` | List the caller's bookings, newest first |
| `POST /api/bookings/:id/cancel` | Booking owner | Cancel a confirmed booking before the event starts |
| `GET /api/admin/stats` | `ADMIN` | Event, ticket-sales, and revenue summary |

Typical success responses:

```json
{"token":"<jwt>","user":{"id":"<id>","name":"Asha Rao","email":"asha@gmail.com","role":"USER"}}
```

```json
{"bookingReference":"BK-ABC123","tickets":2,"ticketType":"VIP","unitPrice":1312.5,"totalPrice":2625,"paymentMethod":"demo_upi","paymentStatus":"succeeded","status":"confirmed"}
```

Example booking request:

```http
POST /api/events/665bbd69a26a1c279721a1a4/book
Authorization: Bearer <token>
Content-Type: application/json

{
  "fullName":"Asha Rao",
  "email":"asha@gmail.com",
  "phoneNumber":"+919876543210",
  "tickets":2,
  "ticketType":"VIP",
  "preferredSeating":"Front section",
  "additionalDetails":{"participantDetails":"Asha Rao, Sam Rao"},
  "paymentMethod":"demo_upi"
}
```

Checkout currently uses a test payment flow. Card, UPI, and net banking options record a successful simulated payment and do not charge real money. General tickets use the event's base price; VIP and Premium use the server-calculated 1.75× and 2.5× rates. Confirmed bookings persist attendee and category-specific details and include a unique booking reference used by the digital ticket QR code.

## Verification and evidence

See [TEST_REPORT.md](TEST_REPORT.md) for the latest test/build results and current coverage-report limitation. UI captures are in [screenshots/](screenshots/): landing, admin dashboard, and booking history.

## Prompts

Keep unedited AI chat exports in [prompts/](prompts/). Do not summarize or edit the exports before adding them.

## My AI Usage

Codex (OpenAI) assisted with the code audit, test-first changes, implementation, and documentation. I used it to trace the existing app against the assessment brief, add failing integration and component tests, and implement the missing validation, booking, event, and seeding behavior. I reviewed the changes by running the MongoDB-backed backend tests, React tests, and production frontend build. The application itself has no AI-powered user feature; its behavior is implemented with ordinary application code.
