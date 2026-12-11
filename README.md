# Event Ticket Booking System

A full-stack event ticket booking application built with React, Tailwind CSS, Node.js, Express, and MongoDB.

## Project structure

- `backend/` — Express API and backend tests.
- `frontend/` — React single-page application, styled with Tailwind CSS.

## Local setup

Requirements: Node.js 20.19 or newer, npm, and a MongoDB replica set (MongoDB Atlas is supported). Booking and cancellation use multi-document transactions to keep ticket counts and booking records consistent.

1. Install dependencies from the repository root:

   ```sh
   npm install
   ```

2. Copy `.env.example` to `.env`, then set `MONGODB_URI` to your MongoDB connection string and replace `JWT_SECRET` with a private random value of at least 32 characters.

3. Start the API in one terminal:

   ```sh
   npm run dev:backend
   ```

4. Start the frontend in another terminal:

   ```sh
   npm run dev:frontend
   ```

5. Run all tests:

   ```sh
   npm test
   ```

The API health check is available at `http://localhost:5000/api/health`. Registration and login are available at `POST /api/auth/register` and `POST /api/auth/login`. Authenticated users can list upcoming events at `GET /api/events` and search at `GET /api/events/search` using `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, and `maxPrice` query parameters. Book tickets with `POST /api/events/:id/book` and a JSON body such as `{"tickets":2}`, view your bookings with `GET /api/bookings/me`, and cancel with `POST /api/bookings/:id/cancel`. Booking totals use the ticket price at booking time and are rounded to two decimal places; cancellations preserve the booking record and restore seats transactionally.

To grant admin access, first register the account normally, then run `npm run promote-admin --workspace backend -- <registered-email>` from the repository root. The command changes only that existing account's role; log in again to receive a token with the new role. Admin accounts see the event-management dashboard, which can create, update, and delete events and add seats. These operations are also enforced by admin-only API routes. Events with booking history cannot be deleted.

The frontend runs at the URL printed by Vite, normally `http://localhost:5173`.

## Submission evidence

- [Test report](TEST_REPORT.md)
- [Landing/sign-in screenshot](screenshots/landing.png)
- [Admin dashboard screenshot](screenshots/admin-dashboard.png)
- [Booking history screenshot](screenshots/booking-history.png)

The admin and booking-history screenshots use sample API responses for display only; no database records were created for those captures.

## Configuration

Never commit `.env` or real credentials. Automated backend tests use temporary MongoDB replica sets; the running application requires a configured replica-set MongoDB URI.

If the backend reports `querySrv ECONNREFUSED` for an Atlas `mongodb+srv` URI, configure an approved DNS resolver in `DNS_SERVERS` as a comma-separated list (for example, `DNS_SERVERS=8.8.8.8`). This override is optional and is applied by the backend and admin utility; follow your network administrator's policy when choosing a resolver.

## My AI Usage

The Copilot SDK in VS Code was used to analyze the assessment requirements, scaffold the project, write tests before implementation, implement the backend APIs and React authentication, event discovery, booking, and admin experiences, and troubleshoot local environment configuration. The application does not include an AI-powered feature; its booking, authentication, search, and event-management behavior use normal application logic. AI-assisted changes are reviewed and verified with automated tests and build checks.

Before submission, add your own reflection on how this assistance affected your workflow and include the complete, unedited conversation export(s) in the root `prompts/` directory, as required by the assessment.
