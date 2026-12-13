# Gatherly Event Ticket Booking System

Gatherly helps people find events and book tickets. Users can search and filter upcoming events, choose seats, pay in test mode, and see their digital tickets. Admins can create and manage events and add seats.

## Features

- Gmail-only registration, login, and role-based access.
- Event discovery by name, venue, city, date, price, availability, and category.
- Seven event categories: Concerts & Music Festivals, Comedy & Stage Shows, Cultural Festivals, Sports, Experiences & Attractions, Movies, and Online & Hybrid. Admin event forms show category-specific fields.
- Category-based booking: Movies, Sports, Concerts & Music Festivals, and Comedy & Stage Shows use visual seat selection. Cultural Festivals and Experiences & Attractions let the admin choose Reserved Seating, General Admission, or Standing / Open Area. Only Reserved Seating uses a visual seat map. Online & Hybrid events use ticket quantities and do not show seat maps.
- Event checkout opens after the user selects **Book tickets**. Users choose the ticket quantity, and reserved seating events also require one available seat per ticket. The form collects attendee details, applies category-specific questions, and shows the server-calculated price before test payment.
- Movie bookings use separate movie and show records. Admins add movie details first, then schedule theatre, screen, date, time, price, and seat capacity. Users choose a city, movie, showtime, and Regular, Premium, or Recliner seats.
- Movie checkout calculates an INR 30 convenience fee per seat, 18% GST on the seat subtotal, and the `MOVIE10` coupon discount. The server recalculates the final amount before confirming a test payment.
- Test payments only. The app does not charge real money.
- Booking history, owner-only cancellation, unique booking IDs, QR tickets, printing, and ticket lookup by QR scan.
- Admin event create, edit, delete, and add-seats forms.

## Technology

- Backend: Node.js, Express, MongoDB, Mongoose, JWT, Zod, and Vitest.
- Frontend: React, Vite, Tailwind CSS, and Vitest with React Testing Library.
- MongoDB replica-set transactions keep seat counts, reservations, bookings, and cancellations in sync.

## Run locally

You need Node.js 20.19 or newer, npm, and MongoDB running as a replica set. MongoDB Atlas is also supported.

1. From the project root, install dependencies: `npm install`.
2. Copy `.env.example` to `.env`.
3. Set `MONGODB_URI` to your MongoDB replica-set connection string. Set `JWT_SECRET` to a private random value with at least 32 characters. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` for the admin account.
4. Start the backend in one terminal: `npm run dev:backend`.
5. Start the frontend in another terminal: `npm run dev:frontend`.
6. In a terminal, create the admin account with `npm run seed:admin`.
7. Optional: add sample events with `npm run seed:events`.
8. Open the frontend address printed by Vite. The backend health check is `http://localhost:5000/api/health`.

The admin email must be a Gmail address. The admin password must have 8 to 64 characters, upper and lower case letters, a number, and a special character. Public sign-up creates a regular user account. Keep `.env` private and do not commit it.


## Run tests and build

- Run backend and frontend tests: `npm test`.
- Run backend tests only: `npm run test:backend`.
- Run frontend tests only: `npm run test:frontend`.
- Build the frontend: `npm run build --workspace frontend`.

See [TEST_REPORT.md](TEST_REPORT.md) for the latest results and known coverage limits.

## Data and booking rules

MongoDB stores users, movies, events, and bookings. Bookings keep attendee contact details, ticket quantity, chosen seats when the event uses reserved seating, ticket type, event-specific answers, payment method and status, price at purchase, unique booking ID, QR payload, and an event snapshot. Each event stores its total capacity and remaining ticket count. Reserved seating events also store booked seat numbers. General Admission, Standing / Open Area, and Online & Hybrid bookings reduce ticket inventory without assigning seats. Passwords are hashed; clients receive signed tokens after login.

Users can only see or cancel their own bookings. A booking can be cancelled before its event starts. Cancellation restores the booked ticket count and any assigned seats. Events with booking history cannot be deleted. Ticket prices are calculated by the server: General uses the base price, VIP costs 1.75 times the base price, and Premium costs 2.5 times the base price. The supported payment methods are simulated test methods and do not transfer money.

For movie tickets, each movie is stored in the `movies` collection. Each theatre screening is stored as a bookable event and keeps its own screen, start time, ticket price, available seats, reserved seat numbers, and seat map. Movie show bookings save seat types, applied coupon, convenience fee, GST, discount, final total, payment method, and attendee details. A successful test checkout generates the same unique booking reference and QR ticket used by event bookings. The `MOVIE10` test coupon applies a 10% discount to the movie seat subtotal. Movie checkout closes after a successful booking and opens the user's bookings page.

Movie API routes:

- `POST /api/movies` (`ADMIN`) creates a movie with its poster, story, genre, release date, language, format, certification, director, cast, trailer, and status.
- `GET /api/movies` (`ADMIN`) lists the signed-in admin's movies.
- `POST /api/movies/:movieId/shows` (`ADMIN`) creates a theatre show and its seat map.
- `GET /api/movies/shows` (authenticated) lists available movie shows. An optional `city` query filters the list.
- `GET /api/movies/shows/mine` (`ADMIN`) lists shows created by the signed-in admin.

## Screenshots

- [Login and registration](screenshots/landing.png)
- [Admin dashboard](screenshots/admin-dashboard.png)
- [Booking history and digital ticket](screenshots/booking-history.png)

## AI chat history

The original build brief is preserved as provided in [prompts/master-build-prompt.txt](prompts/master-build-prompt.txt). The assessment also asks for complete, unedited chat exports. Add the Codex/ChatGPT export to this folder when it is available; it is not included yet. Do not replace the export with a summary.

## My AI Usage

I used OpenAI Codex, powered by ChatGPT, to review the project against the assessment, help make code and interface changes, investigate test failures, and prepare project documentation. I used it as a coding assistant and reviewed the resulting changes. The test report records the latest test and build results. AI is not part of the running application.

AI assistance helped me move through code changes and debugging more quickly. It can make incorrect assumptions, so I reviewed the changes and checked project behavior. The full, unedited chat export still needs to be added to `prompts/`.
