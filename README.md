# Fitness Empire – Gym Management System (MERN)

Black/red branded gym management app with the Fitness Empire logo, admin login, members, plans, payments, attendance,
**fingerprint enrollment workflow**, signed biometric door-access API, emergency door release and a webcam check-in station.

## Folder layout
```
client/        React (Vite) website         → http://localhost:5173
server/        Express + MongoDB API        → http://localhost:5000/api
device-agent/  Fingerprint-terminal bridge (simulator included)
docs/          Integration notes
```

## Requirements
- Node.js 20+
- MongoDB Community Server (running locally) **or** a MongoDB Atlas URI in `server/.env` → `MONGODB_URI`

## Run (Windows PowerShell)
```powershell
# 1) backend
cd server
npm install
npm run seed      # creates the admin from server/.env
npm run dev

# 2) frontend (new terminal)
cd client
npm install
npm run dev
```
Open http://localhost:5173 and sign in with `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `server/.env`.
`.env` files are already filled in (strong random secrets). They are git-ignored – never upload them to GitHub.
For another PC/domain change `CLIENT_ORIGIN` (server) and `VITE_API_URL` (client).

## Fingerprint enrollment (how it works)
1. **Members → Enroll fingerprint** → confirm the member's consent → **Request enrollment**. A scanner User ID is reserved automatically (or type the ID used on the terminal) and the status becomes *Waiting for scanner*.
2. The member places a finger on the terminal. The **device agent** picks up the request and reports the result (signed with `BIOMETRIC_DEVICE_SECRET`).
3. The status flips to **Enrolled** on the website automatically. If the member is already enrolled on the terminal, use *Already enrolled on terminal?* and enter the scanner User ID.
4. At the door the terminal asks `/api/biometrics/decision`; only members with an active, non-expired membership are allowed, and attendance is recorded.

Fingerprint images/templates are never stored in this system – only the scanner User ID, status and consent time.

### Try it without hardware
```powershell
cd device-agent
node agent.js enroll          # press Enter when asked = "finger accepted"
node agent.js scan 1          # simulate a finger scan for scanner User ID 1
```
Connecting a **real** terminal needs the exact model's SDK inside `device-agent/agent.js` (see `device-agent/README.md`).
A browser alone cannot read a USB/terminal fingerprint scanner.

## Other features
- Auto membership end date from the plan; payments without an end date extend the plan automatically.
- Attendance with manual check-in and **check-out** button; dashboard, reports, light/dark theme.
- Admin-only Emergency Door Release with audit log (needs a local door controller; see `docs/EMERGENCY-DOOR-RELEASE.md`).
- Webcam station: preview + staff-confirmed check-in (not face recognition).

## API overview
`POST /api/auth/login` · `GET /api/auth/me` · `/api/members` (+ `/:id/biometric/request`, `PATCH|DELETE /:id/biometric`) ·
`/api/payments` · `/api/attendance` (+ `/:id/check-out`) · `/api/dashboard` · `/api/biometrics/status` ·
device-signed: `GET /api/biometrics/enrollment-queue`, `POST /api/biometrics/enrollment-result`, `POST /api/biometrics/decision`, `POST /api/biometrics/events` ·
`/api/door/*` (admin).

## Production checklist
Change all secrets/passwords, serve over HTTPS, restrict `CLIENT_ORIGIN`, back up MongoDB, firewall the API so only the
local gateway reaches the device endpoints, and keep a physical emergency exit on every electric lock.


## Member removal and biometric cleanup
- Admins can use **Members → Remove fingerprint** to clear the website-side biometric mapping. This does not erase a fingerprint stored on the physical terminal; delete that terminal user through the manufacturer's admin menu/SDK as well.
- Admins can use **Members → Delete member** for permanent deletion. This also deletes that member's payment and attendance records from the application database. This action cannot be undone; take a database backup first.
- Door emergency-release audit history is intentionally retained and cannot be deleted from the UI because it is a security accountability record.
- Non-admin staff do not see these destructive controls; the API enforces admin authorization.
