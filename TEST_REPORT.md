# Test report

**Verification date:** 2026-12-12
**Environment:** Windows, Node.js v24.14.1

## Results

| Check | Result |
| --- | --- |
| Backend test suite | Passed: 6 files, 60 tests |
| Frontend test suite | Passed: 2 files, 13 tests |
| Frontend production build | Passed; Vite reports a large JavaScript chunk warning |
| `git diff --check` | Passed |

Commands run:

```text
npm test --workspace backend
npm test --workspace frontend
npm run build --workspace frontend
git diff --check
```

Backend integration tests use a temporary MongoDB replica set and Supertest. They cover authentication and role checks, event management and search, active category validation including Movies, checkout validation, category-specific details, seat selection and availability, price calculation, owner-only cancellation, and concurrent booking attempts. Frontend tests cover authentication, search, checkout, digital tickets, booking history, cancellation, and the admin event form.

## Coverage limits

No coverage provider or coverage threshold is configured, so these test counts are not a coverage percentage. The requested 90% service/controller coverage target has not been measured. The backend test framework is Vitest rather than Jest.

The production build succeeds. Vite warns that the generated JavaScript bundle is larger than 500 kB after minification; code splitting can reduce this size.

## Screenshots

- [Login and registration](screenshots/landing.png)
- [Admin dashboard](screenshots/admin-dashboard.png)
- [Booking history and digital ticket](screenshots/booking-history.png)

The admin dashboard and booking-history screenshots use sample API responses for display. They do not create or alter database records.

## Assessment prompt and AI history

The supplied, unedited build brief is preserved at [prompts/master-build-prompt.txt](prompts/master-build-prompt.txt). The full Codex/ChatGPT chat export has not been provided yet. Add the original export without editing it to `prompts/` when available.
