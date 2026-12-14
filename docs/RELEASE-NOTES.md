# GymFlow hardening release notes

## Included
- Existing MERN dashboard, member directory, payment records, attendance and webcam staff-confirmed check-in retained.
- HMAC-authenticated biometric decision and attendance-event endpoints.
- Timestamp freshness validation and optional device-ID allowlisting.
- Membership status and expiry checks before door access decisions and manual check-ins.
- Improved member search escaping, payment date validation and dashboard active-member calculation.
- Safer seed process: refuses the example admin password and weak/missing JWT secret.
- Updated biometric door setup and safety documentation.

## Verification performed
- Node.js syntax checks passed for backend source files.
- Frontend production build could not be run in this environment because npm dependency installation did not complete within the available time. Run `npm install` and `npm run build` in `client` on your computer.
- Hardware integration is not certified: no scanner model/SDK has been supplied or connected. Do not connect this software to a live door until vendor SDK integration and physical safety testing are complete.
\n## Emergency release update\n- Added admin-only Door Security page and emergency release action.\n- Added signed server-to-controller request, bounded timeout/duration, and audit records.\n- Physical relay gateway must be installed/configured and tested before the button can operate a door.\n