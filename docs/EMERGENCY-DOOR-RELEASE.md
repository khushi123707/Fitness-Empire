# GymFlow emergency website door release

The Door Security page adds an admin-only emergency release button and audit history.

## Important: hardware is not automatically connected
The button is disabled unless `DOOR_CONTROLLER_URL` and `DOOR_CONTROLLER_SECRET` are configured on the server. The backend sends a signed request to the fixed controller URL. It never accepts a destination URL from the browser.

## Controller contract
Configure a trusted local gateway at `DOOR_CONTROLLER_URL`. It must implement:

- `POST /api/door/unlock`
- Validate `x-gymflow-device`, `x-gymflow-timestamp` (reject older than 90 seconds), and `x-gymflow-signature`.
- Signature: HMAC-SHA256 of `<timestamp>.<exact raw JSON body>` using `DOOR_CONTROLLER_SECRET`.
- Validate `command === "emergency-unlock"`, the configured `deviceId`, and the requested duration.
- Operate the lock relay only after successful authentication.
- Return JSON `{ "unlocked": true }` only after the relay command is accepted.
- Enforce a hard maximum unlock duration (the server caps requested duration at 15 seconds).

Do not expose the gateway to the public internet. Keep it on a protected LAN/VPN and allow inbound requests only from the GymFlow server. Configure HTTPS where practical. Use a qualified access-control installer to wire the relay, lock power supply, exit button, fire-alarm release and door sensor.

## Safety
This website control must never be the only way to exit. Maintain a physical free-egress mechanism and fire-alarm release as required by local rules. Test power-loss behavior and fail-safe/fail-secure operation with a qualified installer. The software does not replace a certified fire or life-safety system.

## Access control
Only users with the `admin` role can view status, request emergency release, and read the audit log. Every attempt is recorded, including controller failures. The button requires browser confirmation before sending the command.
