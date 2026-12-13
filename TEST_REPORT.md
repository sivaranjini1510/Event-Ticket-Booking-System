# Test report

**Verification date:** 2026-12-13
**Environment:** Windows, Node.js v24.14.1

These results are from the last completed full test run. They predate the latest category-based seating and checkout UI changes, which have not been verified by a new test run yet.

## Results

| Check | Result |
| --- | --- |
| Backend test suite | Passed: 6 files, 62 tests |
| Frontend test suite | Passed: 3 files, 16 tests |
| Frontend production build | A prior build passed with Vite's large JavaScript chunk warning. The final rerun was blocked by the Windows sandbox (`spawn EPERM`). |
| `git diff --check` | Passed |

Latest full sequential `npm test` run:

```text
Backend:  6 test files passed, 62 tests passed
Frontend: 3 test files passed, 16 tests passed
```

Commands run:

```text
npm test --workspace backend
npm test --workspace frontend
npm run build --workspace frontend
git diff --check
```

Backend integration tests use a temporary MongoDB replica set and Supertest. They cover authentication and role checks, event management and search, movie and show creation and editing, movie checkout pricing, coupon validation, seat selection and availability, owner-only cancellation, and concurrent booking attempts. Frontend tests cover authentication, search, checkout, digital tickets, booking history, cancellation, movie form submission, show selection, movie seat selection, movie show actions, and the admin event form.

## Coverage limits

No coverage provider or coverage threshold is configured, so these test counts are not a coverage percentage. The requested 90% service/controller coverage target has not been measured. The backend test framework is Vitest rather than Jest.

The last successful production build reported a generated JavaScript bundle larger than 500 kB after minification. The final build attempt could not run because the restricted Windows environment returned `spawn EPERM` while Vite resolved files. The latest category-based seating and checkout UI changes are not covered by this previous test run or a completed production build.

## Screenshots

- [Login and registration](screenshots/landing.png)
- [Admin dashboard](screenshots/admin-dashboard.png)
- [Booking history and digital ticket](screenshots/booking-history.png)

The admin dashboard and booking-history screenshots use sample API responses for display. They do not create or alter database records.

## Assessment prompt and AI history

The supplied, unedited build brief is preserved at [prompts/master-build-prompt.txt](prompts/master-build-prompt.txt). The full Codex/ChatGPT chat export has not been provided yet. Add the original export without editing it to `prompts/` when available.
