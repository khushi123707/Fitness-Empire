# Fitness Empire — Reference Page Feature Matrix

This matrix transcribes the requirements visible in the three supplied reference screenshots and distinguishes what this starter currently provides from integrations or modules that still need development.

## Requirements shown in the reference pages

1. Premium Fitness Empire branding and logo.
2. Complete gym management website.
3. Admin, receptionist, trainer and member accounts with permissions.
4. Member registration and profiles.
5. Membership plans, renewals and payment management.
6. Attendance and workout management.
7. Reports, analytics and receipts.
8. Dark mode and light mode.
9. Notifications and reminders.
10. Secure database, backups and audit logs.
11. SF100 fingerprint enrollment and synchronization integration.
12. Membership-based fingerprint door access.
13. Admin-only emergency unlock button on the website.
14. Physical door controller and relay integration.
15. Door status and unlock history.
16. Future-ready Android/iOS app architecture.
17. Installation instructions and configuration documentation.

## Current project coverage

| Requirement | Current project state |
|---|---|
| Fitness Empire branding | Implemented in app title, SVG mark, login and red/black dashboard |
| Gym management website | Existing React + Express + MongoDB application |
| Admin/receptionist/trainer/member accounts | Admin login and staff/trainer role foundation; receptionist/member role values added; separate portals and full permission matrix remain to be built |
| Member registration and profiles | Registration, directory, search and member detail API |
| Plans and renewals | Plan selection, membership dates and payment-based renewal |
| Attendance | Manual check-in/out and signed biometric event integration |
| Workout management | Not implemented yet; requires workout-plan and exercise tracking module |
| Reports and analytics | Dashboard totals and payment-history report view; downloadable receipts/export not implemented |
| Dark/light mode | Dashboard toggle; persists in browser local storage |
| Notifications/reminders | UI notes only; requires provider credentials and scheduler |
| Secure database/backups/audit | JWT, rate limiting, validation and door release audit; automated backups and full mutation audit need operations setup |
| SF100 enrollment/sync | Secure device gateway API contract; vendor-specific SDK and enrollment UI require exact SF100 model/SDK |
| Membership-based fingerprint access | Membership expiry/status decision endpoint |
| Admin emergency unlock | Admin-only action with confirmation and audit history |
| Physical relay/controller | Signed controller integration contract; actual relay requires compatible controller, wiring and commissioning |
| Door status/history | Configuration status and emergency unlock history; live sensor state needs controller status API |
| Android/iOS | Responsive web app foundation only; no native mobile apps included |
| Installation documentation | README plus biometric, webcam and emergency door integration guides |

## Hardware and safety boundary

The project cannot operate an SF100 scanner or physical door relay without the exact compatible device model, firmware, vendor SDK/local gateway, controller and installer configuration. The fingerprint gateway must verify identity locally and send a signed event. The door controller must fail closed on network/authentication errors. Keep a physical free-egress mechanism, fire-alarm release and manual override; the website button is not a life-safety system.

## Local development

- Backend environment: `server/.env`
- Frontend environment: `client/.env`
- MongoDB database: `fitness_empire`
- Frontend API base: `http://localhost:5000/api`
- Frontend development URL: `http://localhost:5173`

Default local admin:
- Email: `admin@fitnessempire.local`
- Password: `Empire@12345`

Change all development credentials and secrets before deployment. Do not commit `.env` files to a public repository.
