# Test report

**Verification date:** 2026-12-12
**Environment:** Windows, Node.js v24.14.1

## Automated results

| Check | Result |
| --- | --- |
| `npm test` | Passed: backend and frontend suites (60 backend tests, 13 frontend tests) |
| `npm run build --workspace frontend` | Passed |
| `npm audit` | Last completed audit: 0 vulnerabilities. The final retry could not reach the registry because of a self-signed certificate chain. |
| `git diff --check` | Passed after documentation cleanup |

The backend integration suite uses temporary MongoDB replica sets with Supertest. Coverage includes Gmail/password validation, role enforcement, category schemas, admin event operations, search/pagination, online-link privacy, booking limits, checkout detail persistence and server-calculated tier pricing, price snapshots, owner-only cancellation, and ten concurrent requests for the final three seats. Frontend tests cover auth validation, discovery/search, checkout submission, generated ticket QR codes, booking history/cancellation, and the category-driven admin form.

Latest `npm test` summary:

```text
Backend:  6 test files passed, 60 tests passed
Frontend: 2 test files passed, 13 tests passed
```

## Coverage limits

The project does not currently have a coverage provider or threshold configured. The test counts above are execution results, not a coverage percentage; the requested 90% service/controller coverage target has not been measured. The backend currently uses Vitest rather than Jest, and the frontend is not yet split into React Router pages.

## Screenshots

- [Landing and sign-in](screenshots/landing.png)
- [Admin dashboard](screenshots/admin-dashboard.png)
- [Booking history](screenshots/booking-history.png)

The admin and booking-history captures use sample API responses for display. They do not create or alter database records.

## Assessment prompt

The supplied, unedited build brief is preserved at [prompts/master-build-prompt.txt](prompts/master-build-prompt.txt). Put later unedited chat exports in the same folder.
